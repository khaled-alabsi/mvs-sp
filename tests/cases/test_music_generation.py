"""New music from a description with the five music models behind `POST /v1/audio/music`: the host side. Each model runs as a
program of its own in its own Python environment; here that program is a stand-in that writes a sound, so no model is
loaded and nothing is downloaded. What a test checks is the command each model's program is given, the sound that comes
back, and why a model that cannot run here says so."""

from __future__ import annotations

import importlib.util
import json
import os
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest
import soundfile

from support import harness

import config
from models.music_job import MusicJobSpec
from models.music_request import MadeMusicResult
from models.music_request import MusicRequest
from models.server_model_errors import GraphicsCardBusyError
from models.server_model_errors import MusicNotMadeError
from services import graphics_card_service
from services import music_generation_service
from services import server_model_service

SAMPLE_RATE = 48000
ACE_STEP = music_generation_service.ACE_STEP_MODEL.name
MAGENTA = music_generation_service.MAGENTA_MODEL.name
HEARTMULA = music_generation_service.HEARTMULA_MODEL.name
STABLE_SMALL = music_generation_service.STABLE_AUDIO_SMALL_MODEL.name
STABLE_MEDIUM = music_generation_service.STABLE_AUDIO_MEDIUM_MODEL.name
ACE_MUSIC = music_generation_service.ACE_MUSIC_MODEL.name
# a stand-in for the `acemusic` program: it writes each call's arguments and service address as one line of its log, and
# on `run` writes a file at `-o`, or fails when its folder holds a file named `fail-run`. Its `serve` runs until `service stop`, which
# a file named `deaf` makes it ignore, or ends at once with a file named `fail-serve`; `ps` says the words of `readiness.txt` in turn
STAND_IN_ACEMUSIC_TEXT = """import json, os, sys, time
from pathlib import Path
folder = Path(__file__).parent
with open(folder / "calls.jsonl", "a", encoding="utf-8") as log:
    log.write(json.dumps({"arguments": sys.argv[1:], "host": os.environ.get("ACEMUSIC_HOST")}) + "\\n")
if sys.argv[1] == "serve":
    (folder / "serve.pid").write_text(str(os.getpid()), encoding="utf-8")
    if (folder / "fail-serve").exists():
        print("no weights found")
        sys.exit(1)
    end = time.monotonic() + 20
    while time.monotonic() < end and not (folder / "stopped").exists():
        time.sleep(0.01)
if sys.argv[1:] == ["service", "stop"] and not (folder / "deaf").exists():
    (folder / "stopped").write_text("", encoding="utf-8")
if sys.argv[1] == "ps":
    readiness_path = folder / "readiness.txt"
    first, *rest = readiness_path.read_text(encoding="utf-8").split() if readiness_path.exists() else ["ready"]
    readiness_path.write_text(" ".join(rest or [first]), encoding="utf-8")
    print("No service answers" if first == "silent" else json.dumps({"running": True, "readiness": first}))
if sys.argv[1] == "run":
    if (folder / "fail-run").exists():
        print("out of memory", file=sys.stderr)
        sys.exit(3)
    Path(sys.argv[sys.argv.index("-o") + 1]).write_bytes(b"RIFF")
"""


class _StandInProgram:
    """Stands in for a music model's program: it writes a stereo tone as long as the command asks to the file the command
    names (`--output` or `--save_path`), or to `generated.wav` in the work folder when the command names none, or fails;
    it keeps the command, the environment and the folders it found."""

    def __init__(self,
                 return_code: int = 0,
                 error_text: str = "",
                 is_writing: bool = True) -> None:
        self.return_code = return_code
        self.error_text = error_text
        self.is_writing = is_writing
        self.command_list: list[list[str]] = []
        self.environment_list: list[dict] = []
        self.link_dict: dict[str, Path] = {}                 # the folders the work folder links to the weights, by name

    def __call__(self,
                 command: list[str],
                 environment: dict[str, str],
                 work_folder: Path) -> SimpleNamespace:
        self.command_list.append(command)
        self.environment_list.append(environment)
        for link in work_folder.rglob("*"):
            if link.is_symlink():
                self.link_dict[link.name] = link.resolve()
        if "--seconds" in command:
            seconds = float(command[command.index("--seconds") + 1])
        elif "--duration" in command:
            seconds = float(command[command.index("--duration") + 1])
        else:
            seconds = int(command[command.index("--max_audio_length_ms") + 1]) / 1000
        output_path = work_folder / "generated.wav"
        for flag in ("--output", "--save_path"):
            if flag in command:
                output_path = Path(command[command.index(flag) + 1])
        if self.is_writing:
            tone = 0.3 * np.sin(2 * np.pi * 220 * np.arange(int(SAMPLE_RATE * seconds)) / SAMPLE_RATE)
            soundfile.write(file=output_path.with_suffix(".wav") if output_path.suffix == ".mp3" else output_path,
                            data=np.stack([tone, tone], axis=1), samplerate=SAMPLE_RATE, format="WAV", subtype="PCM_16")
            if output_path.suffix == ".mp3":
                output_path.with_suffix(".wav").rename(output_path)

        return SimpleNamespace(returncode=self.return_code, stdout="", stderr=self.error_text)


