// 메뉴에서 하는 행동들 (상점, 퀘스트, 수업, 스킬 배우기, 능력치).
// 화면은 SaveData 를 직접 고치지 않고 이 행동을 요청한다 → 나중에 서버가 같은 함수로 검사·처리.
import { CLASSES, SKILLS, SLOT_KEYS, MAX_SKILL_LEVEL, classActiveIds, classSkillIds, unlockLevel, expNeed, MAX_LEVEL, type SlotKey, type StatId } from '../data/classes';
import type { Element } from '../data/elements';
import { ELEMENTALIST, EMBER, isJobSkill, isJobZ, type JobDef } from '../data/job';
import { completeJob, jobOf, refundReplaced, undoJob } from './job';
import { COIN_SHOP, NPC_SHOPS, EQUIP_SLOTS, ITEMS, SHOP_ITEMS, itemDef, type EquipSlot, type ItemDef, type ItemId } from '../data/items';
import { BAG_FULL, hasWeapon, heldTool, addItem, canAdd, countItem, depositItem, equipTo, lookTo, unlook, moveItem, removeItem, sellItem, sortBag, takeBagEntry, toggleEquip, unequip, withdrawItem } from './inventory';
import { setTitle } from './achievements';
import { craftCollect, craftOrder } from './craft';
import { alchemyCollect, alchemyOrder } from './alchemy';
import { SMITH_SHOP } from '../data/craft';
import { QUESTS, questDef } from '../data/quests';
import { devSkip } from './devSkip';
import { enhance, optionUp, repair, reroll } from './gear';
import { acceptQuest, profQuests, questState, reportQuest, togglePin } from './quests';
import { applyEffect, findEffect, npcMark, pickTalk } from './story';
import { CUTSCENES } from '../data/cutscenes';
import { timeInfo } from '../sim/clock';
import type { SaveData } from '../sim/save';
import { isEyeColor, isFace } from '../data/looks';
import type { SubStatId } from '../data/substats';
import { subUp } from './substats';
import { MOUNTS, MOUNT_SHOP } from '../data/mounts';

