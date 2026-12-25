// What falls out of the sky, in the tilted view: snow above the height where it melts, rain below, slanted by the wind,
// thick where much falls. Everything moves on the graphics chip. A box of drops repeats around the camera; each has its
// place in the landscape and its own height above the sea, so neither the camera nor terrain that is still loading can
// push it. The mountains hide what is behind them, and the ground ends the fall, both by depth.
import type { CustomLayerInterface, CustomRenderMethodInput, Map as M } from "maplibre-gl";
import { GRID, type Field } from "./weather";

const MAX = 48000, PUFFS = 420, EXTENT = 8192, TALL = .16; // the box is 0.16 times as high as wide
const VERT = (prelude: string, define: string) => `#version 300 es
precision highp float;
${prelude}
${define}
in vec4 a_seed;
uniform sampler2D u_field; uniform vec4 u_area; // the weather grid: west, north, 1/width, 1/height in tile units
uniform vec2 u_center, u_wrap, u_drift, u_slant, u_screen; uniform float u_box, u_tall, u_base, u_floor, u_fallen, u_rise, u_weight, u_size, u_time, u_melt; uniform highp int u_kind; // 0 snow, 1 rain, 2 cloud
out vec2 v_uv; out float v_alpha; out float v_seed;
const vec2 C[4] = vec2[4](vec2(0., 0.), vec2(1., 0.), vec2(0., 1.), vec2(1., 1.));
void main() {
  vec2 corner = C[gl_VertexID]; v_uv = corner; v_seed = a_seed.w * 57. + a_seed.x * 13.;
  float pace = u_kind == 2 ? 1. : mix(.8, 1.2, a_seed.w);
  vec2 q = fract(a_seed.xy - u_wrap + u_drift * pace) - .5, p = u_center + q * u_box;
  float h = u_kind == 2 ? mix(.55, .8, a_seed.z) : fract(a_seed.z - u_fallen * pace - u_base / u_tall), alt = u_base + h * u_tall;
  vec4 f = texture(u_field, (p - u_area.xy) * u_area.zw);
  float melt = f.b * 6000. * u_melt, soft = 60. * u_melt, dice = fract(a_seed.w * 7.31 + a_seed.x * 3.7);
  float show = 1. - smoothstep(.36, .5, length(q));
  if (u_kind == 2) show *= smoothstep(dice * .9, dice * .9 + .25, f.g) ;
  else show *= smoothstep(dice - .04, dice + .04, f.r) * step(.02, f.r) * smoothstep(0., .1, h) * (1. - smoothstep(.85, 1., h)) * (u_kind == 0 ? smoothstep(melt - soft, melt + soft, alt) : 1. - smoothstep(melt - soft, melt + soft, alt));
  show *= clamp((u_weight - fract(dice * 13.7)) * 5. + u_weight, 0., 1.);
  if (show < .02 || alt < u_floor) { gl_Position = vec4(2., 2., 2., 1.); v_alpha = 0.; return; }
  vec4 at = projectTileFor3D(p, alt);
  float near = projectTileFor3D(u_center, u_base).w / max(at.w, 1e-6);
  vec2 px = u_screen * .5;
  if (u_kind == 1) {
    vec4 tail = projectTileFor3D(p - u_slant * u_box * pace, alt + u_rise * pace);
    vec2 a = at.xy / at.w * px, b = tail.xy / tail.w * px, d = b - a; d /= max(length(d), 1e-3);
    vec4 end = mix(at, tail, corner.y); end.xy += vec2(-d.y, d.x) * (corner.x - .5) * u_size * clamp(near, .6, 1.8) / px * end.w; gl_Position = end;
  } else {
    float size = u_size * mix(.6, 1.35, a_seed.w) * (u_kind == 2 ? near : clamp(near, .45, 2.6));
    vec2 off = (corner - .5) * vec2(size, u_kind == 2 ? -size * .5 : -size);
    if (u_kind == 0) off.x += sin(u_time * mix(.7, 1.5, a_seed.z) + a_seed.x * 40.) * u_size * .5; // sways sideways on the screen, never up
    gl_Position = at + vec4(off / px * at.w, 0., 0.);
  }
  // a cloud thins out in front of the camera, it must not wall it in
  v_alpha = show * (u_kind == 2 ? 1. - smoothstep(1.15, 1.9, near) : mix(.5, 1., clamp(near, 0., 1.)));
}`;
const FRAG = `#version 300 es
precision highp float;
in vec2 v_uv; in float v_alpha; in float v_seed; uniform vec3 u_ink; uniform float u_shade; uniform highp int u_kind; out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  if (u_kind == 1) { float a = v_alpha * u_shade * (1. - v_uv.y) * smoothstep(0., .35, v_uv.x) * smoothstep(1., .65, v_uv.x); color = vec4(u_ink * a, a); return; }
  if (u_kind == 2) {
    vec2 c = (v_uv - .5) * 2., n = v_uv * vec2(3.2, 2.) + v_seed; float f = noise(n) * .55 + noise(n * 2.3) * .3 + noise(n * 5.1) * .15;
    float a = smoothstep(.12, .75, (1. - dot(c, c)) * (.35 + f)) * v_alpha * u_shade; color = vec4(mix(u_ink, vec3(1.), clamp(.9 - v_uv.y * .75 + f * .35, 0., 1.)) * a, a); return;
  }
  // a white grain, lit from the upper left like the relief, over its own cool shade: so it also shows on white ground
  float grain = 1. - smoothstep(.36, .62, length(v_uv - vec2(.46, .45)) * 2.), shade = (1. - smoothstep(.3, .9, length(v_uv - vec2(.53, .55)) * 2.)) * u_shade;
  float a = grain + shade * (1. - grain); color = vec4(mix(u_ink, vec3(1.), grain / max(a, .001)) * a, a) * v_alpha;
}`;

