// 맵 데이터 (기획서 8장). 좌표 단위는 월드 픽셀, 화면 높이 540 기준.
// 학교에서 왼쪽으로 쭉 들어가는 구성: 학교 → 뒷숲 → 원소 슬라임 서식지 → 갈림길 → (가운데 포탈) 경비기계 A·B 지역 → 공방 입구
import type { Element } from './elements';
import type { MonsterId } from './monsters';
import { EM_BARG_VISIT, EM_COLLAPSE, EM_FAREWELL, EM_MASTER, EM_MEDITATE, EM_SEALED, EM_SPAR, EM_SPAR_SECONDS, EM_START, EM_TRIAL, EM_TRIAL2, EM_WAVES, EM_WAVES2, EM_WAVE_SIZE } from './emberStory';
import { EL_AWAY, EL_CLASS, EL_SEVEN, EL_START, EL_TRIAL, EL_UNDER_OPEN, EL_VOID, VOID_SPACE, elCatalysts } from './elemStory';
import { C1_RAID_DONE, C1_RAID_PENDING, MORI_ESCORT, TUT_DONE, type Cond } from './npcs';
export const GROUND_Y = 470;
/** 슬라임 숲 배경 (학교 뒷숲·원소 슬라임 서식지). 1672×941, 바닥 풀 윗면이 위에서 768px */
const FOREST_BG: { imgs: [string, string, string]; groundY: number } = { imgs: ['forest_morning', 'forest_day', 'forest_night'], groundY: 768 };

export interface Platform { x: number; y: number; w: number; h?: number }
/** when: 이 조건이 맞을 때만 보이고 탈 수 있음 (npcs.ts 의 Cond) */
export interface Portal {
  x: number; to: MapId; toX: number; label: string; when?: Cond;
  /** 포탈이 서 있는 높이 (발 높이, 없으면 땅) / 도착 높이 (없으면 땅) */
  y?: number; toY?: number;
  /** 들어가기 전에 물어봄 */
  confirm?: string;
  /** 갈 곳 고르기 (대화창 선택지). 있으면 to·toX 대신 고른 곳으로 */
  choose?: { label: string; to: MapId; toX: number }[];
  /** 보스 방 입장 포탈: 난이도를 골라 들어감 (bosses.ts 의 id). confirm 문구를 같이 보여 줌 */
  boss?: string;
  /** 닫힌 포탈: ↑ 를 누르면 이 글만 뜨고 안 들어가짐 (나중에 열 곳. to 는 아무 맵이나) */
  closed?: string;
  /** 던전 방: 몬스터 웨이브를 다 잡아야 나타남 */
  afterClear?: boolean;
}
/** id: 'prof'(교수님), 'shop'(매점), 'smith'(대장장이) 는 특수 NPC, 나머지는 npcs.ts 의 대화 NPC. when: 이 조건이 맞을 때만 서 있음 */
export interface Npc { id: string; x: number; /** 발이 닿는 높이 (없으면 땅) */ y?: number; when?: Cond }
export interface Sign { x: number; text: string }
/** 몬스터 나오는 자리. elem = 원소 슬라임의 원소, y 가 없으면 땅 위 (날아다니는 몬스터는 몸 위쪽 y) */
/** tag = 이름표 (퀘스트에서 이 자리 몬스터만 셀 때) */
export interface Spawn {
  x: number; mob: MonsterId; elem?: Element; y?: number; once?: boolean; elite?: import('./monsters').EliteAffix[]; tag?: string;
  /** 보스 방: 상호작용을 해야 싸움이 시작됨 (그 전엔 가만히) */
  dormant?: boolean;
  /** 다시 나올 때 시간대별 chance 확률로 mob 대신 나오는 몬스터 (맵에 동시에 하나만, 적지 않은 시간대는 안 나옴). 성실한 꿀벌 */
  rare?: { mob: MonsterId; chance: Partial<Record<'morning' | 'day' | 'night', number>> };
}

export type MapId = 'school' | 'field' | 'field2' | 'crossroad' | 'guard_a' | 'guard_b' | 'workshop_gate' | 'dorm' | 'guard_a_quiet' | 'workshop' | 'under_trial' | 'under_cleared' | 'under' | 'golem_room' | 'golem_scene'
  | 'school_hall' | 'school_hallway' | 'classroom_sword' | 'classroom_magic' | 'classroom_bow' | 'my_workshop' | 'road'
  | 'dungeon1' | 'dungeon2' | 'dungeon3' | 'training' | 'town' | 'town_raid' | 'honey_field' | 'bee_farm' | 'gather_test'
  | 'auditorium' | 'training_wing' | 'training_room' | 'training_joint' | 'training_joint2'
  | 'swamp' | 'mine_entry' | 'mine_mid' | 'refinery'
  | 'hideout_gate' | 'hideout' | 'hideout_back' | 'hideout_store'
  | 'canyon' | 'canyon_trial' | 'canyon_trial2' | 'canyon_rest' | 'maple_path' | 'maple_grove' | 'maple_ridge' | 'maple_spar' | 'maple_mist' | 'maple_deep' | 'outpost' | 'outpost_scene'
  | 'sluice1' | 'sluice2' | 'reservoir' | 'reservoir_scene' | 'hideout_empty'
  | 'training_under' | 'training_trial' | 'void_space';

export interface MapDef {
  name: string;
  width: number;
  /**
   * 배경 그림 (assets/img/bg/ 아래 파일 이름, .png 빼고). groundY = 그림에서 발이 닿는 줄(픽셀).
   * 그림 맨 위가 맵 맨 위(top, 없으면 0)에, 그 줄이 땅 높이에 오도록 그림 크기를 맞춘다. 맵 폭은 그림 폭에 맞춰 둔다.
   */
  bg?: { img: string; groundY: number };
  /** 발판 색 [몸통, 윗줄] (없으면 갈색 + 풀) */
  platColor?: [number, number];
  /**
   * 시간대별 배경 그림 [아침, 낮, 밤] (assets/img/bg/, .png 빼고). 시간대가 바뀌기 직전에 부드럽게 섞인다.
   * 그림 맨 아래가 화면 맨 아래에, 그림의 groundY 줄(픽셀, 바닥 타일 윗면)이 땅 높이에 오게 크기를 맞춘다.
   * 맵 가운데에 놓고, 맵보다 넓은 양옆·화면보다 높은 위쪽은 잘려도 됨
   */
  bgTime?: { imgs: [string, string, string]; groundY: number };
  /**
   * 배경 위에 세우는 그림 (건물 등). x = 가운데, groundY = 그림에서 땅에 닿는 줄(픽셀), scale = 그림 배율.
   * 시간대에 따라 색이 바뀜 (밤엔 어둡고 푸르게)
   */
  props?: { img: string; x: number; groundY: number; scale: number }[];
  /** 플레이어·몬스터가 움직일 수 있는 범위 [왼쪽 x, 오른쪽 x] (없으면 맵 전체). 그림 양옆 전경까지는 못 가게 */
  walk?: [number, number];
  /** 조건이 맞으면 같은 자리의 다른 맵으로 바뀜 (몬스터 없는 맵 → 있는 맵 등) */
  becomes?: { when: Cond; to: MapId; x?: number; y?: number };
  /** 실내 맵: 밤이어도 화면을 어둡게 하지 않음 (시간은 그대로 흐름) */
  indoor?: boolean;
  /** 세로로 긴 맵: 맵 맨 위 y (음수, 없으면 한 화면) */
  top?: number;
  /** 배경을 그림·하늘 대신 한 가지 색으로 */
  bgColor?: number;
  /** 보스 방 천장 보안장치 위치 */
  orb?: { x: number; y: number };
  /** 바닥에서 천천히 도는 마법진: 가운데 x, 색, 지름, 납작한 정도 */
  circle?: { x: number; color: number; size: number; squash: number };
  /** 여기서 쓰러지면 학교 대신 이곳에서 깨어남 */
  respawn?: { map: MapId; x: number; y?: number };
  /** 몬스터가 없는 안전 지대: 체력이 천천히 회복 */
  safe?: boolean;
  /** 결계: 웨이브를 다 잡기 전에는 귀환·보스 이동이 막히고 이 말이 뜸 (포탈은 closed 로 막음). 들어올 때마다 웨이브 처치 수는 처음부터 */
  sealed?: string;
  /** 음침한 분위기: 화면이 어두워지고 안개가 낌 */
  gloom?: boolean;
  /** 탈것을 못 탐 (들어오면 내림) */
  noMount?: boolean;
  /** 대련: seconds 초를 버티면 flag = 1. 지지 않음 (HP 1 아래로 안 내려감). 상대 mob 은 x 에서 나옴 */
  spar?: { mob: MonsterId; x: number; seconds: number; flag: string };
  /** 희뿌연 안개 + 역광 (마법사 1막 미지의 공간): x, y = 빛 가운데 (보석 자리) */
  haze?: { x: number; y: number };
  /** 촉매 시험 (마법사 1막): Z = 지금 평타 원소로 쏘는 마력탄, C = 촉매 전환(원소 바꾸기), 다른 스킬은 잠김 */
  catalyst?: boolean;
  /** 코드로 그리는 임시 배경 (maple = 단풍 협곡) */
  deco?: 'maple';
  /** 던전 방: 몬스터가 웨이브로 나옴 (spawns 대신). 한 웨이브를 다 잡으면 다음, 다 끝나면 afterClear 포탈이 열림 */
  waves?: Spawn[][];
  /**
   * 한 번만 줍는 물건 (↑ 로 주움, 주우면 영영 사라짐: 플래그 got_<id>). when = 이 조건일 때만 보임.
   * y = 발이 닿는 높이 (없으면 땅). 그림이 없으면 흰 상자
   */
  pickups?: { id: string; x: number; y?: number; item: string; when?: Cond; /** 주울 때 플레이어 머리 위 말풍선 */ say?: string }[];
  /** 채집물 (gather.ts 의 GATHER_NODES 종류). y = 발이 닿는 높이 (없으면 땅) */
  gathers?: { x: number; y?: number; node: string }[];
  /** 던전 마지막 방: 다 잡으면 주는 보상 */
  clearReward?: { gold: number; exp: number };
  /** 들어오면 컷신 (위에서부터 처음 맞는 것 하나). 컷신 안 효과로 조건이 바뀌게 해서 한 번만 나오게 */
  enterScene?: { when: Cond; cutscene: string }[];
  /**
   * 변장 검사 (2026-12-01 까마귀단 아지트): when 이 안 맞으면(변장을 벗으면) 가장 가까운 NPC 가 say 를 외치고 to·toX 로 쫓아냄.
   * 컷신 중에는 안 함
   */
  dress?: { when: Cond; to: MapId; toX: number; say: string; /** 외치는 NPC 후보 (없으면 아무나) */ by?: string[] };
  /** 같이 싸우는 이야기 NPC (allies.ts NPC_ALLY): when 이 맞는 동안 (맞게 되면 그 NPC 자리·플레이어 뒤에 나타남, 무적) */
  allyNpcs?: { npc: string; when?: Cond }[];
  /** 동급생 둘(내 직업이 아닌 두 직업)이 같이 싸움 (무적, 수치 allies.ts) */
  allies?: boolean;
  platforms: Platform[];
  portals: Portal[];
  npcs: Npc[];
  signs: Sign[];
  spawns: Spawn[];
}

/** 공방 지하: 골렘 퀘스트(mg11) 하는 중, 또는 지하 시험(mg10)은 끝났는데 mg11 을 못 받음 */
const MG11_WAIT: Cond = { any: [{ quest: 'mg11', state: 'active' }, { all: [{ quest: 'mg10', state: 'done' }, { quest: 'mg11', state: 'none' }] }] };
/** 동급생 마법사 (검사·궁수만 보임) 이 서 있는 조건 */
const friend = (c: Cond): Cond => ({ all: [{ not: { cls: 'mage' } }, c] });
/** 동급생 검사 (마법사에게만 보임, 동급생 마법사와 같은 자리) 가 서 있는 조건 */
const wfriend = (c: Cond): Cond => ({ all: [{ cls: 'mage' }, c] });

// ---- 튜토리얼 입학식 (2026-11-25) ----
/** 튜토리얼 동급생 셋: 내 직업이 아닌 둘만 서 있음. 직업별 자리 [검사, 마법사, 궁수] */
const trio = (xs: [number, number, number], c: Cond): Npc[] =>
  (['warrior', 'mage', 'archer'] as const).map((cls, i) => ({ id: `${cls}_friend`, x: xs[i], when: { all: [{ not: { cls } }, c] } as Cond }));
