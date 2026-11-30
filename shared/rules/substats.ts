// 부스탯 포인트 계산 (포인트는 저장하지 않고 레벨과 올린 단계로 계산 → 예전 캐릭터도 그대로 받음)
import { SUB, SUB_STAT_IDS, subCost, type SubStatId } from '../data/substats';
import type { SaveData } from '../sim/save';

/** 부스탯 단계 (안 올렸으면 0) */
export const subStep = (s: SaveData, id: SubStatId) => s.sub?.[id] ?? 0;

/** 지금 레벨까지 받은 부스탯 포인트 */
export const subEarned = (s: SaveData) => Math.max(0, s.level - SUB.unlockLevel + 1);

/** 0 단계에서 n 단계까지 쓴 포인트 */
const spentTo = (n: number) => { let t = 0; for (let i = 0; i < n; i++) t += subCost(i); return t; };

/** 남은 부스탯 포인트 */
export function subPoints(s: SaveData) {
  let used = 0;
  for (const id of SUB_STAT_IDS) used += spentTo(subStep(s, id));
  return Math.max(0, subEarned(s) - used);
}

/** 부스탯 열렸는지 */
export const subUnlocked = (s: SaveData) => s.level >= SUB.unlockLevel;

/** 지금 올릴 수 있는 부스탯이 하나라도 있음 (캐릭터 창 알림용) */
export function canSubUp(s: SaveData) {
  if (!subUnlocked(s)) return false;
  const pts = subPoints(s);
  return SUB_STAT_IDS.some(id => subStep(s, id) < SUB.maxStep && subCost(subStep(s, id)) <= pts);
}

/** 이 부스탯 1단계 올리기. 못 올리면 이유 */
export function subUp(s: SaveData, id: SubStatId): string | null {
  if (!SUB_STAT_IDS.includes(id)) return '없는 부스탯이야';
  if (!subUnlocked(s)) return `Lv ${SUB.unlockLevel}부터 올릴 수 있어`;
  const step = subStep(s, id);
  if (step >= SUB.maxStep) return '이미 최대 단계야';
  if (subPoints(s) < subCost(step)) return '부스탯 포인트가 부족해';
  s.sub = { ...s.sub, [id]: step + 1 };
  return null;
}
