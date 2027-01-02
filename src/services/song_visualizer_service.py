"""Draw a video that moves with a song, with no AI model: the host side of `POST /v1/videos` with the model `song-visualizer`.

`song_visualizer/analyze_song.py` reads the song's drums, beats and loud parts, and `song_visualizer/render_visualizer.mjs` draws
every frame of the effect with three.js in a hidden browser and lays the song under it. Each runs as a program of its own, so nothing
stays in memory afterwards. Measured on a computer with an RTX 5060 Ti: 200 s for a video of 180 s, about 1 GB of the card."""

from __future__ import annotations

import dataclasses
import itertools
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import config
from models import song_effect_facts
from models.song_video_request import SongVideoLook
from models.song_video_request import SongVideoRequest
from models.video_generation_errors import VideoNotMadeError

SONG_VISUALIZER_NAME = "song-visualizer"
SONG_VIDEO_KIND = "song-video"                                # a kind of its own: a "video" model makes a shot from words
EFFECT_LIST = (("ship", "a spaceship battle"),                # the scenes of `visualizer_page.html`, each with what it shows
               ("reactor", "rings of blocks round a ball of energy, with block people who rise and dance"),
               ("city", "a neon city by the water with fireworks and lightning"),
               ("tunnel", "a flight through an endless tunnel"),
               ("marbles", "hundreds of balls that jump through pins"),
               ("speakers", "a wall of loudspeakers"),
               ("robot", "a robot battle"),
               ("fighter", "a fighter plane in a rainy city; in some loud parts a giant monster breaks out of a tower and fights it"),
               ("marblerun", "glass marbles that race down a track above the clouds; in loud parts hundreds fall and a giant one chases them"),
               ("kraken", "a pirate ship on a glowing sea at night, with ghosts and dark birds; in loud parts a giant sea monster rises and they fight"),
               ("hero", "a superhero who protects a city at night; in loud parts he burns it down with his eyes or brings a rock from space"),
               ("blacksun", "a black sun that rises over a dark sea; in loud parts it breaks open and waves of fire roll in"),
               ("crown", "a burning gold crown in a gothic hall; in loud parts it falls through the floor or the hall bursts apart"),
               ("colossus", "a giant knight buried in burning sand; in loud parts a sandstorm buries him, giant worms attack or burning swords fall"),
               ("graveyard", "skeletons that rise from a graveyard under a giant moon; in loud parts their king, riders or a bone dragon come"),
               ("twins", "two winged giants, one of ice and one of lava, who fight across a torn world; in loud parts they become one or ride a giant wave"),
               ("scream", "a giant wolf of glass blades who howls with his pack in a storm; in loud parts the sky breaks like glass or the ground tears open"),
               ("forge", "a ride down the endless shaft of a buried forge; in loud parts molten iron bursts out or a giant king of rock and iron wakes"),
               ("thorns", "two giant stags of thorns who face each other over a glass heart; in loud parts it burns, they clash or a forest of thorns breaks out"),
               ("abyss", "a diver in an old brass suit who sinks into the deep sea; in loud parts a monster hunts him or a volcano throws him up"),
               ("swarm", "thousands of rabbits who climb a tower of kings; in loud parts they become one giant rabbit or tear the kings from their thrones"),
               ("bull", "a giant bull of black porcelain whose cracks fill with gold; in loud parts the ground splits under him or he runs through towers"),
               ("maw", "a beast of scrap metal that eats the world and grows with every bite; in loud parts it swallows a city block, a storm or the moon"),
               ("drums", "an army of iron drummers in a black fortress; in loud parts a red wave floods the yard, the walls burst or they become one giant"),
               ("wings", "a steel falcon under giant stone rulers who falls in every silence; in loud parts the rulers topple, the ceiling breaks or a storm of birds rises"),
               ("burnout", "three burning motorcycles race through a city at night; in loud parts a dragon of fire chases them, they ride up a tower or the street rolls up"),
               ("serpent", "a giant snake of black glass whose glowing poison wakes a drowned garden; in loud parts it sheds its skin, grows nine heads or pulls you into its vein"),
               ("lighthouse", "a lone lighthouse against a sea of black liquid that grows spikes on the beat; in loud parts a whirl opens over a drowned town, "
                              "a giant wave rises or the sea swallows the tower"),
               ("elevator", "two mirror dancers ride a glass elevator up a tower where every floor is another party; in loud parts the tower ties a knot, "
                            "opens like a fan or a giant mirror ball hangs over the city"),
               ("orbit", "a girl in a space suit rides a flying board from one small planet to the next; in loud parts everything floats, "
                         "planets hit each other or she spins them all around her"),
               ("doodle", "two hand-drawn doodles dance through a sketchbook that fills up with drawings; in loud parts the pages race by as a flipbook, "
                          "spilled ink becomes a neon city or the doodles climb off the page into the room"),
               ("thunder", "two giant bronze hands rise from a frozen lake and hold a storm; in loud parts they lift mountains, clap the clouds apart "
                           "or tear the night open to the sun"),
               ("locomotive", "a burning steam train that lays its own track; in loud parts it breaks through a mountain, leaps a canyon "
                              "or outruns a falling bridge"),
               ("fractal", "an endless zoom into a living 3D fractal world, coloured and eerie; in the drops a mouth opens in its wall "
                           "and the same world waits inside"),
               ("silk", "two long silks, one red and one blue, dance with each other through a city, a room of lamps and a moonlit sea of cloth; "
                        "at the end they open into a giant flower"),
               ("pinball", "a red sports car is the ball in a pinball machine as big as a city; in loud parts the table is lifted, "
                           "a crowd of cars crashes in or the car is shot high above the towers"),
               ("oneroom", "a small room whose instruments play themselves; each sound adds a turning ring until the room flies; in loud parts "
                           "the walls unfold into many rooms, a spark sets the rings alight or the rooms stand inside a giant guitar"),
               ("emberdance", "a slow dancing video, a woman in a saffron coat dances on the dark pond of a night garden whose flowers are made of embers; the water rings where she steps, sparks "
                              "trail behind her hands, and filmed close views of a bud, a drop and her face stand between the drawn ones"),
               ("desertbloom", "a slow dancing video, rain falls on a dry desert and a flower opens under each drop, until a woman in white with violet and gold silk ribbons dances on a "
                               "sheet of water amid a whole valley in blossom; filmed close views of a drop, a seed, her hands and her face stand between the drawn ones"),
               ("lampwater", "a slow dancing video, a lake at night over a drowned town whose lamps light up again and rise out of the water as lanterns, while a woman in a violet dress dances "
                             "on the water under a blossoming tree; filmed close views of a lamp, a drop, a stone, her hand and her face stand between the drawn ones"),
               ("mosslight", "a slow dancing video, a wood of giant trees round a dark pool in which green lamps hang and a tree grows out of the water, while a woman in copper silk "
                             "dances; small living plants of felt and moss with calm eyes stand on the bank, and filmed close views of them stand between the drawn ones"),
               ("papermoon", "a slow dancing video, an orchard at night whose trees carry paper moons as lanterns, which rise into the sky until the morning, while a woman in a green dress "
                             "dances on a round pool; a flower with one calm eye and a lace parasol stand on its bank, and filmed close views stand between the drawn ones"),
               ("icebloom", "a slow dancing video, a valley of snow before a frozen waterfall where flowers of frost open round a woman in a red wool dress who dances; lichen cups, a felt "
                            "tree and two fur hoods with calm eyes stand in the snow, and filmed close views stand between the drawn ones"),
               ("inkpaper", "a slow dancing video, an empty white sheet on which a river of ink draws mountains, bamboo and a heron, until ink floods it black and a red sun rises over gold "
                            "leaf, while a woman in red with black silk bands dances in a bed of glowing flowers; a round paper flower with one calm eye and a brush with two stand behind her"),
               ("windowmeadow", "a slow dancing video, a spring meadow with five tall church windows whose coloured panes fly away as butterflies and come home at the end, while a woman in an "
                                "ivory dress dances in a bed of glowing flowers; a plant of felt beads and a furry blue one with patterned wings watch her with calm eyes"),
               ("wheatwhales", "a slow dancing video, a ripe wheat field over which whales swim through the sky from dawn to the first stars, while two women in blue, emerald and "
                               "poppy red dance in a bed of glowing flowers; an ear of wheat with two calm eyes and a blue thistle with one stand behind them"),
               ("suncolours", "a slow dancing video, a river between a red sun and a golden one whose colours meet in the water, while a woman and a man dance in a bed of glowing flowers "
                              "until the river shines by itself at night; a red and a golden felt flower with one calm eye each stand behind them"),
               ("cloudlamps", "a slow dancing video, two lighthouses on cliffs over a sea of clouds, one with a golden and one with a silver light, while a woman and a man dance in a bed "
                              "of glowing flowers between them until their two lights meet; a golden and a silver plant with one calm eye each stand behind them"),
               ("embergarden", "a night garden whose flowers are made of embers grows with the song; in loud parts a river winds through the air, "
                               "the view dives from flower into flower or a great tree drops fruit of light"),
               ("saltecho", "a salt flat under water with a huge plate whose sand draws the sound; in loud parts a wave rolls over the flat, "
                            "sky and ground change places or a hall of salt grows"),
               ("mirrorheart", "a giant mirror ball in the shape of a heart whose mirrors fly off and form shoes, a crown or butterflies; in loud "
                               "parts it hangs under a glowing dance floor, a carousel turns round it or it bursts into its own pictures"),
               ("scrapyard", "an engine in a scrapyard builds itself out of junk and turns from rust to chrome; in loud parts a magnet lifts the "
                             "whole yard, a press comes down on it or it leaps off a ramp through the gate's sign"),
               ("burningmap", "an old paper map burns and a living land shows through the holes while a compass rolls over it; in loud parts the "
                              "paper folds into mountains, the roads fly up as a twister or ink floods the map until it is blank"),
               ("mountains", "a range of mountains wakes and stands up shoulder to shoulder against a storm; in loud parts giants of rock rise out of "
                             "the sea, close into one mountain higher than the air or push the clouds open"),
               ("downhill", "a small old car with too much luggage races down an endless hill and loses its parts one by one; in loud parts the land "
                            "tips on its side, everything lost rolls after it as a wave or it flies over a train, a sail and a haystack"),
               ("boots", "a pair of red boots walks alone through places full of rules and changes each one it steps on; in loud parts the boots "
                         "grow into giants over a city, an army of boots falls into step or a storm of signs bursts into confetti"),
               ("runtown", "a sleeping town stands up on iron legs and runs away over fields, water and snow; in loud parts it leaps over a "
                           "gorge, runs with a castle, a harbour and a fair or climbs up into a tower and rolls off as a wheel"),
               ("silentfilm", "a silent film in black and white on a painted stage that every shout turns into colour; in loud parts the stage falls "
                              "like dominoes, horns as large as towers blow it away or the film burns through to a storm sea"),
               ("concrete", "a wild garden breaks through a grey city of raw concrete on the beat; in loud parts a wave of wet concrete turns to stone "
                            "and bursts into a forest, roots pull a tower out of the ground or the street rolls itself up over a field of flowers"),
               ("neonwire", "a panther of neon tubes hunts a spark through a valley of old signs that light up as it passes; in loud parts it climbs "
                            "from sign to sign into the storm, every sign bursts into light or it bites the wire and the pictures run beside it"),
               ("beetle", "a shining beetle walks through a machine of gears, coins and price tags that wants to sell it; in loud parts a swarm of "
                          "beetles covers the hall, a mountain of coins bursts out or a storm of tags spins into a ball of thread"),
               ("lipstick", "a black lipstick writes on the walls of a pastel palace on the beat; in loud parts a bubble of chewing gum bursts through the "
                            "room, the books turn into a great paper bird or the lipstick draws the streets of a city and a ring round the moon"),
               ("glassfish", "a red and a blue shoal of glass fish race through the canals of a sleeping city and wake it on the beat; in loud parts a wall "
                             "of water carries them over the roofs, they whirl in the round basin or they fly between the towers"),
               ("feast", "the night is served as a meal on an endless table, with cities as cake, and somebody unseen bites into it on the beat; in loud "
                         "parts the sky breaks like a sugar shell, a spoon cracks the moon open or a fork twirls the whole table up"),
               ("glassjaw", "a crocodile of coloured glass grows from the broken windows of a flooded palace and bites on the beat; in loud parts it leaps "
                            "through the falling glass dome, rolls the whole hall over or shuts its jaw round an endless kaleidoscope"),
               ("chess", "a chess queen of scrap fights a whole white marble army on a board as large as a land; in loud parts the board stands up and "
                         "throws the army off, she grows into a giant or she swings on a crane into a tower"),
               ("waterstairs", "endless stairs whose steps are slabs of water carry each kick up a palace as a ring and its echo; in loud parts all the "
                               "water falls into one great ball, the stairs fold open like a flower or the stone melts"),
               ("magiceye", "the green tuning eye of an old radio shuts on the beat and opens onto strange small worlds, one for each station; in loud parts "
                            "the sky fills with green eyes, the radio swells to a balloon over a night city or all worlds slide into each other"),
               ("wallpaper", "the silk wallpaper of an old bedroom breathes to the kick and lets its printed birds and leaves out into the room; in loud "
                             "parts the whole room breathes in, the paper grows into a jungle or the house folds up like a sheet of paper"),
               ("tops", "spinning tops as large as houses run over seven lands and draw a spiral into each ground; in loud parts one drills through the "
                        "world, their light grows into a galaxy or they climb onto each other to a tower into the clouds"),
               ("mirrormoon", "a night desert full of mirrors that each hold another moon; in loud parts the moon comes down and turns into a ball of "
                              "mirrors, all glass bursts and gathers into a new moon or the flight goes through one mirror after another"),
               ("honey", "a hive as large as a mountain full of honey nearly as dark as night, with bees like jewels; in loud parts the great cell bursts, "
                         "the honey rises as one giant bee or the whole hive melts"),
               ("twoskies", "a herd of horses runs on the ground while a second land with its own herd hangs overhead as the sky; in loud parts both "
                            "lands let go of all they carry, close to a ball the herd runs round inside or come down on each other"),
               ("masks", "a theatre without end full of masks with nobody behind them, turned by a great machine; in loud parts the flight goes through "
                         "eye after eye, ten thousand masks stand in rank and file or the greatest one breaks into gold leaf and paper birds"),
               ("firehare", "a hare of embers runs over one endless bridge that burns away behind it; in loud parts the bridge is gone and sparks become "
                            "a board under each paw, the smoke rises as a hare as large as the sky or the river itself burns"),
               ("sheep", "the sheep people count at night jump one fence after another, a small black one first; in loud parts they climb onto each other "
                         "to a tower of wool, fly up to the moon or charge at a wall of signs that opens before them"),
               ("tornado", "a storm dances over a wide plain and lightning strikes beside her foot; in loud parts twelve storms dance a round, the flight goes "
                           "into her eye and out above the clouds or she draws a whole lake up into a spire of water"),
               ("bell", "a colossal steel bell hangs between two rocks and all that strikes it breaks, from a pebble to the top of a mountain; in loud parts "
                        "it strikes a burning rock into rings of stars, the flight goes inside it or the whole land jumps with each blow"),
               ("houseparty", "a house is so loud that everything in it dances: cups, plants, a dog, the washing machine, the name on the bell; in loud parts "
                              "its rooms form a wheel, a tower and a ship, rings of colour light the town or the whole house jumps"),
               ("streetlamps", "two old street lamps miss the last tram and walk home through the city, dancing; in loud parts the road rises over the roofs "
                               "through rings of green light, a thousand lamps turn as a galaxy or the houses float among the stars"),
               ("oldshoes", "two worn canvas shoes walk round the world in stop motion, over hills of cloth and a sea of foil; in loud parts a fan blows "
                            "a storm, a bridge of laces hangs from cloud to cloud or they run round a patchwork globe"),
               ("ram", "a mountain ram goes with his horns through every wall there is, stone, ice, books, clocks, and behind each lies another land; in "
                       "loud parts he meets a wall as high as the clouds, a hundred walls in a row or runs with his whole herd"),
               ("campervan", "an old camper van full of guitars and amplifiers drives through one long summer, from the desert to the sea; in loud parts it "
                             "plays on a stage far too large for it, the land melts to wet paint or the road leads into the sun"),
               ("graffiti", "a crack runs on the beat through a flawless white palace and all that falls bares walls full of wild paint; in loud parts a ring "
                            "of gold rolls through the hall, the palace is peeled like an orange or a golden cage opens like a flower"),
               ("dawn", "a roof terrace with two cups of tea floats over an old city from the deep of night to the first sun; in loud parts its string "
                        "of lamps pulls the night off the sky, thousands of birds fly past or the sun rises over the roofs"),
               ("sunspheres", "a fall without end through halls of polished stone balls, each hall 1.88 times smaller than the one before, with a sun in it that "
                              "is eaten bite by bite; in loud parts the balls float apart, vanish kind by kind or the fall becomes a plunge"),
               ("kaleidohall", "a fall without end through halls of true mirrors, each with a flower of glass whose jewel holds the next hall, led by a white "
                               "moth; in loud parts the mirrors break, the copies turn against the flower or the walls swing round to a globe"),
               ("boxbeast", "a flight without end through a city that is a body, huge pierced shells of bone, copper and green stone and a spine of ribs that "
                            "play the song; in loud parts the city folds itself anew, a heart of light beats or toothed jaws shut behind the eye"),
               ("icefern", "a flight over a frozen lake through a wood of snow crystals whose branches carry branches, with blue and orange fire that climbs in "
                           "them; in loud parts one crystal grows as wide as the sky, the wood burns or the eye falls into one branch without end"),
               ("velvetrose", "a flight without end into a rose of velvet with another rose in its heart, rings of 64 golden threads that play the song and a "
                              "perfume bottle that blows mist; in loud parts the petals turn to gold, come loose or the rose becomes a mountain"),
               ("juliastar", "a flight past dead stars, each a cut through a fractal of four dimensions that flows through itself, with a brass lens and rings of "
                             "64 rays; in loud parts a star bursts, one runs through all its cuts or a hundred small ones light up in a spiral"),
               ("sevenrope", "a dive without end between seven dark living strands in oil colours, each wound of seven again, through rings of bone whose 64 teeth "
                             "play the song; in loud parts a cold fire runs through them, they writhe or open wide"),
               ("sunkernel", "a dive without end into a hollow sun of dark folded glass with the next smaller sun in its light, rings of 64 rays that play the song; "
                             "in loud parts the sun flares up, the glass melts or all shells grow thin"),
               ("seedfern", "a dive without end into spirals of dark scaled pods, each grown over with smaller pods in the same spirals, that glow from inside with "
                            "64 bands of the song; in loud parts they grow to horns, their rows wind like a spring or light runs along them"),
               ("skyroots", "a dive without end between two forests of glass roots that wind into each other, five new roots at each fork, each with a thread of light "
                            "that plays one band of the song; in loud parts a storm runs through them, the forks swell to lanterns or the forest sways"),
               ("cloudfalls", "a fall without end through floor after floor of folded rock with another sky under each, nine in their own colours, and 64 pipes round "
                              "each hole that play the song; in loud parts lightning runs through the clouds, the holes tear open or the floors grow towers"),
               ("drumrings", "a dive without end through dark metal rings on which smaller rings hang, on each of them smaller ones again, with 24 lamps on each that "
                             "play the song; in loud parts each ring parts into its echoes, all swing like a bell or light storms through them"),
               ("shellsea", "a flight without end down a winding shell whose wall is grown over with ammonites, smaller ones in their chambers, over a river, with 64 "
                            "lamps that play the song; in loud parts the tide stands up, the shells open to the sea or light runs into every spiral"),
               ("dreamlids", "a dive without end into a body of four dimensions of which one sees a cut that turns, so that folds of dark silk open and close like lids, "
                             "with lines that play the song; in loud parts all lids close to one veil, the silk waves or light runs through every line"),
               ("goldcoast", "a flight without end down a channel of black water between coasts whose bays hold smaller bays, under a second map that hangs above, towards "
                             "one red light; in loud parts red rings fill both maps, the water rises or the lands grow until they meet the map above"),
               ("coralwell", "a dive without end through a reef in the deep sea that grows out of itself, tubes in tubes with rows of living light that play the song, five "
                             "reefs that grow into each other; in loud parts all rows light up, the water goes black or all mouths open"),
               ("gearwheel", "a flight without end through turning wheels in a space curved so that behind each wheel lies a room with eleven more, 64 lamps on each "
                             "rim play the song; in loud parts the rims part into echoes, everything waves like water or the wheels race"),
               ("voltvelvet", "a dive without end into dark velvet that folds itself over and over, sparks that crawl over the cloth play the song and lightning reaches "
                              "out of the depth; in loud parts a storm breaks out, only charged edges are left or the velvet stands up in quills"),
               ("twometals", "a dive without end between a warm and a cold liquid metal that mirror each other and nearly touch, two rows of light run over them against each "
                             "other and play the song; in loud parts the metals melt, change places in waves or glow from inside"),
               ("latexfold", "a dive without end through folds of black wet rubber that mirror long lamps, which play the song; in loud parts the rubber is pulled into "
                             "threads, it swells until its folds nearly close or light comes through it"),
               ("glassrings", "a dive without end through rings of thick glass, in each a glowing string of beads that plays the song; in loud parts the glass shivers, "
                              "frost grows over it or all threads burn"),
               ("neoncubes", "a dive without end through black cubes with neon edges, every face an equalizer of small lamps, laser beams turn round the place one falls to; "
                             "in loud parts a fan of lasers opens, the cubes grow teeth or every face lights up"),
               ("dubdiscs", "a dive without end between discs that stand behind discs, each an old screen of small lamps in rings that play the song, with warm static and circles of light "
                            "that run outward like an echo; in loud parts the discs swell, static storms over them or they glow from inside"),
               ("mouthreef", "a dive without end through a reef of strange living balls, their skin full of small ringed mouths that open and close with the song, light deep in each; "
                             "in loud parts all open wide, they close to glowing seams or feelers of light grow out of them"),
               ("moonscales", "a dive without end between scaled bodies that wind round each other, towards a cold moon, light in the seams between the scales plays the song; "
                              "in loud parts the scales rise, the skin turns to gold or the markings open like eyes"),
               ("emberbowls", "a dive without end through burning bowls inside burning bowls, black coal with a net of glowing cracks that plays the song, coloured smoke behind; "
                              "in loud parts the coal bursts open, flames lick over the rims or the fire turns blue"),
               ("ferroskin", "a dive without end through rings of black magnetic liquid that stands up in rows of spikes where the song is loud; "
                             "in loud parts all rings bristle, the liquid turns to copper or lightning crawls from tip to tip"),
               ("ghostshells", "a dive without end through phantoms, thin shells of light one sees through, shell behind shell, with slices of light that play the song; "
                               "in loud parts they grow solid and white, tear into smoke or slices stand in all of them"),
               ("seedspirals", "a dive without end between great seed heads that grow out of seed heads, the seeds in the crossing spirals of a sunflower, light like sap between them plays the song; "
                               "in loud parts the seeds move apart, light shoots along the spirals or all ripens to red and gold"),
               ("fuzzdunes", "a dive without end through rings of velvet powder in layers that slide down each other, the bass lets slopes break loose and run, the guitars stand on them as glowing ridges; "
                             "in loud parts avalanches run over everything, the ridges swing like strings or colour goes through the layers"),
               ("combjelly", "a dive without end between living bodies of clear jelly in black water, rainbows of light beat along rows of small combs that play the song, one sees through each body; "
                             "in loud parts static crackles over all, rings of pressure run through the deep or only the combs burn"),
               ("eyelattice", "a dive without end between balls whose skin is one ornament of eyes, they wake one after another, each opens with its own note and turns to the viewer; "
                              "in loud parts all of them stare, a blink rolls over the whole world or rings run out of the pupils as in a trance"),
               ("handdrums", "a dive without end between great drums whose skins are covered with painted hands, each lights up with its own note, sand on the skins jumps into standing waves; "
                             "in loud parts all hands clap in two crossing rhythms, the sand burns or the skins glow from inside"),
               ("glasshall", "a dive without end through a dark hall of stone arches full of pointed windows of coloured glass, lit from inside, each with its own band of the song; "
                             "in loud parts a held note of light bends through all windows, the stones come apart or all the stone turns to glass"),
               ("steelgills", "a dive without end through a machine that breathes, turbines of dark steel whose fins open and close like gills, heat behind them plays the song; "
                              "in loud parts the fins race round the rings, the steel glows or sparks fly out of every seam"),
               ("foxfire", "a dive without end through a night wood of bent trunks, mushrooms on the bark glow with their own notes, light runs along living threads in the furrows; "
                           "in loud parts the threads grow over all the wood, every cap blooms in rings of colour or embers fill the furrows"),
               ("waxmoons", "a dive without end between moons of dark wax with fire in their cracks, ropes of molten wax creep down them, each glows with its own note; "
                            "in loud parts all the wax runs, bands of colour turn through the moons like marble or the skins grow thin over the fire"),
               ("rubberwaves", "a dive without end through rubber rings painted in bent light and dark stripes that fool the eye, lumps run round them and bounce on the kick; "
                               "in loud parts the lumps jump, the stripes screw round and change places or only their edges burn as neon"),
               ("tiderings", "a dive without end through rings of black water that runs round for ever, swells break to lace foam, grains of living light flash with their notes; "
                             "in loud parts great swells run, all the small life burns or the water turns to still glass full of stars"),
               ("knitrings", "a dive without end through rings of knitted wool, each in a pattern of its own, a warm light inside comes out between the stitches with the song; "
                             "in loud parts the wool loosens and sways, all lights inside come on or the patterns walk round the rings"),
               ("speakerwalls", "a dive without end between balls of loudspeakers in a dark cellar, cones that pump on the kick, rings of lamps that play the song, acid paint that glows; "
                                "in loud parts the cones hit so hard that rings of light run out, fans of laser light turn or all paint burns under black light"),
               ("coppermoons", "a dive without end between moons of dark copper, craters in craters, day and night that walk round every moon, crater floors that glow and play the song; "
                               "in loud parts a shadow with a burning edge runs over all moons, quicksilver rises in the craters or the ground opens in glowing cracks"),
               ("whiteshade", "a dive without end through a pale world of cracked plaster on which living shadows crawl on the beat, cracks that glow with the song; "
                              "in loud parts the shadows flood the white, black and white change places or the shadows tear off the walls as smoke"),
               ("nightplumes", "a dive without end between bodies grown over with black feathers that burn in colour where light slides over them, each with an eye that opens with its note; "
                               "in loud parts all feathers rise, the eyes burn or a wave of colour runs from feather to feather"),
               ("goldcracks", "a dive without end down a spiral of black and ivory porcelain that was broken and mended with gold, shards that glow with their notes; "
                              "in loud parts the shards come apart, the gold runs hot or a second painting burns below the glaze"),
               ("coronarings", "a dive without end between bodies as black as ink with a crown of light at every edge, threads and fire that rise with their notes; "
                               "in loud parts rings of fire burn round all bodies, the threads lash out or the first point of sun breaks over the ground"),
               ("lanternhunt", "a dive without end between spotted, furry bodies in deep night, lit by one living light that flies ahead, pairs of eyes that open with their notes; "
                               "in loud parts the light splits into many, it goes out and only eyes and spots glow or it races round everything with a tail of fire"),
               ("honeybone", "a dive without end between shells of smoked bone full of cells, smaller cells in each, light deep inside that plays the song; "
                             "in loud parts light runs through the cells in waves, crowns of points stand up or the bone turns to opal"),
               ("geodes", "a dive without end between rings of black rock split open over bands of agate and crystals whose light plays the song; "
                          "in loud parts the rock bursts wider, the crystals grow and burn or the bands of agate run"),
               ("frostfangs", "a dive without end between hewn bodies of old ice, embers that breathe deep inside and play the song, crooked frost that grows like writing; "
                              "in loud parts all embers wake, frost shoots over everything or the ice breaks into plates over the fire"),
               ("ropelava", "a dive without end through rings of black glass lava that creeps in ropes with a sheen of oil, the melt between them plays the song; "
                            "in loud parts the skin tears open, feathers of glass stand up or blue flames run over everything"),
               ("shieldplates", "a dive without end through rings in hammered armour, plate over plate, each kick strikes some of them and the struck places glow; "
                                "in loud parts blows run from plate to plate, the plates lift off the light below or a surf of light breaks over the iron"),
               ("foldedsteel", "a dive without end between bodies of steel folded a thousand times, waves of fine lines that play the song, one red ribbon of light that flies ahead; "
                               "in loud parts the lines flow like water, the steel glows as from the fire or the ribbon becomes many"),
               ("emberpaper", "a dive without end through burnt paper in thin layers, embers that crawl along the edges and play the song, writing nobody can read; "
                              "in loud parts the leaves curl over the glow, a front of fire eats new holes or the ash rises"),
               ("chainmail", "a dive without end through nets of forged iron rings that run through each other, each ring glows with its note, threads of light behind the net; "
                             "in loud parts the net swings, fire runs from link to link or all of it freezes white"),
               ("stonelayers", "a dive without end between worlds cut into slabs of basalt, marble and glass that jerk aside at each kick, ore in them plays the song; "
                               "in loud parts the slabs slide like cards, the ore melts and runs or a strike goes through the stone as a ring"),
               ("turncoat", "a dive without end over a skin of diamonds that turn over, bright enamel on one side, black thorns with glowing claw marks that play the song on the other; "
                            "in loud parts all turn over in a wave, slats show both sides at once or the enamel melts"),
               ("signalmaze", "a dive without end into a dark shell that holds the same shell again, its skin a living labyrinth, beads of light in its channels play the song; "
                              "in loud parts the walls bend into rings and eyes open, the skin turns to dark glass or light floods the channels"),
               ("hollowgaze", "a dive without end over bodies of black soot set with pale lenses, a ring of light in each turns after the viewer and plays the song, and behind the lens is a "
                              "small lit room with nobody in it; in loud parts all of them stare at once, the soot turns to smoke or a storm of bars runs over them"),
               ("quiltcell", "a dive without end through padded cells of black quilted leather, each cushion swells to its own sound over cold light in the seams, round air vents lead from cell to cell; "
                             "in loud parts all cushions swell until the seams close, the leather turns thin with something walking behind it or the seams tear open"),
               ("screwsteel", "a dive without end through a machine of turned steel screws in a rifled barrel, pieces of light run along each thread and play the song, coils of wire lead from part to part; "
                              "in loud parts the threads open wide, the steel glows red hot or turns to chrome with rings of light racing over it"),
               ("darkamber", "a dive without end through a cave of amber and slowly running black honey, loud sounds drive the honey back and the amber burns through, great drops lead from part to part; "
                             "in loud parts the honey floods all, melts away from the bare amber or is pulled into threads"),
               ("wellstairs", "a dive without end down a well of winding stairs, stairs wind round every body of black wet stone, water falls from step to step and the lip of each step plays the song, whirls "
                              "of water lead from well to well; in loud parts the water pours over all, it freezes to ice or light runs down the steps"),
               ("moonglass", "a dive without end through a night of round old mirrors in silver frames, each holds a moon of its own that plays the song, a great mirror with beads leads from night to night, "
                             "one more moon ahead comes nearer; in loud parts a shadow crosses all moons, they come so near that they fill their glass or the glass turns to water"),
               ("townfall", "a dive without end between floating towns at night, houses with slate roofs stand on every side of every body and nowhere is up or down, each house burns its light to its own "
                            "sound, a round tower with 64 windows leads from night to night; in loud parts light runs from street to street, all lamps go out or the houses grow into towers"),
               ("venomglass", "a dive without end along wings of wet glass with the wandering patterns of a poison frog, venom in their lines plays the song; "
                              "in loud parts the patterns run into each other, ink bursts in the glass or the colour drips"),
               ("fireseams", "a dive without end between rings sewn from dark silk and canvas, a storm of fire behind them shines through threads and stitches; "
                             "in loud parts patches burn through, the seams open or the cloth goes thin as light"),
               ("moonwalk", "bare footprints that walk, hop and dance over the moon by themselves, a light, a spring or a glass flower in each; "
                            "in loud parts a field of glass flowers opens, a silver sea rises with whales or the earth bounces by as a marble"),
               ("bridgebuild", "giant hammers that build an iron bridge over a deep gorge, one glowing piece a blow, its hangers play the song; "
                               "in loud parts the arch closes, a cathedral of iron leaves grows from the mist or the bridges of the whole gorge rise with lanterns"),
               ("sandcastle", "a castle of sand that grows tower by tower on a wide beach, its lit windows play the song, and the sea takes it and gives it back; "
                              "in the loud parts the sea goes out and comes home as one wave, a castle of water rises or all sand winds into a shell"),
               ("woodriver", "a river through a valley cut from one plank of wood, small boats with lights on it, 64 strings over it play the song; "
                             "in the loud parts the eye falls through the rings of a tree, a guitar rises like a hill or the plank splits over a sea of lights"),
               ("clocktown", "an old town of crooked gables at three at night, a pack of shadows thrown by nothing runs over its moonlit walls; "
                             "in the loud parts the moon comes down with the pack on it, the eye runs along or one shadow howls over the square"),
               ("candy", "a flight along a caramel street through a town of cake and lollipop trees that bounces like jelly, sprinkles at the kerb play the song; "
                         "in the loud parts the street melts to chocolate, sweets rain down or the sky winds into a ball of candy floss"),
               ("sportgiant", "a giant hooded athlete who breathes before a wall of fire whose 28 flames play the song; in the loud parts his eyes turn red, "
                             "the fire beats like a heart, burns white or lifts all iron off the floor"),
               ("heavybag", "a brick cellar with one bulb and one leather bag, on whose wall a shadow with nobody before it boxes on the beat, the bricks play the song; "
                            "in the loud parts the shadow grows over wall and roof, steps off the wall as smoke or the bag bursts and its sand stands still"),
               ("deadroad", "a dead straight desert road at night whose white line is the only lamp, the glow of the horizon plays the song, trucks go by as walls of loudspeakers; "
                            "in the loud parts the road closes to a wheel overhead, a giant truck rolls over the eye or the desert falls away from the road"),
               ("emptyarena", "an arena of thirty thousand folding seats with nobody in them, which fold down and light up to play the song, round a bar that lifts itself and falls on the beat; "
                              "in the loud parts a wave runs round, the rows come apart to turning rings or the stands close to a sphere"),
               ("chalkstorm", "a white desert of chalk under a thunder sky, two hands of chalk as large as hills lift a bar on the drop, the ribs of its plates and the lights in the clouds play the song; "
                              "in the loud parts the hands clap, the plates roll alone through the storm or the sky falls as white powder"),
               ("nightsprint", "a sport film of real looking photos, one man runs a dead straight desert road through the night, cut on the beat, beams of light on the horizon play the song; "
                               "in the loud parts a truck roars past him or a storm of glowing sand breaks loose, and at the end he stands before the first sun"),
               ("nightcourt", "a sport film of real looking photos and short moving scenes, one basketball player trains alone in an empty arena at night, the ball hits the floor on the beat and "
                              "a lamp on every seat plays the song; in the loud parts he hurls the ball into the lens, and at the end every seat burns for him"),
               ("chalkhall", "a sport film of real looking photos and short moving scenes, an old weightlifter trains alone in a brick factory hall, the bar crashes on the beat and the storm "
                             "behind the windows plays the song; in the loud parts lightning stands over him, and at the end every window burns"),
               ("redtrack", "a sport film of real looking photos and short moving scenes, a sprinter runs the last lap on a red track at dusk, her steps land on the beat and the lines of the "
                            "lanes play the song as light; on the last drop she tears the ribbon"),
               ("moonstairs", "a sport film of real looking photos and short moving scenes, a hooded woman runs up an endless stone stairway towards a full moon, her feet land on the beat and "
                              "the edges of the steps play the song as amber light; on the last drop every step burns"),
               ("dawnroof", "a sport film of real looking photos and short moving scenes, a strong woman does pull-ups on the roof of a tower at dawn, she rises to the bar on the beat and the "
                            "windows of the city play the song; at the end she stands before the sun with her fist raised"),
               ("greenwave", "a sport film of real looking photos and short moving scenes, a man runs alone through a sleeping city at four in the morning, the traffic lights of the avenue "
                             "are red and each row turns green while its sound is loud; on every drop the whole street jumps to green"),
               ("lastbell", "a sport film of real looking photos and short moving scenes, a boxer fights the twelfth round in an old dark hall, her blows land on the beat and the ropes of the "
                            "ring play the song as red light; she falls, gets up at the bell, and in the last chorus every rope burns"),
               ("heartropes", "a sport film of real looking photos and short moving scenes, a woman with red hair fights two heavy ropes in a dark concrete hall, her pulls land on the beat and "
                              "the frames of light in a tunnel play the song from white to red; in the quiet part she sits on the floor and breathes, then she runs"),
               ("railnight", "a sport film of real looking photos and short moving scenes, an old man has let the last train go and runs home beside the railway at night, his feet land on the "
                             "beat and the lamps along the track play the song; in the loud parts he races a train whose windows burn"),
               ("anvilhall", "a sport film of real looking photos and short moving scenes, an enormous strongman trains at night in an old foundry, he lifts a bar with iron wheels and swings a "
                             "sledgehammer onto a tire on the beat, and the furnaces of the hall play the song as fire; in the quiet part he kneels and raises his head"),
               ("raintunnel", "a sport film of real looking photos and short moving scenes, a woman of fifty-five runs on along a coast road in the rain and through a long tunnel, her steps land on "
                              "the beat and the rings of lamps in the tunnel play the song; in the quiet part she nearly stops, then she runs out into the first sun"),
               ("northlake", "a sport film of real looking photos and short moving scenes, a man runs alone at night over a frozen lake as black as glass, his steps land on the beat and the "
                             "northern lights play the song; on the loud parts the whole sky burns and his fist splits the ice"),
               ("shadowbridge", "a sport film of real looking photos and short moving scenes, a big heavy man gets up at night, ties his shoes and runs from his own giant black shadow under a "
                                "long bridge, his steps land on the beat and the lamps on the pillars play the song; in the quiet part he walks through the first light, and the shadow is small"),
               ("passlamps", "a sport film of real looking photos and short moving scenes, a woman climbs a mountain pass on her bicycle at night, her pedal strokes land on the beat and the "
                             "lamps along the road and on the mountain play the song; in the quiet part every lamp is dark and she stands under the stars"),
               ("skatebowl", "a sport film of real looking photos and short moving scenes, a broad woman learns to ride a skateboard in a concrete bowl at night, her rides land on the beat and "
                             "the rows of lamps in its floor play the song; in the quiet part she kneels beside her board and gets up again"),
               ("firehill", "a sport film of real looking photos and short moving scenes, a round strong woman rides a heavy bicycle up a vineyard hill before sunrise, her pedal strokes land "
                            "on the beat and the small fires between the vines play the song; where the road is too steep she pushes, and at the end she stands on top"),
               ("parkdecks", "a sport film of real looking photos and short moving scenes, a woman of about fifty runs a bad day away up through an empty car park on a rainy evening, her steps "
                             "land on the beat and the light tubes play the song; at the end she stands on the roof with both arms up, when the sun comes out"),
               ("nightlanes", "a sport film of real looking photos and short moving scenes, a big strong swimmer is alone in an old swimming hall at night, her strokes land on the beat and "
                              "the lamps on the floor of the pool play the song; she hangs at the edge and goes on, and at the end she stands in the first morning light"),
               ("seasteps", "a sport film of real looking photos and short moving scenes, a big heavy woman marches in loud red boots down the street of a fishing village, a boot lands on every "
                            "beat and the lamps over the doors play the song; she stops to breathe once, and at the end she stands at the sea at sunrise"),
               ("tentower", "a sport film of real looking photos and short moving scenes, a man of about fifty climbs a ten metre diving tower in the evening, is afraid and jumps all the same, "
                            "on the beat; the lamps in the pool and on the grandstand play the song, and at the end he stands in the water with both arms up"),
               ("lastlamps", "a sport film of real looking photos and short moving scenes, a very tall woman full of mud comes in last at night, long after everybody has gone home, and has "
                             "a party of her own under strings of coloured lamps that play the song; at the end she stands on the market square with a paper crown and both arms up"),
               ("clapcrowd", "a dancing video, a woman in black dances on the beat in a dark hall of light tubes that play the song, her moves are looped, multiplied and drawn in light; in "
                             "the breakdown she is made of sparks, and at the end a whole crowd of her dances as one"),
               ("laserflood", "a dancing video, a woman in orange, silver and acid green clothes dances on the beat in a flooded concrete basement; two banks of laser beams play the song, on a drop "
                              "a flat sheet of laser light spreads over her like liquid, and in the breakdown she is made of level lines of light"),
               ("firering", "a dancing video, a woman in red, black and gold, and ash white clothes dances on the beat in a ring of fire between standing stones at night; the flames play the song, "
                            "metal salts colour them, a ribbon of perfumed smoke winds round her, and in the breakdown she is made of embers"),
               ("echocanyon", "a dancing video, a woman in cobalt blue, rust red and chalk white clothes dances on the beat in a deep sandstone canyon at night; the grooves of the rock glow and play "
                              "the song, larger echoes of her swallow the smaller ones, and in the breakdown she is made of falling sand"),
               ("giantrecord", "a dancing video, a woman in emerald, raspberry and saffron disco clothes dances as small as a finger on a giant turning record in a seventies living room; the grooves stand "
                               "up as rings that play the song, in the quiet part she is made of small mirrors, and the camera flies through the mirror ball over her and the mirror balls without end in it"),
               ("silkhall", "a dancing video, a woman in midnight blue, plum and sea green silk dances on the beat in a high hall full of low sun; long hanging lengths of silk billow as loud as the "
                            "song sings, in the breakdown she is made of silk threads and breathes out a bubble with a world inside, and at the end the silk flies in a ring round a crowd of her"))
