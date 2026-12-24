"""The 8-bit Higgs TTS 3 on a computer's processor: the model server starts audio.cpp's program for the first line, lists the model
with what it lacks, and ends the program when the model is freed. The program is a small stand-in script: no model is loaded."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

from support import harness

import config
from cli import serve_models_command
from models.host_device import HostDeviceSpec
from models.speech_request import SpeechRequest
from services import higgs_program_service
from services import higgs_speech_service
from services import model_facts_service
from services import server_model_service
from services import tts_service

WORDS = "هَذِهِ أَدَاةٌ قَدِيمَةْ."
# audio.cpp's program, replaced: it writes down its command and each request, and answers every line with half a second of silence
STAND_IN_PROGRAM = """#!{python}
import http.server, io, json, pathlib, sys, wave
note_dir = pathlib.Path({note_dir!r})
(note_dir / "command.json").write_text(json.dumps(sys.argv[1:]), encoding="utf-8")
buffer = io.BytesIO()
with wave.open(buffer, "wb") as sound:
    sound.setnchannels(1), sound.setsampwidth(2), sound.setframerate(24000), sound.writeframes(bytes(24000))

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200 if self.path == "/health" else 404)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        (note_dir / "request.json").write_bytes(body)
        self.send_response(200)
        self.send_header("Content-Length", str(len(buffer.getvalue())))
        self.end_headers()
        self.wfile.write(buffer.getvalue())

    def log_message(self, *args):
        pass

port = int(sys.argv[sys.argv.index("--port") + 1])
server = http.server.HTTPServer(("127.0.0.1", port), Handler)
print(f"audiocpp_server listening on http://127.0.0.1:{{port}}")          # kept in its output buffer, as the real program keeps it
server.serve_forever()
"""


@pytest.fixture
def higgs_computer(monkeypatch, tmp_path):
    """A computer whose settings name the program, with the model's file and the voice in place; every file sits in `tmp_path`."""

    program = tmp_path / "audiocpp_server"
    program.write_text(STAND_IN_PROGRAM.format(python=sys.executable, note_dir=str(tmp_path)), encoding="utf-8")
    program.chmod(0o755)
    voice_dir = tmp_path / "voices"
    voice_dir.mkdir()
    (voice_dir / "arabic-thaddeus.wav").write_bytes(b"RIFF")
    (voice_dir / "arabic-thaddeus.txt").write_text(f"{WORDS}\n", encoding="utf-8")
    model_path = tmp_path / "models" / higgs_program_service.MODEL_FILE
    model_path.parent.mkdir(parents=True)
    model_path.write_bytes(b"12345")
    higgs_settings = config.HiggsSettings(server_program=str(program), voice_dir=str(voice_dir))
    narration = config.settings.narration.model_copy(update={"higgs": higgs_settings})
    monkeypatch.setattr(config.settings, "narration", narration)
    monkeypatch.setattr(config, "MODELS_DIR", tmp_path / "models")
    monkeypatch.setattr(higgs_program_service, "VOICE_COPY_DIR", tmp_path / "cache" / "higgs-voices")
    monkeypatch.setattr(higgs_program_service, "SERVER_LOG_PATH", tmp_path / "cache" / "higgs-server.log")
    monkeypatch.delenv(higgs_speech_service.HIGGS_URL_ENV, raising=False)
    yield tmp_path
    higgs_program_service.stop_server()


def _speak() -> tuple:
    return tts_service.synthesize_speech(request=SpeechRequest(engine="higgs", voice="arabic-thaddeus", text="مَرْحَبًا.", speed=1.0,
                                                               language="ar", mood="neutral"))


