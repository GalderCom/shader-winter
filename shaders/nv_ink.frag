#version 330
// Nocturn-vocyn: comic ink outlines (composite stage: before Viewpoint's fog and tone curve, so far lines fade
// into the haze and the grade treats them like the rest of the picture).
//
// Three kinds of line, all from Viewpoint's own buffers:
//   - silhouettes and corners from the depth (second difference of 1/w: zero on any flat surface, large where
//     one thing stands in front of another or two surfaces meet);
//   - folds and edges from the normals (roof ridges, wall corners, the edges of boxes, cars and bodies);
//   - detail from the surface colour (window frames, doors, planks), optional and lighter.
// The line width breathes along each line (world-anchored noise) and is thicker close up, like a pen.

in vec2 vUv;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform sampler2D uNormal;
uniform sampler2D uAlbedo;
uniform mat4 uViewProjection;
out vec4 fragColor;

#include "lib/nv_settings.glsl"

float ih(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float inoise(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float a = mix(mix(ih(i), ih(i + vec3(1,0,0)), f.x), mix(ih(i + vec3(0,1,0)), ih(i + vec3(1,1,0)), f.x), f.y);
    float b = mix(mix(ih(i + vec3(0,0,1)), ih(i + vec3(1,0,1)), f.x), mix(ih(i + vec3(0,1,1)), ih(i + vec3(1,1,1)), f.x), f.y);
    return mix(a, b, f.z);
}
float invW(vec4 r3, vec2 uv){
    float z = texture(uDepth, uv).r;
    return dot(r3, vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0));
}
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

void main(){
    vec4 base = texture(uColor, vUv);
    fragColor = base;
    float depth = texture(uDepth, vUv).r;
    if (depth >= 1.0) return;                                // the sky gets no ink; objects against it do

    mat4 iVP = inverse(uViewProjection);
    vec4 r3 = vec4(iVP[0][3], iVP[1][3], iVP[2][3], iVP[3][3]);
    vec2 ndc = vUv * 2.0 - 1.0;
    vec4 ph = iVP * vec4(ndc, depth * 2.0 - 1.0, 1.0);
    vec3 P = ph.xyz / ph.w;
    vec4 e4 = iVP * vec4(0.0, 0.0, -1.0, 1.0);
    float dist = distance(P, e4.xyz / e4.w);
    float fade = 1.0 - smoothstep(OUTLINE_DISTANCE * 0.6, OUTLINE_DISTANCE, dist);
    if (fade <= 0.0) return;

    // pen width: thicker close up, breathing along the line
    float wob = inoise(P * 1.7);
    float widthPx = OUTLINE_WIDTH * mix(1.5, 0.85, smoothstep(2.0, 25.0, dist)) * mix(0.65, 1.35, wob);
    vec2 px = max(widthPx, 0.75) / vec2(textureSize(uDepth, 0));

    vec2 off[8] = vec2[8](vec2(1,0), vec2(-1,0), vec2(0,1), vec2(0,-1), vec2(1,1), vec2(-1,-1), vec2(1,-1), vec2(-1,1));

    // depth: silhouettes and corners
    float c = invW(r3, vUv);
    float lap = 0.0;
    for (int k = 0; k < 8; k += 2){
        float a = invW(r3, vUv + off[k] * px), b = invW(r3, vUv + off[k + 1] * px);
        lap = max(lap, abs(a + b - 2.0 * c) * (k < 4 ? 1.0 : 0.7));
    }
    float eD = smoothstep(0.015, 0.06, lap / max(abs(c), 1e-6));

    // normals: folds and hard edges
    vec3 nC = normalize(texture(uNormal, vUv).xyz + 1e-5);
    float fold = 0.0;
    for (int k = 0; k < 8; k++){
        vec3 nN = normalize(texture(uNormal, vUv + off[k] * px).xyz + 1e-5);
        fold = max(fold, 1.0 - dot(nC, nN));
    }
    float eN = smoothstep(0.12, 0.35, fold);

    // surface colour: detail lines (lighter)
    float aC = lum(texture(uAlbedo, vUv).rgb), aMax = 0.0;
    for (int k = 0; k < 4; k++) aMax = max(aMax, abs(lum(texture(uAlbedo, vUv + off[k] * px).rgb) - aC));
    float eA = smoothstep(0.18, 0.40, aMax) * OUTLINE_DETAIL;

    // Grass and leaves (Viewpoint marks foliage in the albedo alpha, > 0.875): every blade is an edge, so inking
    // them turned fields into black mats. Foliage - and edges caused by foliage next to it - only gets a faint
    // line (Foliage outlines).
    float folC = texture(uAlbedo, vUv).a > 0.875 ? 1.0 : 0.0;
    float folN = 0.0;
    for (int k = 0; k < 8; k++) folN += texture(uAlbedo, vUv + off[k] * px).a > 0.875 ? 1.0 : 0.0;
    float folW = max(folC, folN / 8.0);
    float ink = max(eD, max(eN * 0.9, eA * 0.6)) * fade * OUTLINE_STRENGTH * mix(1.0, FOLIAGE_INK, folW);
    // ink: near-black, a touch warm, keeps a trace of what is under it
    fragColor = vec4(mix(base.rgb, base.rgb * 0.05 * vec3(1.05, 1.0, 0.92), clamp(ink, 0.0, 1.0)), base.a);
}