# wide, and tall for a short video, then each at half its width and height for a quick look; the first is the default
SIZE_LIST = ("1920x1080", "1080x1920", "960x540", "540x960")
SHORT_MOST_S = 179.5                                          # where `render_visualizer.mjs` ends a tall video
LEAST_PART_S = 1                                              # shorter than its own fade at the end, a part would show nothing
TEMPO_RANGE = (40, 300)                                       # beats a minute a score can name
LOOK_RANGE_DICT = {"hue": (-180, 180), "saturation": (0, 3), "contrast": (0.5, 2), "brightness": (-0.5, 0.5), "grain": (0, 40)}
DEFAULT_SEED = 1
DEFAULT_SMEAR = 1                                             # each step more takes that many times as long
MAX_SMEAR = 8
VISUALIZER_DIR = config.PLAYBOOK_ROOT / "song_visualizer"
NODE_MODULES_DIR = config.PLAYBOOK_ROOT / "node_modules"
DRAW_TIMEOUT_S = 7200                                         # a song of 3 minutes with a smear of 4 takes under an hour


def _read_number(field_dict: dict[str, str],
                 name: str,
                 lowest: float,
                 highest: float) -> float | None:
    """Give me the number the form's field `name` holds, or None when the form has no such field; ValueError for any other text."""

    text = field_dict.get(name, "").strip()
    if not text:
        return None
    try:
        number = float(text)
    except ValueError:
        number = math.nan
    if not lowest <= number <= highest:                       # false for `nan` too
        raise ValueError(f"`{name}` must be a number from {lowest:g} to {highest:g}, not {text!r}")

    return number


