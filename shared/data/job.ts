// 1차 전직: 검사 1라인 「불씨지기」 (2026-12-05, 수치는 코덱스 밸런스 검증) · 마법사 1라인 「엘리멘탈리스트」 (2026-12-05, 수치 임시).
// 2·3라인과 궁수 전직은 아직 없음.
// 전직 완료 = 플래그 flag (검사는 1막 마지막 수련 em5 를 보고하면 켜짐. 테스트용 기능 메뉴로도 켜고 끔)
import type { ClassId } from './classes';

export interface JobDef {
  name: string;
  cls: ClassId;
  flag: string;
  /** 전직 완료 때 공격력 도약 (합계 공격력 × (1 + atk)) */
  atk: number;
  /** 전직 스킬 (패시브 포함). 스킬트리 초기화 주문서로 안 지워짐 */
  skills: string[];
  /** 배울 수 있는 레벨 (담당 교수) */
  unlock: Record<string, number>;
  /** 전직하면 바로 가지는 패시브 (따로 안 배움) */
  granted: string[];
  /** Z 기본 공격을 대신하는 스킬 · 대신하는 직업 기본 스킬 (배우면 그 스킬에 올린 레벨은 SP 로 돌려받음) */
  z: string;
  replaces: string;
  /** 스킬 창 전직 장: [줄 레벨, 칸 4개 (마지막 칸 = 패시브 자리)] */
  layout: [number, (string | null)[]][];
}

export const EMBER: JobDef = {
  name: '불씨지기',
  cls: 'warrior',
  flag: 'job_ember',
  atk: 0.4,
  skills: ['ember_slash', 'ember_wave', 'ember_flash', 'ember_wheel', 'ember_will', 'ember_draw', 'ember_mirror', 'ember_cross'],
  unlock: { ember_slash: 23, ember_wave: 23, ember_flash: 23, ember_wheel: 23, ember_will: 23, ember_draw: 24, ember_mirror: 25, ember_cross: 25 },
  granted: ['ember_will'],
  z: 'ember_slash',
  replaces: 'ilseom',
  layout: [
    [23, ['ember_slash', 'ember_wave', 'ember_flash', 'ember_wheel']],
    [23, [null, null, null, 'ember_will']],
    [24, ['ember_draw', null, null, null]],
    [25, ['ember_cross', null, null, 'ember_mirror']],
  ],
};

/**
 * 마법사 1라인 「엘리멘탈리스트」 (2차 = 오리진 마고스). 유저 기획 2026-12-05.
 * 평타(프리마 볼트) 원소를 엘리멘탈 시프트로 불 → 물 → 땅 → 빛 → 어둠 순서로 바꿔 가며, 원소가 정해진 스킬로 반응을 냄.
 * 반응이 터질 때마다 오원소 공명(버프 아르카나) 중첩. 스킬 한 번(시전 한 번)에 1중첩까지, 펜타 서클만 예외
 */
export const ELEMENTALIST: JobDef = {
  name: '엘리멘탈리스트',
  cls: 'mage',
  flag: 'job_elem',
  atk: 0.4,
  skills: ['el_bolt', 'el_shift', 'el_penta', 'el_frost', 'el_reson', 'el_radix', 'el_fulgur', 'el_shard', 'el_mystic', 'el_meteor'],
  unlock: { el_bolt: 23, el_shift: 23, el_penta: 23, el_frost: 23, el_reson: 23, el_radix: 24, el_fulgur: 24, el_shard: 24, el_mystic: 24, el_meteor: 25 },
  granted: ['el_reson'],
  z: 'el_bolt',
  replaces: 'madan',
  layout: [
    [23, ['el_bolt', 'el_shift', 'el_penta', 'el_reson']],
    [23, ['el_frost', null, null, null]],
    [24, ['el_radix', 'el_fulgur', 'el_shard', 'el_mystic']],
    [25, ['el_meteor', null, null, null]],
  ],
};

