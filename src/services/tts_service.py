"""Speak one request for speech with the voice engine it names, on this machine: every engine is called the same way, and a
voice that cannot speak says why."""

from __future__ import annotations

import importlib
import logging
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile

import config
from config import Zonos3SteerSettings
from models.speech_request import SpeechRequest
from services import chatterbox_speech_service
from services import ema_speech_service
from services import memory_release_service
from services import ming_speech_service
from services import higgs_speech_service
from services import nano_speech_service
from services import pocket_english_speech_service
from services import pocket_speech_service
from services import saved_voice_service
from services import small_voice_service
from services import tiny_voca_speech_service
from services import velvet_speech_service
from services import voice_personality_service
from services import zonos3_speech_service

CACHE_DIR = config.PLAYBOOK_ROOT / ".cache" / "tts"          # the clips Chatterbox copies a Kokoro voice from
KOKORO_MODEL = small_voice_service.KOKORO_MODEL                # Kokoro-82M, int8, Apache-2.0 weights
KOKORO_VOICES = small_voice_service.KOKORO_VOICES              # Kokoro's voice table
PIPER_DIR = small_voice_service.PIPER_DIR                      # Piper voices: `<voice>.onnx` with `<voice>.onnx.json`
KOKORO_LANGUAGES = {"en": "en-us"}                            # Kokoro's language code per `--language`
CHATTERBOX_OWN_VOICE = "default"                              # Chatterbox's own voice, copying no clip (the voice a request names for it)
CHATTERBOX_COPY_VOICE = "chatterbox-copy"                   # Chatterbox copying the owner's own recording (the page's choice)
# Piper says a short line at its long-sentence pace, far faster than a person: "Tschüss!" lasted 0.27 s and "Du und
# ich!" 0.58 s in a German lesson. A line of at most N words is stretched this much (1.6 is 60% of the pace)
PIPER_SHORT_LINE_STRETCH = ((2, 1.6), (5, 1.3))
PHONEMIZER_LOGGER = "phonemizer"                              # the library Kokoro turns text into sounds with
CHATTERBOX_REFERENCE_TEXT = ("The river turns twice before it reaches the old bridge. Every morning the bakery on "
                             "the corner opens its doors, and the smell of fresh bread fills the whole street.")


class NarrationUnavailable(RuntimeError):
    """The language has no engine, or the engine's model files are missing; the message names the fix."""


@lru_cache(maxsize=1)
def _load_kokoro():
    for path in (KOKORO_MODEL, KOKORO_VOICES):
        if not path.is_file():
            raise NarrationUnavailable(f"{path.name} is missing in {path.parent}: run "
                                       f"`{small_voice_service.SETUP_COMMAND} --models kokoro`")
    _set_phonemizer_to_errors_only()
    # imported here: a model package, which only the model server's computer has
    kokoro_onnx = importlib.import_module("kokoro_onnx")

    return kokoro_onnx.Kokoro(str(KOKORO_MODEL), str(KOKORO_VOICES))


def _set_phonemizer_to_errors_only() -> None:
    """Silence the phonemizer's warnings: Kokoro's text-to-sounds step printed "initializing backend espeak-1.52.0" and
    "words count mismatch on 100.0% of the lines (1/1)" on the run's console (its loggers pass up to the run's console
    handler), which say nothing to its reader; each phonemizer logger is raised to ERROR. Measured on eight animations of a
    real script: 6 such lines before, 0 after."""

    for name in [PHONEMIZER_LOGGER, *logging.root.manager.loggerDict]:
        if name == PHONEMIZER_LOGGER or name.startswith(PHONEMIZER_LOGGER + "."):
            logging.getLogger(name).setLevel(logging.ERROR)


def _speak_kokoro(text: str,
                  voice: str,
                  speed: float,
                  language: str,
                  mood: str) -> tuple[np.ndarray, int]:
    # Kokoro has no mood control: `mood` is taken only so every engine is called the same way
    samples, sample_rate = _load_kokoro().create(text, voice=voice, speed=speed, lang=KOKORO_LANGUAGES[language])

    return np.asarray(samples, dtype=np.float32), int(sample_rate)


@lru_cache(maxsize=4)
def _load_piper(voice: str):
    model = PIPER_DIR / f"{voice}.onnx"
    if not model.is_file() or not model.with_suffix(".onnx.json").is_file():
        raise NarrationUnavailable(f"Piper voice {voice} is missing in {PIPER_DIR}: run "
                                   f"`{small_voice_service.SETUP_COMMAND} --models piper`")

    piper = importlib.import_module("piper")        # a model package: only the model server's computer has it

    return piper.PiperVoice.load(str(model))


