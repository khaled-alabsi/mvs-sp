"""EMA Lightning, the Turkish voice: it is read from the models folder and never downloaded by a request, it speaks Turkish
only, and it is listed, loaded and freed like every other small voice. The model and its package are stand-ins."""

from __future__ import annotations

import sys
import tempfile
import types
from pathlib import Path

import numpy as np
import pytest

from support import harness

from cli import serve_models_command
from services import ema_speech_service
from services import speech_engine_facts
from services import tts_service
from services import voice_catalogue_service

REVISION = "0123456789abcdef"
LOADED_PATH_LIST: list[str] = []                              # the weight files the stand-in package was given
STREAM_CALL_LIST: list[dict] = []                             # the words, the speed and the seed each line was asked with


class _StandInEma:
    """EMA's speaker without its weights: it answers each line in two pieces of sound."""

    @classmethod
    def _from_parts(cls, model, decoder, frontend, device):
        return cls()

    def stream(self, text, speed, seed):
        STREAM_CALL_LIST.append({"text": text, "speed": speed, "seed": seed})

        return iter([np.full(10, 0.1, dtype=np.float32), np.full(5, 0.2, dtype=np.float32)])


def _load_stand_in(path, device):
    LOADED_PATH_LIST.append(str(path))

    return types.SimpleNamespace(vocab="abc")


def _build_hub(is_downloaded: bool) -> Path:
    """Give me a Hugging Face folder that holds EMA Lightning, or nothing when it is not `is_downloaded`."""

    hub_dir = Path(tempfile.mkdtemp()) / "hub"
    hub_dir.mkdir()
    if is_downloaded:
        repository_dir = hub_dir / "models--canberkkkkkk--ema-lightning"
        (repository_dir / "refs").mkdir(parents=True)
        (repository_dir / "refs" / "main").write_text(REVISION, encoding="utf-8")
        snapshot_dir = repository_dir / "snapshots" / REVISION
        snapshot_dir.mkdir(parents=True)
        for name in ("ema.pt", "decoder.pt"):
            (snapshot_dir / name).write_bytes(b"x")

    return hub_dir


def _put_machine(monkeypatch,
                 is_downloaded: bool) -> None:
    """Put a models folder and a stand-in for EMA's package in the places the program reads."""

    monkeypatch.setattr(ema_speech_service, "HUB_CACHE_DIR", str(_build_hub(is_downloaded=is_downloaded)))
    monkeypatch.setitem(sys.modules, "ema_lightning", types.SimpleNamespace(EMA=_StandInEma))
    monkeypatch.setitem(sys.modules, "ema_lightning.model", types.SimpleNamespace(load_acoustic=_load_stand_in))
    monkeypatch.setitem(sys.modules, "ema_lightning.decoder", types.SimpleNamespace(load_decoder=_load_stand_in))
    monkeypatch.setitem(sys.modules, "ema_lightning.frontend", types.SimpleNamespace(Frontend=lambda vocab: vocab))
    ema_speech_service._load_ema.cache_clear()
    LOADED_PATH_LIST.clear()
    STREAM_CALL_LIST.clear()


def _list_ema_voices() -> list[dict]:
    return [voice for voice in voice_catalogue_service.list_voices() if voice.get("engine") == "ema"]


def test_a_turkish_line_is_spoken_whole_at_the_asked_speed_from_the_files_in_the_models_folder(monkeypatch):
    _put_machine(monkeypatch=monkeypatch, is_downloaded=True)
    samples, sample_rate = tts_service.ENGINES["ema"](text="Merhaba.", voice="lightning", speed=1.1, language="tr", mood="calm")
    harness.check("every piece of the line is in the sound, at 48 kHz", (len(samples), sample_rate) == (15, 48000),
                  str((len(samples), sample_rate)))
    harness.check("the speed goes to the voice itself, and the seed is always the same",
                  STREAM_CALL_LIST == [{"text": "Merhaba.", "speed": 1.1, "seed": 0}], str(STREAM_CALL_LIST))
    harness.check("the two weight files come from the models folder",
                  [Path(path).name for path in LOADED_PATH_LIST] == ["ema.pt", "decoder.pt"]
                  and all(ema_speech_service.HUB_CACHE_DIR in path for path in LOADED_PATH_LIST), str(LOADED_PATH_LIST))


def test_a_machine_without_the_model_says_so_lists_no_voice_and_loads_nothing(monkeypatch):
    _put_machine(monkeypatch=monkeypatch, is_downloaded=False)
    reason = serve_models_command._find_unavailable_reason(model_id="ema", backend="cpu")
    with pytest.raises(tts_service.NarrationUnavailable) as refused:
        tts_service.ENGINES["ema"](text="Merhaba.", voice="lightning", speed=1.0, language="tr", mood="calm")
    harness.check("the reason names the missing model", reason is not None and "canberkkkkkk/ema-lightning" in reason, str(reason))
    harness.check("a request is refused with the same reason", str(refused.value) == reason, str(refused.value))
    harness.check("nothing was loaded", LOADED_PATH_LIST == [], str(LOADED_PATH_LIST))
    harness.check("no voice is listed", _list_ema_voices() == [], str(_list_ema_voices()))


def test_a_machine_without_the_package_says_so(monkeypatch):
    _put_machine(monkeypatch=monkeypatch, is_downloaded=True)
    monkeypatch.setitem(sys.modules, "ema_lightning", None)   # Python's own mark for a package that cannot be imported
    reason = ema_speech_service.find_unavailable_reason()
    harness.check("the reason names the missing package", reason is not None and "package ema-lightning" in reason, str(reason))


@pytest.mark.parametrize(("voice", "language", "wanted"), [("lightning", "en", "only Turkish"), ("female_1", "tr", "'female_1'")])
def test_another_language_or_another_voice_is_refused_by_name(monkeypatch, voice, language, wanted):
    _put_machine(monkeypatch=monkeypatch, is_downloaded=True)
    with pytest.raises(tts_service.NarrationUnavailable) as refused:
        tts_service.ENGINES["ema"](text="Hello.", voice=voice, speed=1.0, language=language, mood="calm")
    harness.check(f"{voice} in {language} is refused, saying {wanted}", wanted in str(refused.value), str(refused.value))


def test_its_one_voice_is_listed_and_its_licence_is_told(monkeypatch):
    _put_machine(monkeypatch=monkeypatch, is_downloaded=True)
    harness.check("one Turkish voice is listed",
                  _list_ema_voices() == [{"engine": "ema", "id": "lightning", "label": "EMA Lightning, Turkish", "language": "tr",
                                          "kind": "stock"}], str(_list_ema_voices()))
    harness.check("the licence is told", speech_engine_facts.ENGINE_FACT_DICT["ema"]["licence"] == "Apache 2.0")


def test_it_is_loaded_and_freed_by_the_server(monkeypatch):
    _put_machine(monkeypatch=monkeypatch, is_downloaded=True)
    state_list = [ema_speech_service.is_ema_loaded()]
    ema_speech_service.load_ema()
    state_list.append(ema_speech_service.is_ema_loaded())
    ema_speech_service.release_ema()
    state_list.append(ema_speech_service.is_ema_loaded())
    harness.check("it is in memory only between the load and the release", state_list == [False, True, False], str(state_list))
