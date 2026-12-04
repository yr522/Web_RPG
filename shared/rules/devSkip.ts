// 개발자용: 메인퀘스트 테스트 구간으로 바로 건너뛰기 (테스트용 기능 메뉴)
import { QUESTS, BD3_TARGETS } from '../data/quests';
import type { EquipSlot, ItemId } from '../data/items';
import type { SaveData } from '../sim/save';
import { addItem, countItem, equipTo } from './inventory';
import type { ActionResult } from './progress';

export type SkipTarget = 'birthdayStart' | 'birthdayDone' | 'chapter1Done';

/** 건너뛴 뒤 레벨 (기획서 6장 레벨 구간: 유산 끝 7 · 생일 준비 끝 9 · 1장 끝 20) */
const SKIP_LEVEL: Record<SkipTarget, number> = { birthdayStart: 7, birthdayDone: 9, chapter1Done: 20 };

/**
 * 메인스토리 1장 끝(Q17·엔딩 잔치까지)의 이야기 플래그 (2026-12-01, tests/story.test.ts 로 1장을 끝까지 진행한 저장에서 뽑음).
 * 컷신 토막 번호는 마지막 값. c1_tw 는 검사만 1
 */
const C1_DONE_FLAGS: Record<string, number> = {
  c1_rs: 4, c1_raid: 1, c1_s: 5, c1_stolen: 2, got_c1_goods1: 1, got_c1_goods2: 1, got_c1_goods3: 1, got_c1_goods4: 1, got_c1_goods5: 1,
  c1_lever: 1, c1_miners: 1, c1_hk: 1, c1_rm: 2, c1_dl: 1, c1_gt: 1, c1_disguise: 1, c1_br: 4, c1_bk: 2, c1_hole: 1, c1_sc: 3, c1_cv: 1,
  c1_se: 8, c1_veil: 1, c1_gone: 1, c1_cy: 1, c1_gv: 1, c1_ge: 1, c1_s1: 1, c1_s1f: 1, c1_sluice: 1, c1_s2: 1, c1_s2f: 1,
  got_c1_statue: 1, got_c1_book: 1, got_c1_fire: 1, c1_tc: 1, c1_p2: 2, c1_te: 4, c1_tw: 0, c1_twin: 0, c1_vl: 0, c1_kg: 2,
  c1_rt_smith: 1, c1_rt_fire: 1, c1_rt_book: 1, c1_mori_sub: 1, c1_hl: 2, c1_ed: 4, c1_party: 2,
};
/** 1장을 끝내면 가방에 남는 물건 (까마귀단 변장 치장·창고 열쇠·협력자 증표·무색 원석) */
const C1_DONE_ITEMS: [ItemId, number][] = [['colorless_ore', 5], ['crow_hood', 1], ['crow_uniform', 1], ['storage_key', 1], ['ross_badge', 1]];
const SKIP_POTION: ItemId[] = ['hp_m', 'mp_m'];
const SKIP_POTION_N = 20;
const SKIP_WEAPON = { warrior: 'golem_sword', mage: 'golem_staff', archer: 'golem_bow' } as const;
/** 퀘스트 클리어에 무리 없을 만큼만 */
const SKIP_GEAR = (cls: SaveData['cls']): [ItemId, EquipSlot][] => [[SKIP_WEAPON[cls], 'weapon'], ['slime_armor', 'top'], ['golem_gloves', 'gloves'], ['slime_ring', 'ring1']];

export function devSkip(s: SaveData, to: SkipTarget): ActionResult {
  const done = (id: string) => { s.quests[id] = { active: false, counts: [], done: true, doneAt: s.quests[id]?.doneAt ?? ++s.questSeq }; };
  const c1 = to === 'chapter1Done';
  const ids = to !== 'birthdayStart' ? ['bd1', 'bd2', 'bd3', 'bd4'] : [];
  // 튜토리얼·마법공학의 유산(전 직업 갈래)은 다 끝냄, 생일 준비는 옵션대로 (bd_fw 는 선택이라 그대로), 1장이면 c1 퀘스트 전부
  for (const q of QUESTS) if (/^(tu|mg)/.test(q.id) || ids.includes(q.id) || (c1 && q.id.startsWith('c1'))) done(q.id);
  for (const q of QUESTS) if (c1 && q.id.startsWith('c1') && s.quests[q.id]) s.quests[q.id]!.active = false;
  // [도움이 필요한 주민들]: 생일 준비 완료 = 세바스찬에게 보고만 남김 ([예] → 습격 컷신), 1장 끝 = 끝냄
  if (to === 'birthdayDone') s.quests.bd_help = { active: true, counts: [], at: ++s.questSeq };
  if (c1) done('bd_help');
  s.questPins = s.questPins.filter(id => s.quests[id]?.active);
  for (const f of ['tu_cer', 'tu_dorm', 'tu_joint', 'mg_stolen']) s.flags[f] = 1;
  if (to !== 'birthdayStart') for (const t of BD3_TARGETS) s.flags[`bd3_${t}`] = 1;
  if (c1) {
    Object.assign(s.flags, C1_DONE_FLAGS);
    if (s.cls === 'warrior') s.flags.c1_tw = 1;
    for (const [id, n] of C1_DONE_ITEMS) if (countItem(s, id) < n) addItem(s, id, n - countItem(s, id));
  } else delete s.flags.c1_raid;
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
  const name = { birthdayStart: '생일 준비 시작', birthdayDone: '생일 준비 완료', chapter1Done: '메인스토리 1장 끝' }[to];
  return { ok: true, msg: `${name}까지 건너뜀 (Lv ${s.level})`, statsChanged: true, fullHeal: true };
}
