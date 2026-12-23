"""How much of this Mac's memory a new program can take. Only the standard library is used, so a voice server that runs in a
Python environment of its own can read it too."""

from __future__ import annotations

import re
import subprocess

FREE_MEMORY_LINES = ("Pages free", "Pages speculative", "File-backed pages")   # the file cache counts: macOS drops it on demand


def calculate_free_gb(memory_text: str) -> float:
    """Give me the GB a new program can take without pushing another one onto the disk, from the text `vm_stat` prints."""

    page_bytes = int(re.search(r"page size of (\d+) bytes", memory_text).group(1))
    page_count = sum(int(re.search(rf"^{name}:\s+(\d+)\.", memory_text, re.MULTILINE).group(1)) for name in FREE_MEMORY_LINES)

    return page_count * page_bytes / 2 ** 30


def read_free_gb() -> float:
    """Give me the GB of this Mac's memory a new program can take now."""

    return calculate_free_gb(memory_text=subprocess.run(["/usr/bin/vm_stat"], capture_output=True, text=True, check=True).stdout)
