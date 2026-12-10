#version 330
// True Weathers pack: weather colour grade (final stage, on the finished picture after the tone curve,
// TAA and the base pack's own final passes).
//  - Storm: cooler, greyer, flatter, a little darker.
//  - Golden hour over wet ground: when the sun is low and breaks through after rain, warm highlights
//    and slightly richer colour.
//  - Rainy night: a cool blue cast in the shadows.
//  - Lightning: a brief cold white balance while the world is lit by a strike.
//  - Vignette that deepens in gloomy weather; optional fine grain in the dark.
// Everything is driven by True Weathers' state when the mod runs (uTW*), otherwise by Viewpoint's own
// rain and wetness, so the pack still grades without the mod.

in vec2 vUv;
uniform sampler2D uColor;
uniform vec2 uResolution;
uniform vec3 uSkySun;
uniform float uSunStrength, uNight, uRainStrength, uWet, uTime;
uniform float uTWStorm, uTWWetness, uTWRain, uTWFlash, uTWSinceRain, uTWActive, uTWBlizzard;
uniform vec4 uTWProfile;   // True Weathers 2.0 weather profile grade: saturation, contrast, warmth, strength
out vec4 fragColor;

#ifndef OPTION_GRADE_STRENGTH
#define OPTION_GRADE_STRENGTH 0.75
#endif
#ifndef OPTION_VIGNETTE
#define OPTION_VIGNETTE 1
#endif
#ifndef OPTION_FILM_GRAIN
#define OPTION_FILM_GRAIN 0
#endif

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 saturation(vec3 c, float s) { float l = dot(c, LUMA); return mix(vec3(l), c, s); }

void main() {
  vec3 c = texture(uColor, vUv).rgb;
  float k = OPTION_GRADE_STRENGTH;
  float rain = max(uRainStrength, uTWRain);
  float wet = max(uWet, uTWWetness);
  float storm = uTWActive > 0.5 ? uTWStorm : smoothstep(0.4, 1.0, rain) * 0.6;
  float l = dot(c, LUMA);

  // storm: cool, grey, flatter
  vec3 stormC = saturation(c, 1.0 - 0.45 * storm);
  stormC *= mix(vec3(1.0), vec3(0.97, 0.99, 1.03), storm);
  stormC = mix(stormC, vec3(l) * 0.5 + stormC * 0.5, 0.15 * storm);
  stormC *= 1.0 - 0.08 * storm;
  c = mix(c, stormC, k);

  // golden hour over wet ground: low sun, sun out, recently rained, no storm
  float low = smoothstep(0.0, 0.06, uSkySun.y) * (1.0 - smoothstep(0.25, 0.45, uSkySun.y));
  float sunOut = smoothstep(0.25, 0.6, uSunStrength) * (1.0 - storm);
  float afterRain = uTWActive > 0.5 ? clamp(wet * 1.5, 0.0, 1.0) * exp(-uTWSinceRain / 2.0) : clamp(wet * 1.5, 0.0, 1.0);
  float golden = low * sunOut * afterRain * (1.0 - rain);
  // the lighting already turns a low sun golden; the grade only adds the glow of wet ground after rain
  vec3 warm = c * vec3(1.04, 1.0, 0.94);
  warm = saturation(warm, 1.05);
  c = mix(c, warm, golden * smoothstep(0.02, 0.45, l) * k);

  // rainy night: cool shadows
  float rainyNight = uNight * clamp(rain * 1.5 + wet * 0.5, 0.0, 1.0);
  c = mix(c, c * vec3(0.9, 0.96, 1.08), rainyNight * (1.0 - smoothstep(0.05, 0.4, l)) * k);

  // weather profile (season, weather, hour) from True Weathers 2.0
  if (uTWProfile.w > 0.001) {
    float pw = uTWProfile.w * k / 0.75;           // full at the default grade strength
    vec3 g = saturation(c, uTWProfile.x);
    g = (g - 0.5) * uTWProfile.y + 0.5;
    g *= vec3(1.0 + uTWProfile.z, 1.0, 1.0 - uTWProfile.z);
    c = mix(c, max(g, vec3(0.0)), clamp(pw, 0.0, 1.0));
  }

  // severe blizzard: flat, cold, bright
  c = mix(c, saturation(c, 0.6) * vec3(0.97, 1.0, 1.05), clamp(uTWBlizzard, 0.0, 1.0) * 0.5 * k);

  // lightning: a moment of cold white balance
  c = mix(c, c * vec3(0.92, 0.97, 1.1), clamp(uTWFlash, 0.0, 1.0) * 0.6);

#if OPTION_VIGNETTE
  vec2 d = vUv - 0.5;
  d.x *= uResolution.x / max(uResolution.y, 1.0);
  float v = smoothstep(0.35, 0.95, length(d));
  c *= 1.0 - v * (0.12 + 0.18 * max(storm, uNight * 0.6)) * k;
#endif

#if OPTION_FILM_GRAIN
  float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  c += n * 0.035 * (1.0 - smoothstep(0.0, 0.35, l));
#endif

  fragColor = vec4(max(c, vec3(0.0)), 1.0);
}
