// 저장 데이터 형태 + 능력치 계산 (기획서 5장 공식)
import { curveAtkBonus, hpScale } from '../data/curve';
import { CLASSES, INT_REGEN, PASSIVE, classActiveIds, CREATE_STAT_POINTS, DEFAULT_NAME, NAME_MAX, SLOT_KEYS, START_STAT, type ClassId, type SlotKey, type StatId } from '../data/classes';
import type { Element } from '../data/elements';
import { JOBS } from '../data/job';
import { jobOf, refundReplaced } from '../rules/job';
import type { MapId } from '../data/maps';
import { START_ITEMS, START_LOOKS, START_WEAPON, canWear, itemDef, lookFits, type EquipSlot } from '../data/items';
import { questDef } from '../data/quests';
import { recipeDef } from '../data/craft';
import { alchemyRecipe } from '../data/alchemy';
import type { QuestSave } from '../rules/quests';
import { SUB, SUB_STATS, type SubStatId } from '../data/substats';
import { MOUNTS } from '../data/mounts';
import { addItem, emptyBag, emptyStorage, equipBonus, migrateBag, totalStats, type Bag } from '../rules/inventory';

export type Gender = 'M' | 'F';

/** 저장 형태 번호. 저장 형태가 바뀌면 올리고 MIGRATIONS 에 바꾸는 방법을 적는다 */
export const SAVE_VERSION = 2;

export interface SaveData {
  version: number;
  name: string;
  cls: ClassId;
  gender: Gender;
  level: number;
  exp: number;
  gold: number;
  stats: Record<StatId, number>;
  statPts: number;
  /** 부스탯 단계 (안 올린 건 없음, 포인트는 레벨로 계산 rules/substats.ts) */
  sub: Partial<Record<SubStatId, number>>;
  /** 산 탈것 (mounts.ts id) */
  mounts: string[];
  /** 지금 타고 있는 탈것 (null = 안 탐). 맵을 옮겨도 그대로 */
  riding: string | null;
  /** V 키로 탈 탈것 (마지막으로 탄 것) */
  mountPick: string | null;
  /** 엘리멘탈리스트 평타 원소 순번 (EL_ORDER, 맵을 옮겨도 그대로). 없으면 불 */
  elemIdx?: number;
  /** 배운 스킬 → 고른 원소 (원소 없는 스킬은 null) */
  learned: Record<string, Element | null>;
  skillLevels: Record<string, number>;
  /** 스킬 포인트: 스킬 초기화 주문서를 쓰면 수업으로 올린 레벨(Lv1 넘는 만큼)이 돌아옴. 스킬 창에서 배운 스킬에 찍는다 */
  skillPts: number;
  /** 스킬 키에 등록한 스킬 (키 → 직업 스킬 id) */
  skillKeys: Partial<Record<SlotKey, string>>;
  /** 가방 (BAG_SIZE 칸, 빈 칸 = null) */
  bag: Bag;
  /** 장비 칸 → 끼고 있는 가방 장비의 uid (장비는 껴도 가방에 남아 있다) */
  equip: Partial<Record<EquipSlot, number>>;
  /** 치장 칸 → 끼고 있는 가방 치장의 uid (Looks 탭, 장비와 따로) */
  looks: Partial<Record<EquipSlot, number>>;
  /** 다음에 새로 얻는 장비에 붙일 번호 */
  nextUid: number;
  /** 얼굴 (없으면 직업 기본, looks.ts) · 눈동자 색 (없으면 그림 그대로) */
  face?: string;
  eyeColor?: string;
  map: MapId;
  /**
   * 지금 재생 중인 컷신: 시작한 맵·자리(y = 발 높이)와 시작할 때의 저장 상태(before). 끝나면 지워짐 →
   * 남아 있으면 도중에 끈 것이라 before 로 되돌리고 처음부터 다시 (중간에 받은 물건·선 플래그가 겹치지 않게)
   */
  cutscene?: { id: string; map: MapId; x: number; y: number; before: string };
  /** 퀘스트 상태. done = 한 번이라도 끝냄 */
  quests: Record<string, QuestSave>;
  /** 핀 꽂은 퀘스트 (꽂은 순서, 최대 QUEST_PIN_MAX) */
  questPins: string[];
  /** 퀘스트를 받거나 끝낼 때마다 1씩 오르는 번호 (받은 순서·끝낸 순서 정렬용) */
  questSeq: number;
  /** 이야기 진행 플래그 (이름 → 숫자). 대사 조건·효과에서 씀 */
  flags: Record<string, number>;
  /** 마지막으로 수업을 들은 날 (낮밤 주기 번호) */
  attendedCycle: number;
  /** 테스트용 시간 당기기 (ms) */
  timeOffset: number;
  kills: number;
  /** 몬스터 종류별 잡은 수 (도감) */
  mobKills: Partial<Record<string, number>>;
  /** 달성한 업적 id (달성한 순서) */
  achievements: string[];
  /** 달고 있는 칭호 (업적 id, 없으면 null) */
  title: string | null;
  /** 개인 창고 (STORAGE_SIZE 칸) */
  storage: Bag;
  /** 대장장이 제작 대기열 (레시피 id 차례대로) · 맨 앞 것을 만들기 시작한 시간 (실제 시간 ms) */
  craft: { queue: string[]; t0: number };
  /** 연금술 대기열: 칸마다 레시피·개수·끝나는 시각(ms) */
  alchemy: { queue: { r: string; n: number; end: number }[] };
  /** 오늘 날짜 (일일 퀘스트용, 내 컴퓨터 날짜. 화면이 매 순간 맞춰 줌) */
  dailyDay: string;
}

