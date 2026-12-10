#version 330
// Nocturn-vocyn (native Viewpoint pack): the look, on top of Viewpoint's own renderer.
//
// Viewpoint does all the shading: sun and moon shadows, lamps, ambient occlusion, bounce light, volumetric
// light, rain, wet ground and puddles. This pass runs on the finished picture (after Viewpoint's tone curve)
// and gives it Nocturn's look:
//   - the sky: overcast dust deck by day, stars, Milky Way and the photo moon at night, bird flocks;
//   - by day the grey-olive, drained reference grade with distance haze in the colour of the sky;
//   - at night colour drained and a dusty haze over the distance, like the day's atmosphere;
//   - mild contrast, vignette, film grain that fades out in the dark.
// Everything is measured in display terms, so it holds whatever exposure Viewpoint picked.

in vec2 vUv;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform sampler2D uFarDepth;
uniform vec2  uResolution;
uniform vec3  uSkySun;          // direction to the sun (render space, y up)
uniform vec3  uSunDir;          // direction of the direct light (fallback)
uniform float uSunStrength, uNight, uRainStrength, uWet, uTime;
uniform mat4  uViewProjection;
out vec4 fragColor;

#include "lib/nv_settings.glsl"
#include "lib/nv_common.glsl"
#include "lib/nv_sky.glsl"
#include "lib/nv_clouds.glsl"
#include "lib/nv_birds.glsl"

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const int  MOON_PHASE = 0;      // Viewpoint gives no moon phase to packs: full moon (MOON_PHASE_OFFSET shifts it)

float gRain = 0.0;
float gFarW = 0.0;
float gSkyNoHalo = 0.0;           // 1 while drawing the sky behind volumetric clouds (the sun is drawn there)                // 0 near .. 1 far away (blue objects only keep their colour close up)
vec3  gS    = vec3(0.0, 1.0, 0.0);

vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float refWeight(float se){ return smoothstep(-0.30, -0.10, se); }

// The depth around this pixel, read ONCE and shared by the window-glass, skyline and sky-blend code (each used
// to read it again): the 3x3 and the 2-pixel cross, exact texels.
float gNz[9];     // depth of the 3x3 (k: x = k%3-1, y = k/3-1)
float gNs[9];     // 1 = sky
float gXs[4];     // sky at (+2,0) (-2,0) (0,+2) (0,-2)
float gXz[4];     // depth there
ivec2 gDp, gDsz;
void fetchNeighbourhood(){
    gDsz = textureSize(uDepth, 0);
    gDp = clamp(ivec2(vUv * vec2(gDsz)), ivec2(0), gDsz - 1);
    for (int k = 0; k < 9; k++){
        ivec2 t = clamp(gDp + ivec2(k % 3 - 1, k / 3 - 1), ivec2(0), gDsz - 1);
        float z = texelFetch(uDepth, t, 0).r;
        gNz[k] = z;
        gNs[k] = (z >= 1.0 && texelFetch(uFarDepth, t, 0).r >= 1.0) ? 1.0 : 0.0;
    }
    for (int k = 0; k < 4; k++){
        ivec2 o = ivec2(k == 0 ? 2 : (k == 1 ? -2 : 0), k == 2 ? 2 : (k == 3 ? -2 : 0));
        ivec2 t = clamp(gDp + o, ivec2(0), gDsz - 1);
        float z = texelFetch(uDepth, t, 0).r;
        gXz[k] = z;
        gXs[k] = (z >= 1.0 && texelFetch(uFarDepth, t, 0).r >= 1.0) ? 1.0 : 0.0;
    }
}
vec2 nbUv(int k){ return (vec2(clamp(gDp + ivec2(k % 3 - 1, k / 3 - 1), ivec2(0), gDsz - 1)) + 0.5) / vec2(gDsz); }

// ---- reference haze and sky (display-linear values fitted to the reference shots) ----
// Fog nuance: a colour cast on the haze and fog only (the scene keeps its colours), brightness kept.
vec3 fogNuance(vec3 h){
#if FOG_TINT > 0
    vec3 t = FOG_TINT == 1 ? vec3(0.80, 0.93, 1.18) :       // cold blue
             FOG_TINT == 2 ? vec3(0.86, 1.10, 0.80) :       // horror green
             FOG_TINT == 3 ? vec3(1.20, 1.00, 0.70) :       // amber
             FOG_TINT == 4 ? vec3(1.30, 0.84, 0.78) :       // blood red
             FOG_TINT == 5 ? vec3(1.08, 0.86, 1.18) :       // purple
                             vec3(0.80, 1.06, 1.12);        // cyan
    float l = dot(h, LUMA);
    vec3 th = h * t;
    th *= l / max(dot(th, LUMA), 1e-4);
    return max(mix(h, th, FOG_TINT_STRENGTH), 0.0);
#else
    return h;
#endif
}
vec3 refHaze(vec3 dW){
    float up = smoothstep(0.0, 0.55, max(dW.y, 0.0));
    vec3 h = mix(vec3(0.590, 0.560, 0.470), vec3(0.535, 0.505, 0.425), up) * 1.06;   // Eclipse 'TAKE THIS ONE' in game (overcast), +6% (build 30)
    float se = gS.y;
    float sunsetW = (1.0 - smoothstep(0.05, 0.30, se)) * SUNSET_COLOR;
    vec2 dh = normalize(dW.xz + 1e-5), sh = normalize(gS.xz + 1e-5);
    float side = clamp(0.5 + 0.5 * dot(dh, sh), 0.0, 1.0);   // clamped: pow() of a hair below 0 is NaN (black line)
    vec3 toward = vec3(0.68, 0.50, 0.38), away = vec3(0.45, 0.42, 0.42), over = vec3(0.35, 0.34, 0.34);
    vec3 htw = mix(mix(away, toward, side * side), over, up);
    htw += vec3(0.20, 0.09, 0.03) * pow(side, 6.0) * exp(-max(dW.y, 0.0) * 9.0);
    h = mix(h, htw, clamp(sunsetW, 0.0, 1.0));
    // Sun halo: the dust scatters sunlight forward, so the haze (and the distance sinking into it) glows
    // brighter and warmer towards the sun.
    float muH = max(dot(dW, gS), 0.0);
    float halo = (pow(muH, 16.0) * 0.20 + pow(muH, 4.0) * 0.10 + pow(muH, 1.5) * 0.04) * SUN_HALO * (1.0 - gSkyNoHalo)
               * smoothstep(-0.06, 0.06, se) * (1.0 - 0.85 * gRain);
    h += mix(vec3(0.30, 0.25, 0.17), vec3(0.34, 0.19, 0.08), clamp(sunsetW, 0.0, 1.0)) * halo;
    h *= mix(0.10, 1.0, smoothstep(-0.24, 0.10, se));
    h = mix(vec3(dot(h, LUMA)), h, mix(0.35, 1.0, REF_TINT));
    h = mix(h, vec3(dot(h, LUMA)) * vec3(0.97, 0.99, 1.02) * 0.74, gRain);
    h = fogNuance(h);
    return pow(h, vec3(2.2));
}
vec3 refSky(vec3 dW, vec3 s){
    vec3 l = refHaze(dW);
#if CLOUD_QUALITY > 0
    gSkyNoHalo = 1.0; l = refHaze(dW); gSkyNoHalo = 0.0;
    l = volumetricClouds(dW, s, uTime, l, gRain);
#else
    float deck = overcastDeck(dW, s, uTime);
    deck = mix(deck, min(deck, 1.08) * 0.92 + 0.06, gRain);
    l *= pow(max(deck, 0.2), 2.2);
#endif
    float mu = max(dot(dW, s), 0.0);
    float sunsetW = (1.0 - smoothstep(0.05, 0.30, s.y)) * smoothstep(-0.18, 0.0, s.y) * SUNSET_COLOR * (1.0 - gRain);
    l += vec3(0.30, 0.13, 0.05) * (pow(mu, 10.0) * 0.6 + pow(mu, 3.0) * 0.15) * sunsetW * smoothstep(-0.02, 0.10, dW.y + 0.05);
    return l;
}
// ---- night ----
vec3 nightHaze(vec3 d){
    float up = smoothstep(0.0, 0.55, max(d.y, 0.0));
    vec3 h = mix(vec3(0.556, 0.529, 0.457), vec3(0.367, 0.351, 0.297), up);
    h = mix(vec3(dot(h, LUMA)), h, 0.45) * vec3(0.95, 0.98, 1.04);
    h = fogNuance(h);
    return pow(h, vec3(2.2)) * 0.060 * (0.55 + 0.45 * moonPhaseLight(MOON_PHASE)) * MOON_BRIGHTNESS * NIGHT_BRIGHTNESS;
}
vec3 nightSky(vec3 d, vec3 s){
    // star field turns with the time of day (the sun's angle stands in for the world clock)
    float worldT = (atan(s.y, s.x) / (2.0 * PI)) * 24000.0;
    vec3 col = skyFull(d, s, worldT, uTime, MOON_PHASE);
    float nW = 1.0 - refWeight(s.y);
    float nveil = NIGHT_HAZE * (0.40 + 0.60 * exp(-max(d.y, 0.0) * 3.0)) * nW;
    col = mix(col, nightHaze(d) + col * 0.25, clamp(nveil, 0.0, 1.0));
    if (gRain > 0.0) col = mix(col, skyBase(d, s) * mix(1.0, 0.6, nightFactor(s.y)), smoothstep(0.0, 0.6, gRain));
    float lum = dot(col, LUMA);
    col = mix(col, vec3(lum) * vec3(0.95, 0.98, 1.02) * 0.65, gRain);
    return col;
}

