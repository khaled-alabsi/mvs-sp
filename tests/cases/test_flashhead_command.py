"""How FlashHead-Lite is started on this computer: the Apple port in the program's own Python, the NVIDIA folder in the Python of
FlashHead's own environment, and a plain sentence naming the setting when it cannot run. No model is started."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

import config
from models.presenter_errors import PresenterNotMade
from services import presenter_service

NVIDIA_FOLDER = "SoulX-FlashHead-1_3B"
NVIDIA_PYTHON = "C:/flashhead/venv/Scripts/python.exe"
NOT_SET_UP = "FlashHead-Lite is not set up: name its folder in presenter.flashheadDir in playbook.local.json"


def _name_flashhead(monkeypatch,
                    flashhead_dir: str,
                    flashhead_python: str = "") -> None:
    named = config.settings.presenter.model_copy(update={"flashhead_dir": flashhead_dir, "flashhead_python": flashhead_python})
    monkeypatch.setattr(config.settings, "presenter", named)


def _make_flashhead_dir(tmp_path: Path,
                        models_folder: str) -> str:
    (tmp_path / "models" / models_folder).mkdir(parents=True)

    return str(tmp_path)


def _build_command() -> list[str]:
    return presenter_service.build_flashhead_command(face_path=Path("face.png"), audio_path=Path("scene.wav"),
                                                     output_path=Path("clip.mp4"))


def test_a_computer_with_an_nvidia_card_runs_the_nvidia_flashhead_with_its_own_python_defect(monkeypatch, tmp_path):
    # Defect: the server on Windows with an NVIDIA card refused every presenter clip ("FlashHead-Lite is not at ..."),
    # since it only ever ran the Apple port. Fix: a FlashHead folder holding the NVIDIA weights runs
    # `presenter/flashhead_cuda_entry.py` with the Python of FlashHead's own environment, `presenter.flashheadPython`.
    flashhead_dir = _make_flashhead_dir(tmp_path=tmp_path, models_folder=NVIDIA_FOLDER)
    _name_flashhead(monkeypatch, flashhead_dir=flashhead_dir, flashhead_python=NVIDIA_PYTHON)
    assert presenter_service.find_flashhead_unavailable_reason() is None
    assert _build_command()[:2] == [NVIDIA_PYTHON, str(config.PLAYBOOK_ROOT / "presenter" / "flashhead_cuda_entry.py")]

    _name_flashhead(monkeypatch, flashhead_dir=flashhead_dir)
    assert "presenter.flashheadPython" in presenter_service.find_flashhead_unavailable_reason()
    with pytest.raises(PresenterNotMade, match="presenter.flashheadPython"):
        _build_command()


def test_the_apple_port_runs_with_the_programs_python(monkeypatch, tmp_path):
    _name_flashhead(monkeypatch, flashhead_dir=_make_flashhead_dir(tmp_path=tmp_path, models_folder="avatar"))

    assert presenter_service.find_flashhead_unavailable_reason() is None
    assert _build_command()[:2] == [sys.executable, str(config.PLAYBOOK_ROOT / "presenter" / "flashhead_entry.py")]


def test_a_machine_without_flashhead_says_in_plain_words_what_to_set_defect(monkeypatch):
    # Defect: the server listed FlashHead as installed and available on a Mac whose settings name no FlashHead folder, and
    # every clip then failed with "FlashHead-Lite is not at .".
    # Fix: the same settings the clip maker reads give the reason FlashHead cannot run.
    _name_flashhead(monkeypatch, flashhead_dir="/no/such/flashhead")
    elsewhere = presenter_service.find_flashhead_unavailable_reason()
    assert "/no/such/flashhead" in elsewhere and "presenter.flashheadDir" in elsewhere

    _name_flashhead(monkeypatch, flashhead_dir="")
    assert presenter_service.find_flashhead_unavailable_reason() == NOT_SET_UP
    with pytest.raises(PresenterNotMade) as refused:
        _build_command()
    assert str(refused.value) == NOT_SET_UP, "the clip maker refuses with the same sentence"