export type MenuAction =
  | { type: 'buy'; item: ItemId; n: number }
  /** 매점에 팔기: 가방 index 칸에서 n 개 */
  | { type: 'sell'; index: number; n: number }
  | { type: 'questAccept'; id: string }
  | { type: 'questReport'; id: string }
  /** 퀘스트 핀 꽂기 / 빼기 */
  | { type: 'questPin'; id: string }
  | { type: 'learn'; skill: string; element: Element | null }
  | { type: 'attend'; skill: string }
  | { type: 'stat'; stat: StatId }
  /** 부스탯 1단계 올리기 */
  | { type: 'subStat'; stat: SubStatId }
  /** 레이싱 걸에게 탈것 사기 (한 번만) */
  | { type: 'mountBuy'; mount: string }
  | { type: 'useReset' }
  | { type: 'eat'; index: number; item: string }
  /** 스킬 포인트로 배운 스킬 레벨 +1 */
  | { type: 'skillUp'; skill: string }
  /** 스킬 키 등록: 스킬 창에서 끌어다 놓기 (다른 키에 있던 같은 스킬은 빠짐, 그 키에 있던 스킬은 밀려남) */
  | { type: 'bindSkill'; key: SlotKey; skill: string }
  /** 스킬 키 비우기 (스킬 창 키 칸 우클릭) */
  | { type: 'unbindKey'; key: SlotKey }
  /** 스킬 키끼리 옮기기 (둘 다 있으면 자리 바꿈) */
  | { type: 'swapKeys'; from: SlotKey; to: SlotKey }
  /** 가방 index 칸의 장비 끼기 / 벗기 */
  | { type: 'equip'; index: number }
  | { type: 'equipTo'; index: number; slot: EquipSlot }
  | { type: 'alchemy'; recipe: string; n: number }
  | { type: 'alchemyCollect' }
  | { type: 'coinBuy'; item: string }
  /** 대화 NPC 상점에서 골드로 1개 사기 (NPC_SHOPS) */
  | { type: 'npcBuy'; npc: string; item: string }
  | { type: 'unequip'; slot: EquipSlot }
  /** 치장 칸에 끼기 (Looks 탭에 끌어다 놓기) · 벗기 */
  | { type: 'lookTo'; index: number; slot: EquipSlot }
  | { type: 'unlook'; slot: EquipSlot }
  /** 가방 칸 옮기기 (물건이 있으면 자리 바꿈) */
  | { type: 'moveItem'; from: number; to: number }
  | { type: 'sortBag' }
  /** 개인 창고에 맡기기 (가방 index 칸) / 꺼내기 (창고 index 칸) */
  | { type: 'deposit'; index: number }
  | { type: 'withdraw'; index: number }
  /** 외형 바꾸기 (성형사): 얼굴 / 눈동자 색 */
  | { type: 'setLook'; face?: string; eyeColor?: string }
  /** 칭호 달기 (null = 떼기) */
  | { type: 'title'; id: string | null }
  /** 대장장이 제작: 맡기기 / 다 된 것 받기 / 형판 사기 */
  | { type: 'craftOrder'; recipe: string }
  | { type: 'craftCollect' }
  | { type: 'buyMold'; item: string; n: number }
  /** 대화 중 효과 (퀘스트 주기·보고, 플래그). 위치는 story.ts 의 findEffect 참고 */
  | { type: 'storyDo'; npc: string; talk: number; path: number[] }
  /** 컷신 안의 { do } 단계 (데이터에서 직접 찾음) */
  | { type: 'cutDo'; cut: string; step: number }
  /** 컷신 미니게임 결과 → 플래그 (이김 1, 짐 2) */
  | { type: 'cutGame'; cut: string; step: number; win: boolean }
  | { type: 'smithEnhance'; uid: number; protect: boolean }
  | { type: 'smithRepair'; uid: number }
  | { type: 'smithReroll'; uid: number }
  | { type: 'smithOptUp'; uid: number; slot: number }
  | { type: 'debug'; what: 'nextPhase' | 'levelUp' | 'gold' | 'resetStory' | 'devRing' | 'skipBirthdayStart' | 'skipBirthdayDone' | 'skipChapter1' | 'jobEmber' | 'jobElem' };

/** 보스전 중이라 막혔을 때 시스템 로그에 남기는 말 */
export const BOSS_LOCKED_MSG = '보스전 중에는 변경할 수 없어';
/** 보스전 중에는 안 되는 행동: 스킬 배우기·초기화·강화·키 바꾸기, 장비 끼기·벗기 (2026-12-05 유저, 장비 버리기는 LocalSession.dropBag) */
export const BOSS_LOCKED: ReadonlySet<MenuAction['type']> = new Set<MenuAction['type']>([
  'learn', 'useReset', 'skillUp', 'bindSkill', 'unbindKey', 'swapKeys', 'equip', 'equipTo', 'unequip',
]);

export interface ActionResult {
  ok: boolean;
  /** 화면에 띄울 말 */
  msg?: string;
  /** 큰 글씨 알림 */
  banner?: string;
  /** 능력치가 바뀌었으니 다시 계산해야 함 */
  statsChanged?: boolean;
  /** 레벨업해서 HP·MP 가득 */
  fullHeal?: boolean;
  /** 시스템 로그(화면 오른쪽 아래)에 남길 줄: 퀘스트 보상·NPC 에게 받은 물건 (2026-12-01) */
  logs?: { text: string; color?: string }[];
}

const fail = (msg: string): ActionResult => ({ ok: false, msg });
const Z_FIXED = 'Z는 기본 공격 자리야';

