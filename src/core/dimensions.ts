import type { CharacterDimensions } from '../contracts';

export const DEFAULT_DIMENSIONS: Readonly<CharacterDimensions> = Object.freeze({
  torsoWidth: 160,
  torsoHeight: 220,
  headRadius: 55,
  neckLength: 35,
  pelvisWidth: 100,
  upperArm: 115,
  forearm: 105,
  thigh: 145,
  shin: 135,
});