/** 처음 스킬 키: Z A S D 에 직업 스킬 4개를 순서대로 */
export function defaultSkillKeys(cls: ClassId): Partial<Record<SlotKey, string>> {
  const out: Partial<Record<SlotKey, string>> = {};
  CLASSES[cls].skills.forEach((id, i) => { out[SLOT_KEYS[i]] = id; });
  return out;
}

export function newSave(name: string, cls: ClassId, gender: Gender): SaveData {
  const s: SaveData = {
    version: SAVE_VERSION, name, cls, gender, level: 1, exp: 0, gold: 0,
    stats: { str: START_STAT, dex: START_STAT, int: START_STAT }, statPts: 0, sub: {}, mounts: [], riding: null, mountPick: null,
    learned: {}, skillLevels: {}, skillPts: 0, skillKeys: defaultSkillKeys(cls),
    bag: emptyBag(), equip: {}, looks: {}, nextUid: 1,
    // 2026-11-25: 새 캐릭터는 학교 홀에서 시작 (튜토리얼 입학식)
    map: 'school_hall',
    quests: {}, questPins: [], questSeq: 0, flags: {}, attendedCycle: -1, timeOffset: 0, kills: 0,
    mobKills: {}, achievements: [], title: null, storage: emptyStorage(), dailyDay: '', craft: { queue: [], t0: 0 }, alchemy: { queue: [] },
  };
  for (const it of START_ITEMS) addItem(s, it.id, it.n);
  giveStartWeapon(s);
  giveStartLooks(s);
  return s;
}

/** 처음 무기를 가방에 넣고 낌 (무기 칸이 비어 있을 때만 낌). 한 캐릭터에 한 번만 (플래그) */
function giveStartWeapon(s: SaveData) {
  if (s.flags[START_WEAPON_FLAG]) return;
  // 가방이 가득이면 다음에 불러올 때 다시
  if (!addItem(s, START_WEAPON[s.cls])) return;
  s.flags[START_WEAPON_FLAG] = 1;
  if (s.equip.weapon === undefined) s.equip.weapon = s.nextUid - 1;
}
const START_WEAPON_FLAG = 'start_weapon';

/** 직업 처음 치장을 가방에 넣고 그 부위 치장 칸이 비어 있으면 낌. 한 캐릭터에 한 번만 (플래그) */
function giveStartLooks(s: SaveData) {
  const ids = START_LOOKS[s.cls];
  if (!ids || s.flags[START_LOOKS_FLAG]) return;
  // 가방에 자리가 모자라면 다음에 불러올 때 다시
  if (s.bag.filter(b => !b).length < ids.length) return;
  for (const id of ids) {
    if (!addItem(s, id)) return;
    const part = itemDef(id)?.look;
    if (part && part !== 'ring' && s.looks[part] === undefined) s.looks[part] = s.nextUid - 1;
  }
  s.flags[START_LOOKS_FLAG] = 1;
}
const START_LOOKS_FLAG = 'start_looks';

/**
 * 캐릭터 생성 화면에서 만든 캐릭터. add = 생성 때 나눠 준 능력치 포인트.
 * 잘못된 값은 고쳐서 받는다 (나중에 서버도 같은 함수로 검사).
 */