// ---- FXAA 3.11-style edge smoothing on Viewpoint's picture (so its TAA can stay off) ----
float fxLuma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 fxTap(vec2 uv){ return texture(uColor, uv).rgb; }
vec3 fxaa(vec2 uv, vec2 px){
    vec3 cM = fxTap(uv);
    float lM = fxLuma(cM);
    float lN = fxLuma(fxTap(uv + vec2(0.0,  px.y))), lS = fxLuma(fxTap(uv + vec2(0.0, -px.y)));
    float lE = fxLuma(fxTap(uv + vec2( px.x, 0.0))), lW = fxLuma(fxTap(uv + vec2(-px.x, 0.0)));
    float lMin = min(lM, min(min(lN, lS), min(lE, lW)));
    float lMax = max(lM, max(max(lN, lS), max(lE, lW)));
    float range = lMax - lMin;
    if (range < max(0.0312, lMax * 0.125)) return cM;
    float lNW = fxLuma(fxTap(uv + vec2(-px.x,  px.y))), lNE = fxLuma(fxTap(uv + vec2( px.x,  px.y)));
    float lSW = fxLuma(fxTap(uv + vec2(-px.x, -px.y))), lSE = fxLuma(fxTap(uv + vec2( px.x, -px.y)));
    float edgeH = abs(lNW + lNE - 2.0 * lN) + 2.0 * abs(lW + lE - 2.0 * lM) + abs(lSW + lSE - 2.0 * lS);
    float edgeV = abs(lNW + lSW - 2.0 * lW) + 2.0 * abs(lN + lS - 2.0 * lM) + abs(lNE + lSE - 2.0 * lE);
    bool horz = edgeH >= edgeV;
    float l1 = horz ? lS : lW, l2 = horz ? lN : lE;
    float g1 = l1 - lM, g2 = l2 - lM;
    bool steep1 = abs(g1) >= abs(g2);
    float gScaled = 0.25 * max(abs(g1), abs(g2));
    float stepLen = horz ? px.y : px.x;
    float lLocal;
    if (steep1){ stepLen = -stepLen; lLocal = 0.5 * (l1 + lM); } else { lLocal = 0.5 * (l2 + lM); }
    vec2 cur = uv;
    if (horz) cur.y += stepLen * 0.5; else cur.x += stepLen * 0.5;
    vec2 off = horz ? vec2(px.x, 0.0) : vec2(0.0, px.y);
    vec2 uv1 = cur - off, uv2 = cur + off;
    float e1 = fxLuma(fxTap(uv1)) - lLocal, e2 = fxLuma(fxTap(uv2)) - lLocal;
    bool r1 = abs(e1) >= gScaled, r2 = abs(e2) >= gScaled;
    if (!r1) uv1 -= off; if (!r2) uv2 += off;
    for (int i = 0; i < 10; i++){
        if (r1 && r2) break;
        float q = i < 4 ? 1.0 : (i == 4 ? 1.5 : (i < 8 ? 2.0 : (i == 8 ? 4.0 : 8.0)));
        if (!r1){ e1 = fxLuma(fxTap(uv1)) - lLocal; r1 = abs(e1) >= gScaled; if (!r1) uv1 -= off * q; }
        if (!r2){ e2 = fxLuma(fxTap(uv2)) - lLocal; r2 = abs(e2) >= gScaled; if (!r2) uv2 += off * q; }
    }
    float d1 = horz ? (uv.x - uv1.x) : (uv.y - uv1.y);
    float d2 = horz ? (uv2.x - uv.x) : (uv2.y - uv.y);
    bool dir1 = d1 < d2;
    float pxOff = -min(d1, d2) / (d1 + d2) + 0.5;
    bool correct = ((dir1 ? e1 : e2) < 0.0) != (lM < lLocal);
    float finalOff = correct ? pxOff : 0.0;
    float lAvg = (1.0 / 12.0) * (2.0 * (lN + lS + lE + lW) + lNW + lNE + lSW + lSE);
    float sub1 = clamp(abs(lAvg - lM) / range, 0.0, 1.0);
    float sub2 = (-2.0 * sub1 + 3.0) * sub1 * sub1;
    finalOff = max(finalOff, sub2 * sub2 * FXAA_SUBPIXEL);
    vec2 fuv = uv;
    if (horz) fuv.y += finalOff * stepLen; else fuv.x += finalOff * stepLen;
    return fxTap(fuv);
}

