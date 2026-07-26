import { simplifyPoints } from '../../src/sketch';

describe('simplifyPoints', () => {
  it('preserves endpoints while removing near-collinear points', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 2, y: 0.1 },
      { x: 4, y: -0.1 },
      { x: 6, y: 0 },
    ];
    const result = simplifyPoints(points, 0.5);

    expect(result).toEqual([
      { x: 0, y: 0 },
      { x: 6, y: 0 },
    ]);
    expect(result[0]).not.toBe(points[0]);
  });

  it('preserves a meaningful bend', () => {
    const result = simplifyPoints(
      [
        { x: 0, y: 0 },
        { x: 5, y: 8 },
        { x: 10, y: 0 },
      ],
      1,
    );
    expect(result).toHaveLength(3);
  });
});
