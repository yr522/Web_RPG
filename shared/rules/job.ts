// 1차 전직 상태 (data/job.ts)
import { ADVANCE } from '../data/advance';
import { CLASSES } from '../data/classes';
import { EMBER } from '../data/job';
import type { SaveData } from '../sim/save';

/** 불씨지기 전직을 마쳤는지 */
export const isEmber = (s: SaveData) => s.cls === 'warrior' && (s.flags[EMBER.flag] ?? 0) > 0;

/** 불씨지기 전직 완료 (전직 퀘스트가 부름). 갈래 플래그도 같이 켜서 성장 창이 열림 */
export function completeEmber(s: SaveData) {
  if (s.cls !== 'warrior') return false;
  s.flags[EMBER.flag] = 1;
  s.flags[ADVANCE.flag] = 1;
  return true;
}

/**
 * 불씨베기가 일섬 자리를 대신하면 일섬에 올려 둔 레벨(Lv1 넘는 만큼)을 SP 로 돌려줌 (2026-12-05 유저).
 * 배울 때와 저장을 불러올 때 부름 (한 번 돌려주면 레벨 기록이 없어져 두 번 안 줌)
 */
export function refundIlseom(s: SaveData) {
  if (!isEmber(s) || !('ember_slash' in s.learned)) return;
  const id = CLASSES.warrior.skills[0], lv = s.skillLevels[id] ?? 1;
  if (lv <= 1) return;
  s.skillPts += lv - 1;
  delete s.skillLevels[id];
}

/** 테스트용 되돌리기 */
export function undoEmber(s: SaveData) {
  delete s.flags[EMBER.flag];
  delete s.flags[ADVANCE.flag];
}