export const JOBS: JobDef[] = [EMBER, ELEMENTALIST];
export const isJobSkill = (id: string) => JOBS.some(j => j.skills.includes(id));
/** 이 스킬이 Z 를 대신하는 전직 스킬인지 */
export const isJobZ = (id: string) => JOBS.some(j => j.z === id);

/** 초식 연계 순서 (2식 → 오의). 1식 = 불씨베기(평타) */
export const EMBER_CHAIN = ['ember_wave', 'ember_flash', 'ember_wheel', 'ember_cross'];
/** 연타 호출: 화염검기가 등록된 키를 이어서 누르면 차례로 */
export const EMBER_CALL = EMBER_CHAIN;

/** 불씨의 의지: 불·빛 피해 +, 작열 반응 피해 + */
export const EMBER_WILL = { fire: 0.06, light: 0.06, reaction: 0.12, reactionName: '작열' };
/** 명경지수: 연계로 이은 아래 초식의 연계 배율 +bonus */
export const EMBER_MIRROR = { bonus: 0.05, skills: ['ember_flash', 'ember_wheel', 'ember_cross'] };

/** 불씨베기 (기본 Z 대체): 앞 w × 높이 h, 최대 max 마리 */
export const EMBER_SLASH = { coef: 0.7, w: 72, h: 52, max: 2, hitAt: 0.08, dur: 0.2, lock: 0.16 };
/** 화염검기: 앞으로 range 까지 가는 관통 검기 (높이 h) */
export const EMBER_WAVE = { coef: 1.95, range: 380, h: 96, w: 40, speed: 1500, max: 6, shot: 0.12, dur: 0.32 };
/** 불의 검 (화염검기를 쓰면 time 초): skills 로 맞힌 적에게 화상. 화상 = burnTime 초 동안 tick 초마다 공격력 × coef */
export const FIRE_SWORD = { time: 7, skills: ['ember_slash', 'ember_wave', 'ember_wheel'], burnTime: 3, tick: 0.75, coef: 0.12 };
/** 섬광참: forward 만큼 dashTime 초에 나아가 hitAt 에 반지름 r 을 벰. 일반 몬스터는 바깥으로 약 40px (kb = 밀어내는 속도) */
export const EMBER_FLASH = { coef: 2.25, forward: 84, hitAt: 0.16, dur: 0.3, r: 100, max: 5, kb: 285 };
/** 화륜: 시전자 몸 둘레에 반지름 r 고리가 life 초. first 뒤 every 초마다 최대 max 마리. attach 번째 타격만 불 부착. 시전자당 1개 */
export const EMBER_WHEEL = { coef: 0.52, ticks: 6, place: 0.1, dur: 0.22, r: 92, life: 3.2, first: 0.12, every: 0.6, max: 5, attach: [1, 4] };
/** 광휘발도: 단독 알파 (연계 없음) */
export const EMBER_DRAW = { coef: 1.15, w: 168, h: 90, max: 3, hitAt: 0.1, dur: 0.3 };
/** 일륜십자섬: 시전 자리 중심 십자 (가로 wide.w × h, 세로 tall.w × h). 겹친 곳도 타격마다 한 번. 첫 타격만 빛 부착 */
export const EMBER_CROSS = { coef: 0.8, hits: 4, first: 0.14, every: 0.16, fade: 0.66, dur: 0.52, max: 6, wide: { w: 510, h: 132 }, tall: { w: 132, h: 330 } };

// ---------- 엘리멘탈리스트 (수치 전부 임시, 코덱스 수치표 el_balance 오면 바꿈) ----------
/** 평타·펜타 서클 원소 순서 */
export const EL_ORDER = ['fire', 'water', 'earth', 'light', 'dark'] as const;
/**
 * 오원소 공명 (버프 아르카나): 반응 1회 = 1중첩 (시전 한 번에 1까지, 펜타 서클은 제한 없음), 최대 max, 쌓일 때마다 time 초로 갱신. 중첩당 피해 +dmg, 캐스팅 −cast.
 * 2026-12-05 유저: 최대 15중첩, 최대 효과는 그대로 (피해 +15%, 캐스팅 −20%)
 */
