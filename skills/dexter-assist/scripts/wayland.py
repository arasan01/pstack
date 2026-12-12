"""One nonpersistent XDG RemoteDesktop + ScreenCast session per gesture."""

import os
import threading
import uuid
from contextlib import contextmanager, suppress

import numpy as np
from vla_client.screen import ScreenPoint

DEST = "org.freedesktop.portal.Desktop"
ROOT = "/org/freedesktop/portal/desktop"
REMOTE = "org.freedesktop.portal.RemoteDesktop"
CAST = "org.freedesktop.portal.ScreenCast"
REQUEST = "org.freedesktop.portal.Request"
SESSION = "org.freedesktop.portal.Session"


def stream_info(result):
    streams = result.get("streams", [])
    if not result.get("devices", 0) & 2 or len(streams) != 1:
        raise PermissionError("Share one monitor and grant pointer access")
    node, props = streams[0]
    size = props.get("logical_size") or props.get("size")
    if props.get("source_type", 1) != 1 or not size or min(size) <= 0:
        raise ValueError("A monitor with known logical dimensions is required")
    return node, props.get("pipewire-serial"), size


class Portal:
    def __init__(self, gio, glib):
        self.gio, self.glib = gio, glib
        self.context = glib.MainContext.new()
        self.closed = threading.Event()
        self.session = None

    def call(self, interface, method, signature, *args, path=ROOT):
        return self.bus.call_sync(DEST, path, interface, method,
                                  self.glib.Variant(signature, args), None, 0, 5000, None).unpack()

    def request(self, interface, method, signature, *args, **options):
        token = "stack_" + uuid.uuid4().hex
        options["handle_token"] = self.glib.Variant("s", token)
        sender = self.bus.get_unique_name()[1:].replace(".", "_")
        path = f"{ROOT}/request/{sender}/{token}"
        loop = self.glib.MainLoop.new(self.context, False)
        replies = []

        def response(bus, name, obj, iface, signal, params):
            replies.append(params.unpack())
            loop.quit()

        sub = self.bus.signal_subscribe(DEST, REQUEST, "Response", path, None, 0, response)
        timer = self.glib.timeout_source_new_seconds(60)
        timer.set_callback(lambda *_: loop.quit())
        timer.attach(self.context)
        try:
            actual, = self.call(interface, method, signature, *args, options)
            if actual != path:
                raise RuntimeError("Portal did not honor the request token")
            loop.run()
            if not replies:
                raise TimeoutError("Desktop sharing request timed out")
            status, result = replies[0]
            if status:
                raise PermissionError(f"Portal cancelled or refused {method}")
            return result
        finally:
            timer.destroy()
            self.bus.signal_unsubscribe(sub)

    @contextmanager
    def open(self):
        g, variant = self.gio, self.glib.Variant
        flags = g.DBusConnectionFlags
        self.bus = g.DBusConnection.new_for_address_sync(
            g.dbus_address_get_for_bus_sync(g.BusType.SESSION, None),
            flags.AUTHENTICATION_CLIENT | flags.MESSAGE_BUS_CONNECTION, None, None)
        self.context.push_thread_default()
        try:
            result = self.request(REMOTE, "CreateSession", "(a{sv})",
                                  session_handle_token=variant("s", "stack_" + uuid.uuid4().hex))
            self.session = result["session_handle"]
            self.bus.signal_subscribe(DEST, SESSION, "Closed", self.session, None, 0,
                                      lambda *_: self.closed.set())
            self.request(REMOTE, "SelectDevices", "(oa{sv})", self.session, types=variant("u", 2))
            self.request(CAST, "SelectSources", "(oa{sv})", self.session,
                         types=variant("u", 1), multiple=variant("b", False))
            result = self.request(REMOTE, "Start", "(osa{sv})", self.session, "")
            self.node, serial, self.logical = stream_info(result)
            reply, fds = self.bus.call_with_unix_fd_list_sync(
                DEST, ROOT, CAST, "OpenPipeWireRemote", variant("(oa{sv})", (self.session, {})),
                None, 0, 5000, None, None)
            fd = fds.get(reply.unpack()[0])
            try:
                yield fd, serial
            finally:
                os.close(fd)
        finally:
            if self.session and not self.closed.is_set():
                with suppress(self.glib.Error):
                    self.call(SESSION, "Close", "()", path=self.session)
            self.context.pop_thread_default()
            self.bus.close_sync(None)

    def stopped(self):
        while self.context.pending():
            self.context.iteration(False)
        return self.closed.is_set() or self.bus.is_closed()

    def notify(self, method, signature, *args):
        if self.stopped():
            raise RuntimeError("Desktop sharing ended")
        self.call(REMOTE, "NotifyPointer" + method, "(oa{sv}" + signature + ")", self.session, {}, *args)


