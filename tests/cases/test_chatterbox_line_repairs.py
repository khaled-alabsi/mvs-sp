"""A line Chatterbox spoke wrong is repaired before it leaves the server: long pauses are shortened, a word's soft end is kept, and
a line that stops mid-word or says words its text lacks is spoken again. Chatterbox and Whisper are stand-ins: no model is
loaded."""

from __future__ import annotations

from types import SimpleNamespace

import numpy as np
import pytest
import soundfile

from support import harness

from services import chatterbox_speech_service
from services import tts_service

RATE = 24000
DELIVERY = chatterbox_speech_service.DeliverySettings(exaggeration=0.5, cfg_weight=0.5)


class _FakeLineReader:
    """Stands in for Whisper: hears each spoken try as the next text of `heard_list`, the last one again after it."""

    suppress_token_list = [-1]

    def __init__(self,
                 heard_list: list[str]) -> None:
        self.heard_list = heard_list
        self.call_count = 0

    def transcribe(self,
                   audio,
                   language,
                   suppress_tokens):
        heard = self.heard_list[min(self.call_count, len(self.heard_list) - 1)]
        self.call_count += 1

        return [SimpleNamespace(text=heard)], None


class _FakeChatterbox:
    """Stands in for Chatterbox: speaks one second of tone per call from a list of endings, each a line that stops loud (cut
    mid-word) or fades to silence, and counts the calls."""

    sr = RATE

    def __init__(self,
                 ending_list: list[str]) -> None:
        self.ending_list = ending_list
        self.call_count = 0

    def generate(self,
                 text,
                 **settings):
        torch = pytest.importorskip("torch")
        ending = self.ending_list[min(self.call_count, len(self.ending_list) - 1)]
        self.call_count += 1
        seconds = 6 if ending == "made-up words" else 1                          # a short line that goes on talking
        tone = 0.3 * np.sin(np.arange(self.sr * seconds) * 0.05)
        if ending in ("quiet", "made-up words"):
            tone[-int(self.sr * 0.2):] = 0.0
        else:
            tone[-int(self.sr * 0.02):] = 0.9                                   # still at full volume when it stops

        return torch.tensor(tone, dtype=torch.float32).unsqueeze(0)


def _speak(monkeypatch,
           text: str,
           ending_list: list[str],
           heard_list: list[str],
           language: str = "en") -> tuple[_FakeChatterbox, np.ndarray]:
    """Give me the stand-in that spoke `text` and the samples that came out, with Whisper hearing `heard_list`."""

    speaker, reader = _FakeChatterbox(ending_list=ending_list), _FakeLineReader(heard_list=heard_list)
    monkeypatch.setattr(chatterbox_speech_service, "_load_chatterbox", lambda is_english_model: speaker)
    monkeypatch.setattr(chatterbox_speech_service, "_load_line_reader", lambda: reader)
    samples, _ = chatterbox_speech_service.speak_chatterbox(text=text, reference_clip=None, speed=1.0, language=language,
                                                            delivery=DELIVERY)

    return speaker, samples


def _build_loud_second() -> np.ndarray:
    return (0.3 * np.sin(np.arange(RATE) * 0.05)).astype(np.float32)


def test_long_pauses_are_shortened_and_a_click_after_the_last_word_is_dropped_defect():
    # Defect: a Turkish line of 7 s of speech came out 20.6 s long (long silences, then a click 9 s after the last word).
    # Fix: long pauses become 0.4 s, the stray click is dropped.
    speech = _build_loud_second()
    silence = np.zeros(RATE * 3, dtype=np.float32)
    click = (0.3 * np.ones(int(RATE * 0.1))).astype(np.float32)
    samples = np.concatenate([speech, silence, speech, silence, click, silence])
    seconds = len(chatterbox_speech_service.remove_long_pauses(samples=samples, sample_rate=RATE)) / RATE
    harness.check("two seconds of speech, one short pause, no click", 2.4 <= seconds <= 2.6, f"{seconds:.2f} s")
    short_pause = np.concatenate([speech, np.zeros(int(RATE * 0.3), dtype=np.float32), speech])
    harness.check("a short pause between words is kept as it is",
                  len(chatterbox_speech_service.remove_long_pauses(samples=short_pause, sample_rate=RATE))
                  >= len(short_pause) - int(RATE * 0.1))


