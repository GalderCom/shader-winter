Nocturn-vocyn (native Viewpoint pack) - build 49

What this is
  A Project Viewpoint shader pack in Viewpoint's own (native) format, like "vivid" and "default" - not the
  Minecraft format. Viewpoint's renderer does all the lighting: sun and moon shadows, lamps, ambient occlusion,
  bounce light, volumetric light, rain, wet ground and puddles. Nocturn adds its look on the finished picture:
  its sky, haze, colour grade, night atmosphere and birds.

Install (see INSTALL.txt)
  1. Close the game.
  2. Unzip so the "nocturn-vocyn" folder sits in Zomboid\viewpoint-shaderpacks
     (nocturn-vocyn/pack.properties directly inside; not left as a zip, no "(2)" in the name).
  3. Start the game and pick Nocturn-vocyn as the shader pack.
  If it does not show up: update Project Viewpoint, check the "Left out" list after Rescan, and search
  Zomboid\console.txt for "nocturn".

Anti-aliasing
  Nocturn's "Anti-aliasing" setting (it replaces vivid's): Off = Nocturn's own FXAA (default), FXAA or SMAA.
  TAA and TAA+ are left out on purpose: they shift the picture by a fraction of a pixel every frame and blend
  only the colour, not the depth Nocturn reads, so tree tops, wires and other edges against the sky flicker.
  If Viewpoint's own effects (ambient occlusion, soft shadows, volumetric light) look grainy without TAA, lower
  those instead.

Settings
  Look strength, day brightness/colour/tint, contrast, sunset colour, dust haze, night brightness/haze/colour,
  Nocturn sky on/off, cloud coverage/definition, night clouds, stars, Milky Way, moon size/brightness,
  birds, bird size, film grain, vignette, dead grass, shadow depth, chromatic aberration, highlight glow,
  FXAA. Shadows, AO and the rest are Viewpoint's own graphics settings.

Build 2
  - Brightness: Viewpoint's finished picture is about twice as bright and more contrasty than the old pack's
    graded lighting. Fitted on the same view in both (ground, 2-98% of pixels): screen level out = 0.388 * in^0.675,
    applied to luminance before the grade and haze. On your screenshot: ground 0.349 -> 0.188 (old pack 0.185).
  - The sky keeps its absolute level (Day brightness no longer darkens it); the haze stays the sky's colour.
  - Day brightness and Night brightness now scale this curve.

Build 3
  - Film grain off by default and half as strong when on: this pass runs before Viewpoint's depth of field and
    motion blur, which smeared the grain into blotches. The pattern now changes every frame instead of 24 times a second.

Build 4
  - Film grain back on (default 2, original strength). The smearing was Viewpoint's TAA: keep Viewpoint's
    anti-aliasing off. A pack cannot remove Viewpoint's own menu settings, so instead the pack now has its own
    FXAA (on by default) for smooth edges without TAA.

