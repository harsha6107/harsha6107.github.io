import type { Bearing, PartName, SealKind } from '../utils/bearing-number';

/**
 * A deep groove ball bearing drawn in WebGL2 with no dependencies. Every surface
 * is generated from the bore, outside diameter and width, so changing the part
 * number changes the geometry.
 */

const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aShade;
uniform mat4 uModel, uView, uProj;
out vec3 vPos, vNormal, vObj, vObjNormal;
out float vShade;
void main() {
  vec4 p = uView * uModel * vec4(aPos, 1.0);
  vPos = p.xyz;
  vNormal = mat3(uView) * mat3(uModel) * aNormal;
  vObj = aPos;
  vObjNormal = aNormal;
  vShade = aShade;
  gl_Position = uProj * p;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos, vNormal, vObj, vObjNormal;
in float vShade;
uniform mat4 uModel, uView;
uniform vec3 uTint;
uniform float uMetal, uTurned, uLit, uLabel;
uniform vec2 uBand;
uniform sampler2D uText;
out vec4 color;

float panel(vec3 d, vec3 at, vec2 size, float soft) {
  vec3 l = normalize(at);
  float facing = dot(d, l);
  if (facing <= 0.02) return 0.0;
  vec3 u = normalize(cross(vec3(0.0, 1.0, 0.01), l));
  vec3 v = cross(l, u);
  vec2 q = abs(vec2(dot(d, u), dot(d, v)) / facing) - size;
  vec2 m = 1.0 - smoothstep(vec2(-soft), vec2(soft), q);
  return m.x * m.y;
}

vec3 studio(vec3 d, float soft) {
  vec3 c = mix(vec3(0.07, 0.10, 0.09), vec3(0.78, 0.84, 0.82), smoothstep(-0.35, 0.85, d.y));
  c *= 1.0 - 0.72 * exp(-pow((d.y - 0.06) * 4.2, 2.0));
  c += vec3(3.4, 3.4, 3.3) * panel(d, vec3(-0.35, 1.0, 0.45), vec2(0.70, 0.30), soft);
  c += vec3(2.5, 2.6, 2.6) * panel(d, vec3(-1.0, 0.18, 0.75), vec2(0.20, 0.85), soft);
  c += vec3(1.9, 1.85, 1.7) * panel(d, vec3(1.0, 0.22, 0.30), vec2(0.14, 0.90), soft);
  c += vec3(0.75, 0.86, 0.80) * panel(d, vec3(0.2, -1.0, 0.5), vec2(0.90, 0.22), soft * 1.4);
  return c;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 objN = vObjNormal;
  if (!gl_FrontFacing) { n = -n; objN = -objN; }
  vec3 v = normalize(-vPos);
  float nv = max(dot(n, v), 0.0);

  // Lathe marks run around the axis, so reflections smear across them.
  vec3 axis = normalize(mat3(uView) * mat3(uModel) * vec3(0.0, 0.0, 1.0));
  vec3 radial = normalize(mat3(uView) * mat3(uModel) * vec3(vObj.xy + 1e-5, 0.0));
  vec3 around = cross(axis, radial);
  vec3 across = normalize(cross(n, around) + 1e-5);

  float turned = uTurned * mix(1.0, 2.4, smoothstep(0.8, 1.0, abs(objN.z)));
  vec3 refl = vec3(0.0);
  float soft = mix(0.30, 0.07, uMetal);
  for (int i = 0; i < 9; i++) {
    float t = (float(i) - 4.0) / 4.0;
    vec3 bent = normalize(n + across * t * turned);
    refl += studio(reflect(-v, bent), soft + turned * 0.35) * (1.0 - 0.55 * abs(t));
  }
  refl /= 6.53;

  float fresnel = pow(1.0 - nv, 5.0);
  vec3 diffuse = uTint * (0.35 + 0.65 * studio(n, 0.9));
  vec3 steel = uTint * refl;
  vec3 c = mix(diffuse + refl * (0.035 + 0.30 * fresnel), mix(steel, refl, fresnel * 0.6), uMetal);
  c *= vShade;

  if (uLabel > 0.0 && objN.z > 0.7) {
    float r = length(vObj.xy);
    vec2 uv = vec2(0.25 - atan(vObj.y, vObj.x) / 6.2831853, (r - uBand.x) / (uBand.y - uBand.x));
    float inside = step(0.0, uv.y) * step(uv.y, 1.0);
    // textureGrad avoids a seam where the angle wraps.
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= round(dx.x); dy.x -= round(dy.x);
    float ink = textureGrad(uText, uv, dx, dy).r * inside;
    vec3 inkColor = uMetal > 0.5 ? c * 0.22 : vec3(0.60, 0.66, 0.62);
    c = mix(c, inkColor, ink * uLabel);
  }

  c = c * (1.0 + c * 0.16) / (1.0 + c * 0.78);
  c = pow(c, vec3(1.0 / 2.2));
  float light = dot(c, vec3(0.3, 0.6, 0.1));
  c = mix(c, vec3(1.0, 0.80, 0.06) * (0.55 + 0.72 * light), uLit);
  color = vec4(c, 1.0);
}`;

type Mat = Float32Array;

const identity = (): Mat => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

function place(x: number, y: number, z: number, spin = 0): Mat {
  const m = identity();
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

function viewMatrix(yaw: number, pitch: number, distance: number): Mat {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  return new Float32Array([
    cy,
    sp * sy,
    -cp * sy,
    0,
    0,
    cp,
    sp,
    0,
    sy,
    -sp * cy,
    cp * cy,
    0,
    0,
    0,
    -distance,
    1,
  ]);
}

function projection(tan: number, aspect: number, near: number, far: number): Mat {
  const m = new Float32Array(16);
  m[0] = 1 / (tan * aspect);
  m[5] = 1 / tan;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

interface ProfilePoint {
  r: number;
  z: number;
  nr: number;
  nz: number;
  shade: number;
}

/** A cross-section that is swept around the axis. */
class Profile {
  readonly strips: ProfilePoint[][] = [];

  line(r0: number, z0: number, r1: number, z1: number, shade0 = 1, shade1 = shade0): this {
    const length = Math.hypot(r1 - r0, z1 - z0) || 1;
    const nr = (z1 - z0) / length;
    const nz = -(r1 - r0) / length;
    this.strips.push([
      { r: r0, z: z0, nr, nz, shade: shade0 },
      { r: r1, z: z1, nr, nz, shade: shade1 },
    ]);
    return this;
  }

  groove(centre: number, radius: number, from: number, to: number, deep: number): this {
    const strip: ProfilePoint[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const a = from + (to - from) * t;
      strip.push({
        r: centre + Math.cos(a) * radius,
        z: Math.sin(a) * radius,
        nr: -Math.cos(a),
        nz: -Math.sin(a),
        shade: 1 - deep * Math.sin(Math.PI * t),
      });
    }
    this.strips.push(strip);
    return this;
  }

  sweep(steps: number): Float32Array {
    const out: number[] = [];
    const push = (p: ProfilePoint, a: number) => {
      const c = Math.cos(a);
      const s = Math.sin(a);
      out.push(p.r * c, p.r * s, p.z, p.nr * c, p.nr * s, p.nz, p.shade);
    };
    for (const strip of this.strips) {
      for (let j = 0; j < strip.length - 1; j++) {
        const p = strip[j]!;
        const q = strip[j + 1]!;
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const b = ((i + 1) / steps) * Math.PI * 2;
          push(p, a);
          push(p, b);
          push(q, b);
          push(p, a);
          push(q, b);
          push(q, a);
        }
      }
    }
    return new Float32Array(out);
  }
}

interface Shape {
  bore: number;
  outer: number;
  width: number;
}

function layout({ bore, outer, width }: Shape) {
  const pitch = (bore + outer) / 4;
  const ball = (outer - bore) * 0.15;
  const count = Math.round(((Math.PI * pitch) / ball) * 0.61);
  return {
    R: outer / 2,
    b: bore / 2,
    h: width / 2,
    pitch,
    ball,
    count,
    outerLip: pitch + ball * 0.6,
    innerLip: pitch - ball * 0.6,
  };
}

type Layout = ReturnType<typeof layout>;

const STEPS = 112;

function outerRing(l: Layout): Float32Array {
  const { R, h, pitch, ball, outerLip: lip } = l;
  const c = ball * 0.22;
  const race = ball * 1.05;
  const open = Math.acos((lip - pitch) / race);
  const g = Math.sin(open) * race;
  return new Profile()
    .line(R, -h + c, R, h - c)
    .line(R, h - c, R - c, h)
    .line(R - c, h, lip + c * 0.5, h)
    .line(lip + c * 0.5, h, lip, h - c * 0.5, 0.9)
    .line(lip, h - c * 0.5, lip, g, 0.75, 0.55)
    .groove(pitch, race, open, -open, 0.35)
    .line(lip, -g, lip, -h + c * 0.5, 0.55, 0.75)
    .line(lip, -h + c * 0.5, lip + c * 0.5, -h, 0.9)
    .line(lip + c * 0.5, -h, R - c, -h)
    .line(R - c, -h, R, -h + c)
    .sweep(STEPS);
}

function innerRing(l: Layout): Float32Array {
  const { b, h, pitch, ball, innerLip: lip } = l;
  const c = ball * 0.22;
  const race = ball * 1.05;
  const open = Math.acos((pitch - lip) / race);
  const g = Math.sin(open) * race;
  return new Profile()
    .line(b, h - c, b, -h + c, 0.7)
    .line(b, -h + c, b + c, -h)
    .line(b + c, -h, lip - c * 0.4, -h)
    .line(lip - c * 0.4, -h, lip, -h + c * 0.4)
    .line(lip, -h + c * 0.4, lip, -g)
    .groove(pitch, race, Math.PI + open, Math.PI - open, 0.25)
    .line(lip, g, lip, h - c * 0.4)
    .line(lip, h - c * 0.4, lip - c * 0.4, h)
    .line(lip - c * 0.4, h, b + c, h)
    .line(b + c, h, b, h - c)
    .sweep(STEPS);
}

function sealDisc(l: Layout): Float32Array {
  const { ball, outerLip, innerLip } = l;
  const t = ball * 0.1;
  const o = outerLip + ball * 0.03;
  const i = innerLip + ball * 0.05;
  const s = (o - i) * 0.1;
  return new Profile()
    .line(o, -t, o, t)
    .line(o, t, o - s * 0.8, t)
    .line(o - s * 0.8, t, o - s, t * 0.35, 0.7)
    .line(o - s, t * 0.35, i + s * 1.5, t * 0.35)
    .line(i + s * 1.5, t * 0.35, i + s * 1.2, t * 1.2, 0.8)
    .line(i + s * 1.2, t * 1.2, i, t * 0.9)
    .line(i, t * 0.9, i, -t)
    .line(i, -t, o, -t, 0.7)
    .sweep(STEPS);
}

function sphere(radius: number): Float32Array {
  const out: number[] = [];
  const rows = 28;
  const cols = 40;
  const push = (i: number, j: number) => {
    const a = (i / rows) * Math.PI;
    const b = (j / cols) * Math.PI * 2;
    const x = Math.sin(a) * Math.cos(b);
    const y = Math.sin(a) * Math.sin(b);
    const z = Math.cos(a);
    out.push(x * radius, y * radius, z * radius, x, y, z, 1);
  };
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      push(i, j);
      push(i + 1, j);
      push(i + 1, j + 1);
      push(i, j);
      push(i + 1, j + 1);
      push(i, j + 1);
    }
  }
  return new Float32Array(out);
}

/** Two pressed ribbons that wrap each ball and meet flat in between. */
function cage(l: Layout): Float32Array {
  const { pitch, ball, count } = l;
  const pocket = ball * 1.07;
  const lift = ball * 0.08;
  const half = ball * 0.4;
  const rows = 5;
  const bends = 18;
  const step = (Math.PI * 2) / count;
  type Point = { r: number; a: number; z: number; n: [number, number, number] };

  /** One ball's share of the ribbon at radius r, from gap centre to gap centre. */
  const row = (r: number, cell: number): Point[] => {
    const y = r - pitch;
    const w = Math.sqrt(pocket * pocket - y * y);
    const points: Point[] = [{ r, a: (cell - 0.5) * step, z: 0, n: [0, 0, 1] }];
    for (let i = 0; i <= bends; i++) {
      const t = (i / bends) * Math.PI;
      const x = -w * Math.cos(t);
      points.push({
        r,
        a: cell * step + Math.asin(x / r),
        z: w * Math.sin(t),
        n: [x / pocket, y / pocket, (w * Math.sin(t)) / pocket],
      });
    }
    points.push({ r, a: (cell + 0.5) * step, z: 0, n: [0, 0, 1] });
    return points;
  };

  const out: number[] = [];
  const push = (p: Point, side: number, top: boolean) => {
    const c = Math.cos(p.a);
    const s = Math.sin(p.a);
    const [t, r, z] = p.n;
    const flip = top ? 1 : -1;
    out.push(
      p.r * c,
      p.r * s,
      (p.z + (top ? lift : 0)) * side,
      (r * c - t * s) * flip,
      (r * s + t * c) * flip,
      z * side * flip,
      top ? 1 : 0.6,
    );
  };
  for (const side of [1, -1]) {
    for (const top of [true, false]) {
      for (let cell = 0; cell < count; cell++) {
        for (let i = 0; i < rows; i++) {
          const inner = row(pitch - half + (2 * half * i) / rows, cell);
          const outer = row(pitch - half + (2 * half * (i + 1)) / rows, cell);
          for (let j = 0; j < inner.length - 1; j++) {
            const quad = [
              inner[j]!,
              outer[j]!,
              outer[j + 1]!,
              inner[j]!,
              outer[j + 1]!,
              inner[j + 1]!,
            ];
            if (side > 0 !== top) quad.reverse();
            for (const point of quad) push(point, side, top);
          }
        }
      }
    }
  }
  return new Float32Array(out);
}

interface Mesh {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  count: number;
}

export interface BearingScene {
  show(bearing: Bearing): void;
  light(part: PartName | null): void;
  apart(open: boolean): void;
  /** Settles every animation at once. Used for the poster and for reduced motion. */
  settle(): void;
  destroy(): void;
}

const MAKER = 'HARSHA TUMMALA';

export function createBearingScene(
  canvas: HTMLCanvasElement,
  options: { still: boolean; software?: boolean; onReady?: () => void },
): BearingScene | null {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: options.software === true,
    failIfMajorPerformanceCaveat: options.software !== true,
  });
  if (!context) return null;
  const gl: WebGL2RenderingContext = context;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    model: uniform('uModel'),
    view: uniform('uView'),
    proj: uniform('uProj'),
    tint: uniform('uTint'),
    metal: uniform('uMetal'),
    turned: uniform('uTurned'),
    lit: uniform('uLit'),
    label: uniform('uLabel'),
    band: uniform('uBand'),
  };

  const makeMesh = (): Mesh => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const sizes = [3, 3, 1];
    let offset = 0;
    sizes.forEach((size, index) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, 28, offset);
      offset += size * 4;
    });
    return { vao, buffer, count: 0 };
  };
  const fill = (mesh: Mesh, data: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    mesh.count = data.length / 7;
  };
  const meshes = {
    outer: makeMesh(),
    inner: makeMesh(),
    seal: makeMesh(),
    ball: makeMesh(),
    cage: makeMesh(),
  };

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);

  const engrave = (text: string, sealed: boolean, l: Layout) => {
    const strip = document.createElement('canvas');
    strip.width = 4096;
    const band = sealed ? (l.outerLip - l.innerLip) * 0.72 : (l.R - l.outerLip) * 0.8;
    const radius = sealed ? l.pitch : (l.R + l.outerLip) / 2;
    strip.height = Math.max(32, Math.round((4096 * band) / (Math.PI * 2 * radius)));
    const pen = strip.getContext('2d');
    if (!pen) return;
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, strip.width, strip.height);
    pen.fillStyle = '#fff';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = `700 ${strip.height * (sealed ? 0.62 : 0.8)}px "Atkinson Hyperlegible Next Variable", sans-serif`;
    pen.letterSpacing = `${strip.height * 0.05}px`;
    // The canvas is uploaded top row first, which is the inside edge of the band.
    pen.translate(0, strip.height);
    pen.scale(1, -1);
    pen.fillText(text, 4096 * 0.89, strip.height * 0.48);
    pen.fillText(MAKER, 4096 * 0.39, strip.height * 0.48);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, strip);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  const state = {
    now: { bore: 20, outer: 47, width: 14 } as Shape,
    goal: { bore: 20, outer: 47, width: 14 } as Shape,
    built: '',
    label: '',
    seal: 'rubber' as SealKind,
    sides: 2,
    sealIn: 1,
    open: 0,
    openGoal: 1,
    spin: 0.2,
    speed: 0,
    yaw: -0.92,
    pitch: 0.3,
    yawGoal: -0.92,
    pitchGoal: 0.3,
    lit: { outer: 0, inner: 0, seal: 0, balls: 0 } as Record<PartName, number>,
    litGoal: null as PartName | null,
  };
  let l = layout(state.now);

  const build = () => {
    const key = `${state.now.bore.toFixed(2)}|${state.now.outer.toFixed(2)}|${state.now.width.toFixed(2)}`;
    if (key === state.built) return;
    state.built = key;
    l = layout(state.now);
    fill(meshes.outer, outerRing(l));
    fill(meshes.inner, innerRing(l));
    fill(meshes.seal, sealDisc(l));
    fill(meshes.ball, sphere(l.ball));
    fill(meshes.cage, cage(l));
  };

  const draw = (
    mesh: Mesh,
    model: Mat,
    look: { tint: [number, number, number]; metal: number; turned: number },
    lit: number,
    label = 0,
    band: [number, number] = [0, 1],
  ) => {
    gl.uniformMatrix4fv(u.model, false, model);
    gl.uniform3fv(u.tint, look.tint);
    gl.uniform1f(u.metal, look.metal);
    gl.uniform1f(u.turned, look.turned);
    gl.uniform1f(u.lit, lit * 0.92);
    gl.uniform1f(u.label, label);
    gl.uniform2fv(u.band, band);
    gl.bindVertexArray(mesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  };

  const RING = { tint: [0.8, 0.83, 0.82], metal: 1, turned: 0.2 } as const;
  const BALL = { tint: [0.92, 0.95, 0.94], metal: 1, turned: 0 } as const;
  const CAGE = { tint: [0.86, 0.66, 0.36], metal: 1, turned: 0.06 } as const;
  const RUBBER = { tint: [0.018, 0.022, 0.021], metal: 0, turned: 0 } as const;
  const SHIELD = { tint: [0.68, 0.71, 0.7], metal: 1, turned: 0.12 } as const;
  type Look = { tint: [number, number, number]; metal: number; turned: number };
  const look = (value: { readonly tint: readonly number[]; metal: number; turned: number }) =>
    value as unknown as Look;

  const render = () => {
    build();
    const width = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
    const height = Math.max(1, Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 2)));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const aspect = width / height;
    const gap = l.R * 0.92 * state.open;
    const reach = gap * 1.62 + l.h;
    const tan = Math.tan(0.2);
    const cy = Math.abs(Math.cos(state.yaw));
    const sy = Math.abs(Math.sin(state.yaw));
    const halfW = l.R * cy + reach * sy;
    const halfH = l.R * Math.cos(state.pitch) + reach * cy * Math.sin(Math.abs(state.pitch));
    // Bigger bearings look bigger, but only a little, so every size still fits.
    const relative = (47 / state.now.outer) ** 0.22;
    const distance =
      (Math.max(halfW / (tan * aspect), halfH / tan) * 1.04 + reach * cy * 0.8) *
      Math.max(relative, 0.98);

    gl.uniformMatrix4fv(u.view, false, viewMatrix(state.yaw, state.pitch, distance));
    gl.uniformMatrix4fv(
      u.proj,
      false,
      projection(tan, aspect, Math.max(1, distance - l.R * 5), distance + l.R * 5),
    );

    const sealed = state.seal !== 'open';
    const face: [number, number] = [
      l.outerLip + (l.R - l.outerLip) * 0.1,
      l.outerLip + (l.R - l.outerLip) * 0.9,
    ];
    draw(
      meshes.outer,
      place(0, 0, -gap * 0.72),
      look(RING),
      state.lit.outer,
      sealed ? 0 : 0.85,
      face,
    );
    draw(meshes.inner, place(0, 0, gap * 0.72, state.spin), look(RING), state.lit.inner);

    // The cage turns slower than the shaft, at the speed the geometry dictates.
    const orbit = state.spin * 0.5 * (1 - l.ball / l.pitch);
    draw(meshes.cage, place(0, 0, 0, orbit), look(CAGE), state.lit.balls);
    for (let i = 0; i < l.count; i++) {
      const a = orbit + (i / l.count) * Math.PI * 2;
      draw(
        meshes.ball,
        place(Math.cos(a) * l.pitch, Math.sin(a) * l.pitch, 0),
        look(BALL),
        state.lit.balls,
      );
    }

    if (sealed) {
      const rest = l.h - l.ball * 0.2;
      const away = (1 - state.sealIn) * l.R * 1.2;
      const material = look(state.seal === 'rubber' ? RUBBER : SHIELD);
      const mid = (l.outerLip + l.innerLip) / 2;
      const half = (l.outerLip - l.innerLip) * 0.36;
      const band: [number, number] = [mid - half + l.ball * 0.02, mid + half + l.ball * 0.02];
      draw(
        meshes.seal,
        place(0, 0, rest + gap * 1.62 + away),
        material,
        state.lit.seal,
        state.seal === 'rubber' ? 0.95 : 0.8,
        band,
      );
      if (state.sides === 2) {
        draw(meshes.seal, place(0, 0, -rest - gap * 1.62 - away), material, state.lit.seal);
      }
    }
  };

  let frame = 0;
  let last = 0;
  let visible = true;
  let dragging = false;
  let announced = false;

  const parts: PartName[] = ['outer', 'inner', 'seal', 'balls'];
  const ease = (from: number, to: number, rate: number, dt: number) =>
    from + (to - from) * (1 - Math.exp(-rate * dt));

  const advance = (dt: number) => {
    for (const key of ['bore', 'outer', 'width'] as const) {
      const next = ease(state.now[key], state.goal[key], 9, dt);
      state.now[key] = Math.abs(next - state.goal[key]) < 0.02 ? state.goal[key] : next;
    }
    state.open = ease(state.open, state.openGoal, 3.2, dt);
    state.sealIn = ease(state.sealIn, 1, 7, dt);
    for (const part of parts) {
      state.lit[part] = ease(state.lit[part], state.litGoal === part ? 1 : 0, 12, dt);
    }
    if (!dragging) {
      state.yawGoal = ease(state.yawGoal, -0.92, 0.7, dt);
      state.pitchGoal = ease(state.pitchGoal, 0.3, 0.7, dt);
    }
    state.yaw = ease(state.yaw, state.yawGoal, 11, dt);
    state.pitch = ease(state.pitch, state.pitchGoal, 11, dt);
    state.speed = ease(state.speed, 0.55, 1.1, dt);
    state.spin += state.speed * dt;
  };

  const tick = (time: number) => {
    frame = 0;
    const dt = Math.min((time - last) / 1000, 0.05);
    last = time;
    advance(dt);
    render();
    if (!announced) {
      announced = true;
      options.onReady?.();
    }
    schedule();
  };
  function schedule() {
    if (!frame && visible && !document.hidden && !options.still) {
      frame = requestAnimationFrame(tick);
    }
  }
  const settle = () => {
    state.now = { ...state.goal };
    state.open = state.openGoal;
    state.sealIn = 1;
    state.yaw = state.yawGoal;
    state.pitch = state.pitchGoal;
    for (const part of parts) state.lit[part] = state.litGoal === part ? 1 : 0;
    render();
    if (!announced) {
      announced = true;
      options.onReady?.();
    }
  };
  const changed = () => (options.still ? settle() : schedule());

  let startX = 0;
  let startY = 0;
  const down = (event: PointerEvent) => {
    dragging = true;
    startX = event.clientX;
    startY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (!dragging) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    startX = event.clientX;
    startY = event.clientY;
    state.yawGoal += dx * 0.008;
    state.pitchGoal = Math.max(-1.1, Math.min(1.1, state.pitchGoal + dy * 0.006));
    state.speed = Math.max(-14, Math.min(14, state.speed + dx * 0.05));
    changed();
  };
  const up = () => {
    dragging = false;
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  let scrolled = window.scrollY;
  const onScroll = () => {
    state.speed = Math.max(-14, Math.min(14, state.speed + (window.scrollY - scrolled) * 0.012));
    scrolled = window.scrollY;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  const wake = () => {
    last = performance.now();
    schedule();
  };
  document.addEventListener('visibilitychange', wake);

  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    if (visible) wake();
  });
  watcher.observe(canvas);
  const resizer = new ResizeObserver(() => {
    if (options.still && announced) render();
  });
  resizer.observe(canvas);

  last = performance.now();

  return {
    show(bearing) {
      state.goal = { bore: bearing.bore, outer: bearing.outer, width: bearing.width };
      if (bearing.seal !== state.seal || bearing.sealSides !== state.sides) state.sealIn = 0;
      state.seal = bearing.seal;
      state.sides = bearing.sealSides;
      if (state.label !== bearing.designation) {
        state.label = bearing.designation;
        engrave(bearing.designation, bearing.seal !== 'open', layout(state.goal));
      }
      changed();
    },
    light(part) {
      state.litGoal = part;
      changed();
    },
    apart(open) {
      state.openGoal = open ? 1 : 0;
      changed();
    },
    settle,
    destroy() {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      resizer.disconnect();
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', wake);
    },
  };
}
