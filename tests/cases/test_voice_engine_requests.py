"""What each smaller voice engine makes of a request: the voice servers of Nano and Higgs are asked and their answer comes back as
mono 24 kHz, a language or a voice an engine lacks is refused by name, and a line's take reaches VelvetVoice. Every engine is
a stand-in: no model is loaded."""

from __future__ import annotations

import io
import json

import numpy as np
import pytest
import soundfile

from support import harness
from support import model_server_fakes

import config
from models.speech_request import SpeechRequest
from services import higgs_speech_service
from services import ming_speech_service
from services import nano_speech_service
from services import pocket_speech_service
from services import tiny_voca_speech_service
from services import tts_service
from services import velvet_speech_service
from services import voice_personality_service
from services import zonos3_speech_service

RATE = 24000


def _build_request(engine: str,
                   voice: str,
                   text: str = "Hello.",
                   language: str = "en",
                   **fields) -> SpeechRequest:
    return SpeechRequest(engine=engine, voice=voice, text=text, speed=1.0, language=language, **{"mood": "calm", **fields})


def _find_refusal(request: SpeechRequest) -> str:
    """Give me the sentence the request is refused with, "" when it was spoken."""

    try:
        tts_service.synthesize_speech(request=request)
    except tts_service.NarrationUnavailable as unavailable:
        return str(unavailable)

    return ""


