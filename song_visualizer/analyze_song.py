"""Reads a song and writes what the scenes move with, 30 times a second: 64 frequency bands, loudness, the wave itself, and the
moments of the drums, the beats and the song's parts.

Usage: analyze_song.py <song> <output.json> [--tempo <beats a minute in the song's score>]
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import librosa
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import find_peaks

FPS = 30
SAMPLE_RATE = 44_100
HOP = SAMPLE_RATE // FPS
WINDOW = 4096                                                # about 93 ms: low notes stay apart, drums stay sharp
BANDS = 64
LOWEST_HZ, HIGHEST_HZ = 45, 14_000
RANGE_DB = 55                                                # a band this much under its own loudest moment stands at 0
FALL = 0.82                                                  # of a bar's height that is left one frame later: up at once, down slowly
WAVE_POINTS = 128                                            # of the wave drawn in each frame
DRUM_HOP = 512                                               # drums are timed finer than a frame
ATTACK_HOP = 128                                             # a beat is placed to 3 ms
ATTACK_REACH_SECONDS = 0.07                                  # how far a found beat may move to the sound it belongs to
TEMPO_TOLERANCE = 0.04                                       # of 28 songs compared with their scores, 26 were heard within it, the other two a third off
KICK_HZ, SNARE_HZ, HAT_HZ = (35, 130), (1500, 5500), (7000, 14_000)
PART_SECONDS = 4                                             # over which a part of the song is told from the next


def _read_bands(wave: np.ndarray, frame_count: int) -> np.ndarray:
    """Give me the height of every band in every frame, 0 to 1."""

    power = np.abs(librosa.stft(wave, n_fft=WINDOW, hop_length=HOP)) ** 2
    frequency_array = librosa.fft_frequencies(sr=SAMPLE_RATE, n_fft=WINDOW)
    edge_array = np.geomspace(LOWEST_HZ, HIGHEST_HZ, BANDS + 1)
    band_list = []
    for low, high in zip(edge_array[:-1], edge_array[1:]):
        inside = (frequency_array >= low) & (frequency_array < high)
        if not inside.any():                                 # a band narrower than one step of the spectrum takes the nearest
            inside = np.arange(len(frequency_array)) == np.abs(frequency_array - (low + high) / 2).argmin()
        band_list.append(power[inside].mean(axis=0))
    level = 10 * np.log10(np.array(band_list)[:, :frame_count] + 1e-10)
    loudest = np.percentile(level, 99.5, axis=1, keepdims=True)
    height = np.clip(1 + (level - loudest) / RANGE_DB, 0, 1.05) ** 2.2
    for frame in range(1, height.shape[1]):
        height[:, frame] = np.maximum(height[:, frame], height[:, frame - 1] * FALL)

    return height


def _find_hits(spectrum: np.ndarray, hertz: tuple[int, int], least_gap_seconds: float) -> list[dict]:
    """Give me the moments a drum of this pitch is struck, each with its strength from 0 to 1."""

    frequency_array = librosa.fft_frequencies(sr=SAMPLE_RATE, n_fft=2048)
    inside = (frequency_array >= hertz[0]) & (frequency_array < hertz[1])
    loudness = np.log1p(spectrum[inside] * 20).mean(axis=0)
    rise = np.maximum(0, np.diff(loudness, prepend=loudness[0]))
    rise /= np.percentile(rise, 99.7) + 1e-9
    around = gaussian_filter1d(rise, sigma=SAMPLE_RATE / DRUM_HOP * 0.4)
    peak_array, _ = find_peaks(rise, height=np.maximum(0.22, around * 1.8), distance=max(1, int(least_gap_seconds * SAMPLE_RATE / DRUM_HOP)))

    return [{"t": round(float(peak * DRUM_HOP / SAMPLE_RATE), 3), "s": round(float(min(1, rise[peak])), 3)} for peak in peak_array]


def _move_to_attacks(wave: np.ndarray, beat_array: np.ndarray) -> list[float]:
    """Give me each beat at the very moment a sound starts there; a beat with no sound near it stays where it is."""

    attack_array = librosa.onset.onset_strength(y=wave, sr=SAMPLE_RATE, hop_length=ATTACK_HOP, n_fft=1024)
    reach = int(ATTACK_REACH_SECONDS * SAMPLE_RATE / ATTACK_HOP)
    moved_list = []
    for beat in beat_array:
        middle = int(beat * SAMPLE_RATE / ATTACK_HOP)
        start = max(0, middle - reach)
        near = attack_array[start:middle + reach + 1]
        is_clear = near.size > 0 and near.max() > 1.5 * attack_array.mean()
        moved_list.append(round(float((start + near.argmax()) * ATTACK_HOP / SAMPLE_RATE if is_clear else beat), 3))

    return moved_list


def _find_parts(bands: np.ndarray, loudness: np.ndarray, beat_list: list[float]) -> list[dict]:
    """Give me the song's parts: where each starts, on a beat, and how loud it is from 0 to 1."""

    frames = PART_SECONDS * FPS
    feature = np.vstack([gaussian_filter1d(bands, sigma=6, axis=1), loudness * 4])
    change = np.zeros(feature.shape[1])
    for frame in range(frames // 2, feature.shape[1] - frames // 2):
        before = feature[:, max(0, frame - frames):frame].mean(axis=1)
        change[frame] = np.linalg.norm(feature[:, frame:frame + frames].mean(axis=1) - before)
    peak_array, _ = find_peaks(gaussian_filter1d(change, sigma=5), distance=frames, prominence=0.12 * change.max())
    start_list = [0.0]
    for peak in peak_array:
        start = min(beat_list, key=lambda beat: abs(beat - peak / FPS)) if beat_list else peak / FPS
        if start - start_list[-1] >= PART_SECONDS * 0.75:
            start_list.append(round(start, 3))
    end_list = [*start_list[1:], feature.shape[1] / FPS]

    return [{"t": start, "level": round(float(loudness[int(start * FPS):max(int(end * FPS), int(start * FPS) + 1)].mean()), 3)}
            for start, end in zip(start_list, end_list)]


def _find_beats(wave: np.ndarray,
                score_tempo: float | None) -> tuple[float, np.ndarray, np.ndarray]:
    """Give me the song's tempo, its beats, and the same beats also through the parts with soft drums. `score_tempo` is what the song's score says, if it has one."""

    tempo, beat_array = librosa.beat.beat_track(y=wave, sr=SAMPLE_RATE, hop_length=DRUM_HOP, units="time")
    heard_tempo = float(np.atleast_1d(tempo)[0])
    # In fast songs every third half beat can sound like the beat (117 heard for 176): then the score decides. Its half and its double are the same beat
    is_heard_right = score_tempo is None or any(abs(heard_tempo / (score_tempo * times) - 1) < TEMPO_TOLERANCE for times in (0.5, 1, 2))
    beat_dict = {} if is_heard_right else {"bpm": score_tempo}
    if not is_heard_right:
        _, beat_array = librosa.beat.beat_track(y=wave, sr=SAMPLE_RATE, hop_length=DRUM_HOP, units="time", **beat_dict)
    _, steady_array = librosa.beat.beat_track(y=wave, sr=SAMPLE_RATE, hop_length=DRUM_HOP, units="time", trim=False, **beat_dict)

    return heard_tempo if is_heard_right else score_tempo, beat_array, steady_array


def analyze_song(song: Path,
                 score_tempo: float | None = None) -> dict:
    """Give me everything the scenes move with."""

    wave, _ = librosa.load(song, sr=SAMPLE_RATE, mono=True)
    frame_count = len(wave) // HOP
    bands = _read_bands(wave=wave, frame_count=frame_count)
    loudness = librosa.feature.rms(y=wave, frame_length=WINDOW, hop_length=HOP)[0][:frame_count]
    loudness = np.clip(loudness / np.percentile(loudness, 98), 0, 1)
    spectrum = np.abs(librosa.stft(wave, n_fft=2048, hop_length=DRUM_HOP))
    tempo, beat_array, steady_array = _find_beats(wave=wave, score_tempo=score_tempo)
    # `steady_list` goes on through the parts with soft drums, where `beat_list` ends. The older scenes keep `beat_list`
    beat_list = [round(float(beat), 3) for beat in beat_array]
    steady_list = _move_to_attacks(wave=wave, beat_array=steady_array)
    point_array = np.linspace(0, HOP * 1.2, WAVE_POINTS).astype(int)
    padded = np.pad(wave, (0, HOP * 2)) / (np.abs(wave).max() + 1e-9)
    wave_array = np.array([padded[frame * HOP + point_array] for frame in range(frame_count)])

    return {"fps": FPS, "frames": frame_count, "seconds": round(frame_count / FPS, 3), "tempo": round(tempo, 1),
            "bands": np.round(bands.T, 3).tolist(), "loudness": np.round(loudness, 3).tolist(),
            "intensity": np.round(gaussian_filter1d(loudness, sigma=FPS * 0.8), 3).tolist(), "wave": np.round(wave_array, 3).tolist(),
            "kicks": _find_hits(spectrum=spectrum, hertz=KICK_HZ, least_gap_seconds=0.2),
            "snares": _find_hits(spectrum=spectrum, hertz=SNARE_HZ, least_gap_seconds=0.12),
            "hats": _find_hits(spectrum=spectrum, hertz=HAT_HZ, least_gap_seconds=0.08),
            "beats": beat_list, "steadyBeats": steady_list, "parts": _find_parts(bands=bands, loudness=loudness, beat_list=beat_list)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("song", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--tempo", type=float, help="the beats a minute in the song's score; without it the tempo is only heard")
    arguments = parser.parse_args()
    features = analyze_song(song=arguments.song, score_tempo=arguments.tempo)
    arguments.output.parent.mkdir(parents=True, exist_ok=True)
    arguments.output.write_text(json.dumps(features), encoding="utf-8")
    print({name: value if not isinstance(value, list) else f"{len(value)} entries" for name, value in features.items()})
    # A song of more than 180 beats a minute is heard at half its pace; a film's text names this number, so its plan is checked with the beats it has
    print("the film counts", round(60 / float(np.median(np.diff(features["steadyBeats"]))), 1), "beats a minute")
    print("parts", features["parts"])
