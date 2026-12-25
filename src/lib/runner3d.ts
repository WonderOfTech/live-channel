// Tiny WebGL renderer for the loading mascot. One sphere mesh is bent into every body part by the vertex
// shader, which keeps this a few kB; a 3D library would often arrive after the loading was already over.
import { mul, poseAt, type Mat4, type Part } from "./runnerPose";

const VERTEX = `
attribute vec3 p;
uniform mat4 model, view;
uniform vec3 scale, shape; // shape = length, start radius, end radius
uniform float outline;
varying vec3 normal;
void main() {
  float tip = step((shape.y - shape.z) / max(shape.x, 1e-4), p.y);
  vec3 q = p * mix(shape.y, shape.z, tip) + vec3(0., shape.x * tip, 0.);
  normal = normalize(mat3(model) * (p / (scale * scale)));
  gl_Position = view * model * vec4(q, 1.);
  vec2 push = (view * vec4(normal, 0.)).xy;
  gl_Position.xy += push / max(length(push), 1e-4) * outline * gl_Position.w;
}`;

const FRAGMENT = `
precision mediump float;
uniform vec4 color;
uniform vec3 eye;
uniform float lit;
varying vec3 normal;
void main() {
  vec3 n = normalize(normal);
  float light = dot(n, normalize(vec3(.45, .8, .6)));
  vec3 shade = color.rgb * mix(vec3(.66, .62, .86), vec3(1.), smoothstep(-.08, .12, light));
  shade += .1 * smoothstep(.78, .9, light);
  shade += .22 * smoothstep(.62, .8, 1. - max(dot(n, eye), 0.)) * step(0., n.y);
  gl_FragColor = vec4(mix(color.rgb, shade, lit) * color.a, color.a);
}`;

const OUTLINE_COLOR = [0.17, 0.15, 0.32, 1] as const;
const RINGS = 20, SEGMENTS = 28;

function sphere() {
  const points: number[] = [], index: number[] = [];
  for (let r = 0; r <= RINGS; r++)
    for (let s = 0; s <= SEGMENTS; s++) {
      const a = (r / RINGS) * Math.PI, b = (s / SEGMENTS) * Math.PI * 2;
      points.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
      if (r < RINGS && s < SEGMENTS) {
        const i = r * (SEGMENTS + 1) + s, j = i + SEGMENTS + 1;
        index.push(i, i + 1, j, i + 1, j + 1, j);
      }
    }
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}

/** Camera to the character's right and a little in front, so she runs towards the right of the screen. */
function camera(): { view: Mat4; eye: [number, number, number] } {
  const yaw = 0.7, tilt = 0.14, distance = 8, zoom = 5.1, target = [-0.08, 1.16, 0];
  const eye: [number, number, number] = [Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)];
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = [-Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), -Math.cos(yaw) * Math.sin(tilt)];
  const dot = (v: number[]) => -(v[0] * target[0] + v[1] * target[1] + v[2] * target[2]);
  const look = [right[0], up[0], eye[0], 0, right[1], up[1], eye[1], 0, right[2], up[2], eye[2], 0, dot(right), dot(up), dot(eye) - distance, 1];
  const near = 4, far = 12;
  const lens = [zoom, 0, 0, 0, 0, zoom, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  return { view: mul(lens, look), eye };
}

export interface Runner3D {
  draw(phase: number): void;
  dispose(): void;
}

/** Returns null when WebGL is missing or its shaders do not compile; callers then keep the still picture. */
export function createRunner3D(canvas: HTMLCanvasElement): Runner3D | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl", { alpha: true, antialias: true });
  } catch { /* treated as unsupported */ }
  if (!gl) return null;
  const g = gl;

  const program = g.createProgram()!;
  const shaders = ([[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, FRAGMENT]] as const).map(([type, source]) => {
    const shader = g.createShader(type)!;
    g.shaderSource(shader, source);
    g.compileShader(shader);
    g.attachShader(program, shader);
    return shader;
  });
  const points = g.createBuffer(), index = g.createBuffer();
  const dispose = () => {
    shaders.forEach((s) => g.deleteShader(s));
    g.deleteProgram(program);
    g.deleteBuffer(points);
    g.deleteBuffer(index);
    // Browsers cap live contexts, and loading screens come and go: hand this one back now.
    g.getExtension("WEBGL_lose_context")?.loseContext();
  };
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS)) {
    dispose();
    return null;
  }
  g.useProgram(program);

  const mesh = sphere();
  g.bindBuffer(g.ARRAY_BUFFER, points);
  g.bufferData(g.ARRAY_BUFFER, mesh.points, g.STATIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, index);
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, mesh.index, g.STATIC_DRAW);
  const p = g.getAttribLocation(program, "p");
  g.enableVertexAttribArray(p);
  g.vertexAttribPointer(p, 3, g.FLOAT, false, 0, 0);

  const at = (name: string) => g.getUniformLocation(program, name);
  const u = { model: at("model"), scale: at("scale"), shape: at("shape"), outline: at("outline"), color: at("color"), lit: at("lit") };
  const { view, eye } = camera();
  g.uniformMatrix4fv(at("view"), false, view);
  g.uniform3fv(at("eye"), eye);
  g.enable(g.DEPTH_TEST);
  g.enable(g.CULL_FACE);
  g.enable(g.BLEND);
  g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);

  const drawPart = (part: Part) => {
    g.uniformMatrix4fv(u.model, false, part.m);
    g.uniform3fv(u.scale, part.scale);
    g.uniform3f(u.shape, part.len, part.ra, part.rb);
    g.drawElements(g.TRIANGLES, mesh.index.length, g.UNSIGNED_SHORT, 0);
  };

  return {
    draw(phase) {
      const { parts } = poseAt(phase);
      g.viewport(0, 0, canvas.width, canvas.height);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      g.uniform1f(u.outline, 0);
      g.cullFace(g.BACK);
      for (const part of parts) {
        g.uniform1f(u.lit, part.kind === "toon" ? 1 : 0);
        g.uniform4f(u.color, ...part.color, part.kind === "shadow" ? 0.18 : 1);
        drawPart(part);
      }
      // Ink line: the same parts slightly inflated, inside out, so only the rim shows.
      g.uniform1f(u.outline, 0.013);
      g.uniform1f(u.lit, 0);
      g.uniform4f(u.color, ...OUTLINE_COLOR);
      g.cullFace(g.FRONT);
      for (const part of parts) if (part.kind === "toon") drawPart(part);
    },
    dispose,
  };
}
