"""Starts a model's own server program as a child of this one, waits until it says it is up, and ends it. ZONOS3-Mini and the
processor build of Higgs TTS 3 run this way."""

from __future__ import annotations

import socket
import subprocess
import threading
import time
import urllib.request
from pathlib import Path

from models.child_server import ChildServer
from models.server_launch_settings import ServerLaunchSettings

STOP_LIMIT_S = 60
HEALTH_ANSWER_LIMIT_S = 5
HEALTH_PAUSE_S = 0.2


def find_free_port() -> int:
    """Give me a port of this computer nothing listens on."""

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))

        return probe.getsockname()[1]


def _copy_server_output(server: ChildServer,
                        log_path: Path) -> None:
    """Copy the server's output into `log_path` line by line, and settle the server's start at its ready line or its end."""

    try:
        with log_path.open(mode="w", encoding="utf-8") as log_file:
            for line in server.process.stdout:
                try:
                    log_file.write(line)
                    log_file.flush()
                except OSError:
                    pass                      # keep draining the pipe: a full pipe would freeze the server
                if server.ready_line is not None and server.ready_line in line:
                    server.is_ready = True
                    server.settled_event.set()
    finally:
        server.settled_event.set()           # a log file that cannot be written must not leave the start waiting


def _is_answering(url: str) -> bool:
    """Does the server answer 200 at `url` now?"""

    try:
        with urllib.request.urlopen(url=url, timeout=HEALTH_ANSWER_LIMIT_S) as response:
            return response.status == 200
    except OSError:                           # no open port yet, no answer in time, or an answer that says "not yet"
        return False


def _wait_for_health(server: ChildServer,
                     url: str,
                     start_limit_s: float) -> None:
    """Ask `url` again and again until the server answers there, its output ends, or `start_limit_s` is over."""

    end_time = time.monotonic() + start_limit_s
    while time.monotonic() < end_time:
        if _is_answering(url=url):
            server.is_ready = True
            return
        if server.settled_event.wait(timeout=HEALTH_PAUSE_S):
            return                            # the program ended


def start_child_server(launch: ServerLaunchSettings,
                       port: int,
                       log_path: Path,
                       start_limit_s: float) -> ChildServer | None:
    """Give me the server `launch` starts once it is up, or None when it ended or was not up after `start_limit_s`; what it
    printed is in `log_path`. A program that keeps its output in a buffer is known by its health address, never by a line."""

    process = subprocess.Popen(args=launch.command, env=launch.environment, cwd=launch.working_dir, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
    server = ChildServer(process=process, port=port, ready_line=launch.ready_line, settled_event=threading.Event())
    log_path.parent.mkdir(parents=True, exist_ok=True)
    threading.Thread(target=_copy_server_output, kwargs={"server": server, "log_path": log_path}, daemon=True).start()
    if launch.health_path is not None:
        _wait_for_health(server=server, url=f"http://127.0.0.1:{port}{launch.health_path}", start_limit_s=start_limit_s)
    else:
        server.settled_event.wait(timeout=start_limit_s)
    if not server.is_ready:
        process.kill()
        return None

    return server


def is_child_server_running(server: ChildServer | None) -> bool:
    """Is there a server, and does its process still run?"""

    return server is not None and server.process.poll() is None


def stop_child_server(server: ChildServer | None) -> None:
    """End the server's process, if it still runs."""

    if not is_child_server_running(server=server):
        return
    server.process.terminate()
    try:
        server.process.wait(timeout=STOP_LIMIT_S)
    except subprocess.TimeoutExpired:
        server.process.kill()
