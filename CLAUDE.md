# Notes for Claude

## Owner's preferences (always follow)
- Videos are vertical **1080×1920 at 60 fps**, video bitrate **22–25 Mbps** (set in `remotion.config.ts`:
  24 Mbps target, 25 Mbps max). Check it after every render with
  `ffprobe -v error -select_streams v:0 -show_entries stream=bit_rate -of csv=p=0 out/<file>.mp4`.
- **Never lose quality**: keep the full-quality render; don't compress the deliverable to save size.
- **No film grain** (the `grain` setting in `src/three/Post.tsx` stays 0).
- Don't start building or rendering a *new* video until the owner says so.
- Keep the voiceover exactly as delivered (no trimming or speeding up) unless asked.

## Current state: "Room 414" is finished and ready to render
Everything needed is committed: script, ElevenLabs voiceover (`projects/room414/voice.mp3`),
word timings (`timings.json`), mixed soundtrack (`public/room414/soundtrack.wav`), fonts, all 3D code.
The cloud container has no GPU, so the owner renders on their own faster PC.

**When a session starts on the owner's PC — check first, then wait for the go-ahead:**
0. Before rendering anything, identify the graphics card and estimate the render time, then tell the
   owner and **wait for them to say "render"**:
   - Windows: `wmic path win32_VideoController get name,AdapterRAM` (or PowerShell
     `Get-CimInstance Win32_VideoController | Select Name,AdapterRAM`); macOS:
     `system_profiler SPDisplaysDataType`; Linux: `nvidia-smi` or `lspci | grep -i vga`. Also note CPU cores.
   - Measure, don't guess: `npm ci`, then render one 3-second test clip
     (`npx remotion render Room414 out/test.mp4 --frames=1800-1980`) and time it.
     Full render time ≈ test time × 5360 / 181 (plus ~1 min for audio and muxing).
   - Report: the GPU name, whether Chrome is using it (if the test is as slow as ~0.85 s/frame it is
     falling back to the CPU — try `REMOTION_GL=egl` / `vulkan`), and the estimated total time.
Then, once the owner says render:
1. `npm ci` (needs Node 18+; Remotion downloads its own Chrome Headless Shell on first render).
2. `npm run room414:render` → `out/Room414.mp4` (H.264 at 24 Mbps, max 25 Mbps, AAC 256k, 89 s, 5,360 frames).
   `remotion.config.ts` picks the GPU (`angle`) automatically outside the cloud container.
   If the GPU path fails, try `REMOTION_GL=egl` or `REMOTION_GL=vulkan`; last resort `swangle` (CPU, slow).
3. Check it: `ffprobe out/Room414.mp4` (1080×1920, 60 fps, ~89.3 s, audio present, video bitrate 22–25 Mbps) and look at a few frames.
4. Upload the full-quality file to GitHub **unchanged** (no re-encode, no compression), whatever its size:
   - Plain Git rejects files over 100 MB, so use **Git LFS**: `git lfs install`,
     `git lfs track "renders/*.mp4"`, copy the file to `renders/Room414.mp4`, commit `.gitattributes`
     and the file, push to the working branch. (`*.mp4` is ignored at the top level; `renders/` is allowed.)
   - LFS takes files up to 2 GB each (Free/Pro plans). If the file is bigger, split it losslessly:
     `split -b 1900M -d renders/Room414.mp4 renders/Room414.mp4.part` and commit the parts plus a note
     that `cat renders/Room414.mp4.part* > Room414.mp4` (Windows: `copy /b`) restores the exact file.
   - Tell the owner the file size and that it is the untouched render.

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

## "Never Camp Alone" (twelfth video, the tent)
`projects/tent/` (script.txt, guide.md = fixed script + owner's notes, join_voices.py, mix.py), `src/videos/tent/`
(cues.ts, Camp.tsx, NeverCampAlone.tsx), composition `NeverCampAlone`. `npm run tent:render` → `out/NeverCampAlone.mp4`
(98.5 s, 5,908 frames, 24.0 Mbps, 298 MB); uploaded as `renders/NeverCampAlone.mp4`.
Voices: Luca is Jack **and the narrator** (owner's choice: the scene lines the takes read, from "Two friends set up a tent…" to "Never camp alone." over the end card; `NARRATION`/`SEQ` in join_voices.py, timings `narration`, words line 100+k); Tobias is Mike and also the voice outside (the real Mike). The picture follows the narration (taps after "Three slow taps…", the hand on "grips", the reveal after "…completely black", the light dies on "dies", the scream after "A scream"). **Both takes read the whole guide aloud**
(speaker names, every stage direction, "cut to black", "never camp alone"): join_voices.py finds each line by speech
recognition (best-matching run of recognised words), cuts it in the silence around those words, drops short quiet
fragments cut off by a pause (tails of spoken labels), and lays the items one after another with story-sized pauses (`SEQ`), never the takes' own gaps (dead air where they read directions); caption times come
from the recognised words. Owner caught "cut to black"/"the flashlight dies" in the first version: always transcribe the
final soundtrack (tools/align.py `recognize`) and check that only script words remain. mix.py: the outside lines are muffled through the tent wall (7, 9 far off;
11, 13, 14 right against it), line 16 is the phone playback; peaceful birds/crickets/fire at dusk, a creeping drone from
the "watch" shot, crickets stop before the taps; the eye reveal is the loudest sound (checked); digital silence ≥2 s before
the last whisper (the script asserts it); nothing after the cut. Toy look: outfits `jack` (olive field jacket) and `mike`
(grey hoodie, beanie). The dome (`Dome`) deforms per frame (taps, then a long-fingered hand that creeps toward his head);
shadows from outside are drawn by a shader layer just inside the fabric (`shadowMat`), and the fabric glows with
moonlight (emissive) so they read. Inside, sleepers are `headOnly` at scale 0.8 in bags (the toy heads are huge: keep
interior cameras ~1.1 m away, vertical frames are only ~0.6 m wide there). Mike stays asleep (eyes shut) from "I know
you're awake" until the flashlight reveal (`voidGrin`). Morning: open tent, tape, cruiser, the officer with the paused
recording; Jack (`void`) stands behind the tent at the tree line, then a close-up on the whisper; "NEVER CAMP ALONE."
Interior exposure 1.75 (mean luma ~16); darker looked black on a phone.
Audio fix (owner: "the audio is not good"): every line is levelled to one loudness (whispers 2.5 dB under; the takes
swung ~10 dB), the outside voice is lighter (clear, little reverb), no sine-wave birds/owl (they sounded like beeps),
crickets are narrow noise bands, the cry in the dark is muffled, and the master uses a clean look-ahead limiter (tanh
was crunching the reveal hit). The reveal hit dies down before "You weren't supposed to hear that" so the line is heard. The new mix was put into the render with the video stream copied (no re-encode).
