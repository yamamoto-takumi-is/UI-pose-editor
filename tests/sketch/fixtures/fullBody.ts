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

export const asymmetricFullBodyStrokes: readonly Stroke[] = [
  stroke(
    'head-asymmetric',
    circle.map((point) => ({ x: point.x - 18, y: point.y })),
  ),
  stroke('torso-asymmetric', [
    { x: 148, y: 102 },
    { x: 212, y: 96 },
    { x: 220, y: 232 },
    { x: 142, y: 228 },
    { x: 148, y: 102 },
  ]),
  stroke('person-right-arm-raised', [
    { x: 148, y: 108 },
    { x: 104, y: 82 },
    { x: 58, y: 42 },
  ]),
  stroke('person-left-arm-lowered', [
    { x: 212, y: 106 },
    { x: 256, y: 162 },
    { x: 302, y: 194 },
  ]),
  stroke('person-right-leg-forward', [
    { x: 154, y: 228 },
    { x: 112, y: 286 },
    { x: 70, y: 322 },
  ]),
  stroke('person-left-leg-back', [
    { x: 205, y: 231 },
    { x: 234, y: 304 },
    { x: 276, y: 388 },
  ]),
];

export const detachedArmStrokes: readonly Stroke[] =
  asymmetricFullBodyStrokes.map((item) =>
    item.id === 'person-right-arm-raised'
      ? stroke(item.id, [
          { x: 118, y: 102 },
          { x: 91, y: 76 },
          { x: 58, y: 42 },
        ])
      : item,
  );