export function createSave(name: string, cls: ClassId, gender: Gender, add: Record<StatId, number>): SaveData {
  const s = newSave(name.trim().slice(0, NAME_MAX) || DEFAULT_NAME, CLASSES[cls] ? cls : 'warrior', gender === 'F' ? 'F' : 'M');
  let left = CREATE_STAT_POINTS;
  for (const k of ['str', 'dex', 'int'] as StatId[]) {
    const n = Math.max(0, Math.min(left, Math.floor(add[k] || 0)));
    s.stats[k] += n;
    left -= n;
  }
  s.statPts = left;
  return s;
}

/**
 * 저장 형태 바꾸기: MIGRATIONS[n] = n 번 형태 → n+1 번 형태.
 * 예전 저장 데이터는 불러올 때 지금 형태까지 차례로 바꾼다.
 */
type OldSave = Record<string, unknown> & { version?: number };
const MIGRATIONS: Record<number, (s: OldSave) => void> = {
  // 1 → 2: 퀘스트 목표가 여러 개가 됨 (count → counts)
  1: s => {
    const qs = (s.quests ?? {}) as Record<string, { active: boolean; count?: number; done?: boolean }>;
    for (const st of Object.values(qs)) {
      (st as unknown as QuestSave).counts = [st.count ?? 0];
      delete st.count;
    }
  },
};

/** 예전 저장 데이터를 지금 형태로 바꾸고, 빠진 항목은 기본값으로 채우고, 이제 없는 퀘스트·물건은 지운다 */
export function normalizeSave(raw: SaveData): SaveData {
  const old = raw as unknown as OldSave;
  for (let v = old.version ?? 1; v < SAVE_VERSION; v++) MIGRATIONS[v]?.(old);
  const s = old as unknown as SaveData;
  const d = newSave(s.name, s.cls, s.gender);
  const out: SaveData = { ...d, ...s, version: SAVE_VERSION, stats: { ...d.stats, ...s.stats }, sub: { ...s.sub }, mounts: [...(s.mounts ?? [])], equip: { ...s.equip }, looks: { ...s.looks }, skillKeys: { ...(s.skillKeys ?? d.skillKeys) }, quests: { ...s.quests }, questPins: [...(s.questPins ?? [])] };
  // 예전 소지품 { hp, mp, reset } → 가방, 예전 가방·장비 형태 → 지금 형태
  const inv = (s as unknown as { inventory?: Record<string, number> }).inventory;
  if (!s.bag) out.bag = inv ? [] : d.bag;
  migrateBag(out, inv);
  delete (out as unknown as { inventory?: unknown }).inventory;
  // 없앤 것: 전직 성장 노력치, 예전 Lv 15 전직 갈래 플래그 (2026-12-05)
  delete (out as unknown as { growth?: unknown }).growth;
  if (out.flags?.adv_line !== undefined) { out.flags = { ...out.flags }; delete out.flags.adv_line; }
  cleanSave(out);
  return out;
}