type State = { field: Field | null; exaggeration: number; night: boolean };
export function skyLayer(state: () => State): CustomLayerInterface {
  let map: M, gl: WebGL2RenderingContext, seeds: WebGLBuffer, vao: WebGLVertexArrayObject, tex: WebGLTexture, timer: any = 0, loaded: Field | null = null, last = 0, wet = false, cloudy = false;
  const moved = [{ fallen: 0, x: 0, y: 0 }, { fallen: 0, x: 0, y: 0 }, { fallen: 0, x: 0, y: 0 }], programs = new Map<string, { p: WebGLProgram; at: (n: string) => WebGLUniformLocation | null }>();
  const program = (s: CustomRenderMethodInput["shaderData"]) => {
    let r = programs.get(s.variantName); if (r) return r;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT(s.vertexShaderPrelude, s.define)], [gl.FRAGMENT_SHADER, FRAG]] as const) { const x = gl.createShader(type)!; gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn("sky:", gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.bindAttribLocation(p, 0, "a_seed"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.warn("sky:", gl.getProgramInfoLog(p));
    const known = new Map<string, WebGLUniformLocation | null>();
    r = { p, at: n => { if (!known.has(n)) known.set(n, gl.getUniformLocation(p, n)); return known.get(n)!; } }; programs.set(s.variantName, r); return r;
  };
  const upload = (f: Field) => {
    const d = new Uint8Array(GRID * GRID * 4), b = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
    f.cells.forEach((c, i) => d.set([b(c.wet), b(c.cloud), b(c.melt / 6000), 255], i * 4));
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GRID, GRID, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    loaded = f; wet = f.cells.some(c => c.wet > 0); cloudy = f.cells.some(c => c.cloud > .1);
  };
  return {
    id: "x-sky", type: "custom", renderingMode: "3d",
    onAdd(m, g) {
      map = m; gl = g as WebGL2RenderingContext; vao = gl.createVertexArray()!; seeds = gl.createBuffer()!;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, seeds); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(MAX * 4).map(() => Math.random()), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
      tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    },
    onRemove() { clearTimeout(timer); timer = 0; gl.deleteBuffer(seeds); gl.deleteVertexArray(vao); gl.deleteTexture(tex); for (const { p } of programs.values()) gl.deleteProgram(p); programs.clear(); loaded = null; },
    render(_, o) {
      const s = state(), z = map.getZoom(), pitch = map.getPitch(); if (!s.field || pitch < 18 || z < 8.5) { last = 0; return; }
      if (s.field !== loaded) upload(s.field); if (!wet && !cloudy) return;
      const now = performance.now(), dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
      const el = map.getContainer(), w = el.clientWidth, h = el.clientHeight, dpr = map.getPixelRatio(), c = map.getCenter(), span = Math.max(w, h) * 3, wide = span / (512 * 2 ** Math.floor(z)), b = map.getBearing() * Math.PI / 180, ahead = span * .1 * Math.sin(pitch * Math.PI / 180) / (512 * 2 ** z);
      const x = (c.lng + 180) / 360 + Math.sin(b) * ahead, y = (1 - Math.asinh(Math.tan(c.lat * Math.PI / 180)) / Math.PI) / 2 - Math.cos(b) * ahead, metres = 40075016.7 * Math.cos(c.lat * Math.PI / 180);
      // the wind blows from `from`; on the map y grows southwards. A flake drifts further than a drop
      const f = s.field, to = (f.from + 180) * Math.PI / 180, wx = Math.sin(to), wy = -Math.cos(to), ms = f.wind / 3.6, most = .6 * Math.max(0, Math.tan((pitch - map.getVerticalFieldOfView() / 2) * Math.PI / 180)); // more slant, and wind from behind would carry it up the screen, at the lower edge first
      const kinds = [{ speed: 46, lean: Math.min(1.1, most, ms / 6) }, { speed: 520, lean: Math.min(.8, most, ms / 16) }, { speed: 0, lean: 0 }]; // pixels a second at the middle of the map
      kinds.forEach((k, i) => { const side = i === 2 ? Math.min(14, 2 + ms) : k.speed * k.lean, m = moved[i]; m.fallen += k.speed * dt / (span * TALL); m.x += wx * side * dt / span; m.y += wy * side * dt / span; });
      const { p, at } = program(o.shaderData), tz = Math.min(16, Math.floor(z)), n = 2 ** tz, wrap = Math.floor(x), tx = Math.floor((x - wrap) * n), ty = Math.max(0, Math.min(n - 1, Math.floor(y * n)));
      const d = o.getProjectionData({ tileID: { wrap, canonical: { x: tx, y: ty, z: tz } }, applyGlobeMatrix: true }), X = (v: number) => ((v - wrap) * n - tx) * EXTENT, Y = (v: number) => (v * n - ty) * EXTENT, U = (k: string, v: number) => gl.uniform1f(at(k), v);
      gl.useProgram(p); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(at("u_field"), 0);
      gl.uniformMatrix4fv(at("u_projection_matrix"), false, d.mainMatrix as Float32Array); gl.uniformMatrix4fv(at("u_projection_fallback_matrix"), false, d.fallbackMatrix as Float32Array);
      gl.uniform4fv(at("u_projection_tile_mercator_coords"), d.tileMercatorCoords); gl.uniform4fv(at("u_projection_clipping_plane"), d.clippingPlane); gl.uniform4fv(at("u_projection_tile_origin"), d.tileOrigin); gl.uniform2fv(at("u_projection_tile_origin_position"), d.tileOriginPosition); U("u_projection_transition", d.projectionTransition);
      const cell = f.side / (GRID - 1), west = f.x - f.side / 2 - cell / 2, north = f.y - f.side / 2 - cell / 2, size = n * EXTENT * (f.side + cell); // the values sit in the middle of the texels
      gl.uniform4f(at("u_area"), X(west), Y(north), 1 / size, 1 / size); gl.uniform2f(at("u_center"), X(x), Y(y)); gl.uniform2f(at("u_screen"), w * dpr, h * dpr); U("u_time", now / 1000 % 3600);
      U("u_melt", s.exaggeration || 1); U("u_floor", s.exaggeration ? -1e5 : 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      const ground = (s.exaggeration && map.queryTerrainElevation(c)) || 0, zf = z - Math.floor(z), tilt = Math.min(1, (pitch - 18) / 20), many = Math.min(MAX, Math.round(20000 * (Math.max(w, h) / 900) ** 2));
      const paint = (kind: number, count: number, px: number, ink: number[], shade: number) => {
        gl.uniform1i(at("u_kind"), kind); gl.uniform3fv(at("u_ink"), ink); U("u_shade", shade); const m = moved[kind], k = kinds[kind];
        gl.uniform2f(at("u_drift"), m.x, m.y); U("u_fallen", m.fallen); gl.uniform2f(at("u_slant"), wx * k.speed * k.lean * .05 / span, wy * k.speed * k.lean * .05 / span);
        // two boxes, one twice as wide: while zooming the one hands over to the other, so no drop changes its place
        for (const [side, weight] of [[wide, 1 - zf], [wide / 2, zf]]) {
          if (weight < .02) continue; const tall = side * metres * TALL;
          U("u_box", side * n * EXTENT); gl.uniform2f(at("u_wrap"), x / side % 1, y / side % 1); U("u_weight", weight * tilt); U("u_tall", tall); U("u_base", ground - tall * .3); U("u_rise", k.speed * .05 / span * side * metres);
          U("u_size", px * dpr * (kind === 2 ? side * 512 * 2 ** z / span : 1)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        }
      };
      if (cloudy) paint(2, PUFFS, 300, s.night ? [.2, .25, .36] : [.6, .66, .78], s.night ? .3 : .5);
      if (wet) { paint(1, many, 2.4, s.night ? [.66, .76, .95] : [.2, .33, .6], s.night ? .65 : .62); paint(0, many, 5.6, s.night ? [.62, .72, .9] : [.42, .47, .68], s.night ? .4 : .6); }
      gl.depthMask(true); gl.bindVertexArray(null);
      // rain and snow need every frame; clouds alone creep, some twenty a second will do
      if (wet) map.triggerRepaint(); else if (!timer) timer = setTimeout(() => { timer = 0; map.triggerRepaint(); }, 40);
    },
  };
}
