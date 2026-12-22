"""`mvs-sp serve-nano --port 8793`: run the MOSS-TTS Nano voice server in the Python of its own environment.

Nano needs torch and transformers, which the program's environment does not hold, so the server is a separate program
(`model_server/nano_voice_server.py`) started with the Python and the folders of `narration.nano`. The model server on
port 8791 asks it for every line spoken in a Nano voice (`owner-nano`).
"""

from __future__ import annotations

import argparse

import config
from cli import voice_server_starter

DEFAULT_PORT = 8793


def add_serve_nano_arguments(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--host", default="127.0.0.1", help="the address to listen on (default this machine only)")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="the port to listen on (default 8793)")


def cmd_serve_nano(args: argparse.Namespace) -> int:
    """Run the Nano server until it is stopped; its exit code is this command's."""

    return voice_server_starter.start_voice_server(args=args, voice="nano", voice_settings=config.settings.narration.nano)
