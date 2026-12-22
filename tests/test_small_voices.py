"""Kokoro and Piper are installed by the setup command like every other model. The downloads are stand-ins."""

from __future__ import annotations

from pathlib import Path

import config
from services import asset_fetch_service
from services import model_facts_service
from services import server_model_service
from services import small_voice_service


def _write_file(address: str,
                path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(address.encode())


def test_the_setup_downloads_every_file_of_kokoro_and_the_voice_then_counts_as_installed(monkeypatch, tmp_path):
    monkeypatch.setattr(config, "MODELS_DIR", tmp_path)
    monkeypatch.setattr(asset_fetch_service, "fetch_file", _write_file)
    kokoro = small_voice_service.KOKORO_SETUP_MODEL
    assert "--models kokoro" in small_voice_service.find_unavailable_reason(model_id="kokoro")
    assert server_model_service.list_missing_models(model_list=[kokoro]) == [kokoro]
    server_model_service.install_model(kokoro)
    assert sorted(path.name for path in (tmp_path / "kokoro").iterdir()) == ["kokoro-v1.0.int8.onnx", "voices-v1.0.bin"]
    assert small_voice_service.find_unavailable_reason(model_id="kokoro") is None
    assert server_model_service.list_missing_models(model_list=[kokoro]) == []


def test_piper_is_unavailable_with_no_voice_and_speaks_with_one(monkeypatch, tmp_path):
    monkeypatch.setattr(small_voice_service, "PIPER_DIR", tmp_path)
    assert "--models piper" in small_voice_service.find_unavailable_reason(model_id="piper")
    (tmp_path / "de_DE-thorsten-medium.onnx").write_bytes(b"voice")
    assert small_voice_service.find_unavailable_reason(model_id="piper") is None


def test_the_setup_puts_each_file_where_the_voice_looks_for_it():
    kokoro_path_list = [config.MODELS_DIR / path for _, path in small_voice_service.KOKORO_SETUP_MODEL.helper_file_list]
    assert kokoro_path_list == [small_voice_service.KOKORO_MODEL, small_voice_service.KOKORO_VOICES]
    assert all((config.MODELS_DIR / path).parent == small_voice_service.PIPER_DIR
               for _, path in small_voice_service.PIPER_SETUP_MODEL.helper_file_list)


def test_each_small_voice_is_listed_once_with_its_own_record():
    id_list = model_facts_service.list_model_id_list()
    assert [id_list.count(name) for name in ("kokoro", "piper")] == [1, 1]
    assert model_facts_service.describe_model(model_id="kokoro")["repository"] == "hexgrad/Kokoro-82M"