// ---- god rays: screen-space light shafts from Nocturn's sun through gaps in trees, roofs and walls ----
// Marches from each pixel towards the sun on screen and gathers how much open sky lies on the way (weighted
// towards the sun). Open sky near the sun -> bright shafts; buildings and leaves in the way -> dark streaks.
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float skyAt(vec2 uv){
    uv = clamp(uv, vec2(0.0005), vec2(0.9995));
    return (texture(uDepth, uv).r >= 1.0 && texture(uFarDepth, uv).r >= 1.0) ? 1.0 : 0.0;
}
// See-through glass close to the camera (car windows in first person). Viewpoint draws it as a fine dither -
// every other pixel the glass (~0.5 m away), the rest the world behind it - and its TAA smooths the COLOUR of
// that pattern but not the depth. Everything here that reads the depth per pixel (haze, sky swap, night curve,
// skyline clamp, sharpening) then flipped between "glass" and "outside" from one pixel to the next: grain on
// the windows. Returns 0..1 where the pattern is (a near/far checker in the 3x3; a plain edge between the
// dashboard and the road has few flips and stays 0), with the distance and sky share of what is behind it.
const float GLASS_NEAR = 2.5;                           // metres: only the car's own glass, not the world
// Skyline matting. Viewpoint smooths its colour over frames (TAA) but jitters its depth by a pixel every
// frame, so deciding "sky or object" from the depth made every outline against the sky - roofs, poles, tree
// crowns, the distant tree line - flicker. At an outline the sky share is now read from the COLOUR, which is
// steady: the pixel is placed between the local sky colour and the local object colour (5x5, weighted), and the
// object's own colour is recovered from it (that also takes out the blue fringe Viewpoint's sky leaves in the
// antialiased edge). Returns -1 away from outlines (the caller keeps its normal path).
float skyMatte(vec2 uv, vec3 c, vec4 r3, out vec3 objC, out float objDist, out float thinW){
    objC = c; objDist = 0.0; thinW = 0.0;
    // exact texels (texelFetch): a filtered fetch next to the sky returns 0.9999.. instead of 1.0 and reads as
    // something ~1 km away
    ivec2 sz = textureSize(uDepth, 0);
    ivec2 b0 = ivec2(uv * vec2(sz));
    vec2 p1 = 1.0 / vec2(sz);
    ivec2 csz = textureSize(uColor, 0);
    // the 3x3 the normal path looks at, plus the 2-pixel cross (shared neighbourhood): sky and object both?
    float nS = gXs[0] + gXs[1] + gXs[2] + gXs[3];
    for (int k = 0; k < 9; k++) nS += gNs[k];
    if (nS < 0.5 || nS > 12.5) return -1.0;
    vec3 sC = vec3(0.0), gC = vec3(0.0);
    float sN = 0.0, gN = 0.0, wSum = 0.0;
    for (int k = 0; k < 25; k++){
        vec2 o = vec2(float(k % 5) - 2.0, float(k / 5) - 2.0);
        ivec2 t = clamp(b0 + ivec2(o), ivec2(0), sz - 1);
        vec2 q = (vec2(t) + 0.5) * p1;
        float z = texelFetch(uDepth, t, 0).r;
        float g = exp(-dot(o, o) * 0.25);
        vec3 qc = texelFetch(uColor, clamp(ivec2(q * vec2(csz)), ivec2(0), csz - 1), 0).rgb;
        if (z >= 1.0 && texelFetch(uFarDepth, t, 0).r >= 1.0){ sC += qc * g; sN += g; }
        else { gC += qc * g; gN += g; wSum += g / max(dot(r3, vec4(q * 2.0 - 1.0, z * 2.0 - 1.0, 1.0)), 1e-6); }
    }
    if (sN < 1e-3 || gN < 1e-3) return -1.0;
    sC /= sN; gC /= gN; objDist = wSum / gN;
    vec3 e = sC - gC;
    float ee = dot(e, e);
    // second estimate by colour alone: the purest sky and the purest object colours in the 5x5 (the extremes along
    // the sky-object axis). Thin things - wires, twigs, a chain-link fence - are mostly half-and-half pixels whose
    // depth class the jitter flips; the extremes barely move with it.
    if (ee >= 4e-4){
        float tMin = 1e9, tMax = -1e9;
        for (int k = 0; k < 25; k++){                   // re-read (cache hits) rather than hold 25 colours in registers
            ivec2 t2 = clamp(b0 + ivec2(k % 5 - 2, k / 5 - 2), ivec2(0), sz - 1);
            vec3 qc = texelFetch(uColor, clamp(ivec2((vec2(t2) + 0.5) * p1 * vec2(csz)), ivec2(0), csz - 1), 0).rgb;
            float t = dot(qc - gC, e) / ee;
            tMin = min(tMin, t); tMax = max(tMax, t);
        }
        float band = 0.15 * max(tMax - tMin, 1e-3);
        float tMid = 0.5 * (tMin + tMax);
        vec3 s2 = vec3(0.0), g2 = vec3(0.0);
        float sn2 = 0.0, gn2 = 0.0, nObj = 0.0;
        for (int k = 0; k < 25; k++){
            ivec2 t2 = clamp(b0 + ivec2(k % 5 - 2, k / 5 - 2), ivec2(0), sz - 1);
            vec3 qc = texelFetch(uColor, clamp(ivec2((vec2(t2) + 0.5) * p1 * vec2(csz)), ivec2(0), csz - 1), 0).rgb;
            float t = dot(qc - gC, e) / ee;
            if (t > tMax - band){ s2 += qc; sn2 += 1.0; }
            else if (t < tMin + band){ g2 += qc; gn2 += 1.0; }
            // thin things (a wire, a twig: few pixels in the 5x5 look like the object - counted by COLOUR, so the
            // jitter cannot flip it) are drawn by the sky-detail path, the same way whether the depth catches
            // them or not; thicker things (roofs, poles) keep this matting. Blended, never switched.
            nObj += t < tMid ? 1.0 : 0.0;
        }
        thinW = 1.0 - smoothstep(5.0, 9.0, nObj);
        if (sn2 > 0.5 && gn2 > 0.5){ sC = s2 / sn2; gC = g2 / gn2; e = sC - gC; ee = dot(e, e); }
    }
    // object and sky nearly the same colour: either way looks the same, use the (smooth) share
    float a = ee < 4e-4 ? sN / (sN + gN) : clamp(dot(c - gC, e) / ee, 0.0, 1.0);
    // dead zone at both ends: texture in the object (or the sky) is not read as a trace of the other, so the
    // pixels at the rim of the matted band match the normal path exactly and the band's rim cannot shimmer
    a = clamp((a - 0.12) / 0.76, 0.0, 1.0);
    objC = a < 0.95 ? clamp((c - a * sC) / (1.0 - a), 0.0, 1.0) : gC;
    return a;
}

