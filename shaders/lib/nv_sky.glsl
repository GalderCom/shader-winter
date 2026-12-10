#ifndef NV_SKY_GLSL
#define NV_SKY_GLSL
#include "lib/nv_moon_tex.glsl"
// All directions world-aligned (y up), unit length. s = sun direction, m = moon = -s.

vec3 skyBase(vec3 d, vec3 s){
    float hp = max(d.y, 0.0), se = s.y;
    float dayF = dayFactor(se), twi = twilightFactor(se);
    float mu = dot(d, s);

    vec3 day = mix(vec3(0.34, 0.44, 0.58), vec3(0.035, 0.12, 0.40), pow(hp, 0.40)) * 0.72;
    day += vec3(1.0, 0.85, 0.60) * 0.25 * pow(max(mu, 0.0), 6.0);

    vec2 dh = vec2(d.x, d.z) + 1e-5, sh = vec2(s.x, s.z) + 1e-5;
    float sunSide = clamp(0.5 + 0.5 * dot(normalize(dh), normalize(sh)), 0.0, 1.0);
#if GRADE_PRESET == 2
    // Muted, dusty twilight that continues the overcast reference look into night.
    vec3 twHor = mix(vec3(0.20, 0.18, 0.20), vec3(0.62, 0.38, 0.22), pow(sunSide, 3.0));
    vec3 tw = mix(twHor, vec3(0.07, 0.075, 0.10), pow(hp, 0.55));
    tw += vec3(0.55, 0.32, 0.16) * 0.40 * pow(max(mu, 0.0), 10.0);
#else
    vec3 twHor = mix(vec3(0.26, 0.17, 0.30), vec3(1.10, 0.38, 0.10), pow(sunSide, 3.0));
    vec3 tw = mix(twHor, vec3(0.05, 0.07, 0.20), pow(hp, 0.55));
    tw += vec3(1.0, 0.45, 0.15) * 0.60 * pow(max(mu, 0.0), 10.0);
#endif

    vec3 night = mix(vec3(0.0100, 0.0150, 0.0300), vec3(0.0026, 0.0042, 0.0115), pow(hp, 0.5));
    night += vec3(0.0035, 0.0065, 0.0040) * exp(-hp * 14.0);          // faint airglow at the horizon
    night *= NIGHT_BRIGHTNESS;

    vec3 col = mix(night, tw, clamp(twi * (1.0 - 0.6 * dayF), 0.0, 1.0));
    col = mix(col, day, dayF);
    col *= mix(1.0, 0.35, smoothstep(0.0, -0.30, d.y));               // below the horizon
    return col;
}

// Rotation of the celestial sphere: same axis the sun travels around (Minecraft convention: z axis).
vec3 celestial(vec3 d, float a){
    float c = cos(a), s = sin(a);
    vec3 r = vec3(c * d.x + s * d.y, -s * d.x + c * d.y, d.z);
    float t = 0.55, ct = cos(t), st = sin(t);                         // fixed tilt so the band is not axis-aligned
    return vec3(r.x, ct * r.y - st * r.z, st * r.y + ct * r.z);
}

vec3 starLayer(vec3 cd, float scale, float prob, float size, float bright, float t){
    vec3 p = cd * scale;
    vec3 c = floor(p);
    float h = hash13(c);
    if (h > prob) return vec3(0.0);
    vec3 j  = hash33(c + 7.1);
    vec3 sd = normalize(c + 0.3 + 0.4 * j);
    float dist = length(cd - sd) * scale;                             // in cell units
    float pix  = length(fwidth(p));                                   // pixel footprint -> anti-aliasing
    float r    = max(size, pix * 0.75);
    float energy = (size * size) / (r * r);                           // keeps stars stable when pixel-limited
    float g = exp(-dist * dist / (r * r)) * energy;
    float mag = pow(hash13(c + 3.3), 7.0);                            // mostly faint, few bright
    float temp = hash13(c + 9.9);
    vec3 col = temp < 0.15 ? vec3(1.00, 0.72, 0.50) : (temp < 0.45 ? vec3(1.00, 0.93, 0.82) : (temp < 0.85 ? vec3(0.88, 0.92, 1.00) : vec3(0.70, 0.80, 1.00)));
    float tw = 1.0 + TWINKLE * sin(t * (2.5 + 6.0 * j.x) + h * 80.0);
    return col * g * bright * (0.10 + 4.0 * mag) * tw;
}

