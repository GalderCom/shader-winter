#ifndef NV_CLOUDS_GLSL
#define NV_CLOUDS_GLSL
// Nocturn-vocyn: volumetric overcast (day sky).
//
// A small ray march through a cloud layer above the camera: soft cumulus masses with rounded tops and flat
// bases, built from 3D noise, so they have depth, overlap in layers and show parallax. Each step is lit from
// the sun's direction (one sample towards the sun -> self-shadowing): bases are dark, tops and the edges
// facing the sun are bright, and looking towards the sun the thin edges glow (forward scattering). Light is
// expressed relative to the haze colour behind, so the clouds always sit in Nocturn's grade.
// Everything is in sky directions only (the sky pixels), so the cost does not touch the rest of the scene.

#ifndef CLOUD_QUALITY
#define CLOUD_QUALITY 1
#endif

const float CL_BASE = 1.0;      // cloud base height (camera = 0)
const float CL_TOP  = 1.9;      // cloud tops

float clNoise(vec3 p, int oct){
    float s = 0.0, a = 0.5, n = 0.0;
    for (int i = 0; i < 4; i++){
        if (i >= oct) break;
        s += a * vnoise3(p); n += a;
        p = p * 2.13 + vec3(11.3, 5.1, 7.7);
        a *= 0.5;
    }
    return s / n;
}
// density 0..1 at a point of a layer (base..top), noise scale sc
float clDensity(vec3 p, float base, float top, float sc, vec2 wind, float morph, float cov, int oct){
    float h = (p.y - base) / (top - base);
    if (h <= 0.0 || h >= 1.0) return 0.0;
    vec3 q = vec3(p.x + wind.x, p.y * 0.8 + morph, p.z + wind.y) * sc;
    float n = clNoise(q, oct);
    // soft bases (no hard flat line), rounded tops: the shape thins towards the top
    float prof = smoothstep(0.0, 0.30, h) * (1.0 - smoothstep(0.35, 1.0, h));
    float thr = 0.50 - cov * 0.30;                    // Cloud coverage
    return clamp((n * (0.55 + 0.45 * prof) - thr) * 3.2, 0.0, 1.0) * smoothstep(0.0, 0.25, h);
}

// one volumetric layer, front to back into (T, acc)
void clMarch(vec3 d, float base, float top, float sc, float denMul, int steps, float cov, vec2 wind, float morph,
             int oct, vec3 sd, float phase, vec3 sunLight, vec3 ambient, float jit, inout float T, inout vec3 acc){
    float t0 = base / d.y, t1 = top / d.y;
    float len = min(t1 - t0, (top - base) * 3.3);    // near the horizon the path is long: cap it
    float ds = len / float(steps);
    for (int i = 0; i < 14; i++){
        if (i >= steps || T < 0.03) break;
        vec3 p = d * (t0 + (float(i) + jit) * ds);
        float den = clDensity(p, base, top, sc, wind, morph, cov, oct) * denMul;
        if (den > 0.01){
            float h = (p.y - base) / (top - base);
            float toSun = clDensity(p + sd * (top - base) * 0.25, base, top, sc, wind, morph, cov, oct) * denMul;
            float lit = exp(-toSun * 2.6) * (1.0 - exp(-den * 2.0) * 0.5);
            vec3 S = sunLight * lit * phase + ambient * (0.24 + 0.55 * h);
            float a = 1.0 - exp(-den * ds * 5.0);
            acc += T * a * S;
            T *= 1.0 - a;
        }
    }
}

// how much of the sun gets through the clouds (for god rays and the sun disc)
float cloudSunVisibility(vec3 s, float t, float rain){
    if (s.y <= 0.03) return 1.0;
    float cov = clamp(CLOUD_COVERAGE + 0.25 * rain, 0.0, 1.0);
    float ct = mod(t, 36000.0) * CLOUD_SPEED;
    vec2 wind = vec2(ct * 0.020, ct * 0.008);
    float morph = ct * 0.004;
    float T = 1.0;
    float t0 = CL_BASE / s.y, len = min((CL_TOP - CL_BASE) / s.y, 3.0), ds = len / 5.0;
    for (int i = 0; i < 5; i++){
        vec3 p = s * (t0 + (float(i) + 0.5) * ds);
        T *= exp(-clDensity(p, CL_BASE, CL_TOP, 0.85, wind, morph, cov, 2) * ds * 5.0);
    }
    return T;
}

// d: view direction (y up), s: sun direction, t: time (s), bg: linear haze/sky colour behind the clouds.
vec3 volumetricClouds(vec3 d, vec3 s, float t, vec3 bg, float rain){
    float day = smoothstep(-0.05, 0.12, s.y);
    float mu = dot(d, normalize(s));
    // the sun behind the deck: no disc - a soft, bright, diffuse glow that shines through thin cloud and is
    // swallowed by thick cloud (it sits behind the clouds and is dimmed by their transmittance)
    vec3 sunBg = bg * (1.0 + day * (1.0 - 0.7 * rain) * (pow(max(mu, 0.0), 60.0) * 1.1 + pow(max(mu, 0.0), 12.0) * 0.35
                                                          + pow(max(mu, 0.0), 3.0) * 0.08) * SUN_IN_CLOUDS);
    if (d.y <= 0.012) return sunBg;
    int stepsA = CLOUD_QUALITY >= 2 ? 14 : 10;
    int stepsB = CLOUD_QUALITY >= 2 ? 6 : 4;
    int oct    = CLOUD_QUALITY >= 2 ? 4 : 3;
    float cov = clamp(CLOUD_COVERAGE + 0.25 * rain, 0.0, 1.0);
    float ct = mod(t, 36000.0) * CLOUD_SPEED;
    vec2 wind = vec2(ct * 0.020, ct * 0.008);
    float morph = ct * 0.004;                         // the field also evolves in height: shapes boil slowly
    float jit = hash12(gl_FragCoord.xy * 1.37 + 0.5);

    vec3 sd = normalize(vec3(s.x, max(s.y, 0.08), s.z));  // low sun still lights the clouds from the side
    float mus = max(dot(d, sd), 0.0);
    float phase = 0.50 + (2.4 * pow(mus, 14.0) + 0.55 * pow(mus, 4.0)) * SUN_IN_CLOUDS;   // strong forward scattering: backlit edges turn white near the sun
    vec3 sunLight = bg * vec3(1.07, 1.03, 0.96) * 1.9 * mix(0.35, 1.0, day) * (1.0 - 0.6 * rain);
    vec3 ambient  = bg * vec3(0.95, 0.99, 1.06);

    float T = 1.0;
    vec3 acc = vec3(0.0);
    // low deck: big, dense cumulus masses
    clMarch(d, CL_BASE, CL_TOP, 0.85, 1.0, stepsA, cov, wind, morph, oct, sd, phase, sunLight, ambient, jit, T, acc);
    // high deck: a second, thinner volumetric layer far above, larger softer shapes, drifting faster
    clMarch(d, 2.7, 3.3, 0.45, 0.55, stepsB, cov * 0.85, wind * 1.6 + 40.0, morph * 1.3, oct, sd, phase,
            sunLight * 1.05, ambient * 1.08, fract(jit + 0.5), T, acc);
    vec3 col = sunBg * T + acc;
    // far clouds sink into the haze; near the horizon they flatten into it
    float farF = 1.0 - exp(-(CL_BASE / d.y) * 0.22);
    float hz = 1.0 - smoothstep(0.02, 0.20, d.y);
    return mix(col, bg, clamp(farF * 0.55 + hz, 0.0, 1.0));
}
#endif