def test_a_line_keeps_the_soft_end_of_its_last_word_defect():
    # Defect: "Good night." was heard cut off: only 0.1 s was kept after the last loud moment, so a word's soft end (still
    # sounding, but below the loud level) was dropped.
    # Fix: the soft end is kept until it fades to silence, then 0.1 s more.
    speech = _build_loud_second()
    fading = np.linspace(0.04, 0.008, int(RATE * 0.3)).astype(np.float32)
    soft_end = (fading * np.sin(np.arange(len(fading)) * 0.05)).astype(np.float32)  # below the loud level, still heard
    samples = np.concatenate([speech, soft_end, np.zeros(RATE, dtype=np.float32)])
    cleaned = chatterbox_speech_service.remove_long_pauses(samples=samples, sample_rate=RATE)
    spoken_length = len(speech) + len(soft_end)
    harness.check("the last word's soft end is kept whole", len(cleaned) >= spoken_length, f"{len(cleaned) / RATE:.2f} s")
    harness.check("the silence after it is still dropped", len(cleaned) <= spoken_length + int(0.2 * RATE),
                  f"{len(cleaned) / RATE:.2f} s")


def test_a_line_cut_mid_word_is_spoken_again_and_never_ends_on_a_click_defect(monkeypatch):
    # Defect: Chatterbox stopped "Good night." while the word still sounded at full volume, heard as the voice cut off.
    # Fix: a line that ends loud is spoken again, the quietest ending is kept, and every line ends on a short fade.
    speaker, _ = _speak(monkeypatch, text="Good night.", ending_list=["cut", "quiet"], heard_list=["Good night."])
    harness.check("a line cut mid-word is spoken again until one ends quietly", speaker.call_count == 2, str(speaker.call_count))
    speaker, samples = _speak(monkeypatch, text="Good night.", ending_list=["cut"], heard_list=["Good night."])
    harness.check("a short line still cut after every try is spoken six times, no more",
                  speaker.call_count == chatterbox_speech_service.SHORT_LINE_TRIES, str(speaker.call_count))
    harness.check("its last sample is silent, so it does not click", abs(float(samples[-1])) < 1e-6, f"{float(samples[-1]):.3f}")


def test_a_short_line_that_goes_on_with_made_up_words_is_spoken_again_defect(monkeypatch):
    # Defect: Chatterbox spoke "Thank you." as "Thank you, and sad days often end here." (2.9 s).
    # Fix: a line far longer than its words allow is spoken again, and when every try is too long the shortest is kept.
    speaker, samples = _speak(monkeypatch, text="Thank you.", ending_list=["made-up words", "quiet"], heard_list=["Thank you."])
    harness.check("a short line that goes on talking is spoken again", speaker.call_count == 2, str(speaker.call_count))
    harness.check("the try of the right length is kept", len(samples) / RATE < 1.5, f"{len(samples) / RATE:.1f} s")
    long_line = " ".join(["word"] * 9)
    speaker, _ = _speak(monkeypatch, text=long_line, ending_list=["made-up words"], heard_list=[long_line])
    harness.check("a nine-word line of 6 s is the right length and spoken once", speaker.call_count == 1, str(speaker.call_count))
    chinese_line = "谢谢大家今天来到这里"
    speaker, _ = _speak(monkeypatch, text=chinese_line, ending_list=["made-up words"], heard_list=[chinese_line], language="zh")
    harness.check("a Chinese line, whose words have no spaces, is not judged by its length", speaker.call_count == 1,
                  str(speaker.call_count))


