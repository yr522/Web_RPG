// 직업 3종 (기획서 2장, 14장 수치)
import { ALL_ELEMENTS, type Element } from './elements';
import { JOBS } from './job';

export type ClassId = 'warrior' | 'mage' | 'archer';
export type StatId = 'str' | 'dex' | 'int';

export interface ClassDef {
  name: string;
  hp: number;
  mp: number;
  regen: number;
  main: StatId;
  /** 기본 스킬 4개 (Z A S D 순서, 교수님한테 순서대로 배움) */
  skills: [string, string, string, string];
  /** 힌트 스킬 2개: [2라인 힌트, 3라인 힌트] (스킬트리 문서 2장) */
  hints: [string, string];
  /** 패시브 2개: [직업 정체성, 단순 스탯] */
  passives: [string, string];
  /** 추가 이동기 (스킬 트리 Lv3 줄 2번째 칸). 검사는 4식 회류참 */
  move?: string;
  professor: string;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: { name: '검사', hp: 150, mp: 100, regen: 1.5, main: 'str', skills: ['ilseom', 'wolcham', 'jilpung', 'cheonbung'], hints: ['hyeolseom', 'heullyeo'], passives: ['geomgil', 'armor'], move: 'hoeryu', professor: '검술과 바르크 교수' },
  mage: { name: '마법사', hp: 110, mp: 140, regen: 2.5, main: 'int', skills: ['madan', 'gidung', 'pado', 'haebang'], hints: ['ssiat', 'gwedo'], passives: ['gongmyeong', 'maxmp'], move: 'teleport', professor: '마법학과 엘린 교수' },
  archer: { name: '궁수', hp: 125, mp: 110, regen: 2, main: 'dex', skills: ['hwasal', 'sasl', 'soyong', 'hwasalbi'], hints: ['deot', 'geurimja'], passives: ['jeongryeong', 'crit'], move: 'doyak', professor: '궁술과 시엘 교수' },
};

export interface SkillDef {
  name: string;
  short?: string;
  cd: number;
  mp: number;
  elements: Element[];
  /** 패시브 (키에 등록 안 됨, 원소 없음) */
  passive?: boolean;
  /** 스킬 레벨이 없음 (수업·SP 로 못 올림) */
  fixed?: boolean;
}

