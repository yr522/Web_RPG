// 전직 뒤 노력형 스펙업 (data/growth.ts): 노력치 쌓기 · 단계 올리기 · 능력치
import { GROWTH, GROWTH_DEFS, growthCost, type GrowthBonus } from '../data/growth';
import { ADVANCE } from '../data/advance';
import type { SaveData } from '../sim/save';

/** 전직했는지 (전직해야 노력치가 쌓이고 창이 열림) */
export const growthOpen = (s: SaveData) => (s.flags[ADVANCE.flag] ?? 0) > 0;

/** 몬스터를 잡음: 적정 레벨이면 노력치 +. 늘어난 양을 돌려줌 */
export function growthOnKill(s: SaveData, mobLevel: number | undefined, elite: boolean, boss: boolean) {
  if (!growthOpen(s) || mobLevel === undefined || mobLevel < s.level - GROWTH.gap) return 0;
  const n = boss ? GROWTH.boss : elite ? GROWTH.elite : GROWTH.normal;
  s.growth.pts += n;
  return n;
}

/** 다음 단계 비용 (최대 단계면 null) */
export const growthNext = (s: SaveData) => (s.growth.stage >= GROWTH.maxStage ? null : growthCost(s.growth.stage));

/** 단계 올리기. 안 되면 이유 */
export function growUp(s: SaveData): string | null {
  if (!growthOpen(s)) return '전직 후에 열려';
  const cost = growthNext(s);
  if (cost === null) return '최대 단계야';
  if (s.growth.pts < cost) return '노력치가 부족해';
  s.growth.pts -= cost;
  s.growth.stage++;
  return null;
}

/** 지금 단계까지 오른 능력치 합 */
export function growthBonus(s: SaveData): Required<GrowthBonus> {
  const per = GROWTH_DEFS[s.cls].per, n = s.growth?.stage ?? 0;
  return { atk: (per.atk ?? 0) * n, hp: (per.hp ?? 0) * n, mp: (per.mp ?? 0) * n, crit: (per.crit ?? 0) * n };
}
