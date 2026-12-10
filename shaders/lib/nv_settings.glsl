#ifndef NV_SETTINGS_GLSL
#define NV_SETTINGS_GLSL
// Nocturn-vocyn (native Viewpoint pack) settings. In-game options (pack.properties) arrive as OPTION_* defines
// and override the defaults below.

// Performance mode: one switch for weaker graphics cards - the flat cloud deck instead of volumetric clouds, no
// god rays, no soft glow, fewer water reflection steps, and no skyline matting or window-glass detection.
#ifdef OPTION_PERFORMANCE_MODE
#define PERF_MODE OPTION_PERFORMANCE_MODE
#else
#define PERF_MODE 0
#endif
// Edge anti-flicker: the window-glass, skyline, fog-edge and sky-detail fixes (builds 35-44). The heaviest part
// of the pack on scenes full of fences, branches and wires; off = cheaper, edges against the sky flicker more.
#ifdef OPTION_EDGE_FIX
#define EDGE_FIX_OPT OPTION_EDGE_FIX
#else
#define EDGE_FIX_OPT 1
#endif
#if PERF_MODE
#define EDGE_FIX 0
#else
#define EDGE_FIX EDGE_FIX_OPT
#endif
#if PERF_MODE
#define DIFFUSION 0.0
#define CLOUD_QUALITY 0
#define GOD_RAYS 0.0
#define WATER_STEPS 12
#endif

