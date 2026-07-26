import type { JointPositions } from '../contracts';
import { CharacterSvg } from './CharacterSvg';

export function GhostPose({ positions }: { positions: JointPositions | null }) {
  return positions ? <CharacterSvg positions={positions} ghost /> : null;
}
