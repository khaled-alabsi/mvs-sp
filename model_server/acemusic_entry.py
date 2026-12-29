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
MISSED_LIMIT = 6                              # unanswered questions in a row after which the service counts as gone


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


def _find_last_line(finished: subprocess.CompletedProcess) -> str:
    line_list = (finished.stderr or finished.stdout).strip().splitlines()

    return line_list[-1] if line_list else "no output"


def _read_readiness(program: str,
                    environment: dict[str, str]) -> str:
    """Give me what the service says of itself (`warming` while it loads the model), or nothing when none runs."""

    asked = _run_acemusic(command=[program, "ps", "--json"], environment=environment)
    try:
        state = json.loads(asked.stdout)
    except json.JSONDecodeError:
        return ""

    return state.get("readiness") or "" if state.get("running") else ""


def _wait_for_loading_service(program: str,
                              environment: dict[str, str]) -> bool:
    """Tell me whether the service runs after all once its loading has ended. `service start` gives up on a service that answers
    slowly: with the weights on a drive another job kept busy, it took its own loading service for another program's. Such a
    service also leaves a question unanswered now and then, so it counts as gone only after `MISSED_LIMIT` of them in a row."""

    deadline = time.monotonic() + LOADING_TIMEOUT_S
    missed_count = 0
    while time.monotonic() < deadline:
        readiness = _read_readiness(program=program, environment=environment)
        if readiness not in ("", LOADING):
            return True
        missed_count = 0 if readiness == LOADING else missed_count + 1
        if missed_count == MISSED_LIMIT:
            return False
        time.sleep(LOOK_EVERY_S)

    return False


def main() -> int:
    args = _parse_arguments()
    port = _find_free_port()
    # `acemusic` finds its service by this address, so every call below reaches the one service started here
    environment = {**os.environ, "ACEMUSIC_HOST": f"http://{LOCAL_HOST}:{port}"}

    # 1. start the service on the models folder's weights, with its song library in the work folder
    start_command = [args.acemusic, "service", "start", "--quiet", "--port", str(port), "--precision", PRECISION, "--models", args.models,
                     "--out", str(Path(args.output).parent)]
    # 2. make the piece; then stop the service whatever happened, a failed start too, which frees the model's memory
    word_options = ["--lyrics-file", args.lyrics_file] if args.lyrics_file else ["--lyrics", INSTRUMENTAL_LYRICS]
    score_options = ["--abc", "--score-output", args.score_output] if args.score_output else []
    run_command = [args.acemusic, "run", "--quiet", "--json", *word_options, "--duration", f"{args.seconds:g}",
                   "--seed", str(args.seed), *score_options, "--format", "wav", "-o", args.output, args.description]
    try:
        started = _run_acemusic(command=start_command, environment=environment)
        if started.returncode != 0 and not _wait_for_loading_service(program=args.acemusic, environment=environment):
            print(f"ACE Music did not start: {_find_last_line(finished=started)}", file=sys.stderr)

            return 1
        made = _run_acemusic(command=run_command, environment=environment)
    finally:
        _run_acemusic(command=[args.acemusic, "service", "stop"], environment=environment)
    if made.returncode != 0:
        print(f"ACE Music made no music: {_find_last_line(finished=made)}", file=sys.stderr)

        return 1

    return 0


if __name__ == "__main__":
    sys.exit(main())