#ifdef OPTION_LOOK_STRENGTH
#define LOOK_STRENGTH float(OPTION_LOOK_STRENGTH)
#endif
#ifdef OPTION_WARM_TONE
#define REF_TINT float(OPTION_WARM_TONE)
#endif
#ifdef OPTION_DAY_COLOUR
#define REF_SATURATION float(OPTION_DAY_COLOUR)
#endif
#ifdef OPTION_DAY_BRIGHTNESS
#define REF_BRIGHTNESS float(OPTION_DAY_BRIGHTNESS)
#endif
#ifdef OPTION_CONTRAST_AMOUNT
#define CONTRAST float(OPTION_CONTRAST_AMOUNT)
#endif
#ifdef OPTION_SUNSET_COLOR
#define SUNSET_COLOR float(OPTION_SUNSET_COLOR)
#endif
#ifdef OPTION_HAZE_AMOUNT
#define FOG_DENSITY float(OPTION_HAZE_AMOUNT)
#endif
#ifdef OPTION_NIGHT_LEVEL
#define NIGHT_LEVEL float(OPTION_NIGHT_LEVEL)
#endif
#ifdef OPTION_NIGHT_HAZE
#define NIGHT_HAZE float(OPTION_NIGHT_HAZE)
#endif
#ifdef OPTION_NIGHT_SATURATION
#define NIGHT_SATURATION float(OPTION_NIGHT_SATURATION)
#endif
#ifdef OPTION_CLOUD_COVERAGE
#define CLOUD_COVERAGE float(OPTION_CLOUD_COVERAGE)
#endif
#ifdef OPTION_CLOUD_DEFINITION
#define CLOUD_DEFINITION float(OPTION_CLOUD_DEFINITION)
#endif
#ifdef OPTION_NIGHT_CLOUDS
#define NIGHT_CLOUDS float(OPTION_NIGHT_CLOUDS)
#endif
#ifdef OPTION_STAR_BRIGHTNESS
#define STAR_BRIGHTNESS float(OPTION_STAR_BRIGHTNESS)
#endif
#ifdef OPTION_MILKY_WAY
#define MILKYWAY_INTENSITY float(OPTION_MILKY_WAY)
#endif
#ifdef OPTION_MOON_SIZE
#define MOON_SIZE float(OPTION_MOON_SIZE)
#endif
#ifdef OPTION_MOON_BRIGHTNESS
#define MOON_BRIGHTNESS float(OPTION_MOON_BRIGHTNESS)
#endif
#ifdef OPTION_BIRDS
#define BIRDS OPTION_BIRDS
#endif
#ifdef OPTION_BIRD_SIZE
#define BIRD_SIZE float(OPTION_BIRD_SIZE)
#endif
#ifdef OPTION_FILM_GRAIN
#define FILM_GRAIN float(OPTION_FILM_GRAIN)
#endif
#ifdef OPTION_VIGNETTE
#define VIGNETTE float(OPTION_VIGNETTE)
#endif
#ifdef OPTION_FXAA
#define NV_FXAA OPTION_FXAA
#else
#define NV_FXAA 1
#endif
#ifdef OPTION_FXAA_SUBPIXEL
#define FXAA_SUBPIXEL float(OPTION_FXAA_SUBPIXEL)
#endif
#ifdef OPTION_GRASS_GOLD
#define DEAD_GRASS float(OPTION_GRASS_GOLD)
#else
#define DEAD_GRASS 0.35
#endif
#ifdef OPTION_SHADOW_DEPTH
#define SHADOW_DEPTH float(OPTION_SHADOW_DEPTH)
#else
#define SHADOW_DEPTH 1.6
#endif
#ifdef OPTION_CHROMA
#define CHROMA float(OPTION_CHROMA)
#else
#define CHROMA 1.0
#endif
#ifndef DIFFUSION
#ifdef OPTION_DIFFUSION
#define DIFFUSION float(OPTION_DIFFUSION)
#else
#define DIFFUSION 0.3
#endif
#endif
#ifndef CLOUD_QUALITY
#ifdef OPTION_CLOUD_QUALITY
#define CLOUD_QUALITY OPTION_CLOUD_QUALITY
#else
#define CLOUD_QUALITY 1
#endif
#endif
#ifdef OPTION_SUN_THROUGH_CLOUDS
#define SUN_IN_CLOUDS float(OPTION_SUN_THROUGH_CLOUDS)
#else
#define SUN_IN_CLOUDS 1.35
#endif
#ifdef OPTION_CLOUD_SPEED
#define CLOUD_SPEED float(OPTION_CLOUD_SPEED)
#else
#define CLOUD_SPEED 1.0
#endif
#ifdef OPTION_SHARPEN
#define SHARPEN float(OPTION_SHARPEN)
#else
#define SHARPEN 0.65
#endif
#ifdef OPTION_HIGHLIGHT_DESAT
#define HIGHLIGHT_DESAT float(OPTION_HIGHLIGHT_DESAT)
#else
#define HIGHLIGHT_DESAT 0.28
#endif
#ifdef OPTION_FOG_NUANCE
#define FOG_TINT OPTION_FOG_NUANCE
#else
#define FOG_TINT 3
#endif
#ifdef OPTION_FOG_NUANCE_STRENGTH
#define FOG_TINT_STRENGTH float(OPTION_FOG_NUANCE_STRENGTH)
#else
#define FOG_TINT_STRENGTH 0.25
#endif
#ifdef OPTION_GRAIN_SIZE
#define GRAIN_SIZE float(OPTION_GRAIN_SIZE)
#else
#define GRAIN_SIZE 2.0
#endif
#ifdef OPTION_COMIC_LOOK
#define COMIC_LOOK OPTION_COMIC_LOOK
#else
#define COMIC_LOOK 0
#endif
#ifdef OPTION_FOLIAGE_INK
#define FOLIAGE_INK float(OPTION_FOLIAGE_INK)
#else
#define FOLIAGE_INK 0.12
#endif
#ifdef OPTION_HATCHING
#define HATCHING float(OPTION_HATCHING)
#else
#define HATCHING 0.6
#endif
#ifdef OPTION_HATCHING_SIZE
#define HATCHING_SIZE float(OPTION_HATCHING_SIZE)
#else
#define HATCHING_SIZE 5.0
#endif
#ifdef OPTION_COMIC_BANDS
#define COMIC_BANDS float(OPTION_COMIC_BANDS)
#else
#define COMIC_BANDS 0.35
#endif
#ifdef OPTION_OUTLINE_WIDTH
#define OUTLINE_WIDTH float(OPTION_OUTLINE_WIDTH)
#else
#define OUTLINE_WIDTH 1.0
#endif
#ifdef OPTION_OUTLINE_STRENGTH
#define OUTLINE_STRENGTH float(OPTION_OUTLINE_STRENGTH)
#else
#define OUTLINE_STRENGTH 0.8
#endif
#ifdef OPTION_OUTLINE_DETAIL
#define OUTLINE_DETAIL float(OPTION_OUTLINE_DETAIL)
#else
#define OUTLINE_DETAIL 0.5
#endif
#ifdef OPTION_OUTLINE_DISTANCE
#define OUTLINE_DISTANCE float(OPTION_OUTLINE_DISTANCE)
#else
#define OUTLINE_DISTANCE 60.0
#endif
#ifdef OPTION_SATURATION_ALL
#define OVERALL_SAT float(OPTION_SATURATION_ALL)
#else
#define OVERALL_SAT 1.0
#endif
#ifdef OPTION_COLOR_R
#define COLOR_R float(OPTION_COLOR_R)
#else
#define COLOR_R 1.0
#endif
#ifdef OPTION_COLOR_G
#define COLOR_G float(OPTION_COLOR_G)
#else
#define COLOR_G 1.0
#endif
#ifdef OPTION_COLOR_B
#define COLOR_B float(OPTION_COLOR_B)
#else
#define COLOR_B 1.0
#endif
#ifdef OPTION_WATER_REFLECT
#define WATER_REFLECT float(OPTION_WATER_REFLECT)
#else
#define WATER_REFLECT 1.0
#endif
#ifdef OPTION_WATER_MURK
#define WATER_MURK float(OPTION_WATER_MURK)
#else
#define WATER_MURK 0.75
#endif
#ifdef OPTION_WATER_RIPPLE
#define WATER_RIPPLE float(OPTION_WATER_RIPPLE)
#else
#define WATER_RIPPLE 1.0
#endif
#ifndef WATER_STEPS
#ifdef OPTION_WATER_STEPS
#define WATER_STEPS int(OPTION_WATER_STEPS)
#else
#define WATER_STEPS 32
#endif
#endif
#ifdef OPTION_HAZE_BEGINS
#define FOG_START float(OPTION_HAZE_BEGINS)
#else
#define FOG_START 30.0
#endif
#ifdef OPTION_KEEP_BLUES
#define KEEP_BLUES float(OPTION_KEEP_BLUES)
#else
#define KEEP_BLUES 1.0
#endif
#ifdef OPTION_NIGHT_LIGHTS
#define NIGHT_LIGHTS float(OPTION_NIGHT_LIGHTS)
#else
#define NIGHT_LIGHTS 1.0
#endif
#ifdef OPTION_NIGHT_SHADE
#define NIGHT_SHADOWS float(OPTION_NIGHT_SHADE)
#else
#define NIGHT_SHADOWS 1.0
#endif
#ifndef GOD_RAYS
#ifdef OPTION_GOD_RAYS
#define GOD_RAYS float(OPTION_GOD_RAYS)
#else
#define GOD_RAYS 1.0
#endif
#endif
#ifdef OPTION_HAZE_SUN_GLOW
#define SUN_HALO float(OPTION_HAZE_SUN_GLOW)
#else
#define SUN_HALO 0.4
#endif
#ifdef OPTION_NOCTURN_SKY
#define NV_SKY OPTION_NOCTURN_SKY
#else
#define NV_SKY 1
#endif
#ifndef LOOK_STRENGTH
#define LOOK_STRENGTH 1.0
#endif