/** 입학식 동안 (강당에 영주님·교수님·신입생): 장면 2 ~ 벌청소 */
const CEREMONY: Cond = { any: [{ quest: 'tu1', state: 'active' }, { quest: 'tu1', state: 'ready' }, { quest: 'tu2', state: 'active' }] };
/** 튜토리얼 벌청소 쓰레기 (tu2 하는 동안만) */
const trash = (id: string, x: number) => ({ id, x, item: 'trash', when: { quest: 'tu2', state: 'active' } as Cond });
/** 훈련동 복도 문 자리: 개인 훈련장 · 훈련실 · 나중에 열 곳 */
const WING_DOORS = [450, 850, 1180];
/** 훈련실 맨 오른쪽: 합동 훈련실 포탈 */
const ROOM_JOINT_X = 1320;
/** 합동 훈련실 (튜토리얼 장면 맵) 공통: 동급생 둘이 같이 싸움, 카일라 교관, 나가면 훈련실 */
const jointRoom = (spawns: Spawn[], scene?: { when: Cond; cutscene: string }): MapDef => ({
  name: '합동 훈련실', width: 1200, indoor: true, bgColor: 0x2e2630, allies: true, bg: { img: 'school_training_room', groundY: 819 },
  platforms: [],
  portals: [{ x: 70, to: 'training_room', toX: ROOM_JOINT_X - 80, label: '훈련실' }],
  npcs: [{ id: 'kyla', x: 200 }], signs: [], spawns,
  respawn: { map: 'training_room', x: 200 },
  enterScene: scene ? [scene] : undefined,
});

/** 무리 배치: 자리마다 [첫 x, 발 높이] 에 3마리씩 gap 간격 (땅·발판 몬스터는 살짝 위에서 내려앉음) */
const packs = (mob: MonsterId, gap: number, spots: readonly (readonly [number, number])[]): Spawn[] =>
  spots.flatMap(([x, floor]) => [0, 1, 2].map(i => ({ x: x + i * gap, mob, y: floor - 90 })));

const slimes = (xs: [number, number?][]): Spawn[] => xs.map(([x, y]) => ({ x, mob: 'slime', y }));

/**
 * 공방 지하 모양 (배경 under.png 1024×1536, 땅 줄 1421 → 폭 1200, 맵 맨 위 -1195). 화면 양옆 여백이 없게 넓힘, 그림 위쪽은 화면 밖으로 넘어가도 됨:
 * 맨 위 가운데 발판(시작) + 양옆 발판 4개씩 (가운데는 비움) + 바닥. 발판 간격은 점프로 오를 수 있게 (125).
 * 맨 위 발판 위로는 천장까지 넉넉히 비워 둠
 */
const UNDER = (() => {
  const width = 1200, mapTop = -1195, mid = width / 2;
  const top = GROUND_Y - 125 * 5;
  const rows = [GROUND_Y - 125, GROUND_Y - 250, GROUND_Y - 375, GROUND_Y - 500];
  const platforms: Platform[] = [{ x: mid - 120, y: top, w: 240 }];
  for (const y of rows) platforms.push({ x: 40, y, w: 400 }, { x: width - 440, y, w: 400 });
  const spawns: Spawn[] = [
    { x: 160, mob: 'guard_c', y: rows[0] - 60 }, { x: 900, mob: 'guard_c', y: rows[1] - 60 }, { x: 200, mob: 'guard_c', y: rows[3] - 60 }, { x: 900, mob: 'guard_c' },
    { x: 320, mob: 'guard_d', y: rows[1] - 40 }, { x: 980, mob: 'guard_d', y: rows[2] - 40 }, { x: 580, mob: 'guard_d', y: rows[0] - 60 }, { x: 280, mob: 'guard_d', y: GROUND_Y - 120 },
  ];
  return { width, mapTop, mid, top, platforms, spawns };
})();
/**
 * 던전 방: 배경 그림 하나, 왼쪽 포탈 = 나가기(공방 지하), 오른쪽 포탈 = 다음 방 (다 잡아야 나타남). 쓰러지면 공방 지하에서 깨어남
 */
function dungeonRoom(name: string, img: string, groundY: number, width: number, walk: [number, number] | undefined, next: MapId | null, waves: Spawn[][], clearReward?: { gold: number; exp: number }): MapDef {
  const [l, r] = walk ?? [0, width];
  const portals: Portal[] = [{ x: l + 70, to: 'under', toX: 150, label: '나가기' }];
  if (next) portals.push({ x: r - 70, to: next, toX: 220, label: '다음 방', afterClear: true });
  return {
    name, width, indoor: true, walk, bgColor: 0x15121e, bg: { img, groundY },
    platforms: [], portals, npcs: [], signs: [], spawns: [], waves, clearReward,
    respawn: { map: 'under', x: UNDER.mid, y: UNDER.top },
  };
}

/** 골렘 방 배경 golem_room.png 1774×887, 땅 줄 714 → 폭 1168. 양옆 전경(그림 x 230 / 1545 밖)으로는 못 감 */
const GOLEM_ROOM = { width: 1168, walk: [151, 1017] as [number, number], mid: 584 };

/** 마법 학교 맵에서 훈련장 포탈 자리 (가운데 오른쪽, 매점과 대장장이 사이) */
const SCHOOL_TRAINING_X = 1280;
/** 마법 학교 맵에서 건물 정문 자리 */
const SCHOOL_DOOR_X = 1018;
/** 학교 홀 그림 속 복도로 가는 아치 통로 자리 */
const HALL_ARCH_X = 499;
const HALL_DORM_X = 1346;
/** 마법 학교 맵 오른쪽 끝: 마을 가는 포탈 (예전 기숙사 포탈 자리) */
const SCHOOL_TOWN_X = 1620;
/** 마을 오른쪽 끝: 영지 가도 포탈 (2026-12-01, 마을이 길의 중심) */
const TOWN_ROAD_X = 1620;
/** 마을 2층 발판 (채집 공간 임시 포탈) */
const TOWN_GATHER = { x: 1290, y: 360, w: 160, portal: 1370 };
/** 채집 공간 (임시): 좁은 맵 4층. 층마다 발 높이 (1층 = 땅) */
const GATHER_MAP = { width: 1000, floors: [GROUND_Y, 360, 250, 140], left: 140, w: 760 };
/** 영지 가도: 3층 (땅 · 2층 발판 2개 · 3층 발판 1개). 2026-12-04 사냥 손맛 */
const ROAD = { width: 1200, y: 360, top: 250 };
/** 1장 Q2 영지 가도 도난품: [id, x, 발 높이(없으면 땅), 주울 때 혼잣말] */
const STOLEN: [string, number, number | undefined, string][] = [
  ['c1_goods1', 265, undefined, '(은식기다. 내가 찾는 물건이 아니다.)'],
  ['c1_goods2', 315, ROAD.y, '(금반지다. 이것도 아니다.)'],
  ['c1_goods3', 710, undefined, '(구리 냄비다. 이것도 아니다.)'],
  ['c1_goods4', 925, ROAD.y, '(털실 뭉치다. 이것도 아니다.)'],
  ['c1_goods5', 1100, undefined, '(빵 바구니다. 내 물건은 여기 없다.)'],
];
/** 1장 광산 뒷갱도 중층: 마나폰이 나타나는 빈 발판 (가운데, 발 높이) */
const MID_PHONE = { x: 720, y: 360 };
/** 붉은 바람 협곡: 폭 (1080 높이 2화면 = 3840 그림 기준 1.5배쯤), 오른쪽 끝 감시초소 포탈 자리 */
const CANYON = { width: 2000, gate: 1920, sluice: 1750 };
/**
 * 협곡 지형 (2026-12-05): 땅(1층) 위로 4층, 110px 씩. 2층 360 · 3층 250 · 4층 140 · 5층 30.
 * 5층 왼쪽 = 명상 자리, 오른쪽 위 발판(1700~2000) = 「단풍 벼랑길」 포탈
 */
const CANYON_PLATFORMS: Platform[] = [
  { x: 200, y: 360, w: 300 }, { x: 940, y: 360, w: 320 }, { x: 1560, y: 360, w: 280 },
  { x: 560, y: 250, w: 340 }, { x: 1260, y: 250, w: 280 },
  { x: 880, y: 140, w: 300 }, { x: 1520, y: 140, w: 250 },
  { x: 1120, y: 30, w: 320 }, { x: 1700, y: 30, w: 300 },
];
/** 명상 자리 (5층) */
export const CANYON_SEAT = { x: 1280, y: 30 };
/** 협곡 5층 오른쪽 끝 → 단풍 벼랑길 (1장을 끝내면 열림) */
const CANYON_MAPLE = { x: 1900, y: 30 };
const CANYON_PORTALS: Portal[] = [
  { x: 70, to: 'hideout_store', toX: 950, label: '까마귀단 아지트' },
  // 그레이븐 뒤: 저기 아래 수문 관리소 (던전)
  { x: CANYON.sluice, to: 'sluice1', toX: 140, label: '버려진 옛 수문 관리소', when: { quest: 'c1q15', state: 'done' } },
  { x: CANYON.gate, to: 'outpost', toX: 200, label: '폐허 감시초소', confirm: '강력한 기운이 느껴집니다. 이동하시겠습니까?', boss: 'graven' },
  { ...CANYON_MAPLE, to: 'maple_path', toX: 140, label: '단풍 벼랑길', when: { quest: 'c1q17b', state: 'done' } },
];
/** 협곡 3곳(평소·결계전·탈진)이 같이 쓰는 모습 */
const canyonLook = { name: '붉은 바람 협곡', width: CANYON.width, bgColor: 0x5a2c22, top: -190, bg: { img: 'canyon', groundY: 819 }, platforms: CANYON_PLATFORMS, platColor: [0x6a2a22, 0xd8744a] as [number, number] };
/** [???] 한 웨이브: 1층~5층 높이에 걷는 형상 7 + 비행 형상 3 혼합 (y = 몸 위쪽) */
const SHADE_WAVE: Spawn[] = ([[250, 390], [520, 180], [760, 400], [900, 60], [1080, 280], [1220, -40], [1400, 170], [1560, 400], [1750, 70], [1900, 280]] as const)
  .slice(0, EM_WAVE_SIZE).map(([x, y], i) => ({ x, y, mob: i === 1 || i === 3 || i === 6 ? 'shade_fly' : 'shade' }));
/** 단풍 벼랑길 ~ 깊은 골짜기 (검사 1막 후반). 배경 그림 + 낙엽 연출 */
const MAPLE = { width: 1800 };
const maple = (name: string, img: string, platforms: Platform[]) => ({
  name, width: MAPLE.width, bgColor: 0x7a3f2a, bg: { img, groundY: 819 }, deco: 'maple' as const, platforms, platColor: [0x5a3a2a, 0xe0702a] as [number, number],
});
/** 수련터 상층: 계단 발판 2개 위의 장일도 거점 (3층) */
export const JANG_SEAT = { x: 900, y: 140 };
const RIDGE_PLATFORMS: Platform[] = [{ x: 420, y: 360, w: 240 }, { x: 620, y: 250, w: 200 }, { x: 780, y: JANG_SEAT.y, w: 320 }, { x: 1300, y: 360, w: 300 }];
/** 학교에 들어오면 검사 개인 스토리 1막 시작 */
const EM_ENTER = { when: EM_START, cutscene: 'em_start' };
/** 학교에 들어오면 마법사 개인 스토리 1막 시작 (기숙사 폭발 장면) */
const EL_ENTER = { when: EL_START, cutscene: 'el_start' };
/** 훈련장 지하에 엘린 교수가 있는 동안 */
const EL_UNDER_ELIN: Cond = { all: [EL_UNDER_OPEN, { flag: 'el_back', lt: 1 }] };
/** Q16 하는 중 */
const Q16: Cond = { quest: 'c1q16', state: 'active' };
/** 까마귀단 아지트 생활구역: 폭, 외곽 입구에서 들어오는 자리 (오른쪽 끝) */
const HIDEOUT = { width: 2000, gate: 1840 };
/** 아지트 변장: 까마귀단 후드·유니폼 둘 다 치장 칸에 낌 */
export const CROW_DRESS: Cond = { all: [{ wear: 'crow_hood' }, { wear: 'crow_uniform' }] };
/** 원소 슬라임 서식지 왼쪽 위 발판 (꿀 슬라임 서식지 포탈) */
const FIELD2_HONEY = { x: 40, y: 240, w: 170, portal: 110 };
/** 학교 복도 그림 속 강의실 문 자리 (왼쪽부터 검술과 · 마법학과 · 궁술과 · 나중 직업 2개) */
const HALLWAY_DOORS = [261, 569, 880, 1197, 1516];
/** 강의실 그림 속 교탁 자리 */
const CLASSROOM_PROF_X = 916;
/** 강의실 맵 (그림은 같고, 나가면 그 강의실 문 앞으로) */
const classroom = (name: string, door: number, cls: 'warrior' | 'mage' | 'archer'): MapDef => ({
  name, width: 1367, safe: true, indoor: true, bg: { img: 'school_classroom', groundY: 791 },
  platforms: [],
  portals: [{ x: 70, to: 'school_hallway', toX: HALLWAY_DOORS[door], label: '학교 복도' }],
  ...(cls === 'warrior' ? { enterScene: [EM_ENTER] } : cls === 'mage' ? { enterScene: [EL_ENTER] } : {}),
  // 교수님(내 학과 교수님)은 내 학과 강의실 교탁 앞에만 서 있음
  // 「모리의 서당개 프로젝트」 도강 작전: 앞줄 빈자리 · 변장한 모리 (2026-12-04)
  // 마법사 1막: 루시안이 엘린 교수와 이야기 중 (el_class) · 엘린 교수가 훈련장 지하에 간 동안은 [교탁]이 교수님 메뉴를 대신
  npcs: [
    { id: 'prof', x: CLASSROOM_PROF_X, when: { all: [{ cls }, { not: EL_AWAY }] } },
    { id: 'lectern', x: CLASSROOM_PROF_X, when: { all: [{ cls }, EL_AWAY] } },
    { id: 'lucian', x: 740, when: { all: [{ cls }, EL_CLASS] } },
    { id: 'class_seat', x: 620, when: { all: [{ cls }, MORI_ESCORT] } },
    { id: 'mori_d', x: 520, when: { all: [{ cls }, MORI_ESCORT] } },
  ], signs: [], spawns: [],
});