def _find_short_line_stretch(text: str) -> float:
    """Give me how much slower Piper says a short line than its own pace: a word said alone is said slowly and
    clearly, as a teacher or a native says it to a learner."""

    word_count = len(text.split())
    for most_words, stretch in PIPER_SHORT_LINE_STRETCH:
        if word_count <= most_words:
            return stretch

    return 1.0


def _speak_piper(text: str,
                 voice: str,
                 speed: float,
                 language: str,
                 mood: str) -> tuple[np.ndarray, int]:
    # Piper has no mood control: `mood` is taken only so every engine is called the same way
    piper = importlib.import_module("piper")        # a model package: only the model server's computer has it
    piper_voice = _load_piper(voice)
    # Piper stretches time rather than setting a speed: a length scale of 1/0.9 speaks at 90% of the voice's pace
    length_scale = _find_short_line_stretch(text) / speed
    chunks = list(piper_voice.synthesize(text, syn_config=piper.SynthesisConfig(length_scale=length_scale)))
    samples = np.concatenate([chunk.audio_float_array for chunk in chunks]).astype(np.float32)

    return samples, int(chunks[0].sample_rate)


def is_kokoro_loaded() -> bool:
    """Is Kokoro in memory?"""

    return _load_kokoro.cache_info().currsize > 0


def load_kokoro() -> None:
    """Load Kokoro into memory now, so its next line starts at once; NarrationUnavailable when its files are missing."""

    _load_kokoro()


def release_kokoro() -> None:
    """Free the memory Kokoro holds."""

    _load_kokoro.cache_clear()
    memory_release_service.release_unused_memory()


def is_piper_loaded() -> bool:
    """Is any Piper voice in memory?"""

    return _load_piper.cache_info().currsize > 0


def release_piper() -> None:
    """Free the memory every Piper voice holds. A voice is loaded when it first speaks, never ahead."""

    _load_piper.cache_clear()
    memory_release_service.release_unused_memory()


def split_chatterbox_voice(voice: str) -> tuple[str, float]:
    """Give me a Chatterbox voice without its speed and the speed it is spoken at: `chatterbox-copy@1.15` is the owner's
    copied voice at 1.15 times the pace; `chatterbox-copy` alone speaks at the settings' `cloneSpeed`, as the owner heard
    and chose it; any other voice speaks at 1.0."""

    base, separator, text = voice.partition("@")
    if not separator:
        return voice, (config.settings.narration.pocket_english.clone_speed if base == CHATTERBOX_COPY_VOICE else 1.0)
    try:
        factor = float(text)
    except ValueError:
        factor = 0.0
    if factor <= 0:
        raise NarrationUnavailable(f"the speed after @ in {voice!r} must be a number above 0, such as {base}@1.15")

    return base, factor


def _make_reference_clip(voice: str) -> Path | None:
    """Give me the clip Chatterbox copies a voice from: for `chatterbox-copy` the owner's own recording (the one the
    Pocket TTS copy uses too); else the Kokoro voice `voice` reading one fixed English text, made once; None for an empty
    voice or the voice `default`, which keep Chatterbox's own (male-sounding) voice."""

    if not voice or voice == CHATTERBOX_OWN_VOICE:
        return None
    if saved_voice_service.is_clone_voice(voice):
        try:
            return saved_voice_service.find_saved_voice_path(voice=voice)
        except saved_voice_service.SavedVoiceError as missing:
            raise NarrationUnavailable(str(missing)) from missing
    if voice == CHATTERBOX_COPY_VOICE:
        try:
            return Path(pocket_english_speech_service.find_voice_source(pocket_english_speech_service.COPY_VOICE))
        except pocket_english_speech_service.PocketEnglishUnavailable as unavailable:
            raise NarrationUnavailable(str(unavailable)) from unavailable
    target = CACHE_DIR / f"chatterbox-reference-{voice}.wav"
    if not target.is_file():
        samples, sample_rate = _speak_kokoro(text=CHATTERBOX_REFERENCE_TEXT, voice=voice, speed=1.0, language="en",
                                             mood="calm")
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        soundfile.write(target, samples, sample_rate, subtype="PCM_16")

    return target


def _should_use_english_model(base_voice: str,
                              language: str) -> bool:
    """Tell me whether Chatterbox speaks this with its English model: the owner's copied voice and a saved sound's copy in
    English, as the sample he heard and chose was made; every other voice and language takes the Multilingual model."""

    return (base_voice == CHATTERBOX_COPY_VOICE or saved_voice_service.is_clone_voice(base_voice)) and language == "en"


