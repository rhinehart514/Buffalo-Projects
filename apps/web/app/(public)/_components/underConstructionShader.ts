/* The "being rebuilt" blueprint: a profile or organization page draws itself
   block by block, holds, then resets. Ported from
   output/profiles/under-construction/construct.glsl. Sizes are CSS pixels. */
export const CONSTRUCTION_SHADER = `precision highp float;

uniform vec2 u_res;

uniform float u_time;

uniform float u_layout;

uniform vec3 u_accent;

uniform vec3 u_paper;

uniform float u_loop;

vec3 col;
vec2 px;
float T;

float sdBox(vec2 p, vec2 c, vec2 h, float r) {
  r = min(r, min(h.x, h.y));
  vec2 q = abs(p - c) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void blockK(vec4 r, float delay, float radius, float kind) {
  vec2 o = r.xy * u_res;
  vec2 s = r.zw * u_res;
  vec2 c = o + s * 0.5;
  float d = sdBox(px, c, s * 0.5, radius);
  float p = clamp((T - delay) / 0.9, 0.0, 1.0);
  float done = smoothstep(0.85, 1.0, p);
  bool vert = kind > 0.5 && kind < 1.5;
  bool plain = kind > 1.5;
  float front = vert ? (o.y + s.y * (1.0 - p)) : (o.x + s.x * p);
  float fill = vert ? step(front, px.y) : step(px.x, front);
  fill *= step(d, 0.0);
  float stripe = step(0.5, fract((px.x + px.y + u_time * 30.0) / 14.0));
  vec3 hatch = mix(u_paper, u_accent, 0.10 + 0.10 * stripe);
  vec3 built = vert ? mix(vec3(1.0), u_accent, 0.85) : vec3(1.0);
  if (d < 0.0) {
    vec3 fin = built;
    if (!vert && !plain && s.y > 50.0) {
      float ly = o.y + s.y * 0.38;
      float l1 = step(abs(px.y - ly), 3.5) * step(o.x + 18.0, px.x) * step(px.x, o.x + 18.0 + s.x * 0.45);
      float l2 = step(abs(px.y - (ly + 16.0)), 3.0) * step(o.x + 18.0, px.x) * step(px.x, o.x + 18.0 + s.x * 0.28);
      fin = mix(fin, vec3(0.925, 0.915, 0.885), max(l1, l2));
    }
    col = mix(col, mix(hatch, fin, done), fill);
  }
  float dash = step(0.45, fract((px.x - px.y) / 10.0 - u_time * 0.6));
  float line = 1.0 - smoothstep(0.6, 1.6, abs(d));
  vec3 edgeDone = vert ? u_accent : vec3(0.86, 0.84, 0.79);
  float a = line * mix(0.55 * dash + 0.15, 1.0, done);
  col = mix(col, mix(u_accent, edgeDone, done), a);
  float dist = vert ? abs(px.y - front) : abs(px.x - front);
  float head = (1.0 - smoothstep(0.0, 2.0, dist)) * step(d, 0.0) * (1.0 - done) * step(0.001, p);
  col = mix(col, u_accent, head);
}

void block(vec4 r, float delay, float radius) { blockK(r, delay, radius, 0.0); }

void person() {
  blockK(vec4(0.05, 0.07, 0.085, 0.15), 0.0, 999.0, 2.0);
  block(vec4(0.16, 0.08, 0.30, 0.055), 0.4, 6.0);
  block(vec4(0.16, 0.16, 0.18, 0.03), 0.7, 4.0);
  block(vec4(0.70, 0.09, 0.11, 0.06), 0.9, 30.0);
  block(vec4(0.83, 0.09, 0.12, 0.06), 1.0, 30.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    block(vec4(0.05 + fi * 0.228, 0.29, 0.21, 0.12), 1.3 + fi * 0.18, 10.0);
  }
  block(vec4(0.05, 0.47, 0.16, 0.03), 2.2, 4.0);
  for (int r = 0; r < 4; r++) {
    float fr = float(r);
    float y = 0.53 + fr * 0.105;
    block(vec4(0.05, y, 0.22, 0.08), 2.5 + fr * 0.35, 8.0);
    for (int c = 0; c < 5; c++) {
      float fc = float(c);
      block(vec4(0.29 + fc * 0.133, y, 0.12, 0.08), 2.7 + fr * 0.35 + fc * 0.08, 8.0);
    }
  }
}

void org() {
  blockK(vec4(0.05, 0.07, 0.10, 0.17), 0.0, 14.0, 2.0);
  block(vec4(0.17, 0.08, 0.36, 0.06), 0.4, 6.0);
  block(vec4(0.17, 0.17, 0.24, 0.03), 0.7, 4.0);
  block(vec4(0.80, 0.09, 0.15, 0.06), 0.9, 30.0);
  blockK(vec4(0.05, 0.31, 0.43, 0.30), 1.2, 12.0, 2.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float h = 0.06 + 0.17 * fract(sin(fi * 12.9898) * 43758.5453);
    blockK(vec4(0.075 + fi * 0.05, 0.58 - h, 0.032, h), 1.6 + fi * 0.12, 3.0, 1.0);
  }
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    block(vec4(0.52, 0.31 + fi * 0.103, 0.43, 0.085), 1.5 + fi * 0.2, 10.0);
  }
  block(vec4(0.05, 0.66, 0.14, 0.03), 2.6, 4.0);
  for (int r = 0; r < 3; r++) {
    float fr = float(r);
    block(vec4(0.05, 0.72 + fr * 0.085, 0.90, 0.065), 2.9 + fr * 0.3, 8.0);
  }
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  px = vec2(fc.x, u_res.y - fc.y);
  float t = mod(u_time, u_loop);
  float build = u_loop - 2.5;
  T = t < build ? t * (5.0 / build) * 1.25 : 99.0;
  col = u_paper;
  vec2 g = mod(px, 24.0) - 12.0;
  float dotv = 1.0 - smoothstep(0.6, 1.3, length(g));
  col = mix(col, vec3(0.80, 0.78, 0.72), dotv * 0.7);
  if (u_layout < 0.5) { person(); } else { org(); }
  float fade = smoothstep(u_loop - 0.8, u_loop, t);
  vec3 blank = u_paper;
  vec2 g2 = mod(px, 24.0) - 12.0;
  blank = mix(blank, vec3(0.80, 0.78, 0.72), (1.0 - smoothstep(0.6, 1.3, length(g2))) * 0.7);
  col = mix(col, blank, fade);
  gl_FragColor = vec4(col, 1.0);
}
`;
