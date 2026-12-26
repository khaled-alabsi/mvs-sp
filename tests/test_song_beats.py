"""The song as the scenes get it: `analyze_song.py` reads a made-up song of clicks, and `kit/song.js` gives its beats. No browser starts."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
import pytest

VISUALIZER = Path(__file__).resolve().parent.parent / "song_visualizer"
SAMPLE_RATE = 44_100
CLICK_STEP_SECONDS = 0.5
SECONDS = 16
READ_SONG = """import {readFileSync} from "fs";
const {Song} = await import(process.argv[1]);
const song = new Song(JSON.parse(readFileSync(process.argv[2])));
console.log(JSON.stringify({beats: song.buildPulse().map((beat) => beat.t), kick: song.at(3.02).kick}));"""


def _write_click_song(path: Path) -> None:
    """A drum every half second, loud at first and very soft in the last third."""

    second_array = np.arange(SECONDS * SAMPLE_RATE) / SAMPLE_RATE
    age_array = second_array % CLICK_STEP_SECONDS
    drum = np.sin(2 * np.pi * 70 * age_array) * np.exp(-age_array * 25) + np.random.default_rng(1).normal(0, 0.4, len(age_array)) * np.exp(-age_array * 90)
    level = np.where(second_array < SECONDS * 2 / 3, 0.7, 0.04)
    with wave.open(str(path), "wb") as song:
        song.setnchannels(1)
        song.setsampwidth(2)
        song.setframerate(SAMPLE_RATE)
        song.writeframes((np.clip(drum * level, -1, 1) * 32000).astype("<i2").tobytes())


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not on this computer")
def test_a_freshly_read_song_has_a_beat_on_every_drum_also_in_its_soft_end(tmp_path: Path):
    _write_click_song(tmp_path / "song.wav")
    subprocess.run([sys.executable, str(VISUALIZER / "analyze_song.py"), str(tmp_path / "song.wav"), str(tmp_path / "song.json")], check=True, capture_output=True)

    done = subprocess.run(["node", "--input-type=module", "-e", READ_SONG, (VISUALIZER / "kit" / "song.js").as_uri(), str(tmp_path / "song.json")],
                          capture_output=True, text=True)

    assert done.returncode == 0, done.stderr
    read = json.loads(done.stdout)
    assert read["kick"] > 0.3
    inner_list = [beat for beat in read["beats"] if 1 < beat < SECONDS - 1]
    assert len(inner_list) == pytest.approx((SECONDS - 2) / CLICK_STEP_SECONDS, abs=1)
    for beat in inner_list:
        assert abs(beat - round(beat / CLICK_STEP_SECONDS) * CLICK_STEP_SECONDS) < 0.03, f"the beat at {beat} s stands on no drum"


@pytest.mark.parametrize(("score_tempo", "beat_seconds"), [("180", 1 / 3), ("240", CLICK_STEP_SECONDS)])
def test_the_score_decides_a_tempo_that_was_heard_wrong_defect(tmp_path: Path, score_tempo: str, beat_seconds: float):
    # The defect: a drum and bass song of 176 beats a minute got a beat 117 times a minute, so its video was cut beside the drums
    # The fix: the score's tempo is used when the heard one is not it, its half or its double (240 beside 120 heard drums changes nothing)
    _write_click_song(tmp_path / "song.wav")

    subprocess.run([sys.executable, str(VISUALIZER / "analyze_song.py"), str(tmp_path / "song.wav"), str(tmp_path / "song.json"), "--tempo", score_tempo],
                   check=True, capture_output=True)

    beat_list = json.loads((tmp_path / "song.json").read_text(encoding="utf-8"))["steadyBeats"]
    assert np.median(np.diff(beat_list)) == pytest.approx(beat_seconds, abs=0.03)