def _find_chatterbox_delivery(mood: str,
                              personality: str = "") -> chatterbox_speech_service.DeliverySettings:
    """Give me how Chatterbox speaks an animation in `mood`: that mood's own exaggeration and cfg_weight from the settings, or
    from the voice personality `personality` for the moods it sets."""

    mood_settings = voice_personality_service.find_chatterbox_moods(personality=personality).get(mood)
    if mood_settings is None:
        raise NarrationUnavailable(f"Chatterbox has no delivery for the mood {mood!r}: set "
                                   f"`narration.chatterboxMoods.{mood}` in playbook.default.json")

    return chatterbox_speech_service.DeliverySettings(exaggeration=mood_settings.exaggeration,
                                                      cfg_weight=mood_settings.cfg_weight)


def _speak_chatterbox(text: str,
                      voice: str,
                      speed: float,
                      language: str,
                      mood: str) -> tuple[np.ndarray, int]:
    # the voice's own pace (`chatterbox-copy@1.15`) and the language's pace multiply
    base_voice, voice_speed = split_chatterbox_voice(voice)
    reference_clip = _make_reference_clip(base_voice)

    return chatterbox_speech_service.speak_chatterbox(text=text,
                                                      reference_clip=reference_clip,
                                                      speed=speed * voice_speed,
                                                      language=language,
                                                      delivery=_find_chatterbox_delivery(mood),
                                                      is_english_model=_should_use_english_model(base_voice=base_voice,
                                                                                                 language=language))


def _speak_ming(text: str,
                voice: str,
                speed: float,
                language: str,
                mood: str) -> tuple[np.ndarray, int]:
    # Ming's designed voice speaks English only, and its moods are not used: `mood` is taken only so every engine is
    # called the same way
    if language != "en":
        raise NarrationUnavailable(f"the ming voice speaks only English, not {language!r}: set another engine for it")
    ming_settings = config.settings.narration.ming
    unavailable_reason = ming_speech_service.find_unavailable_reason(ming_settings=ming_settings)
    if unavailable_reason is not None:
        raise NarrationUnavailable(unavailable_reason)
    if voice not in ming_settings.voices:
        raise NarrationUnavailable(f"Ming has no voice {voice!r}: describe it in `narration.ming.voices.{voice}`; "
                                   f"described: {sorted(ming_settings.voices)}")
    samples, sample_rate = ming_speech_service.speak_ming(ming_settings=ming_settings, text=text,
                                                          voice_description=ming_settings.voices[voice])
    if speed != 1.0:
        samples = chatterbox_speech_service.apply_speech_speed(samples=samples, sample_rate=sample_rate, speed=speed)

    return samples, sample_rate


def _speak_pocket(text: str,
                  voice: str,
                  speed: float,
                  language: str,
                  mood: str) -> tuple[np.ndarray, int]:
    # Pocket TTS speaks Turkish only and at its own pace: its sample, at that pace, is what the owner heard
    if language != "tr":
        raise NarrationUnavailable(f"the pocket voice speaks only Turkish, not {language!r}: set another engine for it")
    try:
        samples, sample_rate = pocket_speech_service.speak_pocket(text=text, voice=voice, mood=mood)
    except pocket_speech_service.PocketUnavailable as unavailable:
        raise NarrationUnavailable(str(unavailable)) from unavailable
    if speed != 1.0:
        samples = chatterbox_speech_service.apply_speech_speed(samples=samples, sample_rate=sample_rate, speed=speed)

    return samples, sample_rate


def _speak_ema(text: str,
               voice: str,
               speed: float,
               language: str,
               mood: str) -> tuple[np.ndarray, int]:
    # EMA Lightning has no mood control: `mood` is taken only so every engine is called the same way. It takes the speed itself
    if language != "tr":
        raise NarrationUnavailable(f"EMA Lightning speaks only Turkish, not {language!r}: set another engine for it")
    if voice != ema_speech_service.EMA_VOICE:
        raise NarrationUnavailable(f"EMA Lightning has only the voice {ema_speech_service.EMA_VOICE!r}, not {voice!r}: ask for it")
    try:
        return ema_speech_service.speak_ema(text=text, speed=speed)
    except ema_speech_service.EmaUnavailable as unavailable:
        raise NarrationUnavailable(str(unavailable)) from unavailable


