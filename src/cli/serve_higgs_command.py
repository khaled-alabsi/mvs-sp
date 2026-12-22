"""`mvs-sp serve-higgs --port 8794`: run the Higgs TTS 3 voice server in the Python of its own environment.

Higgs needs torch and transformers on an NVIDIA card, which the program's environment does not hold, so the server is a
separate program (`model_server/higgs_voice_server.py`) started with the Python and the folders of `narration.higgs`. The
model server on port 8791 asks it for every line spoken in a Higgs voice (`higgs:arabic-thaddeus`).
"""

from __future__ import annotations

import argparse

import config
from cli import voice_server_starter

DEFAULT_PORT = 8794


def add_serve_higgs_arguments(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--host", default="127.0.0.1", help="the address to listen on (default this machine only)")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="the port to listen on (default 8794)")


def cmd_serve_higgs(args: argparse.Namespace) -> int:
    """Run the Higgs server until it is stopped; its exit code is this command's."""

    return voice_server_starter.start_voice_server(args=args, voice="higgs", voice_settings=config.settings.narration.higgs)
