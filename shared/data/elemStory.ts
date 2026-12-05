// 마법사 개인 스토리 1막 「다섯 빛깔의 촉매」 (2026-12-06): 조건과 촉매 자리.
// 흐름 원본 document/scenario/전직_1막_마법사_초안.md · 대사 document/scenario/전직_1막_마법사_대사초안.md
// (maps.ts · npcs.ts 가 같이 가져다 씀. 순환을 피하려고 여기는 타입만 가져옴)
import type { Cond } from './npcs';
import type { MapId } from './maps';

/** 시작: 마법사 · Lv 20 · 메인스토리 1장 완료, 아직 안 받음 (학교에 들어오면 기숙사 폭발 장면) */
export const EL_START: Cond = { all: [{ cls: 'mage' }, { level: { gte: 20 } }, { quest: 'c1q17b', state: 'done' }, { quest: 'el1', state: 'none' }] };
/** 강의실 장면: 루시안이 엘린 교수와 이야기하는 중 */
export const EL_CLASS: Cond = { all: [{ cls: 'mage' }, { quest: 'el1', state: 'ready' }] };
/** 엘린 교수가 강의실을 비운 동안 (촉매 보고 뒤 ~ 1막 끝 el_back). 그동안 강의실엔 [교탁] */
export const EL_AWAY: Cond = { all: [{ cls: 'mage' }, { quest: 'el2', state: 'done' }, { flag: 'el_back', lt: 1 }, { not: { quest: 'el6', state: 'done' } }] };
/** 1막이 아직 안 끝남 (전직 보고 el6 또는 끝 플래그 el_back 중 하나라도 되면 끝: 그 사이에 끊겨도 엘린 교수는 강의실로) */
export const EL_NOT_BACK: Cond = { all: [{ flag: 'el_back', lt: 1 }, { not: { quest: 'el6', state: 'done' } }] };
/** 훈련동 복도 세 번째 문 → 훈련장 지하 (한 번 열리면 계속) */
export const EL_UNDER_OPEN: Cond = { all: [{ cls: 'mage' }, { not: { quest: 'el3', state: 'none' } }] };

/** 다섯 원소의 촉매: 지금 있는 맵에 하나씩 (주우면 끝, 플래그 got_<id>) */
export const EL_CATALYSTS: { id: string; item: string; map: MapId; x: number }[] = [
  { id: 'el_cat_fire', item: 'cat_fire', map: 'canyon', x: 1000 },
  { id: 'el_cat_water', item: 'cat_water', map: 'sluice1', x: 900 },
  { id: 'el_cat_earth', item: 'cat_earth', map: 'mine_mid', x: 700 },
  { id: 'el_cat_light', item: 'cat_light', map: 'bee_farm', x: 620 },
  { id: 'el_cat_dark', item: 'cat_dark', map: 'hideout_empty', x: 1160 },
];
/** 엘린봇 2.0 시험 중 (훈련장 지하가 시험장 training_trial 로 바뀜) */
export const EL_TRIAL: Cond = { quest: 'el4', state: 'active' };
/**
 * 엘린봇 2.0 원소 실드 (수치 임시): change 초마다 다른 원소로 바뀜. 실드 원소와 반응하는 원소로 맞히면 깨지고 broken 초 동안 피해가 들어감.
 * 실드가 있을 땐 피해 0
 */
export const ELINBOT = { change: 5, broken: 4 };

/** 미지의 공간: 엘린봇을 쓰러뜨린 뒤 ~ 현실로 돌아오기 전 (일곱 잔상은 화면 밖에서 기다림) */
export const EL_VOID: Cond = { all: [{ cls: 'mage' }, { not: { quest: 'el4', state: 'none' } }, { not: { quest: 'el4', state: 'active' } }, EL_NOT_BACK] };
/** 일곱 잔상 (대영웅 5인 + 성녀 + 짐꾼): NPC id · 화면 밖 시작 자리 · 둘러설 자리. 그림은 실루엣 (NpcDialog) */
export const EL_SEVEN: { id: string; from: number; to: number }[] = [
  { id: 'el_porter', from: 40, to: 520 },
  { id: 'el_hero_earth', from: 70, to: 600 },
  { id: 'el_hero_fire', from: 100, to: 680 },
  { id: 'el_saint', from: 1900, to: 960 },
  { id: 'el_hero_water', from: 1930, to: 1040 },
  { id: 'el_hero_light', from: 1960, to: 1120 },
  { id: 'el_hero_dark', from: 1990, to: 1200 },
];
/** 미지의 공간: 폭, 플레이어가 걸을 수 있는 곳, 보석 자리 */
export const VOID_SPACE = { width: 2040, walk: [600, 1440] as [number, number], gem: 820 };

/** 촉매를 줍는 동안 */
export const EL_GATHER: Cond = { quest: 'el2', state: 'active' };
/** 그 맵의 촉매 줍는 자리 (maps.ts pickups) */
export const elCatalysts = (map: MapId) => EL_CATALYSTS.filter(c => c.map === map).map(({ id, item, x }) => ({ id, item, x, when: EL_GATHER }));