float seeThrough(vec2 uv, vec4 r3, out float behindDist, out float behindSky){
    behindDist = 0.0; behindSky = 0.0;
    // cheap early out: nothing close to the camera here (third person, most of first person)
    bool anyNear = false;
    for (int k = 4; k < 8; k++){
        if (k == 6) continue;                           // centre, right, up
        if (gNz[k] < 1.0 && 1.0 / max(dot(r3, vec4(nbUv(k) * 2.0 - 1.0, gNz[k] * 2.0 - 1.0, 1.0)), 1e-6) < GLASS_NEAR) anyNear = true;
    }
    if (!anyNear) return 0.0;
    float cls[9];
    float skyN = 0.0, geoN = 0.0, wMax = 0.0;
    for (int k = 0; k < 9; k++){
        float z = gNz[k];
        bool sk = gNs[k] > 0.5;
        float w = z >= 1.0 ? 1e4 : 1.0 / max(dot(r3, vec4(nbUv(k) * 2.0 - 1.0, z * 2.0 - 1.0, 1.0)), 1e-6);
        cls[k] = w < GLASS_NEAR ? 1.0 : 0.0;
        if (w >= GLASS_NEAR){ if (sk) skyN += 1.0; else { geoN += 1.0; wMax = max(wMax, w); } }
    }
    if (skyN + geoN < 1.0) return 0.0;                  // all near: the glass alone or the car's inside
    float flips = 0.0;
    for (int r = 0; r < 3; r++){
        flips += abs(cls[r * 3] - cls[r * 3 + 1]) + abs(cls[r * 3 + 1] - cls[r * 3 + 2]);
        flips += abs(cls[r] - cls[r + 3]) + abs(cls[r + 3] - cls[r + 6]);
    }
    behindSky = skyN / (skyN + geoN);
    behindDist = behindSky > 0.5 ? 1e4 : wMax;
    return smoothstep(4.5, 7.0, flips);                 // straight edge ~3 flips, dither 6-12
}

// Haze matting: the same idea as the skyline matting, for a near object in front of far, hazed ground (a fence,
// branches or a pole against the fog). The haze is set by the distance, and Viewpoint's depth jitters by a pixel
// every frame while its colour is smoothed, so the edge pixels flipped between "3 m, clear" and "300 m, deep in
// the haze": flicker wherever there was fog behind. At such an edge the pixel's share of the far side is read
// from its (steady) colour, and the haze is mixed from the near and the far distance by that share.
// Returns -1 away from such edges.
float hazeMatte(vec3 c, vec4 r3, out float dNear, out float dFar){
    dNear = 0.0; dFar = 0.0;
    float zMin = 1.0, zMax = 0.0;
    for (int k = 0; k < 9; k++){ if (gNs[k] > 0.5) return -1.0; zMin = min(zMin, gNz[k]); zMax = max(zMax, gNz[k]); }
    for (int k = 0; k < 4; k++){ if (gXs[k] > 0.5) return -1.0; zMin = min(zMin, gXz[k]); zMax = max(zMax, gXz[k]); }
    if (zMax - zMin < 1e-6) return -1.0;
    vec2 cuv = (vec2(gDp) + 0.5) / vec2(gDsz);
    float wMin = 1.0 / max(dot(r3, vec4(cuv * 2.0 - 1.0, zMin * 2.0 - 1.0, 1.0)), 1e-6);
    float wMax = 1.0 / max(dot(r3, vec4(cuv * 2.0 - 1.0, zMax * 2.0 - 1.0, 1.0)), 1e-6);
    if (wMax < 2.5 * wMin || wMax < FOG_START + 8.0) return -1.0;    // no big jump, or no haze to speak of
    float split = sqrt(wMin * wMax);
    vec3 nC = vec3(0.0), fC = vec3(0.0);
    float nN = 0.0, fN = 0.0, nW = 0.0, fW = 0.0;
    ivec2 csz = textureSize(uColor, 0);
    for (int k = 0; k < 13; k++){
        ivec2 o = k < 9 ? ivec2(k % 3 - 1, k / 3 - 1) : ivec2(k == 9 ? 2 : (k == 10 ? -2 : 0), k == 11 ? 2 : (k == 12 ? -2 : 0));
        ivec2 t = clamp(gDp + o, ivec2(0), gDsz - 1);
        vec2 q = (vec2(t) + 0.5) / vec2(gDsz);
        float z = k < 9 ? gNz[k] : gXz[k - 9];
        float w = 1.0 / max(dot(r3, vec4(q * 2.0 - 1.0, z * 2.0 - 1.0, 1.0)), 1e-6);
        vec3 qc = texelFetch(uColor, clamp(ivec2(q * vec2(csz)), ivec2(0), csz - 1), 0).rgb;
        if (w < split){ nC += qc; nN += 1.0; nW += w; } else { fC += qc; fN += 1.0; fW += w; }
    }
    if (nN < 0.5 || fN < 0.5) return -1.0;
    nC /= nN; fC /= fN; dNear = nW / nN; dFar = fW / fN;
    vec3 e = fC - nC;
    float ee = dot(e, e);
    // the purest near and far colours (extremes along the near-far axis), one pass: steady under the depth jitter
    if (ee >= 4e-4){
        float tMin = 1e9, tMax = -1e9;
        vec3 cMin = nC, cMax = fC;
        for (int k = 0; k < 13; k++){
            ivec2 o = k < 9 ? ivec2(k % 3 - 1, k / 3 - 1) : ivec2(k == 9 ? 2 : (k == 10 ? -2 : 0), k == 11 ? 2 : (k == 12 ? -2 : 0));
            vec2 q = (vec2(clamp(gDp + o, ivec2(0), gDsz - 1)) + 0.5) / vec2(gDsz);
            vec3 qc = texelFetch(uColor, clamp(ivec2(q * vec2(csz)), ivec2(0), csz - 1), 0).rgb;
            float t = dot(qc - nC, e) / ee;
            if (t < tMin){ tMin = t; cMin = qc; }
            if (t > tMax){ tMax = t; cMax = qc; }
        }
        fC = cMax; nC = cMin; e = fC - nC; ee = dot(e, e);
    }
    float a = ee < 4e-4 ? fN / (nN + fN) : clamp(dot(c - nC, e) / ee, 0.0, 1.0);
    return clamp((a - 0.12) / 0.76, 0.0, 1.0);
}

// Sky detail. Power lines, twigs and other things thinner than a pixel are only partly in Viewpoint's depth (and
// the gaps move with its jitter every frame), but they are whole in its smoothed colour. Where the depth said
// "sky", Nocturn's sky used to paint over them: broken, flickering wires. Now the fine detail of Viewpoint's own
// (smooth) sky is carried over: whatever is darker than the sky around it (within 3 pixels) darkens Nocturn's
// sky by the same ratio - read from the colour only, so the depth's gaps do not matter.
float skyDetail(){
    ivec2 csz = textureSize(uColor, 0);
    ivec2 c0 = clamp(ivec2(vUv * vec2(csz)), ivec2(0), csz - 1);
    float lc = dot(texelFetch(uColor, c0, 0).rgb, LUMA);
    // the sky's level around it: the middle of the 8 ring samples (the two brightest and two darkest left out),
    // so a star or a raindrop in Viewpoint's sky does not count as "the sky" - with the brightest sample, every
    // pixel next to a star read as darker than the sky and Nocturn's night sky got a dark ring round each star
    float sum = 0.0, hi1 = -1.0, hi2 = -1.0, lo1 = 9.0, lo2 = 9.0;
    for (int k = 0; k < 8; k++){
        float a = float(k) * 0.7853982;
        ivec2 t = clamp(c0 + ivec2(round(vec2(cos(a), sin(a)) * 3.0)), ivec2(0), csz - 1);
        float l = dot(texelFetch(uColor, t, 0).rgb, LUMA);
        sum += l;
        if (l > hi1){ hi2 = hi1; hi1 = l; } else if (l > hi2) hi2 = l;
        if (l < lo1){ lo2 = lo1; lo1 = l; } else if (l < lo2) lo2 = l;
    }
    float lm = (sum - hi1 - hi2 - lo1 - lo2) * 0.25;
    float dk = 1.0 - clamp(lc / max(lm, 1e-3), 0.0, 1.0);
    dk = max(dk - 0.02, 0.0) / 0.98;                     // the sky's own gentle gradient is left alone
    return 1.0 - dk;
}