vec3 milkyWay(vec3 cd, out float band){
    vec3 G = normalize(vec3(0.30, 0.20, 0.93));                       // galactic plane normal
    vec3 C = normalize(cross(G, vec3(1.0, 0.0, 0.0)));                // direction of the galactic core
    float b = dot(cd, G);
    float coreW = pow(clamp(0.5 + 0.5 * dot(normalize(cd - G * b + 1e-5), C), 0.0, 1.0), 5.0);
    float width = mix(0.13, 0.26, coreW);
    band = exp(-b * b / (width * width));
    if (band < 0.002) return vec3(0.0);
    float n1 = fbm3(cd * 3.0);
    float n2 = fbm3(cd * 7.5 + 11.0);
    float n3 = fbm3(cd * 18.0 + 5.0);
    float glow = band * pow(0.25 + 1.1 * n1, 2.0) * (0.45 + 1.1 * n2);
    float lane = smoothstep(0.42, 0.70, 0.6 * n2 + 0.5 * n3) * exp(-b * b / (width * width * 0.20));
    glow *= 1.0 - 0.85 * lane;                                        // dark dust lanes along the centre
    glow *= 0.55 + 1.6 * coreW;
    vec3 col = mix(vec3(0.55, 0.62, 0.88), vec3(0.98, 0.80, 0.62), coreW * band);
    col += vec3(0.55, 0.45, 0.85) * n3 * 0.25;                        // violet / blue structure
    return col * glow * 0.070 * MILKYWAY_INTENSITY;
}

// One layer of craters on the lunar surface: bowl + raised rim, 3x3 cells so rims cross cell borders.
float craterLayer(vec2 p, float scale, float seed, out float rim){
    vec2 q = p * scale, i = floor(q), f = fract(q);
    float h = 0.0; rim = 0.0;
    for (int y = -1; y <= 1; y++){
        for (int x = -1; x <= 1; x++){
            vec2 c = i + vec2(float(x), float(y));
            vec3 r = hash33(vec3(c, seed));
            if (r.z > 0.30) continue;
            vec2 ctr = vec2(float(x), float(y)) + 0.15 + 0.7 * r.xy;
            float R = 0.16 + 0.30 * hash13(vec3(c, seed + 4.0));
            float d = length(f - ctr) / R;
            float e = (d - 1.0) / 0.22;
            float rr = exp(-e * e);
            h += (d < 1.0 ? (d * d - 1.0) * 0.55 : 0.0) + rr * 0.30;
            rim = max(rim, rr * step(r.z, 0.08));          // fresh craters: bright rims
        }
    }
    return h / scale;
}
float moonHeight(vec2 p, out float rim){
    float r1, r2, r3;
    float h = craterLayer(p, 2.0, 1.0, r1) * 1.2 + craterLayer(p, 4.5, 2.0, r2) * 0.8 + craterLayer(p, 10.0, 3.0, r3) * 0.6;
    h += (fbm2(p * 18.0) - 0.5) * 0.012;
    rim = max(r1, max(r2 * 0.7, r3 * 0.4));
    return h;
}

