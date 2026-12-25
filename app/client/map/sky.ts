// What falls out of the sky, in the tilted view: snow above the height where it melts, rain below, slanted by the wind,
// thick where much falls. Everything moves on the graphics chip. A box of drops repeats around the camera; each has its
// place in the landscape and its own height above the sea, so neither the camera nor terrain that is still loading can
// push it. The mountains hide what is behind them, and the ground ends the fall, both by depth.
// Clouds are flat discs at the heights of the forecast, so a mountain rises through them where it does outside. The same
// discs are drawn once more as the sun sees them, and the ground takes its shade from that picture.
import type { CustomLayerInterface, CustomRenderMethodInput, Map as M } from "maplibre-gl";
import type { Sun } from "../../shared/sun";
import { DECKS, GRID, type Field } from "./weather";

const MAX = 48000, PUFFS = 960, EXTENT = 8192, TALL = .16, DEEP = 1800, CAST = 512, LAND = 768; // the box is 0.16 times as high as wide; of a deck the lowest 1800 m are drawn
const VERT = (prelude: string, define: string) => `#version 300 es
precision highp float;
${prelude}
${define}
in vec4 a_seed;
uniform sampler2D u_field; uniform vec4 u_area; // the weather grid: west, north, 1/width, 1/height in tile units
uniform vec2 u_center, u_wrap, u_drift, u_slant, u_screen; uniform float u_box, u_tall, u_base, u_floor, u_fallen, u_rise, u_weight, u_size, u_time, u_melt; uniform highp int u_kind; // 0 snow, 1 rain, 2 cloud, 3 cloud as the sun sees it
uniform sampler2D u_low, u_high; uniform vec4 u_deck; uniform vec2 u_ahead, u_sun; uniform vec3 u_cast; uniform float u_metre, u_ground; // u_sun: how far a shadow moves for each metre of height
out vec2 v_uv; out float v_alpha; out float v_seed; flat out float v_high; out vec4 v_land; uniform vec3 u_box_at; // v_land: place in the picture of the ground, height, and how gently the cloud ends there
const vec2 C[4] = vec2[4](vec2(0., 0.), vec2(1., 0.), vec2(0., 1.), vec2(1., 1.));
void main() {
  vec2 corner = C[gl_VertexID]; v_uv = corner; v_seed = a_seed.w * 57. + a_seed.x * 13.; v_high = 0.; v_land = vec4(0.);
  if (u_kind >= 2) { // a third of the discs belongs to the upper deck
    bool high = gl_InstanceID % 3 == 2; v_high = high ? 1. : 0.; vec2 mid = (u_center - u_deck.xy) * u_deck.zw, away = vec2(0.);
    if (u_kind == 3) away = u_sun * ((high ? texture(u_high, mid) : texture(u_low, mid)).r - u_ground); // the clouds that shade this place stand towards the sun
    vec2 q = fract(a_seed.xy - u_wrap - away / u_box + u_drift) - .5, p = u_center + away + q * u_box, at = (p - u_deck.xy) * u_deck.zw;
    vec4 d = high ? texture(u_high, at) : texture(u_low, at); float dice = fract(a_seed.w * 7.31 + a_seed.x * 3.7), deep = min(d.g - d.r, ${DEEP}.);
    // discs strewn at random overlap: to cover the share d.b of the sky it takes -log(1 - d.b) layers of them
    float show = (1. - smoothstep(.36, .5, length(q))) * clamp((-log(1. - .97 * d.b) / 3.2 * 1.1 - dice) * 10., 0., 1.) * clamp((u_weight - fract(dice * 13.7)) * 5. + u_weight, 0., 1.);
    if (show < .02) { gl_Position = vec4(2., 2., 2., 1.); v_alpha = 0.; return; }
    float R = u_box * .055 * mix(.6, 1.35, a_seed.w), body = min(R / u_metre * .3, deep * .3), alt = d.r + body + (deep - 2. * body) * pow(a_seed.z, 1.4);
    vec2 c = vec2(corner.x - .5, .5 - corner.y) * 2.; p += (vec2(-u_ahead.y, u_ahead.x) * c.x + u_ahead * c.y) * R; alt += c.y * body;
    v_alpha = show;
    if (u_kind == 3) { gl_Position = vec4((p - u_sun * alt - u_cast.xy) / u_cast.z * 2., 0., 1.); return; }
    gl_Position = projectTileFor3D(p, alt * u_melt); v_land = vec4((p - u_box_at.xy) / u_box_at.z + .5, alt * u_melt, max(25., body) * u_melt); v_land.y = 1. - v_land.y;
    v_alpha *= 1. - smoothstep(1.15, 1.9, projectTileFor3D(u_center, u_ground * u_melt).w / max(gl_Position.w, 1e-6)); // a cloud thins out in front of the camera, it must not wall it in
    return;
  }
  float pace = mix(.8, 1.2, a_seed.w);
  vec2 q = fract(a_seed.xy - u_wrap + u_drift * pace) - .5, p = u_center + q * u_box;
  float h = fract(a_seed.z - u_fallen * pace - u_base / u_tall), alt = u_base + h * u_tall;
  vec4 f = texture(u_field, (p - u_area.xy) * u_area.zw);
  float melt = f.b * 6000. * u_melt, soft = 60. * u_melt, dice = fract(a_seed.w * 7.31 + a_seed.x * 3.7);
  float show = 1. - smoothstep(.36, .5, length(q));
  show *= smoothstep(dice - .04, dice + .04, f.r) * step(.02, f.r) * smoothstep(0., .1, h) * (1. - smoothstep(.85, 1., h)) * (u_kind == 0 ? smoothstep(melt - soft, melt + soft, alt) : 1. - smoothstep(melt - soft, melt + soft, alt));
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
    float size = u_size * mix(.6, 1.35, a_seed.w) * clamp(near, .45, 2.6);
    vec2 off = (corner - .5) * vec2(size, -size);
    if (u_kind == 0) off.x += sin(u_time * mix(.7, 1.5, a_seed.z) + a_seed.x * 40.) * u_size * .5; // sways sideways on the screen, never up
    gl_Position = at + vec4(off / px * at.w, 0., 0.);
  }
  v_alpha = show * mix(.5, 1., clamp(near, 0., 1.));
}`;
const FRAG = `#version 300 es
precision highp float;
in vec2 v_uv; in float v_alpha; in float v_seed; flat in float v_high; in vec4 v_land; uniform sampler2D u_land; uniform vec3 u_ink; uniform float u_shade; uniform highp int u_kind; out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  if (u_kind == 1) { float a = v_alpha * u_shade * (1. - v_uv.y) * smoothstep(0., .35, v_uv.x) * smoothstep(1., .65, v_uv.x); color = vec4(u_ink * a, a); return; }
  if (u_kind >= 2) {
    vec2 c = (v_uv - .5) * 2., n = v_uv * vec2(3.2, 2.) + v_seed; float f = noise(n) * .55 + noise(n * 2.3) * .3 + noise(n * 5.1) * .15;
    float a = smoothstep(.12, .75, (1. - dot(c, c)) * (.35 + f)) * v_alpha * u_shade; if (u_kind == 3) { color = vec4(a * (1. - v_high), a * v_high, 0., 1.); return; }
    vec4 g = texture(u_land, v_land.xy); if (g.a > .5) a *= smoothstep(0., v_land.w, v_land.z - g.r); // thins out where it meets a slope, instead of being cut
    color = vec4(mix(u_ink, vec3(1.), clamp(.9 - v_uv.y * .75 + f * .35, 0., 1.)) * a, a); return;
  }
  // a white grain, lit from the upper left like the relief, over its own cool shade: so it also shows on white ground
  float grain = 1. - smoothstep(.36, .62, length(v_uv - vec2(.46, .45)) * 2.), shade = (1. - smoothstep(.3, .9, length(v_uv - vec2(.53, .55)) * 2.)) * u_shade;
  float a = grain + shade * (1. - grain); color = vec4(mix(u_ink, vec3(1.), grain / max(a, .001)) * a, a) * v_alpha;
}`;

