// 퀘스트 (기획서 6장).
// - 교수님 일일 퀘스트: giver 'prof', daily true → 교수님 퀘스트 메뉴에 나옴, 하루(내 컴퓨터 날짜)에 한 번씩. minLevel 이상만
// - 목표(goals)는 여러 개 가능, 전부 해야 보고
// - 전달 퀘스트: start 로 물건을 주고, 목표 = [모아 오기(그 물건), 말 걸기(받을 사람)]
// - 이야기 퀘스트: 대화 NPC 대사의 { do: { quest: 'give', id } } 로 받고, { do: { quest: 'report', id } } 로 보고
import type { MapId } from './maps';
import type { MonsterId } from './monsters';

/** 퀘스트 목표 */
export type QuestGoal = (

  /** 몬스터 처치. mob: 몬스터 종류 (없으면 아무거나). tag 가 있으면 그 이름표 몬스터만 셈 (보스 등, 컷신의 fight 로 나옴) */
  | { kind: 'kill'; mob?: MonsterId; n: number; tag?: string }
  /** 물건 모아 오기 (가방에 있는 개수로 셈, 보고할 때 가져감) */
  | { kind: 'collect'; item: string; n: number; /** 보고할 때 가져가지 않음 (나중에도 쓰는 재료) */ keep?: boolean }
  /** 누구에게 말 걸기 (그 NPC 대사에 { do: { quest: 'report' } } 가 있어야 끝남) */
  | { kind: 'talk'; npc: string }
  /** 어느 맵에 가 보기 */
  | { kind: 'visit'; map: MapId }
  /** 레벨 n 달성 */
  | { kind: 'level'; n: number }
  /** 스킬 배우기 (skill 이 없으면 아무 스킬이나 하나) */
  | { kind: 'learn'; skill?: string }
  /** 장비 끼기 (item 이 있으면 그 장비, 없으면 아무 장비나) */
  | { kind: 'equip'; item?: string }
  /** 맵에서 줍기 (maps.ts 의 pickups). 주운 수로 셈 → 가방에서 버려도 안 줄어듦 */
  | { kind: 'gather'; item: string; n: number }
  /** 플래그 여러 개 켜기 (대사의 { do: { flag, set: 1 } }, 켜진 수로 셈. 초대장 전달 등) */
  | { kind: 'flags'; flags: string[]; label: string }
  /** 다른 퀘스트 끝내기. optional 이면 안 해도 보고할 수 있음 (조건 줄에만 보임) */
  | { kind: 'quest'; quest: string; optional?: boolean }
) & {
  /** 퀘스트 창·화면 왼쪽에 보일 조건 글 (없으면 목표에서 만듦: "경비기계A 처치 3/5" 등) */
  text?: string;
  /** 길 안내 힌트 (flags 등 위치가 드러나지 않는 목표용) */
  where?: MapId;
  x?: number;
  npc?: string;
};

export interface QuestReward {
  /** 숫자 또는 레벨에 따라 바뀌는 값 */
  exp?: number | ((level: number) => number);
  gold?: number;
  items?: { id: string; n: number }[];
  /** 1차 전직 완료 (job.ts) */
  job?: 'ember' | 'elem';
}

export interface QuestDef {
  id: string;
  name: string;
  /** 메인 퀘스트 (노란 동그라미, 목록 위쪽). 없으면 일반 퀘스트 (흰 동그라미) */
  main?: boolean;
  /** 개요 (퀘스트 창에 보임) */
  desc: string;
  /** 목표들. 여러 개면 전부 해야 보고할 수 있다 (동시에 진행) */
  goals: QuestGoal[];
  reward: QuestReward;
  /** 받을 때 주는 물건 (전달 퀘스트: 이 물건을 모아 오기 목표 + 말 걸기 목표로 전달). 가방에 자리가 없으면 못 받음 */
  start?: { items: { id: string; n: number }[] };
  /** 누가 주는지: 'prof'(교수님 메뉴) 또는 대화 NPC id. '' 이면 퀘스트 창의 관련 NPC 가 '없음' */
  giver: string;
  /** 끝난 뒤 다시 받을 수 있는지 */
  repeat?: boolean;
  /** 일일 퀘스트: 끝내면 그날은 끝, 다음 날(내 컴퓨터 날짜 바뀌면) 다시 받을 수 있음 */
  daily?: boolean;
  /** 이 레벨부터 받을 수 있음 (교수님 일일 퀘스트) */
  minLevel?: number;
  /** 다 하면 NPC 에게 안 가도 바로 보고됨 */
  auto?: boolean;
  /** 보고하면 바로 받는 다음 퀘스트 (자동 수락) */
  next?: string;
  /** 끝났을 때 "퀘스트 완료" 대신 띄울 큰 글씨 */
  doneBanner?: string;
  /** 하는 동안 밤으로 고정 */
  nightLock?: boolean;
  /** 하는 동안 아침으로 고정, 이 플래그가 서면 풀림 (2026-12-04) */
  morningLock?: string;
  /** 이 직업이면 (이야기 NPC 가 동행하지 않아서) 다 하면 바로 끝나고 next 를 바로 받음 */
  solo?: { cls: 'warrior' | 'mage' | 'archer'; next?: string };
  /** 완료 조건을 채우는 순간 이 맵으로 옮기고 컷신 (직업마다 다른 컷신이면 cutsceneFor) */
  readyScene?: { map: MapId; x: number; cutscene: string; cutsceneFor?: Partial<Record<'warrior' | 'mage' | 'archer', string>> };
  /** 하는 동안 따라다니는 NPC (연출, 무적. 플레이어 직업이 그 NPC 와 같으면 안 나옴) */
  companion?: { npc: string; notCls?: 'warrior' | 'mage' | 'archer'; /** 이 플래그가 서면 안 따라옴 */ until?: string };
  /** 길 안내 목적지 (없으면 목표에서 짐작: 말 걸기 → 그 NPC 맵, 가기 → 그 맵, 처치 → 그 몬스터 맵) */
  where?: MapId;
}