export const SKILLS: Record<string, SkillDef> = {
  basic: { name: '기본 공격', cd: 0, mp: 0, elements: [] },
  // 맞는 무기가 없을 때 Z (shared/sim/skills/punch.ts)
  punch: { name: '주먹질', cd: 0, mp: 0, elements: [] },
  // 채집 도구를 끼면 Z (World.startGather)
  gather: { name: '채집', cd: 0, mp: 0, elements: [] },
  ilseom: { name: '일섬', cd: 0, mp: 0, elements: ALL_ELEMENTS },
  wolcham: { name: '월참', cd: 2.5, mp: 9, elements: ['fire', 'water', 'light'] },
  jilpung: { name: '질풍참', cd: 3, mp: 3, elements: ['fire', 'light'] },
  cheonbung: { name: '천붕', cd: 0, mp: 22, elements: ALL_ELEMENTS },
  madan: { name: '마력탄', cd: 0, mp: 0, elements: ALL_ELEMENTS },
  // 쿨 7 → 12 (2026-12-05 유저: 계수 대신 쿨로 남발 줄이기)
  gidung: { name: '원소 기둥', cd: 12, mp: 27, elements: ['fire', 'water', 'earth'] },
  pado: { name: '원소 파도', cd: 9, mp: 33, elements: ['fire', 'earth'] },
  haebang: { name: '마력 해방', cd: 60, mp: 30, elements: [] },
  hwasal: { name: '마법 화살', cd: 0, mp: 0, elements: ALL_ELEMENTS },
  sasl: { name: '사슬 화살', cd: 3.5, mp: 3, elements: ['earth', 'water', 'dark'] },
  soyong: { name: '소용돌이 화살', short: '소용돌이', cd: 10, mp: 30, elements: ['earth', 'light', 'dark'] },
  hwasalbi: { name: '화살비', cd: 12, mp: 33, elements: ['fire', 'light'] },
  // 추가 이동기 (쿨타임·MP 는 질풍참·사슬 화살 수준). 회류참은 검사 연계 4식
  hoeryu: { name: '회류참', cd: 3.5, mp: 5, elements: ['water', 'earth', 'dark'] },
  teleport: { name: '텔레포트', short: '텔포', cd: 3, mp: 3, elements: [] },
  doyak: { name: '후방 도약', short: '도약', cd: 3.5, mp: 3, elements: ['fire', 'water', 'light'] },
  // 힌트 스킬 (2라인·3라인 맛보기)
  hyeolseom: { name: '혈섬', cd: 8, mp: 21, elements: ['dark', 'water'] },
  heullyeo: { name: '흘려베기', cd: 10, mp: 24, elements: ['water', 'light'] },
  ssiat: { name: '마력 씨앗', short: '씨앗', cd: 6, mp: 12, elements: ['light', 'earth'] },
  gwedo: { name: '궤도탄', cd: 7, mp: 24, elements: ['water', 'dark'] },
  deot: { name: '덫', cd: 8, mp: 21, elements: ['fire', 'earth'] },
  geurimja: { name: '그림자 화살', short: '그림자', cd: 9, mp: 24, elements: ['light', 'dark'] },
  // 패시브
  geomgil: { name: '검의 길', cd: 0, mp: 0, elements: [], passive: true },
  armor: { name: '슈퍼아머 확률 증가', short: '슈퍼아머', cd: 0, mp: 0, elements: [], passive: true },
  gongmyeong: { name: '원소 공명', cd: 0, mp: 0, elements: [], passive: true },
  maxmp: { name: '최대 MP 증가', short: '최대 MP', cd: 0, mp: 0, elements: [], passive: true },
  jeongryeong: { name: '정령의 숨결', short: '정령', cd: 0, mp: 0, elements: [], passive: true },
  crit: { name: '치명타 확률 증가', short: '치명타', cd: 0, mp: 0, elements: [], passive: true },
  // 1차 전직 「불씨지기」 (data/job.ts)
  ember_slash: { name: '불씨베기', cd: 0, mp: 0, elements: ['fire'] },
  ember_wave: { name: '화염검기', cd: 3.2, mp: 5, elements: ['fire'] },
  ember_flash: { name: '섬광참', cd: 3, mp: 3, elements: ['light'] },
  ember_wheel: { name: '화륜', cd: 3.2, mp: 4, elements: ['fire'] },
  ember_draw: { name: '광휘발도', cd: 2.8, mp: 3, elements: ['light'] },
  ember_cross: { name: '일륜십자섬', short: '십자섬', cd: 16, mp: 12, elements: ['light'] },
  ember_will: { name: '불씨의 의지', cd: 0, mp: 0, elements: [], passive: true, fixed: true },
  ember_mirror: { name: '명경지수', cd: 0, mp: 0, elements: [], passive: true, fixed: true },
  // 1차 전직 「엘리멘탈리스트」 (data/job.ts, 수치 임시). 평타·펜타 서클은 원소가 바뀌어서 배울 때 고르는 원소 없음
  el_bolt: { name: '프리마 볼트', short: '프리마', cd: 0, mp: 0, elements: [] },
  el_shift: { name: '엘리멘탈 시프트', short: '시프트', cd: 0, mp: 0, elements: [], fixed: true },
  el_penta: { name: '펜타 서클', cd: 30, mp: 20, elements: [] },
  el_frost: { name: '프로스트 트라이어드', short: '프로스트', cd: 5, mp: 14, elements: ['water'] },
  el_radix: { name: '실바 라딕스', short: '라딕스', cd: 8, mp: 16, elements: ['earth'] },
  el_fulgur: { name: '풀구르', cd: 9, mp: 20, elements: ['light'] },
  el_shard: { name: '다크니스 샤드', short: '샤드', cd: 5, mp: 14, elements: ['dark'] },
  el_meteor: { name: '메테오', cd: 16, mp: 30, elements: ['fire'] },
  el_reson: { name: '오원소 공명', cd: 0, mp: 0, elements: [], passive: true, fixed: true },
  el_mystic: { name: '원소의 비의', cd: 0, mp: 0, elements: [], passive: true, fixed: true },
};

/**
 * 전직 전 스킬 트리 (직업당 8칸). row = 줄(열리는 레벨 UNLOCK_LEVELS[row]), col = 0 기본 · 1 2라인 힌트 · 2 3라인 힌트 · 3 패시브
 * 스킬트리 문서 2장 "여는 순서": Lv1 기본1 / Lv3 기본2·패시브1 / Lv6 기본3·2라인 힌트 / Lv10 기본4·3라인 힌트·패시브2
 */