def _speak_pocket_english(text: str,
                          voice: str,
                          speed: float,
                          language: str,
                          mood: str) -> tuple[np.ndarray, int]:
    # English Pocket TTS has no mood control: `mood` is taken only so every engine is called the same way. It speaks at its
    # own pace, so a speed other than 1.0 is applied afterwards
    if language != "en":
        raise NarrationUnavailable(f"English Pocket TTS speaks only English, not {language!r}: set another engine for it")
    try:
        # the voice's own pace (`pocket-copy@1.15`) and the language's pace multiply
        base_voice, voice_speed = pocket_english_speech_service.split_voice_speed(voice)
        samples, sample_rate = pocket_english_speech_service.speak_pocket_english(text=text, voice=base_voice)
    except pocket_english_speech_service.PocketEnglishUnavailable as unavailable:
        raise NarrationUnavailable(str(unavailable)) from unavailable
    speed = speed * voice_speed
    if speed != 1.0:
        samples = chatterbox_speech_service.apply_speech_speed(samples=samples, sample_rate=sample_rate, speed=speed)

    return samples, sample_rate


def _speak_tiny_voca(text: str,
                     voice: str,
                     speed: float,
                     language: str,
                     mood: str) -> tuple[np.ndarray, int]:
    # tiny-voca has no mood control: `mood` is taken only so every engine is called the same way
    if language != "en":
        raise NarrationUnavailable(f"tiny-voca speaks only English, not {language!r}: set another engine for it")
    if voice not in tiny_voca_speech_service.VOICES:
        raise NarrationUnavailable(f"tiny-voca has only the voices {', '.join(tiny_voca_speech_service.VOICES)}, not "
                                   f"{voice!r}: ask for one of them")

    return tiny_voca_speech_service.speak_tiny_voca(text=text, voice=voice, speed=speed)


def _speak_nano(text: str,
                voice: str,
                speed: float,
                language: str,
                mood: str) -> tuple[np.ndarray, int]:
    # Nano copies the owner's voice from a clip and has no mood control: `mood` is taken only so every engine is called the
    # same way; the line goes to the Nano voice server (`mvs-sp serve-nano`), which holds the model
    try:
        return nano_speech_service.speak_nano(text=text, voice=voice, speed=speed)
    except nano_speech_service.NanoUnavailable as unavailable:
        raise NarrationUnavailable(str(unavailable)) from unavailable


def _speak_higgs(text: str,
                 voice: str,
                 speed: float,
                 language: str,
                 mood: str) -> tuple[np.ndarray, int]:
    # Higgs copies a reference recording's voice and has no mood control: `mood` is taken only so every engine is called the
    # same way; the line goes to the Higgs voice server (`mvs-sp serve-higgs`), which holds the model
    try:
        return higgs_speech_service.speak_higgs(text=text, voice=voice, speed=speed)
    except higgs_speech_service.HiggsUnavailable as unavailable:
        raise NarrationUnavailable(str(unavailable)) from unavailable


def _speak_zonos3(text: str,
                  voice: str,
                  speed: float,
                  language: str,
                  mood: str,
                  personality: str = "",
                  controls: dict[str, float] | None = None,
                  seed: int | None = None,
                  control_spans: list[dict] | None = None,
                  steer: Zonos3SteerSettings | None = None) -> tuple[np.ndarray, int]:
    # ZONOS3-Mini speaks its 27 stock voices or a saved sound's copy, in the emotion numbers of `narration.zonos3.moods` (or
    # of the voice personality's own, or the line's own `controls`, `seed` and `control_spans`), released over the line as
    # `steer` says
    try:
        request = SpeechRequest(engine=zonos3_speech_service.ZONOS3_ENGINE, voice=voice, text=text, speed=speed,
                                language=language, mood=mood, personality=personality, controls=controls, seed=seed,
                                control_spans=control_spans, steer=steer)

        return zonos3_speech_service.speak_zonos3(request=request)
    except zonos3_speech_service.Zonos3Unavailable as unavailable:
        raise NarrationUnavailable(str(unavailable)) from unavailable


def _speak_velvet(text: str,
                  voice: str,
                  speed: float,
                  language: str,
                  mood: str,
                  seed: int | None = None) -> tuple[np.ndarray, int]:
    # VelvetVoice has no mood control: `mood` is taken only so every engine is called the same way. It speaks at its own
    # pace, so a speed other than 1.0 is applied afterwards. `seed` is the line's voice take
    try:
        samples, sample_rate = velvet_speech_service.speak_velvet(text=text, voice=voice, language=language, seed=seed)
    except velvet_speech_service.VelvetUnavailable as unavailable:
        raise NarrationUnavailable(str(unavailable)) from unavailable
    if speed != 1.0:
        samples = chatterbox_speech_service.apply_speech_speed(samples=samples, sample_rate=sample_rate, speed=speed)

    return samples, sample_rate


