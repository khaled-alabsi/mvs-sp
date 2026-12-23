"""Whisper writes a recording down: the plain call gives one line of text, the words call the verbose JSON with each word's times
(`text`, `language`, `duration`, `words`, `segments`). The model is "small" unless a setting names another, and a recording
that is empty, too large or no sound is refused in plain words. Whisper is a stand-in."""

from __future__ import annotations

import io
import sys
import types

import numpy as np
import pytest
import soundfile

from models.transcription_errors import TranscriptionRefusedError
from services import transcription_service


class _Word:
    def __init__(self, word, start, end):
        self.word, self.start, self.end, self.probability = word, start, end, 0.9


class _Segment:
    def __init__(self, text, start, end, word_list):
        self.text, self.start, self.end, self.words = text, start, end, word_list


class _StandInWhisper:
    """Whisper's stand-in: it records what it was given and answers two segments with their words, and an empty one."""

    def __init__(self):
        self.call_list = []

    def transcribe(self, audio, language, beam_size, vad_filter, word_timestamps=False):
        self.call_list.append({"sound": audio, "language": language, "word_timestamps": word_timestamps})
        segment_list = [_Segment(" Go snail, go. ", 0.12, 1.5, [_Word(" Go", 0.12, 0.4), _Word(" snail,", 0.5, 0.9), _Word(" go.", 1.0, 1.5)]),
                        _Segment("", 2.0, 2.1, []),
                        _Segment(" Nice one.", 3.0, 4.2, [_Word(" Nice", 3.0, 3.5), _Word(" one.", 3.6, 4.2)])]
        info = types.SimpleNamespace(language="en", duration=4.5)

        return iter(segment_list), info


@pytest.fixture
def whisper(monkeypatch) -> _StandInWhisper:
    stand_in = _StandInWhisper()
    monkeypatch.setattr(transcription_service, "load_model", lambda: stand_in)

    return stand_in


def _make_wav(seconds: float,
              rate: int = 44100) -> bytes:
    """Give me a stereo recording of a tone as a WAV file, a form a browser may also make."""

    tone = 0.36 * np.sin(np.linspace(0, 440 * 2 * np.pi * seconds, int(rate * seconds)))
    buffer = io.BytesIO()
    soundfile.write(buffer, np.stack([tone, tone], axis=1), rate, format="WAV", subtype="PCM_16")

    return buffer.getvalue()


def test_word_times_come_with_the_text_the_segments_and_the_language(whisper):
    document = transcription_service.transcribe_words_here(audio_bytes=_make_wav(seconds=1.0), language="en")

    assert whisper.call_list[0]["word_timestamps"] is True, "Whisper is asked for word times"
    assert document["text"] == "Go snail, go. Nice one."
    assert document["language"] == "en" and document["duration"] == 4.5
    assert document["words"] == [{"word": "Go", "start": 0.12, "end": 0.4}, {"word": "snail,", "start": 0.5, "end": 0.9},
                                 {"word": "go.", "start": 1.0, "end": 1.5}, {"word": "Nice", "start": 3.0, "end": 3.5},
                                 {"word": "one.", "start": 3.6, "end": 4.2}], "each word is trimmed and keeps its punctuation"
    assert document["segments"] == [{"id": 0, "text": "Go snail, go.", "start": 0.12, "end": 1.5},
                                    {"id": 1, "text": "Nice one.", "start": 3.0, "end": 4.2}], "an empty segment is left out"


def test_the_plain_call_gives_one_line_in_the_language_asked_and_never_asks_for_word_times(whisper):
    recording = _make_wav(seconds=1.0)

    assert transcription_service.transcribe_audio_here(audio_bytes=recording, language="de") == "Go snail, go. Nice one."
    transcription_service.transcribe_audio_here(audio_bytes=recording, language="xx")

    assert [call["language"] for call in whisper.call_list] == ["de", None], "an unknown language lets Whisper find it out"
    assert whisper.call_list[0]["word_timestamps"] is False
    sound = whisper.call_list[0]["sound"]
    assert sound.dtype == np.float32 and abs(len(sound) - transcription_service.SAMPLE_RATE) < 400, "one second of mono at 16 kHz"
    assert 0.2 < float(np.abs(sound).max()) < 0.5, "the tone's loudness is kept"


def test_a_48_khz_stereo_recording_is_read_as_16_khz_mono():
    sound = transcription_service.decode_recording(audio_bytes=_make_wav(seconds=10.0, rate=48000))

    assert sound.dtype == np.float32 and abs(len(sound) - 10 * 16000) < 400


@pytest.mark.parametrize("transcribe", [transcription_service.transcribe_audio_here, transcription_service.transcribe_words_here])
def test_an_empty_or_unreadable_recording_is_refused_in_plain_words(whisper, transcribe):
    with pytest.raises(TranscriptionRefusedError, match="recording is empty"):
        transcribe(audio_bytes=b"", language="en")
    with pytest.raises(TranscriptionRefusedError, match="could not read this recording"):
        transcribe(audio_bytes=b"not sound", language="en")


def test_a_recording_too_long_for_push_to_talk_is_still_written_down_with_word_times(whisper):
    # 2.5 minutes at 48 kHz stereo is 28.8 MB: over the push-to-talk limit, inside the words limit
    recording = _make_wav(seconds=150.0, rate=48000)
    with pytest.raises(TranscriptionRefusedError, match="too long"):
        transcription_service.transcribe_audio_here(audio_bytes=recording, language="en")

    assert transcription_service.transcribe_words_here(audio_bytes=recording, language="en")["text"] == "Go snail, go. Nice one."
    with pytest.raises(TranscriptionRefusedError, match="too long"):
        transcription_service.transcribe_words_here(audio_bytes=b"0" * (transcription_service.MAX_WORDS_AUDIO_BYTES + 1), language="en")


def test_the_model_is_small_unless_the_setting_names_another(monkeypatch):
    made_list = []

    class _FakeWhisperModel:
        def __init__(self, model_size_or_path, device, compute_type):
            made_list.append((model_size_or_path, device, compute_type))

    monkeypatch.setitem(sys.modules, "faster_whisper", types.SimpleNamespace(WhisperModel=_FakeWhisperModel))
    monkeypatch.delenv("MVS_WHISPER_MODEL", raising=False)
    monkeypatch.setattr(transcription_service, "_model_cache", {})
    transcription_service.load_model()
    monkeypatch.setattr(transcription_service, "_model_cache", {})
    monkeypatch.setenv("MVS_WHISPER_MODEL", "medium")
    transcription_service.load_model()

    assert made_list == [("small", "cpu", "int8"), ("medium", "cpu", "int8")]
