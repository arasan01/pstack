"""Run with bridge.py dependencies, e.g. from a venv with dexter/interfaces installed."""

import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "skills/dexter-assist/scripts"))
import bridge
import desktop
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

    def test_wayland_with_xwayland(self):
        with patch.object(sys, "platform", "linux"), patch.dict("os.environ", {
            "DISPLAY": ":0", "WAYLAND_DISPLAY": "wayland-0"
        }):
            with self.assertRaises(RuntimeError):
                desktop.native_mouse()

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