/** 배운 스킬인지. 전직 스킬은 그 전직 상태일 때만, 전직 패시브(불씨의 의지·오원소 공명)는 전직하면 바로 */
export function learned(s: SaveData, id: string) {
  if (!isJobSkill(id)) return id in s.learned;
  const job = jobOf(s);
  return !!job && job.skills.includes(id) && (job.granted.includes(id) || id in s.learned);
}
/** 내가 배울 수 있는 계열의 스킬 전부 (직업 + 전직) */
export const ownSkillIds = (s: SaveData) => [...classSkillIds(s.cls), ...(jobOf(s)?.skills ?? [])];
/** 전직 평타(불씨베기·프리마 볼트)를 배워서 Z 기본 공격이 바뀌었으면 그 스킬 */
export function jobZ(s: SaveData): string | null {
  const job = jobOf(s);
  return job && learned(s, job.z) ? job.z : null;
}
export const skillLevel = (s: SaveData, id: string) => s.skillLevels[id] ?? 1;

/**
 * 스킬 키에 지금 쓸 스킬. 배운 스킬이면 그 스킬,
 * 첫 직업 스킬 자리인데 아직 안 배웠으면 기본 공격, 그 밖에는 null
 */
export function keySkill(s: SaveData, key: SlotKey): string | null {
  const id = s.skillKeys[key];
  if (!id) return null;
  // Z(기본 공격): 채집 도구를 끼면 채집, 맞는 무기가 없으면 주먹질
  if (key === 'Z' && heldTool(s)) return 'gather';
  if (key === 'Z' && !hasWeapon(s)) return 'punch';
  const jz = key === 'Z' ? jobZ(s) : null;
  if (jz) return jz;
  if (learned(s, id)) return id;
  return id === CLASSES[s.cls].skills[0] ? 'basic' : null;
}

/** 이 스킬(기본 공격 포함)이 등록된 키 */
export function skillKeyOf(s: SaveData, skill: string): SlotKey | null {
  if (isJobZ(skill)) return 'Z';
  const id = skill === 'basic' ? CLASSES[s.cls].skills[0] : skill;
  return SLOT_KEYS.find(k => s.skillKeys[k] === id) ?? null;
}

/** 패시브 레벨 (안 배웠으면 0) */
export const passiveLv = (s: SaveData, id: string) => (learned(s, id) ? skillLevel(s, id) : 0);

/** 다음에 배울 기본 스킬 순번 (0~3), 다 배웠으면 -1 */
export function nextToLearn(s: SaveData) {
  return CLASSES[s.cls].skills.findIndex(id => !learned(s, id));
}

/** 지금 배울 수 있는 스킬 (기본 스킬은 순서대로, 힌트 스킬·패시브는 레벨만 되면) */
export function learnable(s: SaveData): string[] {
  const basics = CLASSES[s.cls].skills, ni = nextToLearn(s);
  return ownSkillIds(s).filter(id => {
    if (learned(s, id) || s.level < unlockLevel(s.cls, id)) return false;
    const bi = basics.indexOf(id);
    return bi < 0 || bi === ni;
  });
}

/** 아직 레벨이 안 돼서 못 배우는 스킬 중 가장 먼저 열리는 것 */
export function nextLocked(s: SaveData): string | null {
  let best: string | null = null;
  for (const id of ownSkillIds(s)) {
    if (learned(s, id) || s.level >= unlockLevel(s.cls, id)) continue;
    if (!best || unlockLevel(s.cls, id) < unlockLevel(s.cls, best)) best = id;
  }
  return best;
}

export function gainExp(s: SaveData, n: number): ActionResult {
  // 최대 레벨(이상)이면 경험치가 안 쌓임 (15 이상 예전 캐릭터도)
  if (s.level >= MAX_LEVEL) return { ok: true };
  s.exp += n;
  let ups = 0;
  while (s.level < MAX_LEVEL && s.exp >= expNeed(s.level)) {
    s.exp -= expNeed(s.level);
    s.level++;
    s.statPts += 3;
    ups++;
  }
  if (s.level >= MAX_LEVEL) s.exp = 0;
  if (!ups) return { ok: true, msg: `+${n} EXP` };
  const opened = ownSkillIds(s).filter(id => !learned(s, id) && unlockLevel(s.cls, id) === s.level);
  const unlock = opened.length ? ` · 새 스킬 해금: ${opened.map(id => SKILLS[id].name).join(', ')}` : '';
  return { ok: true, msg: `+${n} EXP`, banner: `레벨 업 Lv ${s.level}${unlock}`, statsChanged: true, fullHeal: true };
}

