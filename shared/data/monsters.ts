// 몬스터 (기획서 10장, 14장 수치)

/** 몬스터 종류 */
export type MonsterId = 'training_doll' | 'training_doll_x' | 'slime' | 'slime_elem' | 'honey_slime' | 'beast' | 'guard_a' | 'guard_b' | 'guard_c' | 'guard_d' | 'golem' | 'guard_boss' | 'dummy'
  | 'swamp_frog' | 'swamp_vine' | 'mine_mole' | 'stone_crab' | 'manaphone'
  | 'corvus_x' | 'canyon_crow' | 'graven' | 'crow_elite' | 'true_corvus' | 'magi_crow' | 'magi_seal'
  | 'angry_bee' | 'worker_bee' | 'shade' | 'shade_fly'
  | 'maple_boar' | 'maple_wisp' | 'maple_wolf' | 'maple_jangseung' | 'maple_tiger' | 'maple_yacha' | 'jang_spar'
  | 'elinbot';

/**
 * 움직임 종류
 * - slime: 돌아다니며 폴짝, 쫓아올 때 웅크렸다 크게 점프 (SLIME_AI)
 * - walker: 돌아다니다가 보이면 걸어서 쫓아옴 (점프 없음)
 * - charger: 걸어서 쫓아오다가 가끔 멈춰 부들부들 떨고 앞으로 돌진 (CHARGER_AI)
 * - flyer: 공중에 떠서 플레이어 쪽으로 날아옴, 부딪히기만 (FLYER_AI)
 * - golem: 보스. 천천히 쫓아오며 내려치기·돌진 (GOLEM_AI, 보안장치 오브 BOSS_ORB)
 * - snail: 꿀 슬라임(달팽이). 천천히 다가오다가 가까우면 제자리에서 점액을 휘두름, 맞으면 둔화 (SNAIL_AI)
 * - corvus: 1장 코르버스. 걸어서 다가오며 칼 휘두르기 · 달려들기 · 칼날 부메랑 (CORVUS_AI)
 * - graven: 1장 중간 보스 그레이븐. 걸어서 다가오며 쪼기 · 급강하 · 깃털 날리기 · 폭풍 날갯짓 (GRAVEN_AI)
 * - dummy: 훈련장 허수아비. 제자리에 서 있고, 안 밀리고, 안 죽고, 부딪혀도 피해 없음. 머리 위에 초당 피해 (DUMMY)
 */
export type MonsterAi = 'slime' | 'snail' | 'walker' | 'charger' | 'flyer' | 'golem' | 'corvus' | 'graven' | 'dummy' | 'seal' | 'spar';

export interface MonsterDef {
  name: string;
  /** 날아다니는 몬스터가 알아채는 거리 (없으면 FLYER_AI.sight) */
  sight?: number;
  /** 이 몬스터를 잡는 목표 레벨 (수치 맞춤용, 화면에 안 띄움. 확인: npm run curve) */
  level?: number;
  hp: number;
  exp: number;
  /** 부딪히면 주는 피해 */
  touch: number;
  gold: readonly [number, number];
  w: number;
  h: number;
  ai: MonsterAi;
  /** 돌아다니는 속도 [최소, 최대] (쫓을 때는 chase 배) */
  speed: readonly [number, number];
  chase: number;
  /** 원소 몬스터 (원소 상성이 크게 먹음) */
  elemental?: boolean;
  /** 보스: 맞아도 안 밀리고 경직 없음, 소용돌이에 안 끌려감 */
  boss?: boolean;
  /** 그림이 없으면 이 몬스터 그림을 빌려 씀 (크기는 w·h 에 맞춤) */
  look?: MonsterId;
  /** 잡으면 확률로 떨어뜨리는 물건. max = 이만큼 가지고 있으면(바닥에 떨어진 것 포함) 안 떨어뜨림, quest = 이 퀘스트를 하는 중일 때만 */
  /** group 이 같은 것끼리는 한 번만 굴려서 그중 하나만 떨어짐 (각 chance 를 더한 확률) */
  drops?: readonly { item: string; chance: number; max?: number; quest?: string; group?: string }[];
  /**
   * 채집하는 몬스터 (성실한 꿀벌, 2026-12-01): 안 쫓아오고 제자리 근처를 맴돎, 부딪혀도 피해 없음.
   * 가까이서 ↑ → BEE_GATHER.time 초 뒤 item 1개, 몬스터는 사라짐 (경험치·골드 없음). 때리면 becomes 로 바뀜
   */
  gather?: { item: string; becomes: MonsterId };
}

/** 경비기계 A·B 고철: 녹슨 고철 30% 또는 쓸만한 고철 15% (둘이 같이 안 떨어짐). 2026-11-25: 쓸만한 고철 5% → 15% (생일잔치 대 장장이 의뢰 사냥 경험치가 너무 커서) */
const SCRAP_DROPS = [{ item: 'scrap_rusty', chance: 0.3, group: 'scrap' }, { item: 'scrap_good', chance: 0.15, group: 'scrap' }];

