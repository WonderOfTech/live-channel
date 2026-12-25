// "Mây": the site's own 3D mascot, a little courier foal. This file is the skeleton and run cycle only
// (no WebGL), so it can be tested. Axes: +x forward, +y up, +z the character's right-hand side.

export type Vec3 = [number, number, number];
export type Mat4 = number[]; // column-major

/** One rounded cone (or ellipsoid when len = 0), already placed in the world. */
export interface Part {
  m: Mat4;
  scale: Vec3;
  len: number;
  ra: number;
  rb: number;
  color: Vec3;
  kind: "toon" | "plain" | "shadow";
}

export interface Leg { hip: Vec3; knee: Vec3; ankle: Vec3 }
export interface Pose { parts: Part[]; legs: [Leg, Leg] }

const TAU = Math.PI * 2;
export const THIGH = 0.39;
export const SHIN = 0.39;

const rgb = (hex: number): Vec3 => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const COAT = rgb(0xfff0d9), MUZZLE = rgb(0xffdcc0), MANE = rgb(0xf27ba6), MANE_LIGHT = rgb(0xffadc9);
const HOODIE = rgb(0x5468c4), SHORTS = rgb(0x36427f), SCARF = rgb(0xffc53d), BOOT = rgb(0xf07f4f);
const INK = rgb(0x2b2850), WHITE = rgb(0xffffff), BLUSH = rgb(0xffb09c), DUST = rgb(0xfff7ea);

export function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Array<number>(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
const move = (x: number, y: number, z: number): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const size = (x: number, y: number, z: number): Mat4 => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const rotX = (a: number): Mat4 => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const rotY = (a: number): Mat4 => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const rotZ = (a: number): Mat4 => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
const chain = (...ms: Mat4[]) => ms.reduce(mul);
const point = (m: Mat4, [x, y, z]: Vec3): Vec3 => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];
const unit = (v: Vec3): Vec3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const IDENTITY = move(0, 0, 0);

// Right foot over one stride: [phase, ankle x, ankle y, foot pitch]. 0 = touch-down, 0.36 = toe-off.
// Each foot is down for about a third of the stride, so both feet are in the air twice per loop.
const STRIDE: [number, number, number, number][] = [
  [0.0, 0.3, 0.13, 0.12],
  [0.12, 0.06, 0.12, 0],
  [0.24, -0.2, 0.14, -0.25],
  [0.36, -0.43, 0.28, -0.9],
  [0.5, -0.47, 0.56, -1.35],
  [0.64, -0.12, 0.6, -0.95],
  [0.78, 0.28, 0.5, -0.2],
  [0.9, 0.42, 0.28, 0.25],
];

/** Periodic cubic Hermite through the STRIDE keys: position and speed both match where the loop closes. */
function foot(phase: number): [number, number, number] {
  const p = phase - Math.floor(phase);
  const n = STRIDE.length;
  const key = (i: number) => {
    const wrap = Math.floor(i / n);
    const k = STRIDE[i - wrap * n];
    return [k[0] + wrap, k[1], k[2], k[3]];
  };
  let i = n - 1;
  while (STRIDE[i][0] > p) i--;
  const [k0, k1, k2, k3] = [key(i - 1), key(i), key(i + 1), key(i + 2)];
  const h = k2[0] - k1[0];
  const t = (p - k1[0]) / h;
  const at = (c: number) => {
    const m1 = ((k2[c] - k0[c]) / (k2[0] - k0[0])) * h;
    const m2 = ((k3[c] - k1[c]) / (k3[0] - k1[0])) * h;
    return k1[c] * (2 * t ** 3 - 3 * t ** 2 + 1) + m1 * (t ** 3 - 2 * t ** 2 + t) + k2[c] * (3 * t ** 2 - 2 * t ** 3) + m2 * (t ** 3 - t ** 2);
  };
  return [at(1), at(2), at(3)];
}