export const MAPS: Record<MapId, MapDef> = {
  school: {
    // 배경: 아침·낮·밤 그림 (그림 맨 아래 타일 = 땅) + 가운데 학교 건물.
    // 그림 위쪽 여유만큼 맵을 위로 늘려서(top) 점프하면 카메라가 조금 따라 올라감
    name: '마법 학교', width: 1700, safe: true, top: -150,
    bgTime: { imgs: ['school_morning', 'school_day', 'school_night'], groundY: 584 },
    props: [{ img: 'school_building', x: 850, groundY: 678, scale: 0.75 }],
    platforms: [{ x: 250, y: 360, w: 160 }, { x: 1290, y: 360, w: 160 }],
    portals: [
      { x: 90, to: 'field', toX: 772, label: '학교 뒷숲' },
      { x: SCHOOL_TOWN_X, to: 'town', toX: 160, label: '마을' },
      // 학교 건물 정문 → 학교 홀
      { x: SCHOOL_DOOR_X, to: 'school_hall', toX: 80, label: '학교 홀' },
      // 2026-11-25: 훈련장 → 훈련동 복도 (개인 훈련장 · 훈련실)
      { x: SCHOOL_TRAINING_X, to: 'training_wing', toX: 90, label: '훈련동' },
    ],
    enterScene: [EM_ENTER, EL_ENTER],
    npcs: [
      // 2026-12-02: 이야기 테스트 NPC 둘 자리에 야바위 체험 브람 (테스터용)
      { id: 'bram_game', x: 420 }, { id: 'shop', x: 1160, when: { not: MORI_ESCORT } }, { id: 'smith', x: 1400 },
      // 대장장이의 딸 (2026-11-21)
      { id: 'smith_daughter', x: 1465 },
      // 떠돌이 상인 (2026-11-21): 학교 앞
      { id: 'wanderer', x: 880 },
      // 레이싱 걸 (2026-11-30): 탈것 상점
      { id: 'racing_girl', x: 790 },
      // 튜토리얼을 끝내야 서 있음 (미니 챕터 시작)
      { id: 'mage_friend', x: 680, when: friend({ all: [{ quest: 'mg5', state: 'none' }, TUT_DONE] }) },
      // 미니 챕터를 끝내고 학교로 돌아옴
      { id: 'mage_friend', x: 680, when: friend({ quest: 'mg12', state: 'done' }) },
    ],
    signs: [{ x: 220, text: '← 학교 뒷숲' }],
    spawns: [],
    // 튜토리얼 벌청소: 정원 쪽 쓰레기
    pickups: [trash('trash4', 270), trash('trash5', 1540)],
  },
  field: {
    // 2026-11-18: 폭 1300 → 975 (3/4), 슬라임 5 → 10마리 (땅 5 · 발판 5). 오른쪽 입구 쪽은 비워 둠
    name: '학교 뒷숲', width: 975, bgTime: FOREST_BG,
    platforms: [{ x: 578, y: 370, w: 170 }, { x: 405, y: 290, w: 150 }, { x: 173, y: 360, w: 190 }],
    portals: [
      { x: 862, to: 'school', toX: 190, label: '마법 학교' },
      { x: 90, to: 'field2', toX: 848, label: '원소 슬라임 서식지' },
    ],
    npcs: [],
    signs: [{ x: 200, text: '← 원소 슬라임 서식지' }],
    spawns: slimes([
      [180], [290], [430], [560], [680],
      [210, 270], [300, 270], [440, 200], [510, 200], [640, 280],
    ]),
  },
  // 마을 (2026-11-21, 임시): 학교 바깥 그림을 그대로 쓰는 빈 마을. 영주님의 생일잔치 NPC
  town: {
    name: '마을', width: 1700, safe: true, top: -150,
    bgTime: { imgs: ['school_morning', 'school_day', 'school_night'], groundY: 584 },
    platforms: [{ x: TOWN_GATHER.x, y: TOWN_GATHER.y, w: TOWN_GATHER.w }],
    portals: [
      { x: 90, to: 'school', toX: SCHOOL_TOWN_X - 100, label: '마법 학교' },
      { x: TOWN_ROAD_X, to: 'road', toX: 160, label: '영지 가도' },
      { x: TOWN_GATHER.portal, y: TOWN_GATHER.y, to: 'gather_test', toX: 90, label: '채집 공간' },
    ],
    npcs: [
      { id: 'surgeon', x: 380 }, { id: 'masha', x: 620 }, { id: 'sebastian', x: 1150 }, { id: 'choir_kid', x: 1360 }, { id: 'firework_master', x: 1560 },
      // ---- 메인스토리 1장 (2026-11-30). 습격 장면의 배우들은 장면 맵 town_raid (2026-12-04) ----
      // 광장 단상의 영주님, 로스 경비대 파말 (습격 뒤)
      { id: 'lord', x: 720, when: C1_RAID_DONE },
      { id: 'pamal', x: 960, when: C1_RAID_DONE },
      // 1장 Q17: 되찾은 물건을 받을 대 장장이·모리, 엔딩 잔치 (c1_party 1) 의 녹스
      { id: 'smith', x: 1250, when: { any: [{ quest: 'c1q17', state: 'active' }, { quest: 'c1q17', state: 'ready' }, { flag: 'c1_party', eq: 1 }] } },
      { id: 'mori', x: 820, when: { any: [{ quest: 'c1q17', state: 'active' }, { quest: 'c1q17', state: 'ready' }, { flag: 'c1_party', eq: 1 }] } },
      { id: 'nox', x: 300, when: { flag: 'c1_party', eq: 1 } },
      // 녹스: Q1 컷신에서 왼쪽 끝에 나타나 걸어 들어옴 (c1_s 토막 1부터)
      { id: 'nox', x: 40, when: { all: [{ quest: 'c1q1', state: 'ready' }, { flag: 'c1_s', gte: 1 }] } },
    ],
    signs: [],
    spawns: [],
    // 습격 컷신을 놓친 경우(오류 등)에만: 마을에 들어오면 다시
    enterScene: [{ when: C1_RAID_PENDING, cutscene: 'c1_raid' }],
  },
  // 습격 장면 전용 마을 (2026-12-04): 마을과 같은 그림. c1_raid 컷신만 여기로 왔다가 마을로 돌아감 (포탈은 만일을 위한 나가기)
  town_raid: {
    name: '마을', width: 1700, safe: true, top: -150,
    bgTime: { imgs: ['school_morning', 'school_day', 'school_night'], groundY: 584 },
    platforms: [{ x: TOWN_GATHER.x, y: TOWN_GATHER.y, w: TOWN_GATHER.w }],
    portals: [{ x: 90, to: 'town', toX: 160, label: '마을', when: { not: C1_RAID_PENDING } }],
    // 입구의 모리·떠돌이 책 상인, 주민들, 단상의 영주님, 파말, 오른쪽 끝의 까마귀단 졸개 넷
    npcs: ([['mori', 230], ['book_merchant', 310], ['surgeon', 380], ['masha', 620], ['lord', 720], ['pamal', 960], ['sebastian', 1150], ['smith', 1250],
      ['choir_kid', 1360], ['firework_master', 1560], ['crow1', 1600], ['crow2', 1630], ['crow3', 1660], ['crow4', 1690]] as const)
      .map(([id, x]) => ({ id, x, when: C1_RAID_PENDING })),
    signs: [],
    spawns: [],
  },
  // 영지 가도 (2026-11-21): 마을과 같은 배경(건물 없음). 들짐승 3마리씩 6무리 (층마다 2)
  // 악보 5장 (날아간 악보 bd4 하는 동안만 보임, 주우면 영영 사라짐)
  road: {
    name: '영지 가도', width: ROAD.width, top: -150,
    bgTime: { imgs: ['school_morning', 'school_day', 'school_night'], groundY: 584 },
    platforms: [{ x: 180, y: ROAD.y, w: 390 }, { x: 620, y: ROAD.y, w: 420 }, { x: 300, y: ROAD.top, w: 600 }],
    portals: [
      { x: 90, to: 'town', toX: TOWN_ROAD_X - 100, label: '마을' },
      // 1장: 파말이 늪지대 통행을 허락하면 (Q2 보고 뒤) 가도 끝 → 안개 늪지대
      { x: ROAD.width - 70, to: 'swamp', toX: 140, label: '안개 늪지대', when: { not: { quest: 'c1q3', state: 'none' } } },
    ],
    npcs: [],
    signs: [],
    spawns: packs('beast', 88, [[330, GROUND_Y], [690, GROUND_Y], [260, ROAD.y], [675, ROAD.y], [330, ROAD.top], [620, ROAD.top]]),
    pickups: [
      { id: 'sheet1', x: 190, item: 'music_sheet', when: { quest: 'bd4', state: 'active' } },
      { id: 'sheet2', x: 430, y: ROAD.y, item: 'music_sheet', when: { quest: 'bd4', state: 'active' } },
      { id: 'sheet3', x: 600, y: ROAD.top, item: 'music_sheet', when: { quest: 'bd4', state: 'active' } },
      { id: 'sheet4', x: 825, y: ROAD.y, item: 'music_sheet', when: { quest: 'bd4', state: 'active' } },
      { id: 'sheet5', x: 1080, item: 'music_sheet', when: { quest: 'bd4', state: 'active' } },
      // 1장 Q2: 까마귀단이 흘리고 간 도난품 5개 (주울 때 혼잣말)
      ...STOLEN.map(([id, x, y, say]) => ({ id, x, y, item: 'stolen_goods', say, when: { quest: 'c1q2', state: 'active' } as Cond })),
    ],
  },
  // 꿀 슬라임 서식지 (2026-11-21): 학교 뒷숲 배치를 그대로 (임시). 배경 forest_inside (1672×941, 풀 윗면 849) → 폭은 그림 비율대로
  honey_field: {
    name: '꿀 슬라임 서식지', width: 926, bg: { img: 'forest_inside', groundY: 849 },
    platforms: [{ x: 578, y: 370, w: 170 }, { x: 405, y: 290, w: 150 }, { x: 173, y: 360, w: 190 }],
    portals: [
      { x: 850, to: 'field2', toX: FIELD2_HONEY.portal + 40, toY: FIELD2_HONEY.y, label: '원소 슬라임 서식지' },
      // 들꽃 양봉장 (2026-12-01): 꿀 슬라임 서식지 바로 옆 (꿀 슬라임 vs 꿀벌)
      { x: 70, to: 'bee_farm', toX: 1010, label: '들꽃 양봉장' },
    ],
    npcs: [],
    signs: [],
    spawns: [
      ...[180, 290, 430, 560, 680].map(x => ({ x, mob: 'honey_slime' as const })),
      ...([[210, 270], [300, 270], [440, 200], [510, 200], [640, 280]] as const).map(([x, y]) => ({ x, y, mob: 'honey_slime' as const })),
    ],
  },
  // 들꽃 양봉장 (서브퀘스트 「꿀벌 파업」, 2026-12-01, 이름·배치 임시): 첫 비행형 사냥터. 열받은 꿀벌 3마리씩 4무리 (공중),
  // 다시 나올 때 가끔 성실한 꿀벌 (아침 20% · 낮 5% · 밤 안 나옴, 맵에 하나만). 배경은 학교 뒷숲 그림을 빌림
  bee_farm: {
    name: '들꽃 양봉장', width: 1110, bgTime: FOREST_BG,
    platforms: [{ x: 85, y: 360, w: 360 }, { x: 170, y: 250, w: 270 }],
    portals: [{ x: 1040, to: 'honey_field', toX: 140, label: '꿀 슬라임 서식지' }],
    npcs: [{ id: 'beekeeper', x: 935 }],
    pickups: elCatalysts('bee_farm'),
    signs: [],
    spawns: ([[430, 395], [330, 305], [200, 205], [80, 395]] as const)
      .flatMap(([x, y]) => [0, 54, 108].map(dx => ({ x: x + dx, y, mob: 'angry_bee' as const, rare: { mob: 'worker_bee' as const, chance: { morning: 0.2, day: 0.05 } } }))),
  },
  field2: {
    // 2026-11-20: 학교 뒷숲과 같은 조건으로 — 폭 1400 → 1050 (3/4), 원소 슬라임 1.2배, 10마리 (땅 5 · 발판 5, 원소마다 2마리). 오른쪽 입구 쪽은 비워 둠
    name: '원소 슬라임 서식지', width: 1050, bgTime: FOREST_BG,
    // 왼쪽 위 발판 (2026-11-21): 꿀 슬라임 서식지 포탈만 (몬스터 없음)
    platforms: [{ x: 630, y: 375, w: 200 }, { x: 428, y: 300, w: 180 }, { x: 173, y: 350, w: 210 }, { x: FIELD2_HONEY.x, y: FIELD2_HONEY.y, w: FIELD2_HONEY.w }],
    portals: [
      { x: 938, to: 'field', toX: 160, label: '학교 뒷숲' },
      { x: FIELD2_HONEY.portal, y: FIELD2_HONEY.y, to: 'honey_field', toX: 800, label: '꿀 슬라임 서식지' },
      { x: 70, to: 'crossroad', toX: 1430, label: '갈림길' },
    ],
    npcs: [],
    signs: [],
    spawns: [
      { x: 150, mob: 'slime_elem', elem: 'fire' }, { x: 330, mob: 'slime_elem', elem: 'water' }, { x: 500, mob: 'slime_elem', elem: 'earth' },
      { x: 670, mob: 'slime_elem', elem: 'light' }, { x: 820, mob: 'slime_elem', elem: 'dark' },
      { x: 220, mob: 'slime_elem', elem: 'fire', y: 260 }, { x: 460, mob: 'slime_elem', elem: 'water', y: 210 }, { x: 540, mob: 'slime_elem', elem: 'earth', y: 210 },
      { x: 700, mob: 'slime_elem', elem: 'light', y: 285 }, { x: 780, mob: 'slime_elem', elem: 'dark', y: 285 },
    ],
  },
  // 갈림길: 몬스터 없음. 가운데 포탈 = 마법공학의 유산 쪽, 왼쪽 끝은 나중에 다른 사냥터
  crossroad: {
    name: '갈림길', width: 1600,
    bg: { img: 'forest_crossroad', groundY: 819 },
    platforms: [{ x: 380, y: 360, w: 180 }, { x: 1080, y: 360, w: 180 }],
    portals: [
      { x: 1520, to: 'field2', toX: 170, label: '원소 슬라임 서식지' },
      // 숲 깊은 곳 입구: 처음엔 가려져 있음. 밤에 마법사와 갈 때(mg5) 몬스터 없는 맵, 그 뒤로는 몬스터 있는 맵
      { x: 800, to: 'guard_a_quiet', toX: 1390, label: '경비기계A 지역', when: { quest: 'mg5', state: 'active' } },
      { x: 800, to: 'guard_a', toX: 1390, label: '경비기계A 지역', when: { quest: 'mg5', state: 'done' } },
    ],
    npcs: [],
    signs: [],
    spawns: [],
  },
  guard_a: {
    name: '경비기계A 지역', width: 1500,
    bg: { img: 'forest_ruins', groundY: 819 },
    platforms: [{ x: 980, y: 360, w: 200 }, { x: 640, y: 290, w: 170 }, { x: 300, y: 360, w: 200 }],
    portals: [
      { x: 1420, to: 'crossroad', toX: 900, label: '갈림길' },
      { x: 80, to: 'guard_b', toX: 1390, label: '경비기계B 지역' },
    ],
    npcs: [{ id: 'mage_friend', x: 1240, when: friend({ all: [{ quest: 'mg5', state: 'done' }, { not: { quest: 'mg6', state: 'done' } }] }) }, { id: 'warrior_friend', x: 1240, when: wfriend({ all: [{ quest: 'mg5', state: 'done' }, { not: { quest: 'mg6', state: 'done' } }] }) }],
    signs: [],
    spawns: [
      { x: 1100, mob: 'guard_a' }, { x: 860, mob: 'guard_a' }, { x: 680, mob: 'guard_a', y: 200 }, { x: 520, mob: 'guard_a' }, { x: 300, mob: 'guard_a' },
    ],
  },
  guard_b: {
    name: '경비기계B 지역', width: 1500,
    bg: { img: 'forest_ruins', groundY: 819 },
    platforms: [{ x: 1000, y: 360, w: 220 }, { x: 600, y: 300, w: 200 }, { x: 260, y: 360, w: 200 }],
    portals: [
      { x: 1420, to: 'guard_a', toX: 180, label: '경비기계A 지역' },
      { x: 80, to: 'workshop_gate', toX: 990, label: '공방 입구' },
    ],
    npcs: [{ id: 'mage_friend', x: 1240, when: friend({ all: [{ quest: 'mg6', state: 'done' }, { not: { quest: 'mg7', state: 'done' } }] }) }, { id: 'warrior_friend', x: 1240, when: wfriend({ all: [{ quest: 'mg6', state: 'done' }, { not: { quest: 'mg7', state: 'done' } }] }) }],
    signs: [],
    spawns: [{ x: 1080, mob: 'guard_b' }, { x: 820, mob: 'guard_b' }, { x: 560, mob: 'guard_b' }, { x: 320, mob: 'guard_b' }],
  },
  workshop_gate: {
    name: '공방 입구', width: 1088, bg: { img: 'workshop_gate', groundY: 722 },
    platforms: [],
    portals: [
      { x: 1010, to: 'guard_b', toX: 180, label: '경비기계B 지역' },
      // 공방 퀘스트 템을 가져다주면(보고) 열림
      { x: 684, to: 'workshop', toX: 1030, label: '공방 내부', when: { quest: 'mg9', state: 'done' } },
    ],
    npcs: [{ id: 'mage_friend', x: 560, when: friend({ all: [{ quest: 'mg7', state: 'done' }, { not: { quest: 'mg9', state: 'done' } }] }) }, { id: 'warrior_friend', x: 560, when: wfriend({ all: [{ quest: 'mg7', state: 'done' }, { not: { quest: 'mg9', state: 'done' } }] }) }],
    signs: [],
    spawns: [],
  },
  // 경비기계A 지역의 몬스터 없는 모습: 밤에 마법사와 처음 온 곳. 목소리(나중에 연출) 뒤 같은 자리의 경비기계A 지역으로 바뀜
  guard_a_quiet: {
    name: '경비기계A 지역', width: 1500,
    bg: { img: 'forest_ruins', groundY: 819 },
    platforms: [{ x: 980, y: 360, w: 200 }, { x: 640, y: 290, w: 170 }, { x: 300, y: 360, w: 200 }],
    portals: [{ x: 1420, to: 'crossroad', toX: 900, label: '갈림길' }],
    npcs: [],
    signs: [],
    spawns: [],
    becomes: { when: { quest: 'mg5', state: 'done' }, to: 'guard_a' },
  },
  // 내 기숙사 방 (임시 맵)
  // ---- 마법 학교 안: 홀 → 복도 → 강의실 ----
  school_hall: {
    name: '학교 홀', width: 1426, indoor: true, safe: true, bg: { img: 'school_hall', groundY: 758 },
    platforms: [],
    portals: [
      { x: 80, to: 'school', toX: SCHOOL_DOOR_X, label: '마법 학교' },
      // 그림 속 아치 통로
      { x: HALL_ARCH_X, to: 'school_hallway', toX: 70, label: '학교 복도' },
      // 맨 오른쪽: 기숙사 (2026-11-20, 예전엔 학교 바깥 오른쪽 끝)
      // 2026-11-21: 기숙사 / 개인 공방 고르기
      // 2026-11-25: 강당 추가 (입학식)
      { x: HALL_DORM_X, to: 'dorm', toX: 190, label: '기숙사', choose: [{ label: '기숙사', to: 'dorm', toX: 190 }, { label: '개인 공방', to: 'my_workshop', toX: 190 }, { label: '강당', to: 'auditorium', toX: 120 }] },
    ],
    // 동급생 검사 (마법사만): 평소엔 여기, 밤에 깨우러 옴(mgm5). 이야기를 끝내면 다시 여기 (튜토리얼을 끝낸 뒤)
    npcs: [
      { id: 'storage', x: 250 },
      // 「모리의 서당개 프로젝트」 2단계: 도강 전문가 녹스
      { id: 'nox', x: 520, when: { all: [{ quest: 'mori1', state: 'done' }, { not: { quest: 'mori2', state: 'done' } }] } }, { id: 'warrior_friend', x: 1000, when: wfriend({ all: [TUT_DONE, { any: [{ quest: 'mg5', state: 'none' }, { quest: 'mg12', state: 'done' }] }] }) },
      // 1장 Q17-2: 하웰·루시안·녹스·파말 (학교 홀 장면 동안)
      ...([['pamal', 800], ['howell', 900], ['lucian', 970], ['nox', 1050]] as const).map(([id, x]) => ({ id, x, when: { quest: 'c1q17b', state: 'ready' } as Cond })),
      // 튜토리얼: 훈련교관 레온 (기숙사 문 옆)
      { id: 'leon', x: 1180 },
      // 튜토리얼 장면 1 (첫 충돌): 검사는 복도 쪽에서 걸어옴, 궁수는 기둥, 마법사는 부딪힌 자리 (창고지기와 안 겹치게 홀 가운데)
      ...trio([620, 870, 760], { all: [{ any: [{ quest: 'tu1', state: 'none' }, { quest: 'tu1', state: 'active' }] }, { not: TUT_DONE }] }),
      // 벌청소 하는 동안
      ...trio([700, 820, 940], { any: [{ quest: 'tu2', state: 'active' }, { quest: 'tu2', state: 'ready' }] }),
    ],
    signs: [], spawns: [],
    pickups: [trash('trash1', 380), trash('trash2', 600), trash('trash3', 1060)],
    // 새 캐릭터의 입학식 첫 장면(tu_open)은 동급생한테 말 걸면 시작 (npcs.ts)
    enterScene: [EM_ENTER, EL_ENTER],
  },
  // 강당 (2026-11-25, 입학식): 학교 홀 오른쪽 포탈에서 고름. 입학식(tu1) 동안 영주님·교수님 셋·신입생
  auditorium: {
    name: '강당', width: 1400, indoor: true, safe: true, bgColor: 0x2a2233,
    bg: { img: 'school_auditorium', groundY: 819 },
    platforms: [],
    portals: [{ x: 70, to: 'school_hall', toX: HALL_DORM_X - 80, label: '학교 홀' }],
    npcs: [
      { id: 'prof_sword', x: 950, when: CEREMONY },
      { id: 'lord', x: 1080, when: CEREMONY },
      { id: 'prof_magic', x: 1210, when: CEREMONY },
      { id: 'prof_bow', x: 1330, when: CEREMONY },
      ...[420, 520, 600].map(x => ({ id: 'student', x, when: CEREMONY })),
      // 동급생: 검사 앞줄 · 마법사 단상 앞 · 궁수 뒷줄
      ...trio([720, 860, 300], CEREMONY),
    ],
    signs: [], spawns: [],
  },
  school_hallway: {
    name: '학교 복도', width: 1846, indoor: true, safe: true, bg: { img: 'school_hallway', groundY: 553 },
    platforms: [],
    portals: [
      { x: 70, to: 'school_hall', toX: HALL_ARCH_X, label: '학교 홀' },
      { x: HALLWAY_DOORS[0], to: 'classroom_sword', toX: 70, label: '검술과 강의실' },
      { x: HALLWAY_DOORS[1], to: 'classroom_magic', toX: 70, label: '마법학과 강의실' },
      { x: HALLWAY_DOORS[2], to: 'classroom_bow', toX: 70, label: '궁술과 강의실' },
      // 나중에 직업이 늘면 열 강의실
      { x: HALLWAY_DOORS[3], to: 'school_hallway', toX: HALLWAY_DOORS[3], label: '', closed: '지금은 들어갈 수 없다.' },
      { x: HALLWAY_DOORS[4], to: 'school_hallway', toX: HALLWAY_DOORS[4], label: '', closed: '지금은 들어갈 수 없다.' },
    ],
    npcs: [], signs: [], spawns: [],
  },
  classroom_sword: classroom('검술과 강의실', 0, 'warrior'),
  classroom_magic: classroom('마법학과 강의실', 1, 'mage'),
  classroom_bow: classroom('궁술과 강의실', 2, 'archer'),
  dorm: {
    // 2026-11-20: 학교 홀 맨 오른쪽 문으로 들어옴. 배경 school_room (그림 속 왼쪽 복도 문 = 나가는 포탈), 폭 = 그림 비율대로
    name: '기숙사 방', width: 1113, indoor: true, safe: true, bg: { img: 'school_room', groundY: 706 },
    platforms: [],
    portals: [{ x: 126, to: 'school_hall', toX: HALL_DORM_X - 80, label: '학교 홀' }],
    // 장롱 (「모리의 서당개 프로젝트」, 그림 속 장롱 자리)
    // 마법사 1막 기숙사 폭발 장면 (el_start): 동급생 검사·궁수, 문밖(화면 밖)에서 들어오는 훈련교관 레온·카일라
    npcs: [
      { id: 'bed', x: 413 }, { id: 'wardrobe', x: 866 },
      { id: 'warrior_friend', x: 800, when: EL_START }, { id: 'archer_friend', x: 940, when: EL_START },
      { id: 'leon', x: 30, when: EL_START }, { id: 'kyla', x: 10, when: EL_START },
    ],
    signs: [],
    spawns: [],
    // 튜토리얼: 처음 들어오면 혼잣말
    enterScene: [{ when: { all: [{ quest: 'tu3', state: 'active' }, { flag: 'tu_dorm', lt: 1 }] }, cutscene: 'tu_dorm' }, EM_ENTER, EL_ENTER],
  },
  // 개인 공방 (2026-11-21): 이 맵에서만 제작(J). 배경 school_workshop (기숙사와 같은 틀, 왼쪽 문 = 나가는 포탈)
  // 채집 공간 (임시, 2026-11-22): 배경 없음. 1·3층 = 푸른나비초, 2·4층 = 주석. 포탈 옆 세발토끼 채집가 (낫·곡괭이)
  // ---- 메인스토리 1장 「까마귀의 둥지」 상부 (2026-11-30). ----
  // 안개 늪지대: 영지 가도 끝. 왼쪽 초입 = 강철 늑대단 야영지(리암, 몬스터 없음), 안쪽 = 독개구리·늪지 덩굴. 오른쪽 끝(북동쪽 바위 틈) = 광산 뒷갱도 우회로 (Q4 뒤)
  swamp: {
    name: '안개 늪지대', width: 1600, bgColor: 0x23302a,
    bg: { img: 'swamp', groundY: 819 },
    platforms: [{ x: 535, y: 360, w: 400 }, { x: 1050, y: 360, w: 420 }, { x: 820, y: 250, w: 400 }],
    portals: [
      { x: 70, to: 'road', toX: ROAD.width - 140, label: '영지 가도' },
      { x: 1530, to: 'mine_entry', toX: 140, label: '광산 뒷갱도', when: { quest: 'c1q4', state: 'done' } },
    ],
    npcs: [{ id: 'liam', x: 200, when: { all: [{ not: { quest: 'c1q3', state: 'none' } }, { not: { quest: 'c1q4', state: 'done' } }] } }],
    signs: [],
    // 3마리씩 6무리: 땅 = 개구리 3무리, 발판 = 덩굴 3무리
    spawns: [
      ...packs('swamp_frog', 64, [[510, GROUND_Y], [810, GROUND_Y], [1100, GROUND_Y]]),
      ...packs('swamp_vine', 64, [[580, 360], [1110, 360], [875, 250]]),
    ],
    enterScene: [{ when: { quest: 'c1q3', state: 'ready' }, cutscene: 'c1_swamp' }],
  },
  // 광산 뒷갱도 초입: 오래 안 쓴 우회 갱도. 광산 두더지, 안쪽 끝 옛 환기구 레버. 오른쪽 끝 = 중층 (Q5 뒤)
  mine_entry: {
    name: '광산 뒷갱도 초입', width: 1500, indoor: true, bgColor: 0x241d18,
    bg: { img: 'mine_entry', groundY: 819 },
    platforms: [{ x: 480, y: 360, w: 390 }, { x: 690, y: 250, w: 345 }],
    portals: [
      { x: 70, to: 'swamp', toX: 1460, label: '안개 늪지대' },
      // 1장 중부: 출입구 바로 뒤 숲 = 까마귀단 아지트 (Q11 뒤)
      { x: 330, to: 'hideout_gate', toX: 1260, label: '까마귀단 아지트', when: { quest: 'c1q11', state: 'done' } },
      { x: 1430, to: 'mine_mid', toX: 140, label: '광산 뒷갱도 중층', when: { quest: 'c1q5', state: 'done' } },
    ],
    npcs: [
      { id: 'liam', x: 240, when: { all: [{ quest: 'c1q4', state: 'done' }, { not: { quest: 'c1q5', state: 'done' } }] } },
      { id: 'mine_lever', x: 1300 },
      // Q11: 바위에 걸터앉아 기다리는 녹스
      { id: 'nox', x: 220, when: { any: [{ quest: 'c1q11', state: 'active' }, { quest: 'c1q11', state: 'ready' }] } },
    ],
    signs: [],
    // 3마리씩 4무리: 땅 2 · 2층 1 · 3층 1
    spawns: packs('mine_mole', 80, [[510, GROUND_Y], [815, GROUND_Y], [585, 360], [785, 250]]),
  },
  // 광산 뒷갱도 중층: 왼쪽 = 리암·갇혀 있던 광부들 (Q6 끝나면 탈출), 가운데 빈 발판 = 마나폰 (Q7~Q8), 오른쪽 = 폐기 구역 돌게
  mine_mid: {
    name: '광산 뒷갱도 중층', width: 1500, indoor: true, bgColor: 0x1d1820,
    bg: { img: 'mine_mid', groundY: 819 },
    platforms: [{ x: MID_PHONE.x - 100, y: MID_PHONE.y, w: 200 }, { x: 1080, y: 360, w: 390 }, { x: 1130, y: 250, w: 340 }],
    portals: [{ x: 70, to: 'mine_entry', toX: 1360, label: '광산 뒷갱도 초입' }],
    npcs: [
      { id: 'liam', x: 260, when: { quest: 'c1q5', state: 'done' } },
      ...(['miner_a', 'miner_b', 'miner_c'] as const).map((id, i) => ({ id, x: 360 + i * 70, when: { all: [{ quest: 'c1q5', state: 'done' }, { not: { quest: 'c1q6', state: 'done' } }] } as Cond })),
      // 빈 발판 위 마나폰 (Q7 보고 ~ Q8 받기 전), 쓰러뜨린 자리의 해킹당한 마나폰 (Q8 보고 전)
      { id: 'phone_idle', x: MID_PHONE.x, y: MID_PHONE.y, when: { all: [{ quest: 'c1q7', state: 'done' }, { quest: 'c1q8', state: 'none' }] } },
      { id: 'hacked_phone', x: MID_PHONE.x, y: MID_PHONE.y, when: { quest: 'c1q8', state: 'ready' } },
    ],
    signs: [],
    // 3마리씩 4무리: 땅 2 · 2층 1 · 3층 1
    spawns: packs('stone_crab', 70, [[1080, GROUND_Y], [1290, GROUND_Y], [1120, 360], [1260, 250]]),
    pickups: elCatalysts('mine_mid'),
    // Q8 하는 중에 다시 들어오면 마나폰이 다시 나옴
    enterScene: [{ when: { quest: 'c1q8', state: 'active' }, cutscene: 'c1_phone_fight' }],
  },
  // 제련소 내부 (원격 통신 컷신 전용 장면 맵): 테이블 위 마나폰 옆의 셀레나·수나, 뒤의 가론. 오른쪽 끝 = 혹시 남으면 중층으로
  refinery: {
    name: '제련소', width: 1400, indoor: true, safe: true, bgColor: 0x2c1e18,
    bg: { img: 'mine_refinery', groundY: 819 },
    platforms: [],
    portals: [{ x: 1340, to: 'mine_mid', toX: MID_PHONE.x - 40, label: '광산 뒷갱도 중층' }],
    npcs: [{ id: 'garon', x: 300 }, { id: 'selena', x: 380 }, { id: 'refinery_phone', x: 450 }, { id: 'suna', x: 520 }],
    signs: [],
    spawns: [],
  },
  // ---- 메인스토리 1장 중부 「까마귀단 아지트」 (2026-12-01). ----
  // 외곽 입구: 위장 천막·낡은 목책. 오른쪽 = 광산 출입구 쪽, 왼쪽 = 생활구역 (변장을 마친 뒤)
  hideout_gate: {
    name: '까마귀단 아지트 외곽 입구', width: 1400, safe: true, bgColor: 0x1e2a1e,
    bg: { img: 'hideout_gate', groundY: 819 },
    platforms: [],
    portals: [
      { x: 1330, to: 'mine_entry', toX: 400, label: '광산 뒷갱도 초입' },
      { x: 70, to: 'hideout', toX: HIDEOUT.gate, label: '아지트 생활구역', when: { quest: 'c1q12a', state: 'done' } },
    ],
    npcs: [{ id: 'nox', x: 300, when: { any: [{ quest: 'c1q12a', state: 'active' }, { quest: 'c1q12a', state: 'ready' }] } }],
    signs: [],
    spawns: [],
    enterScene: [{ when: { all: [{ quest: 'c1q11', state: 'done' }, { quest: 'c1q12a', state: 'none' }] }, cutscene: 'c1_gate' }],
  },
  // 생활구역: 서브 마을처럼 돌아다니는 곳. 변장(후드·유니폼)을 벗으면 단원이 입구로 쫓아냄. 왼쪽 끝 = 뒷길 (열쇠를 얻은 뒤)
  hideout: {
    name: '까마귀단 아지트', width: HIDEOUT.width, safe: true, bgColor: 0x2a2620,
    bg: { img: 'hideout_camp', groundY: 819 },
    platforms: [{ x: 760, y: 360, w: 220 }],
    portals: [
      { x: HIDEOUT.gate + 60, to: 'hideout_gate', toX: 140, label: '외곽 입구' },
      { x: 90, to: 'hideout_back', toX: 140, label: '아지트 뒷길', when: { quest: 'c1q12b', state: 'done' } },
    ],
    npcs: [
      { id: 'crow_guard', x: HIDEOUT.gate - 80 },
      { id: 'crow_supplier', x: 1500 },
      { id: 'crow_folded', x: 1250 },
      { id: 'crow_grumble', x: 1060 },
      { id: 'crow_old', x: 640 },
      { id: 'crow_young', x: 420 },
      { id: 'bram', x: 860, y: 360 },
      { id: 'nox', x: 1700, when: { any: [{ quest: 'c1q12b', state: 'active' }, { quest: 'c1q12b', state: 'ready' }] } },
    ],
    signs: [],
    spawns: [],
    dress: { when: CROW_DRESS, to: 'hideout_gate', toX: 160, say: '넌 뭐야?!', by: ['crow_guard', 'crow_folded', 'crow_grumble', 'crow_old', 'crow_young'] },
    // 1장을 끝내면 단원들이 자수해 떠난 빈 아지트로
    becomes: { when: { quest: 'c1q17b', state: 'done' }, to: 'hideout_empty' },
  },
  // 빈 아지트 (1장 끝 뒤): 빈 천막·뒤집힌 상자·카드 패 그대로, 사람 대신 까마귀만. 조달자 자리는 까마귀가 같은 상점 (변장 필요 없음)
  hideout_empty: {
    name: '까마귀단 아지트', width: HIDEOUT.width, safe: true, bgColor: 0x2a2620,
    bg: { img: 'hideout_camp', groundY: 819 },
    platforms: [{ x: 760, y: 360, w: 220 }],
    portals: [
      { x: HIDEOUT.gate + 60, to: 'hideout_gate', toX: 140, label: '외곽 입구' },
      { x: 90, to: 'hideout_back', toX: 140, label: '아지트 뒷길' },
    ],
    npcs: [
      { id: 'crow_shop', x: 1500 },
      ...[420, 640, 1060, 1250].map(x => ({ id: 'hideout_crow', x })),
      { id: 'hideout_crow', x: 860, y: 360 },
    ],
    pickups: elCatalysts('hideout_empty'),
    signs: [],
    spawns: [],
  },
  // 뒷길: 나무뿌리·덤불 샛길, 끝은 무너진 목책으로 막힘 (못 지나감). Q13 컷신에서 화살이 개구멍을 알려 줌
  hideout_back: {
    name: '까마귀단 아지트 뒷길', width: 1300, walk: [0, 1180], safe: true, bgColor: 0x16201a,
    bg: { img: 'hideout_back', groundY: 819 },
    platforms: [],
    portals: [
      { x: 70, to: 'hideout', toX: 160, label: '아지트 생활구역' },
      // 화살이 알려 준 덤불 뒤 개구멍 → 안쪽 창고
      { x: 1140, to: 'hideout_store', toX: 140, label: '개구멍', when: { quest: 'c1q13', state: 'done' } },
    ],
    npcs: [{ id: 'nox', x: 260, when: { quest: 'c1q13', state: 'active' } }],
    signs: [],
    spawns: [],
    enterScene: [{ when: { all: [{ quest: 'c1q13', state: 'active' }, { flag: 'c1_hole', lt: 1 }] }, cutscene: 'c1_back' }],
  },
  // 안쪽 창고: 붉은 마법진. Q14 코르버스(미완성 각성) 스토리 보스전 (1회성, 녹스가 같이 싸움) → 베일·차원 균열
  hideout_store: {
    name: '까마귀단 아지트 안쪽 창고', width: 1100, indoor: true, bgColor: 0x2a1418,
    bg: { img: 'hideout_store', groundY: 819 },
    circle: { x: 900, color: 0xff4050, size: 260, squash: 0.22 },
    platforms: [],
    portals: [
      { x: 70, to: 'hideout_back', toX: 1080, label: '개구멍' },
      // 브람이 알려 준 협곡 지름길 (Q14 뒤)
      { x: 1030, to: 'canyon', toX: 140, label: '붉은 바람 협곡', when: { quest: 'c1q14', state: 'done' } },
    ],
    npcs: [
      { id: 'nox', x: 380, when: { any: [{ all: [{ quest: 'c1q14', state: 'active' }, { flag: 'c1_cv', lt: 1 }] }, { quest: 'c1q14', state: 'ready' }, { all: [{ quest: 'c1q14', state: 'done' }, { quest: 'c1q15', state: 'active' }] }] } },
      { id: 'corvus', x: 900, when: { any: [{ all: [{ quest: 'c1q14', state: 'active' }, { flag: 'c1_cv', lt: 1 }] }, { all: [{ quest: 'c1q14', state: 'ready' }, { flag: 'c1_gone', lt: 1 }] }] } },
      { id: 'veil', x: 1000, when: { all: [{ quest: 'c1q14', state: 'ready' }, { flag: 'c1_veil', gte: 1 }, { flag: 'c1_gone', lt: 1 }] } },
      // 전투 뒤 계단에서 뛰어 내려오는 브람과 단원들 (왼쪽 끝에서 들어옴)
      ...(['bram', 'crow_old', 'crow_folded', 'crow_young'] as const).map((id, i) => ({ id, x: 20 + i * 30, when: { all: [{ any: [{ quest: 'c1q14', state: 'ready' }, { quest: 'c1q14', state: 'done' }] }, { not: { quest: 'c1q17b', state: 'done' } }] } as Cond })),
    ],
    signs: [],
    spawns: [],
    allyNpcs: [{ npc: 'nox', when: { all: [{ quest: 'c1q14', state: 'active' }, { flag: 'c1_cv', gte: 1 }] } }],
    respawn: { map: 'hideout_back', x: 1000 },
    enterScene: [
      { when: { all: [{ quest: 'c1q14', state: 'active' }, { flag: 'c1_cv', lt: 1 }] }, cutscene: 'c1_store' },
      // 졌다가 다시 들어오면 바로 싸움
      { when: { all: [{ quest: 'c1q14', state: 'active' }, { flag: 'c1_cv', gte: 1 }] }, cutscene: 'c1_store_fight' },
    ],
  },
  // ---- 메인스토리 1장 하부 (2026-12-01). ----
  // 붉은 바람 협곡: 옆으로 걷는 사냥터, 협곡 까마귀(날아다님). 녹스가 같이 싸움. 오른쪽 끝 = 폐허 감시초소 (그레이븐 보스 방)
  canyon: {
    ...canyonLook,
    portals: CANYON_PORTALS,
    // 검사 1막: 5층 명상 자리
    npcs: [{ id: 'em_rock', ...CANYON_SEAT, when: EM_MEDITATE }],
    signs: [],
    becomes: { when: EM_TRIAL, to: 'canyon_trial' },
    pickups: elCatalysts('canyon'),
    // 3마리씩 6무리: 땅 3 · 1층 발판 2 · 2층 발판 1
    spawns: packs('canyon_crow', 70, [[300, GROUND_Y], [920, GROUND_Y], [1500, GROUND_Y], [260, 360], [1030, 360], [660, 250]]),
    allyNpcs: [{ npc: 'nox', when: { quest: 'c1q15', state: 'active' } }],
    enterScene: [{ when: { all: [{ quest: 'c1q15', state: 'active' }, { flag: 'c1_cy', lt: 1 }] }, cutscene: 'c1_canyon' }],
  },
  // 1차 결계전 (검사 1막): 같은 협곡, 까마귀 대신 [???] (걷기 7 + 비행 3) 3웨이브. 다 잡으면 속삭임 연출(em_whisper_raid) 후 2차 결계전
  canyon_trial: {
    ...canyonLook,
    portals: CANYON_PORTALS.map(({ x, to, toX, label, when }) => ({ x, to, toX, label, when, closed: EM_SEALED })),
    npcs: [], signs: [], spawns: [],
    waves: Array.from({ length: EM_WAVES }, () => SHADE_WAVE),
    sealed: EM_SEALED,
    gloom: true,
    noMount: true,
    respawn: { map: 'canyon_trial', x: 300 },
    becomes: { when: { not: { any: [EM_TRIAL, { quest: 'em2', state: 'ready' }, EM_TRIAL2, EM_COLLAPSE] } }, to: 'canyon' },
    enterScene: [{ when: { quest: 'em2', state: 'ready' }, cutscene: 'em_whisper_raid' }],
  },
  // 2차 결계전 (검사 1막): 속삭임 연출 뒤 한 번 더 유사레이드 (2웨이브) → 다 잡으면 1층 탈진 · 장일도
  canyon_trial2: {
    ...canyonLook,
    portals: CANYON_PORTALS.map(({ x, to, toX, label, when }) => ({ x, to, toX, label, when, closed: EM_SEALED })),
    npcs: [], signs: [], spawns: [],
    waves: Array.from({ length: EM_WAVES2 }, () => SHADE_WAVE),
    sealed: EM_SEALED,
    gloom: true,
    noMount: true,
    respawn: { map: 'canyon_trial2', x: 300 },
    becomes: { when: { not: { any: [EM_TRIAL2, EM_COLLAPSE] } }, to: 'canyon' },
    enterScene: [{ when: EM_COLLAPSE, cutscene: 'em_collapse' }],
  },
  // 탈진 장면 (1층): 몬스터 없음
  canyon_rest: {
    ...canyonLook,
    safe: true,
    portals: [{ x: 70, to: 'canyon', toX: 140, label: '붉은 바람 협곡' }],
    npcs: [{ id: 'jang', x: 1500, when: EM_COLLAPSE }],
    signs: [], spawns: [],
    enterScene: [{ when: EM_COLLAPSE, cutscene: 'em_collapse' }],
  },
  // ---- 검사 1막 후반 (2026-12-05): 협곡 5층 → 단풍 벼랑길 → 수련터(장일도, 협곡 다다음 맵) → 감나무 숲 → 단풍 안개숲 → 깊은 골짜기 ----
  // 벼랑길: 단풍 멧돼지 (Lv 20)
  maple_path: {
    ...maple('단풍 벼랑길', 'maple_path', [{ x: 300, y: 360, w: 320 }, { x: 760, y: 250, w: 300 }, { x: 1200, y: 360, w: 320 }]),
    portals: [
      { x: 70, to: 'canyon', toX: CANYON_MAPLE.x - 80, toY: CANYON_MAPLE.y, label: '붉은 바람 협곡' },
      { x: 1730, to: 'maple_ridge', toX: 140, label: '수련터' },
    ],
    npcs: [], signs: [],
    spawns: packs('maple_boar', 80, [[420, GROUND_Y], [900, GROUND_Y], [1360, GROUND_Y], [380, 360], [1260, 360]]),
  },
  // 수련터 (협곡 다다음 맵): 도깨비불 · 떠도는 장승 (Lv 21~22). 3층 = 장일도 거점
  maple_ridge: {
    ...maple('수련터', 'maple_ridge', RIDGE_PLATFORMS),
    top: -90,
    portals: [
      { x: 70, to: 'maple_path', toX: 1650, label: '단풍 벼랑길' },
      { x: 1730, to: 'maple_grove', toX: 140, label: '감나무 숲' },
    ],
    npcs: [
      { id: 'jang', ...JANG_SEAT, when: EM_MASTER },
      // 마지막 가르침 뒤: 찾아온 바르크 교수
      { id: 'prof_sword', x: JANG_SEAT.x + 140, y: JANG_SEAT.y, when: EM_BARG_VISIT },
    ],
    signs: [],
    spawns: [...packs('maple_jangseung', 90, [[240, GROUND_Y], [1200, GROUND_Y], [1480, GROUND_Y]]), ...packs('maple_wisp', 70, [[1360, 360]])],
    becomes: { when: EM_SPAR, to: 'maple_spar', x: JANG_SEAT.x, y: GROUND_Y },
    enterScene: [{ when: EM_FAREWELL, cutscene: 'em_final' }],
  },
  // 대련 (수련터와 같은 자리, 발판·몬스터 없음): 장일도를 상대로 시간만 버팀. 나갔다 오면 처음부터
  maple_spar: {
    ...maple('수련터', 'maple_ridge', []),
    portals: [{ x: 70, to: 'maple_path', toX: 1650, label: '단풍 벼랑길' }],
    npcs: [], signs: [], spawns: [],
    safe: false, noMount: true,
    spar: { mob: 'jang_spar', x: 1150, seconds: EM_SPAR_SECONDS, flag: 'em_sparred' },
    becomes: { when: { not: EM_SPAR }, to: 'maple_ridge', ...JANG_SEAT },
  },
  // 감나무 숲: 멧돼지 · 도깨비불 (Lv 20~21), 감나무 (↑ 로 땀)
  maple_grove: {
    ...maple('감나무 숲', 'maple_grove', [{ x: 360, y: 360, w: 280 }, { x: 800, y: 250, w: 260 }, { x: 1180, y: 360, w: 280 }]),
    portals: [
      { x: 70, to: 'maple_ridge', toX: 1650, label: '수련터' },
      { x: 1730, to: 'maple_mist', toX: 140, label: '단풍 안개숲' },
    ],
    npcs: [], signs: [],
    spawns: [...packs('maple_boar', 80, [[500, GROUND_Y], [1300, GROUND_Y]]), ...packs('maple_wisp', 70, [[420, 360], [860, 250], [1220, 360], [900, GROUND_Y]])],
    gathers: [220, 700, 1060, 1500, 1610].map(x => ({ x, node: 'persimmon' })),
  },
  // 단풍 안개숲 (신규): 도깨비불 · 안개 늑대 (Lv 21~22)
  maple_mist: {
    ...maple('단풍 안개숲', 'maple_mist', [{ x: 280, y: 360, w: 300 }, { x: 760, y: 250, w: 320 }, { x: 1220, y: 360, w: 300 }]),
    portals: [
      { x: 70, to: 'maple_grove', toX: 1650, label: '감나무 숲' },
      { x: 1730, to: 'maple_deep', toX: 140, label: '깊은 골짜기' },
    ],
    npcs: [], signs: [],
    spawns: [...packs('maple_wolf', 85, [[460, GROUND_Y], [940, GROUND_Y], [1420, GROUND_Y], [360, 360], [1280, 360]]), ...packs('maple_wisp', 70, [[820, 250]])],
  },
  // 깊은 골짜기: 협곡 범 · 야차 (Lv 23~24)
  maple_deep: {
    ...maple('깊은 골짜기', 'maple_deep', [{ x: 340, y: 360, w: 320 }, { x: 760, y: 250, w: 300 }, { x: 1200, y: 360, w: 320 }]),
    portals: [{ x: 70, to: 'maple_mist', toX: 1650, label: '단풍 안개숲' }],
    npcs: [], signs: [],
    spawns: [...packs('maple_tiger', 100, [[500, GROUND_Y], [1020, GROUND_Y], [1460, GROUND_Y]]), ...packs('maple_yacha', 80, [[380, 360], [800, 250], [1240, 360]])],
  },
  // 폐허 감시초소 (보스 방): 무너진 망루. 폭풍부리 그레이븐이 한 번 나옴 (보스 메뉴 난이도). 이야기로 처음 깰 때만 녹스가 같이 싸움
  outpost: {
    name: '폐허 감시초소', width: 1300, bgColor: 0x3a2622,
    bg: { img: 'canyon_outpost', groundY: 819 },
    platforms: [],
    portals: [{ x: 70, to: 'canyon', toX: CANYON.gate - 80, label: '붉은 바람 협곡' }],
    npcs: [{ id: 'nox', x: 320, when: { all: [{ quest: 'c1q15', state: 'active' }, { flag: 'c1_gv', lt: 1 }] } }],
    signs: [],
    spawns: [{ x: 900, mob: 'graven', once: true }],
    allyNpcs: [{ npc: 'nox', when: { all: [{ quest: 'c1q15', state: 'active' }, { flag: 'c1_gv', gte: 1 }] } }],
    respawn: { map: 'canyon', x: CANYON.gate - 120 },
    enterScene: [{ when: { all: [{ quest: 'c1q15', state: 'active' }, { flag: 'c1_gv', lt: 1 }] }, cutscene: 'c1_graven' }],
  },
  // 폐허 감시초소 (장면 전용, 그레이븐을 쓰러뜨린 뒤 컷신): 보스 방과 같은 모습, 몬스터 없음
  outpost_scene: {
    name: '폐허 감시초소', width: 1300, bgColor: 0x3a2622, safe: true,
    bg: { img: 'canyon_outpost', groundY: 819 },
    platforms: [],
    portals: [{ x: 70, to: 'canyon', toX: CANYON.gate - 80, label: '붉은 바람 협곡' }],
    npcs: [{ id: 'nox', x: 420, when: { quest: 'c1q15', state: 'ready' } }],
    signs: [],
    spawns: [],
  },
  // ---- 던전 「버려진 옛 수문 관리소」 (1장 Q16, 2026-12-01) ----
  // 1구역 수문 통제실: 까마귀단 정예 + 안쪽 수문 레버 → 지하 통로
  sluice1: {
    name: '수문 통제실', width: 1600, indoor: true, bgColor: 0x1c2630,
    bg: { img: 'sluice_control', groundY: 819 },
    platforms: [{ x: 520, y: 360, w: 200 }, { x: 900, y: 300, w: 200 }],
    portals: [
      { x: 70, to: 'canyon', toX: CANYON.sluice - 60, label: '붉은 바람 협곡' },
      { x: 1530, to: 'sluice2', toX: 140, label: '지하 통로', when: { flag: 'c1_sluice', gte: 1 } },
    ],
    npcs: [{ id: 'sluice_lever', x: 1420 }],
    pickups: elCatalysts('sluice1'),
    signs: [],
    spawns: [
      ...[420, 700, 980, 1200].map(x => ({ x, mob: 'crow_elite' as const })),
      { x: 600, mob: 'crow_elite', y: 360 }, { x: 1000, mob: 'crow_elite', y: 300, elite: ['iron'] },
    ],
    allyNpcs: [{ npc: 'nox', when: Q16 }],
    enterScene: [{ when: { all: [Q16, { flag: 'c1_s1f', lt: 1 }] }, cutscene: 'c1_sluice1' }],
  },
  // 2구역 임시 장물 보관실: 나무 상자 속 마을 사람들의 마력 물건 → 3구역 저수조 (보스 방)
  sluice2: {
    name: '임시 장물 보관실', width: 1300, indoor: true, safe: true, bgColor: 0x2a2218,
    bg: { img: 'sluice_storage', groundY: 819 },
    platforms: [],
    portals: [
      { x: 70, to: 'sluice1', toX: 1450, label: '수문 통제실' },
      { x: 1230, to: 'reservoir', toX: 200, label: '지하 배수 저수조', confirm: '강력한 기운이 느껴집니다. 이동하시겠습니까?', boss: 'true_corvus', when: { any: [{ all: ['c1_statue', 'c1_book', 'c1_fire'].map(id => ({ flag: `got_${id}`, gte: 1 }) as Cond) }, { quest: 'c1q16', state: 'done' }] } },
    ],
    npcs: [],
    signs: [],
    spawns: [],
    pickups: [
      { id: 'c1_statue', x: 560, item: 'mini_statue', when: Q16 },
      { id: 'c1_book', x: 780, item: 'mori_book', when: Q16 },
      { id: 'c1_fire', x: 1000, item: 'elem_fire', when: Q16 },
    ],
    enterScene: [{ when: { all: [Q16, { flag: 'c1_s2f', lt: 1 }] }, cutscene: 'c1_sluice2' }],
  },
  // 3구역 지하 배수 저수조 (보스 방): 「(진) 코르버스」. 이야기로 처음 깰 때만 녹스가 같이 싸우고, 2페이즈에 경비대·브람 협력
  reservoir: {
    name: '지하 배수 저수조', width: 1100, indoor: true, bgColor: 0x141c22,
    bg: { img: 'sluice_reservoir', groundY: 819 },
    platforms: [],
    portals: [{ x: 70, to: 'sluice2', toX: 1150, label: '임시 장물 보관실' }],
    npcs: [
      { id: 'nox', x: 420, when: { all: [Q16, { flag: 'c1_tc', lt: 1 }] } },
      // 2페이즈 협력: 입구 쪽 파말·로스 경비대·브람
      ...([['pamal', 90], ['guard_a1', 140], ['guard_a2', 180], ['bram', 230]] as const).map(([id, x]) => ({ id, x, when: { all: [Q16, { flag: 'c1_p2', gte: 1 }] } as Cond })),
    ],
    signs: [],
    spawns: [{ x: 850, mob: 'true_corvus', once: true, dormant: true }],
    allyNpcs: [{ npc: 'nox', when: { all: [Q16, { flag: 'c1_tc', gte: 1 }] } }],
    respawn: { map: 'sluice2', x: 1100 },
    enterScene: [
      { when: { all: [Q16, { flag: 'c1_tc', lt: 1 }] }, cutscene: 'c1_true' },
      // 졌다가 다시 들어오면: 협력 연출도 처음부터
      { when: { all: [Q16, { flag: 'c1_p2', gte: 1 }] }, cutscene: 'c1_true_again' },
    ],
  },
  // 저수조 (장면 전용, 이긴 뒤): 코르버스 · 씨앗 · 베일 환영 · 하웰·루시안·교수진
  reservoir_scene: {
    name: '지하 배수 저수조', width: 1500, indoor: true, safe: true, bgColor: 0x141c22,
    bg: { img: 'sluice_reservoir', groundY: 819 },
    platforms: [{ x: 1180, y: 250, w: 200 }],
    portals: [{ x: 70, to: 'sluice2', toX: 1150, label: '임시 장물 보관실' }],
    npcs: [
      { id: 'nox', x: 800, when: { quest: 'c1q16', state: 'ready' } },
      { id: 'corvus', x: 1000, when: { quest: 'c1q16', state: 'ready' } },
      { id: 'veil', x: 1300, when: { all: [{ quest: 'c1q16', state: 'ready' }, { flag: 'c1_vl', eq: 1 }] } },
      // 저수조 상층 환기구 너머 (검사로 할 때만, 잠깐)
      { id: 'twin', x: 1280, y: 250, when: { all: [{ quest: 'c1q16', state: 'ready' }, { flag: 'c1_twin', eq: 1 }] } },
      ...([['howell', 20], ['lucian', 50], ['prof_sword', 80], ['prof_magic', 110], ['prof_bow', 140], ['guard_a1', 0], ['guard_a2', 30]] as const)
        .map(([id, x]) => ({ id, x, when: { all: [{ quest: 'c1q16', state: 'ready' }, { flag: 'c1_kg', gte: 1 }] } as Cond })),
    ],
    signs: [],
    spawns: [],
  },
  gather_test: {
    name: '채집 공간', width: GATHER_MAP.width, safe: true, top: -150, bgColor: 0x24302a,
    platforms: GATHER_MAP.floors.slice(1).map(y => ({ x: GATHER_MAP.left, y, w: GATHER_MAP.w })),
    portals: [{ x: 70, to: 'town', toX: TOWN_GATHER.portal, toY: TOWN_GATHER.y, label: '마을' }],
    npcs: [{ id: 'gatherer', x: 180 }],
    signs: [],
    spawns: [],
    gathers: GATHER_MAP.floors.flatMap((y, i) => [320, 520, 720].map(x => ({ x: x + (i % 2) * 60, y: i ? y : undefined, node: i % 2 ? 'tin' : 'blue_herb' }))),
  },
  my_workshop: {
    name: '개인 공방', width: 1113, indoor: true, safe: true, bg: { img: 'school_workshop', groundY: 706 },
    platforms: [],
    portals: [{ x: 126, to: 'school_hall', toX: HALL_DORM_X - 80, label: '학교 홀' }],
    npcs: [],
    signs: [],
    spawns: [],
  },
  // 공방 내부 (배경 그림 1774×887, 발 줄 716)
  workshop: {
    name: '공방 내부', width: 1164, indoor: true, bg: { img: 'workshop', groundY: 716 }, safe: true,
    platforms: [],
    portals: [
      { x: 1100, to: 'workshop_gate', toX: 600, label: '공방 입구' },
      // 지하: 처음엔 시험(갇힘), 골렘을 잡은 뒤로는 보통 사냥터
      { x: 120, to: 'under_trial', toX: UNDER.mid, toY: UNDER.top, label: '공방 지하', when: { not: { quest: 'mg11', state: 'done' } } },
      { x: 120, to: 'under', toX: UNDER.mid, toY: UNDER.top, label: '공방 지하', when: { quest: 'mg11', state: 'done' } },
    ],
    npcs: [
      { id: 'mage_friend', x: 860, when: friend({ all: [{ quest: 'mg9', state: 'done' }, { any: [{ quest: 'mg10', state: 'none' }, { quest: 'mg10', state: 'active' }] }] }) }, { id: 'warrior_friend', x: 860, when: wfriend({ all: [{ quest: 'mg9', state: 'done' }, { any: [{ quest: 'mg10', state: 'none' }, { quest: 'mg10', state: 'active' }] }] }) },
      // 골렘 뒤: 윗층에서 후일담
      { id: 'mage_friend', x: 860, when: friend({ any: [{ quest: 'mg12', state: 'active' }, { quest: 'mg12', state: 'ready' }] }) }, { id: 'warrior_friend', x: 860, when: wfriend({ any: [{ quest: 'mg12', state: 'active' }, { quest: 'mg12', state: 'ready' }] }) },
    ],
    signs: [],
    spawns: [],
  },
  // 공방 지하 (세로로 긴 맵, 배경 색만): 위 발판에서 시작 → 양옆 발판 3개씩 → 바닥 가운데 골렘 방 포탈
  // 시험: 들어오면 갇힘 (나가는 포탈 없음), 몬스터 한 번씩만. 다 잡으면 바닥 가운데 포탈이 열림. 골렘을 잡으면 보통 사냥터로 바뀜
  under_trial: {
    name: '공방 지하', width: UNDER.width, indoor: true, top: UNDER.mapTop, bgColor: 0x1a1626, bg: { img: 'under', groundY: 1421 },
    platforms: UNDER.platforms,
    portals: [],
    // 다 잡으면 마법사가 문 옆에 나타나 골렘 퀘스트를 줌
    npcs: [{ id: 'mage_friend', x: UNDER.mid + 110, when: friend({ quest: 'mg10', state: 'ready' }) }, { id: 'warrior_friend', x: UNDER.mid + 110, when: wfriend({ quest: 'mg10', state: 'ready' }) }],
    signs: [],
    spawns: UNDER.spawns.map(sp => ({ ...sp, once: true })),
    becomes: { when: { quest: 'mg10', state: 'done' }, to: 'under_cleared' },
  },
  // 지하 시험을 끝낸 뒤 ~ 골렘을 처음 잡기 전: 몬스터 없음, 여전히 갇힘, 골렘 방 문이 열려 있음.
  // 골렘 방에서 쓰러지면 여기 위쪽 발판에서 깨어남. 골렘을 처음 잡으면(퀘스트 끝) 몬스터가 나오는 보통 지하로
  under_cleared: {
    name: '공방 지하', width: UNDER.width, indoor: true, top: UNDER.mapTop, bgColor: 0x1a1626, bg: { img: 'under', groundY: 1421 },
    platforms: UNDER.platforms,
    portals: [
      { x: UNDER.mid, to: 'golem_room', toX: 220, label: '???', confirm: '강력한 기운이 느껴집니다. 이동하시겠습니까?', boss: 'golem' },
    ],
    // mg11 을 못 받고 넘어온 저장(2026-11-30 버그)도 동급생이 서 있어서 다시 받을 수 있음
    npcs: [{ id: 'mage_friend', x: UNDER.mid + 110, when: friend(MG11_WAIT) }, { id: 'warrior_friend', x: UNDER.mid + 110, when: wfriend(MG11_WAIT) }],
    signs: [],
    spawns: [],
    becomes: { when: { quest: 'mg11', state: 'done' }, to: 'under' },
  },
  under: {
    name: '공방 지하', width: UNDER.width, indoor: true, top: UNDER.mapTop, bgColor: 0x1a1626, bg: { img: 'under', groundY: 1421 },
    platforms: UNDER.platforms,
    portals: [
      { x: UNDER.mid, y: UNDER.top, to: 'workshop', toX: 220, label: '공방 내부' },
      { x: UNDER.mid, to: 'golem_room', toX: 220, label: '???', confirm: '강력한 기운이 느껴집니다. 이동하시겠습니까?', boss: 'golem' },
      // 던전 입구 (바닥 왼쪽)
      { x: 150, to: 'dungeon1', toX: 220, label: '잊힌 공방', confirm: '던전 잊힌 공방에 들어갈까? (방 3개, 다 잡아야 다음 방)' },
    ],
    npcs: [],
    signs: [],
    spawns: UNDER.spawns,
  },
  // 골렘 방 (슬라임 맵 크기). 입장 포탈에서 고른 난이도로 골렘이 한 번만 나옴. 골렘 퀘스트를 끝냈으면 나가는 포탈
  golem_room: {
    name: '???', width: GOLEM_ROOM.width, indoor: true, walk: GOLEM_ROOM.walk, bgColor: 0x15121e, bg: { img: 'golem_room', groundY: 714 }, orb: { x: GOLEM_ROOM.mid, y: 150 },
    platforms: [],
    portals: [{ x: 220, to: 'under', toX: UNDER.mid, label: '공방 지하', when: { quest: 'mg11', state: 'done' } }],
    npcs: [],
    signs: [],
    spawns: [{ x: 800, mob: 'golem', once: true }],
    // 쓰러지면 공방 지하 위쪽 (위 포탈 옆)
    respawn: { map: 'under_trial', x: UNDER.mid, y: UNDER.top },
  },
  // ===== 개인 훈련장: 허수아비를 때려 초당 피해를 재는 곳 (2026-11-25 훈련장 → 개인 훈련장, 훈련동 복도에서). 안전 지대 =====
  training: {
    name: '개인 훈련장', width: 1300, safe: true,
    bg: { img: 'school_training_yard', groundY: 819 },
    platforms: [],
    portals: [{ x: 70, to: 'training_wing', toX: WING_DOORS[0], label: '훈련동 복도' }],
    // 검사 1막: 바르크 교수가 안부를 물음 (컷신 em_barg)
    npcs: [{ id: 'prof_sword', x: 1050, when: { quest: 'em1', state: 'ready' } }], signs: [],
    spawns: [{ x: 800, mob: 'dummy' }],
    enterScene: [{ when: { quest: 'em1', state: 'ready' }, cutscene: 'em_barg' }],
  },
  // ===== 훈련동 (2026-11-25): 학교 바깥 훈련동 포탈 → 복도 → 개인 훈련장 · 훈련실 =====
  training_wing: {
    name: '훈련동 복도', width: 1300, indoor: true, safe: true, bgColor: 0x2b2620,
    bg: { img: 'school_training_wing', groundY: 819 },
    platforms: [],
    portals: [
      { x: 70, to: 'school', toX: SCHOOL_TRAINING_X, label: '마법 학교' },
      { x: WING_DOORS[0], to: 'training', toX: 120, label: '개인 훈련장' },
      { x: WING_DOORS[1], to: 'training_room', toX: 120, label: '훈련실' },
      { x: WING_DOORS[2], to: 'training_wing', toX: WING_DOORS[2], label: '', closed: '지금은 들어갈 수 없다.', when: { not: EL_UNDER_OPEN } },
      // 마법사 1막: 엘린 교수가 내려간 뒤 열림
      { x: WING_DOORS[2], to: 'training_under', toX: 120, label: '훈련장 지하', when: EL_UNDER_OPEN },
    ],
    npcs: [], signs: [], spawns: [],
  },
  // 훈련장 지하 (마법사 1막, 2026-12-06): 배경 그림 없음 (임시). 엘린 교수의 시험 자리
  training_under: {
    name: '훈련장 지하', width: 1400, indoor: true, safe: true, bgColor: 0x1d1a26,
    circle: { x: 900, color: 0x8a7ad0, size: 360, squash: 0.28 },
    platforms: [],
    portals: [{ x: 70, to: 'training_wing', toX: WING_DOORS[2], label: '훈련동 복도' }],
    npcs: [{ id: 'prof_magic', x: 1000, when: EL_UNDER_ELIN }], signs: [], spawns: [],
    becomes: { when: EL_TRIAL, to: 'training_trial' },
  },
  // 훈련장 지하 시험 (마법사 1막 el4): 엘린봇 2.0. 촉매 전환(C) + 마력탄만, 다른 스킬 잠김. 엘린 교수는 입구 쪽에서 지켜봄
  training_trial: {
    name: '훈련장 지하', width: 1400, indoor: true, noMount: true, catalyst: true, bgColor: 0x1d1a26,
    circle: { x: 900, color: 0x8a7ad0, size: 360, squash: 0.28 },
    platforms: [],
    portals: [{ x: 70, to: 'training_wing', toX: WING_DOORS[2], label: '훈련동 복도' }],
    npcs: [{ id: 'prof_magic', x: 160 }], signs: [],
    spawns: [{ x: 1000, mob: 'elinbot', once: true, tag: 'elinbot' }],
    becomes: { when: { not: EL_TRIAL }, to: 'training_under' },
    respawn: { map: 'training_wing', x: WING_DOORS[2] },
  },
  // 미지의 공간 (마법사 1막 el5): 배경 그림 없이 희뿌연 안개 + 역광 (haze). 역광의 작은 보석, 화면 밖의 일곱 잔상
  void_space: {
    name: '???', width: VOID_SPACE.width, walk: VOID_SPACE.walk, indoor: true, safe: true, noMount: true, bgColor: 0xc9c9cf,
    haze: { x: VOID_SPACE.gem, y: GROUND_Y - 150 },
    platforms: [], portals: [],
    npcs: [{ id: 'el_gem', x: VOID_SPACE.gem, when: EL_VOID }, ...EL_SEVEN.map(o => ({ id: o.id, x: o.from, when: EL_VOID }))],
    signs: [], spawns: [],
    respawn: { map: 'void_space', x: 700 },
  },
  // 훈련실: 훈련 인형(Lv 1~2) 상시. 튜토리얼 훈련교관 카일라. 오른쪽 끝 = 합동 훈련실 (튜토리얼 동안만)
  training_room: {
    name: '훈련실', width: 1400, indoor: true, bgColor: 0x30281f,
    bg: { img: 'school_training_room', groundY: 819 },
    platforms: [],
    portals: [
      { x: 70, to: 'training_wing', toX: WING_DOORS[1], label: '훈련동 복도' },
      { x: ROOM_JOINT_X, to: 'training_joint', toX: 200, label: '합동 훈련실', when: { quest: 'tu6', state: 'active' } },
      { x: ROOM_JOINT_X, to: 'training_joint2', toX: 420, label: '합동 훈련실', when: { quest: 'tu7', state: 'active' } },
    ],
    npcs: [{ id: 'kyla', x: 250 }],
    signs: [],
    spawns: [450, 600, 750, 900, 1050, 1180].map(x => ({ x, mob: 'training_doll' as const })),
    respawn: { map: 'training_room', x: 200 },
  },
  // 합동 훈련실 (튜토리얼 장면 맵): 1) 인형 3기 (처음 들어오면 카일라 설명) → 2) 폭주한 인형
  training_joint: jointRoom(
    [800, 950, 1100].map(x => ({ x, mob: 'training_doll' as const, once: true, tag: 'tu_doll' })),
    { when: { all: [{ quest: 'tu6', state: 'active' }, { flag: 'tu_joint', lt: 1 }] }, cutscene: 'tu_joint' },
  ),
  training_joint2: jointRoom([{ x: 900, mob: 'training_doll_x', once: true, tag: 'tu_boss', elite: ['rage'] }]),
  // ===== 던전: 잊힌 공방 (공방 지하 바닥 왼쪽 포탈). 방 3개, 웨이브를 다 잡으면 다음 방 포탈이 열림. 왼쪽 포탈은 언제나 나가기 =====
  dungeon1: dungeonRoom('잊힌 공방 1', 'workshop', 716, 1164, undefined, 'dungeon2', [
    [{ x: 600, mob: 'guard_a' }, { x: 800, mob: 'guard_a' }, { x: 1000, mob: 'guard_a' }, { x: 900, mob: 'guard_d', y: GROUND_Y - 160 }],
    [{ x: 650, mob: 'guard_b' }, { x: 950, mob: 'guard_b' }, { x: 700, mob: 'guard_d', y: GROUND_Y - 150 }, { x: 1000, mob: 'guard_d', y: GROUND_Y - 200 }],
    [{ x: 750, mob: 'guard_c' }, { x: 1000, mob: 'guard_a', elite: ['swift'] }],
  ]),
  dungeon2: dungeonRoom('잊힌 공방 2', 'workshop', 716, 1164, undefined, 'dungeon3', [
    [{ x: 650, mob: 'guard_c' }, { x: 950, mob: 'guard_c' }, { x: 600, mob: 'guard_d', y: GROUND_Y - 160 }, { x: 1000, mob: 'guard_d', y: GROUND_Y - 200 }],
    [{ x: 600, mob: 'guard_b' }, { x: 1000, mob: 'guard_b' }, { x: 800, mob: 'guard_c' }, { x: 850, mob: 'guard_d', y: GROUND_Y - 180, elite: ['rage'] }],
    [{ x: 600, mob: 'guard_a' }, { x: 750, mob: 'guard_a', elite: ['iron'] }, { x: 900, mob: 'guard_a' }, { x: 1050, mob: 'guard_a', elite: ['swift'] }],
  ]),
  dungeon3: dungeonRoom('잊힌 공방 3', 'golem_room', 714, GOLEM_ROOM.width, GOLEM_ROOM.walk, null, [
    [{ x: 500, mob: 'guard_d', y: GROUND_Y - 160 }, { x: 750, mob: 'guard_d', y: GROUND_Y - 200 }, { x: 900, mob: 'guard_d', y: GROUND_Y - 150 }],
    [{ x: 780, mob: 'guard_boss', elite: ['iron', 'rage'] }, { x: 600, mob: 'guard_a' }, { x: 950, mob: 'guard_a' }],
  ], { gold: 400, exp: 400 }),
  // 골렘을 처음 잡은 순간 옮겨 오는 장면 전용 맵 (골렘 방과 같은 모습, 골렘 없음): 수상한 자가 결정체를 가져감 (컷신 mg_steal)
  golem_scene: {
    name: '???', width: GOLEM_ROOM.width, indoor: true, walk: GOLEM_ROOM.walk, bgColor: 0x15121e, bg: { img: 'golem_room', groundY: 714 }, orb: { x: GOLEM_ROOM.mid, y: 150 }, safe: true,
    platforms: [],
    portals: [{ x: 220, to: 'under', toX: UNDER.mid, toY: UNDER.top, label: '공방 지하', when: { quest: 'mg11', state: 'done' } }],
    npcs: [
      { id: 'mage_friend', x: 400, when: friend({ quest: 'mg11', state: 'ready' }) }, { id: 'warrior_friend', x: 400, when: wfriend({ quest: 'mg11', state: 'ready' }) },
      // 컷신이 끝나면(플래그) 사라짐
      { id: 'villain', x: 1120, when: { flag: 'mg_stolen', lt: 1 } },
    ],
    signs: [],
    spawns: [],
  },
};