def test_a_line_of_the_right_length_with_words_its_text_lacks_is_spoken_again_defect(monkeypatch):
    # Defect: "Thank you, Kicky." came out as "Thank you, Kiki. Well, thank you." in 2.6 s and "Good night." as "Goodnight.
    # Day.", both short enough to pass the length check.
    # Fix: each try is read back with Whisper and spoken again when its words differ; a short line gets six tries.
    for text, wrong in (("Thank you, Kicky.", "Thank you, Kiki. Well, thank you."), ("Good night.", "Goodnight. Day.")):
        speaker, _ = _speak(monkeypatch, text=text, ending_list=["quiet"], heard_list=[wrong, text])
        harness.check(f"'{wrong}' for '{text}' is spoken again", speaker.call_count == 2, str(speaker.call_count))
    speaker, _ = _speak(monkeypatch, text="Thank you, Kicky.", ending_list=["quiet"], heard_list=["Thank you, Kiki."])
    harness.check("a name Whisper only mishears ('Kiki' for 'Kicky') is spoken once", speaker.call_count == 1,
                  str(speaker.call_count))
    speaker, _ = _speak(monkeypatch, text="Back to you in the studio, Miss Muzzle.", ending_list=["quiet"],
                        heard_list=["Back to you in the studio."])
    harness.check("a longer line that loses words is spoken three times, no more",
                  speaker.call_count == chatterbox_speech_service.SPEAK_TRIES, str(speaker.call_count))
    harness.check("'Goodnight' heard for 'Good night' says its words",
                  chatterbox_speech_service.has_its_script_words(heard="Goodnight.", text="Good night."))


def test_it_loads_on_an_nvidia_card_first_then_apples_gpu_then_the_processor():
    for has_cuda, has_mps, expected in ((True, True, "cuda"), (False, True, "mps"), (False, False, "cpu")):
        torch = SimpleNamespace(cuda=SimpleNamespace(is_available=lambda seen=has_cuda: seen),
                                backends=SimpleNamespace(mps=SimpleNamespace(is_available=lambda seen=has_mps: seen)))
        found = chatterbox_speech_service._find_device(torch=torch)
        harness.check(f"an NVIDIA card {has_cuda}, Apple's GPU {has_mps}: {expected}", found == expected, found)


def test_a_kokoro_voice_is_copied_from_one_clip_that_is_made_once(monkeypatch, tmp_path):
    spoken_voice_list: list[str] = []

    def speak_kokoro_stand_in(text, voice, speed, language, mood):
        spoken_voice_list.append(voice)

        return _build_loud_second(), RATE

    monkeypatch.setattr(tts_service, "_speak_kokoro", speak_kokoro_stand_in)
    monkeypatch.setattr(tts_service, "CACHE_DIR", tmp_path)
    first_clip = tts_service._make_reference_clip(voice="af_heart")
    second_clip = tts_service._make_reference_clip(voice="af_heart")
    harness.check("Kokoro speaks the clip once and it is used again", first_clip == second_clip
                  and spoken_voice_list == ["af_heart"], str(spoken_voice_list))
    harness.check("the clip holds what Kokoro spoke", soundfile.info(str(first_clip)).duration == 1.0)
    harness.check("an empty voice keeps Chatterbox's own voice", tts_service._make_reference_clip(voice="") is None)


def test_slowed_speech_lasts_longer_by_the_speed_and_keeps_its_pitch():
    tone = (0.3 * np.sin(2 * np.pi * 220 * np.arange(RATE * 2) / RATE)).astype(np.float32)
    slowed = chatterbox_speech_service.apply_speech_speed(samples=tone, sample_rate=RATE, speed=0.9)
    harness.check("lasts 1/0.9 as long", abs(len(slowed) / RATE - 2 / 0.9) < 0.05, f"{len(slowed) / RATE:.3f} s")
    peak_hz = float(np.argmax(np.abs(np.fft.rfft(slowed)))) * RATE / len(slowed)
    harness.check("the pitch stays 220 Hz", abs(peak_hz - 220) < 3, f"{peak_hz:.1f} Hz")