// 2026-12-04 성장곡선(고르게): 일반 몬스터 체력·피해는 curve.ts 의 레벨별 기준. 보스는 예전 값 그대로 두고 BOSS_REF 배수를 곱함
export const MONSTERS: Record<MonsterId, MonsterDef> = {
  // 2026-11-30 최대 레벨 20: 레벨 구간을 다시 나눔 (튜토 1~3 · 슬라임 3~5 · 유산 5~7 · 생일 7~9 · 1장 상부 9~12). 체력·피해는 그대로, 레벨(경험치 감소 기준)만 바꿈
  slime: {
    // 크기 1.2배 (42×30 → 50×36, 2026-11-18)
    // 2026-11-25 레벨 잠금: 목표 Lv 2~3, 경험치 10 → 8
    name: '슬라임', level: 2, hp: 84, exp: 8, touch: 12, gold: [5, 9], w: 50, h: 36, ai: 'slime', speed: [40, 60], chase: 1.7,
    drops: [{ item: 'slime_gel', chance: 0.4 }, { item: 'slime_armor', chance: 0.03 }, { item: 'slime_ring', chance: 0.03 }],
  },
  slime_elem: {
    // 크기 1.2배 (42×30 → 50×36, 2026-11-20, 슬라임과 같게)
    // 2026-11-25: 목표 Lv 4~5, 경험치 20 → 14
    name: '원소 슬라임', level: 4, hp: 105, exp: 14, touch: 16, gold: [12, 18], w: 50, h: 36, ai: 'slime', speed: [40, 60], chase: 1.7, elemental: true,
    // 원소 구슬 10% (2026-11-21, 점액과 따로 굴림)
    drops: [{ item: 'slime_gel', chance: 0.4 }, { item: 'elem_orb', chance: 0.1 }, { item: 'slime_armor', chance: 0.03 }, { item: 'slime_ring', chance: 0.03 }],
  },
  // 꿀 슬라임 (영주님의 생일잔치, 2026-11-21): 세기는 원소 슬라임과 같음. 그림 assets/img/sprites/enemies/03_honeySlime
  honey_slime: {
    // 2026-11-25: 생일잔치 목표 Lv 10~12 → 체력 260 → 560, 피해 12 → 17 (경험치는 꿀 50개 사냥이 너무 커지지 않게 18, 레벨은 퀘스트 보상으로 맞춤)
    name: '꿀 슬라임', level: 8, hp: 166, exp: 18, touch: 24, gold: [12, 18], w: 50, h: 36, ai: 'snail', speed: [30, 45], chase: 1.5,
    drops: [{ item: 'honey', chance: 0.7 }],
  },
  // 들짐승 (영지 가도, 2026-11-21): 황소 + 하이에나. 임시 그림, 수치 임시. 걸어서 쫓아오다 돌진
  beast: {
    // 2026-11-25: 목표 Lv 11~12 → 체력 480 → 720, 피해 18 → 24, 경험치 32 → 48
    name: '들짐승', level: 9, hp: 186, exp: 48, touch: 27, gold: [20, 30], w: 80, h: 54, ai: 'charger', speed: [45, 60], chase: 1.6,
    // 짐승털 (2026-12-04, 「모리의 서당개 프로젝트」 재료, 확률 임시)
    drops: [{ item: 'rawhide', chance: 0.2 }, { item: 'beast_fur', chance: 0.5 }],
  },
  // 마법공학의 유산 (임시 그림, 수치 임시)
  // 훈련 인형 (튜토리얼 · 훈련실, 2026-11-25): Lv 1~2. 마법으로 움직이는 나무 인형, 그림은 코드로 그린 임시
  training_doll: { name: '훈련 인형', level: 1, hp: 75, exp: 5, touch: 11, gold: [2, 4], w: 36, h: 58, ai: 'walker', speed: [35, 50], chase: 1.4 },
  // 합동 훈련실에서 폭주한 훈련 인형 (스토리 전용 약화판 정예: 정예 배수를 받아도 체력 84×4 = 336)
  training_doll_x: { name: '폭주한 훈련 인형', level: 2, hp: 84, exp: 10, touch: 12, gold: [10, 15], w: 36, h: 58, ai: 'walker', speed: [40, 55], chase: 1.5, look: 'training_doll' },
  // 2026-11-25 레벨 잠금: 마법공학의 유산 목표 Lv 5~10 에 맞춰 체력·피해를 낮춤 (예전엔 Lv 10~15 에 맞던 수치)
  guard_a: {
    name: '경비기계A', level: 5, hp: 118, exp: 20, touch: 17, gold: [20, 30], w: 44, h: 52, ai: 'walker', speed: [45, 60], chase: 1.6,
    drops: SCRAP_DROPS,
  },
  guard_b: {
    name: '경비기계B', level: 5, hp: 118, exp: 28, touch: 17, gold: [30, 45], w: 56, h: 58, ai: 'charger', speed: [35, 45], chase: 1.5,
    drops: [{ item: 'workshop_key', chance: 0.05, max: 1, quest: 'mg9' }, ...SCRAP_DROPS],
  },
  guard_c: { name: '경비기계C', level: 6, hp: 132, exp: 38, touch: 19, gold: [35, 50], w: 50, h: 60, ai: 'walker', speed: [40, 50], chase: 1.5 },
  guard_d: { name: '경비기계D', level: 5, hp: 118, exp: 30, touch: 17, gold: [25, 35], w: 34, h: 26, ai: 'flyer', speed: [60, 80], chase: 1.4 },
  // 던전 잊힌 공방 마지막 방 (그림은 경비기계C 를 키워서 임시)
  guard_boss: { name: '고대 수호기계', level: 7, hp: 3900, exp: 200, touch: 25, gold: [150, 220], w: 80, h: 96, ai: 'charger', speed: [40, 50], chase: 1.4, boss: true, look: 'guard_c' },
  golem: { name: '마법 골렘', level: 7, hp: 4250, exp: 300, touch: 17, gold: [300, 400], w: 138, h: 210, ai: 'golem', speed: [42, 42], chase: 1, boss: true,
    // 무기: 셋 중 하나만 (합 20%, 직업 상관없이)
    drops: [...['golem_sword', 'golem_staff', 'golem_bow'].map(item => ({ item, chance: 0.2 / 3, group: 'golem_weapon' })), { item: 'golem_gloves', chance: 0.2 }] },
  // ---- 메인스토리 1장 「까마귀의 둥지」 상부 (2026-11-30). 그림 없음 → 코드로 그린 임시 그림, 수치 임시 ----
  // 안개 늪지대: 독개구리 · 늪지 덩굴 (Lv 9~10)
  swamp_frog: { name: '독개구리', level: 9, hp: 186, exp: 55, touch: 27, gold: [22, 32], w: 60, h: 44, ai: 'slime', speed: [40, 60], chase: 1.6,
    drops: [{ item: 'frog_slime', chance: 0.3 }] },
  // 거의 제자리 (느리게 꿈틀)
  swamp_vine: { name: '늪지 덩굴', level: 10, hp: 208, exp: 62, touch: 31, gold: [24, 34], w: 52, h: 74, ai: 'walker', speed: [8, 14], chase: 1.2,
    drops: [{ item: 'vine_stem', chance: 0.3 }] },
  // 광산 뒷갱도 초입: 광산 두더지 (Lv 11)
  mine_mole: { name: '광산 두더지', level: 11, hp: 233, exp: 70, touch: 34, gold: [26, 38], w: 60, h: 46, ai: 'charger', speed: [45, 60], chase: 1.6,
    drops: [{ item: 'mole_claw', chance: 0.3 }] },
  // 광산 뒷갱도 중층 폐기 구역: 돌게 (Lv 12). 평범한 돌 80% 또는 무색 원석 20% (둘 중 하나는 꼭)
  stone_crab: { name: '돌게', level: 12, hp: 261, exp: 80, touch: 38, gold: [30, 42], w: 70, h: 50, ai: 'walker', speed: [35, 50], chase: 1.5,
    drops: [{ item: 'plain_stone', chance: 0.8, group: 'crab' }, { item: 'colorless_ore', chance: 0.2, group: 'crab' }] },
  // 광산 뒷갱도 중층 발판: 마나폰 (특별 패턴 없음, 체력만 높은 일반 몬스터)
  manaphone: { name: '마나폰', level: 12, hp: 10525, exp: 600, touch: 38, gold: [150, 220], w: 40, h: 52, ai: 'walker', speed: [25, 35], chase: 1.2 },
  // ---- 메인스토리 1장 중부 (2026-12-01). 그림 없음 → 코드로 그린 임시 그림, 수치 임시 ----
  // 아지트 안쪽 창고: 코르버스 (미완성 각성). 크기는 플레이어의 2배쯤 (2026-12-01 유저). 스토리 전용 1회성 보스 (보스 메뉴 없음, 녹스가 같이 싸움). 패턴 CORVUS_AI
  corvus_x: { name: '코르버스', level: 13, hp: 14000, exp: 1200, touch: 26, gold: [0, 0], w: 64, h: 116, ai: 'corvus', speed: [80, 80], chase: 1, boss: true },
  // ---- 메인스토리 1장 하부 (2026-12-01). 그림 없음 → 코드로 그린 임시 그림, 수치 임시 ----
  // 붉은 바람 협곡: 오염된 협곡 까마귀 (땅에서 조금 떠서 걷는 몹, 날아다니는 건 아님)
  canyon_crow: { name: '협곡 까마귀', level: 15, hp: 367, exp: 110, touch: 54, gold: [34, 48], w: 56, h: 76, ai: 'walker', speed: [55, 75], chase: 1.5,
    drops: [{ item: 'crow_feather', chance: 0.3 }] },
  // 폐허 감시초소: 폭풍부리 그레이븐 (중간 보스 2, 보스 메뉴). 코르버스의 까마귀가 마기에 물들어 변이. 패턴 GRAVEN_AI
  graven: { name: '폭풍부리 그레이븐', level: 15, hp: 20000, exp: 1500, touch: 30, gold: [400, 520], w: 104, h: 88, ai: 'graven', speed: [70, 70], chase: 1, boss: true },
  // 수문 관리소 1구역: 까마귀단 정예 (돌진형 도적)
  crow_elite: { name: '까마귀단 정예', level: 17, hp: 460, exp: 180, touch: 67, gold: [45, 65], w: 36, h: 58, ai: 'charger', speed: [55, 70], chase: 1.6, look: 'corvus_x',
    drops: [{ item: 'crow_feather', chance: 0.3 }] },
  // 수문 관리소 3구역 지하 배수 저수조: 「(진) 코르버스」 1장 최종 보스 (2페이즈, 첫 전설행동, 보스 메뉴). AI = corvus + TRUE_CORVUS
  true_corvus: { name: '「(진) 코르버스」', level: 18, hp: 40000, exp: 4000, touch: 36, gold: [900, 1200], w: 70, h: 126, ai: 'corvus', speed: [80, 80], chase: 1, boss: true, look: 'corvus_x' },
  // (진) 코르버스 하드 2페이즈 (CORVUS_HARD): 마기 까마귀(부딪히면 침식 +1, 체력은 검사 평타 4번쯤, 2026-12-02 800 → 400) · 결계 구체(검사 평타 5번쯤, 안 움직임·피해 없음)
  magi_crow: { name: '마기 까마귀', level: 18, hp: 400, exp: 0, touch: 14, gold: [0, 0], w: 40, h: 34, ai: 'flyer', speed: [120, 140], chase: 1.3, look: 'canyon_crow' },
  magi_seal: { name: '푸른 구체', level: 18, hp: 500, exp: 0, touch: 0, gold: [0, 0], w: 76, h: 118, ai: 'seal', speed: [0, 0], chase: 0, look: 'dummy' },
  // 검사 1막 결계전의 검은 망령 (2026-12-05, 임시 수치·그림). 걷는 형상 + 날아다니는 형상 혼합, 어디 있든 쫓아옴
  shade: { name: '[???]', level: 20, hp: 460, exp: 150, touch: 38, gold: [20, 30], w: 40, h: 56, ai: 'walker', speed: [55, 80], chase: 1.4, sight: 4000 },
  shade_fly: { name: '[???]', level: 20, hp: 420, exp: 150, touch: 38, gold: [20, 30], w: 40, h: 56, ai: 'flyer', speed: [55, 75], chase: 1.3, sight: 4000, look: 'shade' },
  // ---- 단풍 벼랑길 ~ 수련터 (검사 1막 후반, 2026-12-05). 체력·피해는 curve.ts 레벨별 기준, 그림은 코드 임시 ----
  maple_boar: { name: '단풍 멧돼지', level: 20, hp: 646, exp: 160, touch: 95, gold: [48, 68], w: 72, h: 52, ai: 'charger', speed: [50, 65], chase: 1.5 },
  maple_wisp: { name: '도깨비불', level: 21, hp: 723, exp: 175, touch: 106, gold: [50, 72], w: 40, h: 44, ai: 'flyer', speed: [55, 75], chase: 1.4 },
  maple_wolf: { name: '안개 늑대', level: 22, hp: 810, exp: 190, touch: 119, gold: [54, 76], w: 68, h: 46, ai: 'charger', speed: [60, 82], chase: 1.6 },
  maple_jangseung: { name: '떠도는 장승', level: 22, hp: 810, exp: 190, touch: 119, gold: [54, 76], w: 44, h: 84, ai: 'walker', speed: [30, 45], chase: 1.4 },
  maple_tiger: { name: '협곡 범', level: 23, hp: 908, exp: 215, touch: 133, gold: [58, 82], w: 92, h: 56, ai: 'charger', speed: [55, 70], chase: 1.6 },
  maple_yacha: { name: '야차', level: 24, hp: 1016, exp: 240, touch: 149, gold: [62, 88], w: 48, h: 80, ai: 'walker', speed: [50, 70], chase: 1.5 },
  // 장일도와의 대련 (SPAR_AI): 받는 피해 없이 30초 동안 두 패턴을 사용
  jang_spar: { name: '장일도', hp: 1, exp: 0, touch: 0, gold: [0, 0], w: 34, h: 64, ai: 'spar', speed: [110, 110], chase: 1 },
  // ---- 들꽃 양봉장 (서브퀘스트 「꿀벌 파업」, 2026-12-01). 그림 없음 → 코드로 그린 임시 그림, 수치 임시 ----
  // 열받은 꿀벌: 첫 비행형 사냥터 몹. 꿀 슬라임 서식지 옆이라 꿀 슬라임과 같은 Lv 8
  angry_bee: { name: '열받은 꿀벌', level: 8, hp: 166, exp: 18, touch: 24, gold: [12, 18], w: 48, h: 40, ai: 'flyer', speed: [60, 80], chase: 1.5,
    drops: [{ item: 'honey', chance: 0.3 }] },
  // 성실한 꿀벌: 열받은 꿀벌 자리에 낮은 확률로 대신 나옴 (maps.ts 의 rare). 채집 대상, 때리면 열받은 꿀벌이 됨
  worker_bee: { name: '성실한 꿀벌', level: 8, hp: 166, exp: 0, touch: 0, gold: [0, 0], w: 48, h: 40, ai: 'flyer', speed: [20, 30], chase: 1,
    gather: { item: 'honeycomb', becomes: 'angry_bee' } },
  // 훈련장 허수아비 (그림 임시). HP 는 표시용이 아니라 맞은 피해를 세는 그릇 (매 틱 다시 채움)
  // 마법사 1막 시험 보스 (2026-12-06, 수치 임시, 코드 도형 그림): 원소 실드는 World (elemStory.ts ELINBOT)
  elinbot: { name: '엘린봇 2.0', level: 21, hp: 15000, exp: 1500, touch: 40, gold: [0, 0], w: 138, h: 210, ai: 'walker', speed: [38, 38], chase: 1, boss: true },
  dummy: { name: '허수아비', hp: 1e9, exp: 0, touch: 0, gold: [0, 0], w: 34, h: 64, ai: 'dummy', speed: [0, 0], chase: 0 },
};