def test_the_first_line_starts_the_program_on_the_model_and_the_voice_and_freeing_the_model_ends_it(higgs_computer):
    residency = serve_models_command.build_residency_dict(device=HostDeviceSpec("cpu", "cpu"))["higgs"]
    harness.check("before the first line the model is not in memory", residency.is_loaded() is False)
    samples, rate = _speak()
    harness.check("the line comes back as half a second at 24 kHz", (len(samples), rate) == (12000, 24000), f"{len(samples)} {rate}")
    command = json.loads((higgs_computer / "command.json").read_text(encoding="utf-8"))
    value_dict = {name: command[command.index(name) + 1]
                  for name in ("--host", "--backend", "--model", "--model-id", "--voice-dir", "--seed")}
    harness.check("the program runs on the processor, on the model's file, heard by this computer only",
                  value_dict == {"--host": "127.0.0.1", "--backend": "cpu", "--model": str(higgs_program_service.find_model_path()),
                                 "--model-id": "higgs", "--voice-dir": str(higgs_program_service.VOICE_COPY_DIR), "--seed": "42"},
                  str(command))
    voice_copy_dir = Path(value_dict["--voice-dir"])
    harness.check("it finds the recording and one line with the recording's name and words",
                  (voice_copy_dir / "arabic-thaddeus.wav").is_file()
                  and (voice_copy_dir / "prompt_text").read_text(encoding="utf-8") == f"arabic-thaddeus|{WORDS}\n")
    request = json.loads((higgs_computer / "request.json").read_text(encoding="utf-8"))
    harness.check("it is asked for the voice and the text", (request["voice"], request["input"]) == ("arabic-thaddeus", "مَرْحَبًا."),
                  str(request))
    harness.check("the model is in memory until it is freed", residency.is_loaded() is True and residency.memory_control == "server")
    residency.unload()
    harness.check("freeing it ends the program", residency.is_loaded() is False)


def test_a_program_whose_output_stays_in_its_buffer_still_speaks_the_first_line_defect(higgs_computer, monkeypatch):
    # The defect: in the container the first Arabic line got no answer for 5 minutes and then a refusal, though the program was up.
    # The fix: the start asks the program's own health address, and no longer waits for a printed line that sits in its buffer.
    monkeypatch.setattr(higgs_program_service, "SERVER_START_LIMIT_S", 5)
    samples, _ = _speak()
    harness.check("the line is spoken", len(samples) == 12000, str(len(samples)))
    harness.check("though the program's log holds no word of being up",
                  "listening" not in higgs_program_service.SERVER_LOG_PATH.read_text(encoding="utf-8"))


def test_the_model_is_listed_as_ready_with_its_size_and_memory(higgs_computer):
    harness.check("nothing is missing", higgs_speech_service.find_unavailable_reason() is None)
    facts = model_facts_service.describe_model(model_id="higgs")
    harness.check("its record gives the file's size and the measured memory", (facts["size_on_disk_bytes"], facts["memory_gb"]) == (5, 6.9),
                  str(facts))


@pytest.mark.parametrize(("missing_path", "said"), [("audiocpp_server", "narration.higgs.serverProgram"),
                                                    (f"models/{higgs_program_service.MODEL_FILE}", "setup-model-server --models higgs"),
                                                    ("voices/arabic-thaddeus.txt", "arabic-thaddeus.txt")])
def test_a_missing_file_is_named_in_the_list_and_refuses_the_line(higgs_computer, missing_path, said):
    (higgs_computer / missing_path).unlink()
    reason = higgs_speech_service.find_unavailable_reason()
    harness.check("the model list says what is missing", reason is not None and said in reason, str(reason))
    with pytest.raises(tts_service.NarrationUnavailable, match="Higgs cannot speak"):
        _speak()


def test_a_program_that_ends_at_its_start_is_refused_naming_its_log(higgs_computer):
    program = higgs_computer / "audiocpp_server"
    program.write_text(f"#!{sys.executable}\nraise SystemExit('Illegal instruction')\n", encoding="utf-8")
    with pytest.raises(tts_service.NarrationUnavailable, match="higgs-server.log"):
        _speak()


def test_the_setup_offers_the_model_only_where_the_settings_name_the_program(higgs_computer, monkeypatch):
    offered = [model for model in server_model_service.list_server_models() if model.name == "higgs"]
    harness.check("the setup offers it once, from its own address into the models folder",
                  [model.helper_file_list for model in offered]
                  == [((higgs_program_service.MODEL_ADDRESS, higgs_program_service.MODEL_FILE),)], str(offered))
    is_missing_list = []
    for _ in range(2):
        missing_list = server_model_service.list_missing_models(model_list=offered, list_installed_image_names=frozenset)
        is_missing_list.append(bool(missing_list))
        higgs_program_service.find_model_path().unlink(missing_ok=True)
    harness.check("it counts as installed with its file and as missing without it", is_missing_list == [False, True],
                  str(is_missing_list))
    monkeypatch.setattr(config.settings, "narration", config.settings.narration.model_copy(update={"higgs": config.HiggsSettings()}))
    harness.check("a computer with no such program is not told that the model is missing",
                  "higgs" not in [model.name for model in server_model_service.list_server_models()])
    residency = serve_models_command.build_residency_dict(device=HostDeviceSpec("cpu", "cpu"))["higgs"]
    harness.check("and its Higgs stays another program's", residency.memory_control == "other-program", residency.memory_control)
