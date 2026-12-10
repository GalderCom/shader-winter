#ifndef NV_COMMON_GLSL
#define NV_COMMON_GLSL
#define PI 3.14159265
// Values stored in colortex0 are linear light * STORE_SCALE; final undoes it.
#define STORE_SCALE 0.5

float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3  hash33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }

float vnoise2(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1,0)), f.x), mix(hash12(i + vec2(0,1)), hash12(i + vec2(1,1)), f.x), f.y);
}
float vnoise3(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float a = mix(hash13(i), hash13(i + vec3(1,0,0)), f.x);
    float b = mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x);
    float c = mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x);
    float d = mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x);
    return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
float fbm2(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vnoise2(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float fbm3(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * vnoise3(p); p = p * 2.07 + 11.3; a *= 0.5; } return s; }

// --- Time of day, driven by sun elevation (sin of angle above horizon). Verified live in Viewpoint.
float dayFactor(float se)      { return smoothstep(-0.10, 0.25, se); }
float nightFactor(float se)    { return 1.0 - smoothstep(-0.25, -0.02, se); }
float twilightFactor(float se) { float x = (se - 0.02) / 0.14; return exp(-x * x); }
vec3  sunColor(float se)       { return mix(vec3(1.00, 0.42, 0.16), vec3(1.00, 0.95, 0.88), smoothstep(0.00, 0.35, se)); }
float moonPhaseLight(int phase){ float a = float(int(mod(float(phase + MOON_PHASE_OFFSET), 8.0))) / 8.0 * 2.0 * PI; return 0.05 + 0.95 * (0.5 + 0.5 * cos(a)); }
float moonPhaseAngle(int phase){ return float(int(mod(float(phase + MOON_PHASE_OFFSET), 8.0))) / 8.0 * 2.0 * PI; }

vec3 toLinear(vec3 c){ return pow(c, vec3(2.2)); }
#endif
