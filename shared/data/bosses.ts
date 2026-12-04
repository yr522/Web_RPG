// 보스: 보스 방 입장 포탈에서 난이도를 골라 들어감. 보스 메뉴(왼쪽 위 [보스])는 입장 포탈이 있는 맵으로 이동
import type { Cond } from './npcs';
import type { MapId } from './maps';

export type Difficulty = 'story' | 'easy' | 'normal' | 'hard' | 'hard_lite';
export const DIFFICULTY_ORDER: Difficulty[] = ['story', 'easy', 'normal', 'hard', 'hard_lite'];

/**
 * 난이도별 배수 (보스 방 안의 몬스터 전부에 적용, 보통 = 몬스터 표 그대로)
 * hp: 체력, dmg: 플레이어가 받는 피해(몸통·패턴·보안장치), exp: 경험치, gold: 골드 (0 = 안 떨어뜨림)
 * extra: 노멀부터 추가 패턴 (골렘: 대지 붕괴·천장 잔해, GOLEM_NORMAL)
 * only: 이 보스들의 입장 포탈에서만 보임
 */
export const DIFFICULTIES: Record<Difficulty, { name: string; hp: number; dmg: number; exp: number; gold: number; extra?: boolean; only?: string[] }> = {
  story: { name: '스토리', hp: 0.7, dmg: 0.7, exp: 1, gold: 0 },
  easy: { name: '이지', hp: 1, dmg: 1, exp: 0.8, gold: 0.7 },
  normal: { name: '노멀', hp: 1.4, dmg: 1.25, exp: 1, gold: 1, extra: true },
  hard: { name: '하드', hp: 2, dmg: 1.5, exp: 2, gold: 2, extra: true },
  // 하드(열화판) (2026-12-02, 임시): (진) 코르버스 하드에서 마기 실드·체력·피해를 노멀보다 조금 높은 정도로 (Lv 20 캐릭터 체험용, CORVUS_HARD.shield.lite)
  hard_lite: { name: '하드(열화판)', hp: 1.5, dmg: 1.35, exp: 2, gold: 2, extra: true, only: ['true_corvus'] },
};

/**
 * 보스별 체력·피해 배수 (보스끼리 배수를 공유하지 않음, 보스마다 따로 조절)
 * 여기 없는 몬스터는 위 DIFFICULTIES 의 hp·dmg 를 씀. 보스 방의 일반 몬스터 피해도 그 방 보스의 dmg 를 따름
 */
export const BOSS_DIFF: Record<string, Record<Difficulty, { hp: number; dmg: number }>> = {
  guard_boss: { story: { hp: 0.7, dmg: 0.7 }, easy: { hp: 1, dmg: 1 }, normal: { hp: 1.4, dmg: 1.25 }, hard: { hp: 2, dmg: 1.5 }, hard_lite: { hp: 2, dmg: 1.5 } },
  golem: { story: { hp: 0.7, dmg: 0.7 }, easy: { hp: 1, dmg: 1 }, normal: { hp: 1.4, dmg: 1.25 }, hard: { hp: 2, dmg: 1.5 }, hard_lite: { hp: 2, dmg: 1.5 } },
  corvus_x: { story: { hp: 0.7, dmg: 0.7 }, easy: { hp: 1, dmg: 1 }, normal: { hp: 1.4, dmg: 1.25 }, hard: { hp: 2, dmg: 1.5 }, hard_lite: { hp: 2, dmg: 1.5 } },
  graven: { story: { hp: 0.7, dmg: 0.7 }, easy: { hp: 1, dmg: 1 }, normal: { hp: 1.4, dmg: 1.25 }, hard: { hp: 2, dmg: 1.5 }, hard_lite: { hp: 2, dmg: 1.5 } },
  // (진) 코르버스는 이지 난이도가 없음 (2026-12-02 유저, 입장 포탈에 안 보임, 아래 easy 값은 안 씀)
  // 노멀·하드는 실드 파괴+탈진 때 피해 2배(TRUE_CORVUS.tiredMult)를 감안해 체력을 더 높임
  true_corvus: { story: { hp: 0.7, dmg: 0.7 }, easy: { hp: 1, dmg: 1 }, normal: { hp: 1.89, dmg: 1.25 }, hard: { hp: 2.7, dmg: 1.5 }, hard_lite: { hp: 2.1, dmg: 1.35 } },
};

