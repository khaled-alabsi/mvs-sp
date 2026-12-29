"""The music maker's own process for ACE Music V1 Flash: it starts the `acemusic` program's service on the weights of the
models folder, has it make one piece of music from a description, sung when it gets lyrics, writes it as a WAV, and stops the
service, so the model's memory is freed when the piece is done.

It runs with the server's own Python and imports only the standard library: the `acemusic` program keeps its own
environment. It is started by `music_generation_service` for each piece.

    python model_server/acemusic_entry.py --acemusic <the acemusic program> --models <folder with lm-int4, dit, decoder> \
        --description "calm piano" --seconds 30 [--lyrics-file words.txt] [--seed 7] [--score-output song.abc] --output music.wav"""

from __future__ import annotations

import argparse
import json
import os
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path

DEFAULT_SEED = 7                              # with no seed asked, the same description and length make the same music
PRECISION = "int4"                            # the language model's files are the 4-bit ones (`lm-int4`)
LOCAL_HOST = "127.0.0.1"                      # the service listens on this machine only
# what ACE Music's lyrics take for music with no voice (bench-lab's run_acemusic_pc.ps1 gave it for the instrumentals)
INSTRUMENTAL_LYRICS = "[Instrumental]"
LOADING = "warming"                           # the service's own word while it loads the model
LOADING_TIMEOUT_S = 1200                      # below the server's own limit for a piece, which would leave the service running
LOOK_EVERY_S = 5.0
STOP_TIMEOUT_S = 30                           # how long the service may take to end by itself


def _parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Make music from a description with ACE Music V1 Flash.")
    parser.add_argument("--acemusic", required=True, help="the `acemusic` program")
    parser.add_argument("--models", required=True, help="the folder that holds its weights: lm-int4, dit and decoder")
    parser.add_argument("--description", required=True, help="the music's style and mood")
    parser.add_argument("--seconds", type=float, required=True, help="how long the music lasts")
    parser.add_argument("--lyrics-file", default="", help="a UTF-8 file of the words with their section tags; without it the music is instrumental")
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED, help="the start number")
    parser.add_argument("--score-output", default="", help="where the song's score is written as ABC text; without it none is made")
    parser.add_argument("--output", required=True, help="where the WAV is written")

    return parser.parse_args()


def _find_free_port() -> int:
    """Give me a port of this machine that no program listens on now."""

    with socket.socket() as probe:
        probe.bind((LOCAL_HOST, 0))

        return probe.getsockname()[1]


def _run_acemusic(command: list[str],
                  environment: dict[str, str]) -> subprocess.CompletedProcess:

    # UTF-8 whatever the system's own code page is: the program prints the song's words, which may hold any letter
    return subprocess.run(command, env=environment, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)


def _find_last_line(text: str) -> str:
    line_list = text.strip().splitlines()

    return line_list[-1] if line_list else "no output"


def _read_readiness(program: str,
                    environment: dict[str, str]) -> str:
    """Give me what the service says of itself (`warming` while it loads the model), or nothing when it does not answer in time,
    as one on a busy drive does now and then."""

    asked = _run_acemusic(command=[program, "ps", "--json"], environment=environment)
    try:
        state = json.loads(asked.stdout)
    except json.JSONDecodeError:
        return ""

    return state.get("readiness") or "" if state.get("running") else ""


def _wait_until_loaded(service: subprocess.Popen,
                       program: str,
                       environment: dict[str, str]) -> bool:
    """Tell me whether the service has loaded its model: it has not when its process ended, or when it loads for too long."""

    deadline = time.monotonic() + LOADING_TIMEOUT_S
    while service.poll() is None and time.monotonic() < deadline:
        if _read_readiness(program=program, environment=environment) not in ("", LOADING):
            return True
        time.sleep(LOOK_EVERY_S)

    return False


def _stop_service(service: subprocess.Popen,
                  program: str,
                  environment: dict[str, str]) -> None:
    """End the service and every process it started, so the model's memory is freed: it is asked first, then made to."""

    _run_acemusic(command=[program, "service", "stop"], environment=environment)
    try:
        service.wait(timeout=STOP_TIMEOUT_S)
    except subprocess.TimeoutExpired:
        if os.name == "nt":
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(service.pid)], capture_output=True, check=False)
        else:
            os.killpg(service.pid, signal.SIGKILL)
        service.wait()


def main() -> int:
    args = _parse_arguments()
    port = _find_free_port()
    # `acemusic` finds its service by this address, so every call below reaches the one service started here
    environment = {**os.environ, "ACEMUSIC_HOST": f"http://{LOCAL_HOST}:{port}"}

    # 1. start the service on the models folder's weights, with its song library in the work folder. It runs as this script's own
    # process: `acemusic service start` gives up on a service that answers slowly, and leaves it running
    work_folder = Path(args.output).parent
    serve_command = [args.acemusic, "serve", "--port", str(port), "--precision", PRECISION, "--models", args.models, "--out", str(work_folder)]
    log_path = work_folder / "service.log"
    with log_path.open("w", encoding="utf-8") as log_file:
        service = subprocess.Popen(serve_command, env=environment, stdin=subprocess.DEVNULL, stdout=log_file, stderr=subprocess.STDOUT,
                                   start_new_session=True)

    # 2. make the piece; then stop the service whatever happened, a failed start too, which frees the model's memory
    word_options = ["--lyrics-file", args.lyrics_file] if args.lyrics_file else ["--lyrics", INSTRUMENTAL_LYRICS]
    score_options = ["--abc", "--score-output", args.score_output] if args.score_output else []
    run_command = [args.acemusic, "run", "--quiet", "--json", *word_options, "--duration", f"{args.seconds:g}",
                   "--seed", str(args.seed), *score_options, "--format", "wav", "-o", args.output, args.description]
    try:
        if not _wait_until_loaded(service=service, program=args.acemusic, environment=environment):
            reason = f"its model did not load within {LOADING_TIMEOUT_S} s" if service.poll() is None else "its service ended"
            print(f"ACE Music did not start, {reason}: {_find_last_line(log_path.read_text(encoding='utf-8', errors='replace'))}", file=sys.stderr)

            return 1
        made = _run_acemusic(command=run_command, environment=environment)
    finally:
        _stop_service(service=service, program=args.acemusic, environment=environment)
    if made.returncode != 0:
        print(f"ACE Music made no music: {_find_last_line(made.stderr or made.stdout)}", file=sys.stderr)

        return 1

    return 0


if __name__ == "__main__":
    sys.exit(main())
