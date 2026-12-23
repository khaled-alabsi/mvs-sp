"""The AnyTalker script (`presenter/anytalker_entry.py`): it animates only the turns with speech, joins them in place, and makes
several clips in one start of the model. AnyTalker itself is a stand-in."""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest
import soundfile

import config

pytest.importorskip("librosa")                                 # the script reads its voices with it


@pytest.fixture(scope="module")
def entry():
    spec = importlib.util.spec_from_file_location("anytalker_entry", config.PLAYBOOK_ROOT / "presenter" / "anytalker_entry.py")
    module = importlib.util.module_from_spec(spec)
    # its dataclasses look their module up by name while they are built
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)

    return module


def _make_speech(entry, seconds: float) -> np.ndarray:
    return (0.2 * np.sin(np.arange(round(seconds * entry.SAMPLE_RATE)) * 0.05)).astype(np.float32)


def _make_silence(entry, seconds: float) -> np.ndarray:
    return np.zeros(round(seconds * entry.SAMPLE_RATE), dtype=np.float32)


def _write_brightening_clip(entry, path: Path, frame_count: int) -> None:
    """Write AnyTalker's clip of one piece: frames that grow brighter, so their order can be read back."""

    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), entry.FPS, (64, 64))
    for number in range(frame_count):
        writer.write(np.full((64, 64, 3), 40 + number * 2, dtype=np.uint8))
    writer.release()


def test_only_the_turns_with_speech_are_animated_and_joined_in_place(entry, tmp_path):
    samples = np.concatenate([_make_silence(entry, 3.0), _make_speech(entry, 2.0), _make_silence(entry, 2.0)])
    piece_list = entry._cut_pieces(samples=samples, piece_dir=tmp_path / "clip-anytalker" / "pieces", is_animating_all=False)
    # the turn is 3.0 s to 5.0 s: from 0.1 s before it to 0.2 s after it, frames 69 to 125, 56 rounded up to 4n+1
    assert [(piece.start_frame, piece.frame_count) for piece in piece_list] == [(69, 57)], "one piece, the turn alone"
    assert entry.plan_pieces(samples=samples, is_animating_all=True) == [(0, 81), (81, 81), (162, 25)], \
        "a listening clip animates the whole voice in 81-frame pieces, the last one at least 25"

    output_dir = tmp_path / "pieces-out"
    output_dir.mkdir()
    _write_brightening_clip(entry=entry, path=output_dir / f"{piece_list[0].wav_path.stem}_audio0_cfg_4.5.mp4", frame_count=57)
    frame_count = round(len(samples) / entry.SAMPLE_RATE * entry.FPS)
    frame_list = entry._join_pieces(piece_record_list=piece_list, output_dir=output_dir, face_path=tmp_path / "unused.png",
                                    frame_count=frame_count)
    assert len(frame_list) == frame_count == 168, "the clip is as long as the voice"
    before, spoken_first, spoken_last, after = (float(frame_list[index].mean()) for index in (0, 69, 125, -1))
    assert abs(before - spoken_first) < 4 and abs(after - spoken_last) < 4 and spoken_last > spoken_first + 80, \
        "the frames before the turn show its first frame, the frames after it its last"


def test_a_face_that_says_one_word_between_anothers_sentences_costs_one_short_piece_a_speed_defect(entry):
    # Defect: the voice was cut into fixed 3.4 s pieces and every piece with one word in it was animated whole, so in a
    # lesson where two people take turns every few seconds most pieces were made for both faces (139 pieces, about 10
    # hours on an 8 GB card). Fix: each turn is one piece as long as the turn, at least about 1 s.
    word = _make_speech(entry, 0.4)
    samples = np.concatenate([_make_silence(entry, 2.9), word, _make_silence(entry, 2.9), word, _make_silence(entry, 1)])
    piece_list = entry.plan_pieces(samples=samples, is_animating_all=False)

    assert [frame_count for _, frame_count in piece_list] == [25, 25], "two one-word turns cost two 25-frame pieces"
    assert entry.plan_pieces(samples=_make_speech(entry, 5.0), is_animating_all=False) == [(0, 81), (81, 45)], \
        "a turn longer than 81 frames is cut at 81, the rest its own piece"


