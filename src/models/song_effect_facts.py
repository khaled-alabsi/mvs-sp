"""What is known of an effect of Song Visualizer beside what it shows: whether it fits any song, and whether the start number changes it."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class SongEffectFacts:
    fits_any_song: bool
    why_not: str = ""                                         # what ties it to one song, in plain words
    seed_changes_it: bool = False                             # another `seed` gives another video


# the dives built on `kit/foldworld-scene.js`: every time comes from the song, and the seed picks the first world, the light and the order of the events
DIVE_NAME_LIST = ("chainmail", "combjelly", "coppermoons", "coronarings", "dubdiscs", "emberbowls", "emberpaper", "eyelattice", "ferroskin", "fireseams",
                  "foldedsteel", "foxfire", "frostfangs", "fuzzdunes", "geodes", "ghostshells", "glasshall", "glassrings", "goldcracks", "handdrums",
                  "hollowgaze", "honeybone", "knitrings", "lanternhunt", "latexfold", "moonscales", "mouthreef", "neoncubes", "nightplumes", "ropelava",
                  "rubberwaves", "seedspirals", "shieldplates", "signalmaze", "speakerwalls", "steelgills", "stonelayers", "tiderings", "turncoat",
                  "twometals", "venomglass", "voltvelvet", "waxmoons", "whiteshade")

# only effects whose code was read stand here; of every other one nothing is known yet
EFFECT_FACTS_DICT = {name: SongEffectFacts(fits_any_song=True, seed_changes_it=True) for name in DIVE_NAME_LIST}