/**
 * 배경 음악 (assets/sound/BGM/ 아래 파일 이름, .mp3 빼고). 없는 맵은 음악 없음 (사냥터 기본은 조용함).
 * 같은 음악인 맵끼리 옮겨 다니면 음악이 처음부터 다시 나오지 않고 이어짐 (2026-11-21, 임시 음악)
 */
export const MAP_BGM: Partial<Record<MapId, string>> = {
  // 마을 · 학교 바깥 · 학교 안 전부
  town: 'Noblesse nostalgia', town_raid: 'Noblesse nostalgia', school: 'Noblesse nostalgia', school_hall: 'Noblesse nostalgia', school_hallway: 'Noblesse nostalgia',
  classroom_sword: 'Noblesse nostalgia', classroom_magic: 'Noblesse nostalgia', classroom_bow: 'Noblesse nostalgia',
  dorm: 'Noblesse nostalgia', my_workshop: 'Noblesse nostalgia', training: 'Noblesse nostalgia',
  auditorium: 'Noblesse nostalgia', training_wing: 'Noblesse nostalgia', training_room: 'Noblesse nostalgia', training_joint: 'Noblesse nostalgia', training_joint2: 'Noblesse nostalgia', training_under: 'Noblesse nostalgia', training_trial: 'GelimerLab',
  // 슬라임 사냥터 3개
  field: 'MoonlightShadow', field2: 'MoonlightShadow', honey_field: 'MoonlightShadow', bee_farm: 'MoonlightShadow', road: 'MoonlightShadow',
  // 공방 안 전부 (던전 잊힌 공방 포함)
  workshop: 'LowGradeOre', under_trial: 'LowGradeOre', under_cleared: 'LowGradeOre', under: 'LowGradeOre',
  dungeon1: 'LowGradeOre', dungeon2: 'LowGradeOre', dungeon3: 'LowGradeOre',
  // 골렘 보스
  golem_room: 'GelimerLab', golem_scene: 'GelimerLab',
  // 메인스토리 1장 상부 (2026-11-30, 임시)
  swamp: 'MoonlightShadow',
  // 광산 안 전부 (2026-12-01 유저)
  mine_entry: 'PowerStation', mine_mid: 'PowerStation', refinery: 'PowerStation',
  // 코르버스 전투: 아지트 안쪽 창고 · 지하 배수 저수조 (2026-12-01 유저)
  hideout_store: 'FinalFight', reservoir: 'FinalFight',
};