/** 데이터에서 지운 퀘스트·물건이 저장에 남아 있으면 정리 (테스트 퀘스트·장비를 지워도 저장이 안 깨지게) */
function cleanSave(s: SaveData) {
  for (const [id, st] of Object.entries(s.quests)) {
    const q = questDef(id);
    if (!q) { delete s.quests[id]; continue; }
    // 목표 수가 바뀌었으면 숫자 칸을 맞춤
    st.counts = q.goals.map((_, i) => st.counts?.[i] ?? 0);
  }
  s.questPins = s.questPins.filter(id => s.quests[id]?.active);
  // 다른 직업 스킬·없는 스킬이 키에 있으면 빼기
  const usable = [...classActiveIds(s.cls), ...JOBS.filter(j => j.cls === s.cls).flatMap(j => j.skills.filter(id => id !== j.z))];
  for (const [k, id] of Object.entries(s.skillKeys) as [SlotKey, string][]) if (!usable.includes(id)) delete s.skillKeys[k];
  // 이미 전직 평타를 배운 저장: 대신한 스킬 SP 돌려주기
  refundReplaced(s);
  // Z 는 기본 공격 자리로 고정 (2026-11-22): 첫 직업 스킬은 Z 에만
  const first = CLASSES[s.cls].skills[0];
  for (const k of SLOT_KEYS) if (k !== 'Z' && s.skillKeys[k] === first) delete s.skillKeys[k];
  s.skillKeys.Z = first;
  s.bag = s.bag.map(e => (e && itemDef(e.id) && e.n > 0 ? e : null));
  s.storage = emptyStorage().map((_, i) => { const e = s.storage?.[i]; return e && itemDef(e.id) && e.n > 0 ? e : null; });
  s.mobKills = { ...s.mobKills };
  s.achievements = [...(s.achievements ?? [])];
  s.craft = { queue: (s.craft?.queue ?? []).filter(id => recipeDef(id)), t0: s.craft?.t0 ?? 0 };
  s.alchemy = { queue: (s.alchemy?.queue ?? []).filter(q => alchemyRecipe(q.r) && q.n > 0 && typeof q.end === 'number').map(q => ({ r: q.r, n: q.n, end: q.end })) };
  for (const [slot, uid] of Object.entries(s.equip) as [EquipSlot, number][]) {
    // 없어졌거나 이 직업이 못 끼는 장비는 벗김
    const e = s.bag.find(e => e?.uid === uid);
    if (!e || !canWear(itemDef(e.id), s.cls)) delete s.equip[slot];
  }
  for (const [slot, uid] of Object.entries(s.looks) as [EquipSlot, number][]) {
    const e = s.bag.find(e => e?.uid === uid), d = e && itemDef(e.id);
    if (!d?.look || lookFits(d.look, slot) === false) delete s.looks[slot];
  }
  // 없어진 탈것은 빼기
  s.mounts = s.mounts.filter(id => MOUNTS[id]);
  if (s.riding && !s.mounts.includes(s.riding)) s.riding = null;
  if (s.mountPick && !s.mounts.includes(s.mountPick)) s.mountPick = null;
  for (const k of Object.keys(s.sub) as SubStatId[]) {
    const v = s.sub[k];
    if (!SUB_STATS[k] || typeof v !== 'number' || v <= 0) delete s.sub[k];
    else s.sub[k] = Math.min(SUB.maxStep, Math.floor(v));
  }
  // 예전 캐릭터: 처음 무기를 아직 못 받았으면 줌 (2026-11-22)
  giveStartWeapon(s);
  giveStartLooks(s);
}

/** 패시브 레벨 (안 배웠으면 0). rules/progress 를 부르면 순환이라 여기 따로 */
const plv = (s: SaveData, id: string) => (id in s.learned ? s.skillLevels[id] ?? 1 : 0);

export interface DerivedStats {
  maxHp: number; maxMp: number; regen: number; speed: number; atk: number; def: number;
  /** 주먹질 공격력 (주 능력치 대신 근력) */
  punchAtk: number;
  /** 장비 옵션 (비율은 0~1): 치명타 확률, MP 소모 감소, 초당 HP 회복, 보스·일반몹 피해 + */
  crit: number; mpCost: number; hpRegen: number; boss: number; mob: number;
  /** 부스탯 (비율 0~1): 공격·시전 속도, 원소 반응 피해, 치명타 피해 +, 쿨타임 감소, 투지 발동 확률, 포션 회복량 + */
  aspd: number; react: number; critDmg: number; cdr: number; grit: number; potion: number;
}

export function deriveStats(s: SaveData): DerivedStats {
  const c = CLASSES[s.cls], st = totalStats(s), gear = equipBonus(s);
  const sub = (id: SubStatId) => (s.sub?.[id] ?? 0) * SUB_STATS[id].per;
  const lvAtk = curveAtkBonus(s.level);
  // 전직 공격력 도약 (합계에 곱함)
  const jd = jobOf(s), job = jd ? 1 + jd.atk : 1;
  return {
    maxHp: Math.round((c.hp + (s.level - 1) * 8 + (st.str - 5) * 6) * hpScale(s.level) + gear.hp),
    maxMp: Math.round((c.mp + (s.level - 1) * 5) * (1 + PASSIVE.maxmp.pct * plv(s, 'maxmp')) + gear.mp),
    regen: c.regen * (1 + (st.int - 5) * INT_REGEN),
    speed: Math.min(420, 260 + (st.dex - 5) * 6) * (1 + gear.speed / 100),
    atk: (20 + (st[c.main] - 5) * 1.6 + gear.atk + lvAtk) * job,
    punchAtk: (20 + (st.str - 5) * 1.6 + gear.atk + lvAtk) * job,
    def: gear.def,
    crit: gear.crit / 100 + sub('precision'),
    mpCost: Math.min(0.5, gear.mpCost / 100),
    hpRegen: gear.hpRegen,
    boss: gear.boss / 100,
    mob: gear.mob / 100,
    aspd: sub('agility'), react: sub('resonance'), critDmg: sub('keen'), cdr: sub('flow'), grit: sub('grit'), potion: sub('vitality'),
  };
}