def _parse_look(field_dict: dict[str, str]) -> SongVideoLook:
    given_dict = {name: _read_number(field_dict=field_dict, name=name, lowest=lowest, highest=highest)
                  for name, (lowest, highest) in LOOK_RANGE_DICT.items()}
    changed_dict = {name: number for name, number in given_dict.items() if number is not None}
    if "grain" in changed_dict:
        changed_dict["grain"] = round(changed_dict["grain"])  # FFmpeg takes a whole number here

    return SongVideoLook(**changed_dict)


def parse_song_video_request(field_dict: dict[str, str]) -> SongVideoRequest:
    """Give me the video a form asks for: its `effect` (several with commas between them), `size`, `seed`, `smear`, the part of the song (`seconds`,
    `start`), the `tempo` and the look (`hue`, `saturation`, `contrast`, `brightness`, `grain`); ValueError saying what is wrong."""

    effect_list = tuple(name.strip() for name in field_dict.get("effect", "").split(","))
    effect_name_list = [name for name, _ in EFFECT_LIST]
    for effect in effect_list:
        if effect not in effect_name_list:
            raise ValueError(f"there is no effect {effect!r}: `effect` is one of {', '.join(effect_name_list)}")
    size = field_dict.get("size", SIZE_LIST[0])
    if size not in SIZE_LIST:
        raise ValueError(f"`size` must be {' or '.join(SIZE_LIST)}, not {size!r}")
    seed_text = field_dict.get("seed", str(DEFAULT_SEED))
    if not seed_text.isdecimal():
        raise ValueError(f"`seed` must be a whole number, 0 or more, not {seed_text!r}")
    smear_text = field_dict.get("smear", str(DEFAULT_SMEAR))
    if not smear_text.isdecimal() or not 1 <= int(smear_text) <= MAX_SMEAR:
        raise ValueError(f"`smear` must be a whole number from 1 to {MAX_SMEAR}, not {smear_text!r}")
    part_seconds = _read_number(field_dict=field_dict, name="seconds", lowest=LEAST_PART_S, highest=DRAW_TIMEOUT_S)
    part_start = _read_number(field_dict=field_dict, name="start", lowest=0, highest=DRAW_TIMEOUT_S)
    if part_start is not None and part_seconds is None:
        raise ValueError("`start` needs `seconds`, the length of the part that begins there")
    width_text, height_text = size.split("x")

    return SongVideoRequest(effect_list=effect_list,
                            width=int(width_text),
                            height=int(height_text),
                            seed=int(seed_text),
                            smear=int(smear_text),
                            part_seconds=part_seconds,
                            part_start=part_start,
                            tempo=_read_number(field_dict=field_dict, name="tempo", lowest=TEMPO_RANGE[0], highest=TEMPO_RANGE[1]),
                            look=_parse_look(field_dict=field_dict))


