#ifndef NV_BIRDS_GLSL
#define NV_BIRDS_GLSL
// Occasional flocks of bird silhouettes crossing the sky. Returns 0..1 coverage for sky direction d.
// One flock per time slot; it crosses ~70 degrees of sky in BIRD_CROSS_TIME seconds, then the sky stays empty
// until the next slot. Birds: V-shaped wings that flap, loose formation, slight bobbing.

float segDist(vec2 p, vec2 a, vec2 b){
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
}

// Distance to a segment whose radius tapers from ra (at a) to rb (at b).
float taperSeg(vec2 p, vec2 a, vec2 b, float ra, float rb){
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - mix(ra, rb, h);
}

// One bird built in 3D and projected onto the sky: F = travel direction, Wv = wingspan axis,
// Yv = world up, all already projected to the 2D sky frame. Half-span = 1. The bird flies across
// the view (body along F, head leading, wings swept back), so it never faces the camera.
// flapY: wing angle (-1..1), bend: extra flex of the outer wing.
float birdShape(vec2 q, vec2 F, vec2 Wv, vec2 Yv, float flapY, float bend){
    float a1 = flapY * 0.55;
    float a2 = flapY * 0.95 + bend * 0.35;
    // body: head leading, slim tail fan behind
    float d = taperSeg(q, F * 0.34, F * -0.20, 0.035, 0.050);
    d = min(d, taperSeg(q, F * -0.20, F * -0.42 + Wv * 0.07, 0.035, 0.012));
    d = min(d, taperSeg(q, F * -0.20, F * -0.42 - Wv * 0.07, 0.035, 0.012));
    for (int k = 0; k < 2; k++){
        float sd = (k == 0) ? 1.0 : -1.0;
        vec2 S = F * 0.06 + Wv * (0.05 * sd);                                        // shoulder
        vec2 E = S + Wv * (0.46 * sd * cos(a1)) + Yv * (0.46 * sin(a1)) + F * 0.05;   // wrist leads slightly
        vec2 T = E + Wv * (0.52 * sd * cos(a2)) + Yv * (0.52 * sin(a2)) - F * 0.26;   // tip swept back
        d = min(d, taperSeg(q, S, E, 0.075, 0.050));
        d = min(d, taperSeg(q, E, T, 0.050, 0.010));
    }
    return d;
}

float birdMask(vec3 d, float t){
#if BIRDS == 0
    return 0.0;
#else
    if (d.y < -0.02) return 0.0;
  #if BIRDS == 1
    const float period = 180.0;
  #elif BIRDS == 2
    const float period = 90.0;
  #else
    const float period = 45.0;
  #endif
    const float dur = 32.0;
    float slot = floor(t / period);
    float tau = t - slot * period;
    vec3 r = hash33(vec3(slot, 4.7, 1.3));
  #ifdef BIRD_TEST
    tau = dur * 0.5; r = vec3(0.5, 0.4, 0.6);
  #endif
    if (tau > dur || r.z < 0.25) return 0.0;                       // some slots stay empty: irregular rhythm
    float heading = r.x * 6.2832;
    float elev = mix(0.32, 0.80, r.y);                              // 18..46 degrees above the horizon: high and distant
    int count = 3 + int(r.z * 6.99);
    float prog = tau / dur;                                         // 0..1 across the sky
  #ifdef BIRD_TEST
    heading = 3.1416; elev = 0.45;
  #endif
    float dirSign = (hash13(vec3(slot, 2.2, 7.7)) < 0.5) ? 1.0 : -1.0;          // flock flies left or right
    float az = heading + dirSign * (prog - 0.5) * 1.22;             // sweep ~70 degrees
    vec3 c = normalize(vec3(cos(elev) * sin(az), sin(elev), -cos(elev) * cos(az)));
    vec3 fwd = normalize(vec3(cos(az), 0.0, sin(az)));              // direction of travel (tangent)
    vec3 up = normalize(cross(fwd, c));
    if (up.y < 0.0) up = -up;
    // Bird axes in 3D, projected onto the sky frame (fwd, up). Seen from below at this elevation the
    // wingspan is foreshortened by sin(elev) and wing flaps read as up/down motion.
    vec3 awayH = normalize(vec3(c.x, 0.0, c.z));                                // horizontal, away from the viewer
    vec3 F3 = normalize(fwd * dirSign + awayH * 0.55);                           // heading ~30 deg away: crossing and receding
    vec3 W3 = normalize(cross(F3, vec3(0.0, 1.0, 0.0)));
    vec2 F2 = vec2(dot(F3, fwd), dot(F3, up));
    vec2 W2 = vec2(dot(W3, fwd), dot(W3, up));
    vec2 Y2 = vec2(dot(vec3(0.0, 1.0, 0.0), fwd), dot(vec3(0.0, 1.0, 0.0), up));
    float size = 0.0050 * BIRD_SIZE * mix(0.85, 1.15, r.y);         // angular half-wingspan (radians)
    float m = 0.0;
    float px = fwidth(dot(d, fwd)) + 1e-5;
    for (int i = 0; i < 9; i++){
        if (i >= count) break;
        vec3 h = hash33(vec3(slot, float(i), 9.1));
        // Formation: a loose V for some flocks, a scattered group for others.
        vec2 off;
        if (r.y < 0.5){
            float rank = float((i + 1) / 2);
            float side = (i == 0) ? 0.0 : (mod(float(i), 2.0) * 2.0 - 1.0);
            off = vec2((-rank * 3.2 + (h.x - 0.5) * 2.0) * dirSign, side * rank * 1.4 + (h.y - 0.5) * 1.0);   // trails behind the leader
        } else {
            off = (h.xy - 0.5) * vec2(14.0, 7.0);
        }
        off += vec2(sin(t * 0.6 + h.z * 6.0), cos(t * 0.45 + h.x * 6.0)) * 0.5;   // slow drift
        off.y += sin(t * 1.1 + h.y * 9.0) * 0.3;                                  // bobbing
        vec3 dc = d - c;
        vec2 q = vec2(dot(dc, fwd), dot(dc, up)) / size - off;
        // Flap in bursts, then glide: real birds rarely flap continuously.
        float cycle = fract(t / (2.8 + 1.6 * h.z) + h.x);
        float flapping = 1.0 - smoothstep(0.30, 0.42, cycle);
        float ph = t * (6.5 + 2.5 * h.y) + h.x * 20.0;
        float flapY = mix(-0.15, sin(ph), flapping);                 // glide: wings slightly drooped
        float bend  = mix(0.35, sin(ph - 0.9), flapping);            // glide: gentle arch
        float sd = birdShape(q, F2, W2, Y2, flapY, bend) * size;                 // back to radians
        m = max(m, 1.0 - smoothstep(-px, px, sd));
    }
    float fade = smoothstep(0.0, 0.12, prog) * (1.0 - smoothstep(0.88, 1.0, prog));
    return m * fade;
#endif
}
#endif