class _Seams:
    """The settings, the folders of the weights and the program a test replaces, put back by `restore`."""

    def __init__(self,
                 program: _StandInProgram,
                 directory: str = "/models/program",
                 python: str = "/models/program/.venv/bin/python") -> None:
        self.saved_music = config.settings.music
        self.saved_program = music_generation_service._run_music_program
        self.saved_finder = music_generation_service._find_checkpoint_dir
        self.saved_hub_environment_builder = music_generation_service._build_hub_environment
        self.weights_root = Path(tempfile.mkdtemp())
        program_settings = config.MusicProgramSettings(directory=directory, python=python)
        config.settings.music = config.MusicSettings(ace_step=program_settings, magenta_rt=program_settings,
                                                     heartmula=program_settings, stable_audio=program_settings,
                                                     ace_music=config.AceMusicSettings(directory=directory))
        music_generation_service._run_music_program = program
        music_generation_service._find_checkpoint_dir = self._find_weights
        music_generation_service._build_hub_environment = lambda model: {"HF_HUB_CACHE": str(self.weights_root)}

    def _find_weights(self,
                      repository: str,
                      file_patterns: tuple[str, ...]) -> Path:
        weights_dir = self.weights_root / repository.replace("/", "--")
        weights_dir.mkdir(exist_ok=True)
        (weights_dir / "config.json").write_text("{}", encoding="utf-8")

        return weights_dir

    def find_weights_dir(self,
                         repository: str) -> Path:
        return (self.weights_root / repository.replace("/", "--")).resolve()

    def restore(self) -> None:
        config.settings.music = self.saved_music
        music_generation_service._run_music_program = self.saved_program
        music_generation_service._find_checkpoint_dir = self.saved_finder
        music_generation_service._build_hub_environment = self.saved_hub_environment_builder


def _make(model: str,
          description: str = "calm piano",
          seconds: float = 12.5,
          program: _StandInProgram | None = None) -> tuple[_StandInProgram, _Seams, np.ndarray, int]:
    """Make music with `model` through a stand-in program: give me the program, the seams (restored), the samples and the rate."""

    program = program or _StandInProgram()
    seams = _Seams(program=program)
    try:
        made = music_generation_service.make_music(MusicRequest(model=model, description=description, seconds=seconds))
    finally:
        seams.restore()

    return program, seams, made.samples, made.sample_rate


def test_a_music_request_that_names_no_model_is_made_by_stable_audio_small_not_by_ace_step_defect():
    # Defect: a music request with no model went to ACE-Step 1.5, which holds up to 30.9 GB while it works and restarted
    # the owner's 32 GB Mac. Fix: Stable Audio 3 small-music, which held 4.04 GB there, is first in the list, the default.
    first_model = music_generation_service.MUSIC_MODEL_LIST[0]
    harness.check("the server's default music model is Stable Audio 3 small-music", first_model.name == STABLE_SMALL,
                  first_model.name)