/** 초대장 배달(bd3) 받을 NPC (플래그 bd3_<id>) */
export const BD3_TARGETS = ['smith', 'masha', 'choir_kid', 'shop', 'firework_master'] as const;

export const QUESTS: QuestDef[] = [
  // ---- 튜토리얼: 입학식 (2026-11-25, document/scenario 튜토리얼 시나리오). 새 캐릭터가 학교 홀에 들어오면 시작. 목표 Lv 1 → 3 ----
  // 장면 대화는 tut_scene (컷신 talk), 동급생 셋 = 내 직업 + 동급생 둘 (npcs.ts CLASSMATE)
  {
    id: 'tu1', name: '수석 입학생의 대소동', main: true, desc: '입학식이 열리는 강당으로 가자. (학교 홀 오른쪽 문)', giver: 'tut_scene', where: 'auditorium',
    goals: [{ kind: 'visit', map: 'auditorium' }], reward: { exp: 10 },
    readyScene: { map: 'auditorium', x: 120, cutscene: 'tu_cer' },
  },
  {
    id: 'tu2', name: '첫날부터 벌청소', main: true, desc: '입학식에서 소란을 피운 벌로 학교 홀과 정원(학교 바깥)의 쓰레기를 치우자.', giver: 'mage_friend', where: 'school_hall',
    goals: [{ kind: 'gather', item: 'trash', n: 5 }], reward: { exp: 15 },
  },
  {
    id: 'tu3', name: '학교생활의 기본', main: true, desc: '학교 홀 오른쪽 끝 문으로 기숙사 방 위치를 확인하고 훈련교관 레온에게 돌아가자.', giver: 'leon',
    goals: [{ kind: 'visit', map: 'dorm' }, { kind: 'talk', npc: 'leon' }], reward: { exp: 10 },
  },
  {
    id: 'tu4', name: '실전 기초', main: true, desc: '학교 바깥 오른쪽 훈련동의 훈련실에서 훈련교관 카일라를 만나자.', giver: 'leon',
    goals: [{ kind: 'talk', npc: 'kyla' }], reward: {},
  },
  {
    id: 'tu5', name: '기초 타격 연습', main: true, desc: '훈련실의 훈련 인형을 상대로 기초 타격 연습. (기본 공격 Z, 스킬 창 K)', giver: 'kyla',
    goals: [{ kind: 'kill', mob: 'training_doll', n: 3 }], reward: { exp: 15 },
  },
  {
    id: 'tu6', name: '합동 연습 전투', main: true, desc: '훈련실 오른쪽 끝 합동 훈련실에서 3인 1조로 훈련 인형 제압.', giver: 'kyla', where: 'training_joint',
    goals: [{ kind: 'kill', n: 3, tag: 'tu_doll' }], reward: { exp: 10 },
    readyScene: { map: 'training_joint2', x: 420, cutscene: 'tu_berserk' },
  },
  {
    id: 'tu7', name: '합동 훈련실의 폭주', main: true, desc: '마력이 역류해 폭주한 훈련 인형을 셋이서 제압하자.', giver: 'kyla', where: 'training_joint2',
    goals: [{ kind: 'kill', n: 1, tag: 'tu_boss' }], reward: { exp: 40, gold: 100 },
    readyScene: { map: 'training_joint2', x: 420, cutscene: 'tu_end' },
  },
  // ---- 미니 챕터: 마법공학의 유산 (보상·이름 임시). 2026-11-25: 목표 Lv 5~10 에 맞춰 단계마다 EXP 보상 (확인: npm run curve) ----
  // 검사·궁수: 동급생 마법사(mage_friend)가 퀘스트를 주고, 다 하면 마법사에게 가서 보고 → 마법사는 다음 맵으로 옮겨 가 있음 → 거기서 다음 퀘스트
  // 마법사: 처음(mgm2 숲 둘러보기 · mgm4 잠자기)은 혼자 — 내 머리 위 [?] 로 받고 [✔] 로 보고 (대화 NPC 'self').
  //   밤에 자다가 소리를 듣고 깸 → 학교 홀의 동급생 검사(warrior_friend)를 깨움(mgm5) → mg5 부터는 검사·궁수와 같은 퀘스트.
  //   mage_friend 가 나오는 자리(퀘스트 준 사람·보고·동행·지도)는 마법사에게 warrior_friend 로 바뀜 (FRIEND_SWAP)
  {
    id: 'mg2', name: '학교 뒤 숲 둘러보기', desc: '동급생이 밤 중의 이상한 소리를 들었다며 학교 뒤 숲을 살펴봐달라고 했다.', giver: 'mage_friend',
    goals: [{ kind: 'visit', map: 'crossroad' }, { kind: 'talk', npc: 'mage_friend' }], reward: { exp: 50 },
  },
  {
    id: 'mg4', name: '밤에 잠자기', desc: '밤에 기숙사 방 침대에서 자기', giver: 'mage_friend',
    goals: [{ kind: 'talk', npc: 'bed' }], reward: { exp: 50 },
  },
  // ---- 마법사 전용 처음 부분 ----
  {
    id: 'mgm2', name: '학교 뒤 숲 둘러보기', desc: '밤마다 학교 뒤 숲 쪽에서 이상한 소리가 들린다. 숲 깊은 곳 갈림길까지 가 보자.', giver: 'self',
    goals: [{ kind: 'visit', map: 'crossroad' }], reward: { exp: 50 },
  },
  {
    id: 'mgm4', name: '밤에 잠자기', desc: '밤에 기숙사 방 침대에서 자기', giver: 'self',
    goals: [{ kind: 'talk', npc: 'bed' }], reward: { exp: 50 },
  },
  {
    id: 'mgm5', name: '동급생 깨우기', desc: '또 그 소리가 들린다. 혼자 가기엔 위험하다. 학교 홀의 동급생 검사를 깨우자.', giver: 'self', where: 'school_hall', nightLock: true,
    goals: [{ kind: 'talk', npc: 'warrior_friend' }], reward: {},
  },
  {
    id: 'mg5', name: '동급생과 숲으로', desc: '밤의 숲 깊은 곳으로', giver: 'mage_friend',
    goals: [{ kind: 'visit', map: 'guard_a_quiet' }], reward: { exp: 50 }, auto: true, nightLock: true, doneBanner: '"…접근하지 마라."',
    companion: { npc: 'mage_friend' },
  },
  {
    id: 'mg6', name: '길을 막는 기계 처치', desc: '경비기계A 처치', giver: 'mage_friend',
    goals: [{ kind: 'kill', mob: 'guard_a', n: 5 }], reward: { exp: 100 },
  },
  {
    id: 'mg7', name: '길을 막는 기계 계속 처치', desc: '경비기계B 처치', giver: 'mage_friend',
    goals: [{ kind: 'kill', mob: 'guard_b', n: 4 }], reward: { exp: 150 },
  },
  {
    // 공방 입구에서 받음. 보고하면(템은 이때 씀) 공방 입구의 포탈이 열림
    id: 'mg9', name: '입구를 여는 장치', desc: '경비기계B 에게서 공방 퀘스트 템 얻기', giver: 'mage_friend',
    goals: [{ kind: 'collect', item: 'workshop_key', n: 1 }], reward: { exp: 150 },
  },
  {
    // 공방 안에서 받음. 지하는 갇히는 맵: 다 잡으면 마법사가 골렘 방 문 옆에 나타남 → 보고하고 골렘 퀘스트를 받으면 문이 열림
    id: 'mg10', name: '공방 지하', desc: '공방 지하의 경비기계 전부 처치', giver: 'mage_friend', where: 'under_trial',
    goals: [{ kind: 'kill', mob: 'guard_c', n: 4 }, { kind: 'kill', mob: 'guard_d', n: 4 }], reward: { exp: 200 },
    doneBanner: '강력한 기운이 느껴진다',
  },
  {
    // 골렘을 잡는 순간 장면 전용 맵으로 옮겨 컷신(수상한 자가 결정체를 가져감) → 거기 서 있는 마법사에게 보고 (보스 메뉴의 마법 골렘 워프가 열림)
    id: 'mg11', name: '마법 골렘', desc: '마법공학의 유산, 마법 골렘 처치', giver: 'mage_friend', where: 'golem_room',
    goals: [{ kind: 'kill', mob: 'golem', n: 1 }], reward: { exp: 150 },
    readyScene: { map: 'golem_scene', x: 560, cutscene: 'mg_steal', cutsceneFor: { mage: 'mg_steal_w' } },
  },
  {
    // 12. 공방 윗층(공방 내부)에서 마법사와 후일담
    id: 'mg12', name: '놓쳐 버린 결정체', desc: '공방 윗층으로 돌아가 동급생과 이야기하기', giver: 'mage_friend', where: 'workshop',
    goals: [{ kind: 'visit', map: 'workshop' }, { kind: 'talk', npc: 'mage_friend' }], reward: { exp: 50 },
  },
  {
    // 13. 학교로 돌아가 교수님께 보고 → 최종 보상 (임시: EXP·골드)
    id: 'mg13', name: '교수님께 보고', desc: '마법 학교의 교수님께 지금까지의 일을 보고하기', giver: 'mage_friend',
    goals: [{ kind: 'talk', npc: 'prof' }], reward: { exp: 400, gold: 1500 },
  },

  // ---- 영주님의 생일잔치 (2026-11-21, 마법공학의 유산을 다 끝내면 열림. 6개 중 일부, 대사·보상 임시) ----
  {
    id: 'bd1', name: '꿀케이크를 위해서라면...', desc: '마을의 마샤에게 꿀 50개 가져다주기. 꿀은 꿀 슬라임 서식지(원소 슬라임 서식지 왼쪽 위)의 꿀 슬라임에게서', giver: 'masha',
    goals: [{ kind: 'collect', item: 'honey', n: 50 }], reward: { exp: 100, gold: 800 }, where: 'honey_field',
  },
  {
    id: 'bd2', name: '영주님의 동상 제작 의뢰', desc: '대 장장이에게 쓸만한 고철 5개 가져다주기. 경비기계 A·B 가 가끔 떨어뜨림', giver: 'smith',
    goals: [{ kind: 'collect', item: 'scrap_good', n: 5 }], reward: { exp: 100, gold: 3000 }, where: 'guard_a',
  },

  // ---- 서브퀘스트 「꿀벌 파업」 (2026-12-01, document/서브퀘스트 구상 ⓪). 꿀케이크(bd1) 끝나면 들꽃 양봉장 양봉업자가 줌. 대사·보상 임시 ----
  {
    id: 'bee1', name: '꿀벌 파업', giver: 'beekeeper', where: 'bee_farm',
    desc: '슬라임 꿀이 더 달다는 소문에 자존심이 상한 꿀벌들이 파업했다. 들꽃 양봉장의 열받은 꿀벌들을 진정시키자.',
    goals: [{ kind: 'kill', mob: 'angry_bee', n: 15 }], reward: { exp: 300, gold: 600 },
  },
  {
    id: 'bee2', name: '성실한 꿀벌', giver: 'beekeeper', where: 'bee_farm',
    desc: '파업 중에도 혼자 묵묵히 일하는 성실한 꿀벌이 있다고 한다. 성실한 꿀벌에게 다가가 벌집 조각을 받아 오자. (때리면 안 된다)',
    goals: [{ kind: 'gather', item: 'honeycomb', n: 3 }], reward: { exp: 300, gold: 600, items: [{ id: 'tasty_honey', n: 3 }] },
  },

  // ---- 서브퀘스트 「모리의 서당개 프로젝트」 (2026-12-04 유저 기획, document/서브퀘스트 구상 ①). 1장 후일담(c1q17b) 뒤 매점 모리. 보상 임시 ----
  {
    id: 'mori1', name: '모리의 서당개 프로젝트', giver: 'shop', where: 'school',
    desc: '그날 이후 마법을 더 배우고 싶어졌다는 모리. 모리의 이야기를 들어 주자.',
    goals: [{ kind: 'talk', npc: 'shop' }], reward: { exp: 500, gold: 300 },
  },
  {
    id: 'mori2', name: '전문가의 불법적인 조언', giver: 'nox', where: 'school',
    desc: '녹스가 알려 준 변장 준비물(가발과 교복)을 모리에게 전하자.',
    goals: [{ kind: 'talk', npc: 'shop' }], reward: { exp: 500, gold: 300 },
  },
  {
    id: 'mori3', name: '도강 준비 (1)', giver: 'shop', where: 'dorm',
    desc: '기숙사 방 장롱에서 여벌 교복을 찾아 모리에게 가져다주자.',
    goals: [{ kind: 'flags', flags: ['mori_uniform'], label: '기숙사 장롱에서 여벌 교복 찾기' }], reward: { exp: 500, gold: 500 },
  },
  {
    id: 'mori4', name: '도강 준비 (2)', giver: 'shop',
    desc: '모리가 가발을 만들 재료를 부탁했다.',
    goals: [{ kind: 'collect', item: 'beast_fur', n: 10 }, { kind: 'collect', item: 'fiber', n: 5 }, { kind: 'collect', item: 'slime_gel', n: 5 }],
    reward: { exp: 500, gold: 800 },
  },
  {
    id: 'mori5', name: '도강 작전', giver: 'shop',
    desc: '변장한 모리와 함께 내 학과 강의실에 들어가 빈자리에 앉자.',
    goals: [{ kind: 'flags', flags: ['mori_class'], label: '강의실 빈자리에 앉기' }],
    morningLock: 'mori_class',
    companion: { npc: 'mori_d', until: 'mori_class' },
    reward: { exp: 1000, gold: 1500, items: [{ id: 'messy_wig', n: 1 }] },
  },

  // 2026-11-25: 생일잔치 목표 Lv 10~12. 사냥(꿀·고철) 경험치는 사람마다 달라서 레벨은 보상 EXP 로 맞춤 (확인: npm run curve)
  // 2026-11-21 유저 기획: 초대장 배달 · 날아간 악보 · 폭죽은 처음이지?(필수 아님, 반복). 보상 임시
  {
    id: 'bd3', name: '초대장 배달', giver: 'sebastian',
    desc: '영주의 집사 세바스찬은, 영주의 생일이 코앞인 이때 초대장을 직접 전달하러 왔다. 진즉 발송했지만 의문의 도적단에게 물자와 함께 초대장을 통째로 약탈 당했다고 한다.',
    start: { items: [{ id: 'invitation', n: 5 }] },
    goals: [{ kind: 'flags', flags: BD3_TARGETS.map(t => `bd3_${t}`), label: '초대장 전달 (대 장장이·마샤·합창단 꼬마·모리·폭죽 장인)' }],
    reward: { exp: 200, gold: 1000 }, where: 'town',
  },
  // 2026-12-04 유저: 초대장 배달 다음. 받으면 마을 주민 퀘스트 4개가 열리고, 폭죽 빼고 3개를 끝낸 뒤 보고에서 [예] → 습격 컷신
  {
    id: 'bd_help', name: '도움이 필요한 주민들', giver: 'sebastian', desc: '', where: 'town',
    goals: [
      { kind: 'quest', quest: 'bd1', text: '마샤를 돕기' },
      { kind: 'quest', quest: 'bd2', text: '대 장장이를 돕기' },
      { kind: 'quest', quest: 'bd4', text: '합창단 꼬마 돕기' },
      { kind: 'quest', quest: 'bd_fw', optional: true, text: '(선택) 폭죽 장인 돕기' },
    ],
    reward: {},
  },
  {
    id: 'bd4', name: '날아간 악보', giver: 'choir_kid',
    desc: '이 꼬마는 영주의 생일 잔치에서 노래를 부르기로 예정되어 있다. 부끄러운 성격 때문에 아무도 없는 밤에 가도에서 혼자 노래를 불렀다. 그러자 노랫소리를 듣고 온 들짐승 무리가 나타나 가도를 점령해버렸다. 그 때 들짐승이 악보를 물고 가버렸다. 꼬마는 악보를 꼭 되찾아야 한다고 부탁한다.',
    goals: [{ kind: 'gather', item: 'music_sheet', n: 5 }], reward: { exp: 100, gold: 800 }, where: 'road',
  },
  {
    id: 'bd_fw', name: '폭죽은 처음이지?', giver: 'firework_master',
    desc: '역대급 폭죽을 선보이려는 그. 우쭐대는 걸 좋아하는 성격의 이 npc는 플레이어에게도 신기술이 뭔지 보여주겠다며 원하면 재료만 가져오면 공짜로 만들어주겠다고 한다.',
    goals: [{ kind: 'collect', item: 'elem_orb', n: 10 }], reward: { items: [{ id: 'firework', n: 5 }] }, where: 'field2',
  },

  // ---- 메인스토리 1장 「까마귀의 둥지」 상부 (2026-11-30, 유저 시나리오 document/scenario/메인스토리 1장 전반부 …). 목표 Lv 9 → 12 ----
  // 세바스찬의 [도움이 필요한 주민들] 보고에서 [예] → 까마귀단 습격 컷신(c1_raid) → 세바스찬이 Q1
  {
    id: 'c1q1', name: '도난당한 물건의 행방 (1)', main: true, desc: '로스 경비대 리더 파말에게 피해 상황을 보고하자.', giver: 'sebastian', where: 'town',
    goals: [{ kind: 'talk', npc: 'pamal' }], reward: { exp: 300 },
  },
  {
    id: 'c1q2', name: '도난당한 물건의 행방 (2)', main: true, desc: '영지 가도에 떨어진 도난품을 전부 회수해 파말에게 가져가자.', giver: 'pamal', where: 'road',
    goals: [{ kind: 'gather', item: 'stolen_goods', n: 5 }], reward: { exp: 500, gold: 1200 }, next: 'c1q3',
  },
  {
    id: 'c1q3', name: '안개 늪지대의 용병단', main: true, desc: '마력 흔적을 따라 영지 가도 끝의 안개 늪지대로 가자.', giver: 'pamal', where: 'swamp',
    goals: [{ kind: 'visit', map: 'swamp' }, { kind: 'talk', npc: 'liam' }], reward: { exp: 300 },
  },
  {
    id: 'c1q4', name: '늪지 길목 확보', main: true, desc: '리암과 함께 늪지 길목의 변이 몬스터를 처치하자.', giver: 'liam', where: 'swamp',
    goals: [{ kind: 'kill', mob: 'swamp_frog', n: 10 }, { kind: 'kill', mob: 'swamp_vine', n: 10 }], reward: { exp: 800, gold: 1500 },
  },
  {
    id: 'c1q5', name: '어둠 속의 방해꾼', main: true, desc: '우회 갱도의 광산 두더지를 처치하고, 안쪽 옛 환기구 레버를 당기자.', giver: 'liam', where: 'mine_entry',
    goals: [{ kind: 'kill', mob: 'mine_mole', n: 10 }, { kind: 'flags', flags: ['c1_lever'], label: '옛 환기구 레버 작동' }], reward: { exp: 800, gold: 1500 },
  },
  {
    id: 'c1q6', name: '봉쇄된 갱도의 증언', main: true, desc: '중층에 갇혀 있던 영지 광부들의 이야기를 듣고 리암에게 알리자.', giver: 'liam', where: 'mine_mid',
    goals: [{ kind: 'flags', flags: ['c1_miners'], label: '영지 광부들과 대화' }], reward: { exp: 300 },
  },
  {
    // 무색 원석은 나중에도 쓰는 재료라 보고할 때 가져가지 않음 (keep)
    id: 'c1q7', name: '껍데기를 뒤집어쓴 방해꾼', main: true, desc: '중층 폐기 구역의 돌게를 처치하고 무색 원석을 모아 리암에게 보여 주자.', giver: 'liam', where: 'mine_mid',
    goals: [{ kind: 'collect', item: 'colorless_ore', n: 5, keep: true }], reward: { exp: 500, gold: 2000 },
  },
  {
    // 마나폰(이름표 c1_phone)을 쓰러뜨리면 그 자리에 해킹당한 마나폰 → 말을 걸면 원격 통신 컷신
    id: 'c1q8', name: '마나폰 해킹 작전', main: true, desc: '중층 발판 위의 마나폰을 쓰러뜨리고, 해킹당한 마나폰에 접속하자.', giver: 'liam', where: 'mine_mid',
    goals: [{ kind: 'kill', n: 1, tag: 'c1_phone', text: '마나폰 격파' }, { kind: 'talk', npc: 'hacked_phone' }], reward: { exp: 500 },
    readyScene: { map: 'mine_mid', x: 680, cutscene: 'c1_hacked' }, next: 'c1q9',
  },
  {
    id: 'c1q9', name: '광산의 진상 보고', main: true, desc: '영지 마을의 파말에게 광산에서 알아낸 사실을 보고하자.', giver: 'pamal', where: 'town',
    goals: [{ kind: 'talk', npc: 'pamal' }], reward: { exp: 400, gold: 1500 },
  },
  {
    id: 'c1q10', name: '저마다의 밤', main: true, desc: '기숙사 방으로 돌아가서 쉬자.', giver: 'self', where: 'dorm',
    goals: [{ kind: 'talk', npc: 'bed' }], reward: { exp: 200 }, next: 'c1q11',
  },

  // ---- 메인스토리 1장 중부 「까마귀단 아지트」 (2026-12-01, 유저 시나리오 document/scenario/메인스토리 1장 중후반부 초안). 목표 Lv 12 → 14 ----
  // 사냥이 거의 없어서 레벨은 보상 EXP 로 (보상 임시). 장면 대화는 c1_scene, 녹스 대사는 npcs.ts nox
  {
    id: 'c1q11', name: '불청객의 거래 제안', main: true, desc: '탈출 때 한 약속대로, 안개 늪지대 끝 샛길을 지나 광산 출입구에서 기다리는 녹스를 만나자.', giver: 'nox', where: 'mine_entry',
    goals: [{ kind: 'visit', map: 'mine_entry' }, { kind: 'talk', npc: 'nox' }], reward: { exp: 800, gold: 1000 },
  },
  {
    // 받을 때 후드·유니폼을 줌 (아지트 외곽 입구 컷신 c1_gate)
    id: 'c1q12a', name: '신입 단원 위장 잠입 대작전', main: true, desc: '녹스가 준 까마귀단 후드와 유니폼을 치장 칸에 끼고 녹스에게 말을 걸자.', giver: 'nox', where: 'hideout_gate',
    start: { items: [{ id: 'crow_hood', n: 1 }, { id: 'crow_uniform', n: 1 }] },
    goals: [{ kind: 'flags', flags: ['c1_disguise'], label: '까마귀단 후드·유니폼 착용 (치장) 후 녹스에게 말 걸기' }], reward: { exp: 600 },
  },
  {
    id: 'c1q12b', name: '브람의 야바위', main: true, desc: '안쪽 창고 열쇠를 가진 브람의 정신을 팔아 주자. 아지트 안에서는 변장을 벗지 말 것.', giver: 'nox', where: 'hideout',
    goals: [{ kind: 'talk', npc: 'bram' }], reward: { exp: 1000, gold: 1500 },
  },
  {
    id: 'c1q13', name: '아지트 뒷길', main: true, desc: '녹스가 아는 아지트 뒷길로 돌아서 안쪽 창고 진입로까지 가자.', giver: 'nox', where: 'hideout_back',
    goals: [{ kind: 'flags', flags: ['c1_hole'], label: '안쪽 창고 진입로 도달' }], reward: { exp: 600 }, next: 'c1q14',
  },
  {
    // 스토리 전용 1회성 보스 (보스 메뉴 없음). 들어가면 컷신 → 코르버스(이름표 c1_corvus)와 싸움, 녹스가 같이 싸움 → 쓰러뜨리면 베일·균열 컷신
    id: 'c1q14', name: '아지트 창고의 격돌과 균열', main: true, desc: '덤불 뒤 개구멍으로 안쪽 창고에 들어가 결정체를 쥔 코르버스를 막자.', giver: 'nox', where: 'hideout_store',
    goals: [{ kind: 'kill', n: 1, tag: 'c1_corvus', text: '코르버스 (미완성 각성) 제압' }], reward: { exp: 2300, gold: 2000 },
    readyScene: { map: 'hideout_store', x: 560, cutscene: 'c1_store_end' }, next: 'c1q15',
  },

  // ---- 메인스토리 1장 하부 (2026-12-01). 목표 Lv 14 → 20 (Q15 끝 16) ----
  {
    // 협곡 까마귀 20 + 폐허 감시초소의 그레이븐 (보스 메뉴 등록). 다 하면 감시초소에서 컷신 → 자동 보고
    id: 'c1q15', name: '붉은 바람 협곡 돌파', main: true, desc: '안쪽 창고의 협곡 지름길로 붉은 바람 협곡을 지나, 폐허 감시초소를 가로막는 그레이븐을 쓰러뜨리자.', giver: 'nox', where: 'canyon',
    goals: [{ kind: 'kill', mob: 'canyon_crow', n: 18 }, { kind: 'kill', mob: 'graven', n: 1 }], reward: { exp: 5000, gold: 3000 },
    readyScene: { map: 'outpost_scene', x: 560, cutscene: 'c1_graven_end' }, next: 'c1q16',
  },
  {
    // 던전 3구역: 1 수문 통제실(정예 + 레버) → 2 장물 보관실(도난품 3개) → 3 저수조 「(진) 코르버스」 (보스 메뉴 등록) → 장면 맵에서 후일담
    id: 'c1q16', name: '버려진 옛 수문 관리소', main: true, desc: '수문 관리소 지하 저수조에서 결정체를 삼킨 코르버스를 멈추자. 마을 사람들의 도난품도 되찾을 것.', giver: 'nox', where: 'sluice1',
    goals: [
      { kind: 'kill', mob: 'crow_elite', n: 6 },
      { kind: 'flags', flags: ['c1_sluice'], label: '수문 레버 조작' },
      { kind: 'flags', flags: ['got_c1_statue', 'got_c1_book', 'got_c1_fire'], label: '도난품 회수 (미니 동상·입문서·원소 불꽃)' },
      { kind: 'kill', mob: 'true_corvus', n: 1 },
    ],
    reward: { exp: 12000, gold: 5000 },
    readyScene: { map: 'reservoir_scene', x: 560, cutscene: 'c1_true_end' }, next: 'c1q17',
  },
  // ---- 1장 후일담 (2026-12-01): 되찾은 물건 돌려주기 → 학교 홀(하웰·루시안·녹스·파말, 협력자 증표) → 엔딩 잔치 (같은 컷신) ----
  {
    id: 'c1q17', name: '영지의 일상 복귀', main: true, desc: '평화를 되찾은 영지 마을에서 되찾은 마력 물건을 주인들에게 돌려주고 파말에게 가자.', giver: 'pamal', where: 'town',
    goals: [{ kind: 'flags', flags: ['c1_rt_smith', 'c1_rt_fire', 'c1_rt_book'], label: '되찾은 물건 돌려주기 (대 장장이·폭죽 장인·모리)' }, { kind: 'talk', npc: 'pamal' }],
    reward: { exp: 3000, gold: 3000 },
  },
  {
    id: 'c1q17b', name: '영지의 일상 복귀 (2)', main: true, desc: '왕립 경비대장이 학교 홀에서 기다린다.', giver: 'pamal', where: 'school_hall',
    goals: [{ kind: 'visit', map: 'school_hall' }], reward: { exp: 6500, gold: 5000, items: [{ id: 'ross_badge', n: 1 }] },
    readyScene: { map: 'school_hall', x: 640, cutscene: 'c1_hall' },
  },

  // ---- 검사 1라인 개인 스토리 1막 전반 (2026-12-05, document/scenario/전직_1막_검사_초안.md). 목표 Lv 20 → 21 ----
  {
    // 시작: 학교에 들어오면 컷신 em_start (휴교 공지 · 고향 편지) → 개인 훈련장에서 바르크 교수 (em_barg)
    id: 'em1', name: '고향에서 온 편지', main: true, desc: '손이 다시 떨린다. 학교 훈련장에서 검을 잡아 보자.', giver: 'self', where: 'training',
    goals: [{ kind: 'visit', map: 'training' }], reward: { exp: 1000 },
    readyScene: { map: 'training', x: 450, cutscene: 'em_barg' },
  },
  {
    // 협곡 5층 명상 → 1차 결계전 [???] 30 → 속삭임 연출 (em_whisper_raid)
    id: 'em2', name: '붉은 바람 협곡의 명상', main: true, desc: '바르크 교수가 알려 준 붉은 바람 협곡 꼭대기에서 마음을 가라앉히자.', giver: 'self', where: 'canyon',
    goals: [
      { kind: 'flags', flags: ['em_med'], label: '협곡 꼭대기에서 명상', npc: 'em_rock' },
      { kind: 'kill', mob: 'shade', n: 21, where: 'canyon_trial' },
      { kind: 'kill', mob: 'shade_fly', n: 9, where: 'canyon_trial' },
    ],
    reward: { exp: 2000 },
    readyScene: { map: 'canyon_trial', x: 600, cutscene: 'em_whisper_raid' },
  },
  {
    // 2차 결계전 [???] 20 → 1층 탈진 · 장일도 (em_collapse 가 보고)
    id: 'em2b', name: '꺼지지 않는 속삭임', main: true, desc: '짙어진 속삭임을 떨쳐내고 결계 안의 [???]들을 끝까지 베어 내자.', giver: 'self', where: 'canyon_trial2',
    goals: [
      { kind: 'kill', mob: 'shade', n: 14, where: 'canyon_trial2' },
      { kind: 'kill', mob: 'shade_fly', n: 6, where: 'canyon_trial2' },
    ],
    reward: { exp: 1500 },
    readyScene: { map: 'canyon_rest', x: 600, cutscene: 'em_collapse' },
  },

  // ---- 검사 1막 후반 (2026-12-05): 단풍 벼랑길 너머 수련터(협곡 다다음 맵)의 장일도. 목표 Lv 21 → 23, 마지막 보고 = 불씨지기 전직 ----
  {
    // 수련터 장일도에게 말 걸면 받음 → 30초 대련 (maple_spar)
    id: 'em3', name: '재회와 첫 대련', main: true, desc: '협곡 꼭대기 너머 단풍 벼랑길을 지나 수련터에서 장일도와 대련해 30초 동안 버티자.', giver: 'jang', where: 'maple_ridge',
    goals: [{ kind: 'flags', flags: ['em_sparred'], label: '장일도와 대련', npc: 'jang' }], reward: { exp: 2000 }, next: 'em4',
  },
  {
    // 첫 번째 심부름: 호흡 다잡기 (짐승 정리, 감 따기 전)
    id: 'em4', name: '흔들리는 숨, 다잡는 발', main: true, desc: '수련을 시작하기 전, 벼랑길과 숲의 짐승들을 몰아내며 검의 호흡을 고르자.', giver: 'jang',
    goals: [{ kind: 'kill', mob: 'maple_boar', n: 15 }, { kind: 'kill', mob: 'maple_wisp', n: 15 }],
    reward: { exp: 2500 }, next: 'em5',
  },
  {
    // 두 번째 심부름: 감 따기 + 단풍 안개숲 안개 늑대
    id: 'em5', name: '산에서의 나날', main: true, desc: '감나무 숲에서 감을 따고, 단풍 안개숲의 안개 늑대들을 몰아낸 뒤 장일도에게 돌아가자.', giver: 'jang',
    goals: [{ kind: 'collect', item: 'persimmon', n: 5 }, { kind: 'kill', mob: 'maple_wolf', n: 15 }],
    reward: { exp: 2500, items: [{ id: 'dried_persimmon', n: 5 }] }, next: 'em6',
  },
  {
    // 마지막 수련 → 불씨지기 전직
    id: 'em6', name: '불씨를 지키는 법', main: true, desc: '마지막 수련. 떠도는 장승과 깊은 골짜기의 협곡 범을 베고 장일도에게 돌아가자.', giver: 'jang',
    goals: [{ kind: 'kill', mob: 'maple_jangseung', n: 15 }, { kind: 'kill', mob: 'maple_tiger', n: 10 }],
    reward: { exp: 2500, job: 'ember' }, doneBanner: '불씨지기 전직',
  },

  // ---- 마법사 개인 스토리 1막 「다섯 빛깔의 촉매」 (2026-12-06, document/scenario/전직_1막_마법사_초안.md). 목표 Lv 20 → 23 ----
  {
    // 시작: 학교에 들어오면 기숙사 폭발 장면 el_start → 마법학과 강의실 (엘린 교수 · 루시안 el_class)
    id: 'el1', name: '제멋대로 튀는 마력', main: true, desc: '마력탄의 원소가 말을 듣지 않는다. 마법학과 강의실의 엘린 교수님을 찾아가자.', giver: 'self', where: 'classroom_magic',
    goals: [{ kind: 'visit', map: 'classroom_magic' }], reward: { exp: 1000 },
    readyScene: { map: 'classroom_magic', x: 560, cutscene: 'el_class' },
  },
  {
    // 촉매 5개를 주워 엘린 교수에게 (교수님 대사 → 엘린이 훈련장 지하로, 강의실엔 [교탁])
    id: 'el2', name: '다섯 빛깔의 촉매', main: true, desc: '불·물·땅·빛·어둠, 다섯 원소의 기운이 깃든 촉매를 하나씩 모아 엘린 교수님께 가져가자.', giver: 'self',
    goals: [
      { kind: 'gather', item: 'cat_fire', n: 1 },
      { kind: 'gather', item: 'cat_water', n: 1 },
      { kind: 'gather', item: 'cat_earth', n: 1 },
      { kind: 'gather', item: 'cat_light', n: 1 },
      { kind: 'gather', item: 'cat_dark', n: 1 },
      { kind: 'talk', npc: 'prof' },
    ],
    reward: { exp: 3000 }, next: 'el3',
  },
  {
    // 훈련동 복도 세 번째 문 → 훈련장 지하 (엘린 교수의 시험 설명 el_under)
    id: 'el3', name: '훈련장 지하로', main: true, desc: '엘린 교수님이 훈련장 지하에서 기다린다. 훈련동 복도 안쪽 문으로 내려가자.', giver: 'self', where: 'training_under',
    goals: [{ kind: 'visit', map: 'training_under' }], reward: { exp: 1000 },
    readyScene: { map: 'training_under', x: 300, cutscene: 'el_under' },
  },
  {
    // 시험: 엘린봇 2.0 (훈련장 지하 → 시험장 training_trial). 촉매 전환(C) + 마력탄만
    id: 'el4', name: '엘린봇 2.0', main: true, desc: '촉매 전환(C)으로 평타 원소를 바꿔 가며, 원소 반응으로 엘린봇 2.0의 원소 실드를 깨뜨리자.', giver: 'self', where: 'training_under',
    goals: [{ kind: 'kill', mob: 'elinbot', n: 1, tag: 'elinbot' }], reward: { exp: 3000 },
    // 쓰러뜨리는 순간 미지의 공간 (el_void)
    readyScene: { map: 'void_space', x: 700, cutscene: 'el_void' },
  },
  {
    // 미지의 공간: 작은 보석에게 말을 걸면 받음 → 일곱 잔상 (el_seven) 이 보고
    id: 'el5', name: '나에게로 돌아와', main: true, desc: '희뿌연 안개 속, 역광을 받은 작은 보석이 부른다.', giver: 'el_gem', where: 'void_space',
    goals: [{ kind: 'flags', flags: ['el_seen'], label: '일곱 개의 잔상', npc: 'el_gem' }], reward: { exp: 2000 },
  },
  {
    // 훈련장 지하로 돌아와 엘린 교수 → 엘리멘탈리스트 전직 (el_seven 안에서 받고 보고)
    id: 'el6', name: '다섯 원소를 아우르는 자', main: true, desc: '훈련장 지하로 돌아왔다. 엘린 교수님께 이야기하자.', giver: 'self', where: 'training_under',
    goals: [{ kind: 'flags', flags: ['el_return'], label: '엘린 교수님과 이야기', npc: 'prof_magic' }],
    reward: { exp: 3000, job: 'elem' }, doneBanner: '엘리멘탈리스트 전직',
  },

  // ---- 교수님 일일 퀘스트 (2026-11-21, 예전 반복 퀘스트 q1·q2 대신. 범용 하나: 아무 몬스터나. 마릿수·보상 임시) ----
  {
    id: 'd_hunt', name: '오늘의 사냥', desc: '아무 몬스터나 50마리 처치', giver: 'prof', daily: true, minLevel: 1,
    goals: [{ kind: 'kill', n: 50 }], reward: { exp: lv => 40 + lv * 20, items: [{ id: 'mission_coin', n: 5 }] },
  },
  // ---- 이야기 장치 테스트용 (시나리오가 들어오면 지움) ----
  {
    id: 'test_gel', name: '테스트 퀘스트: 점액 모으기', desc: '슬라임 점액 3개를 테스트 NPC 에게', giver: 'story_test',
    goals: [{ kind: 'collect', item: 'slime_gel', n: 3 }], reward: { exp: 50, gold: 100, items: [{ id: 'hp', n: 2 }] }, where: 'field',
  },
  {
    id: 'test_visit', name: '테스트 퀘스트: 서식지 가 보기', desc: '원소 슬라임 서식지에 가 보기', giver: 'story_test',
    goals: [{ kind: 'visit', map: 'field2' }], reward: { exp: 30 },
  },
  {
    id: 'test_talk', name: '테스트 퀘스트: 말 걸기', desc: '테스트 NPC 에게 말 걸기', giver: 'story_test',
    goals: [{ kind: 'talk', npc: 'story_test' }], reward: { gold: 50 },
  },
  {
    id: 'test_boss', name: '테스트 퀘스트: 이름표 몬스터', desc: '컷신에서 나온 테스트 슬라임 처치 (다른 슬라임은 안 셈)', giver: 'story_test',
    goals: [{ kind: 'kill', n: 1, tag: 'test_boss' }], reward: { exp: 40 },
  },
  {
    id: 'test_deliver', name: '테스트 퀘스트: 편지 전달', desc: '테스트 편지를 테스트 NPC 에게', giver: 'story_test',
    start: { items: [{ id: 'test_letter', n: 1 }] },
    goals: [{ kind: 'collect', item: 'test_letter', n: 1 }, { kind: 'talk', npc: 'test' }], reward: { gold: 30 },
  },
  {
    id: 'test_multi', name: '테스트 퀘스트: 여러 목표', desc: '장비 끼기 + 레벨 3 + 일반 슬라임 2마리', giver: 'story_test',
    goals: [{ kind: 'equip' }, { kind: 'level', n: 3 }, { kind: 'kill', mob: 'slime', n: 2 }], reward: { exp: 30 },
  },
];