float mare(vec2 p, vec2 c, vec2 r){ vec2 q = (p - c) / (r * 1.25); return 1.0 - smoothstep(0.30, 1.25, length(q)); }
// Approximate nearside layout (north up, east right) so the moon reads as the real one.
float mariaMask(vec2 uv){
    vec2 w = uv + (vec2(fbm2(uv * 2.0 + 1.7), fbm2(uv * 2.0 + 8.3)) - 0.5) * 0.42
           + (vec2(fbm2(uv * 7.0 + 4.1), fbm2(uv * 7.0 + 2.9)) - 0.5) * 0.10;
    float m = 0.0;
    m = max(m, mare(w, vec2(-0.56,  0.10), vec2(0.27, 0.50)) * 0.85);   // Oceanus Procellarum
    m = max(m, mare(w, vec2(-0.30,  0.45), vec2(0.26, 0.23)));          // Imbrium
    m = max(m, mare(w, vec2( 0.20,  0.42), vec2(0.16, 0.15)));          // Serenitatis
    m = max(m, mare(w, vec2( 0.34,  0.12), vec2(0.20, 0.17)));          // Tranquillitatis
    m = max(m, mare(w, vec2( 0.72,  0.30), vec2(0.12, 0.09)));          // Crisium
    m = max(m, mare(w, vec2( 0.56, -0.16), vec2(0.13, 0.17)) * 0.9);    // Fecunditatis
    m = max(m, mare(w, vec2( 0.40, -0.36), vec2(0.10, 0.09)) * 0.85);   // Nectaris
    m = max(m, mare(w, vec2(-0.20, -0.30), vec2(0.17, 0.15)) * 0.85);   // Nubium
    m = max(m, mare(w, vec2(-0.50, -0.36), vec2(0.10, 0.10)));          // Humorum
    m = max(m, mare(w, vec2(-0.02,  0.18), vec2(0.12, 0.08)) * 0.8);    // Vaporum
    m = max(m, mare(w, vec2( 0.00,  0.68), vec2(0.48, 0.07)) * 0.8);    // Frigoris
    m = smoothstep(0.15, 0.85, m);
    return clamp(m * (0.70 + 0.55 * fbm2(uv * 5.0 + 3.3)), 0.0, 1.0);   // connected, mottled, gradational
}
float rayCrater(vec2 uv, vec2 c, float r, float len, float seed){
    vec2 q = uv - c;
    float d = length(q);
    float ang = atan(q.y, q.x);
    float rays = pow(vnoise2(vec2(ang * 9.0, seed)), 5.0) * exp(-d / len);
    float bowl = 1.0 - smoothstep(r * 0.7, r, d);
    return rays * 0.9 + bowl;
}

// Soft bright dots: young craters and their ejecta, as they read at full moon.
float brightSpots(vec2 p, float scale, float seed){
    vec2 q = p * scale, i = floor(q), f = fract(q);
    float s = 0.0;
    for (int y = -1; y <= 1; y++){
        for (int x = -1; x <= 1; x++){
            vec2 c = i + vec2(float(x), float(y));
            vec3 r = hash33(vec3(c, seed));
            if (r.z > 0.35) continue;
            vec2 ctr = vec2(float(x), float(y)) + 0.1 + 0.8 * r.xy;
            float R = 0.06 + 0.16 * hash13(vec3(c, seed + 2.0));
            float dd = length(f - ctr) / R;
            s = max(s, exp(-dd * dd * 1.6) * (0.4 + 0.6 * hash13(vec3(c, seed + 5.0))));
        }
    }
    return s;
}

