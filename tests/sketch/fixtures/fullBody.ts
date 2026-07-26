import type { Point, Stroke } from '../../../src/contracts';

function stroke(id: string, points: readonly Point[]): Stroke {
  return { id, points, startedAt: 0, endedAt: points.length * 10 };
}

const circle = Array.from({ length: 17 }, (_, index) => {
  const angle = (index / 16) * Math.PI * 2;
  return { x: 180 + Math.cos(angle) * 24, y: 60 + Math.sin(angle) * 24 };
});

export const fullBodyStrokes: readonly Stroke[] = [
  stroke('head', circle),
  stroke('torso', [
    { x: 150, y: 100 },
    { x: 210, y: 100 },
    { x: 210, y: 230 },
    { x: 150, y: 230 },
    { x: 150, y: 100 },
  ]),
  stroke('screen-left-arm', [
    { x: 150, y: 112 },
    { x: 112, y: 150 },
    { x: 72, y: 122 },
  ]),
  stroke('screen-right-arm', [
    { x: 210, y: 112 },
    { x: 248, y: 150 },
    { x: 290, y: 112 },
  ]),
  stroke('screen-left-leg', [
    { x: 164, y: 230 },
    { x: 138, y: 292 },
    { x: 112, y: 370 },
  ]),
  stroke('screen-right-leg', [
    { x: 196, y: 230 },
    { x: 225, y: 292 },
    { x: 254, y: 370 },
  ]),
];

export const headlessStrokes = fullBodyStrokes.filter(
  (item) => item.id !== 'head',
);

export const missingArmStrokes = fullBodyStrokes.filter(
  (item) => item.id !== 'screen-right-arm',
);

export const ambiguousStrokes: readonly Stroke[] = [
  ...fullBodyStrokes.filter(
    (item) =>
      item.id === 'head' || item.id === 'torso' || item.id.includes('leg'),
  ),
  stroke('central-arm-a', [
    { x: 155, y: 112 },
    { x: 172, y: 150 },
    { x: 178, y: 190 },
  ]),
  stroke('central-arm-b', [
    { x: 205, y: 112 },
    { x: 188, y: 150 },
    { x: 182, y: 190 },
  ]),
];

export const continuousStroke: readonly Stroke[] = [
  stroke('continuous', [
    { x: 180, y: 36 },
    { x: 202, y: 50 },
    { x: 180, y: 78 },
    { x: 158, y: 50 },
    { x: 180, y: 36 },
    { x: 180, y: 105 },
    { x: 120, y: 145 },
    { x: 180, y: 105 },
    { x: 240, y: 145 },
    { x: 180, y: 105 },
    { x: 180, y: 235 },
    { x: 135, y: 360 },
    { x: 180, y: 235 },
    { x: 225, y: 360 },
  ]),
];
