"""Higgs TTS 3 on a computer with no graphics chip for it: the 8-bit build of the model (5.1 GB), spoken by the server program of
audio.cpp on the processor.

This server starts the program the first time an Arabic line is asked for and ends it when the model is freed. It is set up once
`narration.higgs.serverProgram` names the program; `narration.higgs.voiceDir` holds each voice's recording and its words."""

from __future__ import annotations

import atexit
import os
import shutil
import threading
from pathlib import Path

import config
from models.child_server import ChildServer
from models.server_launch_settings import ServerLaunchSettings
from models.server_model_spec import ServerModelSpec
from services import child_server_service
from services import memory_release_service
from services import speech_engine_facts

HIGGS_NAME = "higgs"                                          # the model's id, the program's name for it and the setup's
HIGGS_VOICES = frozenset({"arabic-thaddeus"})                 # `<voice>.wav` and `<voice>.txt` in the voice folder
MODEL_ADDRESS = ("https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/main/Higgs-Audio-v3-TTS-4B-GGUF/"
                 "higgs-audio-v3-tts-4b-q8_0.gguf")
MODEL_FILE = "higgs-tts-3-gguf/higgs-audio-v3-tts-4b-q8_0.gguf"   # its place under the models folder
SETUP_COMMAND = "mvs-sp setup-model-server --models higgs"
MEMORY_GB = 6.9                                               # its peak while it spoke a line of 7.4 s
SEED = 42                                                     # the numbers `model_server/higgs_voice_server.py` speaks with too
TEMPERATURE = 0.7
TOP_P = 0.95
HEALTH_PATH = "/health"                                       # it answers once the model is in memory; its printed line stays in a buffer
SERVER_LOG_PATH = config.PLAYBOOK_ROOT / ".cache" / "higgs-server.log"
VOICE_COPY_DIR = config.PLAYBOOK_ROOT / ".cache" / "higgs-voices"   # the recordings with the list of their words, as the program reads them
VOICE_LIST_FILE = "prompt_text"                               # one line for each recording: `<voice>|<its words>`
SERVER_START_LIMIT_S = 300                                    # reading 5.1 GB from a slow disk

HIGGS_FACT_DICT = speech_engine_facts.ENGINE_FACT_DICT[HIGGS_NAME]
HIGGS_MODEL = ServerModelSpec(kind=HIGGS_FACT_DICT["kind"], name=HIGGS_NAME, repository="", file_patterns=(),
                              does=HIGGS_FACT_DICT["does"], helper_file_list=((MODEL_ADDRESS, MODEL_FILE),),
                              full_name=HIGGS_FACT_DICT["full_name"], maker=HIGGS_FACT_DICT["maker"],
                              licence=HIGGS_FACT_DICT["licence"], conditions=HIGGS_FACT_DICT["conditions"],
                              credit_line=HIGGS_FACT_DICT["credit_line"], memory_gb=MEMORY_GB)


class HiggsProgramFailed(RuntimeError):
    """The program cannot speak: the message says why in plain words."""


_running_server: ChildServer | None = None
_start_lock = threading.Lock()


def is_set_up() -> bool:
    """Do this computer's settings name the program, so this server speaks Higgs itself?"""

    return bool(config.settings.narration.higgs.server_program)


def find_model_path() -> Path:
    """Give me where the 8-bit model file is, or would be, in the models folder."""

    return config.MODELS_DIR / MODEL_FILE


def _list_missing_voice_files() -> list[str]:
    voice_dir = Path(config.settings.narration.higgs.voice_dir)

    return [f"{voice}{suffix}" for voice in sorted(HIGGS_VOICES) for suffix in (".wav", ".txt")
            if not (voice_dir / f"{voice}{suffix}").is_file()]