/**
 * 허수아비 딜 측정 (tools/skillDps.ts 와 같은 방식: 측정 시간 동안 준 피해 ÷ 시간, 쉬는 시간도 포함).
 * 처음 때린 순간부터 재기 시작, idle 초 동안 안 때리면 측정 끝 (마지막 값이 남아 있음). 시간이 minTime 초보다 짧으면 minTime 으로 나눔
 */
export const DUMMY = { idle: 3, minTime: 1 };

/**
 * 정예몹: 사냥터 몬스터가 나올 때(다시 나올 때도) chance 확률로 정예가 됨 (보스·한 번만 나오는 몬스터·안전 지대·던전은 제외, 던전은 정해 둔 자리만).
 * 체력·몸통 피해·경험치·골드 배수, 크기 배율. 특성 하나가 붙음. overlay = 몸 위에 계속 도는 그림 이펙트 (client vfx.ts 이름)
 */
export type EliteAffix = 'swift' | 'iron' | 'rage';
export const ELITE = {
  chance: 0.03, hp: 4, touch: 1.5, exp: 4, gold: 4, size: 1.3,
  color: '#ffd24a',
  affixes: {
    /** 빠름 */
    swift: { name: '신속', speed: 1.6, overlay: 'buff_haste_loop' },
    /** 받는 피해 줄고 안 밀림 */
    iron: { name: '강철', taken: 0.6, overlay: 'buff_protect_shield_loop' },
    /** HP 가 below 아래로 내려가면 빨라지고 세짐 */
    rage: { name: '분노', below: 0.5, speed: 1.5, touch: 1.5, overlay: 'buff_rage_loop' },
  } satisfies Record<EliteAffix, { name: string; overlay: string } & Record<string, unknown>>,
};
export const ELITE_AFFIXES = Object.keys(ELITE.affixes) as EliteAffix[];

