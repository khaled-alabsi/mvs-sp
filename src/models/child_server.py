"""A model's own server program, as this server started it."""

from __future__ import annotations

import subprocess
import threading
from dataclasses import dataclass


@dataclass
class ChildServer:
    """The program's process, its port and what its output said."""

    process: subprocess.Popen
    port: int
    ready_line: str                                           # the words of its output that say it is up
    is_ready: bool = False
    settled_event: threading.Event | None = None              # set when the ready line came, or the output ended
