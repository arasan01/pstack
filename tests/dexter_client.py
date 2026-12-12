"""Run with bridge.py dependencies, e.g. from a venv with dexter/interfaces installed."""

import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "skills/dexter-assist/scripts"))
import bridge
import desktop
import wayland
from vla_client.screen import MouseCommand, ScreenPoint
from vla_protocol import Rect


class ClientTest(unittest.TestCase):
    def setUp(self):
        self.mouse = Mock()
        self.mouse.escape.return_value = False
        self.mouse.position.return_value = ScreenPoint(3, 4)
        self.mouse.move.side_effect = lambda p: setattr(self.mouse.position, "return_value", p)
        self.stop = threading.Event()
        self.client = bridge.Desktop(self.mouse, Rect(0, 0, 100, 100), self.stop)
        self.drag = MouseCommand(ScreenPoint(50, 40), True, False, 0)

    def test_takeover_during_drag(self):
        self.client.apply(self.drag)
        self.mouse.position.return_value = ScreenPoint(15, 10)
        with self.assertRaises(RuntimeError):
            self.client.apply(self.drag)
        self.assertTrue(self.stop.is_set())
        self.client.release_all()
        self.client.release_all()
        self.assertEqual([c.args for c in self.mouse.button.call_args_list], [(1, True), (1, False)])
        self.mouse.move.assert_called_once()

    def test_escape(self):
        self.mouse.escape.return_value = True
        with self.assertRaises(RuntimeError):
            self.client.apply(self.drag)
        self.mouse.move.assert_not_called()

    def test_out_of_bounds(self):
        with self.assertRaises(ValueError):
            self.client.apply(MouseCommand(ScreenPoint(100, 50), True, False, 0))
        self.mouse.move.assert_not_called()

    def test_wayland_denial_never_falls_back_to_xwayland(self):
        with patch.object(sys, "platform", "linux"), patch.dict("os.environ", {
            "DISPLAY": ":0", "WAYLAND_DISPLAY": "wayland-0"
        }), patch("wayland.wayland_desktop", side_effect=PermissionError), patch(
            "bridge.native_mouse"
        ) as native, patch("bridge.socket.socket"):
            with self.assertRaises(PermissionError):
                bridge.dexter_pointer("Click the test button")
            native.assert_not_called()

    def test_wayland_requires_pointer_and_one_monitor(self):
        stream = (32, {"size": (100, 200)})
        for devices, streams in [(1, [stream]), (2, []), (2, [stream, stream])]:
            with self.assertRaises(PermissionError):
                wayland.stream_info(dict(devices=devices, streams=streams))
        for props in [{}, {"size": (0, 200)}, {"size": (20, 30), "source_type": 2}]:
            with self.assertRaises(ValueError):
                wayland.stream_info(dict(devices=2, streams=[(32, props)]))

    def test_wayland_hidpi_and_events(self):
        portal = Mock()
        portal.node, serial, portal.logical = wayland.stream_info({
            "devices": 2, "streams": [(33, {"size": (1280, 720), "pipewire-serial": 700})]
        })
        self.assertEqual(serial, 700)
        mouse = wayland.Wayland(portal, 1920, 1080)
        portal.notify.assert_called_with("MotionAbsolute", "udd", 33, 640, 360)
        mouse.move(ScreenPoint(150, 300))
        portal.notify.assert_called_with("MotionAbsolute", "udd", 33, 100, 200)
        mouse.button(1, True)
        portal.notify.assert_called_with("Button", "iu", 272, 1)
        mouse.button(3, False)
        portal.notify.assert_called_with("Button", "iu", 273, 0)
        mouse.scroll(2)
        portal.notify.assert_called_with("AxisDiscrete", "ui", 0, -2)

    def test_wayland_session_close_stops_input(self):
        portal = wayland.Portal(Mock(), Mock())
        portal.context.pending.return_value = False
        portal.bus = Mock()
        portal.closed.set()
        with self.assertRaises(RuntimeError):
            portal.notify("Button", "iu", 272, 1)
        portal.bus.call_sync.assert_not_called()

    def test_windows_mouse_flags(self):
        win = desktop.Windows.__new__(desktop.Windows)
        win.api = Mock()
        for button in (1, 3):
            win.button(button, True)
            win.button(button, False)
        win.scroll(-2)
        self.assertEqual([c.args[0] for c in win.api.mouse_event.call_args_list], [2, 4, 8, 16, 2048])
        win.api.mouse_event.assert_called_with(2048, 0, 0, -240, 0)

    def test_multiple_monitors(self):
        with self.assertRaises(RuntimeError):
            bridge.Frames(Mock(monitors=[{}, {}, {}]))


if __name__ == "__main__":
    unittest.main()
