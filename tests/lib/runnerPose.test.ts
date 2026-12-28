import { poseAt, SHIN, THIGH, type Vec3 } from "../../src/lib/runnerPose";

const FRAMES = 240;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("runner pose", () => {
  it("ends the stride in the pose it started with", () => {
    const [start, end] = [poseAt(0), poseAt(1)];
    expect(end.parts).toHaveLength(start.parts.length);
    start.parts.forEach((part, i) => part.m.forEach((v, k) => expect(end.parts[i].m[k]).toBeCloseTo(v, 6)));
  });

  it("keeps thighs and shins at a fixed length and knees bending forwards", () => {
    for (let i = 0; i < FRAMES; i++)
      for (const { hip, knee, ankle } of poseAt(i / FRAMES).legs) {
        expect(dist(hip, knee)).toBeCloseTo(THIGH, 6);
        expect(dist(knee, ankle)).toBeCloseTo(SHIN, 6);
        const bend = (knee[0] - hip[0]) * (ankle[1] - hip[1]) - (knee[1] - hip[1]) * (ankle[0] - hip[0]);
        expect(bend).toBeLessThanOrEqual(0);
      }
  });

  it("moves joints without jerks, including across the loop", () => {
    const steps = 960;
    const velocity = (i: number, k: number, joint: "knee" | "ankle") => {
      const [a, b] = [poseAt(i / steps).legs[k][joint], poseAt((i + 1) / steps).legs[k][joint]];
      return b.map((v, axis) => (v - a[axis]) * steps) as Vec3;
    };
    // A snap in the motion shows up as a sudden change of velocity; joints peak at about 8 units per stride.
    for (const joint of ["knee", "ankle"] as const)
      for (const k of [0, 1])
        for (let i = 0; i < steps; i++)
          expect(dist(velocity(i, k, joint), velocity(i + 1, k, joint))).toBeLessThan(0.25);
  });

  it("leaves the ground between steps and never sinks into it", () => {
    let airborne = 0;
    for (let i = 0; i < FRAMES; i++) {
      const low = Math.min(...poseAt(i / FRAMES).legs.map((l) => l.ankle[1]));
      expect(low).toBeGreaterThan(0.1);
      if (low > 0.2) airborne++;
    }
    expect(airborne).toBeGreaterThan(FRAMES * 0.1);
  });
});