float godRays(vec2 uv, vec2 sunUV, float aspect){
    const int N = 24;                                   // 24 dithered steps (was 40): same reach, ~40% cheaper
    vec2 delta = sunUV - uv;
    float len = length(delta * vec2(aspect, 1.0));
    vec2 stepv = delta * (min(len, 1.1) / max(len, 1e-4)) / float(N);
    vec2 p = uv + stepv * ign(gl_FragCoord.xy + fract(uTime * 7.31) * 61.0);
    float acc = 0.0, w = 1.0;
    for (int i = 0; i < N; i++){
        float sd = length((p - sunUV) * vec2(aspect, 1.0));
        acc += skyAt(p) * exp(-sd * 4.5) * w;
        w *= 0.9587;                                    // = 0.975 per old step
        p += stepv;
    }
    float r = clamp(acc / float(N) * 2.0, 0.0, 1.0);
    return r * r * (3.0 - 2.0 * r);                   // more contrast between shafts and shadow streaks
}

// ---- the reference look (fitted on the reference shots, display space) ----
vec3 rgb2hsv(vec3 c){
    vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 hsv2rgb(vec3 c){
    vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
    return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}
// Measured: 82% of reference pixels are orange-yellow (30-60 deg), 0.5% green, ~0% blue: grass and leaves are
// dead gold-brown, blues are warm grey. Reds keep their colour (sat 0.50 vs 0.30 for the rest).
// Split tone: shadows r/g 1.17 b/g 0.67, highlights r/g 1.075 b/g 0.83. Highlights roll off near 0.6-0.75.
#ifndef TONE_GAIN
#define TONE_GAIN 0.46
#endif
#ifndef SHADE_K
#define SHADE_K 1.2
#endif
#ifndef TONE_KNEE
#define TONE_KNEE 0.30
#endif
#ifndef TINT_AMOUNT
#define TINT_AMOUNT 0.8
#endif
#ifndef TINT_SH_R
#define TINT_SH_R 1.28
#define TINT_SH_B 0.76
#define TINT_MD_R 1.21
#define TINT_MD_B 0.74
#define TINT_HI_R 1.12
#define TINT_HI_B 0.80
#endif
vec3 refLook(vec3 c){
    vec3 hsv = rgb2hsv(clamp(c, 0.0, 1.0));
    float h = hsv.x * 360.0;
    float green = smoothstep(55.0, 80.0, h) * (1.0 - smoothstep(160.0, 190.0, h));
    float blue  = smoothstep(160.0, 190.0, h) * (1.0 - smoothstep(300.0, 330.0, h));
    float red   = clamp(1.0 - smoothstep(22.0, 40.0, h) + smoothstep(330.0, 345.0, h), 0.0, 1.0);
    float hNew = mix(h, 34.0 + (h - 60.0) * 0.22, green * DEAD_GRASS);
    // Blues: faint blues (sky tint, cool ambient in shadows) turn warm grey like the references; strongly
    // coloured blue objects (water jugs, signs, paint, clothes) keep their hue and most of their colour.
    float objBlue = smoothstep(0.22, 0.50, hsv.y) * KEEP_BLUES * (1.0 - gFarW);   // far blues are sky showing through
    hNew = mix(hNew, 40.0, blue * (1.0 - objBlue));
    hsv.y *= mix(1.0, mix(0.25, 0.75, objBlue), blue) * mix(1.0, 0.85, green * DEAD_GRASS);
    hsv.y *= mix(REF_SATURATION, min(REF_SATURATION * 1.45, 1.0), red);
    hsv.x = fract(hNew / 360.0);
    vec3 o = hsv2rgb(hsv);
    // Tone, fitted on before/after pairs of the same scene (Viewpoint default -> the Eclipse reference):
    // a near-linear 0.54x scale (median 0.31 -> 0.17), shadows sunk a little (Shadow depth), and a firm
    // shoulder from 0.25 so the brightest tenth sits around 0.27 (the old curve let it reach 0.59).
    float Lc = max(dot(o, LUMA), 1e-4);
    float Lt = TONE_GAIN * Lc;
    Lt = Lt < 0.14 ? 0.14 * pow(Lt / 0.14, 1.0 + (SHADOW_DEPTH - 1.0) * SHADE_K) : Lt;   // deep, nearly black shade in grass and under things
    Lt = Lt > TONE_KNEE ? TONE_KNEE + (1.0 - exp(-(Lt - TONE_KNEE) * 3.0)) * 0.22 : Lt;
    // contrast around 0.17: linear above, a power curve below - same slope at the pivot, but dim tones (an
    // evening, a storm) can no longer be pushed under zero, which turned the ground pitch black at dusk
    Lt = Lt >= 0.17 ? 0.17 + (Lt - 0.17) * CONTRAST : 0.17 * pow(max(Lt, 0.0) / 0.17, CONTRAST);
    Lt *= REF_BRIGHTNESS / 0.9;
    o *= max(Lt, 0.0) / Lc;
    // warm cast, luminance kept; tuned so the result matches the pairs' r/g ~1.30 and b/g ~0.61
    vec3 sh = vec3(TINT_SH_R, 1.0, TINT_SH_B); sh /= dot(sh, LUMA);
    vec3 md = vec3(TINT_MD_R, 1.0, TINT_MD_B); md /= dot(md, LUMA);
    vec3 hi = vec3(TINT_HI_R, 1.0, TINT_HI_B); hi /= dot(hi, LUMA);
    vec3 tone = mix(mix(sh, md, smoothstep(0.04, 0.14, Lt)), hi, smoothstep(0.18, 0.30, Lt));
    o = mix(o, o * tone, clamp(REF_TINT * TINT_AMOUNT, 0.0, 1.0));
    return max(o, 0.0);
}

void main(){
#if NV_FXAA
    vec2 px = 1.0 / vec2(textureSize(uColor, 0));
    vec3 src = fxaa(vUv, px);
#else
    vec3 src = texture(uColor, vUv).rgb;
#endif
    // Chromatic aberration: red and blue split radially, ~1 px at the sides, none in the centre (measured).
    vec2 caOff = (vUv - 0.5) * 0.0013 * CHROMA;
    src.r = texture(uColor, vUv - caOff).r;
    src.b = texture(uColor, vUv + caOff).b;
    // Sharpening (contrast-adaptive): brings back the detail FXAA and Viewpoint's own smoothing soften; it
    // backs off on edges that already have strong contrast, so it does not ring or make outlines crawl.
    // camera: inverted once per pixel (it used to be inverted three times)
    bool haveCam = abs(determinant(uViewProjection)) > 1e-20;
    mat4 iVP = haveCam ? inverse(uViewProjection) : mat4(1.0);
    vec4 r3 = vec4(iVP[0][3], iVP[1][3], iVP[2][3], iVP[3][3]);
    fetchNeighbourhood();
    float glassW = 0.0, glassDist = 0.0, glassSky = 0.0;
#if EDGE_FIX
    if (haveCam) glassW = seeThrough(vUv, r3, glassDist, glassSky);
#endif
    // (no sharpening on window glass: it only brought out the dither the TAA had smoothed)
    // ...and none at edges against the sky (tree crowns, wires, roof lines): Viewpoint's TAA leaves a faint
    // frame-to-frame shimmer on high-contrast leaf edges that is invisible on its own, and sharpening made it
    // about 3.5x stronger - flickering tree tops that "vivid" does not have
    float skyNear = gXs[0] + gXs[1] + gXs[2] + gXs[3];
    for (int k = 0; k < 9; k++) skyNear += gNs[k];
    float sharpW = (1.0 - glassW) * (skyNear > 0.5 && skyNear < 12.5 ? 0.0 : 1.0);
    if (SHARPEN > 0.0 && sharpW > 0.01){
        vec2 sp = 1.0 / vec2(textureSize(uColor, 0));
        vec3 n = texture(uColor, vUv + vec2(0.0, sp.y)).rgb, so = texture(uColor, vUv - vec2(0.0, sp.y)).rgb;
        vec3 e = texture(uColor, vUv + vec2(sp.x, 0.0)).rgb, w = texture(uColor, vUv - vec2(sp.x, 0.0)).rgb;
        vec3 mn = min(src, min(min(n, so), min(e, w))), mx = max(src, max(max(n, so), max(e, w)));
        float amp = clamp(min(dot(mn, LUMA), 1.0 - dot(mx, LUMA)) / max(dot(mx, LUMA), 1e-3), 0.0, 1.0);
        vec3 detail = src - 0.25 * (n + so + e + w);
        src = clamp(src + detail * SHARPEN * 1.2 * sqrt(amp) * sharpW, 0.0, 1.0);
    }
    // Diffusion (soft glow): a wide disc average of the picture, laid over it with a lighten blend.
    vec3 glow = vec3(0.0);
    if (DIFFUSION > 0.0){
        vec2 rad = vec2(0.006 * vec2(textureSize(uColor, 0)).y / vec2(textureSize(uColor, 0)).x, 0.006);
        float gw = 0.0;
        for (int i = 0; i < 12; i++){
            float a = float(i) * 2.3999632, r = sqrt((float(i) + 0.5) / 12.0);
            vec2 tuv = vUv + vec2(cos(a), sin(a)) * r * rad * 2.0;
            // only scene samples: Viewpoint's own (bright, blue) sky is replaced, so it must not glow
            float w = (texture(uDepth, tuv).r >= 1.0 && texture(uFarDepth, tuv).r >= 1.0) ? 0.0 : 1.0;
            glow += texture(uColor, tuv).rgb * w; gw += w;
        }
        glow = gw > 0.0 ? glow / gw : vec3(0.0);
    }
    float depth = gNz[4];
    bool isSky  = gNs[4] > 0.5;
    if (glassW > 0.5) isSky = false;                    // window glass: one surface, whatever pixel of the dither
    // outlines against the sky: sky share from the colour (steady under TAA), not the jittered depth
    float matte = -1.0, matteDist = 0.0;
    float thinW = 0.0;                                  // a wire or twig against the sky: drawn by the sky-detail path
#if EDGE_FIX
    if (NV_SKY > 0 && glassW < 0.5 && haveCam){
        vec3 objC;
        matte = skyMatte(vUv, src, r3, objC, matteDist, thinW);
        if (matte >= 0.0){ src = objC; isSky = false; }
    }
#endif
    gRain = clamp(uRainStrength, 0.0, 1.0) * RAIN_DARKEN;
    // The sun. uSkySun is the sky's sun; when Viewpoint does not send it, uSunDir is the direction of the
    // light, which at night is the MOON (above the horizon): taken as the sun, that put the day's dust deck,
    // haze and birds into the middle of the night. At night that direction is flipped (moon = -sun).
    float nightU = clamp(uNight, 0.0, 1.0);
    vec3 s;
    if (length(uSkySun) > 0.5) s = normalize(uSkySun);
    else if (length(uSunDir) > 0.5) s = normalize(uSunDir);
    else s = nightU > 0.5 ? vec3(0.0, -1.0, 0.0) : vec3(0.0, 1.0, 0.0);
    // At night the sun is below the horizon, whatever the light direction says. uSunDir can be the moon
    // (above: flip it) or the sun itself (already below: keep it). Build 11 flipped it unconditionally, which
    // put a sun that was already below the horizon back above it: a daytime blue sky at midnight.
    if (nightU > 0.5){
        if (s.y > 0.0) s = -s;
        s.y = min(s.y, mix(-0.05, -0.30, smoothstep(0.5, 1.0, nightU)));   // deep night: well below
        s = normalize(s);
    }
    gS = s;
    float se = s.y, dayF = dayFactor(se), twi = twilightFactor(se);
    // day look only while Viewpoint also says it is not deep night (a guard against a wrong sun direction)
    float refW = min(refWeight(se), 1.0 - smoothstep(0.6, 1.0, nightU));
    // One clock for sky and ground. The sun's height alone kept the day look (and its bright day sky) on until
    // the sun was 6 degrees under, while Viewpoint's own picture was already dark at dusk or in heavy rain: a
    // daylight sky over a pitch black road. Now the day look and its sky go towards night from a low sun - earlier
    // in rain. Driven only by the sun and the rain the game reports, never by the picture: build 37-40 read the
    // picture's brightness, and anything crossing the view (a melee swing, a hit flash) made the whole screen
    // flicker.
    // Night brightness 1 = build 36's night (its 0.85) plus a touch (~12%)
    const float NL_K = 0.95;
    float NL = NIGHT_LEVEL * NL_K;
    float rainR = clamp(uRainStrength, 0.0, 1.0);
    float keyDark = 1.0 - smoothstep(-0.04, 0.10 + 0.20 * rainR, se);
    float refSun = refW;                                // sky: night sky by the sun; a dim day sky when it is only dark
    refW = min(refW, 1.0 - keyDark);
    float nightW = 1.0 - refW;
    // Day: a gentle lift with a low sun (up to 1.5x, ~1.3x in the evening), so the day grade does not sink the
    // evening into black. Noon is untouched; it fades out towards night (the night keeps Viewpoint's own lamp-lit
    // picture, graded below).
    float dGain = 1.0 + 0.5 * (1.0 - smoothstep(0.08, 0.40, se));
    float eGain = mix(1.0, dGain, refW);
    if (!isSky && eGain > 1.0){
        src *= eGain;
        float Lg = dot(src, LUMA);                      // over-range: compress, keep the colour
        if (Lg > 0.85) src *= (0.85 + (1.0 - exp(-(Lg - 0.85) * 2.0)) * 0.15) / Lg;
        src = min(src, vec3(1.0));
    }

    // Night picture (build 36's warm, lamp-lit night, a little brighter): Viewpoint's picture on a curve set by
    // Night brightness and Night shadows; lamps, headlights, fire and the flashlight keep their level whatever the
    // night sliders say - only the dark tones (below ~0.14 on screen) follow them.
    vec3 adj = clamp(src, 0.0, 1.0);
    if (!isSky){
        float gain = 0.43 * REF_BRIGHTNESS * NL / 0.55;
        float Ld = max(dot(adj, LUMA), 1e-4);
        float outL = gain * 0.6265 * pow(Ld / 0.5, NIGHT_SHADOWS);
        float lightW = smoothstep(0.14, 0.40, Ld);                          // lit by a light (flashlight, lamp, fire)
        float lightL = 0.27 * pow(Ld / 0.5, 0.8) * lightW * min(NIGHT_LIGHTS, 1.0);
        float Lo = max(outL, lightL);
        // Night lights above 1: the lit areas themselves get brighter (not just kept up), with a soft shoulder
        // so a close flashlight beam does not burn out to white
        if (NIGHT_LIGHTS > 1.0){
            float Lb = Lo * mix(1.0, NIGHT_LIGHTS, smoothstep(0.05, 0.22, Ld));   // from a dimmer level: a flashlight spot counts
            Lo = Lb > 0.6 ? 0.6 + (1.0 - exp(-(Lb - 0.6) * 2.5)) * 0.35 : Lb;
        }
        adj *= Lo / Ld;
    }
    vec3 lin = pow(clamp(adj, 0.0, 1.0), vec3(2.2));
    // View direction and distance from Viewpoint's camera. Without the matrix: no sky or haze, grade only.
    vec3 d = vec3(0.0, 0.3, 1.0);
    float dist = 0.0;
    if (haveCam){
        vec2 ndc = vUv * 2.0 - 1.0;
        vec4 a = iVP * vec4(ndc, -1.0, 1.0); a /= a.w;
        vec4 b = iVP * vec4(ndc,  0.9, 1.0); b /= b.w;
        d = normalize(b.xyz - a.xyz);
        if (depth < 1.0){ vec4 p = iVP * vec4(ndc, depth * 2.0 - 1.0, 1.0); dist = length(p.xyz / p.w - a.xyz); }
        else dist = isSky ? 1e4 : 600.0;                         // far world: well into the haze
        // through window glass: the haze of what is behind it, the same on every pixel of the dither
        if (glassW > 0.0) dist = mix(dist, min(glassDist, 1e4), glassW);
        if (matte >= 0.0) dist = matteDist;                    // the object's distance, not whatever the jitter shows
    }
    // near object over hazed distance: haze mixed by the far share read from the colour (see hazeMatte)
    float hzA = -1.0, hzNear = 0.0, hzFar = 0.0;
#if EDGE_FIX
    if (haveCam && matte < 0.0 && glassW < 0.5 && !isSky){
        hzA = hazeMatte(src, r3, hzNear, hzFar);
        if (hzA >= 0.0) dist = mix(hzNear, hzFar, hzA);
    }
#endif
    gFarW = smoothstep(40.0, 90.0, dist);

    // God rays (day and twilight): the sun projected to the screen; faded out as it leaves the screen.
    float shafts = 0.0;
    vec3 rayCol = vec3(0.0);
    if (GOD_RAYS > 0.0 && haveCam && se > -0.06){
        vec4 sc = uViewProjection * vec4(s, 0.0);             // the sun's vanishing point
        if (sc.w > 1e-4){
            vec2 sunUV = sc.xy / sc.w * 0.5 + 0.5;
            vec2 o = max(max(-sunUV, sunUV - 1.0), 0.0);
            float vis = 1.0 - smoothstep(0.0, 0.45, max(o.x, o.y));
            if (vis > 0.0){
                vec2 res = vec2(textureSize(uColor, 0));
                shafts = godRays(vUv, sunUV, res.x / res.y) * vis;
                float sunsetW = (1.0 - smoothstep(0.05, 0.30, se)) * clamp(SUNSET_COLOR, 0.0, 1.0);
#if CLOUD_QUALITY > 0
                shafts *= cloudSunVisibility(s, uTime, gRain);   // no rays from a sun hidden behind thick cloud
#endif
                rayCol = mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.56, 0.27), sunsetW)
                       * 0.34 * GOD_RAYS * smoothstep(-0.06, 0.08, se) * (1.0 - 0.8 * gRain);
            }
        }
    }

    float L = dot(lin, LUMA);
    float hazeShape = 0.6 + 0.4 * exp(-max(d.y, 0.0) * 4.0);

    // Sky or scene. Viewpoint's depth is jittered from frame to frame while its colour is already smoothed, so a
    // hard sky/scene switch made thin branches and grass tips against the sky flicker. The switch is soft: the
    // share of sky in the 3x3 neighbourhood blends Nocturn's sky with the graded scene (1 px of jitter now moves
    // an edge pixel by a third instead of all the way), and doubles as anti-aliasing for skylines.
    float skyW = 0.0;
    float leak = 0.0;
    if (haveCam && NV_SKY > 0){
        for (int k = 0; k < 9; k++) skyW += gNs[k] / 9.0;
        if (isSky && skyW > 0.99) skyW = 1.0;
        // distant canopies: gaps that still show Viewpoint's own blue sky (blue speckles) count as sky
        if (!isSky){
            vec3 hs = rgb2hsv(clamp(src, 0.0, 1.0));
            float hue = hs.x * 360.0;
            float skyBlue = smoothstep(180.0, 195.0, hue) * (1.0 - smoothstep(245.0, 260.0, hue))
                          * smoothstep(0.10, 0.25, hs.y) * smoothstep(0.30, 0.50, hs.z);
            leak = skyBlue * max(gFarW, step(1.0, depth));
        }
    }
    float skyMix = max(skyW, leak);
    // window glass: the sky behind it shows by its share of the 3x3, the same for glass and see-through pixels
    if (glassW > 0.0) skyMix = mix(skyMix, glassSky, glassW);
    if (matte >= 0.0) skyMix = matte;
    if (matte >= 0.0) skyMix = mix(skyMix, 1.0, thinW);
    vec3 colSky = vec3(0.0), colGeo = vec3(0.0);
    if (skyMix > 0.0){
        vec3 dayS = (refSky(d, s) + rayCol * shafts) * mix(1.0, 0.12, keyDark);   // dusk / storm: the overcast goes dark too
        // ...and greyer (no warm sunset glow over a dark, rainy dusk)
        dayS = mix(dayS, vec3(dot(dayS, LUMA)), keyDark * 0.6);
        float expo = 1.25 * (1.0 + 0.6 * NIGHT_VISION) * NL;
        vec3 nightS = aces(nightSky(d, s) * expo);

        colSky = pow(clamp(mix(nightS, dayS, refSun), 0.0, 1.0), vec3(1.0 / 2.2));
#if EDGE_FIX
        // wires and twigs - by day and at dusk only (at night there is nothing to see against the dark sky, and
        // Viewpoint's own stars must not print into Nocturn's)
        float sdW = (matte < 0.0 ? 1.0 : thinW) * refSun;
        if (NV_SKY > 0 && sdW > 0.0) colSky *= mix(1.0, skyDetail(), sdW);
#endif
    }
    if (skyMix < 1.0){
        vec3 day, night;
        // Day: the reference look on Viewpoint's picture (display space), with the soft glow, then the haze.
        vec3 dd = refLook(clamp(src, 0.0, 1.0));
        if (DIFFUSION > 0.0) dd = mix(dd, max(dd, refLook(glow)), DIFFUSION);
        // Leaf and roof edges against the sky: their colour still holds some of Viewpoint's bright blue sky
        // (antialiasing, and more of it while moving), which the grade turns into white fringes and sparkles.
        // There they are kept no brighter than Nocturn's sky behind them.
        if (haveCam && NV_SKY > 0){
            float edge = max(max(gXs[0], gXs[1]), max(gXs[2], gXs[3]));
            if (edge > 0.0 && glassW < 0.5 && matte < 0.0){
                float skyL = dot(pow(clamp(refSky(d, s), 0.0, 1.0), vec3(1.0 / 2.2)), LUMA);
                float dL = max(dot(dd, LUMA), 1e-4);
                dd *= min(1.0, skyL * 0.97 / dL);
            }
        }
        dd *= 1.0 - 0.22 * gRain;
        day = pow(dd, vec3(2.2));
        float hzK = 0.0030 * FOG_DENSITY * (1.0 + 1.8 * gRain) * hazeShape;
        float rf = haveCam ? 1.0 - exp(-max(dist - FOG_START, 0.0) * hzK) : 0.0;
        if (hzA >= 0.0) rf = mix(1.0 - exp(-max(hzNear - FOG_START, 0.0) * hzK), 1.0 - exp(-max(hzFar - FOG_START, 0.0) * hzK), hzA);
        day = mix(day, refHaze(d) * mix(vec3(0.86, 0.82, 0.74), vec3(1.0), rf * rf), rf);   // fog over the land: darker, more amber than the sky (pairs), meeting the sky colour far out
        // shafts hang in the air between the camera and the surface: weaker on things close by
        day += rayCol * shafts * mix(0.35, 1.0, rf);
        // Night: colour drained, faint cool cast, the distance veiled in the night haze.
        night = mix(vec3(L), lin, SATURATION * NIGHT_SATURATION) * vec3(0.98, 0.99, 1.03);
        float nf = rf;
        // the night haze follows Night brightness (it used to stay put and set a floor under the darkness)
        night = mix(night, aces(nightHaze(d) * 1.25 * (1.0 + 0.6 * NIGHT_VISION) * NL / 0.55), nf * NIGHT_HAZE);
        if (isSky){
            // a sky pixel at a skyline: its 'scene' side is the haze, never Viewpoint's own sky colour
            day = refHaze(d) + rayCol * shafts;
            night = aces(nightHaze(d) * 1.25 * (1.0 + 0.6 * NIGHT_VISION) * NL / 0.55);
        }
        colGeo = pow(clamp(mix(night, day, refW), 0.0, 1.0), vec3(1.0 / 2.2));
    }
    vec3 col = mix(colGeo, colSky, clamp(skyMix, 0.0, 1.0));