def test_acestep_is_run_by_its_entry_script_in_its_own_python_on_the_weights_of_the_models_folder_with_no_network():
    program, seams, samples, rate = _make(model=ACE_STEP)
    command = program.command_list[0]
    harness.check("the program is ACE-Step's own Python running this program's entry script",
                  command[0] == "/models/program/.venv/bin/python"
                  and Path(command[1]) == music_generation_service.ACE_STEP_ENTRY_PATH and Path(command[1]).is_file(),
                  str(command))
    harness.check("it is given ACE-Step's folder, the description and the length",
                  command[command.index("--acestep-dir") + 1] == "/models/program"
                  and command[command.index("--description") + 1] == "calm piano"
                  and float(command[command.index("--seconds") + 1]) == 12.5, str(command))
    harness.check("its `checkpoints` folder is the weights in the models folder",
                  program.link_dict["checkpoints"] == seams.find_weights_dir("ACE-Step/Ace-Step1.5"), str(program.link_dict))
    harness.check("it may not reach the network", program.environment_list[0]["HF_HUB_OFFLINE"] == "1"
                  and program.environment_list[0]["TRANSFORMERS_OFFLINE"] == "1", str(program.environment_list[0]))
    harness.check("the music is stereo at the model's rate and as long as asked",
                  rate == SAMPLE_RATE and samples.shape == (int(12.5 * SAMPLE_RATE), 2) and samples.dtype == np.float32,
                  str((rate, samples.shape, samples.dtype)))


def test_acestep_music_shorter_than_its_shortest_is_made_at_that_length_and_cut_to_the_length_asked():
    program, _, samples, rate = _make(model=ACE_STEP, seconds=3.0)
    command = program.command_list[0]
    harness.check("ACE-Step is asked for its shortest piece",
                  float(command[command.index("--seconds") + 1]) == music_generation_service.MIN_SECONDS, str(command))
    harness.check("the answer is cut to the 3 seconds asked for", len(samples) == 3 * rate, str(len(samples)))


def test_the_python_of_a_programs_environment_is_found_in_its_folder_when_the_settings_name_none():
    program = _StandInProgram()
    seams = _Seams(program=program, directory="/models/ace-step", python="")
    try:
        music_generation_service.make_music(MusicRequest(model=ACE_STEP, description="calm piano", seconds=10))
    finally:
        seams.restore()
    harness.check("the Python is the one in the folder's own `.venv`",
                  program.command_list[0][0] == "/models/ace-step/.venv/bin/python", str(program.command_list[0]))


def test_magenta_is_run_by_its_mrt_command_with_the_small_model_and_the_sound_it_writes_is_found_in_the_work_folder():
    program, _, samples, rate = _make(model=MAGENTA, seconds=8)
    command = program.command_list[0]
    harness.check("the command is `mrt mlx generate` of Magenta's environment with the prompt, the length and mrt2_small",
                  command[:3] == ["/models/program/.venv/bin/mrt", "mlx", "generate"]
                  and command[command.index("--prompt") + 1] == "calm piano"
                  and float(command[command.index("--duration") + 1]) == 8
                  and command[command.index("--model") + 1] == "mrt2_small", str(command))
    harness.check("the sound it wrote under a name of its own is the music", len(samples) == 8 * rate, str(len(samples)))


def test_heartmula_is_run_by_heartlibs_script_on_a_ckpt_folder_holding_its_two_models_with_the_description_as_tags():
    program, seams, samples, rate = _make(model=HEARTMULA, description="calm, warm piano", seconds=20)
    command = program.command_list[0]
    harness.check("the command is heartlib's script in HeartMuLa's Python",
                  command[0] == "/models/program/.venv/bin/python"
                  and command[1] == "/models/program/examples/run_music_generation.py", str(command))
    harness.check("the length is given in milliseconds and the version is 3B",
                  command[command.index("--max_audio_length_ms") + 1] == "20000"
                  and command[command.index("--version") + 1] == "3B", str(command))
    harness.check("the `ckpt` folder holds the music model and the decoder of the models folder",
                  program.link_dict["HeartMuLa-oss-3B"] == seams.find_weights_dir("HeartMuLa/HeartMuLa-oss-3B-happy-new-year")
                  and program.link_dict["HeartCodec-oss"] == seams.find_weights_dir("HeartMuLa/HeartCodec-oss-20260123"),
                  str(program.link_dict))
    harness.check("the sound comes back as long as asked", len(samples) == 20 * rate, str(len(samples)))


def test_stable_audio_small_and_medium_are_run_by_the_entry_script_with_their_own_model_key():
    for model, key in ((STABLE_SMALL, "small-music"), (STABLE_MEDIUM, "medium")):
        program, _, samples, rate = _make(model=model, seconds=30)
        command = program.command_list[0]
        harness.check(f"{model} runs the entry script of Stable Audio with the key {key!r}",
                      Path(command[1]) == music_generation_service.STABLE_AUDIO_ENTRY_PATH and Path(command[1]).is_file()
                      and command[command.index("--model-key") + 1] == key, str(command))
        harness.check(f"{model} gives 30 seconds of sound", len(samples) == 30 * rate, str(len(samples)))