export const EL_RESON = { max: 15, time: 6, dmg: 0.15 / 15, cast: 0.2 / 15 };
/** 원소의 비의: 원소 피해 +elem (직접 타격), 원소 반응 피해 +react */
export const EL_MYSTIC = { elem: 0.06, react: 0.12 };
/**
 * 프리마 볼트 (Z, 마력탄 대체): 지금 평타 원소로 나감. shot = 쏘는 순간, dur = 동작 끝, lock = 다음 행동까지 (캐스팅 배율 적용).
 * 2026-12-05 유저: 딜 지분이 너무 커서 계수 대신 연사 간격으로 하향 (마력탄 0.45초 → 0.6초에 한 발)
 */
export const EL_BOLT = { coef: 1.5, speed: 640, range: 400, size: 18, shot: 0.18, dur: 0.28, lock: 0.32 };
/** 엘리멘탈 시프트: 캐스팅 cast 초가 끝나면 평타 원소가 다음 순서로 */
export const EL_SHIFT = { cast: 0.3 };
/**
 * 펜타 서클: 캐스팅 뒤 내 앞 dist 에 반지름 r 마법진 (몸 높이 그대로라 공중에도). life 초 동안 first 뒤 every 초마다 원 안 적을 때림 (최대 max).
 * 원소는 불부터 EL_ORDER 순서로 한 번씩 돎.
 * 2026-12-05 유저: 화륜보다 느린 1초 넘는 템포 → 코덱스 측정으로 1.1초 (보스 1:1 에서 틱 사이에 평타를 끼워 넣을 여유), 10타
 */
export const EL_PENTA = { cast: 0.4, dist: 150, r: 110, life: 10.3, first: 0.3, every: 1.1, coef: 0.6, max: 6 };
/** 프로스트 트라이어드: 앞 w × h (발 기준) 를 every 초 간격 hits 번. 맞은 일반 몬스터는 빙결 */
export const EL_FROST = { cast: 0.35, dx: 20, w: 200, h: 180, hits: 3, every: 0.18, coef: 0.9, max: 6 };
/** 빙결 (프로스트 트라이어드): time 초 동안 이동 속도 × (1 − slow). 둔화와 겹치지 않고 빙결이 먼저. 보스는 안 걸림 */
export const FREEZE = { time: 2.5, slow: 0.5 };
/** 실바 라딕스: 내 둘레 가로 w (양쪽 반씩) × 발에서 위로 h 안 가까운 max 마리를 root 초 묶음 (보스 제외) */
export const EL_RADIX = { cast: 0.3, w: 520, h: 110, max: 3, coef: 0.6, root: 2 };
/** 풀구르: 캐스팅 뒤 first 초부터 every 초마다 n 번, 그때 내 둘레 range 안 적 하나를 무작위로 골라 내리꽂음 (한 번에 1명) */
export const EL_FULGUR = { cast: 0.3, n: 5, first: 0.15, every: 0.4, range: 420, coef: 1.2 };
/** 다크니스 샤드: 앞 가까이 w × h 에 한 번 (최대 max) */
export const EL_SHARD = { cast: 0.25, dx: 0, w: 170, h: 120, max: 5, coef: 2.6, kb: 260 };
/**
 * 메테오: 캐스팅 뒤 내 앞 dist 땅에 떨어짐 (적을 찾지 않음). 떨어지기 시작하는 자리 = 땅에서 뒤로 back · 위로 high.
 * fall 초 동안 떨어지며 every 초마다 지나는 자리 반지름 pathR 안을 때림 (원소 안 묻힘), 땅에 닿으면 반지름 r 큰 한 방
 */
export const EL_METEOR = { cast: 0.7, dist: 260, back: 200, high: 520, fall: 1.2, every: 0.15, pathR: 70, pathCoef: 0.35, r: 170, coef: 4.5, max: 8 };