// The shade of the clouds on the ground, laid over the very triangles MapLibre draws the terrain with.
const GROUND = (prelude: string, define: string) => `#version 300 es
precision highp float; precision highp int;
${prelude}
${define}
in vec3 a_seed;
uniform sampler2D u_dem; uniform mat4 u_dem_matrix; uniform vec4 u_dem_unpack; uniform float u_dem_dim, u_rise, u_skirt; uniform vec3 u_tile;
out vec2 v_at; out float v_high, v_skirt;
float one(ivec2 p) { vec4 c = texelFetch(u_dem, clamp(p, ivec2(0), textureSize(u_dem, 0) - 1), 0) * 255. * u_dem_unpack; return c.r + c.g + c.b - u_dem_unpack.a; }
void main() {
  vec2 c = (u_dem_matrix * vec4(a_seed.xy, 0., 1.)).xy * u_dem_dim + 1.5, f = fract(c); ivec2 i = ivec2(floor(c));
  float e = mix(mix(one(i), one(i + ivec2(1, 0)), f.x), mix(one(i + ivec2(0, 1)), one(i + ivec2(1, 1)), f.x), f.y);
  v_at = a_seed.xy * u_tile.z + u_tile.xy; v_high = u_rise > 0. ? e : 0.; v_skirt = a_seed.z;
  gl_Position = projectTileFor3D(a_seed.xy, e * u_rise - (a_seed.z == 1. ? u_skirt : 0.));
}`;
const SHADE = `#version 300 es
precision highp float;
in vec2 v_at; in float v_high, v_skirt; uniform sampler2D u_shadow, u_low, u_high; uniform vec4 u_deck; uniform vec2 u_sun; uniform vec3 u_cast, u_ink; uniform float u_shade; out vec4 color;
// above a deck the sun shines, inside it the shade fades upwards
float under(vec4 d) { return clamp((d.g - v_high) / max(d.g - d.r, 60.), 0., 1.); }
void main() {
  if (v_skirt > 0.) discard; // the aprons between the tiles would be shaded twice
  vec2 s = (v_at - u_sun * v_high - u_cast.xy) / u_cast.z + .5; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1.) discard;
  vec2 k = texture(u_shadow, s).rg, at = (v_at - u_deck.xy) * u_deck.zw;
  float a = (1. - (1. - k.r * under(texture(u_low, at))) * (1. - k.g * under(texture(u_high, at)))) * u_shade; color = vec4(u_ink * a, a);
}`;
const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);

