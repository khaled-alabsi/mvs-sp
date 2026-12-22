"""The commands of the service provider: serve its models, install them, and serve the two voices that need a Python of
their own."""

from __future__ import annotations

import argparse
import logging
import sys

import config
from cli import model_server_setup_command
from cli import serve_higgs_command
from cli import serve_models_command
from cli import serve_nano_command

HANDLERS = {
    "serve-models": serve_models_command.cmd_serve_models,                  # every model and service on one address
    "setup-model-server": model_server_setup_command.cmd_setup_model_server,  # choose and install the models
    "serve-higgs": serve_higgs_command.cmd_serve_higgs,                     # the Higgs TTS 3 Arabic voice, port 8794
    "serve-nano": serve_nano_command.cmd_serve_nano}                        # the MOSS-TTS Nano voice, port 8793


def build_parser() -> argparse.ArgumentParser:
    """Give me the reader of the command line."""

    parser = argparse.ArgumentParser(prog="service-provider", description="Serves models and services over HTTP.")
    command_group = parser.add_subparsers(dest="command", required=True)
    serve_models_command.add_serve_models_arguments(
        command_group.add_parser("serve-models", help="serve this machine's models and services on one address"))
    model_server_setup_command.add_model_server_setup_arguments(
        command_group.add_parser("setup-model-server", help="choose and install the models this machine serves"))
    serve_higgs_command.add_serve_higgs_arguments(
        command_group.add_parser("serve-higgs", help="serve the Higgs TTS 3 Arabic voice on port 8794"))
    serve_nano_command.add_serve_nano_arguments(
        command_group.add_parser("serve-nano", help="serve the MOSS-TTS Nano voice on port 8793"))

    return parser


def main(argv: list[str] | None = None) -> int:
    """Run the command of `argv` (the process's own command line when None) and give me its exit code."""

    args = build_parser().parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(message)s", stream=sys.stdout)
    args.logger = logging.getLogger("service-provider")
    config.settings                                            # a wrong settings file is refused before a model loads

    return HANDLERS[args.command](args)
