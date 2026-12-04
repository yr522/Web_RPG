// 1차 전직: 검사 1라인 「불씨지기」 (2026-12-05, 수치는 코덱스 밸런스 검증). 2·3라인과 마법사·궁수 전직은 아직 없음.
// 전직 완료 = 플래그 EMBER.flag (검사 1막 마지막 수련 em5 를 보고하면 켜짐. 테스트용 기능 메뉴로도 켜고 끔)

export const EMBER = {
  name: '불씨지기',
  flag: 'job_ember',
  /** 전직 완료 때 공격력 도약 (합계 공격력 × (1 + atk)) */
  atk: 0.4,
  /** 전직 스킬 (패시브 포함). 스킬트리 초기화 주문서로 안 지워짐 */
  skills: ['ember_slash', 'ember_wave', 'ember_flash', 'ember_wheel', 'ember_will', 'ember_draw', 'ember_mirror', 'ember_cross'],
  /** 배울 수 있는 레벨 (검술과 바르크 교수) */
  unlock: { ember_slash: 23, ember_wave: 23, ember_flash: 23, ember_wheel: 23, ember_will: 23, ember_draw: 24, ember_mirror: 25, ember_cross: 25 } as Record<string, number>,
  /** 전직하면 바로 가지는 패시브 (따로 안 배움) */
  granted: 'ember_will',
};

export const isJobSkill = (id: string) => EMBER.skills.includes(id);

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
