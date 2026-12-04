// 1차 전직 상태 (data/job.ts)
import { ADVANCE } from '../data/advance';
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

/** 테스트용 되돌리기 */
export function undoEmber(s: SaveData) {
  delete s.flags[EMBER.flag];
  delete s.flags[ADVANCE.flag];
}
