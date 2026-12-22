"""The talking presenter: one portrait and one recording of speech become a clip of the face speaking, made by the model
the request names, in its own process. FlashHead-Lite runs as the Apple-GPU port (`presenter/flashhead_entry.py`) on a Mac,
or as upstream FlashHead in its own environment (`presenter/flashhead_cuda_entry.py`) on a computer with an NVIDIA card;
Vidu S3 Avatar runs in Wan2GP (`vidu_avatar_service`) on a computer with an NVIDIA card."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import config
from models.presenter_errors import PresenterNotMade
from services import vidu_avatar_service

FLASHHEAD_MODEL = "flashhead"                                  # FlashHead-Lite's name in the list of models
ENTRY = config.PLAYBOOK_ROOT / "presenter" / "flashhead_entry.py"            # the Apple-GPU port, on a Mac
NVIDIA_ENTRY = config.PLAYBOOK_ROOT / "presenter" / "flashhead_cuda_entry.py"  # upstream FlashHead, on an NVIDIA card
APPLE_MODEL_FOLDER = "avatar"                                  # under `models/` of the Apple port's folder
NVIDIA_MODEL_FOLDER = "SoulX-FlashHead-1_3B"                   # under `models/` of the upstream folder
CLIP_TIMEOUT_S = 3600                                          # about 15 s of work a second of speech
# the presenter models the server can run, the first one when a request names none
PRESENTER_MODEL_NAME_LIST = [FLASHHEAD_MODEL, vidu_avatar_service.VIDU_AVATAR_MODEL.name]

__all__ = ["make_clip_here", "build_flashhead_command", "find_flashhead_unavailable_reason", "PresenterNotMade",
           "FLASHHEAD_MODEL", "PRESENTER_MODEL_NAME_LIST"]


def find_flashhead_unavailable_reason() -> str | None:
    """Give me, in plain words, why FlashHead cannot make a clip on this machine with the settings the clip maker reads
    (`presenter.flashheadDir`, and `presenter.flashheadPython` for the NVIDIA folder), or None when it can."""

    presenter = config.settings.presenter
    if not presenter.flashhead_dir:
        return "FlashHead-Lite is not set up: name its folder in presenter.flashheadDir in playbook.local.json"
    flashhead_dir = Path(presenter.flashhead_dir).expanduser()
    if (flashhead_dir / "models" / APPLE_MODEL_FOLDER).is_dir():
        return None
    if (flashhead_dir / "models" / NVIDIA_MODEL_FOLDER).is_dir():
        if presenter.flashhead_python:
            return None

        return (f"FlashHead for NVIDIA is at {flashhead_dir}, but presenter.flashheadPython does not name the Python of "
                f"its own environment")

    return (f"FlashHead-Lite is not at {flashhead_dir}: set presenter.flashheadDir to the Apple port's folder "
            f"(models/{APPLE_MODEL_FOLDER}) or the upstream SoulX-FlashHead folder (models/{NVIDIA_MODEL_FOLDER})")


def build_flashhead_command(face_path: Path,
                            audio_path: Path,
                            output_path: Path) -> list[str]:
    """Give me the command that makes the clip, chosen by what `presenter.flashheadDir` holds: the Apple port runs in
    the server's own Python, the upstream NVIDIA folder in the Python of its own environment. PresenterNotMade saying
    which setting is missing."""

    unavailable_reason = find_flashhead_unavailable_reason()
    if unavailable_reason is not None:
        raise PresenterNotMade(unavailable_reason)
    presenter = config.settings.presenter
    flashhead_dir = Path(presenter.flashhead_dir).expanduser()
    if (flashhead_dir / "models" / APPLE_MODEL_FOLDER).is_dir():
        program = [sys.executable, str(ENTRY)]
    else:
        program = [presenter.flashhead_python, str(NVIDIA_ENTRY)]

    return [*program, "--flashhead-dir", str(flashhead_dir), "--face", str(face_path), "--audio", str(audio_path),
            "--output", str(output_path)]


def _run_flashhead(face_path: Path,
                   audio_path: Path,
                   output_path: Path) -> None:
    """Make the clip in FlashHead's own process."""

    command = build_flashhead_command(face_path=face_path, audio_path=audio_path, output_path=output_path)
    finished = subprocess.run(command, capture_output=True, text=True, timeout=CLIP_TIMEOUT_S)
    if finished.returncode != 0 or not output_path.is_file():
        raise PresenterNotMade(f"FlashHead-Lite failed: {(finished.stderr or finished.stdout).strip()[-300:]}")


def make_clip_here(model: str,
                   face_path: Path,
                   audio_path: Path,
                   clip_path: Path,
                   prompt: str) -> None:
    """Make the face speaking the recording into `clip_path` with the presenter model `model`. `prompt` says what the
    face does (Vidu S3 Avatar reads it, to sing for example; FlashHead has none; empty: the model's own words).
    PresenterNotMade saying why it cannot be made here."""

    if model == vidu_avatar_service.VIDU_AVATAR_MODEL.name:
        vidu_avatar_service.make_clip(face_path=face_path, audio_path=audio_path, clip_path=clip_path, prompt=prompt)
        return
    if model == FLASHHEAD_MODEL:
        _run_flashhead(face_path=face_path, audio_path=audio_path, output_path=clip_path)
        return
    raise PresenterNotMade(f"no presenter model {model!r}: the presenter models are {PRESENTER_MODEL_NAME_LIST}")
