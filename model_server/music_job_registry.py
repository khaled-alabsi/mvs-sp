"""The songs the server is making in the background, one job each: a request with `background` creates a job and answers at once,
so a song of minutes needs no open connection. A job waits while the graphics card is in use, says so, and keeps its song until
the caller deletes it or a day has passed."""

from __future__ import annotations

import contextlib
import threading
import time
import traceback
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Callable

import soundfile

from model_server.video_job_registry import COMPLETED
from model_server.video_job_registry import FAILED
from model_server.video_job_registry import IN_PROGRESS
from model_server.video_job_registry import KEPT_S
from models.music_request import MadeMusicResult
from models.music_request import MusicRequest
from services import keep_awake_service

QUEUED = "queued"                                             # the other states are the video jobs'
CARD_CHECK_EVERY_S = 15                                       # how often a waiting job looks whether the card is free


@dataclass
class MusicJobState:
    job_id: str
    request: MusicRequest
    work_dir: TemporaryDirectory                              # the song and its score, until the job is deleted
    status: str = QUEUED
    waiting_for: str = ""                                     # why a queued job waits, in plain words
    error: str = ""                                           # why the job failed
    has_score: bool = False
    created_at: float = field(default_factory=time.time)
    started_at: float | None = None
    ended_at: float | None = None
    is_cancelled: threading.Event = field(default_factory=threading.Event)   # set when a queued job is deleted
    is_over: threading.Event = field(default_factory=threading.Event)        # set when the job completed or failed

    def find_song_path(self) -> Path:
        return Path(self.work_dir.name) / "song.wav"

    def find_score_path(self) -> Path:
        return Path(self.work_dir.name) / "song.abc"


class MusicJobRegistry:
    """Starts the jobs, finds them again by id and deletes them."""

    def __init__(self,
                 make_music: Callable[[MusicRequest], MadeMusicResult],
                 lock_list: list[threading.Lock],
                 find_busy_reason: Callable[[str], str | None] | None = None,
                 card_check_every_s: float = CARD_CHECK_EVERY_S) -> None:
        self.make_music = make_music
        self.lock_list = lock_list                            # taken in this order: the song drawings' lock, then the models'
        self.find_busy_reason = find_busy_reason              # a model's name to why its card cannot take it now
        self.card_check_every_s = card_check_every_s
        self.log: Callable[[str], None] = print               # where a failed job's trace goes
        self._job_dict: dict[str, MusicJobState] = {}
        self._dict_lock = threading.Lock()

    def _find_card_reason(self,
                          job: MusicJobState) -> str | None:
        return self.find_busy_reason(job.request.model) if self.find_busy_reason is not None else None

    def _try_start(self,
                   job: MusicJobState) -> bool:
        """Mark the job as being made, unless it was deleted meanwhile."""

        with self._dict_lock:                                 # a delete looks at the status under the same lock
            if job.is_cancelled.is_set():
                return False
            job.waiting_for = ""
            job.started_at = time.time()
            job.status = IN_PROGRESS

        return True

    def _make(self,
              job: MusicJobState) -> None:
        made = self.make_music(job.request)
        soundfile.write(file=job.find_song_path(), data=made.samples, samplerate=made.sample_rate, format="WAV", subtype="PCM_16")
        if made.score:
            job.find_score_path().write_text(made.score, encoding="utf-8")
            job.has_score = True
        job.ended_at = time.time()
        job.status = COMPLETED

    def _wait_and_make(self,
                       job: MusicJobState) -> None:
        """Make the job's song once the card is free and no drawing and no other model works. While the card is in use by others
        the job holds no lock, so the server's other models go on."""

        while not job.is_cancelled.is_set():
            busy_reason = self._find_card_reason(job=job)
            if busy_reason is not None:
                job.waiting_for = busy_reason
                job.is_cancelled.wait(timeout=self.card_check_every_s)
                continue
            job.waiting_for = "another song or video is being made"
            with contextlib.ExitStack() as held:
                for lock in self.lock_list:
                    held.enter_context(lock)
                # the card may have been taken while this job waited for its turn
                if self._find_card_reason(job=job) is None:
                    if self._try_start(job=job):
                        self._make(job=job)
                    return

    def _run(self,
             job: MusicJobState) -> None:
        try:
            with keep_awake_service.keep_awake():
                self._wait_and_make(job=job)
        except Exception as failure:  # noqa: BLE001
            # the one place a song's failure ends: the caller asks for the job and reads the reason, and the trace goes to
            # the server's own log
            self.log(traceback.format_exc())
            job.error = f"{type(failure).__name__}: {failure}"
            job.ended_at = time.time()
            job.status = FAILED
        finally:
            job.is_over.set()
            if job.is_cancelled.is_set():
                job.work_dir.cleanup()

    def _drop_old_jobs(self) -> None:
        with self._dict_lock:
            old_list = [job for job in self._job_dict.values()
                        if job.ended_at is not None and time.time() - job.ended_at > KEPT_S]
            for job in old_list:
                del self._job_dict[job.job_id]
        for job in old_list:
            job.work_dir.cleanup()

    def start_job(self,
                  request: MusicRequest) -> MusicJobState:
        """Give me the job in which `request` becomes a song, already waiting or running."""

        self._drop_old_jobs()
        job = MusicJobState(job_id=f"music_{uuid.uuid4().hex[:16]}", request=request,
                            work_dir=TemporaryDirectory(prefix="mvs-song-"))
        with self._dict_lock:
            self._job_dict[job.job_id] = job
        # a daemon thread, so a server that stops does not wait for a job whose card stays in use
        threading.Thread(target=self._run, kwargs={"job": job}, daemon=True).start()

        return job

    def find_job(self,
                 job_id: str) -> MusicJobState | None:
        with self._dict_lock:
            return self._job_dict.get(job_id)

    def delete_job(self,
                   job: MusicJobState) -> bool:
        """Forget the job and free its files; a job still waiting never starts. Say False for a song being made now, which stays."""

        with self._dict_lock:
            if job.status == IN_PROGRESS:
                return False
            job.is_cancelled.set()
            self._job_dict.pop(job.job_id, None)
        if job.is_over.is_set():
            job.work_dir.cleanup()

        return True
