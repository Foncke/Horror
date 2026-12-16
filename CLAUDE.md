# Notes for Claude

## Owner's preferences (always follow)
- Videos are vertical **1080×1920 at 60 fps**, video bitrate **22–25 Mbps** (set in `remotion.config.ts`:
  24 Mbps target, 25 Mbps max). Check it after every render with
  `ffprobe -v error -select_streams v:0 -show_entries stream=bit_rate -of csv=p=0 out/<file>.mp4`.
- **Never lose quality**: keep the full-quality render; don't compress the deliverable to save size.
- **No film grain** (the `grain` setting in `src/three/Post.tsx` stays 0).
- Don't start building or rendering a *new* video until the owner says so.
- Keep the voiceover exactly as delivered (no trimming or speeding up) unless asked.

## "Room 414" (first video) -- remade 2026-12-15 with everything learned since
The owner asked to redo it "with all the infos I gave you": the first render was only 3 Mbps with faceless pill figures.
`projects/room414/` (script, the original voice.mp3 untouched, timings.json, mix.py; `mix_v1.py` = the first mix),
`src/videos/room414/` (cues.ts, Scene.tsx, Room414.tsx), composition `Room414`. `npm run room414:render` →
`out/Room414.mp4` (90.8 s, 5,448 frames, 24.0 Mbps, 275 MB); uploaded as `renders/Room414.mp4` (replacing the old one).
Toy look, detailed: new outfits (additions only) `traveler` (you: hair, navy jacket), `nightclerk` (grey hair, glasses,
waistcoat, bow tie), `bellboy` (red jacket with two rows of buttons, pillbox hat with chin strap, white gloves, matte
pale skin) and `robe`/`robe2` (hotel bathrobes); faces `bellhopGrin` (unblinking eyes, a smile nearly ear to ear with two
rows of teeth -- kept high on the face, lower parts fall off the face patch) and `sleepwalker`. Under the door (owner asked for it): `stripTex` is mapped with canvas x across the doorway and canvas y into the room; a fan of light, a bright gap line, and his two feet breaking the gap with two long shadows. Use `faceHi` for every
face in NEW_FACES (the low-res path doesn't draw them). Sets: the street (rain, the HOTEL sign whose T dies), the lobby
(clock at 3:00, key board with 414's hook empty, the clerk never looking up, the key sliding over), the fourth-floor
corridor (doors 411-437, sconces to the far end "like stars"), room 414 (entry passage with the bathroom door ajar and
the wardrobe, bed with the rule card, the door's fire plan, chain and deadbolt). Peephole shots use `Post` peephole.
Only doors he has already passed open, so the guests fall in behind him. Pale fingers curl round the bathroom door on
the whisper. Under the door: a strip of light, dimmed on "dark", two foot shadows on "two". "He's back": his smile
fills the peephole. A/B callouts on the door and the bathroom, then "A or B?" on black with one quiet knock.
Mix: only "Room service." (through the door) and the whisper (random-phase) are processed; the drone cuts dead on
"empty". The recogniser hears "he laugh"/"he looked" on the raw voice too (not a mix fault).

**On a new PC**: identify the GPU and time a short test render before any long render, then wait for "render".

## "3 A.M." (second video) is finished and rendered
`projects/3am/` (script, ElevenLabs voice "Jessica", timings, mix.py), `src/videos/3am/`, composition `ThreeAM`.
`npm run 3am:render` → `out/3AM.mp4` (85.3 s, 5,118 frames, 24.0 Mbps, 258 MB); uploaded as `renders/3AM.mp4` via LFS.
Encoding is constant 24 Mbps (x264 `nal-hrd=cbr` in `remotion.config.ts`): with only a target, dark scenes came out at ~21.9 Mbps.
Voiceover take 2 (79.5 s) ends with "Where will you go? To the bed or in the closet?"; "A: THE BED" / "B: THE CLOSET"
pop up on those words, then the "A or B?" card. The girl (and her double) has long hair, a bow, lashes, blush, pink pajamas.
On this Windows PC: Python 3.12 is at `%LOCALAPPDATA%\Programs\Python\Python312\python.exe` (`python3` is the Store
alias, so run scripts with that path); FFmpeg isn't on PATH, `tools/ffmpeg_path.py` uses the copy Remotion ships.

## "Found You" (third video) is finished and rendered
`projects/foundyou/` (script, ElevenLabs voice "Sia", timings, mix.py), `src/videos/foundyou/`, composition `FoundYou`.
`npm run foundyou:render` → `out/FoundYou.mp4` (112.5 s, 6,749 frames, 24.0 Mbps, 341 MB); uploaded as `renders/FoundYou.mp4`.
Hard cut to black right after "Found you." (picture and sound stop; one hit rings out). The two mimic lines are
treated in mix.py per the owner's note ("Are you lost?" lower + distant echo, "Found you." close whisper); the rest
of the voice is untouched. The hiker is a girl (matches Sia). The mimic is a skinwalker (`Skinwalker.tsx`): tall,
gaunt and grey, ribs and claws, an animal pelt with ears and muzzle, pitch-black eyes with black streaks, head
twitches, grin once its neck has bent. The flashlight flickers in 5-frame steps (never single-frame blips).
Check new renders for stray dark frames: an earlier beam-shader NaN made single frames go black.

## "Phi Pop" (fourth video) is finished and rendered
`projects/phipop/` (script, ElevenLabs voice "Declan Sage", timings, mix.py), `src/videos/phipop/`, composition `PhiPop`.
`npm run phipop:render` → `out/PhiPop.mp4` (105.5 s, 6,331 frames, 24.0 Mbps, 320 MB); uploaded as `renders/PhiPop.mp4`.
**Only this video** uses the "3D painted look" from the owner's reference clip: realistic-proportioned villagers
(`Human.tsx`, not the toy `Character`), a Kuwahara brush filter + ink edges + teal/orange grade (`Post` props
`paint`/`grade`, off by default so the other videos are unchanged), slow push-ins and hard cuts every 2–6 s.
Three sets: village of stilt houses (`Village.tsx`), house + kitchen (`House.tsx`), black void (`Void.tsx`).
Villagers dress Thai (Isan): women in a woven pha sin + blouse (no sari, no bindi), men in an indigo mor hom shirt
with a checked pha khao ma, the elder with cropped grey hair and a white sabai. The possessed host: grey-green skin,
dark veins, solid black eyes with small glowing pupils (meshes), a dark stain from the mouth, head twitches
(`twitch()` in Human.tsx), and her head turning right round to look back (lane, fridge, kitchen).
She walks with a real stalking gait (`walk`/`stride` props), and long hair is a strand-textured curtain with a few
sparse loose locks (not capsules). The neighbour stands on the house's porch, clear of the door frame.
Hair: Phi Pop keeps its original hair (scalp sphere, `hairMatV1`/`lockMatV1`, elder '#cfcac2'), unchanged pixel for pixel.
The rebuilt hair is **Krasue only** (the owner's choice), switched on by `<NewHair.Provider value={true}>` inside
Krasue's canvas: `hairCap()` builds a cap that hugs the skull and thins to nothing at a ragged,
parted hairline (never a helmet); one cap shape per style (long/bun/short/crop). Strand textures are light grey and
tinted per hair colour (`strandMat`), cut out with alphaTest (not blended), matte (`specularIntensity` 0.25). The scalp
material has a stronger polygonOffset than the painted face so the face never draws over the hairline. Long hair
tucks under the cap; loose locks are rooted under the hairline and tilt forward to clear the face.
Music: a synthesised Thai-style score (`projects/phipop/thaimusic.py`): khaen drone, ranat and khim, ching and klong,
in Thai 7-tone tuning; dark and sparse at night, lighter by day, only the drone under the chewing, dead stop at the cut.
Thai title ผีปอบ uses Noto Sans Thai (`public/fonts/NotoSansThai-ExtraBold.woff2`). Captions show "Phi Pop"/"Isan"
though the voice says the phonetic "Pee Pop"/"Ee-sahn". Gore is only implied. Hard cut to black after "light."
Camera depth range is per-shot optional (`Cam.near/far`, default 0.02/80); Phi Pop uses 0.05/200 for its sky.

## "Krasue" (fifth video) is finished and rendered
`projects/krasue/` (script, voice "Declan Sage", timings, mix.py), `src/videos/krasue/`, composition `Krasue`.
`npm run krasue:render` → `out/Krasue.mp4` (95.6 s, 5,738 frames, 24.0 Mbps, 290 MB); uploaded as `renders/Krasue.mp4`.
Same 3D painted look and Thai villagers as Phi Pop (reuses `src/videos/phipop/Human.tsx`, `Village.tsx`), but a
different village: forest, bamboo, thorny branches on shuttered windows, red lanterns, a temple in the mist.
The Krasue (`Krasue.tsx`): floating head, red-glowing eyes, jaw hanging too low, long wet hair, organs as a pulsing
red glow beneath (never detailed, no babies shown), a lantern-like halo from afar. Ending: red glow through the
curtains, her shadow behind them, dead silence from "don't open the curtains", a soft tap on the glass, cut to black.
Mist sprites stay >6 m off the lane: a camera passing through a puff makes the haze pop. Music reuses
`projects/phipop/thaimusic.py`.

Only if the soundtrack or timings must be rebuilt (Python + FFmpeg needed):
`npm run room414:align` then `npm run room414:mix`.

## "17 Seconds" (sixth video) is finished and rendered
`projects/seventeen/` (script, ElevenLabs voice "Valko - Slow & Dark", timings, mix.py, the owner's scene guide),
`src/videos/seventeen/`, composition `Seventeen`. `npm run seventeen:render` → `out/Seventeen.mp4` (69.9 s, 4,193 frames,
24.0 Mbps, 212 MB); uploaded as `renders/Seventeen.mp4`. Toy look of 3 A.M. (the owner's choice): the narrator is
`Character` outfit `sleeper` (a man, short hair) with the new hi-res faces `stare`/`tired`/`smirk`/`fear` (`faceHi`).
The mirror is a real `Reflector` whose camera also sees **layer 1**: the thing (`Leaner.tsx`: black hooded body, long dark
neck, pale face, slanted black eyes, a slit of teeth that stretches into a huge grin) and the black doorway exist only on
layer 1, so they show in the mirror but not in the room; the phone feed and the last shot enable layer 1 (`Cam17.real`).
Present-day shots (lamp on, door shut) bracket the story; big 00:07 / 00:12 / red 00:17 stamps; title "17 SECONDS".
No fade in, hard cut after "Don't look behind you" so it loops into the first shot; dead silence there plus one tap.

## "Under My Bed" (seventh video) is finished and rendered
`projects/sister/` (script, two ElevenLabs takes, mix.py), `src/videos/sister/`, composition `UnderMyBed`.
`npm run sister:render` → `out/UnderMyBed.mp4` (114.75 s, 6,884 frames, 24.0 Mbps, 348 MB); uploaded as `renders/UnderMyBed.mp4`.
Two voices, both of which read the whole script: Declan Sage (`voice_brother.mp3`) is the narrator, and Lola - Soft,
Innocent (`voice_sister.mp3`) speaks only the sister's six lines (2, 5, 15, 24, 31, 35). `join_voices.py` cuts each take
at the quietest spot between lines (never inside a line), raises Lola by +2.2 dB, and writes `voice.wav`. It also writes
`timings.json` from each take's own alignment (re-aligning the joined file is less accurate). Toy look of 3 A.M.:
`Character` outfits `brother` (blue hoodie) and `sis` (yellow pajamas, scale 0.72), with hi-res faces `sisScared`,
`sisWhisper`, `sisCry`, `sisScream` and `sisSmile`. The double is `brother` with `doubleWide`. Four sets are placed apart
in one scene and only the active one is drawn (`House.tsx`): his room, the upstairs hall, her room and the living room
with the stairs. The owner's brief: dark ambient music with a heartbeat, a new image every 3–5 s, white captions with
the important words in red, and a completely black screen after "WHO WAS IN MY ROOM?" (held 2.2 s while one hit rings out).
Captions are hidden while Mom's messages are on the phone screen.

## "Still Upstairs" (eighth video) is finished and rendered
`projects/grandma/` (script tightened from the owner's draft, two ElevenLabs takes, join_voices.py, mix.py, guide.md
with the owner's sound design), `src/videos/grandma/`, composition `StillUpstairs`. `npm run grandma:render` →
`out/StillUpstairs.mp4` (72.2 s, 4,329 frames, 24.0 Mbps, 219 MB); uploaded as `renders/StillUpstairs.mp4`.
Voices: "Jack - Deep Dark Horror Narrator" narrates; "Grandma Oxley" speaks only lines 23, 24 and 29. Both takes read
the whole script and are joined like Under My Bed, with 0.3 s of silence added at each change of voice. Only her last
line is processed in mix.py (phone line + light saturation + echo), as the owner's brief asked for a distorted whisper.
Toy look of 3 A.M.: outfits `suit`, `mourner`/`mourner2`, `cop` (cap) and `grandma` (grey bun, round gold glasses),
faces `grannySmile`/`grannyDead`, and her funeral portrait (`portraitTexture`). Sets in `Scenes.tsx`: funeral, house from
the street (the front wall has real window holes so she can be seen in his bedroom window), and his bedroom (closet
door ajar, the glint of her glasses inside). The photo shots (`isPhoto`) are frozen 3D scenes shown inside the message
app: the canvas is scaled into the photo's rectangle and the app is drawn around it. In the street photo she is
already in the window (a detail for rewatches); the window shot pinch-zooms into it. Backgrounds and fog are set on
the scene (`Sky`), because `<color attach>` inside a group does nothing. Cut to black after her last word.
Owner's fixes (2026-11-29): she is a ghost, so she never holds a phone; the fence has a gateway where the garden path
meets it, and his run (`runAt`) goes down the path, through the gate and onto the street. He holds his phone facing
him (its light on his face); he answers the call looking at it. Review every shot with contact sheets
(2 frames per second) before uploading.
Line 2 is "Taken last night." (owner's choice, so the photo of him asleep makes sense); only that line comes from Jack's
re-recorded take (`fix/jack_fix.mp3`, `FIX_LINES` in join_voices.py). The closet handle and lock sit on the door leaf.
Hidden scare for replays: for 0.6 s on "alone" (`cue.ghostOn/ghostOff`) her ghost (`grandmaGhost`: black clothes,
grey-white skin, dead eyes, head tilted) stands in the open gateway behind him, then vanishes.
The fence also has an opening for the driveway, and the police car is parked inside it (never across the fence line).
Closet breathing (`breath_cycle` in mix.py): a long hissing inhale with a thin rising wheeze, a catch, then a rattling
exhale with irregular vocal fry, in a small closet reverb; from "I stood in my bedroom" until he runs, faint (-34 dB)
to close (-26 dB), dipping under each word. Measure an effect's own level by rendering the mix with and without it.

## "Inside My Walls" (ninth video) is finished and rendered
`projects/walls/` (script with my accepted fixes, Lauren's voice, mix.py, guide.md = owner's sound/edit guide),
`src/videos/walls/`, composition `InsideMyWalls`. `npm run walls:render` → `out/InsideMyWalls.mp4` (77.3 s, 4,640 frames,
24.0 Mbps, 234 MB); uploaded as `renders/InsideMyWalls.mp4`. Voice: "Lauren - Mystery Storytelling Voice" reads every
line (the officers' too); only "Welcome home." is processed (distorted whisper after the cut to black, owner's guide).
The officer says "Ma'am…": the owner's one-word re-take (`fix/lauren_fix.mp3`) replaces "Sir…" via `splice_maam.py`
(cut in the silence either side; writes `voice.wav` + shifted `timings.json`; `fix/timings_original.json` is the original). Toy look, detailed: outfits `tenant` (long hair, no bow;
`NO_BOW`), `officer`/`officer2` (`POLICE`: cap raised clear of the eyes, badge, shoulder radio, duty belt); textures
`damaskTexture`, `boardsTexture`, `brickTexture`, `cityTexture`, `sleepPhotoTexture`, `canTexture`. Sets (`Apartment.tsx`):
bedroom with the hidden room behind the left wall (hole from `cue.breach`; studs cut out of the hole; photos, cans,
candles, bulb, mattress), moving-in day, hallway, kitchen (cupboards open by themselves), the building outside.
The old photo is the 3D scene from inside the wall shown through an instant-photo frame (`PHOTO_RECT`), then it flips
to "Oct 14, 2015". An eye shows behind the vent slats for 0.7 s on "walls". Police lights pulse smoothly (never hard
red/blue toggles: the frame scan flags those), faint once the room light is on.
The building's entrance is a glass double door (no windows beside it on the ground floor). Frames show real
paintings (`paintingTexture`). Lying in bed she uses `noLongHair` (long hair would hang toward her feet) with her
hair as a cap over her head and spread on the pillow. Knock shots are framed along the wall so her knuckles touch it.
Owner's fixes (2026-11-30): the breach is three sledgehammer blows (`STRIKES` in cues.ts, matched by `sledge()` in
mix.py): the hole area is a grid of plaster tiles knocked out blow by blow (`tiles`/`chunkAt`), cracks spread in three
stages (`crackTexture`, mapped across every wall piece), dust is soft sprites (spheres looked like balloons). The photo the
officer shows her (`heldPhotoTexture`, also the one picked off the wall) is her holding an instant camera to her eye, seen
past the edge of the hole; no flash bloom (it swallowed her face), no fallen plaster in it. She stands still on moving day.
The building (`Exterior`): recessed sash windows with lintels, stone base, cornice, fire escape, water tower, neighbours,
her silhouette in her lit top-floor window. Anything on a facade must sit in front of the brick box's face (z > 0).

## "Nang Tani" (tenth video) is finished and rendered
`projects/nangtani/` (script with my accepted fixes, guide.md = owner's sound guide + title, join_voices.py, mix.py),
`src/videos/nangtani/`, composition `NangTani`. `npm run nangtani:render` → `out/NangTani.mp4` (92.6 s, 5,555 frames,
24.0 Mbps, 281 MB); uploaded as `renders/NangTani.mp4`.
Voices: "Jack - Deep Dark Horror Narrator" narrates; "Grandma Oxley" speaks the grandmother's lines (15 the remembered
warning, 20, the first two words of 23 "Then why…", 24, 29, 30)). The owner took out the final "Look up.": the video ends on a hard cut to black after "anymore" and
three seconds of silent black (Lauren's take is still joined into voice.wav, but mix.py mutes everything after the cut).
The last shot looks down from the leaves: grandmother staring up at us, the boy below, Nang Tani's hair dropping into frame.
Same 3D painted look as Phi Pop/Krasue (`Human` with NewHair on). New in Human.tsx (additions only, the older videos are
unchanged): outfit `tani` (green silk chut thai, gold sabai drawn round the torso as a cut-out band, gold belt and collar,
jasmine-and-rose ornament), outfit `granny` (grey bun, cream sabai band), faces `tani`, `scared`, `elderFear`, `elderCry`,
and `HangingLocks`. Sets in `Scene.tsx`: the banana grove and path (`WildBanana`: torn leaves with alpha-tested shadows,
suckers, bunches with the purple flower; the shrine tree with coloured cloth, marigolds and an offerings table), and
grandmother's stilt house and yard. She floats 0.27 m up in every shot (the feet shot shows the gap). Music stops dead
when grandmother first speaks (guide). Title "THE BANANA GHOST OF THAILAND" with a drawn Thai flag (Windows has no flag
emoji); her name card นางตานี / NANG TANI.

## "Night Shift" (eleventh video, the gas station)
`projects/gasstation/` (script.txt = my tightened version the four voices read, join_voices.py, mix.py),
`src/videos/gasstation/` (cues.ts, Station.tsx, NightShift.tsx), composition `NightShift`.
`npm run gasstation:render` → `out/NightShift.mp4` (95.9 s, 5,756 frames, 24.0 Mbps, 291 MB); uploaded as `renders/NightShift.mp4`.
Voices: Corvin Lark narrates, Dahlia is the woman, Dave the manager (phone), Spuds Oxley the old man (the storage-room
voice and the last whisper). The owner asked for it faster and shorter: join_voices.py drops three narration lines
(DROP), trims silence round every piece, joins with short gaps (longer BEAT gaps where a moment needs room) and speeds
the whole track up 10% with atempo (pitch unchanged); timings are scaled to match. Lines that mix narration and a quote
are cut between the words. mix.py: phone band on the manager, the storage voice muffled by the door, the last whisper
-15 dB ("almost inaudible", owner's tip), three loud knocks after "Three knocks came from the storage room", CCTV
static on "gone", hard cut after the last word, then "Would you survive this night shift?" on silent black.
Toy look (Character): outfits `attendant` (red uniform, name tag), `drowned` (wet grey dress, bare muddy legs, long
dark hair, plain face: no lashes or blush), `nightman` (grey skin, faded blue-grey uniform with old blood stains);
face `gape` (black eyes, mouth stretched far too long). CCTV shots (`CCTV` in cues.ts) are full-frame 3D shots under a
grey, noisy security-camera overlay (label, REC, timestamp; grain changes every 2 frames, never 1). The manager ending
(owner's pick): his phone shows MANAGER, and a car's headlights pull in behind her while she holds the sign.
Toy heads are big: keep close-ups ≥1.5 m away and never put a camera behind someone's head.
Owner's fixes (2026-12-01): more detail (ceiling camera domes hidden while we see through one, EXIT sign, a clock stopped at
3:14, coffee station, hot-dog roller, ice-cream freezer, ATM, wet-floor sign, mop bucket, price strips, vents; outside:
puddles, air pump, pay phone, pump-island bins, street lamps), name tags NATE / EARL, her walk-in faces the way she walks
(figures face +z at yaw 0: yaw = atan2(dx, dz)), black eyes in every pump-camera shot, matte wet hair (glossy hair caught
the canopy lights as two "eyes"), mud as a brown wash on her shins (blobs read as black shoes). The phone is lowered once
he turns round, so his arm never sweeps across the shot.

## "Never Camp Alone" (twelfth video, the tent) — version 2
`projects/tent/` (script.txt = the 9 quoted lines, guide_v2.md = the owner's first-person script + casting, join_voices.py,
mix.py; `v1/` = the first version's takes/script), `src/videos/tent/` (cues.ts, Camp.tsx, NeverCampAlone.tsx), composition
`NeverCampAlone`. `npm run tent:render` → `out/NeverCampAlone.mp4` (101.2 s, 6,069 frames, 24.0 Mbps, 307 MB); uploaded as
`renders/NeverCampAlone.mp4`.
Voices (owner, 2026-12-03): the story is told by Jack in the first person, so **Luca narrates and is Jack**; Tobias is Mike,
the voice outside, and the last whisper ("There's two of us now", the owner's choice). No Norbert (the owner dropped him).
**Both takes read the whole page aloud**: join_voices.py finds every narration line and quote by speech recognition, cuts
in the silence round its words, drops quiet fragments cut off by a pause, and lays the items in `SEQ` with story-sized
pauses (never the takes' own gaps). Left out: the spoken "Knock. Knock. Knock." (three real knocks instead) and "Then he
whispered" after "Mike grabbed my arm." (owner's choice: "Jack… I'm outside" comes from the real Mike outside, his hand on
the wall, while the thing beside Jack grips his arm). Timings: `lines` (quotes), `narration`, words line 100+k for narration.
The picture follows the narration (cues.ts `NW`): knocks after "three knocks", the turn on "slowly turned", the grab on
"grabbed", the smile on "smiling", the black eyes + loudest hit after "black", the light dies on "out", morning, the cracked
phone in the leaves on "found my phone", the recording, then Mike (voidGrin) and Jack (void) at the tree line, 2.6 s of
digital silence (asserted in mix.py), the whisper, cut, "NEVER CAMP ALONE." Toy look: outfits `jack`/`mike`; the dome dents
per frame and outside shadows are a shader layer inside the fabric; sleepers are `headOnly` at scale 0.8 (keep interior
cameras ~1.1 m from heads). Mix: every line levelled (whispers 2.5 dB under), clear outside voice, noise-made crickets/fire,
clean look-ahead limiter. Always transcribe the final soundtrack and check only the script's words are in it.

## The mirror (thirteenth video: the woman at the 14th-floor window)
`projects/mirror/` (script.txt with my accepted fixes, guide.md = owner's guide + casting, join_voices.py, mix.py),
`src/videos/mirror/` (cues.ts, Room.tsx, Mirror.tsx), composition `Mirror`. `npm run mirror:render` → `out/Mirror.mp4`
(86.8 s, 5,206 frames, 24.0 Mbps, ~263 MB); uploaded as `renders/Mirror.mp4`.
Twist (my fix, accepted): the "window" is a mirror ("Honey… there's no window in your room. That's a mirror."). Voices
(both read only the spoken text): Norbert narrates (a young man, outfit `sleeper`); Annie K is the mother, "LET ME IN."
(her whisper from the glass, light glass treatment) and the last whisper "Which one is your mother?" (close, in total
darkness). join_voices.py finds each line by speech recognition and lays them with Norbert's own pauses, plus `BEAT`
gaps where the story needs room. New outfits in Character.tsx: `mom` (dusty-rose gown, long hair) and `pale` (the woman:
grey-white skin, pale nightgown, long black hair, plain face). Her face: `stare`, then `gape` on "opened".
The glass (Room.tsx `Glass`): a window frame with the city outside (towers with lit windows, the street 42 m below,
the building's facade with a hole for the pane); condensation is a per-frame canvas (`fogTexture`) and "LET ME IN" is
drawn stroke by stroke in three short rows so it fits the vertical frame. From "turn" on it is a real `Reflector` that
also sees layer 1: the second mother (`mom`, calm then the glowing `grin` on "smiling") exists only on layer 1, behind his
left shoulder, so she is only in the reflection. The photo he takes is an HTML phone overlay (the window empty).
Mix: city rumble, wind on the glass, a far siren, clock beep at 3:00, shutter, glass creak, finger squeaks while the
letters are written, heartbeat (kept low: at -12 dB it drowned the lines), running feet and banging on her door, a riser
into "two mothers" (the loudest hit), a sting on the smile, then digital silence before the whisper (asserted).
Captions: only key words red (not "me"/"one", which also appear in other lines).
Owner's fix (2026-12-04): his phone is held in his hand, not floating: `Character` has an optional `inHandR` slot drawn
in the right hand's own frame (the arm runs along +y to the shoulder), so a prop follows the arm exactly.

## "The News Tomorrow" (fourteenth video: the article about his own death)
`projects/news/` (script.txt with my accepted fixes, guide.md = owner's direction, join_voices.py, mix.py),
`src/videos/news/` (cues.ts, Scene.tsx, News.tsx), composition `NewsTomorrow`. `npm run news:render` → `out/NewsTomorrow.mp4` (104.1 s, 6,248 frames, 24.0 Mbps, 316 MB); uploaded as `renders/NewsTomorrow.mp4`.
Voices (owner, 2026-12-06): Norbert narrates; Chris is the best friend on the phone (lines 22, 25, speakerphone band in
mix.py) and the last whisper (close, dry). Both takes read the whole script; Chris's also says "cut to black, no music, one
slow breath" (never used). Toy look: outfit `reader` (new: grey hoodie like `mike` without the beanie, dark jeans), faces
stare/smirk/fear (`faceHi`). Set: one dark studio apartment (bed with its headboard on the east wall, he sits up in the
middle facing the front door; window with real blind slats that throw stripes; kitchenette, fridge, microwave clock
2:47 → 2:51; front door with deadbolt and chain; glass of water on the nightstand). The phone screens are HTML (lock
screen, "The Metro Ledger" article v1/v2, call screen, breaking-news banner); the 3D canvas is laid into the article's
photo slot (`PHOTO`): a portrait set far away (`PORTRAIT`, daylight, brick wall) for v1, and the live view from behind
him (`BEHIND_CAM`) for v2, which becomes the full-frame 'behind' shot. The phone is drawn at 0.8 scale and raised so the
captions sit in the black below it. Owner's direction: subtle static over the first 15 s (changes every 2 frames), the
music lower from 15 s and gone by the friend's question, and a shadow for **one single frame** (`SHADOW_FRAME`, on
"Nothing.": a black silhouette against the blinds; the owner's choice overrides the no-single-frame rule). Cut to black
after "whispered:", digital silence, one slow breath, the whisper, black (both silences asserted in mix.py).

## "The Pret" (fifteenth video: the Thai hungry ghost)
`projects/pret/` (script.txt with my accepted fixes, guide.md = owner's timing + production notes, voice.mp3 = Declan Sage
take 2, prep.py, mix.py), `src/videos/pret/` (cues.ts, Pret.tsx, Scene.tsx, PretFilm.tsx), composition `Pret`.
`npm run pret:render` → `out/Pret.mp4` (97.4 s, 5,842 frames, 24.0 Mbps, 295 MB); uploaded as `renders/Pret.mp4`. One voice: Declan Sage ("Pret" said "prayt", close to the Thai เปรต). prep.py only
adds 1.2 s of silence before the take and shifts the timings (the voice is otherwise untouched); the hook is made hushed in
mix.py (the take isn't whispered). Same 3D painted look as Phi Pop/Krasue/Nang Tani (`Post` paint/grade) with a red-grey
tint. The Pret (`Pret.tsx`) is ~14 m tall: its head and torso are **sculpted displaced meshes** (`headShape`: deep eye
sockets with red pins of light, brow, sunken cheeks, a puckered pinhole mouth; `getTorsoGeo`: ribs, a belly sunk to the
spine, spine and shoulder blades), limbs are tapered segments with knotted joints, huge jointed hands with black nails,
a long ridged neck, lank hair kept off the face. Head pitch is absolute (`headPitch`), not added to the neck bend.
Sets drawn one at a time: forest (trees with buttress roots and vines, ferns, banana trees, grey mist so it reads as a
silhouette, a cleared sight line to where it rises), temple (ubosot with three roof tiers, chofa and naga bargeboards,
chedis, bodhi tree, outer wall and tiered gate with red lanterns, offerings, kneeling villagers in a wai), the gates of
hell (red glow, doors opening, a procession of Pret walking out towards us), and a lamp-lit room for the sins (greedy,
cruel, a hand raised against his mother). Glitches last 3–6 frames (`GLITCHES`). Mix: wind, insects, a dark saw pad and
a moaning formant choir, temple bells/gong, footfalls, the Pret's shriek (thin, high, wavering), hard cut to black and
one boom as "WOULD YOU SURVIVE AN ENCOUNTER WITH A PRET?" appears. Keep the moon a crisp disc (a soft halo turns blotchy
under the brush filter).

## "The Fifth Person" (sixteenth video: the woman in white in the photo)
`projects/photo/` (script.txt with my accepted fixes, guide.md = owner's direction, voice.mp3 = Lauren - Immersive,
Gripping Narrator, prep.py = 1 s lead-in only, mix.py), `src/videos/photo/` (cues.ts, Scene.tsx, PhotoFilm.tsx),
composition `FifthPerson`. `npm run photo:render` → `out/FifthPerson.mp4` (104.4 s, 6,263 frames, 24.0 Mbps, 316 MB); uploaded as `renders/FifthPerson.mp4`.
Fixes (owner accepted): the twist is the time ("taken at 3:16 AM. Her clock read 3:12."), not "tomorrow" (The News
Tomorrow used that); the final photo is "the photograph from the abandoned house. Four people." Toy look: friends Mia
(`hiker`), Sarah (`tenant`), Leo (`brother`), Jake (`jack`); new outfit `lady` (old-fashioned long white dress with a
full skirt, grey-white skin) and a new `veil` prop on Character (a sheer veil over the whole face), both additions only.
She is drawn at `WOMAN_SCALE` 1.2 (a head taller); her hand on Sarah's shoulder is a separate drawn arm (`ReachingArm`).
The photographs are the 3D canvas laid into the phone's photo rect (P1 veiled behind them, P2 closer and grinning, P3 in
Sarah's bedroom from the doorway, P4 Sarah asleep from directly above, P5 the house photo with her in Sarah's place).
Photo cameras show the middle 3:4 of the 9:16 canvas, so their vertical fov is wide (82-92). Counting rings (1-5, then
1-4) are projected from the heads (`project()`), fading before the zooms. The flash at the house reveals her silhouette
for 0.14 s. Owner's direction: shutter on each zoom step towards her face, the final photo held 2 s, cut to black,
"ALWAYS COUNT THE PEOPLE IN YOUR PHOTOS." The recogniser hears a phantom word where the final hit is cut off at the
cut to black: it is not speech (the voice ends 2 s earlier).

## "The Smart Speaker" (seventeenth video: it talks at 3 AM to his double)
`projects/speaker/` (script.txt with my accepted fixes, guide.md = owner's direction + who speaks what, voice_norbert.mp3,
speaker_lines/ = the speaker's six lines made with the Windows voice **Microsoft Zira** (System.Speech, rate -1; the owner
couldn't make a speaker voice in ElevenLabs), join_voices.py, mix.py), `src/videos/speaker/` (cues.ts, Scene.tsx,
SpeakerFilm.tsx), composition `SmartSpeaker`. `npm run speaker:render` → `out/SmartSpeaker.mp4` (100.4 s, 6,026 frames, 24.0 Mbps, 304 MB); uploaded as `renders/SmartSpeaker.mp4`.
join_voices.py cuts Norbert's take line by line (speech recognition) and lays Zira's lines in their places; it writes two
stems on one timeline (voice_narrator.wav, voice_speaker.wav) so mix.py can treat them apart: the speaker is a small device
in the room (light band-pass, a little bedroom reverb, otherwise flat, owner's tip "normal and emotionless"); the double is
Norbert's own voice: line 25 hushed far down the hallway, line 40 close and layered with Zira. A soft wake tone before the
speaker lines. Toy look: him and the double are both `reader`. Sets in one flat: bedroom (bed against the west wall, the
nightstand with the smart speaker -- fabric cylinder, swirling blue ring -- clock, lamp, power cord to the outlet that is
pulled out; closet door ajar; window blinds), hallway (runner, photos, bathroom door), living room (couch, TV, kitchenette,
front door that swings open in the footage, the security camera in the corner), and the street outside. The CCTV shots are
grey with the NightShift-style overlay (PLAYBACK, the "+5:00" jump, ZOOM, then LIVE). The double never looks at the
camera in the footage (head turned away, face in profile) and turns to it on the live feed with `voidGrin`. A faint figure
stands at the far end of the hallway for the whisper. The phone screens are HTML: the assistant's Activity (Recordings: 0,
Commands: 0, Today: No activity), the call to Dan, the HomeCam app, Bluetooth connected, "New voice profile detected" with
two profiles both named Ryan. The full-file speech recogniser skips some lines here; short excerpts show every line is there.

## "The Person Who Never Left" (eighteenth video: someone unlocks his door from the inside)
`projects/neverleft/` (script.txt with my accepted fixes, guide.md = owner's direction + casting, join_voices.py, mix.py),
`src/videos/neverleft/` (cues.ts, Scene.tsx, NeverLeftFilm.tsx), composition `NeverLeft`. `npm run neverleft:render` →
`out/NeverLeft.mp4` (118.5 s, 7,111 frames, 24.0 Mbps, 359 MB); uploaded as `renders/NeverLeft.mp4`.
Voices: Adam narrates, Brad is the landlord (lines 14, 17-19, phone line in mix.py), Darkness the man's whisper (28, off
the old phone's mic). All three read the whole script (Adam also says "landlord" before the landlord's lines: never used);
join_voices.py writes three stems on one timeline. Toy look: new outfits `renter` (him: red flannel, a canvas check texture),
`lodger` (the man: grey skin, a yellowed vest, bare thin arms, lank hair kept off the eyes) and `landlord` (grey hair, dark
glasses, a cardigan); new faces `lodger`/`lodgerWhisper` (heavy lids over small bloodshot eyes, pinprick pupils) and
`oldman`/`oldmanGrave`. Sets: the flat (living room with the front door -- deadbolt thumbturn, chain, peephole --, the
shelf where the old phone records, bedroom with a hollow closet, bathroom with a real `Reflector` mirror; the soap writing
is a plane hidden from the reflection in `onBeforeRender`), the landlord's office (key board with 4B's hook empty, the
tenant card with MOVED OUT left blank), a motel room. Brass/steel use metalness <= 0.5 (full metal renders black: no env map).
The footage is a fixed camera on the shelf, night-mode green, REC 02:17, tears of 3-7 frames, and it freezes on his face
(`cue.freeze`) while the whisper plays. Hidden detail: in "I live alone" a grey face looks out of the gap of the bedroom door.
Owner's direction: music silent from the police on; three slow knocks, cut to black on the third, which rings 1 s
(silence after it asserted in mix.py). The open front door swings to the north: film it from the south side.

## "The Last House on the Street" (nineteenth video: the double at his window)
`projects/lasthouse/` (script.txt with my accepted fixes, guide.md = owner's direction + casting, join_voices.py, mix.py),
`src/videos/lasthouse/` (cues.ts, Scene.tsx, LastHouseFilm.tsx), composition `LastHouse`. `npm run lasthouse:render` →
`out/LastHouse.mp4` (120.9 s, 7,250 frames, 24.0 Mbps, 366 MB); uploaded as `renders/LastHouse.mp4`.
Voices: James narrates and whispers the last line (made a whisper in mix.py: random-phase STFT blended with his take);
Adam is the brother on a phone line (the scream breaks up through the speaker). Both read the whole script.
One continuous set (only the house shell is hollow): the house at the end of a dead-end street against the woods, rain,
a sodium street lamp; the bedroom behind the real front window (curtains with a glowing silhouette when closed), the
hallway to the front door. Toy look: new outfit `pjs` (heather tee, plaid pyjama trousers), worn by him and the double.
Layers: the real him and the double inside are on **layer 2** (main camera only), his reflection on **layer 1** (the
mirror only, `getReflectionCamera` sets layers 0+1), so the double shows in the selfie but never in the mirror, and the
reflection can look at the door (`headYaw`, faces `stareSide1..3`) while he doesn't. The mirror frame sits behind the glass
(at the same depth it z-fought into a hatch pattern). Footprints (`PRINTS`) follow a route from the yard through the front
door into his room and stop at his heels; inside they appear one by one with a wet step each. The selfie/photo/thread
canvas is the 3D view laid into the phone (photo = the moment of the flash, zooming to the double).
Ending: black after "my own voice whispered:", 1.8 s of digital silence (asserted), the whisper, nothing after (asserted).

## "Phi Hua Khat" (twentieth video: the headless ghost of Thailand)
`projects/huakhat/` (script.txt with my accepted fixes + the owner's head change and ending B, guide.md = owner's direction
+ casting, join_voices.py, mix.py), `src/videos/huakhat/` (cues.ts, Scene.tsx, HuaKhatFilm.tsx), composition `HuaKhat`.
`npm run huakhat:render` → `out/HuaKhat.mp4` (139.7 s, 8,384 frames, 24.0 Mbps, 424 MB); uploaded as `renders/HuaKhat.mp4`.
Voices: Declan Sage narrates; Maria Moody is Niran's mother (line 34, phone band); Adam the headless man (line 40, through
the door: muffled but kept intelligible -- a heavier lowpass + reverb turned "need a new head" into mush). The short takes
read only the two quoted lines plus spoken labels; join_voices.py searches each take only for its own lines. The script
says "Phi Hua Khat"/"Thailand"/"Niran" for the captions; `letters` maps the voice's pronunciation ("piho kat", "tyland").
The painted Thai look (`Post` paint/grade, `Human` with NewHair on): the village road reuses Phi Pop's `VillageSet` with
every house dark, a concrete streetlight with a flickering fluorescent tube (5-frame steps), a spirit house, fog. New in
Human.tsx (additions only): outfit `ghost` (grey skin, soaked dark shirt and trousers) and face `deadstare`. The ghost
(`Headless`): `noHead`, a dark wet collar over the neck, its head carried by the hair at its side (`HELD`), eyes open,
water dripping, a puddle where the road is dry. In the photo it holds Niran's head (outfit `man` + `deadstare`).
Niran's house: yard wall with a sliding gate and padlock, front door with a bolt, a living room with a shuttered window,
his bedroom behind it (bed with a mosquito net, fan, his mother's photo). Owner's direction: a few seconds of digital
silence after "it was gone" (asserted in mix.py), three heavy knocks, the photo shown slowly with a zoom into the corner,
the bass hit on "Niran's", cut to black.

The mosquito net is tied up under the ceiling (let down, its box cut through his face and the photo).

## "There Is No Upstairs" (twenty-first video: footsteps above a one-storey house, his dead mum)
`projects/upstairs/` (script.txt with my accepted fixes, guide.md = owner's direction, voice_nathaniel.mp3, voice_olivia.mp3,
join_voices.py, mix.py), `src/videos/upstairs/` (cues.ts, Scene.tsx, UpstairsFilm.tsx), composition `NoUpstairs`.
`npm run upstairs:render` → `out/NoUpstairs.mp4` (116.3 s, 6,977 frames, 24.0 Mbps, 352 MB); uploaded as `renders/NoUpstairs.mp4`.
Voices (owner, 2026-12-16): Nathaniel (Deep, Meditative and Mellow) narrates and says Daniel's "...Mum?" (made a whisper
in mix.py); Olivia (Suspenseful, British and Calm) reads only Mum's lines: the thing behind the bedroom door (15, 21, 29:
muffled through the wood) and his real mother on the phone (26, 32, 35, 36: phone line). Each take reads only its own
lines. The recogniser hears "fawn"/"cooler"/"coal" for phone/caller/call on the raw take too (his accent).
Toy look: new outfit `daniel` (olive jumper, grey joggers). The thing at the end is `pale` at 1.18 scale with `voidGrin`,
stepping into the light beside him (straight behind his head it was hidden). One house: living room (TV, couch, floor lamp,
the ceiling shade that sways with each footstep and sheds dust, the sideboard with her photo -- black ribbon -- and the
"Margaret Hale 1962-2020" card), the hallway to the bedroom door (lever handle that turns; cold light under it that a
shadow crosses), the front of the house and the lawn where she stands with her phone. In "Silence." a pale shape already
stands in the dark hallway mouth (for rewatches). Ending: cut to black on "YOU?", digital silence, one quiet knock
(asserted in mix.py), no captions on the black. Keep lights off the toy heads (a light within ~0.5 m blows the face out).
Owner's fixes (2026-12-16): the floating "alarm" (a clock disc lying flat off the wall) is now a real alarm clock on a
side table by the couch; more detail everywhere: plaster ceiling with a hairline crack that grows with each footstep
(`crackTex`), a smoke alarm and hallway light fittings flush to the ceiling, fine grey dust (not confetti), a bookshelf,
framed photos, coat rack, light switches; outside: a round moon, the porch light on, bushes, a driveway with his car;
Mum's photo is the caller picture (`mumPhotoURL`); "One step at a time" is his head turning to follow the steps.