/**
 * 성장곡선 기준 레벨: 보스 방의 보스·소환물 체력에 atkScale, 보스 패턴 피해에 hpScale 을 곱함 (몬스터 표·패턴 수치는 곡선 도입 전 값)
 */
export function bossRefLevel(mob: string, d?: Difficulty): number | undefined {
  if (mob === 'true_corvus') return d === 'hard' || d === 'hard_lite' ? 20 : 18;
  return ({ golem: 7, guard_boss: 7, corvus_x: 13, graven: 15 } as Record<string, number>)[mob];
}
/** 보스가 불러내는 것: 그 방 보스의 배수를 따름 */
export const BOSS_SUMMONS = ['magi_crow', 'magi_seal'];

/** 잠든 보스(방 가운데)에게 상호작용한 뒤 싸움이 시작되기까지 (초) */
export const BOSS_WAKE_DELAY = 1.5;

/** 보스 방에 보스 메뉴가 아닌 길(이야기 포탈 등)로 들어가면 스토리 난이도 */
export function roomDifficulty(map: string, d?: Difficulty): Difficulty | undefined {
  return d ?? (BOSSES.some(b => b.room === map) ? 'story' : undefined);
}

export interface BossEntry {
  id: string;
  name: string;
  /** 보스 방과 들어가는 위치 */
  room: MapId;
  roomX: number;
  /** 입장 포탈이 있는 맵과 위치 (보스 메뉴로 오는 곳) */
  gate: { map: MapId; x: number };
  /** 보스 메뉴 버튼이 열리는 조건 */
  unlock: Cond;
  /** 난이도별로 열리는 조건 (없으면 처음부터 열림) */
  open: Partial<Record<Difficulty, Cond>>;
  /** 이 보스에는 없는 난이도 */
  skip?: Difficulty[];
}

export const BOSSES: BossEntry[] = [
  // 마법 골렘: 처음엔 스토리만. 골렘 처치 퀘스트(mg11)를 끝내면 보스 메뉴와 나머지 난이도가 열림
  {
    id: 'golem', name: '마법 골렘', room: 'golem_room', roomX: 220, gate: { map: 'under', x: 600 },
    unlock: { quest: 'mg11', state: 'done' },
    open: {
      easy: { quest: 'mg11', state: 'done' },
      normal: { quest: 'mg11', state: 'done' },
      hard: { quest: 'mg11', state: 'done' },
    },
  },
  // 폭풍부리 그레이븐 (1장 중간 보스 2, 2026-12-01): 처음엔 스토리만. Q15 를 끝내면 보스 메뉴와 나머지 난이도 (노멀부터 추가 패턴은 아직 없음, 배수만)
  {
    id: 'graven', name: '폭풍부리 그레이븐', room: 'outpost', roomX: 200, gate: { map: 'canyon', x: 1920 },
    unlock: { quest: 'c1q15', state: 'done' },
    open: {
      easy: { quest: 'c1q15', state: 'done' },
      normal: { quest: 'c1q15', state: 'done' },
      hard: { quest: 'c1q15', state: 'done' },
    },
  },
  // 「(진) 코르버스」 (1장 최종 보스, 2026-12-01): Q16 을 끝내면 보스 메뉴. 다시 잡을 때는 혼자 (녹스·경비대·브람 협력 없음)
  {
    id: 'true_corvus', name: '「(진) 코르버스」', room: 'reservoir', roomX: 200, gate: { map: 'sluice2', x: 1230 },
    unlock: { quest: 'c1q16', state: 'done' },
    skip: ['easy'],
    open: {
      normal: { quest: 'c1q16', state: 'done' },
      hard: { quest: 'c1q16', state: 'done' },
      hard_lite: { quest: 'c1q16', state: 'done' },
    },
  },
];

export function bossDef(id: string) { return BOSSES.find(b => b.id === id); }
/** 이 보스의 입장 화면에 보이는 난이도 */
export const bossDifficulties = (id: string) => DIFFICULTY_ORDER.filter(d => !bossDef(id)?.skip?.includes(d) && (!DIFFICULTIES[d].only || DIFFICULTIES[d].only!.includes(id)));

/** 화면 위 보스 HP 바: 한 줄 = layerHp. 다 깎이면 아래 줄 색이 나옴 (colors[줄 번호 % 개수], 0 = 마지막 줄) */
export const BOSS_BAR = { layerHp: 1000, colors: ['#e04848', '#e8892e', '#d8c234', '#4fbf5f', '#3f8fe8', '#9b5ee8'] };