def find_unavailable_reason() -> str | None:
    """Give me, in plain words, why this computer cannot draw a song's video, or None when it can."""

    for program, name in (("node", "Node.js"), ("ffmpeg", "FFmpeg")):
        if shutil.which(program) is None:
            return f"{name} is not installed, or not on the PATH of the server"
    for package in ("three", "playwright"):
        if not (NODE_MODULES_DIR / package).is_dir():
            return f"the package {package} is not installed: run `npm ci` and `npx playwright install chromium` in {config.PLAYBOOK_ROOT}"

    return None


def describe_song_visualizer() -> dict:
    """Give me what `GET /v1/models/song-visualizer` says of it, in the shape every model's record has."""

    fact_dict = {name: dataclasses.asdict(facts) for name, facts in song_effect_facts.EFFECT_FACTS_DICT.items()}
    look_dict = {name: list(number_range) for name, number_range in LOOK_RANGE_DICT.items()}

    return {"kind": SONG_VIDEO_KIND, "install_name": SONG_VISUALIZER_NAME, "name": "Song Visualizer", "maker": "this program",
            "repository": "https://github.com/khaled-alabsi/mvs-sp", "huggingface_url": None, "licence": "AGPL-3.0",
            "does": "Draws a video that moves with a song: send the song as `audio` and an `effect`; no AI model",
            "is_gated": False, "size_on_disk_bytes": None, "memory_gb": 1.0, "seconds_per_item": 200,
            "details": {"effects": dict(EFFECT_LIST), "effect_facts": fact_dict, "sizes": list(SIZE_LIST), "max_smear": MAX_SMEAR,
                        "look": look_dict}}


