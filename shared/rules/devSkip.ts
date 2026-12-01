// 개발자용: 메인퀘스트 테스트 구간으로 바로 건너뛰기 (테스트용 기능 메뉴)
import { QUESTS, BD3_TARGETS } from '../data/quests';
import type { EquipSlot, ItemId } from '../data/items';
import type { SaveData } from '../sim/save';
import { addItem, equipTo } from './inventory';
import type { ActionResult } from './progress';

export type SkipTarget = 'birthdayStart' | 'birthdayDone';

/** 건너뛴 뒤 레벨 (기획서 6장 레벨 구간: 유산 끝 7 · 생일 준비 끝 9) */
const SKIP_LEVEL: Record<SkipTarget, number> = { birthdayStart: 7, birthdayDone: 9 };
const SKIP_POTION: ItemId[] = ['hp_m', 'mp_m'];
const SKIP_POTION_N = 20;
const SKIP_WEAPON = { warrior: 'golem_sword', mage: 'golem_staff', archer: 'golem_bow' } as const;
/** 퀘스트 클리어에 무리 없을 만큼만 */
const SKIP_GEAR = (cls: SaveData['cls']): [ItemId, EquipSlot][] => [[SKIP_WEAPON[cls], 'weapon'], ['slime_armor', 'top'], ['golem_gloves', 'gloves'], ['slime_ring', 'ring1']];

export function devSkip(s: SaveData, to: SkipTarget): ActionResult {
  const done = (id: string) => { s.quests[id] = { active: false, counts: [], done: true, doneAt: s.quests[id]?.doneAt ?? ++s.questSeq }; };
  const ids = to === 'birthdayDone' ? ['bd1', 'bd2', 'bd3', 'bd4'] : [];
  // 튜토리얼·마법공학의 유산(전 직업 갈래)은 다 끝냄, 생일 준비는 옵션대로 (bd_fw 는 선택이라 그대로)
  for (const q of QUESTS) if (/^(tu|mg)/.test(q.id) || ids.includes(q.id)) done(q.id);
  s.questPins = s.questPins.filter(id => s.quests[id]?.active);
  for (const f of ['tu_cer', 'tu_dorm', 'tu_joint', 'mg_stolen']) s.flags[f] = 1;
  if (to === 'birthdayDone') for (const t of BD3_TARGETS) s.flags[`bd3_${t}`] = 1;
  delete s.flags.c1_raid;
  // 적정 레벨까지 (스탯 포인트는 자동 분배 없이 쌓아 줌)
  const lv = SKIP_LEVEL[to];
  if (s.level < lv) { s.statPts += 3 * (lv - s.level); s.level = lv; s.exp = 0; }
  // 장비는 가방에 넣고 끼움
  for (const [id, slot] of SKIP_GEAR(s.cls)) {
    if (!addItem(s, id)) continue;
    const i = s.bag.findIndex(e => e?.id === id && e.uid !== undefined && !Object.values(s.equip).includes(e.uid));
    if (i >= 0) equipTo(s, i, slot);
  }
  for (const p of SKIP_POTION) addItem(s, p, SKIP_POTION_N);
  return { ok: true, msg: to === 'birthdayDone' ? `생일 준비 완료까지 건너뜀 (Lv ${s.level})` : `생일 준비 시작까지 건너뜀 (Lv ${s.level})`, statsChanged: true, fullHeal: true };
}
