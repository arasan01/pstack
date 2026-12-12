# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "dexter-interfaces @ git+https://github.com/Steelman-Labs/dexter.git@959f53a545d23359ad28ee374ba9b7fcd1718692#subdirectory=interfaces",
#   "mcp>=1.26,<2", "mss==10.2.0", "python-xlib==0.33; sys_platform == 'linux'",
# ]
# ///
"""Optional stdio MCP. One gesture per call, no background screen streaming."""

import socket
import threading
import time
from contextlib import closing
from typing import Literal

import mss
import numpy as np
from mcp.server.fastmcp import FastMCP
from vla_client.screen import JPEG_QUALITY, encode_pixels
from vla_client.session import EndRule, FixedEndpoint, Phase, ThinSession
from vla_protocol import Platform, Rect

from desktop import is_wayland, native_mouse

mcp = FastMCP("stack-dexter")

URL = "ws://127.0.0.1:8765/ws"


class Frames:
    def __init__(self, capture):
        self.capture = capture
        monitors = capture.monitors
        if len(monitors) != 2:
            raise RuntimeError("Use a single display")
        monitor = monitors[1]
        self.rect = Rect(*(monitor[k] for k in ("left", "top", "width", "height")))

    def start(self, display):
        if display != self.rect:
            raise ValueError("Display changed")

    def newest(self, rect):
        if rect != self.rect:
            raise ValueError("Unexpected capture region")
        shot = self.capture.grab((rect.x, rect.y, rect.x + rect.w, rect.y + rect.h))
        return encode_pixels(np.asarray(shot), JPEG_QUALITY)

    def restarts(self):
        return ()

    def check(self):
        # Synchronous capture reports errors directly from newest().
        pass

    def stop(self):
        pass


class Desktop:
    def __init__(self, mouse, rect, stop):
        self.mouse, self.rect, self.stop = mouse, rect, stop
        self.down = set()
        self.lock = threading.RLock()
        self.expected = mouse.position()

    def display_rects(self):
        return (self.rect,)

    def list_windows(self):
        return ()

    def position(self):
        with self.lock:
            self.check()
            return self.expected

    def check(self):
        if self.stop.is_set() or self.mouse.escape() or self.mouse.position() != self.expected:
            self.stop.set()
            raise RuntimeError("Stopped by the desktop or unexpected pointer movement")

    def apply(self, command):
        with self.lock:
            self.check()
            p, r = command.position, self.rect
            if not (r.x <= p.x < r.x + r.w and r.y <= p.y < r.y + r.h):
                raise ValueError("Outside the active display")
            if abs(command.scroll_ticks) > 12:
                raise ValueError("Excessive scroll")
            self.mouse.move(p)
            self.expected = p
            self.check()
            for number, down in ((1, command.left_down), (3, command.right_down)):
                if down != (number in self.down):
                    if down:
                        self.down.add(number)
                    self.mouse.button(number, down)
                    if not down:
                        self.down.remove(number)
            if command.scroll_ticks:
                self.mouse.scroll(command.scroll_ticks)

    def release_all(self):
        with self.lock:
            for number in tuple(self.down):
                self.mouse.button(number, False)
                self.down.remove(number)


def gesture(mouse, capture, instruction, end):
    stop = threading.Event()
    frames = Frames(capture)
    desktop = Desktop(mouse, frames.rect, stop)
    # Wire v1 accepts only macos/linux. The server logs this field. Windows
    # uses the same pixel protocol and identifies itself in package_version.
    session = ThinSession(FixedEndpoint(URL, None), desktop, frames, Platform.LINUX,
                          "stack-" + type(mouse).__name__)
    try:
        session.open()
        deadline = time.monotonic() + 20
        while session.state().phase is not Phase.READY:
            desktop.check()
            if session.state().phase is not Phase.OPENING or time.monotonic() > deadline:
                raise RuntimeError(session.state().shown())
            time.sleep(0.05)
        desktop.check()
        result = session.play_pointer(instruction, None, 8, stop, EndRule(end))
        return f"{result.how.value} after {result.seconds}s. Verify the UI before continuing."
    finally:
        stop.set()
        try:
            session.close()
        finally:
            desktop.release_all()


@mcp.tool()
def dexter_pointer(instruction: str, end: Literal["release", "status"] = "release") -> str:
    """Stream one display to local Dexter and perform one mouse gesture. Stop sharing on Wayland, hold Esc elsewhere."""
    if not instruction.strip() or len(instruction) > 300:
        raise ValueError("Give one short gesture")
    # Coordinate independent OMP and Codex processes without opening a listener.
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as guard:
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            guard.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        try:
            guard.bind(("127.0.0.1", 18765))
        except OSError as error:
            raise RuntimeError("Desktop busy or local guard port unavailable") from error
        if is_wayland():
            from wayland import wayland_desktop
            with wayland_desktop() as (mouse, capture):
                return gesture(mouse, capture, instruction, end)
        with closing(native_mouse()) as mouse, mss.MSS() as capture:
            return gesture(mouse, capture, instruction, end)


if __name__ == "__main__":
    mcp.run(transport="stdio")