def _find_loudest_start(feature_dict: dict,
                        seconds: float,
                        limit: float) -> float:
    """Give me the second where the loudest part of this length begins, which ends before the second `limit`."""

    fps = feature_dict["fps"]
    sum_list = [0.0, *itertools.accumulate(feature_dict["loudness"])]
    window = round(seconds * fps)
    last_start = max(0, min(int(limit * fps), len(sum_list) - 1) - window)
    loudest_frame = max(range(last_start + 1), key=lambda frame: sum_list[frame + window] - sum_list[frame])

    return math.floor(10 * loudest_frame / fps) / 10          # rounded down, so the part never ends behind the limit


def _find_part(request: SongVideoRequest,
               feature_dict: dict) -> str | None:
    """Give me the part to draw as `render_visualizer.mjs` takes it (`20.0-30.0`), or None for the whole song."""

    limit = min(feature_dict["seconds"], SHORT_MOST_S) if request.height > request.width else feature_dict["seconds"]
    if request.part_seconds is None or request.part_seconds >= limit:
        return None
    start = request.part_start
    if start is None:
        start = _find_loudest_start(feature_dict=feature_dict, seconds=request.part_seconds, limit=limit)
    if start + request.part_seconds > limit:
        raise VideoNotMadeError(f"the song is {limit:g} s long in this video: a part of {request.part_seconds:g} s cannot begin at {start:g} s")

    return f"{round(float(start), 3)}-{round(float(start + request.part_seconds), 3)}"