/**
 * 레벨 차이 경험치 (2026-11-25): 플레이어가 몬스터 목표 레벨(level)보다 free 레벨 넘게 높으면
 * 넘는 레벨마다 per 씩 줄어듦 (최소 min 배). 낮은 몬스터만 잡아서 최대 레벨까지 가는 걸 막음
 */
export const EXP_GAP = { free: 3, per: 0.15, min: 0.1 };
export const expGapMult = (playerLv: number, mobLv: number | undefined) =>
  mobLv === undefined ? 1 : Math.max(EXP_GAP.min, 1 - Math.max(0, playerLv - mobLv - EXP_GAP.free) * EXP_GAP.per);

/** 몬스터를 알아채는 거리 등 (모든 몬스터 공통) */
export const MONSTER_AI = {
  /** 플레이어를 알아채는 거리 */
  sight: 260,
  /** 쫓을 때 플레이어와 가로 거리가 이 안이면 방향 유지 + 멈춤 */
  chaseDeadZone: 8,
};

/**
 * 장일도 대련 (임시 수치): 걸어서 다가오다 every 초마다 windup 초 예고 뒤 두 패턴 중 하나.
 * 베기 = 앞 range 를 한 번, 돌진 = dashSpeed 로 dashTime 초. 피해는 최대 HP 비율(방어력 무시), 대련 중에는 HP 가 1 아래로 안 내려감
 */
export const SPAR_AI = {
  every: [1.8, 2.8] as const, windup: 0.6,
  slash: { range: 100, height: 90, swing: 0.25, hpPct: 0.12 },
  dash: { range: 320, speed: 520, time: 0.45, hpPct: 0.15 },
};

/** 슬라임 행동 수치 */
export const SLIME_AI = {
  /** 가끔 하는 작은 폴짝 (돌아다닐 때) */
  hopEvery: [3, 6] as const,
  hopPower: [220, 300] as const,
  /** 큰 점프: 웅크렸다가 플레이어 쪽으로 뛰어듦 (쫓아올 때) */
  leapEvery: [2.5, 4.5] as const,
  leapChance: 0.6,
  crouchTime: 0.45,
  leapVy: -560,
  leapVx: 230,
};

/**
 * 꿀 슬라임(달팽이) 행동: 쫓아오다가 플레이어가 앞쪽 range(가로)·높이 차 rangeY 안이면 멈춰서 휘두름.
 * every 초마다 한 번 (슬라임 큰 점프와 비슷한 빈도). windup 초 준비(3번 그림) → swing 초 휘두름(4번 그림), 휘두르는 순간 맞으면 피해 dmg + 둔화
 */
export const SNAIL_AI = { every: [2.5, 4.5] as const, range: 80, rangeY: 60, windup: 0.4, swing: 0.3, dmg: 31 };
/** 둔화 (꿀 슬라임 점액): time 초 동안 걷는 속도 × (1 − slow) */
export const SLOW_DEBUFF = { time: 3, slow: 0.4 };

/** 돌진형 행동 수치: 쫓아오다가 가끔 멈춰 떨고(예고) 앞으로 돌진 */
export const CHARGER_AI = {
  every: [2.5, 4] as const,
  /** 플레이어가 이 가로 거리 안에 있을 때만 돌진 */
  range: 220,
  windup: 0.6,
  dashTime: 0.45,
  dashSpeed: 420,
};

/** 날아다니는 몬스터: 알아채는 거리(가로·세로 다), 둥실둥실 */
export const FLYER_AI = { sight: 360, bob: 18, bobSpeed: 2.5 };
/** 성실한 꿀벌 채집 (2026-12-01 임시): 채집 시간(초), 플레이어와 가로·세로 거리 안이면 ↑ 로 채집, 처음 나온 자리에서 wander px 안에서만 맴돎 */
export const BEE_GATHER = { time: 1.0, rangeX: 60, rangeY: 90, wander: 80 };

