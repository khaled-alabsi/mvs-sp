"""Puts the program's folders on the path and keeps this computer's own settings out of the tests."""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "src"), str(ROOT)]
os.environ["MVS_LOCAL_SETTINGS_FILE"] = str(ROOT / "tests" / "no-local-settings.json")    # names a file that is not there