def _build_look_filter(look: SongVideoLook) -> str:
    """Give me FFmpeg's filter for the look, empty when it changes nothing."""

    filter_list = []
    if (look.hue, look.saturation) != (0, 1):
        filter_list.append(f"hue=h={look.hue:g}:s={look.saturation:g}")
    if (look.contrast, look.brightness) != (1, 0):
        filter_list.append(f"eq=contrast={look.contrast:g}:brightness={look.brightness:g}")
    if look.grain:
        filter_list.append(f"noise=alls={look.grain}:allf=t")

    return ",".join(filter_list)


def _run_program(command: list[str],
                 step: str) -> None:
    """Run one of the two programs; VideoNotMadeError with its last words when it fails."""

    try:
        finished = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", errors="replace",
                                  timeout=DRAW_TIMEOUT_S, check=False)
    except subprocess.TimeoutExpired as late:
        raise VideoNotMadeError(f"{step} ran for more than {DRAW_TIMEOUT_S} s and was stopped") from late
    if finished.returncode != 0:
        raise VideoNotMadeError(f"{step} failed: {(finished.stderr or finished.stdout).strip()[-600:]}")


def make_song_video(request: SongVideoRequest,
                    clip_path: Path) -> None:
    """Draw the video of `request` into `clip_path`; VideoNotMadeError saying what is missing or what went wrong."""

    unavailable_reason = find_unavailable_reason()
    if unavailable_reason is not None:
        raise VideoNotMadeError(unavailable_reason)
    with tempfile.TemporaryDirectory(prefix="song-video-") as work_name:
        features_path = Path(work_name) / "features.json"
        tempo_option = ["--tempo", f"{request.tempo:g}"] if request.tempo is not None else []
        _run_program(command=[sys.executable, str(VISUALIZER_DIR / "analyze_song.py"), str(request.song_path), str(features_path), *tempo_option],
                     step="reading the song")
        part = _find_part(request=request, feature_dict=json.loads(features_path.read_text(encoding="utf-8")))
        wish_dict = {"--part": part, "--look": _build_look_filter(look=request.look), "--card": config.settings.song_video.card}
        wish_list = [word for name, value in wish_dict.items() if value for word in (name, value)]
        _run_program(command=["node", str(VISUALIZER_DIR / "render_visualizer.mjs"), "--song", str(request.song_path),
                              "--features", str(features_path), "--scenes", ",".join(request.effect_list), "--seed", str(request.seed),
                              "--size", f"{request.width}x{request.height}", "--smear", str(request.smear), *wish_list,
                              "--output", str(clip_path)],
                     step="drawing the video")
