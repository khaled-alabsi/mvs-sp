"""How much room a disk has, and a size as a person reads it."""

from __future__ import annotations

import shutil
from pathlib import Path

BYTES_PER_GB = 1_000_000_000                                  # the sizes are written in decimal gigabytes everywhere


def find_free_disk_bytes(folder: Path) -> int:
    """Give me the bytes free on the disk `folder` lies on (its nearest folder that exists, when it is not made yet)."""

    existing = folder
    while not existing.exists():
        if existing.parent == existing:
            raise ValueError(f"no part of {folder} exists on this machine")
        existing = existing.parent

    return shutil.disk_usage(existing).free


def format_size(size_bytes: int) -> str:
    """Give me a size in gigabytes with two decimals: `33.56 GB`."""

    return f"{size_bytes / BYTES_PER_GB:.2f} GB"