export interface TreeCell { id: string; row: number; col: number }
export function skillTree(cls: ClassId): TreeCell[] {
  const c = CLASSES[cls];
  return [
    ...c.skills.map((id, row) => ({ id, row, col: 0 })),
    { id: c.hints[0], row: 2, col: 1 },
    { id: c.hints[1], row: 3, col: 2 },
    { id: c.passives[0], row: 1, col: 3 },
    { id: c.passives[1], row: 3, col: 3 },
    ...(c.move ? [{ id: c.move, row: 1, col: 1 }] : []),
  ];
}
/** 직업 스킬 전부 (기본·힌트·패시브) */
export const classSkillIds = (cls: ClassId) => skillTree(cls).map(c => c.id);
/** 키에 등록할 수 있는 직업 스킬 (패시브 빼고) */
export const classActiveIds = (cls: ClassId) => classSkillIds(cls).filter(id => !SKILLS[id].passive);
/** 이 스킬을 배울 수 있는 레벨 */
export function unlockLevel(cls: ClassId, id: string) {
  const job = JOBS.find(j => j.cls === cls && j.unlock[id]);
  if (job) return job.unlock[id];
  const c = skillTree(cls).find(o => o.id === id);
  return c ? UNLOCK_LEVELS[c.row] : Infinity;
}

/**
 * 힌트 스킬·패시브 수치 (임시, 스킬트리 문서 "정할 것"). lv = 스킬 레벨 1~5
 */
/** 이동기 (질풍참·사슬 화살): 쿨타임 짧고 MP 적게, 대신 피해 낮게 */
export const MOVE_SKILL = { jilpung: { coef: 1.6 }, sasl: { coef: 1.4, stay: 0.8 } };
/**
 * 검사 판정·거리 (테스터 의견으로 늘림, 2026-11-17).
 * basicW·ilseomW = 앞으로 닿는 폭(px) (52 → 72, 106 → 136),
 * jilpung = 돌진 속도·시간 (거리 220 → 280px), cheonbung = 판정 상자 폭·높이 (270×170 → 460×260)
 */
/** 검사 초식 연계 순서 (제1초 ~ 제5초). 천붕은 회류참까지 이어야 열림 */
export const WARRIOR_CHAIN = ['ilseom', 'wolcham', 'jilpung', 'hoeryu', 'cheonbung'];
/**
 * 검사 연타 호출 (2026-12-05 유저): 첫 스킬(월참)이 등록된 키를 이어서 누르면 다음 초식이 차례로 나감. 맞히지 않아도 됨.
 * 이어지는 시간은 연계 인정 시간(COMBO.window, 검의 길로 늘어남). 미습득·쿨타임·MP 부족이면 거기서 막힘
 */
export const WARRIOR_CALL = ['wolcham', 'jilpung', 'hoeryu', 'cheonbung'];
/**
 * 검사 회류참 (4식): 땅에서 뒤로 back(px) 물러나며(time 초, 무적) 앞쪽을 넓게 긁어 몬스터를 끌어옴.
 * 판정: 몸 앞 front · 몸 뒤 behind · 발에서 위로 h. 끌려온 몬스터는 내 앞 gather(px) 쪽으로 모임 (보스는 안 끌려옴)
 */
export const HOERYU = { back: 280, time: 0.32, front: 165, behind: 40, h: 156, coef: 1.4, gather: 46 };
/**
 * 마법사 원소 기둥 → 마력 토네이도 설치기 (2026-11-20). 캐스팅이 끝나면 내 앞 dist(px) 발밑에 토네이도가 생겨 time 초 동안
 * tick 초마다 폭 w · 높이 h 안의 적을 모두 때림 (coef 씩, 첫 타격은 생기는 칸이 끝난 뒤 first 초). 몬스터 없어도 씀.
 * 토네이도가 있을 때 스킬 키를 한 번 더 누르면 바라보는 방향으로 speed(px/초)로 지면을 따라 움직임. 맵 끝·발판 끝에 닿으면 반대로.
 * 범위·그림 크기는 처음(폭 240 · 높이 260)의 1.2배 (2026-11-20). 예전: 가장 가까운 몬스터 발밑 기둥 폭 76 · 1.3 × 3
 */