/** 교수님 머리 위 "!" : 배울 스킬, 받을·보고할 퀘스트, 들을 수업이 있음 */
export function professorHasNews(s: SaveData, nowMs: number) {
  if (learnable(s).length) return true;
  for (const q of profQuests(s)) {
    const st = questState(s, q.id);
    if (st === 'none' || st === 'ready') return true;
  }
  // 이야기 대사 (보고 받을 퀘스트 등)
  if ((pickTalk(s, 'prof', nowMs)?.talk ?? -1) >= 0) return true;
  return canAttend(s, nowMs) === null;
}

/** 교수님 머리 위 퀘스트 말풍선: '?' = 보고할 퀘스트, '!' = 받을 퀘스트·배울 스킬·들을 수업 등 할 일, null = 없음 */
export function professorMark(s: SaveData, nowMs: number): '!' | '?' | null {
  if (profQuests(s).some(q => questState(s, q.id) === 'ready')) return '?';
  const talk = npcMark(s, 'prof', nowMs);
  if (talk === '?') return '?';
  return professorHasNews(s, nowMs) ? '!' : null;
}

/** 레벨을 올릴 수 있는 스킬인지 (고정 패시브, 불씨베기로 대체된 일섬은 안 됨) */
export const canLevel = (s: SaveData, id: string) => !SKILLS[id].fixed && !(jobZ(s) && id === jobOf(s)?.replaces);
/** 수업·SP 로 레벨을 올릴 수 있는 배운 스킬 */
export const trainable = (s: SaveData) => ownSkillIds(s).filter(id => learned(s, id) && canLevel(s, id));

/** 지금 수업을 들을 수 있으면 null, 아니면 이유 */
export function canAttend(s: SaveData, nowMs: number): string | null {
  const ti = timeInfo(nowMs);
  const list = trainable(s);
  if (ti.phase !== 0) return 'notMorning';
  if (s.attendedCycle === ti.cycle) return 'done';
  if (!list.length) return 'noSkill';
  if (list.every(id => skillLevel(s, id) >= MAX_SKILL_LEVEL)) return 'allMaster';
  return null;
}