def test_stable_audio_small_puts_its_ending_past_the_length_asked_defect():
    # Defect: the model ends its piece at the length it is asked for, so a track of 120 seconds faded to silence over its
    # last 17 seconds and had to be cut by hand. Fix: it is asked for a longer piece, and the track is cut to the length asked.
    program, _, samples, rate = _make(model=STABLE_SMALL, seconds=100)
    command = program.command_list[0]
    asked_seconds = float(command[command.index("--seconds") + 1])
    harness.check("the model is asked for the ending's seconds more", asked_seconds == 130, str(command))
    harness.check("the track lasts the length asked", len(samples) == 100 * rate, str(len(samples)))


def test_ace_music_is_run_by_its_entry_script_on_the_acemusic_program_and_the_weights_of_the_models_folder():
    program, seams, samples, rate = _make(model=ACE_MUSIC, seconds=45)
    command = program.command_list[0]
    acemusic_name = "acemusic.exe" if os.name == "nt" else "acemusic"
    harness.check("the server's own Python runs this program's entry script for ACE Music",
                  command[0] == sys.executable
                  and Path(command[1]) == music_generation_service.ACE_MUSIC_ENTRY_PATH and Path(command[1]).is_file(),
                  str(command))
    harness.check("it is given the `acemusic` program of the folder the settings name",
                  command[command.index("--acemusic") + 1] == str(Path("/models/program") / acemusic_name), str(command))
    harness.check("its models folder is the weights in the models folder",
                  Path(command[command.index("--models") + 1]).resolve()
                  == seams.find_weights_dir("ACE-Music/ACE-Music-V1-Flash"), str(command))
    harness.check("it is given the description and the length",
                  command[command.index("--description") + 1] == "calm piano"
                  and float(command[command.index("--seconds") + 1]) == 45, str(command))
    harness.check("it may not reach the network", program.environment_list[0]["HF_HUB_OFFLINE"] == "1",
                  str(program.environment_list[0]))
    harness.check("the music comes back as long as asked", len(samples) == 45 * rate, str(len(samples)))


class _SingingProgram(_StandInProgram):
    """Stands in for the entry script of a sung song: it also reads the words it was given and writes a score."""

    def __call__(self,
                 command: list[str],
                 environment: dict[str, str],
                 work_folder: Path) -> SimpleNamespace:
        self.words = Path(command[command.index("--lyrics-file") + 1]).read_text(encoding="utf-8")
        Path(command[command.index("--score-output") + 1]).write_text("X:1\nQ:1/4=185\n", encoding="utf-8")

        return super().__call__(command=command, environment=environment, work_folder=work_folder)


def _sing(card: str = "",
          needed_free_mib: int = 0,
          free_mib: int = 0,
          models_dir: str = "") -> tuple[_SingingProgram, MadeMusicResult]:
    """Make one sung song with ACE Music on a stand-in, on a card with `free_mib` free: give me the program and the song."""

    program = _SingingProgram()
    seams = _Seams(program=program)
    saved_reader = graphics_card_service.read_free_memory_mib
    graphics_card_service.read_free_memory_mib = lambda card: free_mib
    config.settings.music.ace_music = config.AceMusicSettings(directory="/models/program", card=card,
                                                              needed_free_mib=needed_free_mib, models_dir=models_dir)
    try:
        song = music_generation_service.make_music(MusicRequest(model=ACE_MUSIC, description="fast punk rock", seconds=180,
                                                                lyrics="[Verse]\nÜber den Zaun", seed=2509, has_score=True))
    finally:
        graphics_card_service.read_free_memory_mib = saved_reader
        seams.restore()

    return program, song


def test_ace_music_sings_the_words_it_is_given_with_the_seed_asked_and_gives_the_score_back():
    program, song = _sing()
    command = program.command_list[0]
    harness.check("the words reach the program letter for letter", program.words == "[Verse]\nÜber den Zaun", program.words)
    harness.check("the seed is the one asked for", command[command.index("--seed") + 1] == "2509", str(command))
    harness.check("a song of 180 seconds comes back whole, with its score",
                  len(song.samples) == 180 * song.sample_rate and song.score == "X:1\nQ:1/4=185\n", str((len(song.samples), song.score)))