export const GIDUNG = { cast: 0.5, dist: 150, w: 288, h: 312, scale: 1.2, time: 3, tick: 0.3, first: 0.1, coef: 0.7, launch: -120, speed: 200 };
/**
 * 마법사 원소 파도 (2026-11-20, 유저 그림 wave_fire 에 맞춤): 캐스팅이 끝나면 내 앞으로 불길 n 개가 gap 초 간격으로 나란히 생기고
 * (한 칸 폭 segW, 첫 칸은 몸 앞 start), 각 불길은 생길 때와 tick 초 뒤 두 번 폭 segW · 높이 h 안을 때림 (coef).
 * 생긴 지 hold 초 뒤부터 생긴 순서대로 fade 초에 걸쳐 투명해지며 사라짐.
 * 예전: 62px 칸 8개가 0.055초 간격, 칸마다 1.5 한 번
 */
export const PADO = { cast: 0.6, n: 4, gap: 0.1, start: 24, segW: 125, h: 90, coef: 1.6, tick: 0.35, hold: 0.7, fade: 0.25, launch: -220, kb: 80 };
/**
 * 궁수 화살비 (2026-11-20, 유저 그림 bow_rain.png 6칸에 맞춰 짧게): 위로 쏜 뒤 delay 초 있다가 그림이 시작,
 * 첫 칸(fall 초)은 화살이 떨어지는 중이고 그 뒤 interval 초마다 hits 번 타격 (예전 0.75 × 7, 0.1초 간격, 총 1.2초 → 1.05 × 5, 0.5초 + 앞 delay 0.25).
 * coef 는 총 피해가 예전과 같게 (0.75 × 7 = 1.05 × 5). w = 범위 폭
 */
export const HWASALBI = { delay: 0.25, fall: 0.1, interval: 0.1, hits: 5, coef: 1.05, w: 320, dist: 230 };
/** 검사 일섬: 한 번 베기 (2026-11-20, 예전 1.0 × 2 → 1.6 × 1). windup = 휘두르기 전 그림이 보이는 시간(초), 그 뒤에 베기·판정 */
export const ILSEOM = { coef: 1.6, windup: 0.08 };
export const WARRIOR_REACH = {
  basicW: 72, ilseomW: 136,
  jilpung: { speed: 1000, time: 0.28 },
  cheonbung: { w: 460, h: 260 },
};
/**
 * 마법사 텔레포트: 바라보는 방향으로 dist(px) 순간이동 (↑ 를 누르고 쓰면 위로 up). time 초 동안 사라졌다가 나타남(그동안 무적), 나타난 뒤 inv 초 더 무적
 */
export const TELEPORT = { dist: 220, up: 160, time: 0.12, inv: 0.25 };
/**
 * 궁수 후방 도약: 바라보는 반대쪽으로 back(px), 높이 height 포물선 (보통 속도면 path 초). 내내 무적.
 * 포물선의 slow 구간(path 기준 초, 가장 높은 곳 근처)은 slowRate 배 속도로 느리게 지나감 (슬로우 모션) → 실제 걸리는 시간이 늘어남
 * 화살 n 발이 땅 spots(px, 뛴 자리 기준 앞쪽 +, 0 = 서 있던 자리)에 차례로 박힘. start 초에 첫 화살이 나타나고, beats = 그로부터 각 화살이 나타나는 시각 (뒤로 갈수록 간격이 짧음)
 * 화살 하나: 그때 플레이어 몸에서 appear 초 동안 나타나고, hold 초 멈췄다가, 박힐 자리로 점점 빨라지며 날아가 박힘 (거리 ÷ speed 초, 최소 drop 초).
 * 박힐 자리 = 그 x 에서 화살이 나오는 높이 아래로 처음 만나는 발판·땅 윗면 (발판이 없으면 바닥까지 끝까지 날아감). 화살마다 따로 셈.
 * 박힌 뒤 stay 초 남았다가 fade 초 동안 사라짐. 그림 길이 len(px), 땅속으로 sink(px) 들어감
 * 판정: 박힌 자리 가운데로 가로 hitW, 높이 hitH (그림보다 넉넉), 한 발 계수 coef
 */