/** 마법 골렘 (보스) */
export const GOLEM_AI = {
  /** 다음 패턴까지 */
  every: [2, 3] as const,
  /** 1. 전방 내려치기: 플레이어가 앞쪽 이 거리 안이면. 예고 후 앞쪽 범위(폭·높이)에 피해 */
  slamRange: 230,
  slamWindup: 0.8,
  /** 범위: 골렘 가운데부터 앞으로 slamW, 바닥에서 slamH (플레이어 키 46 의 절반 + 조금 → 점프로 피함). 예고 동안 반투명 상자 */
  slamW: 400,
  slamH: 32,
  slamDmg: 38,
  slamRecover: 0.7,
  /** 가까이 붙어 있어도 내려치기를 이만큼 연달아 쓰면 다음은 돌진 */
  slamsBeforeCharge: 3,
  /** 2. 돌진: 플레이어가 멀면 이 확률로. 예고할 때 방향을 정하고, 그 뒤로는 플레이어와 상관없이 벽까지. 맞으면 기절 */
  chargeChance: 0.2,
  /** 돌진 안 쓰고 넘어갔을 때 다음 판단까지 (초) */
  chargeSkipCd: [2, 3] as const,
  chargeWindup: 1.6,
  chargeSpeed: 210,
  chargeDmg: 26,
  stunTime: 3,
  /** 3. 오브에 이만큼 맞으면 기절 + 받는 피해 배수 */
  groggyHits: 3,
  groggyTime: 6,
  groggyMult: 2,
};

/**
 * 골렘 방 천장의 보안장치 (푸른 오브): 주기적으로 조준선을 띄움 → track 초 동안 플레이어를 따라감 → 방향을 정하고 aimTime 초 뒤 발사. 골렘도 맞음
 */
export const BOSS_ORB = { every: 4.5, track: 1.6, aimTime: 0.6, speed: 520, r: 30, dmg: 21 };

/** 노멀부터 골렘 추가 패턴 */
export const GOLEM_NORMAL = {
  /** 치명적: 대지 붕괴. HP 가 이 비율 아래로 처음 내려갈 때마다. 예고(바닥 전체 붉은 상자) 뒤 땅에 서 있으면 최대 HP × hpPct 피해 → 점프나 공중으로 피함 */
  quakeAt: [0.75, 0.5, 0.25],
  quakeWindup: 1.6,
  quakeHpPct: 0.6,
  quakeRecover: 1.0,
  /** 환경: 천장 잔해. every 초마다 n 개 (하나는 플레이어 위). warn 초 예고(세로 띠) 뒤 떨어져서 폭 w 범위에 피해 */
  rubbleEvery: [5, 7] as const,
  rubbleN: 3,
  rubbleWarn: 1.0,
  rubbleW: 64,
  rubbleDmg: 26,
};

/**
 * 코르버스 (2026-12-01 유저 패턴). 걸어서 다가오다가 every 초마다 패턴 하나:
 * 1. 칼 휘두르기: 가까우면(slashRange). 예고(앞쪽 상자) slashWindup 초 → 앞쪽 slashW × slashH (높아서 점프로 못 피함, 가로가 짧음)
 * 2. 달려들기: 준비 시작 때 플레이어 자리를 기억(최대 lungeMax) → 그 자리에 붉은 예고(폭 lungeW) → 준비 lungeWindup 초 → 점프해서 lungeAir 초 뒤 그 자리에 내려찍음
 * 3. 칼날 부메랑: 예고(낮은 띠) boomWindup 초 → 보는 방향으로 맵 폭 × boomRange 까지 날아갔다 되돌아옴. 띠 높이는 앉으면 피함 (서 있는 머리·가슴 높이), 뒤쪽은 안전
 * 고르는 법: 부메랑은 시간제(boomEvery), 그 밖에는 가까우면 휘두르기 nearSlash · 아니면 달려들기. 패턴이 끝나면 every 초 쉼
 */
export const CORVUS_AI = {
  every: [2, 3] as const,
  slashRange: 130,
  slashWindup: 0.4, slashW: 120, slashH: 170, slashDmg: 60, slashRecover: 0.45,
  lungeWindup: 1.3, lungeAir: 0.55, lungeMax: 560, lungeW: 180, lungeH: 120, lungeDmg: 61, lungeRecover: 0.6,
  /** 부메랑은 시간제: 이 간격마다 (다른 패턴 사이 쉬는 시간이 끝난 뒤) */
  boomEvery: [7, 10] as const,
  boomWindup: 0.9, boomRange: 0.5, boomSpeed: 540, boomTop: 64, boomBottom: 34, boomSize: 22, boomDmg: 54, boomRecover: 0.3,
  nearSlash: 0.6,
};
/**
 * 「(진) 코르버스」 (2026-12-01 유저 패턴). 코르버스(CORVUS_AI) 패턴에 더해:
 * 1페이즈: 그대로, 단 달려들기는 3연타 (lungeHits 번, lungeGap 초 간격으로 찌름 → 공격 중인 시간이 길어 오히려 쉬움)
 * HP 가 p2At 아래로 처음 내려가면 2페이즈 (이야기로 처음 깰 때는 컷신 c1_true_p2). 이동 속도 × p2Speed
 * 2페이즈:
 *  ① 마기 기둥: 패턴과 따로 pillarEvery 초마다 pillarN 개 랜덤 자리, 예고 pillarWarn 뒤 솟는 순간(일발형, pillarStay 초 남았다 사라짐) 그 자리에 있으면 (폭 pillarW) 물기둥처럼 천장 쪽으로 던져짐 (pillarLift, 중력 pillarGrav 배라 빨리 솟고 빨리 떨어짐) + 최대 HP × pillarHpPct
 *  ② 끌어당기기: 플레이어가 pullFrom 보다 멀면 (쿨 pullCd) 손짓 예고 pullWindup → 코앞까지 끌어당김, 피해 없음
 *  ③ 휘두르기·달려들기·부메랑 강화 (예고 × p2Windup, 피해 × p2Dmg, 부메랑은 양쪽으로)
 *  ④ 전설행동 「(이름 없음)」: legendEvery 초마다. 붉은 오라 → 맵 왼쪽·오른쪽 끝으로 달려감 → 전방 맵 전체 바닥 예고 → 팔 들고(legendRaise) 내려찍기 2번 (간격 legendGap),
 *     내려찍을 때마다 바닥 파동이 legendWaveSpeed 로 퍼짐: 땅에 있으면 최대 HP × legendHpPct + 기절 legendStun (슈퍼아머도 끊음, 점프로 피함)
 *     → 가운데로 달려오다 지쳐 주저앉음 legendTired 초 (극딜 타이밍)
 * 협력 (이야기로 처음 깰 때 2페이즈): 로스 경비대 화살 일제 사격 volleyEvery 초마다 (보스 volleyRoot 초 묶임, 피해 volleyDmg),
 *   브람 일행이 증폭 장치 전선을 끊어 두 번째 전설행동을 한 번 막음 (보스 cutStagger 초 휘청)
 */
