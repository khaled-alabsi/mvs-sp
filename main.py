#!/usr/bin/env python3
"""Runs the service provider without an install: puts `src/` on the path and hands the command line on."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))

from cli import main  # noqa: E402

if __name__ == "__main__":
    sys.exit(main())
