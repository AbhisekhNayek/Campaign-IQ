export type SvgPoint = readonly [number, number];

export function serializeSvgPoint([x, y]: SvgPoint): string {
  return `${x.toFixed(4)},${y.toFixed(4)}`;
}