export const TRUE_CORVUS = {
  lungeHits: 3, lungeGap: 0.32,
  /** 달려들기 연타: 노멀부터 lungeHits 번 달려듦 (2번째부터 lungeDashAim 초 자리 예고 → lungeDashTime 초 만에 이동, 잔상, 최대 lungeDashMax). 스토리·이지는 1번만, 대신 휘두른 뒤 딜레이가 (lungeHits-1)×lungeGap 만큼 더 김 */
  lungeDashAim: 0.5, lungeDashTime: 0.1, lungeDashMax: 900,
  p2At: 0.5, p2Speed: 0.6, p2Windup: 0.8, p2Dmg: 1.25,
  pillarEvery: [2.5, 4] as const, pillarEveryExtra: [1.4, 2.4] as const, pillarN: [1, 2] as const, pillarWarn: 0.9, pillarW: 84, pillarStay: 0.45, pillarHpPct: 0.3, pillarDmg: 70, pillarLift: -2150, pillarGrav: 3,
  pullFrom: 340, pullCd: [8, 11] as const, pullWindup: 1.1, pullStop: 70,
  /** 끌어당기기: 손을 뻗고 떨다가(pullWindup) → pullDrag 초 동안 점점 빨리 끌려감 (px/s: 시작도 플레이어 걷는 속도(260)보다 빨라서 반대로 걸어도 끌려가고, 끝으로 갈수록 빨려듦) */
  pullDrag: 1.8, pullV0: 280, pullV1: 900,
  /** 1페이즈 → 2페이즈 전환 연출: 무적으로 마기가 일렁이며 오라가 붉게 변하는 시간 (초) */
  p2Transform: 3.6,
  legendFirst: 10, legendEvery: [32, 40] as const, legendRun: 520, legendWindup: 2.2, legendRaise: 0.8, legendGap: 1.8,
  /** 전설행동 시작: 허공에 떠올랐다가(legendFloat 초, legendLift px) 텔레포트하듯 맵 양 끝 중 랜덤 한쪽으로 */
  legendFloat: 1.0, legendLift: 50,
  /** 탈진 조건 (이지부터, 스토리는 확정 탈진): 마지막 파동 뒤 가운데에서 버티는 유예 tiredGrace 초 동안 최대 HP 의 tiredHpPct 이상 피해를 주면 탈진(legendTired), 못 주면 탈진 없이 다시 패턴 */
  tiredGrace: 6, tiredHpPct: 0.03,
  legendWaveSpeed: 900, legendHpPct: 0.45, legendStun: 2, legendTired: 7,
  /** 전설행동 내려찍기 횟수 (노멀부터 3번, 그 아래는 2번) */
  legendWaves: 2, legendWavesExtra: 3, legendBand: 40,
  /** 마기 오라 (원형, 반지름 auraR): 안 = 시야 디버프(비네팅), 밖 = 내가 주는 피해 감소 (단계별 auraOut[단계]). 1페이즈는 3단계 고정, 2페이즈는 마기 실드 남은 양으로 3·2·1단계 (0이면 해제), 탈진 중엔 꺼짐 */
  auraR: 340, auraOut: [0, 0.2, 0.35, 0.5] as const,
  /** 2페이즈 오라 단계별 반경 (3단계 = 마기 실드 가득 = 넓음, 약해질수록 좁아져 안으로 들어가야 딜이 됨) · 1페이즈는 반경 auraP1.r, 밖 피해 감소 auraP1.out, 침식 없음 */
  auraRs: [0, 190, 260, 340] as const, auraP1: { r: 260, out: 0.3 },
  /** 마기 침식 (노멀부터, 오라 안): 오라 안에 있으면 초당 gain[오라 단계] 중첩이 쌓임 (최대 stackMax), 오라 밖이면 초당 decay 줄어듦 (코르버스가 탈진한 동안은 어디서든 decayTired). 가득 쌓이면 최대 HP 가 maxCut 만큼 줄어듦 (단계와 상관없이 같음, 중첩 비례) */
  hpRot: { stackMax: 20, gain: [0, 3, 2, 1] as const, gainMul: 0.6, decay: 4, decayTired: 6, maxCut: { normal: 0.3, hard: 0.5 } as Partial<Record<string, number>>,
    /** 하드 전용: 20중첩이 되면 코르버스가 초당 최대 HP healPct 만큼 자힐 → 오락가락하며 20중첩을 막아야 함 (쌓임 gainMul·풀림 decay 는 노멀과 같음) */
    hard: { healPct: 0.004 } },
  /** 마기 실드 (2페이즈부터): 내 공격 1번당 줄어드는 양 (0~1), 탈진 중엔 shieldHitTired. 다음 전설행동 시작 때 가득 참 */
  shieldHit: 0.012, shieldHitTired: 0.1,
  /** 대흡입 (노멀부터 새 패턴, 끌어당기기와 별개): 손 뻗어 떨기(vortexWindup) → vortexDrag 초 동안 길게 점점 빨려듦 (vortexV0 → vortexV1 px/s, 코앞 pullStop 까지) →
   *  빠져나갈 틈 vortexGap 초 (앞·뒤 예고) → 코르버스 앞뒤로 각 vortexW × vortexH 범위 공격 (점프·이동으로 피함). 쿨 vortexEvery 초 */
  vortexEvery: [18, 24] as const, vortexWindup: 1.2, vortexDrag: 3.2, vortexV0: 200, vortexV1: 640, vortexGap: 1.0, vortexW: 190, vortexH: 100, vortexDmg: 70,
  /** 전설행동 작은 파동 (노멀부터): 대기(legendWindup) 동안 예고 없이 불규칙하게 smallN 번, 큰 파동보다 빠르고(smallSpeed) 낮음 (땅에서 smallH 안이면 맞음, 점프로 피함, 일반 피해 smallDmg).
   *  첫 파동 smallFirst 초 뒤, 그다음부터 smallGap 초 간격 (한 번 점프로 둘 다 못 넘는 일 없게 간격 ≥ 점프 시간), smallEnd 초 안에 끝 (큰 파동과 겹치지 않음) */
  smallN: [2, 3] as const, smallSpeed: 1300, smallH: 44, smallDmg: 60, smallFirst: [0.3, 0.7] as const, smallGap: [0.85, 1.3] as const, smallEnd: 2.15,
  /** 2페이즈에서 마기 실드가 깨진 채 탈진한 코르버스가 받는 피해 배수 (둘 다일 때만, 골렘 기절 GOLEM_AI.groggyMult 와 같은 극딜 구간) */
  tiredMult: 2,
  /** 단검 던지기 (노멀부터 새 패턴, 칼날 부메랑과 별개): 준비 dagWindup(부메랑처럼 가로 예고) → 바라보는 쪽으로 단검 1개 dagSpeed 로 날아가 벽에 박힘 (날아갈 때만 피해 dagDmg, 높이는 부메랑과 같음) →
   *  박힌 채 dagStay 초 뒤 코르버스가 손을 뻗어(dagRecallWindup, 단검이 떨림) 회수: 직선으로 dagBackSpeed 로 돌아오며 맞으면 dagDmg. 회수 전까지 코르버스는 휘두르기만 씀. 쿨 dagEvery 초 */
  dagEvery: [13, 17] as const, dagWindup: 0.8, dagSpeed: 820, dagSize: 14, dagDmg: 54, dagRecover: 0.35, dagStay: 2.6, dagRecallWindup: 1.0, dagBackSpeed: 1100,
  volleyEvery: 15, volleyRoot: 2, volleyDmg: 600, cutStagger: 2.5,
};