export const DOYAK = {
  back: 260, height: 90, path: 0.5, slow: [0.25, 0.4], slowRate: 0.4,
  n: 3, coef: 1.2, spots: [-65, 0, 65], start: 0.14, beats: [0, 0.08, 0.14],
  arrow: { appear: 0.05, hold: 0.03, drop: 0.1, speed: 1400, stay: 0.45, fade: 0.3, len: 72, sink: 6 },
  hitW: 100, hitH: 120,
};
/** 궁수 소용돌이 화살: 끌어당기는 반지름(px) (테스터 의견으로 210 → 300, 2026-11-17 → 0.8배 240 → 다시 넓혀 360, 2026-11-19). 피해 범위(SOYONG_TICK.r)와 따로 */
export const SOYONG_PULL_R = 360;
/** 소용돌이 그림 크기 기준 반지름 (끌어당기는 범위와 따로, 240 = 0.8배 때 크기) */
export const SOYONG_VISUAL_R = 240;
/** 소용돌이 안 잔 피해 (무속성, 가운데에서 반지름 r 안): n번, first 초 뒤부터 gap 초마다, 한 번에 계수 coef. 큰 한 방(화살)은 따로 3.2 */
export const SOYONG_TICK = { n: 4, first: 0.1, gap: 0.12, coef: 0.35, r: 200 };
/** 궁수 기본 공격·마법 화살 사거리: 바로 떼면 min, 최대 충전이면 max */
export const ARROW_RANGE = { min: 200, max: 800 };
/** 사슬 화살 조준 각도 바뀌는 속도 (라디안/초) */
export const AIM_TURN = 4.0;
/** MP 회복: 지능 1 마다 회복량 +이만큼 (5 기준) */
export const INT_REGEN = 0.12;
/**
 * 방어력: 받는 피해 × (1 − 방어 / (방어 + k)), 최대 cap 까지 줄임 (기획서 5장)
 * k = 100 이면 방어력 25 → 20%, 50 → 33%, 100 → 50%
 */
export const DEFENSE = { k: 100, cap: 0.75 };

export const HINT = {
  /** 혈섬: 베기 + 출혈 (tick 초마다 공격력 × tickCoef × 레벨 배율, time 초 동안 + 이동 속도 slow 만큼 느려짐, 보스는 안 느려짐) */
  hyeolseom: { coef: 1.2, bleedTime: 5, tick: 1, tickCoef: 0.3, slow: 0.3 },
  /** 흘려베기: guard 초 받아내기 (슈퍼아머, 받는 피해 × taken). 받은 피해 / 최대 HP × perHp 만큼 계수 증가, 최대 maxCoef */
  heullyeo: { guard: 0.8, taken: 0.5, coef: 1.5, perHp: 6, maxCoef: 4.5 },
  /** 마력 씨앗: 심을 때 coef 피해, 그 적에게 burstDmg 만큼 피해를 주거나 죽이면 터지며 MP mp 회복 */
  ssiat: { coef: 0.5, range: 460, burstDmg: 150, mp: 15 },
  /** 궤도탄: n 개가 몸 주위를 orbit 초 돌다가 range 안 적에게 하나씩(gap 초 간격) 유도 */
  gwedo: { n: 3, coef: 0.9, orbit: 4, range: 260, gap: 0.25, r: 44, speed: 620 },
  /** 덫: 앞 dist 거리 바닥에 설치, arm 초 뒤부터 작동, life 초 유지, 동시에 max 개. 불 = 폭발, 땅 = 묶기(rootTime 초, 보스는 안 묶임) */
  deot: { dist: 40, arm: 0.3, life: 12, max: 2, boomCoef: 2.4, boomW: 150, rootCoef: 1.2, rootTime: 2.5 },
  /** 그림자 화살: 관통 coef + 적의 잃은 HP × lostPct 추가 피해 (최대 공격력 × capCoef) */
  geurimja: { coef: 1.6, range: 520, lostPct: 0.12, capCoef: 3, windup: 0.5, speed: 1600, trailLife: 0.8, trailW: 7, chargeR: 150 },
};

export const PASSIVE = {
  /** 검의 길: 연계 인정 시간 +window초/Lv, 연계 보너스 +bonus/Lv (기본 0.9초, +20%) */
  geomgil: { window: 0.06, bonus: 0.03 },
  /** 슈퍼아머 확률: 맞을 때 이 확률(/Lv)로 넉백 안 당함 */
  armor: { chance: 0.08 },
  /** 원소 공명: 마지막으로 맞힌 원소와 다른 원소로 맞히면 +bonus/Lv 피해 */
  gongmyeong: { bonus: 0.05 },
  /** 최대 MP +pct/Lv */
  maxmp: { pct: 0.04 },
  /** 정령의 숨결: 풀차징 마법 화살에 정령 화살 1발 (본 화살 피해 × (base + perLv × (Lv-1))) */
  jeongryeong: { base: 0.3, perLv: 0.1 },
  /** 치명타 확률 +chance/Lv, 치명타 피해 mult 배 (기본 치명타 확률 0) */
  crit: { chance: 0.02, mult: 1.5 },
};

