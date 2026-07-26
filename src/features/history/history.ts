import type { PoseState, PoseTransaction } from '../../contracts';

export interface PoseHistoryState {
  readonly past: readonly PoseTransaction[];
  readonly present: PoseState;
  readonly future: readonly PoseTransaction[];
}

export type PoseHistoryAction =
  | { type: 'commit'; transaction: PoseTransaction }
  | { type: 'undo' }
  | { type: 'redo' };

export const HISTORY_LIMIT = 100;

export function createPoseHistory(pose: PoseState): PoseHistoryState {
  return { past: [], present: pose, future: [] };
}

export function poseHistoryReducer(
  state: PoseHistoryState,
  action: PoseHistoryAction,
): PoseHistoryState {
  if (action.type === 'commit') {
    const transaction = action.transaction;
    return {
      past: [...state.past, transaction].slice(-HISTORY_LIMIT),
      present: transaction.after,
      future: [],
    };
  }
  if (action.type === 'undo') {
    const transaction = state.past.at(-1);
    if (!transaction) return state;
    return {
      past: state.past.slice(0, -1),
      present: transaction.before,
      future: [transaction, ...state.future],
    };
  }
  const transaction = state.future[0];
  if (!transaction) return state;
  return {
    past: [...state.past, transaction].slice(-HISTORY_LIMIT),
    present: transaction.after,
    future: state.future.slice(1),
  };
}

export function posesEqual(a: PoseState, b: PoseState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function hasUnsavedPose(
  current: PoseState,
  initial: PoseState,
  latestSaved?: PoseState,
): boolean {
  return (
    !posesEqual(current, initial) &&
    (!latestSaved || !posesEqual(current, latestSaved))
  );
}
