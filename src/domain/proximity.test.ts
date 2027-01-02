import { expect, it } from "vitest";
import { byProximity } from "./proximity";

it("favours easy trips among close matches without losing standout shows", () => {
  const origin = { latitude: 60.17, longitude: 24.94 };
  const near = { score: 40, location: origin };
  const west = { score: 42, location: { latitude: 60.178, longitude: 24.794 } };
  const north = { score: 44, location: { latitude: 60.295, longitude: 24.96 } };
  const unknown = { score: 40, location: null };
  const standout = { score: 80, location: { latitude: 61, longitude: 25 } };
  const picks = [standout, north, west, unknown, near];
  expect(byProximity(picks, null)).toBe(picks);
  expect(byProximity(picks, origin)).toEqual([
    standout,
    near,
    west,
    unknown,
    north,
  ]);
  expect(byProximity(picks, north.location)[1]).toBe(north);
});