ENGINES = {"kokoro": _speak_kokoro, "piper": _speak_piper,    # engine name -> the function that speaks with it
           "chatterbox": _speak_chatterbox, "pocket": _speak_pocket,
           "tiny-voca": _speak_tiny_voca, "ming": _speak_ming, "nano": _speak_nano,
           ema_speech_service.EMA_ENGINE: _speak_ema,
           higgs_speech_service.HIGGS_ENGINE: _speak_higgs,
           pocket_english_speech_service.POCKET_ENGLISH_ENGINE: _speak_pocket_english,
           zonos3_speech_service.ZONOS3_ENGINE: _speak_zonos3,
           velvet_speech_service.VELVET_ENGINE: _speak_velvet}
# the engines that copy a saved sound's voice
CLONE_ENGINES = frozenset({"chatterbox", zonos3_speech_service.ZONOS3_ENGINE, velvet_speech_service.VELVET_ENGINE})
# the engines a voice personality sets the moods of, besides Chatterbox (whose request carries the personality's numbers itself)
PERSONALITY_ENGINES = frozenset({zonos3_speech_service.ZONOS3_ENGINE})
# an engine taken out of the program, and why: a setting or a project's voice an earlier run saved under its name is refused
# with this sentence, never read as a voice of another engine
RETIRED_ENGINE_REASON_DICT = {"qwen3-tts": "Qwen3-TTS is not recommended and is never used"}


def build_unknown_engine_message(engine: str) -> str:
    """Give me the sentence that refuses the narration engine `engine`, and names the engines there are."""

    if engine in RETIRED_ENGINE_REASON_DICT:
        return (f"the narration engine {engine!r} was removed: {RETIRED_ENGINE_REASON_DICT[engine]}; "
                f"set another engine, one of {sorted(ENGINES)}")

    return f"unknown narration engine {engine!r}; known: {sorted(ENGINES)}"


def synthesize_speech(request: SpeechRequest) -> tuple[np.ndarray, int]:
    """Give me the samples and the sample rate `request.engine` speaks the request with, on this machine; Chatterbox
    follows the request's own delivery when it has one, else its mood's setting."""

    if request.engine not in ENGINES:
        raise NarrationUnavailable(build_unknown_engine_message(engine=request.engine))
    if request.engine == "chatterbox" and request.exaggeration is not None and request.cfg_weight is not None:
        delivery = chatterbox_speech_service.DeliverySettings(exaggeration=request.exaggeration,
                                                              cfg_weight=request.cfg_weight)
        base_voice, voice_speed = split_chatterbox_voice(request.voice)

        return chatterbox_speech_service.speak_chatterbox(text=request.text,
                                                          reference_clip=_make_reference_clip(base_voice),
                                                          speed=request.speed * voice_speed,
                                                          language=request.language,
                                                          delivery=delivery,
                                                          is_english_model=_should_use_english_model(
                                                              base_voice=base_voice, language=request.language))

    has_zonos3_numbers = request.controls is not None or request.control_spans is not None or request.steer is not None
    if request.engine == velvet_speech_service.VELVET_ENGINE and request.seed is not None and not has_zonos3_numbers:
        # a VelvetVoice line takes a take (its seed) and nothing else of a line's own voice numbers
        return _speak_velvet(text=request.text, voice=request.voice, speed=request.speed, language=request.language,
                             mood=request.mood, seed=request.seed)

    is_line_numbered = has_zonos3_numbers or request.seed is not None
    if is_line_numbered:
        if request.engine != zonos3_speech_service.ZONOS3_ENGINE:
            raise NarrationUnavailable(f"only ZONOS3-Mini takes a line's own voice numbers, seed, word spans and steer, not "
                                       f"{request.engine!r}: set the voice to a ZONOS3-Mini voice")

        return _speak_zonos3(text=request.text, voice=request.voice, speed=request.speed, language=request.language,
                             mood=request.mood or "calm", personality=request.personality, controls=request.controls,
                             seed=request.seed, control_spans=request.control_spans, steer=request.steer)

    if request.engine in PERSONALITY_ENGINES and request.personality:
        return ENGINES[request.engine](text=request.text, voice=request.voice, speed=request.speed,
                                       language=request.language, mood=request.mood or "calm",
                                       personality=request.personality)

    return ENGINES[request.engine](text=request.text, voice=request.voice, speed=request.speed,
                                   language=request.language, mood=request.mood or "calm")


