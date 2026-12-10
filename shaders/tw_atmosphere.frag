#version 330
// True Weathers pack: storm sky and rain glow (composite stage, HDR, before Viewpoint's fog and tone
// curve).
//  - Storm sky: under a storm the open sky darkens and loses colour; the worst storms tint it the
//    sickly green of a Kentucky severe-weather sky. Only sky pixels (no near or far geometry).
//  - Rain glow: falling rain and wet air scatter lamp and headlight light into a soft glow, using
//    Viewpoint's own bloom chain, scaled by how hard it rains.

in vec2 vUv;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform sampler2D uFarDepth;
uniform sampler2D uBloom;
uniform vec2 uFarRange;        // Viewpoint's far world: near and far distance, x = 0 when it was not drawn this frame
uniform float uRainStrength, uSnowStrength, uNight;
uniform float uTWStorm, uTWClass, uTWRain, uTWHaze, uTWFlash;
out vec4 fragColor;

#ifndef OPTION_RAIN_GLOW
#define OPTION_RAIN_GLOW 1
#endif
#ifndef OPTION_STORM_SKY
#define OPTION_STORM_SKY 1
#endif

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

void main() {
  vec3 c = texture(uColor, vUv).rgb;
  float rain = max(uRainStrength, uTWRain);

#if OPTION_STORM_SKY
  // the far depth holds the last frame the far world was drawn: only read while it was (as Viewpoint does)
  if (uTWStorm > 0.01 && texture(uDepth, vUv).r >= 1.0 && (uFarRange.x <= 0.0 || texture(uFarDepth, vUv).r >= 1.0)) {
    float s = uTWStorm;
    float l = dot(c, LUMA);
    vec3 grey = vec3(l) * vec3(0.93, 0.96, 1.02);
    c = mix(c, grey, 0.45 * s) * (1.0 - 0.38 * s);
    float severe = smoothstep(5.2, 6.0, uTWClass) * (1.0 - uNight);
    c *= mix(vec3(1.0), vec3(0.86, 1.0, 0.84), 0.55 * severe);
    c += vec3(0.75, 0.8, 1.0) * l * uTWFlash * 0.6;              // the sky glows through a near strike
  }
#endif

#if OPTION_RAIN_GLOW && PIPELINE_BLOOM
  // Viewpoint's bloom chain is only drawn while its bloom is on (the pipeline's BLOOM knob)
  float wetAir = clamp(rain * 0.8 + uTWHaze * 0.4 + uSnowStrength * 0.3, 0.0, 1.0);
  if (wetAir > 0.01) {
    vec3 glow = texture(uBloom, vUv).rgb * 0.2;                    // Viewpoint's bloom, its levels summed
    c += glow * wetAir * mix(0.35, 0.8, uNight);
  }
#endif

  fragColor = vec4(max(c, vec3(0.0)), 1.0);
}
