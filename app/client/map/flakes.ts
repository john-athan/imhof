// Falling snow over the ground that is white, in the tilted view. Every flake has its place in the landscape and is
// moved by the graphics chip alone: a box of flakes repeats around the camera, the terrain MapLibre drew says how high
// the ground under each one is, and below the snow line none is drawn. The mountains hide what falls behind them.
import type { CustomLayerInterface, CustomRenderMethodInput, Map as M } from "maplibre-gl";

const MAX = 45000, MAP = 384, EXTENT = 8192, FRAME = 33;
const VERT = (prelude: string, define: string) => `#version 300 es
precision highp float;
${prelude}
${define}
in vec4 a_seed;
uniform sampler2D u_ground; uniform vec4 u_area; // height map: west, south, 1/width, 1/height in tile units
uniform vec2 u_center, u_wrap; uniform float u_box, u_time, u_fall, u_line, u_soft, u_weight, u_size;
out float v_alpha; out float v_depth;
void main() {
  vec2 q = fract(a_seed.xy - u_wrap) - .5;
  float phase = fract(a_seed.z + u_time * mix(.09, .16, a_seed.w));
  float sway = u_time * mix(.5, 1.1, a_seed.w) + a_seed.z * 40.;
  vec2 p = u_center + (q + vec2(sin(sway), cos(sway * .8)) * .0022) * u_box;
  vec4 ground = texture(u_ground, vec2((p.x - u_area.x) * u_area.z, (u_area.y - p.y) * u_area.w));
  float show = ground.a * smoothstep(u_line - u_soft, u_line + u_soft, ground.r);
  show *= smoothstep(0., .15, phase) * (1. - smoothstep(.94, 1., phase)) * (1. - smoothstep(.36, .5, length(q)));
  show *= clamp((u_weight - fract(a_seed.w * 7.31 + a_seed.x)) * 5. + u_weight, 0., 1.);
  if (show < .02) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; v_alpha = 0.; v_depth = 0.; return; }
  gl_Position = projectTileFor3D(p, ground.r + (1. - phase) * u_fall);
  float near = projectTileFor3D(u_center, ground.r).w / max(gl_Position.w, 1e-6);
  gl_PointSize = u_size * mix(.6, 1.35, a_seed.w) * clamp(near, .45, 2.6);
  v_alpha = show; v_depth = clamp(near, 0., 1.);
}`;
const FRAG = `#version 300 es
precision mediump float;
in float v_alpha; in float v_depth; uniform vec3 u_rim; uniform float u_shade; out vec4 color;
void main() {
  // a white grain, lit from the upper left like the relief, over its own cool shade: so it also shows on white ground
  float grain = 1. - smoothstep(.36, .62, length(gl_PointCoord - vec2(.46, .45)) * 2.), shade = (1. - smoothstep(.3, .9, length(gl_PointCoord - vec2(.53, .55)) * 2.)) * u_shade, fade = v_alpha * mix(.5, 1., v_depth);
  float a = grain + shade * (1. - grain);
  color = vec4(mix(u_rim, vec3(1.), grain / max(a, .001)) * a, a) * fade;
}`;