/**
 * 「(진) 코르버스」 하드 리메이크 (2026-12-02 유저 구상, 하드·하드(열화판) 2페이즈만). 1페이즈와 스토리·이지·노멀은 TRUE_CORVUS 그대로.
 * 큰 패턴 2개(마기 파도 ↔ 결계 즉사)가 bigGap 초 간격으로 번갈아 나옴 (첫 번째는 2페이즈 bigFirst 초 뒤 마기 파도).
 * 큰 패턴 도중엔 까마귀·정화 구슬·대흡입·끌어당기기 타이머가 멈춤. 작은 파도·단검 던지기는 없음.
 */
export const CORVUS_HARD = {
  bigFirst: 10, bigGap: 35,
  /** 마기 침식: 쌓이는 속도 = TRUE_CORVUS.hpRot.gain × gainMul (노멀의 0.75배, 2026-12-02 0.3 → 0.45 상향). 오라 밖이어도 안 풀림:
   *  마지막으로 쌓이고 decayDelay 초 뒤부터 decayEvery 초마다 1씩 줄어듦 (새로 쌓이면 다시 처음부터) */
  rot: { gainMul: 0.45, decayDelay: 2, decayEvery: 2 },
  /** 마기 실드: 하드는 깎기 빡셈 (공격 1번당 shieldHit, 탈진 중 shieldHitTired), 마기 파도에서 충전 안 됨. 결계 즉사 중 charge 만큼(2026-12-02 1단계 → 2단계) 충전. 마기 파도 뒤 탈진을 못 시키면 failRegen(2단계) 회복.
   *  하드(열화판)는 lite 값 (Lv 20 체험용) */
  shield: { hit: 0.004, hitTired: 0.03, lite: { hit: 0.012, hitTired: 0.1 }, charge: 2 / 3, failRegen: 2 / 3 },
  /** 마기 기둥: 맵에 평균 pillarAvg 개쯤 있게 계속 솟아남 (솟아 있는 + 예고 중 수가 적으면 pillarEvery 초마다 1개), 최대 HP pillarHpPct 피해 */
  pillarAvg: 2, pillarEvery: [0.25, 0.6] as const, pillarHpPct: 0.2,
  /** 끌어당기기(단순): 이 거리 밖이면 씀 */
  pullFrom: 240,
  /** 대흡입 마지막 공격: 코르버스 둘레 바닥 넓게 (양옆 vortexR, 높이 vortexH: 점프로 피함), 맞으면 vortexStun 초 기절 */
  vortexR: 330, vortexH: 40, vortexStun: 1.5,
  /** 전설행동 마기 파도: 양옆 기둥 벽(각각 맵 폭의 wallPct, 닿으면 최대 HP wallHpPct 피해 + 안쪽으로 튕김) →
   *  waves 번: 왼쪽·오른쪽 중 랜덤으로 텔레포트(tpTime) → 팔 들기(raise) → 즉사 파도.
   *  파도 사이 간격 = 점프 여유 gap(랜덤) (반대쪽에서 쏘면 파도가 맵을 건너는 시간만큼 더 기다림 → 어디 서 있든 두 파도가 gap 초 이상 떨어져 옴) */
  wave: { wallPct: 0.15, wallHpPct: 0.7, wallPush: 520, waves: 5, tpTime: 0.35, raise: 0.5, gap: [0.9, 1.6] as const },
  /** 마기 파도 준비 (2026-12-02 유저): 코르버스가 첫 자리(한쪽 벽 안쪽)로 먼저 텔레포트 → 양옆 기둥 벽이 맵 끝에서 close 초 동안 서서히 좁혀 옴 →
   *  자세를 낮추고 발도 자세 draw 초 → 그제야 가운데 공간 붉은 예고 → warnLead 초 뒤 첫 파도 (팔 들기 raise 부터, 그다음은 위와 같음) */
  wavePrep: { close: 3, draw: 1, warnLead: 1 },
  /** 큰 패턴 준비 중 화면 위 경고 문구 · 결계 즉사 준비 중 왼쪽 대사 (2026-12-02 유저 문구) */
  alert: {
    wave: '코르버스가 강한 공격을 준비합니다. 중앙으로 이동하세요.',
    purge: '코르버스가 공간을 휩쓸 강한 공격을 준비합니다. 결계 안으로 피하세요.\n마력 구체를 공격해 결계를 펼치세요.',
    purgeShout: '내 마력으로 막을게! 모두 힘을 모아줘!',
  },
  /** 결계 즉사: 코르버스가 중앙 위(liftY px 위)로 떠오름 → 맵 랜덤 자리(구체는 땅에서 sealY 위에 떠 있고 orbR 반지름으로 그리되, 맞는 범위는 땅 바로 위부터 구체 위까지 세로로 긴 상자)에 파란 구체(magi_seal) →
   *  charge 초 준비(까마귀떼 환상이 좌우에서 몰려옴) → attack 초 동안 결계 밖 플레이어 즉사 (기둥 잠깐 꺼짐) → 착지 land 초.
   *  구체를 깨면 반지름 barrierR 결계: 안은 무적 + 초당 cleanse 중첩 정화 */
  purge: { liftY: 330, rise: 1.0, sealY: 70, orbR: 24, charge: 8, attack: 5, land: 1.2, barrierR: 110, cleanse: 8 },
  /** 정화 구슬: every 초마다 허공에 1개 (큰 패턴 시작 noBefore 초 전부터는 안 나옴), speed px/s 로 천천히 다가옴, 먹으면 침식 −cleanse */
  orb: { every: 25, noBefore: 5, speed: 70, r: 16, cleanse: 10, life: 20 },
  /** 까마귀 날리기: every 초마다 n 마리 (맵에 최대 max), 부딪히면 침식 +1 */
  crows: { every: 20, n: 2, max: 4 },
};