def test_ace_music_runs_on_the_card_and_with_the_files_the_settings_name():
    program, _ = _sing(card="1", needed_free_mib=10700, free_mib=11700, models_dir="/own/acemusic")
    command, environment = program.command_list[0], program.environment_list[0]
    harness.check("the program sees only the card named, numbered as nvidia-smi does",
                  (environment["CUDA_VISIBLE_DEVICES"], environment["CUDA_DEVICE_ORDER"]) == ("1", "PCI_BUS_ID"), str(environment.get("CUDA_VISIBLE_DEVICES")))
    harness.check("the files are read from the folder named", command[command.index("--models") + 1] == str(Path("/own/acemusic")), str(command))


def test_a_song_is_not_started_on_a_card_with_too_little_free_memory():
    try:
        _sing(card="1", needed_free_mib=10700, free_mib=2048)
        harness.check("the song is refused", False, "it was made")
    except GraphicsCardBusyError as busy:
        harness.check("the reason says what is free and what the song needs", "2.0 GB" in str(busy) and "10.4 GB" in str(busy), str(busy))


def test_words_or_a_seed_sent_to_a_model_that_does_not_sing_are_refused_and_never_dropped():
    for request in (MusicRequest(model=ACE_STEP, description="calm piano", seconds=5, lyrics="la la"),
                    MusicRequest(model=ACE_STEP, description="calm piano", seconds=5, seed=3)):
        try:
            music_generation_service.check_request(request=request)
            harness.check("the request is refused", False, str(request))
        except ValueError as refused:
            harness.check("the refusal names the model that sings", ACE_MUSIC in str(refused), str(refused))


def test_ace_music_counts_as_installed_when_the_folder_the_settings_name_holds_its_files():
    folder = Path(tempfile.mkdtemp())
    saved = config.settings.music
    config.settings.music = config.MusicSettings(ace_music=config.AceMusicSettings(directory="/p", models_dir=str(folder)))
    try:
        is_empty_folder_enough = server_model_service._is_model_on_disk(music_generation_service.ACE_MUSIC_MODEL)
        for name in ("lm-int4", "dit", "decoder"):
            (folder / name).mkdir()
        is_installed = server_model_service._is_model_on_disk(music_generation_service.ACE_MUSIC_MODEL)
    finally:
        config.settings.music = saved
    harness.check("only a folder with all three parts counts", (is_empty_folder_enough, is_installed) == (False, True),
                  str((is_empty_folder_enough, is_installed)))


