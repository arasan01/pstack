"""Physical pixel coordinates on a single interactive display."""

import ctypes
import os
import sys
from ctypes import wintypes

from vla_client.screen import ScreenPoint


class Windows:
    def __init__(self):
        self.api = ctypes.windll.user32
        if not self.api.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4)):
            # An embedding host may have already set the DPI context.
            if not self.api.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4)):
                raise OSError("Cannot establish physical pixel coordinates")

    def position(self):
        point = wintypes.POINT()
        if not self.api.GetCursorPos(ctypes.byref(point)):
            raise OSError("No interactive Windows desktop")
        return ScreenPoint(point.x, point.y)

    def move(self, point):
        if not self.api.SetCursorPos(point.x, point.y):
            raise OSError("Cursor move failed")

    def button(self, number, down):
        flag = {1: 2, 3: 8}[number] if down else {1: 4, 3: 16}[number]
        self.api.mouse_event(flag, 0, 0, 0, 0)

    def scroll(self, ticks):
        self.api.mouse_event(0x0800, 0, 0, 120 * ticks, 0)

    def escape(self):
        return bool(self.api.GetAsyncKeyState(0x1B) & 0x8000)

    def close(self):
        pass


class X11:
    def __init__(self):
        from Xlib.display import Display
        from Xlib import XK

        self.display = Display()
        self.root = self.display.screen().root
        self.esc = self.display.keysym_to_keycode(XK.XK_Escape)
        if not self.esc or not self.display.has_extension("XTEST"):
            self.close()
            raise RuntimeError("X11 needs Escape and XTEST")

    def position(self):
        point = self.root.query_pointer()
        return ScreenPoint(point.root_x, point.root_y)

    def move(self, point):
        from Xlib import X
        self.display.xtest_fake_input(X.MotionNotify, x=point.x, y=point.y)
        self.display.flush()

    def button(self, number, down):
        from Xlib import X
        self.display.xtest_fake_input(X.ButtonPress if down else X.ButtonRelease, number)
        self.display.flush()

    def scroll(self, ticks):
        for _ in range(abs(ticks)):
            number = 4 if ticks > 0 else 5
            self.button(number, True)
            self.button(number, False)

    def escape(self):
        index, bit = divmod(self.esc, 8)
        return bool(self.display.query_keymap()[index] & (1 << bit))

    def close(self):
        self.display.close()


def is_wayland():
    return sys.platform == "linux" and bool(
        os.getenv("WAYLAND_DISPLAY") or os.getenv("XDG_SESSION_TYPE") == "wayland"
    )


def native_mouse():
    if sys.platform == "win32":
        return Windows()
    if sys.platform == "linux" and os.getenv("DISPLAY") and not is_wayland():
        return X11()
    raise RuntimeError("Requires Windows or a Linux X11 session. Use upstream Dexter on macOS.")