def find_unavailable_reason() -> str | None:
    """Give me, in plain words, why the program cannot speak on this computer, or None when it can."""

    higgs_settings = config.settings.narration.higgs
    if not Path(higgs_settings.server_program).is_file():
        return f"audio.cpp's server program is not at {higgs_settings.server_program}: set `narration.higgs.serverProgram` to it"
    if not find_model_path().is_file():
        return f"not installed: run `{SETUP_COMMAND}` on the machine that runs the server"
    if not higgs_settings.voice_dir:
        return "no voice to copy: set `narration.higgs.voiceDir` to the folder of each voice's .wav and .txt"
    missing_list = _list_missing_voice_files()
    if missing_list:
        return f"no voice to copy: {higgs_settings.voice_dir} lacks {', '.join(missing_list)}"

    return None


def copy_voices() -> Path:
    """Give me a folder with each voice's recording and the one list of their words the program reads."""

    voice_dir = Path(config.settings.narration.higgs.voice_dir)
    VOICE_COPY_DIR.mkdir(parents=True, exist_ok=True)
    line_list = []
    for voice in sorted(HIGGS_VOICES):
        shutil.copyfile(src=voice_dir / f"{voice}.wav", dst=VOICE_COPY_DIR / f"{voice}.wav")
        words = " ".join((voice_dir / f"{voice}.txt").read_text(encoding="utf-8-sig").split())
        line_list.append(f"{voice}|{words}\n")
    (VOICE_COPY_DIR / VOICE_LIST_FILE).write_text("".join(line_list), encoding="utf-8")

    return VOICE_COPY_DIR


def build_launch(port: int,
                 voice_dir: Path) -> ServerLaunchSettings:
    """Give me what starts the program on `port`, on the 8-bit model and the voices of `voice_dir`, with half the processor's
    threads."""

    program = Path(config.settings.narration.higgs.server_program)
    thread_count = max(1, (os.cpu_count() or 2) // 2)
    command = [str(program), "--host", "127.0.0.1", "--port", str(port), "--no-ui",
               "--backend", "cpu", "--threads", str(thread_count),
               "--family", "higgs_audio_tts", "--model", str(find_model_path()), "--model-id", HIGGS_NAME,
               "--task", "clon", "--voice-dir", str(voice_dir), "--busy-timeout-ms", "0",
               "--seed", str(SEED), "--temperature", str(TEMPERATURE), "--top-p", str(TOP_P)]

    return ServerLaunchSettings(command=command, environment=dict(os.environ), working_dir=program.parent, health_path=HEALTH_PATH)


def stop_server() -> None:
    """End the program this process started, if it runs."""

    global _running_server
    server, _running_server = _running_server, None
    child_server_service.stop_child_server(server=server)


def is_higgs_loaded() -> bool:
    """Does the program this process started run, with the model in memory?"""

    return child_server_service.is_child_server_running(server=_running_server)


def _start_server() -> ChildServer:
    reason = find_unavailable_reason()
    if reason is not None:
        raise HiggsProgramFailed(f"Higgs cannot speak: {reason}")
    port = child_server_service.find_free_port()
    server = child_server_service.start_child_server(launch=build_launch(port=port, voice_dir=copy_voices()), port=port,
                                                     log_path=SERVER_LOG_PATH, start_limit_s=SERVER_START_LIMIT_S)
    if server is None:
        raise HiggsProgramFailed(f"audio.cpp's server program did not come up (see {SERVER_LOG_PATH}); its portable build runs on "
                                 f"every x86 processor")
    atexit.register(stop_server)

    return server


def find_server_url() -> str:
    """Give me the address of the program up to and including `/v1`, started now when it does not run."""

    global _running_server
    with _start_lock:
        if not is_higgs_loaded():
            _running_server = _start_server()

        return f"http://127.0.0.1:{_running_server.port}/v1"


def load_higgs() -> None:
    """Start the program now, so its next line starts at once."""

    find_server_url()


def release_higgs() -> None:
    """End the program and free the memory the model holds."""

    stop_server()
    memory_release_service.release_unused_memory()