vec3 moonDisk(vec3 d, vec3 m, int phase, out float halo, out float occl){
#if MOON_STYLE == 3
    float rad = 0.034 * MOON_SIZE;
#elif MOON_STYLE == 0
    float rad = 0.031 * MOON_SIZE;                     // seen through haze: looks larger and closer
#else
    float rad = 0.024 * MOON_SIZE;
#endif
    vec3 t1 = normalize(cross(m, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
    vec3 t2 = cross(t1, m);
    vec2 uv = vec2(dot(d, t1), dot(d, t2)) / rad;
    float r2 = dot(uv, uv);
    float ang = length(d - m);
    float ml = moonPhaseLight(phase);
    // Atmospheric glow: soft, scaled by how much of the disc is lit (no ghost ring around a new moon).
#if MOON_STYLE == 3
    // Small bloom hugging the disc, plus a faint wider glow.
    halo = (exp(-max(ang - rad, 0.0) / (rad * 0.45)) * 0.060 + exp(-ang / (rad * 2.5)) * 0.008) * (0.3 + 0.7 * ml) * MOON_BRIGHTNESS;
#elif MOON_STYLE == 0
    halo = (exp(-ang / (rad * 2.2)) * 0.050 + exp(-ang / (rad * 9.0)) * 0.020 + exp(-ang * 2.5) * 0.006) * (0.3 + 0.7 * ml) * MOON_BRIGHTNESS;
#elif MOON_STYLE == 2
    halo = (exp(-ang / (rad * 2.5)) * 0.040 + exp(-ang * 3.0) * 0.008) * (0.4 + 0.6 * ml) * MOON_BRIGHTNESS;
#else
    halo = (exp(-ang / (rad * 3.5)) * 0.020 + exp(-ang * 4.0) * 0.005) * ml * ml * MOON_BRIGHTNESS;
#endif
    occl = 0.0;
    if (dot(d, m) < 0.0 || r2 > 1.3) return vec3(0.0);
#if MOON_STYLE == 3
    {
        // Photographic moon (NASA Apollo 11 full-moon image), drawn in square blocks.
        vec2 puv = uv;
#if MOON_PIXELS > 0
        puv = (floor((uv * 0.5 + 0.5) * float(MOON_PIXELS)) + 0.5) / float(MOON_PIXELS) * 2.0 - 1.0;
#endif
        float pr2 = dot(puv, puv);
#if MOON_PIXELS > 0
        float pdisk = step(pr2, 1.0);                                  // blocky edge too
#else
        float pdisk = 1.0 - smoothstep(1.0 - 3.0 * (fwidth(r2) + 1e-4), 1.0, pr2);
#endif
        occl = pdisk;
        if (pdisk <= 0.0) return vec3(0.0);
        vec2 tc = (puv * 0.5 + 0.5) * 48.0;
        vec2 tf = tc - 0.5, ti = floor(tf), fr = tf - ti;           // bilinear between map texels
        float t00 = moonTexel(int(ti.x), int(ti.y)),       t10 = moonTexel(int(ti.x) + 1, int(ti.y));
        float t01 = moonTexel(int(ti.x), int(ti.y) + 1),   t11 = moonTexel(int(ti.x) + 1, int(ti.y) + 1);
        float alb = pow(mix(mix(t00, t10, fr.x), mix(t01, t11, fr.x), fr.y), 1.7);   // restore the photo's mare contrast
        vec3 psn = vec3(puv, sqrt(max(1.0 - pr2, 0.0)));
        float pa = moonPhaseAngle(phase);
        vec3 pL = vec3(sin(pa), 0.0, cos(pa));
        float psl = dot(psn, pL);
        // The photo already looks like a full moon; phases cut it with a soft, slightly ragged terminator.
        float plit = smoothstep(-0.03, 0.10, psl + (fbm2(puv * 6.0) - 0.5) * 0.05) * mix(0.55, 1.0, smoothstep(0.0, 0.45, psl));
        float pearth = 0.012 * (1.0 - ml);
        return vec3(1.00, 0.98, 0.95) * alb * (plit * 0.52 + pearth) * pdisk * MOON_BRIGHTNESS;
    }
#endif
    float aa = fwidth(r2) + 1e-4;
#if MOON_STYLE == 0
    float disk = 1.0 - smoothstep(0.80, 1.05, r2);                       // edge dissolved in haze
#else
    float disk = 1.0 - smoothstep(1.0 - 3.0 * aa - 0.015, 1.0 + aa, r2);   // edge softened by the air
#endif
    occl = disk;

    vec3 sn = vec3(uv, sqrt(max(1.0 - r2, 0.0)));
    vec2 p  = vec2(atan(sn.x, sn.z), asin(clamp(sn.y, -1.0, 1.0)));     // surface coords (foreshortened at the limb)

    // ---- Albedo: the moon is read through its albedo, not its relief. ----
    float maria = mariaMask(uv);
    float mott  = fbm2(p * 9.0 + 2.0) * 0.6 + fbm2(p * 26.0 + 7.0) * 0.4;           // fine regolith mottling
    float spots = max(brightSpots(p, 7.0, 21.0), max(brightSpots(p, 16.0, 22.0) * 0.8, brightSpots(p, 34.0, 23.0) * 0.6));
    float rays = rayCrater(uv, vec2(-0.16, -0.66), 0.05, 0.45, 1.0)                 // Tycho
               + rayCrater(uv, vec2(-0.30,  0.14), 0.04, 0.22, 7.0) * 0.6          // Copernicus
               + rayCrater(uv, vec2(-0.62,  0.20), 0.03, 0.18, 3.0) * 0.45;        // Kepler
    float highland = 0.70 * (0.84 + 0.32 * mott) + spots * 0.28;
    float mare     = 0.36 * (0.86 + 0.30 * mott) + spots * 0.10;
    float albedo = mix(highland, mare, maria) + rays * 0.20;
    vec3 tint = mix(vec3(1.00, 0.965, 0.90), vec3(0.93, 0.92, 0.90), maria);        // highlands warm, maria neutral grey

    // ---- Lighting: flat Lommel-Seeliger (real full-moon look) + relief only near the terminator. ----
    float a = moonPhaseAngle(phase);
    vec3 L = vec3(sin(a), 0.0, cos(a));
    float sl = dot(sn, L);
    float rim, rx, ry, e = 0.004;
    float h0 = moonHeight(p, rim);
    float hx = moonHeight(p + vec2(e, 0.0), rx);
    float hy = moonHeight(p + vec2(0.0, e), ry);
    float relief = (1.0 - smoothstep(0.05, 0.45, sl)) * smoothstep(0.25, 0.60, sn.z) * (1.0 - 0.7 * maria) * MOON_CRATER_DEPTH;
    vec2 grad = vec2(hx - h0, hy - h0) / e * 0.10 * relief;
    vec3 tx = normalize(vec3(sn.z, 0.0, -sn.x) + vec3(1e-4, 0.0, 0.0));
    vec3 ty = normalize(cross(sn, tx));
    vec3 n  = normalize(sn - tx * grad.x - ty * grad.y);
    float nl = max(dot(n, L), 0.0), nv = max(sn.z, 0.0);
    float ls = 2.0 * nl / (nl + nv + 1e-3) * 0.5;                                    // Lommel-Seeliger, flat disc at full
    float rough = (fbm2(p * 14.0 + 1.0) - 0.5) * 0.06;                               // ragged terminator
    float lit = ls * smoothstep(-0.02, 0.06, sl + rough);
    float earthshine = 0.0035 * (1.0 - ml);
#if MOON_STYLE == 0
    // Hazy: detail washed out by the air, warm dusty tint, dimmer, terminator blurred.
    albedo = mix(0.56, albedo, 0.40);
    lit = mix(lit, ls * smoothstep(-0.20, 0.25, sl), 0.7);
    return vec3(1.00, 0.86, 0.68) * albedo * (lit * 0.85 + earthshine * 2.0) * disk * MOON_BRIGHTNESS;
#elif MOON_STYLE == 2
    // Blood moon: deep red, dim, detail still faintly visible.
    albedo = mix(0.55, albedo, 0.65);
    return vec3(0.95, 0.30, 0.16) * albedo * (lit * 0.75 + 0.03) * disk * MOON_BRIGHTNESS;
#else
    return tint * albedo * (lit * 0.85 + earthshine) * disk * MOON_BRIGHTNESS;
#endif
}

vec4 cloudLayer(vec3 d, vec3 s, float t, int phase){
    if (d.y <= 0.0) return vec4(0.0);
    vec2 base = d.xz / (d.y + 0.10);
    // Low cumulus deck: large masses, eroded edges.
    vec2 uv = base * 0.42 + vec2(t * 0.0030, t * 0.0012);
    float n  = fbm2(uv) * 0.85 + fbm2(uv * 3.1 + 5.0) * 0.15;      // big, puffy masses
    float lo = 1.0 - CLOUD_COVERAGE * 0.85;
    float dens = smoothstep(lo, lo + 0.10, n);                       // crisp, defined edges
    // High cirrus streaks.
    vec2 uv2 = base * vec2(0.25, 0.9) + vec2(t * 0.0015, 0.0);
    float ci = smoothstep(0.55, 0.85, fbm2(uv2 + 13.0)) * 0.45 * CLOUD_COVERAGE;
    float fade = smoothstep(0.0, 0.10, d.y);
    float a = clamp(dens * 0.95 + ci * (1.0 - dens), 0.0, 1.0) * fade;
    if (a <= 0.001) return vec4(0.0);
    // Light: thinner toward the sun = brighter; thick cores darker underneath.
    float n2 = fbm2(uv + s.xz * 0.10) * 0.85 + fbm2(uv * 3.1 + 5.0 + s.xz * 0.3) * 0.15;
    float shade = clamp(1.0 - (n2 - n) * 3.5 - (n - lo) * 1.6, 0.15, 1.0);
    shade = mix(shade, 0.9, ci * (1.0 - dens));
    float silver = pow(max(dot(d, s), 0.0), 12.0) * (1.0 - dens * 0.6);
    float se = s.y, dayF = dayFactor(se), twi = twilightFactor(se);
    vec3 dayC   = mix(vec3(0.30, 0.33, 0.40), vec3(0.98, 0.96, 0.93), shade) + silver * 0.8;
    vec3 twC    = mix(vec3(0.16, 0.11, 0.15), vec3(1.15, 0.52, 0.24), shade) + silver * vec3(1.2, 0.6, 0.3);
    vec3 nightC = vec3(0.004, 0.006, 0.011) + vec3(0.020, 0.024, 0.032) * shade * moonPhaseLight(phase) * MOON_BRIGHTNESS;
    vec3 col = mix(nightC * NIGHT_BRIGHTNESS, twC, clamp(twi * (1.0 - 0.6 * dayF), 0.0, 1.0));
    col = mix(col, dayC, dayF);
    return vec4(col, a);
}

// Overcast deck (reference style): one continuous layer of large, soft billows.
// Returns a brightness multiplier around 1.0 for the haze colour.
float overcastDeck(vec3 d, vec3 s, float t){
    // Heavy overcast (matched to the Eclipse reference in game): big, soft cloud masses with dark undersides
    // and brighter breaks between them, on two layers at different heights, so they converge with
    // perspective and drift at different speeds. Range on screen about 0.7x .. 1.4x of the haze colour.
    if (d.y <= 0.0) return 1.0;
    // Dynamic: the deck drifts with the wind (a cloud mass crosses the view in about a minute at Cloud speed 1)
    // and keeps changing shape (the warp field evolves on its own clock), like Eclipse's volumetric clouds.
    float ct = mod(t, 36000.0) * CLOUD_SPEED;                 // wrapped: keeps the noise coordinates precise
    vec2 wind = vec2(ct * 0.018, ct * 0.0065);
    vec2 p = d.xz / (d.y + 0.10) * 0.50 + wind;            // low layer: big masses, strong perspective
    vec2 morph = vec2(ct * 0.011, -ct * 0.008);              // the warp moves differently from the wind: shapes evolve
    vec2 w = vec2(fbm2(p * 0.7 + 3.1 + morph), fbm2(p * 0.7 + 9.7 - morph)) - 0.5;
    p += w * 0.7;                                          // domain warp: billowy, not blobby
    float n  = fbm2(p);
    vec2 q = d.xz / (d.y + 0.28) * 0.90 + wind * 1.7 + 5.0; // high layer: finer, slower to converge
    float n2 = fbm2(q);
    float cov = clamp(CLOUD_COVERAGE, 0.0, 1.0);
    float n3 = fbm2(p * 2.6 + 7.0);                        // ragged detail on the masses
    // threshold set from the field's long-run distribution: Cloud coverage = the share of sky covered on average
    float c0 = 0.509 - (cov - 0.5) * 0.30;
    float dens = smoothstep(c0 - 0.07, c0 + 0.07, n * 0.62 + n2 * 0.26 + n3 * 0.18);
    // light from the sun's side: where the cloud thins towards the sun, its edge is lit; where it thickens, dark
    vec2 sd = normalize(s.xz + 1e-4) * 0.07;
    float lit = clamp(0.5 + (n - fbm2(p + sd)) * 5.0, 0.0, 1.0);
    float body = mix(1.36, 0.68, dens) * mix(0.90, 1.12, lit * (1.0 - 0.5 * dens));
    float fade = smoothstep(0.03, 0.32, d.y);              // flattens into the haze at the horizon
    // the sun only as a dim, diffuse brightening through the deck (none through thick cloud)
    float mu = max(dot(d, s), 0.0);
    float sunGlow = (pow(mu, 60.0) * 0.20 + pow(mu, 8.0) * 0.10) * (1.0 - 0.85 * dens);
    sunGlow *= SUN_THROUGH_CLOUDS * smoothstep(-0.02, 0.06, d.y) * smoothstep(-0.05, 0.05, s.y);
    return mix(1.0, body, fade * CLOUD_DEFINITION) + sunGlow;
}

// The day's overcast deck seen at twilight and night: same noise and shapes, broken up so stars show in
// the gaps, lit dimly and side-on by the low sun, then faintly by the moon.
vec4 deckClouds(vec3 d, vec3 s, float t, int phase){
    if (d.y <= 0.0) return vec4(0.0);
    float ctn = mod(t, 36000.0) * CLOUD_SPEED;
    vec2 p = d.xz / (d.y + 0.45) * 0.38 + vec2(ctn * 0.012, ctn * 0.0045);
    vec2 w = vec2(fbm2(p * 0.9 + 3.1), fbm2(p * 0.9 + 9.7)) - 0.5;
    p += w * 1.0;
    float n = fbm2(p);
    float lo = 0.62 - 0.22 * NIGHT_CLOUDS;
    float a = smoothstep(lo, lo + 0.16, n) * smoothstep(0.0, 0.18, d.y);
    if (a <= 0.001) return vec4(0.0);
    float shade = clamp(1.15 - (n - lo) * 1.6, 0.35, 1.0);
    float se = s.y, dayF = dayFactor(se), twi = twilightFactor(se);
    vec2 dh = normalize(d.xz + 1e-5), sh = normalize(s.xz + 1e-5);
    float side = 0.5 + 0.5 * dot(dh, sh);
    vec3 twC = mix(vec3(0.10, 0.095, 0.10), vec3(0.42, 0.29, 0.20), side * side) * shade;
    vec3 nightC = vec3(0.006, 0.007, 0.009) + vec3(0.016, 0.018, 0.022) * shade * moonPhaseLight(phase) * MOON_BRIGHTNESS;
    vec3 dayC = vec3(0.50, 0.49, 0.46) * shade;
    vec3 col = mix(nightC * NIGHT_BRIGHTNESS, twC, clamp(twi * (1.0 - 0.6 * dayF), 0.0, 1.0));
    col = mix(col, dayC, dayF);
    return vec4(col, a * 0.92);
}

// Full sky. detail = stars, Milky Way, sun, moon, clouds.
vec3 skyFull(vec3 d, vec3 s, float worldT, float t, int phase){
    vec3 col = skyBase(d, s);
    float se = s.y;
    float nightF = nightFactor(se), dayF = dayFactor(se);
    float horizonFade = smoothstep(-0.02, 0.12, d.y);

    float halo, occl;
    vec3 moon = moonDisk(d, -s, phase, halo, occl);
    if (nightF > 0.01 && d.y > -0.05){
        vec3 cd = celestial(d, worldT / 24000.0 * 2.0 * PI);
        float band;
        vec3 mw = milkyWay(cd, band);
        float vis = nightF * horizonFade * (1.0 - 0.35 * moonPhaseLight(phase) * MOON_BRIGHTNESS);
        float dens = STAR_DENSITY * (1.0 + 2.0 * band);
        vec3 stars = starLayer(cd, 700.0, 0.45 * band * STAR_DENSITY, 0.08, 0.020, t)   // unresolved grain in the band
                   + starLayer(cd, 320.0, 0.20 * dens, 0.07, 0.050, t)
                   + starLayer(cd, 130.0, 0.12 * dens, 0.05, 0.150, t)
                   + starLayer(cd,  50.0, 0.08 * STAR_DENSITY, 0.035, 0.500, t);
        col += (mw + stars * STAR_BRIGHTNESS) * vis * (1.0 - occl);
    }
#if MOON_STYLE == 3
    vec3 haloC = vec3(0.90, 0.90, 0.88);
#elif MOON_STYLE == 0
    vec3 haloC = vec3(0.95, 0.85, 0.72);
#elif MOON_STYLE == 2
    vec3 haloC = vec3(0.85, 0.28, 0.15);
#else
    vec3 haloC = vec3(0.75, 0.82, 1.0);
#endif
    col += (moon + halo * haloC) * smoothstep(-0.02, 0.03, -s.y) * smoothstep(-0.01, 0.02, d.y);

    float mu = dot(d, s);
    float sunDisk = smoothstep(0.99990, 0.99996, mu);
    col += sunColor(se) * sunDisk * 40.0 * smoothstep(-0.03, 0.02, se) * SUN_INTENSITY;

#if defined CLOUDS && CLOUD_STYLE == 0
    vec4 cl = deckClouds(d, s, t, phase);
    col = mix(col, cl.rgb, cl.a);
#elif defined CLOUDS
    vec4 cl = cloudLayer(d, s, t, phase);
    col = mix(col, cl.rgb, cl.a);
#endif
    return col;
}
#endif