#if BIRDS > 0
    float bm = birdMask(d, uTime) * clamp(dayF + twi, 0.0, 1.0) * (1.0 - gRain) * (1.0 - nightU);   // no birds at night   // outside any branch: uses fwidth
    if (isSky && haveCam) col = mix(col, col * 0.42, bm);
#endif
    col = mix(src, col, clamp(LOOK_STRENGTH, 0.0, 1.0));
#if COMIC_LOOK
    // Comic look (with the ink outlines of the nvInk pass): tones grouped into soft flat bands, and pen
    // hatching in the shadows - single diagonal strokes in the shade, crossed in the darkest parts. The strokes
    // are fixed to the screen like a drawn panel and fade out on the sky and in bright areas.
    if (!isSky){
        float lc = max(dot(col, LUMA), 1e-4);
        float bandsN = 5.0;
        float q = (floor(lc * bandsN) + smoothstep(0.35, 0.65, fract(lc * bandsN))) / bandsN;
        q = max(q, lc * 0.75);                         // the darkest band never goes black (it inked grass fields)
        col *= mix(1.0, q / lc, COMIC_BANDS);
        lc = max(dot(col, LUMA), 1e-4);
        vec2 hp = gl_FragCoord.xy / HATCHING_SIZE;
        float l1 = 1.0 - smoothstep(0.10, 0.28, abs(fract((hp.x + hp.y) * 0.7071) - 0.5) * 2.0);   // "/" strokes
        float l2 = 1.0 - smoothstep(0.10, 0.28, abs(fract((hp.x - hp.y) * 0.7071) - 0.5) * 2.0);   // "\\" strokes
        float shade1 = 1.0 - smoothstep(0.10, 0.20, lc);                        // shade: single strokes
        float shade2 = 1.0 - smoothstep(0.04, 0.10, lc);                        // deep shade: crossed
        // no hatching on busy geometry (grass, leaves, clutter): it filled every gap between blades
        vec2 hpx = 2.0 / vec2(textureSize(uDepth, 0));
        float zc = texture(uDepth, vUv).r;
        float zv = abs(texture(uDepth, vUv + vec2(hpx.x, 0.0)).r + texture(uDepth, vUv - vec2(hpx.x, 0.0)).r - 2.0 * zc)
                 + abs(texture(uDepth, vUv + vec2(0.0, hpx.y)).r + texture(uDepth, vUv - vec2(0.0, hpx.y)).r - 2.0 * zc);
        float busy = smoothstep(0.0004, 0.003, zv / max(1.0 - zc, 1e-4));
        float ink = max(l1 * shade1, l2 * shade2) * HATCHING * (1.0 - busy);
        col *= 1.0 - 0.75 * ink;
    }