#ifndef EXPOSURE
#define EXPOSURE 1.00
#endif
#ifndef SUN_INTENSITY
#define SUN_INTENSITY 1.00
#endif
#ifndef AMBIENT_INTENSITY
#define AMBIENT_INTENSITY 1.00
#endif
#ifndef NIGHT_BRIGHTNESS
#define NIGHT_BRIGHTNESS 1.00
#endif
#ifndef NIGHT_LEVEL
#define NIGHT_LEVEL 1.0
#endif
#ifndef NIGHT_HAZE
#define NIGHT_HAZE 0.65
#endif
#ifndef NIGHT_SATURATION
#define NIGHT_SATURATION 0.55
#endif
#ifndef NIGHT_VISION
#define NIGHT_VISION 1.00
#endif
#ifndef BLOCKLIGHT_INTENSITY
#define BLOCKLIGHT_INTENSITY 1.00
#endif
#ifndef GRADE_PRESET
#define GRADE_PRESET 2
#endif
#ifndef REF_TINT
#define REF_TINT 1.00
#endif
#ifndef REF_SATURATION
#define REF_SATURATION 1.15
#endif
#ifndef FILM_GRAIN
#define FILM_GRAIN 2
#endif
#ifndef DOF
#define DOF
#endif
#ifndef DOF_STRENGTH
#define DOF_STRENGTH 1.00
#endif
#ifndef LENS_SOFTNESS
#define LENS_SOFTNESS 0.50
#endif
#ifndef BLOOM_INTENSITY
#define BLOOM_INTENSITY 1.00
#endif
#ifndef SUNSET_COLOR
#define SUNSET_COLOR 1.00
#endif
#ifndef REF_BRIGHTNESS
#define REF_BRIGHTNESS 1.00
#endif
#ifndef SATURATION
#define SATURATION 1.00
#endif
#ifndef CONTRAST
#define CONTRAST 1.15
#endif
#ifndef WARMTH
#define WARMTH 0.00
#endif
#ifndef VIGNETTE
#define VIGNETTE 0.0
#endif
#ifndef SEPIA
#define SEPIA 1.00
#endif
#ifndef OVERCAST
#define OVERCAST 0.55
#endif
#ifndef FOG_DENSITY
#define FOG_DENSITY 1.0
#endif
#ifndef NIGHT_FOG
#define NIGHT_FOG 1.00
#endif
#ifndef NIGHT_FOG_HEIGHT
#define NIGHT_FOG_HEIGHT 1.50
#endif
#ifndef FOG_ENGINE_TINT
#define FOG_ENGINE_TINT 0.00
#endif
#ifndef CLOUDS
#define CLOUDS
#endif
#ifndef CLOUD_COVERAGE
#define CLOUD_COVERAGE 0.55
#endif
#ifndef SUN_THROUGH_CLOUDS
#define SUN_THROUGH_CLOUDS 1.00
#endif
#ifndef NIGHT_CLOUDS
#define NIGHT_CLOUDS 0.75
#endif
#ifndef CLOUD_STYLE
#define CLOUD_STYLE 0
#endif
#ifndef CLOUD_DEFINITION
#define CLOUD_DEFINITION 1.00
#endif
#ifndef STAR_DENSITY
#define STAR_DENSITY 1.00
#endif
#ifndef STAR_BRIGHTNESS
#define STAR_BRIGHTNESS 1.00
#endif
#ifndef TWINKLE
#define TWINKLE 0.35
#endif
#ifndef MILKYWAY_INTENSITY
#define MILKYWAY_INTENSITY 1.00
#endif
#ifndef MOON_STYLE
#define MOON_STYLE 3
#endif
#ifndef MOON_PIXELS
#define MOON_PIXELS 64
#endif
#ifndef MOON_SIZE
#define MOON_SIZE 1.00
#endif
#ifndef MOON_CRATER_DEPTH
#define MOON_CRATER_DEPTH 1.00
#endif
#ifndef MOON_BRIGHTNESS
#define MOON_BRIGHTNESS 1.00
#endif
#ifndef MOON_PHASE_OFFSET
#define MOON_PHASE_OFFSET 0
#endif
#ifndef WATER_REFLECTIVITY
#define WATER_REFLECTIVITY 1.00
#endif
#ifndef WAVE_STRENGTH
#define WAVE_STRENGTH 0.50
#endif
#ifndef WATER_SSR
#define WATER_SSR
#endif
#ifndef WATER_SUN_GLINT
#define WATER_SUN_GLINT 1.00
#endif
#ifndef WATER_TEXTURE_MIX
#define WATER_TEXTURE_MIX 0.15
#endif
#ifndef WATER_MIN_REFLECTION
#define WATER_MIN_REFLECTION 0.12
#endif
#ifndef GODRAYS
#define GODRAYS
#endif
#ifndef GODRAYS_INTENSITY
#define GODRAYS_INTENSITY 1.00
#endif
#ifndef MOON_GODRAYS
#define MOON_GODRAYS 1.00
#endif
#ifndef GODRAYS_SOFTNESS
#define GODRAYS_SOFTNESS 1.00
#endif
#ifndef GODRAYS_SAMPLES
#define GODRAYS_SAMPLES 24
#endif
#ifndef SHADOWS
#define SHADOWS
#endif
#ifndef SKY_SUN_CUTOFF
#define SKY_SUN_CUTOFF 0.97
#endif
#ifndef SHADOW_SUN_HEIGHT
#define SHADOW_SUN_HEIGHT 50
#endif
#ifndef SPRITE_SHADOW_TOLERANCE
#define SPRITE_SHADOW_TOLERANCE 1.20
#endif
#ifndef SHADOW_SOFTNESS
#define SHADOW_SOFTNESS 1.00
#endif
#ifndef SHADOW_BIAS
#define SHADOW_BIAS 1.00
#endif
#ifndef SHADOW_NORMAL_OFFSET
#define SHADOW_NORMAL_OFFSET 1.00
#endif
#ifndef SHADOW_BOUNCE
#define SHADOW_BOUNCE 0.08
#endif
#ifndef SHADOW_STRENGTH
#define SHADOW_STRENGTH 1.00
#endif
#ifndef RAIN_SENSITIVITY
#define RAIN_SENSITIVITY 1.00
#endif
#ifndef RAIN_STREAK_OPACITY
#define RAIN_STREAK_OPACITY 0.45
#endif
#ifndef RAIN_DARKEN
#define RAIN_DARKEN 1.00
#endif
#ifndef RAIN_FOG
#define RAIN_FOG 1.00
#endif
#ifndef WET_SURFACES
#define WET_SURFACES
#endif
#ifndef PUDDLES
#define PUDDLES 0.50
#endif
#ifndef PUDDLE_DRY_TIME
#define PUDDLE_DRY_TIME 8
#endif
#ifndef WET_SHEEN
#define WET_SHEEN 0.35
#endif
#ifndef WET_DARKEN
#define WET_DARKEN 0.50
#endif
#ifndef RAIN_FORCE
#define RAIN_FORCE 0.00
#endif
#ifndef BIRDS
#define BIRDS 2
#endif
#ifndef BIRD_SIZE
#define BIRD_SIZE 1.00
#endif
#ifndef FXAA
#define FXAA
#endif
#ifndef FXAA_SUBPIXEL
#define FXAA_SUBPIXEL 0.75
#endif
#ifndef PACK_VERSION
#define PACK_VERSION 0.46
#endif
#ifndef DEBUG_VIEW
#define DEBUG_VIEW 0
#endif
#endif
