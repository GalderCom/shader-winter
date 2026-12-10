#version 330
// Nocturn-vocyn: water (composite stage, before Viewpoint's fog and tone curve, so the water is fogged and graded
// like everything else).
//
// Viewpoint marks water in the albedo alpha (0.75). Pools, ponds and rivers become still, murky, dark water
// that mirrors what is around it: the screen is ray-marched along the reflected view ray, so houses, trees and
// fences stand in it; rays that leave the screen take the sky's colour in that direction. A faint wind ruffle
// is always there; rain adds expanding rings. Everything that is not water returns at once.

in vec2 vUv;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform sampler2D uNormal;
uniform sampler2D uLight;
uniform sampler2D uAlbedo;
uniform mat4 uViewProjection;
uniform vec3 uHorizon, uZenith, uSunDir, uSunColor;
uniform vec3 uSceneOrigin;
uniform float uSunStrength, uRainStrength, uTime;
out vec4 fragColor;

#include "lib/nv_settings.glsl"

float wh21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }
float wNoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(wh21(i), wh21(i + vec2(1.0, 0.0)), u.x), mix(wh21(i + vec2(0.0, 1.0)), wh21(i + vec2(1.0, 1.0)), u.x), u.y);
}
// rain on the surface: expanding rings in a jittered grid; returns the slope (x, z) they add
vec2 rainRings(vec2 w, float rain){
    vec2 slope = vec2(0.0);
    for (int k = 0; k < 3; k++){
        vec2 g = w * (2.4 + 1.5 * float(k)) + float(k) * 17.3;
        vec2 id = floor(g), f = fract(g) - 0.5;
        float seed = wh21(id + float(k) * 7.1);
        if (seed > rain * 0.95 + 0.03) continue;
        vec2 c = (vec2(wh21(id + 3.7), wh21(id + 9.2)) - 0.5) * 0.5;
        float life = fract(uTime * (0.8 + 0.6 * seed) + seed * 13.0);
        vec2 d = f - c;
        float r = length(d), ring = life * 0.45;
        float x = (r - ring) * 24.0;
        float wave = exp(-x * x) * (1.0 - life);
        slope += (r > 1e-4 ? d / r : vec2(0.0)) * wave;
    }
    return slope * 0.30;
}
vec3 skyAlong(vec3 r){
    float up = clamp(r.y, 0.0, 1.0);
    vec3 sky = mix(uHorizon, uZenith, sqrt(up));
    // Viewpoint's sky is blue; Nocturn paints its own warm grey dust sky over it, so the water mirrors that:
    // Viewpoint's brightness, Nocturn's colour (otherwise distant ponds showed blue speckles)
    sky = vec3(dot(sky, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.06, 1.0, 0.86);
    return sky + uSunColor * uSunStrength * pow(max(dot(r, uSunDir), 0.0), 300.0) * 3.0;
}

void main(){
    vec4 base = texture(uColor, vUv);
    fragColor = base;
    float depth = texture(uDepth, vUv).r;
    mat4 iVP = inverse(uViewProjection);
    vec2 ndc = vUv * 2.0 - 1.0;
    vec4 ph = iVP * vec4(ndc, min(depth, 0.9999) * 2.0 - 1.0, 1.0);
    vec3 P = ph.xyz / ph.w;
    vec2 world = -(P.xz + uSceneOrigin.xz);
    float foot = length(fwidth(world));                     // metres under this pixel (before any return)
    if (depth >= 1.0) return;
    float material = texture(uAlbedo, vUv).a;
    if (abs(material - 0.75) >= 0.05) return;               // not water
    vec3 nrm = texture(uNormal, vUv).xyz;
    if (nrm.y < 0.6) return;                                // the water's surface, not its walls

    vec4 e4 = iVP * vec4(0.0, 0.0, -1.0, 1.0);
    vec3 eye = e4.xyz / e4.w;                               // the camera (near plane centre)
    vec3 V = normalize(P - eye);
    float dist = distance(P, eye);
    vec4 iRow3 = vec4(iVP[0][3], iVP[1][3], iVP[2][3], iVP[3][3]);   // clip w = 1 / dot(iRow3, ndc)

    // surface: a slow wind ruffle, plus rain rings when it rains; fades out before it would shimmer
    float rain = clamp(uRainStrength, 0.0, 1.0);
    float near = 1.0 - smoothstep(0.12, 0.45, foot * 4.0);
    vec2 wind = world * 1.7 + vec2(uTime * 0.21, uTime * 0.13);
    vec2 slope = (vec2(wNoise(wind), wNoise(wind * 1.31 + 7.7)) - 0.5) * 0.045 * WATER_RIPPLE;
    slope += (vec2(wNoise(world * 5.3 - uTime * 0.37), wNoise(world * 5.3 + 3.1 + uTime * 0.29)) - 0.5) * 0.02 * WATER_RIPPLE * near;
    if (rain > 0.01) slope += rainRings(world, rain) * near;
    vec3 N = normalize(vec3(slope.x, 1.0, slope.y));

    vec3 R = reflect(V, N);
    if (R.y <= 0.0) R.y = 0.02;
    float cosv = clamp(dot(-V, N), 0.0, 1.0);
    float fresnel = 0.02 + 0.98 * pow(1.0 - cosv, 5.0);

    // march the reflected ray through the depth buffer
    vec3 hitColor;
    bool hit = false;
    vec2 hitUv = vec2(0.0);
    float t = 0.05 + dist * 0.004;
    float stepLen = 0.15 + dist * 0.010;
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * floor(fract(uTime * 0.5) * 64.0), vec2(0.06711056, 0.00583715))));
    t += stepLen * jitter;
    for (int i = 0; i < WATER_STEPS; i++){
        vec3 Q = P + R * t;
        vec4 c = uViewProjection * vec4(Q, 1.0);
        if (c.w <= 0.05) break;
        vec2 q = c.xy / c.w * 0.5 + 0.5;
        if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) break;
        float sd = texture(uDepth, q).r;
        if (sd < 1.0){
            float sceneW = 1.0 / dot(iRow3, vec4(q * 2.0 - 1.0, sd * 2.0 - 1.0, 1.0));
            float thick = max(0.35 + t * 0.08, stepLen * 1.6);    // at least one step deep: thin walls are not skipped
            if (c.w > sceneW + 0.02 && c.w - sceneW < thick){
                float a = t - stepLen, b = t;
                for (int k = 0; k < 4; k++){
                    float m = 0.5 * (a + b);
                    vec4 cm = uViewProjection * vec4(P + R * m, 1.0);
                    vec2 qm = cm.xy / cm.w * 0.5 + 0.5;
                    float dm = texture(uDepth, qm).r;
                    float wm = 1.0 / dot(iRow3, vec4(qm * 2.0 - 1.0, dm * 2.0 - 1.0, 1.0));
                    if (cm.w > wm + 0.02) b = m; else a = m;
                }
                vec4 cb = uViewProjection * vec4(P + R * b, 1.0);
                hitUv = cb.xy / cb.w * 0.5 + 0.5;
                hit = true;
                break;
            }
        }
        t += stepLen;
        stepLen *= 1.15;
    }
    vec3 skyCol = skyAlong(R);
    if (hit){
        vec2 ed = min(hitUv, 1.0 - hitUv);
        float edge = smoothstep(0.0, 0.08, min(ed.x, ed.y));
        hitColor = mix(skyCol, texture(uColor, hitUv).rgb, edge);
    } else {
        // off the screen: the sky in that direction, or what the screen shows far along the ray
        vec4 cf = uViewProjection * vec4(P + R * 300.0, 1.0);
        vec2 qf = cf.xy / cf.w * 0.5 + 0.5;
        bool onScreen = cf.w > 0.0 && all(greaterThan(qf, vec2(0.0))) && all(lessThan(qf, vec2(1.0)));
        hitColor = onScreen && texture(uDepth, qf).r >= 1.0 ? texture(uColor, qf).rgb : skyCol;
    }

    // the water body: dark, murky, a little green-brown (pool tiles and painted bottoms no longer show through)
    float lb = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 body = mix(base.rgb, vec3(lb) * vec3(0.78, 0.86, 0.74), 0.85) * mix(1.0, 0.22, WATER_MURK);
    // reflection: physical Fresnel, a bit more for the dust film on still water, dimmed by the dirty water
    float strength = clamp((fresnel * 1.6 + 0.05) * WATER_REFLECT, 0.0, 0.9);
    vec3 refl = hitColor * 0.85;
    fragColor = vec4(mix(body, refl, strength), base.a);
}