Build 5 - rebuilt against the reference shots (modified Eclipse look)
  Measured on the references and matched one by one:
  - Dead grass (new, 1): greens turned to dry golden-brown, blues drained; reds keep their colour
    (references: ~80% of the picture orange-yellow, almost no green or blue, reds stay saturated).
  - Shadow depth (new, 1.6): black point lowered and dark tones pressed down; soft shoulder on highlights
    (references: darkest 1% at 0.02-0.05, brightest 1% at ~0.5-0.6 of white).
  - Split tone: warm amber shadows, pale warm highlights (measured from the references).
  - Sky and haze now the references' flat warm grey; dust haze default 1.8 (thick distance fog).
  - Chromatic aberration (new, 1): red/blue fringing towards the screen edges (references: ~1 px at the sides).
  - Highlight glow (new, 0.3): soft diffusion bloom around bright areas.
  - Vignette default 0.35 (references: corners at ~60-75% of centre brightness).
  - Rain darkens and thickens the haze.
  For the full reference look, also set in Viewpoint's own graphics settings:
  - Depth of field ON (the references blur the foreground; that is Viewpoint's DOF, not a pack effect);
  - Anti-aliasing / TAA OFF (smears grain; the pack's FXAA replaces it).

Build 6 - god rays
  - The odd starburst at the sun was Viewpoint's own god rays: Viewpoint draws them over the scene and the sky,
    then Nocturn replaces the sky, so they survived only on walls and trees and stopped dead at the skyline.
    Turn Viewpoint's own God rays setting OFF.
  - New: Nocturn's own god rays (God rays, default 1): screen-space light shafts from Nocturn's sun, through gaps
    in leaves, roofs and walls, with dark streaks behind them. Warm by day, amber at sunrise/sunset, weaker in rain,
    off at night. They run across the sky and the scene alike, so there is no cut-off. 0 turns them off.
  - New: Sun halo (default 1): the dust haze glows brighter and warmer towards the sun, in the sky and in
    the distance fog.

Build 7 - fixes
  - Black dotted line across the screen (sky and ground): it ran along the direction exactly opposite the
    sun. A rounding error there sent a sunset-haze term slightly below zero, and pow() of a negative number
    is NaN, which shows black. Clamped there and in the sky code. A last safety check now replaces any
    NaN/Inf pixel with the plain picture.
  - White outlines and sparkles on tree crowns and roof edges against the sky: the highlight glow sampled
    Viewpoint's own bright blue sky (which Nocturn replaces), and edge pixels mixed with that sky turned
    white under the grade. The glow now samples the scene only, and edge pixels are kept no brighter
    than Nocturn's sky behind them.
  - Smearing and ghost copies of the picture while walking are not this pack: they come from Viewpoint's
    motion blur and TAA, which run after Nocturn or keep history Nocturn cannot see. Turn Motion blur and
    TAA off in Viewpoint's graphics settings.

Build 8 - darker nights
  - Why nights stopped getting dark: since build 2 the night curve lifted dark tones a lot
    (out = in^0.675, fitted to the day picture), and the night haze over the distance ignored Night brightness,
    so it set a grey floor no slider could push down.
  - New: Night darkness (default 1.4, range 0.7-2.5). Sinks shadows and moonlit ground towards black while
    lamps and fires keep their level. 0.7 = the old lifted curve.
  - Night brightness now goes down to 0.05 (was 0.25), and the night haze follows it.
  - Measured on a test night frame: ground median 0.10 (build 7) -> 0.05 (defaults) -> 0.01 (darkest settings);
    the lamp-lit patch keeps its brightness.

Build 9 - blue objects
  - Water cooler jugs looked like milk: the day grade turned every blue to warm grey (the references have
    almost no blue). Now only faint blues (sky tint, cool shadows) are drained; strongly blue things such as
    water jugs, signs, paint and clothes keep their hue and most of their colour.
  - New: Blue objects (default 1). 0 = every blue drained, as in builds 5-8.

Build 10 - water and view distance
  - New water pass (Nocturn water, on by default): Viewpoint marks water surfaces; Nocturn turns pools, ponds
    and rivers into dark, murky, still water that mirrors the houses, trees, fences and sky around it
    (screen-space ray march, like True Weathers' wet streets), with a slow wind ruffle and rain rings.
    It runs in the composite stage, so the water is fogged and graded like the rest of the picture.
    Settings: Water reflections, Water murkiness, Water ripples, Water reflection quality (16/32/48 steps).
    Limit: screen-space - things off screen cannot be mirrored; those rays show the sky instead.
  - View distance: the dust haze now starts 20 m out (Haze start, 0-80 m) and is thinner by default
    (Dust haze 1.8 -> 1.2). How far the game itself draws is Viewpoint's/Project Zomboid's setting.

Build 11 - smoke at night
  - Some setups got the day's dust deck and haze (grey "smoke"), and even bird flocks, in the middle of the
    night. Nocturn takes the sun from Viewpoint's sky-sun direction; when that is missing it fell back to
    Viewpoint's light direction, which at night is the MOON. A moon above the horizon was then read as the
    sun: day sky, day haze and birds at 2 am. Now that fallback is flipped at night (moon = -sun), the day
    look also needs Viewpoint's night flag to be off, and birds never fly at night.

Build 12 - colour balance
  - New: Colour: red / green / blue sliders (0.5-1.5, default 1). They tint the whole finished picture - day,
    night and sky - and keep its brightness. Cold blue look: red 0.85, green 0.95, blue 1.35, Grey-olive tint 0.
    Stronger blue: red 0.75, green 0.95, blue 1.5.

Build 13 - saturation
  - New: Saturation (0-2, default 1) for the whole finished picture, sky included: 0 = black and white,
    2 = twice the colour. Works on top of Day colour / Night colour and the Colour sliders.

Build 14 - outlines
  - New: Outlines (off by default): dark ink lines on silhouettes (buildings, trees, people, zombies against
    what is behind them) and on sharp corners, from the depth buffer. Flat floors and walls stay clean, even
    at grazing angles. Settings: Outline width (1-3 px), Outline darkness, Outline distance (fade-out, metres).

Build 15 - comic ink outlines (replaces build 14's outlines)
  - Outlines are now a comic-ink pass of Nocturn's own (written from scratch; no code from other packs), run
    in the composite stage so distant lines fade into the haze. Lines come from three buffers: depth
    (silhouettes, corners), normals (roof ridges, wall corners, edges of boxes, cars and bodies) and surface
    colour (window frames, doors, planks - lighter). The pen width varies along each line and is thicker
    close up, for a hand-inked look.
  - Settings: Outlines (off by default), Outline width (default 1.5), Outline darkness, Outline detail
    (0 = outlines and folds only), Outline distance.

Build 16 - flashlights at night
  - With dark night settings (low Night brightness / high Night darkness) the night curve sank the
    flashlight's beam, lamps and fires along with the moonlit dark. Now only the dark tones follow those
    sliders; bright light keeps its level. Test frame, darkest settings: lamp 0.06 -> 0.29 on screen,
    dark ground unchanged (0.00).
  - New: Night lights (default 1, 0-2): brightness of flashlights, lamps, headlights and fires at night.

Build 17 - vignette dragging / ghost box
  - The vignette dragged behind camera turns and left a lighter/darker box on screen (also the "box" in
    earlier clips). Cause: Viewpoint's TAA blends earlier frames AFTER Nocturn's pass, so it re-projects last
    frame's dark corners into the picture as if they were part of the world. A pack cannot run after TAA.
  - Vignette now defaults to 0 (off). With Viewpoint's TAA and motion blur off it can be turned back on
    without dragging (Nocturn's FXAA covers the anti-aliasing). Film grain has the same requirement.

Build 18 - bright sky at night
  - Some nights showed a bright blue-white daytime sky. Build 11's fix for the night "smoke" flipped Viewpoint's
    light direction at night on the assumption that it points at the moon; when it points at the sun (already
    below the horizon) the flip put the sun above the horizon and the night sky drew a day sky. Now the
    direction is only flipped when it is above the horizon, and at night the sun is always kept well below
    it. Tested both cases (light direction = moon above, = sun below): both give the night sky.

Build 19 - flickering trees, blue speckles
  - Thin branches, twigs and grass tips against the sky flickered. Viewpoint's depth is jittered every frame
    while its colour is already smoothed, so Nocturn's hard sky/scene switch flipped those pixels between
    Nocturn's sky and the tree. The switch is now soft (share of sky in the 3x3 neighbourhood), which also
    anti-aliases skylines. Simulated 1 px jitter: per-pixel flicker 28 -> 9 (day), 34 -> 12 (night).
  - Blue speckles near the horizon: Viewpoint's blue sky showing through distant canopies, and distant water
    mirroring Viewpoint's blue sky. Distant pixels that are plainly Viewpoint's sky now take Nocturn's sky,
    blue objects keep their colour only close up (Blue objects), and the water mirrors Nocturn's sky colour.

Build 20 - Eclipse (Mvdox "TAKE THIS ONE") look, fitted on before/after pairs
  - The day grade is now fitted on two before/after pairs of the same scene (Viewpoint default -> the Eclipse
    reference). Field/foreground statistics, Nocturn vs reference: median brightness 0.165/0.174 vs 0.170/0.176,
    brightest tenth 0.268/0.271 vs 0.275/0.262, saturation 0.57/0.53 vs 0.55/0.51, r/g 1.33/1.29 vs 1.32/1.28,
    b/g 0.59/0.64 vs 0.60/0.62. (Build 19 was about twice as bright in the highlights and less warm.)
  - Sky and haze colours re-measured on the pairs; fog over the land is a little darker and more amber than
    the sky, as in the reference.
  - New, from the reference profile's settings (Nocturn's own code - Eclipse is all-rights-reserved and none
    of its code is used): Sharpening (contrast-adaptive, 0.65), Highlight desaturation (film crosstalk, 0.28),
    Grain size (2 px), Fog nuance presets (natural / cold blue / horror green / extra amber / blood red /
    purple / cyan) with strength.
  - Lighter: god rays take 24 steps instead of 40. Nocturn stays a single look pass (+ water, + optional ink).
  - The reference uses a strong vignette (1.5) and film grain 2.5; Nocturn's Vignette stays at 0 by default
    because Viewpoint's TAA drags it - with TAA off, set Vignette to about 0.35 for the full reference look.

Build 21 - clouds and lighting matched to Eclipse 'TAKE THIS ONE' in game (same spot, side by side)
  - Clouds: a new two-layer overcast deck - big, soft masses with dark undersides and brighter breaks,
    converging with perspective, ragged detail, lit edges on the sun's side; the sun only shows as a dim
    brightening through thin cloud. Sky brightness spread (10/50/90%): 0.36 / 0.51 / 0.71 vs Eclipse
    0.41 / 0.50 / 0.75; sky colour (0.54, 0.51, 0.44) vs (0.53, 0.50, 0.43). (Build 20 was a flat beige haze
    with a yellow sun glow.) Cloud coverage still sets how much of the sky is covered.
  - Lighting: greens stay green - Eclipse keeps grass and leaves olive green, so Dead grass now defaults to 0
    (the warm cast of the TikTok pairs came from autumn foliage, not the grade). Less warm tint, more
    colour (Day colour 0.9), deeper shade in grass and under things, Sun halo 0.4. Still within ~0.02 of the
    TikTok before/after pairs on brightness.

Build 22 - dynamic clouds
  - The clouds now drift with the wind (a cloud mass crosses the view in about a minute at Cloud speed 1) and
    keep changing shape as they go (the warp that shapes them evolves on its own clock); the high layer moves
    faster than the low one. Night clouds drift at the same speed.
  - New: Cloud speed (0-3, default 1; 0 = still).
  - Cloud coverage is now calibrated on the field's long-run distribution: 0.55 covers about 55% of the sky on
    average (build 21 tended to close up completely over time). Coverage still comes and goes as weather.

Build 23 - volumetric clouds, colour
  - Clouds are now volumetric (new lib/nv_clouds.glsl): a short ray march through a cloud layer above the
    camera, built from 3D noise - soft masses with flat, dark bases and rounded tops, overlapping in depth with
    parallax, each step lit from the sun's direction (self-shadowing), bright edges and a forward glow towards
    the sun, plus a thin high veil layer behind them. They drift and evolve (Cloud speed). Sky brightness spread
    0.47 / 0.54 / 0.65 vs the Eclipse shot 0.41 / 0.50 / 0.65 (build 22: 0.56 / 0.75 / 0.85, too bright).
  - New: Cloud quality - 0 flat deck (cheapest), 1 volumetric 8 steps (default), 2 volumetric 12 steps.
  - Colour: ground less red and more saturated (Day colour 1.15, weaker warm cast), from the side-by-side shots.
  - IMPORTANT: saved settings override new defaults. If greens still look brown or the picture yellow, reset
    Nocturn's settings to default (or set Dead grass 0, Day colour 1.15, Sun halo 0.4).

Build 24 - colours and view distance (crossroads side-by-side with Eclipse)
  - View distance: the haze is about 6x thinner and starts at 40 m. Fields 150-300 m away stay clear and
    coloured; only the far treeline (~800 m) sinks into the haze, as in Eclipse. (Build 23 hazed the
    mid-distance field to 0.26 brightness / 0.30 saturation; Eclipse 0.37 / 0.52.)
  - Colour: more saturated by day (Day colour 1.3; Eclipse grass saturation 0.82 vs Nocturn 0.39), more
    contrast (1.15), road and lit surfaces brighter, shade in grass deeper.
  - Settings renamed so every player gets the new defaults instead of old saved values (old saves kept
    Dead grass 1 / Day colour 0.8, which is why grass stayed brown): Day colour, Grey-olive tint, Contrast,
    Dead grass, Dust haze, Haze start, Sun halo.

Build 25 - the vibe back, with colour
  - Build 24 chased the Eclipse side-by-sides too far and lost Nocturn's warm, moody grade. Restored: the warm
    amber split (warm shadows and highlights, build 20 strength), grass leaning gold-olive (Dead grass 0.35:
    alive, not brown), amber fog nuance (0.25), and a moodier haze (between builds 23 and 24: starts at 30 m,
    fields at 150 m lightly veiled, the far treeline gone into it).
  - Kept from builds 21-24: volumetric clouds, more colour than before (Day colour 1.15), more contrast,
    deeper shade in grass.
  - The changed settings are renamed again so the new defaults reach everyone: Day colour, Warm tone, Dead
    grass, Dust haze, Haze start, Fog nuance, Fog nuance strength.

Build 26 - sun and cloud layers
  - Layers: the flat, streaky high veil is gone; the second layer is now volumetric too - a thinner deck high
    above the main one, with larger, softer shapes that drift faster, so the two overlap with real depth. The
    main deck's bases are soft instead of cut flat (no hard line along the bottom of every cloud).
  - Sun: a small bright disc with a tight corona drawn behind the clouds, visible only through gaps; the
    clouds around it glow at their edges (forward scattering). The warm halo that used to be painted over the
    whole sky around the sun (and over the clouds) is gone from the sky - it stays only in the fog over the land.
  - God rays only come from a sun that is actually shining through: they fade when it is behind thick cloud.

Build 27 - the sun lights the clouds (no disc)
  - The sun disc from build 26 is gone. The sun is a soft, bright, diffuse glow behind the deck: it shines
    through thin cloud and is swallowed by thick cloud.
  - Much stronger forward scattering: cloud edges between you and the sun turn bright white (backlit), thick
    parts stay dark - the light has a clear direction instead of looking flat. More contrast between sunlit
    tops and shaded bases everywhere.

Build 28 - softer sun
  - The sun's glow behind the clouds and the backlit cloud edges are about half as strong as in build 27.
  - New: Sun through clouds (0-2, default 1) to set it to taste.

Build 29 - a little more sun
  - Sun through clouds default 1.35 (between builds 27 and 28).

Build 30 - slightly brighter
  - Day brightness default 1.0 (was 0.9): the scene by day is about 11% brighter; nights follow it by the
    same amount (Night brightness works on top). The sky, clouds and haze are 6% brighter.
  - Day brightness renamed so the new default reaches everyone.

Build 31 - playable nights
  - Night brightness default 0.85 (was 0.55) and Night darkness 1.0 (was 1.4): the dark, moonlit ground is
    readable again. Test night frame: ground median 0.035 -> 0.094 on screen, darkest tenth 0.011 -> 0.049;
    lamps and the flashlight keep their own level. The darker, moodier nights are still one slider away
    (Night brightness down, Night darkness up).
  - Both settings renamed so the new defaults reach everyone.

Build 32 - Comic look switch
  - New, at the top of the settings: Comic look (off by default). Layers a drawn comic-book look over Nocturn:
    the ink outlines (silhouettes, corners, folds, surface detail), pen hatching in the shadows (single strokes
    in shade, crossed in deep shade) and softly banded tones. All Nocturn's own code (redraw_beta is
    all-rights-reserved and none of it is used).
  - Settings: Outline width / darkness / detail / distance, Hatching, Hatching spacing, Tone bands.
  - The old separate Outlines switch is replaced by Comic look.

Build 33 - comic look vs grass
  - Grass, crops and leaves (marked as foliage by Viewpoint) no longer get full ink: every blade was an edge and
    fields turned into black mats. They get a faint line only - new Foliage outlines slider (default 0.12).
  - No hatching on busy geometry (grass, leaves, clutter), only on calm shaded surfaces.
  - Tone bands no longer push the darkest band to black.

Build 34 - licence
  - LICENSE.txt added: free to use and share, but always with the link to vocyn's Discord next to it.

Build 35 - car windows
  - Car windows in first person were grainy. Viewpoint draws close-up glass as a fine dither (every other
    pixel glass, the rest the world behind it) and smooths only its colour, not its depth; the haze, sky,
    night curve and sharpening read the depth per pixel and flipped between "glass" and "outside" pixel by
    pixel. That pattern is now detected (close to the camera only) and treated as one surface: the haze and
    sky of what is behind the glass, no sharpening on it. Third person and everything else are unchanged.

Build 36 - flicker in the distance
  - Outlines against the sky (roofs, poles, tree crowns, the distant tree line) flickered. Viewpoint smooths
    its colour over frames but moves its depth by a pixel every frame, and Nocturn decided "sky or object"
    at those outlines from the depth. At outlines the sky share is now read from the colour (steady), and
    the object's own colour is recovered from the antialiased edge. Measured on a jittered test skyline:
    95% fewer flickering pixels, the still picture unchanged.

Build 37 - nights and dusk
  - Dusk and storms: the day look stayed on (with its bright day sky) until the sun was 6 degrees under, while
    Viewpoint's own picture was already dark - a daylight sky over a pitch black road. Nocturn now measures how
    bright Viewpoint's picture really is; with the sun low, that darkness moves the sky and the ground towards
    night together, and the overcast darkens and cools with it.
  - Nights are lifted to a moonlit, playable level (cool teal-blue moonlight, deep navy sky, the moon and stars
    bright; lamps, headlights, fires and the flashlight keep their warm colour). The night used to be crushed to
    black. Night brightness (1 = this level) and Night shadows are new sliders - saved night settings reset once.
  - The day grade no longer pushes dim tones under zero, and dim days (low sun, dark overcast, interiors) get a
    gentle lift (up to 2.5x). A normal day is unchanged.
  - Exposure follows the scene: switching the flashlight on dims the surroundings a little (about a fifth).

Build 38 - performance
  - Build 37 made the final pass about 60% heavier (the scene-brightness reading re-read ~70 texels on every
    pixel). Now: 12 shared reads, one pass; the depth around each pixel is read once and shared by the window,
    skyline and sky-blend code; the camera matrix is inverted once instead of three times; no big arrays held
    in registers. Measured: build 37 +55%, build 38 about +20% over build 34. The look is unchanged.
  - New "Performance mode" switch at the top (off by default) for weaker graphics cards: flat cloud deck, no god
    rays, no soft glow, fewer water reflection steps, simpler skyline and window handling - about 40% cheaper
    than build 34.

Build 39 - night back to warm, frame rate
  - Night: back to build 36's warm, lamp-lit night (no teal moonlight), a touch brighter (~11%). Build 37's
    night exposure lift is gone - it was tuned on a guess of how dark Viewpoint's night is, and it also made
    the picture dim when the flashlight came on.
  - Kept from build 37: dusk and storms no longer show a daylight sky over a black road (sky and ground darken
    together), and dim days do not sink into black.
  - Frame rate: the cost build 37 added is gone (build 39 measures within a few percent of build 36).
    Performance mode (top of the options) halves Nocturn's cost for weaker cards.

Build 40 - fences and fog
  - Thin things in front of the sky or the fog (chain-link fences, wires, twigs) flickered. Two causes:
    the skyline matting took its sky/object colours from the jittering depth, which on wires this thin flips
    every frame - it now takes the purest sky and object colours in the 5x5 instead; and the haze was set per
    pixel from the depth, so a wire edge flipped between "3 m, clear" and "300 m, deep in the haze" - near
    objects over hazed distance now get the haze mixed from both distances by the share read from the colour.
    Measured on a jittered chain-link fence: in front of the sky 0.81% -> 0% flickering pixels, in front of
    fog 3.75% -> 0%. The still picture and the frame rate are unchanged.

Build 41 - no flicker on melee hits
  - The whole screen flickered on melee hits. Since build 37 Nocturn read the brightness of Viewpoint's picture
    at 12 points and set the dusk darkening and a low-sun lift from it - fresh every frame, so a swing, a hit
    flash or the camera kick crossing those points changed the brightness of the whole screen. That reading is
    gone: the dusk darkening (earlier in rain) and the evening lift now follow only the sun and the rain the
    game reports. Dusk still darkens sky and ground together; the frame rate is a little better.

Build 42 - brighter flashlight
  - Night lights now really brightens the flashlight, lamps, headlights and fires: above 1 the lit areas get
    brighter (2 = about twice, range up to 3), with a soft shoulder so a close beam does not burn out. Before,
    it only kept lights from sinking and did nearly nothing to a flashlight beam. Default 1 = unchanged.
  - INSTALL.txt corrected (the folder is Zomboid\viewpoint-shaderpacks).

Build 43 - power lines and twigs
  - Power lines, thin branches and other things thinner than a pixel were broken into dashes and flickered
    against the sky. They are only partly in Viewpoint's depth (the gaps move with its jitter every frame) but
    whole in its smoothed colour, and where the depth said "sky" Nocturn's sky was painted over them. Now the
    fine detail of Viewpoint's own sky is carried over by colour (whatever is darker than the sky within 3 px
    darkens Nocturn's sky by the same ratio), and thin things always go this way while thicker edges (roofs,
    poles) keep the edge matting - blended by a colour-based weight, never switched. Measured: power lines
    0.11% -> 0.01% flickering pixels, wires continuous; fence and skyline tests unchanged or better.

Build 44 - no dark dots in the sky
  - Build 43 printed dark dots/circles all over the night sky (and around raindrops by day). Its sky-detail
    step compared each sky pixel with the BRIGHTEST point within 3 px of Viewpoint's own sky, so every pixel
    next to one of Viewpoint's stars counted as "darker than the sky" and darkened Nocturn's sky in a ring.
    It now compares with the middle of the surrounding samples (a star or raindrop no longer counts as the sky)
    and only works by day and at dusk. Measured: night stars 22% -> 0% of sky pixels darkened, daytime specks
    3.9% -> 0%; the power-line fix is unchanged (wires continuous, no flicker).

Build 45 - lighter edge fixes, new switch
  - The edge fixes from builds 40-44 (fences, wires, branches, fog edges) read the pixels around each edge
    several times over: the skyline matting now reads them in 3 passes instead of 4, the fog matting in 2
    instead of 3. Same result (all flicker and dot tests unchanged), smaller shader.
  - New "Edge anti-flicker" switch at the top (on by default): turns off the window, skyline, fog-edge and
    sky-detail fixes for more FPS in busy scenes (about a quarter of Nocturn's cost there); edges against the
    sky then flicker more. Performance mode turns it off too.

Build 46 - tree tops no longer flicker
  - Tree crowns (and wires, roof lines) against the sky flickered even with Edge anti-flicker on, and not in
    Viewpoint's "vivid". Viewpoint's TAA leaves a faint frame-to-frame shimmer on high-contrast leaf edges that
    is invisible on its own; Nocturn's sharpening made it about 3.5x stronger. Edges against the sky are no
    longer sharpened (everything else is, as before). Measured with TAA-like shimmer: 0.78% -> 0.21%
    flickering pixels on tree crowns, the same as with sharpening off.

Build 47 - setup advice
  - Found with players: with Viewpoint's anti-aliasing on (TAA / TAA+), tree tops and other edges against the
    sky flicker; with it OFF they do not. README and INSTALL now say to set Anti-aliasing to Off (Nocturn's own
    FXAA does the edges). No shader changes.

Build 48 - no TAA
  - New option "Viewpoint anti-aliasing" (Off or SMAA, default Off): Nocturn now sets Viewpoint's anti-aliasing
    itself (pipeline.antialiasing), so TAA and TAA+ - which made trees and other edges against the sky
    flicker - can no longer be used with Nocturn. Nocturn's own FXAA still smooths the edges.

Build 49 - TAA removed from the anti-aliasing setting
  - Build 48 added a separate option, but the Anti-aliasing setting Nocturn inherits from vivid (default TAA+)
    was still there. Nocturn now replaces that setting itself: Off (Nocturn's FXAA, default), FXAA or SMAA - no
    TAA, no TAA+. If you had TAA+ saved from an earlier build and it still shows, set it to Off once.

Known limits
  - Viewpoint gives packs no moon phase: the moon is drawn full.
  - God rays need the sun on screen or near its edge (they fade out as it leaves the screen).
  - If the sky looks like Viewpoint's normal sky, the pack did not get the camera matrix: tell me.