/**
 * 「(진) 코르버스」 스토리 난이도 (2026-12-02 유저 기획): 하드 2페이즈 구조(큰 패턴 마기 파도 ↔ 결계 즉사, 정화 구슬, 실드 실패 회복)를 쓰되 쉽게 덜어낸 판.
 * 1페이즈: 달려들기 1회, 칼날 부메랑·단검 없음. 2페이즈: 대흡입·까마귀 없음, 끌어당기기·정화 구슬 있음, 침식은 시야 방해만 (최대 HP 안 줄고 자힐 없음).
 * 오라 밖 피해 감소는 두 페이즈 모두 auraOut 고정. 마기 파도는 벽 없이 코르버스가 한쪽에 고정된 채 waves 번, 맞으면 최대 HP waveHpPct (방어력 무시, 기절 없음).
 * 결계 즉사는 준비 purgeCharge 초, 즉사 대신 시전 중 처음 결계 밖에 있던 순간 한 번만 현재 HP 의 purgeHpPct 피해 (결계를 들락거려도 패턴당 1번)
 */
export const CORVUS_STORY = {
  auraOut: 0.2,
  shield: { hit: 0.025, hitTired: 0.1 },
  pillarAvg: 1,
  waves: 3, waveHpPct: 0.3,
  purgeCharge: 10, purgeHpPct: 0.9,
};

/**
 * 「(진) 코르버스」 노멀 난이도 (2026-12-03 유저 기획, 하드 2페이즈 구조에서 즉사·자힐을 뺀 중간판).
 * 1페이즈: 3연 달려들기·칼날 부메랑, 단검 없음. 2페이즈: 큰 패턴 순환(마기 파도 ↔ 결계 즉사), 대흡입·까마귀·작은 파동·단검 없음, 끌어당기기·정화 구슬 있음.
 * 오라 밖 피해 감소 auraOut (1·2·3단계 20/30/40%, 1페이즈 30% 그대로). 침식은 최대 HP 30% 까지(자힐 없음).
 * 마기 파도: 벽(맵 폭의 wallPct, 닿으면 wallHpPct), 텔레포트, waves 번, 맞으면 최대 HP waveHpPct (즉사 아님). 결계 즉사는 하드와 같음 (준비 8초, 즉사)
 */
export const CORVUS_NORMAL = {
  auraOut: [0, 0.2, 0.3, 0.4] as const,
  pillarAvg: 1.5, pillarHpPct: 0.1,
  wallPct: 0.1, wallHpPct: 0.5,
  waves: 4, waveHpPct: 0.6,
};

/** 앉으면 플레이어 몸 위쪽이 이만큼(키 비율) 내려간 것으로 침 (칼날 부메랑 피하기) */
export const CROUCH_TOP = 0.55;

/**
 * 폭풍부리 그레이븐 (2026-12-01 유저 패턴, 스토리 기준). 걸어서 다가오다가 every 초마다 패턴 하나 (같은 패턴 두 번 연속 안 함):
 * 1. 급강하: 하늘로 날아올라 사라짐(안 맞음) → 플레이어 자리에 한 번 예고(diveWarn) → 내리꽂힘(폭 diveW) → 한참 못 움직임(diveRecover, 극딜 타이밍)
 * 2. 깃털 날리기: 가운데 위(featherY)로 날아가 자리 잡음 → 날갯짓하며 플레이어 쪽 부채꼴로 작은 깃털 featherN 개 (간격 featherEvery, 퍼짐 ±featherSpread 도) → 내려옴
 * 3. 폭풍 날갯짓: 날개를 펼쳤다가(gustWindup) gustTime 초 동안 플레이어를 반대쪽으로 밀어냄 (피해 없음)
 * 4. 전방 쪼기 (일반 공격): 가까우면. 예고 peckWindup → 앞 peckW × 높이 peckH (점프로 못 피함)
 * 고르는 확률 [쪼기, 급강하, 깃털, 날갯짓]: 가까우면 near, 멀면 far
 */
export const GRAVEN_AI = {
  every: [1.4, 2.2] as const,
  peckRange: 120, peckWindup: 0.5, peckW: 120, peckH: 160, peckDmg: 40, peckRecover: 0.5,
  diveCrouch: 0.35, riseSpeed: 1100, hideWait: 0.5, diveWarn: 1.0, diveW: 170, diveSpeed: 1500, diveDmg: 55, diveRecover: 2.4,
  featherY: 210, flySpeed: 420, featherN: 20, featherEvery: 0.13, featherSpeed: 280, featherSpread: 35, featherR: 6, featherDmg: 20,
  gustWindup: 0.5, gustTime: 1.6, gustPush: 320,
  near: [0.5, 0.15, 0.15, 0.2] as const,
  far: [0, 0.4, 0.4, 0.2] as const,
};

/** 하드에서만 바뀌는 골렘 패턴: 잔해에 맞으면 rubbleStun 초 기절, 대지 붕괴는 즉사 (점프로 피하는 건 같음) */
export const GOLEM_HARD = { rubbleStun: 1, quakeKill: true };

export const COIN = { life: 30, blinkLast: 5, size: 14 };
/** 떨어진 골드 동전 그림: 동전 하나의 금액이 min 이상이면 그 동전 (위에서부터 검사) */
export const COIN_KINDS = [
  { min: 100, img: 'gold' },
  { min: 50, img: 'silver' },
  { min: 10, img: 'iron' },
  { min: 0, img: 'bronze' },
] as const;
export type CoinImg = (typeof COIN_KINDS)[number]['img'];
export const coinKind = (amt: number): CoinImg => COIN_KINDS.find(k => amt >= k.min)!.img;
/** 동전 그림 한 바퀴: 프레임 수와 초당 프레임, 그림 배율 (16px 그림 × scale) */
export const COIN_ANIM = { frames: 6, fps: 6, scale: 2 };
/** 땅에 떨어진 물건 (줍는 범위 크기, 사라지는 시간은 COIN 과 같음) */
export const ITEM_DROP = {
  size: 24,
  /** 인벤토리에서 버린 물건: 이 시간(초) 동안 아무도 못 주움 (붉은 틴트) */
  lock: 2,
};

/** (진) 코르버스 오라 반경·밖 피해 감소 (1페이즈는 고정, 2페이즈는 단계별) */
export function corvusAuraRadius(phase: number | undefined, lv: number) {
  return (phase ?? 1) < 2 ? TRUE_CORVUS.auraP1.r : TRUE_CORVUS.auraRs[lv] ?? 0;
}
export function corvusAuraOut(phase: number | undefined, lv: number, normal = false) {
  return (phase ?? 1) < 2 ? TRUE_CORVUS.auraP1.out : (normal ? CORVUS_NORMAL.auraOut : TRUE_CORVUS.auraOut)[lv] ?? 0;
}