type State = { field: Field | null; exaggeration: number; night: boolean; sun: Sun; shade: string; dark: number };
export function skyLayer(state: () => State): CustomLayerInterface {
  let map: M, gl: WebGL2RenderingContext, seeds: WebGLBuffer, vao: WebGLVertexArrayObject, tex: WebGLTexture, low: WebGLTexture, high: WebGLTexture, cast: WebGLTexture, land: WebGLTexture, float = false, landKey = "", landAt = 0, fbo: WebGLFramebuffer, meshes = new Map<WebGLBuffer, WebGLVertexArrayObject>(), timer: any = 0, loaded: Field | null = null, last = 0, wet = false, cloudy = false;
  const moved = [{ fallen: 0, x: 0, y: 0 }, { fallen: 0, x: 0, y: 0 }, { fallen: 0, x: 0, y: 0 }], programs = new Map<string, { p: WebGLProgram; at: (n: string) => WebGLUniformLocation | null }>();
  const program = (s: CustomRenderMethodInput["shaderData"], vert = VERT, frag = FRAG) => {
    const name = s.variantName + (vert === VERT ? "" : "-ground"); let r = programs.get(name); if (r) return r;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vert(s.vertexShaderPrelude, s.define)], [gl.FRAGMENT_SHADER, frag]] as const) { const x = gl.createShader(type)!; gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn("sky:", gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.bindAttribLocation(p, 0, "a_seed"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.warn("sky:", gl.getProgramInfoLog(p));
    const known = new Map<string, WebGLUniformLocation | null>();
    r = { p, at: n => { if (!known.has(n)) known.set(n, gl.getUniformLocation(p, n)); return known.get(n)!; } }; programs.set(name, r); return r;
  };
  const upload = (f: Field) => {
    const d = new Uint8Array(GRID * GRID * 4), b = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
    f.cells.forEach((c, i) => d.set([b(c.wet), 0, b(c.melt / 6000), 255], i * 4));
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GRID, GRID, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    // two decks at most: the lowest that starts under 2600 m, and the lowest above. Where there is none its height is that of the neighbours, so nothing slants to the ground
    for (const [t, own] of [[low, (b: number) => b < 2600], [high, (b: number) => b >= 2600]] as const) {
      const all = f.decks.map(l => l.find(x => own(x.base))), have = all.filter(x => !!x), mean = (k: "base" | "top") => have.reduce((a, x) => a + x[k], 0) / (have.length || 1), v = new Float32Array(DECKS * DECKS * 4);
      all.forEach((x, i) => v.set(x ? [x.base, x.top, x.cover, 1] : [mean("base"), mean("top"), 0, 1], i * 4));
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, DECKS, DECKS, 0, gl.RGBA, gl.FLOAT, v);
    }
    loaded = f; wet = f.cells.some(c => c.wet > 0); cloudy = f.decks.some(l => l.length > 0);
  };
  /** Where the camera looks, how the wind blows and where the sun stands, for both passes of a frame; null when there is nothing to draw. */
  const view = () => {
    const s = state(), z = map.getZoom(), pitch = map.getPitch(), f = s.field; if (!f || pitch < 18 || z < 8.5) return null;
    if (f !== loaded) upload(f); if (!wet && !cloudy) return null;
    const el = map.getContainer(), w = el.clientWidth, h = el.clientHeight, c = map.getCenter(), span = Math.max(w, h) * 3, wide = span / (512 * 2 ** Math.floor(z)), b = map.getBearing() * Math.PI / 180, ahead = span * .1 * Math.sin(pitch * Math.PI / 180) / (512 * 2 ** z);
    const x = (c.lng + 180) / 360 + Math.sin(b) * ahead, y = (1 - Math.asinh(Math.tan(c.lat * Math.PI / 180)) / Math.PI) / 2 - Math.cos(b) * ahead, metres = 40075016.7 * Math.cos(c.lat * Math.PI / 180);
    // the wind blows from `from`; on the map y grows southwards. A flake drifts further than a drop
    const to = (f.from + 180) * Math.PI / 180, wx = Math.sin(to), wy = -Math.cos(to), ms = f.wind / 3.6, most = .6 * Math.max(0, Math.tan((pitch - map.getVerticalFieldOfView() / 2) * Math.PI / 180)); // more slant, and wind from behind would carry it up the screen, at the lower edge first
    const kinds = [{ speed: 46, lean: Math.min(1.1, most, ms / 6) }, { speed: 520, lean: Math.min(.8, most, ms / 16) }, { speed: 0, lean: 0 }]; // pixels a second at the middle of the map
    const tz = Math.min(16, Math.floor(z)), n = 2 ** tz, wrap = Math.floor(x), tx = Math.floor((x - wrap) * n), ty = Math.max(0, Math.min(n - 1, Math.floor(y * n))), unit = n * EXTENT / metres; // tile units in a metre
    const ground = (s.exaggeration && map.queryTerrainElevation(c)) || 0, tilt = Math.min(1, (pitch - 18) / 20), az = s.sun.azimuth * Math.PI / 180, flat = unit / Math.tan(Math.max(3, s.sun.altitude) * Math.PI / 180), sun = [Math.sin(az) * flat, -Math.cos(az) * flat];
    return { z, w, h, span, wide, b, x, y, metres, wx, wy, ms, kinds, tz, n, wrap, tx, ty, unit, ground, tilt, sun, zf: z - Math.floor(z), many: Math.min(MAX, Math.round(20000 * (Math.max(w, h) / 900) ** 2)), dark: cloudy ? s.dark * tilt * Math.min(1, Math.max(0, (s.sun.altitude - 1.5) / 5)) : 0,
      X: (v: number) => ((v - wrap) * n - tx) * EXTENT, Y: (v: number) => (v * n - ty) * EXTENT };
  };
  type View = NonNullable<ReturnType<typeof view>>;
  const project = (at: (n: string) => WebGLUniformLocation | null, d: any) => {
    gl.uniformMatrix4fv(at("u_projection_matrix"), false, d.mainMatrix as Float32Array); gl.uniformMatrix4fv(at("u_projection_fallback_matrix"), false, d.fallbackMatrix as Float32Array);
    gl.uniform4fv(at("u_projection_tile_mercator_coords"), d.tileMercatorCoords); gl.uniform4fv(at("u_projection_clipping_plane"), d.clippingPlane); gl.uniform4fv(at("u_projection_tile_origin"), d.tileOrigin); gl.uniform2fv(at("u_projection_tile_origin_position"), d.tileOriginPosition); gl.uniform1f(at("u_projection_transition"), d.projectionTransition);
  };
  const bind = (at: (n: string) => WebGLUniformLocation | null, all: [string, WebGLTexture][]) => { all.forEach(([k, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at(k), i); }); gl.activeTexture(gl.TEXTURE0); };
  /** The square a grid of `n` by `n` values covers, for looking them up; the values sit in the middle of the texels. */
  const area = (at: (n: string) => WebGLUniformLocation | null, name: string, v: View, f: Field, n: number) => { const cell = f.side / (n - 1), size = v.n * EXTENT * (f.side + cell); gl.uniform4f(at(name), v.X(f.x - f.side / 2 - cell / 2), v.Y(f.y - f.side / 2 - cell / 2), 1 / size, 1 / size); };
  const sunlight = (at: (n: string) => WebGLUniformLocation | null, v: View, s: State) => { const g = v.ground / (s.exaggeration || 1); gl.uniform2f(at("u_sun"), v.sun[0], v.sun[1]); gl.uniform3f(at("u_cast"), v.X(v.x) - v.sun[0] * g, v.Y(v.y) - v.sun[1] * g, v.wide * v.n * EXTENT); };
  const ready = (v: View, s: State, o: CustomRenderMethodInput) => {
    const { p, at } = program(o.shaderData), U = (k: string, x: number) => gl.uniform1f(at(k), x), dpr = map.getPixelRatio(), f = s.field!;
    gl.useProgram(p); gl.bindVertexArray(vao); bind(at, [["u_field", tex], ["u_low", low], ["u_high", high], ["u_land", land]]); gl.uniform3f(at("u_box_at"), v.X(v.x), v.Y(v.y), v.wide * v.n * EXTENT);
    project(at, o.getProjectionData({ tileID: { wrap: v.wrap, canonical: { x: v.tx, y: v.ty, z: v.tz } }, applyGlobeMatrix: true })); area(at, "u_area", v, f, GRID); area(at, "u_deck", v, f, DECKS); sunlight(at, v, s);
    gl.uniform2f(at("u_center"), v.X(v.x), v.Y(v.y)); gl.uniform2f(at("u_screen"), v.w * dpr, v.h * dpr); gl.uniform2f(at("u_ahead"), Math.sin(v.b), -Math.cos(v.b)); U("u_time", last / 1000 % 3600);
    U("u_melt", s.exaggeration || 1); U("u_floor", s.exaggeration ? -1e5 : 0); U("u_metre", v.unit); U("u_ground", v.ground / (s.exaggeration || 1));
  };
  const paint = (v: View, o: CustomRenderMethodInput, kind: number, count: number, px: number, ink: number[], shade: number) => {
    const { at } = program(o.shaderData), U = (k: string, x: number) => gl.uniform1f(at(k), x), m = moved[Math.min(2, kind)], k = v.kinds[Math.min(2, kind)];
    gl.uniform1i(at("u_kind"), kind); gl.uniform3fv(at("u_ink"), ink); U("u_shade", shade);
    gl.uniform2f(at("u_drift"), m.x, m.y); U("u_fallen", m.fallen); gl.uniform2f(at("u_slant"), v.wx * k.speed * k.lean * .05 / v.span, v.wy * k.speed * k.lean * .05 / v.span);
    // two boxes, one twice as wide: while zooming the one hands over to the other, so no drop changes its place
    for (const [side, weight] of [[v.wide, 1 - v.zf], [v.wide / 2, v.zf]]) {
      if (weight < .02) continue; const tall = side * v.metres * TALL;
      U("u_box", side * v.n * EXTENT); gl.uniform2f(at("u_wrap"), v.x / side % 1, v.y / side % 1); U("u_weight", weight * v.tilt); U("u_tall", tall); U("u_base", v.ground - tall * .3); U("u_rise", k.speed * .05 / v.span * side * v.metres);
      U("u_size", px * map.getPixelRatio()); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }
  };
  /** MapLibre keeps the terrain's tiles and triangles to itself, so this reaches inside; should they ever be elsewhere, the ground simply stays unshaded. */
  const shade = (v: View, s: State, o: CustomRenderMethodInput) => {
    const hills = (map as any).terrain, tiles: any[] = hills?.tileManager?.getRenderableTiles?.() ?? []; if (!tiles.length || !hills.getTerrainMesh || !hills.getTerrainData) return;
    const { p, at } = program(o.shaderData, GROUND, SHADE); gl.useProgram(p); area(at, "u_deck", v, s.field!, DECKS); sunlight(at, v, s); gl.uniform3fv(at("u_ink"), rgb(s.shade)); gl.uniform1f(at("u_shade"), v.dark);
    gl.uniform1f(at("u_rise"), s.exaggeration); gl.uniform1f(at("u_skirt"), hills.getSkirtLength?.(v.z) ?? 0); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    for (const { tileID } of tiles) {
      const { x, y, z } = tileID.canonical, scale = v.n / 2 ** z, mesh = hills.getTerrainMesh(tileID, false), dem = hills.getTerrainData(tileID); let a = meshes.get(mesh.vertexBuffer.buffer);
      if (!a) { a = gl.createVertexArray()!; meshes.set(mesh.vertexBuffer.buffer, a); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertexBuffer.buffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, mesh.vertexBuffer.itemSize, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer.buffer); }
      gl.bindVertexArray(a); bind(at, [["u_dem", dem.texture], ["u_shadow", cast], ["u_low", low], ["u_high", high]]); project(at, o.getProjectionData({ tileID, applyGlobeMatrix: true }));
      gl.uniformMatrix4fv(at("u_dem_matrix"), false, new Float32Array(dem.u_terrain_matrix)); gl.uniform4fv(at("u_dem_unpack"), dem.u_terrain_unpack); gl.uniform1f(at("u_dem_dim"), dem.u_terrain_dim);
      gl.uniform3f(at("u_tile"), ((x + tileID.wrap * 2 ** z) * scale - v.wrap * v.n - v.tx) * EXTENT, (y * scale - v.ty) * EXTENT, scale);
      for (const g of mesh.segments.get()) gl.drawElements(gl.TRIANGLES, g.primitiveLength * 3, gl.UNSIGNED_SHORT, g.primitiveOffset * 6);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindVertexArray(null);
  };
  return {
    id: "x-sky", type: "custom", renderingMode: "3d",
    onAdd(m, g) {
      map = m; gl = g as WebGL2RenderingContext; vao = gl.createVertexArray()!; seeds = gl.createBuffer()!;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, seeds); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(MAX * 4).map(() => Math.random()), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
      [tex, low, high, cast, land] = [0, 1, 2, 3, 4].map(() => gl.createTexture()!); float = !!gl.getExtension("EXT_color_buffer_float"); for (const t of [tex, low, high, cast, land]) { gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, float ? LAND : 1, float ? LAND : 1, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindTexture(gl.TEXTURE_2D, cast);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, CAST, CAST, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); fbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cast, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    onRemove() { clearTimeout(timer); timer = 0; gl.deleteBuffer(seeds); gl.deleteVertexArray(vao); for (const t of [tex, low, high, cast, land]) gl.deleteTexture(t); landKey = ""; gl.deleteFramebuffer(fbo); for (const v of meshes.values()) gl.deleteVertexArray(v); meshes.clear(); for (const { p } of programs.values()) gl.deleteProgram(p); programs.clear(); loaded = null; },
    // the clouds as the sun sees them, from above and slanted down to the height of the sea: red the lower deck, green the upper
    prerender(_, o) {
      const v = view(), s = state(), now = performance.now(); if (!v) { last = 0; return; }
      const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
      v.kinds.forEach((k, i) => { const side = i === 2 ? Math.min(14, 2 + v.ms) : k.speed * k.lean, m = moved[i]; m.fallen += k.speed * dt / (v.span * TALL); m.x += v.wx * side * dt / v.span; m.y += v.wy * side * dt / v.span; });
      // the ground from above, for the clouds to meet; again when the camera moved, and now and then for tiles that came in late
      const key = [v.x, v.y, v.wide, s.exaggeration].join(); if (cloudy && float && o.renderTerrainHeightMap && (key !== landKey || now - landAt > 700)) { landKey = key; landAt = now; o.renderTerrainHeightMap({ texture: land, width: LAND, height: LAND, bounds: [v.x - v.wide / 2, v.y - v.wide / 2, v.x + v.wide / 2, v.y + v.wide / 2] }); }
      if (!v.dark) return;
      ready(v, s, o); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, CAST, CAST); gl.clearColor(0, 0, 0, 0); gl.colorMask(true, true, true, true); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); paint(v, o, 3, PUFFS, 0, [0, 0, 0], 1);
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    render(_, o) {
      const v = view(), s = state(); if (!v) return;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      if (v.dark) shade(v, s, o);
      ready(v, s, o);
      if (cloudy) paint(v, o, 2, PUFFS, 0, s.night ? [.2, .25, .36] : [.6, .66, .78], s.night ? .3 : .5);
      if (wet) { paint(v, o, 1, v.many, 2.4, s.night ? [.66, .76, .95] : [.2, .33, .6], s.night ? .65 : .62); paint(v, o, 0, v.many, 5.6, s.night ? [.62, .72, .9] : [.42, .47, .68], s.night ? .4 : .6); }
      gl.depthMask(true); gl.bindVertexArray(null);
      // rain and snow need every frame; clouds alone creep, some twenty a second will do
      if (wet) map.triggerRepaint(); else if (!timer) timer = setTimeout(() => { timer = 0; map.triggerRepaint(); }, 40);
    },
  };
}