/** 화면 왼쪽에 한 번에 보이는 퀘스트 수 (핀 꽂은 퀘스트는 이보다 많아도 다 보임) */
export const QUEST_HUD_MAX = 3;
/** 핀은 최대 몇 개까지 */
export const QUEST_PIN_MAX = 3;

/** 이야기 챕터: 퀘스트 창에서 한 묶음으로 접고 펼침. 퀘스트 id 앞부분(prefix)으로 나눔 */
export const QUEST_CHAPTERS: { id: string; name: string; prefix: string }[] = [
  { id: 'tutorial', name: '입학식', prefix: 'tu' },
  { id: 'legacy', name: '마법공학의 유산', prefix: 'mg' },
  { id: 'birthday', name: '영주님의 생일잔치', prefix: 'bd' },
  { id: 'crow1', name: '까마귀의 둥지', prefix: 'c1' },
  { id: 'ember1', name: '흔들리는 검', prefix: 'em' },
  { id: 'elem1', name: '다섯 빛깔의 촉매', prefix: 'el' },
];
/** 퀘스트가 속한 챕터 (없으면 null = 따로 보임) */
export const questChapter = (q: { id: string }) => QUEST_CHAPTERS.find(c => q.id.startsWith(c.prefix)) ?? null;

/** 화면에 보이는 퀘스트 제목 (반복 퀘스트는 앞에 [반복]) */
export const questTitle = (q: QuestDef) => (q.daily ? `[일일] ${q.name}` : q.repeat ? `[반복] ${q.name}` : q.name);
/** 지금 레벨로 받을 수 있는 퀘스트인지 (minLevel) */
export const questLevelOk = (q: QuestDef, level: number) => !q.minLevel || level >= q.minLevel;
/** 일일 퀘스트 날짜 (내 컴퓨터 날짜, 예: 2026-11-21) */
export function dayKey(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const questDef = (id: string) => QUESTS.find(q => q.id === id);

/**
 * 직업에 따라 바뀌는 이야기 NPC: 마법사에게는 동급생 마법사 대신 동급생 검사가 같은 역할 (퀘스트 준 사람·보고·동행·길 안내).
 * 대사는 각 NPC 의 talks 에 따로 있음
 */
export const FRIEND_SWAP: Partial<Record<'warrior' | 'mage' | 'archer', Record<string, string>>> = { mage: { mage_friend: 'warrior_friend' } };
export const classNpc = (npc: string, cls: 'warrior' | 'mage' | 'archer') => FRIEND_SWAP[cls]?.[npc] ?? npc;