/** Full pose for a point in the stride; phase 0 and 1 are the same pose. */
export function poseAt(phase: number): Pose {
  const parts: Part[] = [];
  const once = (offset = 0) => Math.sin(TAU * (phase - offset)); // one swing per stride
  const twice = (offset = 0) => Math.sin(2 * TAU * (phase - offset)); // one bounce per step

  const bone = (m: Mat4, a: Vec3, b: Vec3, ra: number, rb: number, color: Vec3, flat = 1, kind: Part["kind"] = "toon") => {
    const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const y = unit(d);
    const z = unit(cross(Math.abs(y[2]) > 0.9 ? [0, 1, 0] : cross(y, [0, 0, 1]), y));
    const x = cross(y, z);
    const frame = [...x, 0, ...y, 0, ...z, 0, ...a, 1];
    parts.push({ m: chain(m, frame, size(1, 1, flat)), scale: [1, 1, flat], len: Math.hypot(...d), ra, rb, color, kind });
  };
  const ball = (m: Mat4, c: Vec3, s: Vec3, color: Vec3, kind: Part["kind"] = "toon", turn: Mat4 = IDENTITY) =>
    parts.push({ m: chain(m, move(...c), turn, size(...s)), scale: s, len: 0, ra: 1, rb: 1, color, kind });
  /** Hair, tail and scarf: links trailing backwards, each one following the link before it a little late. */
  const ribbon = (m: Mat4, start: Vec3, link: number, radii: number[], color: Vec3, bend: (i: number) => [number, number], flat = 1) => {
    let f = mul(m, move(...start));
    for (let i = 0; i < radii.length - 1; i++) {
      const [pitch, yaw] = bend(i);
      f = chain(f, rotY(yaw), rotZ(pitch));
      bone(f, [0, 0, 0], [-link, 0, 0], radii[i], radii[i + 1], color, flat);
      f = mul(f, move(-link, 0, 0));
    }
  };

  // Highest halfway through each flight, lowest at mid-stance.
  const lift = 0.055 * Math.cos(2 * TAU * (phase - 0.43));
  const root = move(0, 0.83 + lift, 0);
  const swing = Math.cos(TAU * (phase - 0.92)); // +1 when the right leg reaches forward
  const pelvis = chain(root, rotY(0.16 * swing), rotX(0.05 * once(0.18)), rotZ(-0.12));
  const torso = chain(root, rotY(-0.2 * swing), rotX(-0.04 * once(0.18)), rotZ(-0.2 + 0.035 * twice(0.1)));

  // Legs: the feet follow STRIDE and the knees are solved, so knees and ankles can never come apart.
  const leg = (side: 1 | -1): Leg => {
    const [fx, fy, pitch] = foot(side === 1 ? phase : phase + 0.5);
    const hip = point(pelvis, [0, -0.04, side * 0.17]);
    let dx = fx - hip[0], dy = fy - hip[1];
    const reach = Math.hypot(dx, dy);
    const max = (THIGH + SHIN) * 0.995;
    if (reach > max) { dx *= max / reach; dy *= max / reach; }
    const d = Math.min(reach, max);
    const bend = Math.acos((THIGH ** 2 + d ** 2 - SHIN ** 2) / (2 * THIGH * d));
    const thigh = Math.atan2(dx, -dy) + bend;
    const knee: Vec3 = [hip[0] + Math.sin(thigh) * THIGH, hip[1] - Math.cos(thigh) * THIGH, hip[2]];
    const ankle: Vec3 = [hip[0] + dx, hip[1] + dy, hip[2]];
    const mid = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]];
    bone(IDENTITY, hip, knee, 0.15, 0.115, COAT);
    bone(IDENTITY, hip, mid(hip, knee, 0.55), 0.19, 0.175, SHORTS);
    bone(IDENTITY, knee, ankle, 0.115, 0.1, COAT);
    bone(IDENTITY, mid(knee, ankle, 0.62), ankle, 0.125, 0.12, BOOT);
    bone(chain(move(...ankle), rotZ(pitch)), [-0.02, -0.02, 0], [0.15, -0.035, 0], 0.115, 0.095, BOOT);
    return { hip, knee, ankle };
  };
  const legs: Pose["legs"] = [leg(1), leg(-1)];

  // Body and arms (each arm swings against the leg on its own side).
  ball(pelvis, [0, 0.02, 0], [0.27, 0.22, 0.29], SHORTS);
  bone(torso, [0, 0.12, 0], [0, 0.46, 0], 0.29, 0.21, HOODIE);
  bone(torso, [-0.2, 0.52, 0], [-0.25, 0.36, 0], 0.16, 0.09, HOODIE);
  ball(torso, [0.262, 0.27, 0], [0.03, 0.085, 0.085], WHITE, "plain", rotZ(0.2));
  for (const side of [1, -1] as const) {
    const s = side * swing;
    const upper = chain(torso, move(0.01, 0.45, side * 0.23), rotX(-side * 0.32), rotZ(-0.1 - 0.85 * s));
    const fore = chain(upper, move(0, -0.25, 0), rotX(side * 0.3), rotZ(1.45 - 0.35 * s));
    bone(upper, [0, 0, 0], [0, -0.25, 0], 0.115, 0.095, HOODIE);
    bone(fore, [0, 0, 0], [0, -0.17, 0], 0.095, 0.1, HOODIE);
    ball(fore, [0, -0.28, 0], [0.1, 0.11, 0.095], COAT);
  }

  // Tail: a travelling wave from root to tip.
  ribbon(pelvis, [-0.22, 0.06, 0], 0.15, [0.07, 0.13, 0.17, 0.18, 0.14, 0.05], MANE,
    (i) => [i === 0 ? -0.35 + 0.16 * twice(0.05) : 0.12 + 0.17 * twice(0.05 + i * 0.07), 0.16 * once(i * 0.11)]);

  // Scarf.
  ball(torso, [0.02, 0.63, 0], [0.25, 0.1, 0.25], SCARF);
  for (const side of [1, -1])
    ribbon(torso, [-0.2, 0.62, side * 0.07], 0.14, [0.06, 0.075, 0.08, 0.085, 0.08], SCARF,
      (i) => [(i === 0 ? 0.1 : 0) + 0.24 * twice(0.12 + i * 0.09 + side * 0.03), side * 0.12 + 0.16 * once(i * 0.12)], 0.55);

  // Head: mostly cancels the torso's sway so the face stays readable, with a small late nod. Turned a little to the viewer.
  const head = chain(torso, move(0.06, 1.0, 0), rotY(0.12 * swing - 0.42), rotZ(0.2 + 0.05 * twice(0.2)));
  ball(head, [0, 0, 0], [0.46, 0.43, 0.42], COAT);
  bone(head, [0.2, -0.13, 0], [0.4, -0.17, 0], 0.27, 0.21, MUZZLE);
  for (const side of [1, -1]) {
    const face = rotY(-side * 0.7);
    ball(head, [0.335, 0.08, side * 0.275], [0.04, 0.125, 0.085], INK, "plain", face);
    ball(head, [0.375, 0.125, side * 0.275], [0.018, 0.042, 0.032], WHITE, "plain", face);
    ball(head, [0.26, -0.09, side * 0.33], [0.03, 0.045, 0.07], BLUSH, "plain", rotY(-side * 0.95));
    ball(head, [0.585, -0.1, side * 0.085], [0.015, 0.025, 0.018], INK, "plain");
    bone(head, [0.612, -0.235, 0], [0.59, -0.2, side * 0.1], 0.016, 0.016, INK, 1, "plain");
    // Ears lag behind the bounce.
    const ear = chain(head, move(-0.04, 0.36, side * 0.22), rotX(side * 0.3), rotZ(0.3 + 0.2 * twice(0.24 + side * 0.02)));
    bone(ear, [0, 0, 0], [0, 0.27, 0], 0.115, 0.035, COAT, 0.65);
    bone(ear, [0.045, 0.03, side * 0.035], [0.025, 0.2, side * 0.02], 0.065, 0.018, BLUSH, 0.6, "plain");
  }
  // Cloud mane: puffs over the crown and down the nape; the lower ones move more and later.
  const puffs: [number, number, number, number][] = [
    [0.27, 0.36, 0.05, 0.13], [0.13, 0.45, -0.05, 0.17], [-0.06, 0.47, 0.04, 0.19], [-0.25, 0.38, -0.04, 0.2],
    [-0.39, 0.2, 0.05, 0.2], [-0.46, -0.01, -0.03, 0.18], [-0.48, -0.2, 0.03, 0.14],
  ];
  puffs.forEach(([x, y, z, r], i) => {
    const loose = 0.008 + i * 0.006;
    ball(head, [x + loose * twice(0.1 + i * 0.04), y + loose * 1.5 * twice(0.2 + i * 0.04), z + loose * once(i * 0.05)],
      [r, r, r * 1.1], i % 3 === 1 ? MANE_LIGHT : MANE);
  });

  // Dust kicked up at each toe-off; it has shrunk to nothing before the next one starts.
  for (const offset of [0.34, 0.84]) {
    const age = phase - offset - Math.floor(phase - offset);
    if (age < 0.5) {
      const grow = Math.sin(Math.PI * (age / 0.5)) ** 0.8;
      const z = offset < 0.5 ? 0.17 : -0.17;
      ball(IDENTITY, [-0.5 - age * 0.9, 0.08 + age * 0.25, z], [0.14 * grow, 0.12 * grow, 0.14 * grow], DUST);
      ball(IDENTITY, [-0.62 - age * 1.3, 0.06 + age * 0.1, z], [0.09 * grow, 0.08 * grow, 0.09 * grow], DUST);
    }
  }
  const spread = 1 - lift * 2.5;
  ball(IDENTITY, [-0.02, 0, 0], [0.55 * spread, 0.004, 0.36 * spread], INK, "shadow");
  return { parts, legs };
}