export function applyAction(s: SaveData, a: MenuAction, nowMs: number, rng: () => number = Math.random): ActionResult {
  switch (a.type) {
    case 'buy': {
      const it: ItemDef | undefined = SHOP_ITEMS.includes(a.item) ? ITEMS[a.item] : undefined;
      if (!it?.price || !it.bulk?.includes(a.n)) return fail('살 수 없는 물건이야');
      const cost = it.price * a.n;
      if (s.gold < cost) return fail('골드가 부족해');
      if (!canAdd(s, a.item, a.n)) return fail(BAG_FULL);
      s.gold -= cost;
      addItem(s, a.item, a.n);
      return { ok: true, msg: `${it.icon} ${it.name} ${a.n}개 구매` };
    }
    case 'coinBuy': {
      const c = COIN_SHOP.find(o => o.item === a.item);
      if (!c) return fail('살 수 없는 물건이야');
      if (countItem(s, c.coin) < c.price) return fail(`${itemDef(c.coin)?.name ?? c.coin}이(가) 모자라`);
      if (!canAdd(s, c.item, 1)) return fail(BAG_FULL);
      removeItem(s, c.coin, c.price);
      addItem(s, c.item, 1);
      return { ok: true, msg: `${itemDef(c.item)?.name ?? c.item} 구매` };
    }
    case 'npcBuy': {
      const it = NPC_SHOPS[a.npc]?.includes(a.item as ItemId) ? itemDef(a.item) : undefined;
      if (!it?.price) return fail('살 수 없는 물건이야');
      if (s.gold < it.price) return fail('골드가 부족해');
      if (!canAdd(s, a.item, 1)) return fail(BAG_FULL);
      s.gold -= it.price;
      addItem(s, a.item, 1);
      return { ok: true, msg: `${it.name} 구매` };
    }
    case 'sell': {
      const r = sellItem(s, a.index, a.n);
      return typeof r === 'string' ? fail(r) : { ok: true, msg: `+${r.gold} G` };
    }
    case 'questAccept': {
      // 메뉴로 받는 건 교수님 퀘스트만 (이야기 퀘스트는 대사로)
      if (questDef(a.id)?.giver !== 'prof') return fail('없는 퀘스트야');
      return acceptQuest(s, a.id);
    }
    case 'questReport': {
      if (questDef(a.id)?.giver !== 'prof') return fail('없는 퀘스트야');
      return reportQuest(s, a.id);
    }
    case 'questPin': return togglePin(s, a.id);
    case 'learn': {
      const cls = CLASSES[s.cls], i = cls.skills.indexOf(a.skill);
      if (!ownSkillIds(s).includes(a.skill)) return fail('우리 학과 스킬이 아니야');
      if (learned(s, a.skill)) return fail('이미 배운 스킬이야');
      if (i >= 0 && i !== nextToLearn(s)) return fail('스킬은 순서대로 배워야 해');
      const need = unlockLevel(s.cls, a.skill);
      if (s.level < need) return fail(`Lv ${need}에 배울 수 있어`);
      const sk = SKILLS[a.skill];
      if (sk.elements.length ? !a.element || !sk.elements.includes(a.element) : a.element !== null) return fail('원소를 골라줘');
      s.learned[a.skill] = a.element;
      s.skillLevels[a.skill] ??= 1;
      if (isJobZ(a.skill)) refundReplaced(s);
      // 힌트 스킬: 비어 있는 첫 키에 등록 (기본 스킬은 처음부터 Z A S D 에 있음)
      if (i < 0 && !sk.passive && !skillKeyOf(s, a.skill)) {
        const k = SLOT_KEYS.find(k => !s.skillKeys[k]);
        if (k) s.skillKeys[k] = a.skill;
      }
      return { ok: true, banner: `${sk.name} 습득`, statsChanged: sk.passive };
    }
    case 'attend': {
      const why = canAttend(s, nowMs);
      if (why) return fail('지금은 수업을 들을 수 없어');
      if (!learned(s, a.skill) || !canLevel(s, a.skill)) return fail('배운 스킬이 아니야');
      const lv = skillLevel(s, a.skill);
      if (lv >= MAX_SKILL_LEVEL) return fail('이미 마스터한 스킬이야');
      s.skillLevels[a.skill] = lv + 1;
      s.attendedCycle = timeInfo(nowMs).cycle;
      return { ok: true, statsChanged: SKILLS[a.skill].passive, banner: `${SKILLS[a.skill].name} Lv ${lv + 1}${lv + 1 >= MAX_SKILL_LEVEL ? ' (마스터)' : ''}` };
    }
    case 'skillUp': {
      if (s.skillPts <= 0) return fail('스킬 포인트가 없어');
      if (!learned(s, a.skill) || !canLevel(s, a.skill)) return fail('배운 스킬이 아니야');
      const lv = skillLevel(s, a.skill);
      if (lv >= MAX_SKILL_LEVEL) return fail('이미 마스터한 스킬이야');
      s.skillPts--;
      s.skillLevels[a.skill] = lv + 1;
      return { ok: true, statsChanged: SKILLS[a.skill].passive };
    }
    case 'bindSkill': {
      const mine = classActiveIds(s.cls).includes(a.skill) || (!!jobOf(s)?.skills.includes(a.skill) && !SKILLS[a.skill].passive);
      if (!SLOT_KEYS.includes(a.key) || !mine) return fail('등록할 수 없어');
      if (a.key === 'Z' || a.skill === CLASSES[s.cls].skills[0] || isJobZ(a.skill)) return fail(Z_FIXED);
      if (!learned(s, a.skill)) return fail('배운 스킬만 등록할 수 있어');
      for (const k of SLOT_KEYS) if (s.skillKeys[k] === a.skill) delete s.skillKeys[k];
      s.skillKeys[a.key] = a.skill;
      return { ok: true };
    }
    case 'unbindKey': {
      if (!SLOT_KEYS.includes(a.key)) return fail('없는 키야');
      if (a.key === 'Z') return fail(Z_FIXED);
      delete s.skillKeys[a.key];
      return { ok: true };
    }
    case 'swapKeys': {
      if (!SLOT_KEYS.includes(a.from) || !SLOT_KEYS.includes(a.to)) return fail('없는 키야');
      if (a.from === 'Z' || a.to === 'Z') return fail(Z_FIXED);
      const f = s.skillKeys[a.from], t = s.skillKeys[a.to];
      if (t) s.skillKeys[a.from] = t; else delete s.skillKeys[a.from];
      if (f) s.skillKeys[a.to] = f; else delete s.skillKeys[a.to];
      return { ok: true };
    }
    case 'stat': {
      if (s.statPts <= 0) return fail('남은 포인트가 없어');
      s.statPts--;
      s.stats[a.stat]++;
      return { ok: true, statsChanged: true };
    }
    case 'subStat': {
      const why = subUp(s, a.stat);
      return why ? fail(why) : { ok: true, statsChanged: true };
    }
    case 'mountBuy': {
      const m = MOUNT_SHOP.includes(a.mount) ? MOUNTS[a.mount] : undefined;
      if (!m) return fail('살 수 없는 탈것이야');
      if (s.mounts.includes(a.mount)) return fail('이미 가진 탈것이야');
      if (s.gold < m.price) return fail('골드가 부족해');
      s.gold -= m.price;
      s.mounts.push(a.mount);
      s.mountPick ??= a.mount;
      return { ok: true, banner: `${m.name} 구매` };
    }
    case 'eat': {
      if (s.bag[a.index]?.id !== a.item || !itemDef(a.item)?.food || !takeBagEntry(s, a.index, 1)) return fail('먹을 수 없는 물건이야');
      return { ok: true };
    }
    case 'useReset': {
      if (!removeItem(s, 'reset')) return fail('초기화 주문서가 없어');
      // 수업으로 올린 레벨(Lv1 넘는 만큼)은 스킬 포인트로 돌려받음. 전직 스킬(배운 것·레벨)은 그대로
      for (const [id, lv] of Object.entries(s.skillLevels)) {
        if (isJobSkill(id)) continue;
        s.skillPts += Math.max(0, lv - 1);
        delete s.skillLevels[id];
      }
      for (const id of Object.keys(s.learned)) if (!isJobSkill(id)) delete s.learned[id];
      return { ok: true, statsChanged: true, banner: '스킬트리 초기화. 교수님께 다시 배우자' };
    }
    case 'equip': {
      const why = toggleEquip(s, a.index);
      return why ? fail(why) : { ok: true, statsChanged: true };
    }
    case 'alchemy': return alchemyOrder(s, a.recipe, a.n, nowMs);
    case 'alchemyCollect': return alchemyCollect(s, nowMs);
    case 'equipTo': {
      if (!(a.slot in EQUIP_SLOTS)) return { ok: false };
      const why = equipTo(s, a.index, a.slot);
      return why === null ? { ok: true, statsChanged: true } : why ? fail(why) : { ok: false };
    }
    case 'lookTo': {
      if (!(a.slot in EQUIP_SLOTS)) return { ok: false };
      const why = lookTo(s, a.index, a.slot);
      return why === null ? { ok: true } : why ? fail(why) : { ok: false };
    }
    case 'unlook': {
      if (!(a.slot in EQUIP_SLOTS)) return { ok: false };
      const why = unlook(s, a.slot);
      return why ? fail(why) : { ok: true };
    }
    case 'unequip': {
      const why = unequip(s, a.slot);
      return why ? fail(why) : { ok: true, statsChanged: true };
    }
    case 'moveItem': {
      const why = moveItem(s, a.from, a.to);
      return why ? fail(why) : { ok: true };
    }
    case 'sortBag': {
      sortBag(s);
      return { ok: true };
    }
    case 'deposit': return depositItem(s, s.storage, a.index);
    case 'withdraw': return withdrawItem(s, s.storage, a.index);
    case 'title': return setTitle(s, a.id);
    case 'setLook': {
      if (a.face !== undefined && !isFace(a.face)) return { ok: false };
      if (a.eyeColor !== undefined && !isEyeColor(a.eyeColor)) return { ok: false };
      if (a.face !== undefined) s.face = a.face;
      if (a.eyeColor !== undefined) s.eyeColor = a.eyeColor;
      return { ok: true };
    }
    case 'craftOrder': return craftOrder(s, a.recipe, Date.now());
    case 'craftCollect': return craftCollect(s, Date.now());
    case 'buyMold': {
      const d = itemDef(a.item);
      if (!SMITH_SHOP.includes(a.item) || !d?.price || a.n < 1) return fail('없는 물건이야');
      if (s.gold < d.price * a.n) return fail('골드가 부족해');
      if (!canAdd(s, a.item, a.n)) return fail(BAG_FULL);
      s.gold -= d.price * a.n;
      addItem(s, a.item, a.n);
      return { ok: true, msg: `${d.name} ×${a.n}` };
    }
    case 'storyDo': {
      const e = findEffect(a.npc, a.talk, a.path);
      return e ? applyEffect(s, e) : fail('없는 대사야');
    }
    case 'cutDo': {
      const st = CUTSCENES[a.cut]?.[a.step];
      return st && 'do' in st ? applyEffect(s, st.do) : fail('없는 컷신이야');
    }
    case 'cutGame': {
      const st = CUTSCENES[a.cut]?.[a.step];
      if (!st || !('game' in st)) return fail('없는 컷신이야');
      s.flags[st.game.flag] = a.win ? 1 : 2;
      return { ok: true };
    }
    case 'smithEnhance': return enhance(s, a.uid, a.protect, rng);
    case 'smithRepair': return repair(s, a.uid);
    case 'smithReroll': return reroll(s, a.uid, rng);
    case 'smithOptUp': return optionUp(s, a.uid, a.slot);
    case 'debug': {
      if (a.what === 'resetStory') {
        // 이야기 테스트 처음부터 (플래그 + 이야기 퀘스트)
        s.flags = {};
        for (const q of QUESTS) if (q.giver !== 'prof') delete s.quests[q.id];
        s.questPins = s.questPins.filter(id => s.quests[id]?.active);
        return { ok: true, msg: '이야기 초기화' };
      }
      if (a.what === 'skipBirthdayStart') return devSkip(s, 'birthdayStart');
      if (a.what === 'skipBirthdayDone') return devSkip(s, 'birthdayDone');
      if (a.what === 'skipChapter1') return devSkip(s, 'chapter1Done');
      if (a.what === 'nextPhase') { s.timeOffset += timeInfo(nowMs).remain + 50; return { ok: true }; }
      if (a.what === 'devRing') return addItem(s, 'dev_ring') ? { ok: true, msg: '개발자의 반지' } : fail(BAG_FULL);
      if (a.what === 'gold') { s.gold += 1000; return { ok: true, msg: '+1000 G' }; }
      if (a.what === 'jobEmber' || a.what === 'jobElem') {
        const job: JobDef = a.what === 'jobEmber' ? EMBER : ELEMENTALIST;
        if (jobOf(s) === job) { undoJob(s, job); return { ok: true, msg: `${job.name} 해제`, statsChanged: true }; }
        return completeJob(s, job) ? { ok: true, msg: `${job.name} 전직`, statsChanged: true } : fail(`${CLASSES[job.cls].name}만 가능`);
      }
      // 최대 레벨을 넘어서도 올라감 (테스트용, 스탯 포인트 정상 지급)
      if (s.level >= MAX_LEVEL) { s.level++; s.exp = 0; s.statPts += 3; return { ok: true, banner: `레벨 업 Lv ${s.level}`, statsChanged: true, fullHeal: true }; }
      return gainExp(s, expNeed(s.level) - s.exp);
    }
  }
}