class Wayland:
    def __init__(self, portal, width, height):
        self.portal = portal
        self.width, self.height = width, height
        # RemoteDesktop has no cursor query. Establish a known initial position.
        self.move(ScreenPoint(width // 2, height // 2))

    def position(self):
        return self.last

    def escape(self):
        return self.portal.stopped()

    def move(self, point):
        w, h = self.portal.logical
        self.portal.notify("MotionAbsolute", "udd", self.portal.node,
                           point.x * w / self.width, point.y * h / self.height)
        self.last = point

    def button(self, number, down):
        self.portal.notify("Button", "iu", {1: 0x110, 3: 0x111}[number], int(down))

    def scroll(self, ticks):
        self.portal.notify("AxisDiscrete", "ui", 0, -ticks)


class Capture:
    def __init__(self, pipeline, gst):
        self.gst = gst
        self.sink = pipeline.get_by_name("frames")
        self.bus = pipeline.get_bus()
        self.size = None
        pipeline.set_state(gst.State.PLAYING)
        self.read(5)
        w, h = self.size
        self.monitors = [None, dict(left=0, top=0, width=w, height=h)]

    def read(self, seconds):
        types = self.gst.MessageType
        sample = self.sink.emit("try-pull-sample", int(seconds * self.gst.SECOND))
        error = self.bus.pop_filtered(types.ERROR | types.EOS)
        if error is not None or sample is None:
            raise RuntimeError("PipeWire capture stopped or timed out")
        caps = sample.get_caps().get_structure(0)
        size = w, h = caps.get_value("width"), caps.get_value("height")
        buf = sample.get_buffer()
        if self.size not in (None, size) or buf.get_size() != w * h * 4:
            raise RuntimeError("Display size or frame layout changed")
        self.size = size
        return np.frombuffer(buf.extract_dup(0, buf.get_size()), dtype=np.uint8).reshape(h, w, 4)

    def grab(self, bounds):
        return self.read(1)


@contextmanager
def wayland_desktop():
    try:
        import gi
        gi.require_version("Gst", "1.0")
        from gi.repository import Gio, GLib, Gst
    except (ImportError, ValueError) as exc:
        raise RuntimeError("Use the Wayland Python environment in dexter-assist/setup.md") from exc
    Gst.init(None)
    portal = Portal(Gio, GLib)
    pipeline = Gst.parse_launch(
        "pipewiresrc name=source keepalive-time=33 ! videoconvert ! video/x-raw,format=BGRA ! "
        "appsink name=frames max-buffers=1 drop=true sync=false")
    source = pipeline.get_by_name("source")
    with portal.open() as (fd, serial):
        source.set_property("fd", fd)
        if serial is not None and source.find_property("target-object"):
            source.set_property("target-object", str(serial))
        else:
            source.set_property("path", str(portal.node))
        try:
            capture = Capture(pipeline, Gst)
            yield Wayland(portal, *capture.size), capture
        finally:
            pipeline.set_state(Gst.State.NULL)
