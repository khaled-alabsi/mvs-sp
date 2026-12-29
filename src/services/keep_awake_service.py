"""Keep a Windows computer from going to sleep while a job works: Windows counts only the mouse and the keyboard as use, so it
would sleep in the middle of a song or a drawing. Other systems are left as they are."""

from __future__ import annotations

import contextlib
import ctypes
import os
from collections.abc import Iterator

ES_CONTINUOUS = 0x80000000                                    # Windows' SetThreadExecutionState: the request lasts until it is taken back
ES_SYSTEM_REQUIRED = 0x00000001                               # the computer stays awake; its screen may still turn off


def _set_windows_state(state: int) -> None:
    ctypes.windll.kernel32.SetThreadExecutionState(ctypes.c_uint(state))


@contextlib.contextmanager
def keep_awake() -> Iterator[None]:
    """Hold the computer awake for the length of the block. Windows ties the request to the thread that makes it, so the job's
    own thread runs the whole block."""

    is_windows = os.name == "nt"
    if is_windows:
        _set_windows_state(state=ES_CONTINUOUS | ES_SYSTEM_REQUIRED)
    try:
        yield
    finally:
        if is_windows:
            _set_windows_state(state=ES_CONTINUOUS)
