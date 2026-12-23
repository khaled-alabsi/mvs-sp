"""`mvs-sp serve-nano` and `mvs-sp serve-higgs` start their server with this machine's settings. No server is started."""

from __future__ import annotations

import importlib.util
import logging
import subprocess
from types import ModuleType, SimpleNamespace

import pytest

import cli
import config

NARRATION = config.NarrationSettings.model_validate({
    "nano": {"python": "/nano/python", "codeDir": "/nano/code", "modelDir": "/nano/model", "tokenizerDir": "/nano/tokenizer",
             "voiceRecording": "/voices/speaker.wav"},
    "higgs": {"python": "/higgs/python", "modelsDir": "/higgs/models", "voiceDir": "/voices/higgs"}})


def _run_command(monkeypatch,
                 narration: config.NarrationSettings,
                 command_line: list[str]) -> tuple[int, list[list[str]]]:
    started_list = []

    def _record_start(command, check):
        started_list.append(command)
        return SimpleNamespace(returncode=0)

    monkeypatch.setattr(config, "settings", SimpleNamespace(narration=narration))
    monkeypatch.setattr(subprocess, "run", _record_start)
    args = cli.build_parser().parse_args(command_line)
    args.logger = logging.getLogger("voice-server-test")

    return cli.HANDLERS[args.command](args), started_list


def _load_server(server_path: str) -> ModuleType:
    spec = importlib.util.spec_from_file_location("voice_server_under_test", server_path)
    server = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(server)

    return server


def _read_as_the_server_does(command: list[str]) -> dict:
    return vars(_load_server(command[1]).build_parser().parse_args(command[2:]))


@pytest.mark.parametrize(("command", "python", "expected"), [
    ("serve-nano", "/nano/python", {"port": 9001, "code_dir": "/nano/code", "model_dir": "/nano/model",
                                    "tokenizer_dir": "/nano/tokenizer", "voice_recording": "/voices/speaker.wav"}),
    ("serve-higgs", "/higgs/python", {"port": 9001, "models_dir": "/higgs/models", "voice_dir": "/voices/higgs"})])
def test_the_server_gets_every_folder_from_the_settings(monkeypatch, command, python, expected):
    exit_code, started_list = _run_command(monkeypatch=monkeypatch, narration=NARRATION, command_line=[command, "--port", "9001"])
    assert exit_code == 0 and [started[0] for started in started_list] == [python]
    received = _read_as_the_server_does(started_list[0])
    assert {name: received[name] for name in expected} == expected


@pytest.mark.parametrize(("higgs_settings", "device"), [({}, "cuda"), ({"device": "mps"}, "mps")])
def test_higgs_runs_on_the_chip_the_settings_name_defect(monkeypatch, higgs_settings, device):
    # Defect: the Higgs server put the model on an NVIDIA card whatever the machine, so on a Mac it stopped while loading.
    # Fix: the setting `narration.higgs.device` names the chip ("mps" on a Mac); left out, it stays the NVIDIA card.
    narration = config.NarrationSettings.model_validate({
        "higgs": {"python": "/higgs/python", "modelsDir": "/higgs/models", "voiceDir": "/voices/higgs", **higgs_settings}})
    exit_code, started_list = _run_command(monkeypatch=monkeypatch, narration=narration, command_line=["serve-higgs"])
    assert exit_code == 0
    assert _read_as_the_server_does(started_list[0])["device"] == device


@pytest.mark.parametrize(("device", "free_pages", "file_pages", "is_loaded"), [
    ("mps", 75_000, 200_000, False),                          # 1.1 GB unused and 3.1 GB of file cache: too little
    ("mps", 600_000, 400_000, True),                          # 9.2 GB and 6.1 GB: enough
    ("cuda", 75_000, 200_000, True)])                         # an NVIDIA card has its own memory: main memory is not asked
def test_higgs_does_not_load_on_a_mac_with_too_little_free_memory_defect(monkeypatch, capsys, device, free_pages, file_pages, is_loaded):
    # Defect: the server loaded its 9.5 GB model on a Mac with 1.2 GB of unused memory, and the Mac restarted minutes later.
    # Fix: on a Mac it reads the free memory first, and with under 14 GB it says so and loads nothing.
    exit_code, started_list = _run_command(monkeypatch=monkeypatch, narration=NARRATION, command_line=["serve-higgs"])
    assert exit_code == 0
    server = _load_server(started_list[0][1])
    memory_text = ("Mach Virtual Memory Statistics: (page size of 16384 bytes)\n"
                   f"Pages free:                 {free_pages}.\nPages active:               495834.\n"
                   f"Pages speculative:               0.\nFile-backed pages:          {file_pages}.\n")
    loaded_list = []
    monkeypatch.setattr(server.subprocess, "run", lambda command, **options: SimpleNamespace(stdout=memory_text))
    monkeypatch.setattr(server, "HiggsVoice", lambda **folders: loaded_list.append(folders))
    monkeypatch.setattr(server, "ThreadingHTTPServer", lambda address, handler: SimpleNamespace(serve_forever=lambda: None,
                                                                                                server_close=lambda: None))
    exit_code = server.main(["--models-dir", "/higgs/models", "--voice-dir", "/voices/higgs", "--device", device])
    assert (exit_code, len(loaded_list)) == ((0, 1) if is_loaded else (1, 0))
    assert ("4.2 GB of free memory" in capsys.readouterr().out) == (not is_loaded)


@pytest.mark.parametrize(("command", "setting_list"), [
    ("serve-nano", ["python", "codeDir", "modelDir", "tokenizerDir", "voiceRecording"]),
    ("serve-higgs", ["python", "modelsDir", "voiceDir"])])
def test_a_machine_without_the_folders_is_told_each_setting_to_write_defect(monkeypatch, caplog, command, setting_list):
    # Defect: both commands started a Python in one computer's own folder, so on every other machine they failed on a path nobody set.
    # Fix: the folders are settings, and a command with one missing names each of them and starts nothing.
    exit_code, started_list = _run_command(monkeypatch=monkeypatch, narration=config.NarrationSettings(), command_line=[command])
    assert exit_code == 1 and started_list == []
    voice = command.removeprefix("serve-")
    assert [f"narration.{voice}.{setting}" in caplog.text for setting in setting_list] == [True] * len(setting_list)
    assert "playbook.local.json" in caplog.text
