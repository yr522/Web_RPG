// 1차 전직 상태 (data/job.ts)
import { ELEMENTALIST, EMBER, JOBS, type JobDef } from '../data/job';
import type { SaveData } from '../sim/save';

/** 지금 전직한 직업 (없으면 null) */
export const jobOf = (s: SaveData): JobDef | null => JOBS.find(j => j.cls === s.cls && (s.flags[j.flag] ?? 0) > 0) ?? null;

/** 불씨지기 전직을 마쳤는지 */
export const isEmber = (s: SaveData) => jobOf(s) === EMBER;
/** 엘리멘탈리스트 전직을 마쳤는지 */
export const isElem = (s: SaveData) => jobOf(s) === ELEMENTALIST;

/** 전직 완료 (전직 퀘스트가 부름) */
export function completeJob(s: SaveData, job: JobDef) {
  if (s.cls !== job.cls) return false;
  s.flags[job.flag] = 1;
  return true;
}
export const completeEmber = (s: SaveData) => completeJob(s, EMBER);

/**
 * 전직 평타(불씨베기·프리마 볼트)가 기본 스킬 자리를 대신하면 그 스킬에 올려 둔 레벨(Lv1 넘는 만큼)을 SP 로 돌려줌 (2026-12-05 유저).
 * 배울 때와 저장을 불러올 때 부름 (한 번 돌려주면 레벨 기록이 없어져 두 번 안 줌)
 */
export function refundReplaced(s: SaveData) {
  const job = jobOf(s);
  if (!job || !(job.z in s.learned)) return;
  const lv = s.skillLevels[job.replaces] ?? 1;
  if (lv <= 1) return;
  s.skillPts += lv - 1;
  delete s.skillLevels[job.replaces];
}

/** 테스트용 되돌리기 */
export function undoJob(s: SaveData, job: JobDef) {
  delete s.flags[job.flag];
}
