"""Puts the program's folders on the path, keeps this computer's own settings out of the tests, and turns a failed
`harness.check` into a failed test."""

import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "src"), str(ROOT), str(ROOT / "tests")]
os.environ["MVS_LOCAL_SETTINGS_FILE"] = str(ROOT / "tests" / "no-local-settings.json")    # names a file that is not there

from support import harness  # noqa: E402


@pytest.fixture(autouse=True)
def fail_on_failed_checks():
    """`harness.check` collects what is wrong instead of stopping at the first one; here all of it fails the test."""

    harness.reset()
    yield
    failed_list = [f"{name}: {detail}" for name, detail in harness.FAILED]
    assert not failed_list, "\n".join(failed_list)