def test_several_clips_are_made_in_one_run_of_anytalker_a_speed_defect(entry, tmp_path, monkeypatch):
    # Defect: every clip started AnyTalker again, and each start spent about 6 minutes loading and preparing the model,
    # 21 times for one lesson. Fix: `--jobs` makes every clip's pieces, each with its own face, in one run.
    for name in ("narrator", "zoe"):
        soundfile.write(tmp_path / f"{name}.wav", np.concatenate([_make_speech(entry, 1.0), _make_silence(entry, 1.0)]),
                        entry.SAMPLE_RATE)
    job_list = [entry.ClipJobRecord(face_path=tmp_path / f"{name}.png", audio_path=tmp_path / f"{name}.wav",
                                    output_path=tmp_path / "clips" / f"{name}.mp4", is_animating_all=False)
                for name in ("narrator", "zoe")]
    batch_list: list[dict] = []
    written_list: list[tuple[str, int]] = []

    def run_anytalker(command, **options):
        # a stand-in for AnyTalker's batch program: it keeps the batch it was given and writes each piece's clip
        option_dict = dict(part.split("=", 1) for part in command if part.startswith("--") and "=" in part)
        output_dir = Path(option_dict["--batch_output"])
        batch = json.loads(Path(option_dict["--batch_gen_json"]).read_text(encoding="utf-8"))
        batch_list.append(batch)
        output_dir.mkdir(parents=True, exist_ok=True)
        for stem in batch:
            _write_brightening_clip(entry=entry, path=output_dir / f"{stem}_audio0_cfg_4.5.mp4", frame_count=33)

        return subprocess.CompletedProcess(args=command, returncode=0)

    monkeypatch.setattr(entry.subprocess, "run", run_anytalker)
    monkeypatch.setattr(entry, "_write_silent_clip",
                        lambda frame_list, output_path, ffmpeg: written_list.append((output_path.name, len(frame_list))))
    result_list = entry.make_clips(anytalker_dir=tmp_path, job_list=job_list, ffmpeg="ffmpeg", steps=entry.STEPS)

    assert len(batch_list) == 1, "AnyTalker is started once for both clips"
    assert sorted(Path(item["image_path"]).name for item in batch_list[0].values()) == ["narrator.png", "zoe.png"]
    assert written_list == [("narrator.mp4", 48), ("zoe.mp4", 48)] and len(result_list) == 2, "each clip is as long as its voice"
    # Defect: a piece was named after its clip, AnyTalker writes the name twice into a path, and Windows refused the
    # 290-character path (Windows' limit is 260). Fix: a piece is named by its job and its number only.
    assert sorted(batch_list[0]) == ["j00p000", "j01p000"]


def test_anytalker_turns_its_frames_into_pictures_in_16_bit_numbers_a_speed_defect(entry, tmp_path, monkeypatch):
    # Defect: each 81-frame piece spent about 6 minutes turning its frames into pictures in 32-bit numbers, spilling out of
    # an 8 GB card. Fix: AnyTalker is started with ANYTALKER_HALF_DECODE=1, which takes 9 s.
    option_list: list[dict] = []

    def run_anytalker(command, **options):
        option_list.append(options)

        return subprocess.CompletedProcess(args=command, returncode=0)

    monkeypatch.setattr(entry.subprocess, "run", run_anytalker)
    entry._run_anytalker(anytalker_dir=tmp_path, face_by_piece={tmp_path / "p000.wav": tmp_path / "face.png"}, work_dir=tmp_path,
                         ffmpeg="ffmpeg", steps=entry.STEPS)

    assert [options["env"].get("ANYTALKER_HALF_DECODE") for options in option_list] == ["1"]