/** 연계 보너스 기본값 (검사) */
export const COMBO = { window: 0.9, bonus: 0.2 };

/** 주먹질: 검사 기본 공격과 같은 시간·배율 (임시). 공격력은 근력으로 */
export const PUNCH = { dur: 0.2, hitAt: 0.08, coef: 0.6, lock: 0.16 };

/** 스킬 슬롯 키 8칸. Z = 기본 공격 고정, 나머지 7칸은 자유 장착 (처음엔 Z A S D = 직업 스킬 4개) */
export const SLOT_KEYS = ['Z', 'A', 'S', 'D', 'Q', 'W', 'E', 'R'] as const;
export type SlotKey = (typeof SLOT_KEYS)[number];
/** 직업 스킬 슬롯별 해금 레벨 (Z A S D) */
export const UNLOCK_LEVELS = [1, 3, 6, 10];
export const MAX_SKILL_LEVEL = 5;

/** 능력치 시작값 (근력·민첩·지능 모두) */
export const START_STAT = 5;
/** 캐릭터 생성 때 직접 나눠 주는 포인트. 안 쓴 포인트는 남은 포인트로 넘어간다 */
export const CREATE_STAT_POINTS = 5;
export const NAME_MAX = 10;
export const DEFAULT_NAME = '견습생';

/** 체력이 0 이 되면 최대 이만큼(초) 쓰러져 있다가 깨어나는 곳으로 (그동안 조작 불가, 무적). [부활하기]를 누르면 바로 */
export const DOWN_TIME = 20;

/**
 * 마법사 기본 공격 타이밍 (초). 테스터 의견으로 줄임 (2026-11-17, 살짝 딜레이만): 기본 공격 0.8 → 0.4초, 마력탄 1.0 → 0.45초 마다 한 발.
 * 쏠 때 뒤로 밀려나던 반동은 없앰.
 * shot = 쏘는 순간, dur = 동작 끝, lock = 끝난 뒤 다음 행동까지 쉬는 시간.
 * 마력탄은 마력 해방 중 절반.
 */
export const MAGE_SHOT = {
  basic: { shot: 0.1, dur: 0.2, lock: 0.2 },
  madan: { shot: 0.15, dur: 0.22, lock: 0.23 },
};
/** 마력탄 계수 (1.3 → 1.5, 2026-11-17 보스전에서 마법사가 약해서) */
export const MADAN_COEF = 1.5;
/**
 * 평타가 한 번에 맞히는 최대 마릿수 (2026-12-04, 나중에 강화 단계에 따라 늘릴 예정). 목록에 없는 직업·스킬은 원래대로.
 * splash = 투사체가 터질 때 이 반지름 안의 적까지 (맞은 적 포함해서 max 마리)
 */
export const BASIC_TARGETS: Partial<Record<ClassId, { skills: string[]; max: number; splash?: number }>> = {
  warrior: { skills: ['basic', 'ilseom'], max: 2 },
  mage: { skills: ['basic', 'madan', 'el_bolt'], max: 2, splash: 60 },
};

/**
 * 최대 레벨 (2026-12-05): 20 → 25. 1장 끝 = Lv 20, 21~25 는 전직 구간. 더 높은 예전 캐릭터는 레벨 그대로, 더 안 오름
 */
export const MAX_LEVEL = 25;
/**
 * 다음 레벨까지 필요한 경험치 (2026-11-30, 퀘스트 라인에 맞춤. Lv 21~25 는 2026-12-05): [Lv1→2, Lv2→3, …, Lv24→25].
 * 목표 구간: 튜토리얼 1~3 · 슬라임 사냥 3~5 · 마법공학의 유산 5~7 · 영주님의 생일잔치 7~9 ·
 * 1장 상부(늪지·광산) 9~12 · 1장 중부(아지트) 12~16 · 1장 하부(협곡·수문 관리소) 16~20 (확인: npm run curve)
 */
export const EXP_TABLE = [50, 90, 150, 220, 1100, 1500, 1500, 1800, 2400, 2800, 3200, 3600, 4000, 4500, 5000, 5600, 6200, 6900, 7600, 8400, 9400, 10400, 11500, 12800];
/** 이 레벨에서 다음 레벨까지 필요한 경험치 (최대 레벨 이상이면 표 마지막 값, 레벨은 안 오름) */
export const expNeed = (level: number) => EXP_TABLE[Math.min(Math.max(level, 1), EXP_TABLE.length) - 1];
