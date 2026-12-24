"""Starts a voice server that runs in a Python of its own, with the folders this machine's settings name."""

from __future__ import annotations

import argparse
import subprocess

from pydantic.alias_generators import to_camel

import config

MODEL_SERVER_FIELDS = {"server_program"}                      # settings the model server reads, not the voice's own server


def start_voice_server(args: argparse.Namespace,
                       voice: str,
                       voice_settings: config.NanoSettings | config.HiggsSettings) -> int:
    """Run `model_server/<voice>_voice_server.py` until it is stopped and give me its exit code; 1 when a setting is missing."""

    path_dict = voice_settings.model_dump(exclude=MODEL_SERVER_FIELDS)
    missing_list = [f"narration.{voice}.{to_camel(name)}" for name, path in path_dict.items() if not path]
    if missing_list:
        args.logger.error(f"{args.command}: set {', '.join(missing_list)} in playbook.local.json")
        return 1

    python = path_dict.pop("python")
    server_path = config.PLAYBOOK_ROOT / "model_server" / f"{voice}_voice_server.py"
    command = [python, str(server_path), "--host", args.host, "--port", str(args.port)]
    for name, path in path_dict.items():                      # `code_dir` is the server's `--code-dir`
        command += [f"--{name.replace('_', '-')}", path]
    try:
        return subprocess.run(command, check=False).returncode
    except KeyboardInterrupt:
        return 0
    except OSError as cannot_start:
        args.logger.error(f"{args.command}: cannot start {python}: {cannot_start}")
        return 1