#endif
    // Colour balance (Red / Green / Blue sliders): tints the whole finished picture, brightness kept.
    {
        vec3 bal = vec3(COLOR_R, COLOR_G, COLOR_B);
        float L0 = dot(col, LUMA);
        vec3 tinted = col * bal;
        col = max(tinted * (L0 / max(dot(tinted, LUMA), 1e-4)), 0.0);
    }
    // Saturation (whole picture, sky included): 0 = black and white, 1 = as graded, 2 = twice the colour.
    col = max(mix(vec3(dot(col, LUMA)), col, OVERALL_SAT), 0.0);
    // Highlight desaturation (film crosstalk): bright areas lose colour first, like film.
    {
        float lc = dot(col, LUMA);
        col = max(col + (col - lc) * (-lc * HIGHLIGHT_DESAT), 0.0);
    }

    vec2 c = vUv - 0.5;
    col *= 1.0 - VIGNETTE * smoothstep(0.20, 0.85, dot(c, c) * 2.2);
    // Film grain: mid-tones only, gone at black, a new pattern every frame. (Viewpoint's TAA smears it: keep TAA off,
    // the FXAA above does the edge smoothing instead.)
    float gl = dot(col, LUMA);
    float seed = fract(uTime * 7.31) * 4096.0;
    vec2 gp = floor(gl_FragCoord.xy / max(GRAIN_SIZE, 1.0));                  // grain size in pixels
    float g = hash12(gp + vec2(seed * 37.0, seed * 91.0)) + hash12(gp.yx * 1.37 + seed * 13.0) - 1.0;
    col += g * FILM_GRAIN * 0.012 * (0.35 + 2.6 * gl * (1.0 - gl)) * smoothstep(0.0, 0.18, gl);
    if (any(isnan(col)) || any(isinf(col))) col = src;          // safety net: never a black/NaN pixel
    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