def _load_acemusic_entry():
    spec = importlib.util.spec_from_file_location("acemusic_entry", music_generation_service.ACE_MUSIC_ENTRY_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    return module


def _write_stand_in_acemusic(folder: Path) -> Path:
    """Give me a stand-in `acemusic` program in `folder` that this machine can start by its path."""

    script_path = folder / "stand_in_acemusic.py"
    script_path.write_text(STAND_IN_ACEMUSIC_TEXT, encoding="utf-8")
    if os.name == "nt":
        program_path = folder / "acemusic.cmd"
        program_path.write_text(f'@"{sys.executable}" "{script_path}" %*\n', encoding="utf-8")

        return program_path
    program_path = folder / "acemusic"
    program_path.write_text(f'#!/bin/sh\nexec "{sys.executable}" "{script_path}" "$@"\n', encoding="utf-8")
    program_path.chmod(0o755)

    return program_path


def _run_acemusic_entry(folder: Path,
                        extra_argument_list: list[str] | None = None) -> tuple[int, list[dict], Path]:
    """Run the ACE Music entry script on a stand-in `acemusic` in `folder`: give me its exit code, the stand-in's calls in
    order and the file it was asked to write."""

    entry = _load_acemusic_entry()
    entry.LOOK_EVERY_S = 0.0
    entry.STOP_TIMEOUT_S = 1.0
    program_path = _write_stand_in_acemusic(folder=folder)
    output_path = folder / "music.wav"
    saved_argv = sys.argv
    sys.argv = ["acemusic_entry.py", "--acemusic", str(program_path), "--models", str(folder / "weights"),
                "--description", "calm piano", "--seconds", "30", "--output", str(output_path), *(extra_argument_list or [])]
    try:
        exit_code = entry.main()
    finally:
        sys.argv = saved_argv
    call_text = (folder / "calls.jsonl").read_text(encoding="utf-8")
    call_list = [json.loads(line) for line in call_text.splitlines()]

    return exit_code, call_list, output_path


def _find_call(call_list: list[dict],
               word: str) -> list[str]:
    return next(call["arguments"] for call in call_list if call["arguments"][0] == word)


def _is_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False

    return True


def test_the_ace_music_entry_starts_the_service_on_the_models_folder_makes_the_piece_and_stops_the_service():
    folder = Path(tempfile.mkdtemp())
    exit_code, call_list, output_path = _run_acemusic_entry(folder=folder)
    step_list = [call["arguments"][:2] for call in call_list if call["arguments"][0] not in ("serve", "ps")]
    harness.check("it ends well and the piece is written", exit_code == 0 and output_path.is_file(), str(exit_code))
    harness.check("it makes one piece, then stops the service, which frees the model's memory",
                  step_list == [["run", "--quiet"], ["service", "stop"]], str(step_list))
    start_arguments, run_arguments = _find_call(call_list, "serve"), _find_call(call_list, "run")
    harness.check("the service reads the weights from the models folder given",
                  start_arguments[start_arguments.index("--models") + 1] == str(folder / "weights"), str(start_arguments))
    harness.check("all calls reach the one service it started, on the port it chose",
                  len({call["host"] for call in call_list}) == 1
                  and call_list[0]["host"].endswith(":" + start_arguments[start_arguments.index("--port") + 1]),
                  str(call_list))
    harness.check("the piece is instrumental, as long as asked, from the description, written as WAV",
                  run_arguments[run_arguments.index("--lyrics") + 1] == "[Instrumental]"
                  and run_arguments[run_arguments.index("--duration") + 1] == "30"
                  and run_arguments[-1] == "calm piano" and run_arguments[run_arguments.index("--format") + 1] == "wav",
                  str(run_arguments))


def test_the_ace_music_entry_passes_the_words_the_seed_and_the_scores_place_on_to_the_program():
    folder = Path(tempfile.mkdtemp())
    _, call_list, _ = _run_acemusic_entry(folder=folder, extra_argument_list=["--lyrics-file", "words.txt", "--seed", "2509",
                                                                              "--score-output", "song.abc"])
    start_arguments, run_arguments = _find_call(call_list, "serve"), _find_call(call_list, "run")
    harness.check("the service starts with the 4-bit files, the only ones here",
                  start_arguments[start_arguments.index("--precision") + 1] == "int4", str(start_arguments))
    harness.check("the song gets its words from the file, its seed and its score, and is not called instrumental",
                  run_arguments[run_arguments.index("--lyrics-file") + 1] == "words.txt"
                  and run_arguments[run_arguments.index("--seed") + 1] == "2509" and "--abc" in run_arguments
                  and run_arguments[run_arguments.index("--score-output") + 1] == "song.abc" and "--lyrics" not in run_arguments,
                  str(run_arguments))


def test_the_ace_music_entry_stops_the_service_when_the_piece_fails_and_ends_with_an_error():
    folder = Path(tempfile.mkdtemp())
    (folder / "fail-run").write_text("", encoding="utf-8")
    exit_code, call_list, output_path = _run_acemusic_entry(folder=folder)
    harness.check("it ends with an error and writes no piece", exit_code != 0 and not output_path.exists(), str(exit_code))
    harness.check("the service is stopped all the same", call_list[-1]["arguments"] == ["service", "stop"], str(call_list))


def test_a_service_that_loads_slowly_is_waited_for_and_makes_the_piece_defect():
    folder = Path(tempfile.mkdtemp())
    (folder / "readiness.txt").write_text("silent warming silent ready", encoding="utf-8")
    exit_code, call_list, output_path = _run_acemusic_entry(folder=folder)
    word_list = [call["arguments"][0] for call in call_list if call["arguments"][0] != "serve"]
    harness.check("the piece is made once the loading has ended, also when a question got no answer, and the service is stopped",
                  exit_code == 0 and output_path.is_file() and word_list == ["ps", "ps", "ps", "ps", "run", "service"], str((exit_code, word_list)))


def test_a_service_that_ends_while_it_loads_makes_no_piece_and_says_why(capsys):
    folder = Path(tempfile.mkdtemp())
    (folder / "readiness.txt").write_text("silent", encoding="utf-8")
    (folder / "fail-serve").write_text("", encoding="utf-8")
    exit_code, _, output_path = _run_acemusic_entry(folder=folder)
    error_text = capsys.readouterr().err
    harness.check("it ends with the service's own last line", exit_code != 0 and not output_path.exists() and "no weights found" in error_text, error_text)


@pytest.mark.skipif(os.name == "nt", reason="the stand-in's process is looked up the POSIX way")
def test_a_service_that_ignores_the_stop_is_ended_all_the_same_defect():
    folder = Path(tempfile.mkdtemp())
    (folder / "deaf").write_text("", encoding="utf-8")
    exit_code, _, _ = _run_acemusic_entry(folder=folder)
    pid = int((folder / "serve.pid").read_text(encoding="utf-8"))
    harness.check("the piece is made and nothing of the service is left running, which would hold the card", exit_code == 0 and not _is_alive(pid), str(exit_code))


def test_a_music_job_says_the_command_and_where_the_program_writes_its_sound_and_magenta_writes_to_a_name_of_its_own():
    seams = _Seams(program=_StandInProgram())
    try:
        work_folder = Path(tempfile.mkdtemp())
        stable_request = MusicRequest(model=STABLE_SMALL, description="calm piano", seconds=30)
        stable_job = music_generation_service._build_job(request=stable_request, work_folder=work_folder)
        magenta_request = MusicRequest(model=MAGENTA, description="calm piano", seconds=30)
        magenta_job = music_generation_service._build_job(request=magenta_request, work_folder=work_folder)
    finally:
        seams.restore()
    harness.check("the job is a MusicJobSpec", isinstance(stable_job, MusicJobSpec) and isinstance(magenta_job, MusicJobSpec),
                  str((stable_job, magenta_job)))
    harness.check("Stable Audio's job names the file its entry script writes", stable_job.output_path == work_folder / "music.wav"
                  and str(stable_job.output_path) in stable_job.command, str(stable_job))
    harness.check("Magenta's job names no file: its command picks the name", magenta_job.output_path is None, str(magenta_job))


def test_a_request_the_model_cannot_make_is_refused_before_its_program_starts():
    program = _StandInProgram()
    seams = _Seams(program=program)
    longest = music_generation_service.MAX_SECONDS_DICT[ACE_STEP]
    try:
        for name, model, description, seconds, wanted in (("an empty description", ACE_STEP, "  ", 5, "description"),
                                                          ("no length", ACE_STEP, "calm piano", 0, "seconds"),
                                                          ("a length past the longest", ACE_STEP, "calm piano", longest + 1,
                                                           "seconds"),
                                                          ("a model that makes no music", "musicgen-small", "calm piano", 5,
                                                           "'musicgen-small'")):
            try:
                music_generation_service.make_music(MusicRequest(model=model, description=description, seconds=seconds))
                harness.check(f"{name} is refused", False, "it was made")
            except ValueError as refused:
                harness.check(f"{name} is refused saying {wanted!r}", wanted in str(refused), str(refused))
        harness.check("a model that makes longer pieces takes a length the other refuses",
                      music_generation_service.MAX_SECONDS_DICT[STABLE_MEDIUM] > longest)
    finally:
        seams.restore()
    harness.check("no program was started", program.command_list == [], str(program.command_list))


def test_a_model_with_no_program_folder_in_the_settings_is_told_which_setting_to_make():
    program = _StandInProgram()
    seams = _Seams(program=program, directory="")
    try:
        music_generation_service.make_music(MusicRequest(model=HEARTMULA, description="calm piano", seconds=5))
        harness.check("the request is refused", False, "it was made")
    except MusicNotMadeError as refused:
        harness.check("the message names the setting", "music.heartmula.directory" in str(refused), str(refused))
    finally:
        seams.restore()
    harness.check("no program was started", program.command_list == [], str(program.command_list))


def test_a_program_that_fails_or_writes_no_sound_is_a_music_not_made_error_with_the_last_line_it_printed():
    for name, program, wanted in (("a program that ends with an error",
                                   _StandInProgram(return_code=1, error_text="loading\nRuntimeError: out of memory", is_writing=False),
                                   "RuntimeError: out of memory"),
                                  ("a program that ends well and writes nothing", _StandInProgram(is_writing=False),
                                   "wrote no sound")):
        seams = _Seams(program=program)
        try:
            music_generation_service.make_music(MusicRequest(model=ACE_STEP, description="calm piano", seconds=5))
            harness.check(f"{name} is refused", False, "it was made")
        except MusicNotMadeError as refused:
            harness.check(f"{name} says {wanted!r}", wanted in str(refused), str(refused))
        finally:
            seams.restore()


def test_a_model_this_machine_cannot_run_says_why_in_plain_words_and_one_it_can_run_says_nothing():
    program_settings = config.MusicProgramSettings(directory="/models/program")
    saved = config.settings.music
    config.settings.music = config.MusicSettings(ace_step=program_settings, magenta_rt=program_settings,
                                                 heartmula=program_settings, stable_audio=program_settings,
                                                 ace_music=config.AceMusicSettings(directory="/models/program"))
    try:
        reason = {(model, backend): music_generation_service.find_unavailable_reason(model=model, backend=backend)
                  for model in music_generation_service.MAX_SECONDS_DICT for backend in ("mlx", "cuda", "cpu")}
        config.settings.music = config.MusicSettings()
        no_program_reason = music_generation_service.find_unavailable_reason(model=ACE_STEP, backend="mlx")
        no_ace_music_reason = music_generation_service.find_unavailable_reason(model=ACE_MUSIC, backend="cuda")
    finally:
        config.settings.music = saved
    harness.check("ACE-Step, Stable Audio small and ACE Music run on every chip: the `acemusic` program picks its own way",
                  all(reason[(model, backend)] is None for model in (ACE_STEP, STABLE_SMALL, ACE_MUSIC)
                      for backend in ("mlx", "cuda", "cpu")), str(reason))
    harness.check("ACE Music with no program folder says which setting to make",
                  "music.aceMusic.directory" in no_ace_music_reason, str(no_ace_music_reason))
    harness.check("Magenta needs the Apple chip", reason[(MAGENTA, "mlx")] is None
                  and "Apple silicon" in reason[(MAGENTA, "cuda")] and reason[(MAGENTA, "cpu")] is not None, str(reason))
    harness.check("HeartMuLa and Stable Audio medium need an NVIDIA card",
                  all(reason[(model, "cuda")] is None and "NVIDIA graphics card" in reason[(model, "mlx")]
                      and reason[(model, "cpu")] is not None for model in (HEARTMULA, STABLE_MEDIUM)), str(reason))
    harness.check("a model with no program folder in the settings says which setting to make",
                  "music.aceStep.directory" in no_program_reason, str(no_program_reason))


def test_every_music_model_has_a_licence_with_its_conditions_and_credit_and_none_is_non_commercial():
    model_list = music_generation_service.MUSIC_MODEL_LIST
    harness.check("the six models are listed under the names a request takes",
                  [model.name for model in model_list] == [STABLE_SMALL, ACE_STEP, MAGENTA, HEARTMULA, STABLE_MEDIUM,
                                                           ACE_MUSIC],
                  str([model.name for model in model_list]))
    harness.check("every one is the music kind with a licence, a repository and a longest piece",
                  all(model.kind == "music" and model.licence and model.repository
                      and model.name in music_generation_service.MAX_SECONDS_DICT for model in model_list))
    harness.check("none has weights for non-commercial use only", not any("NC" in model.licence for model in model_list),
                  str([model.licence for model in model_list]))
    harness.check("ACE-Step is MIT with no conditions", music_generation_service.ACE_STEP_MODEL.licence == "MIT"
                  and music_generation_service.ACE_STEP_MODEL.conditions == "")
    harness.check("Magenta needs its credit line", "CC BY 4.0" in music_generation_service.MAGENTA_MODEL.credit_line)
    harness.check("both Stable Audio models carry the revenue limit, the credit and the gate",
                  all("USD 1,000,000" in model.conditions and model.credit_line == "Powered by Stability AI" and model.is_gated
                      for model in (music_generation_service.STABLE_AUDIO_SMALL_MODEL,
                                    music_generation_service.STABLE_AUDIO_MEDIUM_MODEL)))
    ace_music = music_generation_service.ACE_MUSIC_MODEL
    harness.check("ACE Music carries its revenue limit, the licence a music service for others needs, and its credit",
                  ace_music.licence == "ACE Music v1 Flash Community License" and "USD 500,000" in ace_music.conditions
                  and "music generation" in ace_music.conditions
                  and ace_music.credit_line == "ACE Music (https://acemusic.ai)", str(ace_music))
    harness.check("ACE Music fetches the files `acemusic download` picks for an 8 GB card",
                  ace_music.file_patterns == ("lm-int4/*", "dit/*", "decoder/*"), str(ace_music.file_patterns))
    harness.check("HeartMuLa fetches its decoder with it",
                  music_generation_service.HEARTMULA_MODEL.helper_repository_list[0][0] == "HeartMuLa/HeartCodec-oss-20260123")