def _build_stereo_server(rate: int) -> model_server_fakes.StandInServer:
    """Give me a voice server that answers every line with 0.5 s of a 440 Hz tone in stereo at `rate`."""

    tone = (0.3 * np.sin(2 * np.pi * 440 * np.arange(rate // 2) / rate)).astype(np.float32)
    buffer = io.BytesIO()
    soundfile.write(buffer, np.stack([tone, tone], axis=1), rate, format="WAV", subtype="PCM_16")

    return model_server_fakes.StandInServer(status=200, content_type="audio/wav", body=buffer.getvalue())


@pytest.mark.parametrize(("engine", "voice", "url_variable", "rate"),
                         [("nano", "owner-nano", nano_speech_service.NANO_URL_ENV, 48000),
                          ("higgs", "arabic-thaddeus", higgs_speech_service.HIGGS_URL_ENV, 22050)])
def test_a_voice_servers_line_comes_back_as_mono_24_kilohertz_and_a_missing_server_is_said_with_its_start_command(
        monkeypatch, engine, voice, url_variable, rate):
    server = _build_stereo_server(rate=rate)
    monkeypatch.setenv(url_variable, server.build_url())
    with model_server_fakes.serving(server):
        samples, answer_rate = tts_service.synthesize_speech(request=_build_request(engine=engine, voice=voice))
    harness.check("the line is mono 24 kHz and as long as the server's 0.5 s",
                  samples.ndim == 1 and answer_rate == RATE and abs(len(samples) / answer_rate - 0.5) < 0.01,
                  f"{samples.shape} at {answer_rate}")
    body = json.loads(server.request_list[0].body)
    harness.check("the server was asked for the voice and the text", (body["voice"], body["input"]) == (voice, "Hello."), str(body))
    monkeypatch.setenv(url_variable, "http://127.0.0.1:1/v1")
    refusal = _find_refusal(_build_request(engine=engine, voice=voice))
    harness.check("a server that does not answer is named with the command that starts it", f"serve-{engine}" in refusal, refusal)


def test_piper_says_a_short_line_slowly_defect():
    # Defect: Piper said "Tschüss!" in 0.27 s and "Du und ich!" in 0.58 s, far faster than a person says a word to a learner.
    # Fix: a line of one or two words is stretched to 1.6 times, three to five words to 1.3 times.
    for text, expected in (("Tschüss!", 1.6), ("Du und ich!", 1.3), ("Ich trinke jeden Morgen eine Tasse Kaffee.", 1.0)):
        stretch = tts_service._find_short_line_stretch(text)
        harness.check(f"{text!r} is stretched {expected} times", stretch == expected, str(stretch))


def test_a_language_or_a_voice_an_engine_lacks_is_refused_by_name(monkeypatch):
    ming_settings = config.settings.narration.ming.model_copy(update={"python": "python", "repository_dir": "/ming",
                                                                      "voices": {"kawaii": "a bright young voice"}})
    monkeypatch.setattr(config.settings, "narration", config.settings.narration.model_copy(update={"ming": ming_settings}))
    for request, wanted in ((_build_request(engine="pocket", voice="female_1"), "only Turkish"),
                            (_build_request(engine="tiny-voca", voice="F2", language="de"), "only English"),
                            (_build_request(engine="tiny-voca", voice="af_heart"), "F2, M2"),
                            (_build_request(engine="ming", voice="kawaii", language="de"), "'de'"),
                            (_build_request(engine="ming", voice="af_heart"), "'af_heart'"),
                            (_build_request(engine="velvet", voice="alba", language="de"), "only English")):
        refusal = _find_refusal(request)
        harness.check(f"{request.engine} refuses {request.voice} in {request.language}, saying {wanted!r}", wanted in refusal, refusal)


def test_ming_speaks_in_the_voice_its_description_designs_and_a_machine_without_it_names_the_settings(monkeypatch):
    spoken_list: list[tuple[str, str]] = []

    def speak_ming_stand_in(ming_settings, text, voice_description):
        spoken_list.append((text, voice_description))

        return model_server_fakes.build_tone(seconds=0.2), 44100

    monkeypatch.setattr(ming_speech_service, "speak_ming", speak_ming_stand_in)
    saved_narration = config.settings.narration
    for python, repository_dir in (("", ""), ("python", "/ming")):
        ming_settings = saved_narration.ming.model_copy(update={"python": python, "repository_dir": repository_dir,
                                                                "voices": {"kawaii": "a bright young voice"}})
        monkeypatch.setattr(config.settings, "narration", saved_narration.model_copy(update={"ming": ming_settings}))
        refusal = _find_refusal(_build_request(engine="ming", voice="kawaii", text="Plants eat light."))
        harness.check(f"with python {python!r} the line is {'spoken' if python else 'refused by the setting to fill'}",
                      (refusal == "") if python else "narration.ming.python" in refusal, refusal)
    harness.check("the line is spoken once, in the described voice", spoken_list == [("Plants eat light.", "a bright young voice")],
                  str(spoken_list))


def test_tiny_voca_speaks_in_the_voice_and_at_the_speed_asked(monkeypatch):
    spoken_list: list[tuple[str, str, float]] = []

    def speak_tiny_voca_stand_in(text, voice, speed):
        spoken_list.append((text, voice, speed))

        return model_server_fakes.build_tone(seconds=0.2), RATE

    monkeypatch.setattr(tiny_voca_speech_service, "speak_tiny_voca", speak_tiny_voca_stand_in)
    tts_service.synthesize_speech(request=_build_request(engine="tiny-voca", voice="M2", text="Hi there!"))
    harness.check("tiny-voca is asked for M2 at the speed", spoken_list == [("Hi there!", "M2", 1.0)], str(spoken_list))


def test_velvetvoice_speaks_a_line_in_its_take_defect(monkeypatch):
    # Defect: VelvetVoice spoke every line with its one fixed seed, so a take picked for a voice could not be spoken.
    # Fix: the request's seed reaches the speaker; a line with none is spoken in the program's own take.
    spoken_seed_list: list[int | None] = []

    def speak_velvet_stand_in(text, voice, language, seed=None):
        spoken_seed_list.append(seed)

        return np.zeros(RATE, dtype=np.float32), RATE

    monkeypatch.setattr(velvet_speech_service, "speak_velvet", speak_velvet_stand_in)
    tts_service.synthesize_speech(request=_build_request(engine="velvet", voice="michael", seed=7))
    tts_service.synthesize_speech(request=_build_request(engine="velvet", voice="michael"))
    harness.check("the speaker gets the take, and none for a line with none", spoken_seed_list == [7, None], str(spoken_seed_list))


def test_zonos3_is_asked_in_the_mood_and_the_personality_of_the_request(monkeypatch):
    told_list: list[tuple[str, str]] = []

    def speak_zonos3_stand_in(text, voice, speed, language, mood, personality=""):
        told_list.append((mood, personality))

        return np.zeros(2400, dtype=np.float32), RATE

    monkeypatch.setitem(tts_service.ENGINES, "zonos3", speak_zonos3_stand_in)
    tts_service.synthesize_speech(request=_build_request(engine="zonos3", voice="Thaddeus", mood="happy", personality="sunny"))
    harness.check("the mood and the personality are the request's", told_list == [("happy", "sunny")], str(told_list))
    anchor = voice_personality_service.load_personality(name="anchor")
    harness.check("Anchor's happy is Anchor's own numbers",
                  zonos3_speech_service.find_controls(mood="happy", personality="anchor") == anchor.zonos3["happy"])
    harness.check("happy with no personality is the default numbers",
                  zonos3_speech_service.find_controls(mood="happy") == config.settings.narration.zonos3.moods["happy"])


def test_every_mood_reaches_the_turkish_voice_as_one_of_its_five_emotions():
    emotion_list = ["calm", "happy", "surprised", "sad", "angry"]
    for mood in config.settings.narration.chatterbox_moods:
        emotion = pocket_speech_service.NEAREST_EMOTIONS.get(mood, mood)
        harness.check(f"the Turkish voice speaks {mood} as one of its emotions", emotion in emotion_list, emotion)