type State = { line: number; exaggeration: number; night: boolean };
export function flakes(state: () => State): CustomLayerInterface {
  let map: M, gl: WebGL2RenderingContext, seeds: WebGLBuffer, vao: WebGLVertexArrayObject, ground: WebGLTexture, timer: any = 0, drawn = "", drawnAt = 0, ready = false, area = [0, 0, 1, 1];
  const programs = new Map<string, { p: WebGLProgram; at: (n: string) => WebGLUniformLocation | null }>();
  const program = (s: CustomRenderMethodInput["shaderData"]) => {
    let r = programs.get(s.variantName); if (r) return r;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT(s.vertexShaderPrelude, s.define)], [gl.FRAGMENT_SHADER, FRAG]] as const) { const x = gl.createShader(type)!; gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn("snow:", gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.bindAttribLocation(p, 0, "a_seed"); gl.linkProgram(p);
    const known = new Map<string, WebGLUniformLocation | null>();
    r = { p, at: n => { if (!known.has(n)) known.set(n, gl.getUniformLocation(p, n)); return known.get(n)!; } }; programs.set(s.variantName, r); return r;
  };
  /** The box of flakes in mercator units: `side` for the wider of the two that blend while zooming. */
  const view = () => {
    const z = map.getZoom(), c = map.getCenter(), el = map.getContainer(), px = 1 / (512 * 2 ** Math.floor(z)), span = Math.max(el.clientWidth, el.clientHeight) * 3, side = span * px;
    const ahead = span * .1 * Math.sin(map.getPitch() * Math.PI / 180) / (512 * 2 ** z), b = map.getBearing() * Math.PI / 180;
    const x = (c.lng + 180) / 360 + Math.sin(b) * ahead, y = (1 - Math.asinh(Math.tan(c.lat * Math.PI / 180)) / Math.PI) / 2 - Math.cos(b) * ahead;
    return { z, x, y, side, metres: 40075016.7 * Math.cos(c.lat * Math.PI / 180), el };
  };
  const awake = () => ready && map.getPitch() > 18 && map.getZoom() > 8.5 && state().line < 9000;
  return {
    id: "x-flakes", type: "custom", renderingMode: "3d",
    onAdd(m, g) {
      map = m; gl = g as WebGL2RenderingContext; ready = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
      const d = new Float32Array(MAX * 4).map(() => Math.random());
      vao = gl.createVertexArray()!; seeds = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, seeds); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
      ground = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, ground); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, MAP, MAP, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    },
    onRemove() { clearTimeout(timer); timer = 0; gl.deleteBuffer(seeds); gl.deleteVertexArray(vao); gl.deleteTexture(ground); for (const { p } of programs.values()) gl.deleteProgram(p); programs.clear(); drawn = ""; },
    prerender(_, o) {
      if (!awake() || !o.renderTerrainHeightMap) { drawn = ""; return; }
      // the height map is drawn again after a sixteenth of the box, and now and then for terrain that has arrived
      const v = view(), step = v.side / 16, x = Math.round(v.x / step) * step, y = Math.round(v.y / step) * step, key = `${x},${y},${step}`, now = performance.now();
      if (key === drawn && now - drawnAt < 700) return;
      const h = v.side * .57; area = [x - h, y - h, x + h, y + h]; drawn = key; drawnAt = now;
      o.renderTerrainHeightMap({ texture: ground, width: MAP, height: MAP, bounds: area as [number, number, number, number] });
    },
    render(_, o) {
      if (!awake() || !drawn) return;
      const v = view(), s = state(), { p, at } = program(o.shaderData), tz = Math.min(16, Math.floor(v.z)), n = 2 ** tz, wrap = Math.floor(v.x), tx = Math.floor((v.x - wrap) * n), ty = Math.max(0, Math.min(n - 1, Math.floor(v.y * n)));
      const d = o.getProjectionData({ tileID: { wrap, canonical: { x: tx, y: ty, z: tz } }, applyGlobeMatrix: true }), X = (x: number) => ((x - wrap) * n - tx) * EXTENT, Y = (y: number) => (y * n - ty) * EXTENT;
      gl.useProgram(p); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ground); gl.uniform1i(at("u_ground"), 0);
      gl.uniformMatrix4fv(at("u_projection_matrix"), false, d.mainMatrix as Float32Array); gl.uniformMatrix4fv(at("u_projection_fallback_matrix"), false, d.fallbackMatrix as Float32Array);
      gl.uniform4fv(at("u_projection_tile_mercator_coords"), d.tileMercatorCoords); gl.uniform4fv(at("u_projection_clipping_plane"), d.clippingPlane); gl.uniform4fv(at("u_projection_tile_origin"), d.tileOrigin); gl.uniform2fv(at("u_projection_tile_origin_position"), d.tileOriginPosition); gl.uniform1f(at("u_projection_transition"), d.projectionTransition);
      gl.uniform4f(at("u_area"), X(area[0]), Y(area[3]), 1 / (X(area[2]) - X(area[0])), 1 / (Y(area[3]) - Y(area[1])));
      gl.uniform2f(at("u_center"), X(v.x), Y(v.y)); gl.uniform1f(at("u_time"), performance.now() / 1000 % 3600);
      gl.uniform1f(at("u_line"), Math.max(-1e4, s.line) * s.exaggeration); gl.uniform1f(at("u_soft"), 60 * s.exaggeration);
      gl.uniform1f(at("u_size"), 6.2 * map.getPixelRatio()); gl.uniform1f(at("u_shade"), s.night ? .4 : .6); gl.uniform3fv(at("u_rim"), s.night ? [.62, .72, .9] : [.42, .47, .68]);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
      // two boxes, one twice as wide: while zooming the one hands over to the other, so no flake changes its place
      // as dense on a wide screen as on a phone
      const count = Math.min(MAX, Math.round(17000 * (Math.max(v.el.clientWidth, v.el.clientHeight) / 900) ** 2)), f = v.z - Math.floor(v.z), tilt = Math.min(1, (map.getPitch() - 18) / 20);
      for (const [side, weight] of [[v.side, 1 - f], [v.side / 2, f]]) {
        if (weight < .02) continue;
        gl.uniform1f(at("u_box"), side * n * EXTENT); gl.uniform2f(at("u_wrap"), v.x / side % 1, v.y / side % 1); gl.uniform1f(at("u_weight"), weight * tilt);
        gl.uniform1f(at("u_fall"), side * v.metres * .05); gl.drawArrays(gl.POINTS, 0, count);
      }
      gl.depthMask(true); gl.bindVertexArray(null);
      if (!timer) timer = setTimeout(() => { timer = 0; map.triggerRepaint(); }, FRAME);
    },
  };
}
