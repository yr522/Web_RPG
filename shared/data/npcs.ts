// 대화 NPC 와 대사 (교수님·매점 모리는 메뉴가 있는 특수 NPC 라 여기 없음)
//
// 대사 쓰는 법: 위에서부터 차례로 나온다.
//   { line: '대사', cls: ['mage'] }  → 그 직업으로 할 때만 나오는 대사. 글 안의 {이름} 은 플레이어 이름으로 바뀜
//   { line: '대사' }                  → 대사 한 줄 (누르면 다음)
//   { line: '대사', who: 'player' }   → 플레이어가 하는 말 (이름 자리에 플레이어 이름)
//   { line: '대사', who: 'NPC id' }   → 다른 NPC 가 하는 말 (이름 자리에 그 NPC 이름)
//   { choices: [ { label, reply } ] } → 선택지. 고르면 reply 대사들이 이어서 나온다
//   { choices: [...], loop: true }   → 다 묻기 선택지: 답이 끝나면 남은 선택지를 다시. { end: true } 선택지나 다 고르면 다음으로
//   { do: 효과 }                       → 화면에 안 보이고 효과만 (퀘스트 주기·보고, 플래그 바꾸기, 물건·골드 주고받기)
//   { cutscene: '컷신 id' }            → 대화창을 닫고 컷신 재생 (cutscenes.ts)
//   { open: 'coinShop' }               → 대화창을 닫고 그 창을 엶 (주화 상점 등). 'npcShop' = 이 NPC 의 골드 상점 (items.ts NPC_SHOPS)
// 대사가 끝나면 창이 닫히고, 다시 말을 걸면 처음부터.
//
// 상황별 대사: talks 에 { when: 조건, steps: 대사 } 를 위에서부터 검사해서 처음 맞는 것을 쓴다.
// 하나도 안 맞으면 dialogue (기본 대사).

import type { ClassId } from './classes';

export type Effect =
  /** 퀘스트 주기 / 보고하기 (보상 받음) */
  | { quest: 'give' | 'report'; id: string }
  /** 이야기 플래그를 값으로 */
  | { flag: string; set: number }
  /** 물건 주기 (n 이 음수면 가져감). 가방에 자리가 없거나 물건이 모자라면 대사가 거기서 멈춤 */
  | { item: string; n: number }
  /** 골드 주기 (음수면 가져감, 모자라면 멈춤) */
  | { gold: number };

export type DialogueStep =
  /** cls: 이 직업으로 할 때만 나오는 대사. 글 안의 {이름} = 플레이어 이름 */
  | { line: string; who?: string; cls?: ClassId[]; /** 플레이어 성별이 이것일 때만 */ gender?: 'M' | 'F' }
  /** loop: 고른 답이 끝나면 같은 선택지를 다시 (고른 것은 빠짐). end 인 선택지를 고르거나 다 고르면 다음으로 (2026-12-01) */
  | { choices: { label: string; reply: DialogueStep[]; end?: boolean }[]; loop?: boolean }
  | { do: Effect }
  | { cutscene: string }
  | { open: 'coinShop' | 'npcShop' | 'mountShop' | 'shellGame' | 'moriShop' | 'beauty' | 'professor' };

export type Cond =
  /** 플래그 값 비교 (없는 플래그 = 0) */
  | { flag: string; eq?: number; gte?: number; lt?: number }
  /** 퀘스트 상태: 안 받음 / 하는 중 / 보고 가능 / 끝남 */
  | { quest: string; state: 'none' | 'active' | 'ready' | 'done' }
  /** 레벨 비교 */
  | { level: { gte?: number; lt?: number } }
  /** 가방에 물건이 n 개 이상 있을 때 */
  | { has: string; n?: number }
  /** 이 치장(아이템 id)을 치장 칸에 끼고 있을 때 (2026-12-01) */
  | { wear: string }
  /** 플레이어 성별 (2026-12-04) */
  | { gender: 'M' | 'F' }
  /** 직업 (검사 warrior / 마법사 mage / 궁수 archer) */
  | { cls: 'warrior' | 'mage' | 'archer' }
  /** 시간대 (아침 / 낮 / 밤) */
  | { time: 'morning' | 'day' | 'night' }
  /** 모두 맞을 때 */
  | { all: Cond[] }
  /** 하나라도 맞을 때 */
  | { any: Cond[] }
  /** 안 맞을 때 */
  | { not: Cond };

export interface TalkNpcDef {
  name: string;
  /** 초상화가 없을 때 대신 보여 줄 아이콘 */
  icon: string;
  /** 기본 대사 */
  dialogue: DialogueStep[];
  /** 상황별 대사 (위에서부터 처음 맞는 것) */
  talks?: { when: Cond; steps: DialogueStep[] }[];
  /** 플레이어가 다가오면 머리 위에 잠깐 뜨는 말풍선 */
  bubble?: { text: string; life: number };
  /** 사람이 아니라 물건 (임시 그림). bed = 배경 그림 속 침대 (안 보임), lever = 코드로 그린 레버, rock = 코드로 그린 너럭바위 */
  prop?: 'bed' | 'lever' | 'rock' | 'gem';
  /** 역광 실루엣: 맵에선 까만 그림, 대화창 그림도 까맣게 (마법사 1막 일곱 잔상) */
  silhouette?: boolean;
  /** 머리에 쓴 것 색 (임시 그림: 후드 모양, 모리 가발 등) */
  hat?: string;
  /** 그림 색 (임시 그림을 어둡게 등) */
  tint?: number;
  /** 그림 크기 배율 (작은 NPC 등, 없으면 1) */
  scale?: number;
  /** 이 NPC 가 줄 퀘스트가 있으면(지금 대사에 퀘스트 주기가 있으면) 길 안내 화살표가 이 NPC 를 가리킴 */
  guide?: boolean;
  /** 그 직업 플레이어 그림으로 (동급생). 없으면 임시 뼈대 그림 */
  avatar?: ClassId;
  /** 이 몬스터 그림으로 (마나폰 등, 2026-11-30) */
  look?: import('./monsters').MonsterId;
}

/** 튜토리얼(입학식)을 끝냈거나, 튜토리얼이 생기기 전에 미니 챕터를 시작한 캐릭터 (2026-11-25) */
export const TUT_DONE: Cond = { any: [{ quest: 'tu7', state: 'done' }, { not: { quest: 'mg2', state: 'none' } }, { not: { quest: 'mgm2', state: 'none' } }] };

/** 직업별 동급생 NPC (튜토리얼부터 같이 다니는 셋 중 내가 아닌 둘) */
export const CLASSMATE: Record<ClassId, string> = { warrior: 'warrior_friend', mage: 'mage_friend', archer: 'archer_friend' };
/** 'cls:<직업>' 화자 → 내 직업이면 'player', 아니면 그 직업 동급생 NPC id. 다른 화자는 그대로 */
export function resolveWho(who: string, cls: ClassId): string {
  if (!who.startsWith('cls:')) return who;
  const c = who.slice(4) as ClassId;
  return c === cls ? 'player' : CLASSMATE[c];
}

/** 튜토리얼 제3막: 인형 폭주 뒤 공통 대사 (검사 독백 / 검사 동급생의 외침 다음) */
const BERSERK: DialogueStep[] = [
  { line: '이런, 노후된 인형에 마력이 역류했나?! 제어판이 먹통이야! 신입생들, 뒤로 물러나라!', who: 'kyla' },
  { line: '마력 출력이 갑자기 치솟고 있어! 조심해, 방금 전이랑 단단함이 달라!', who: 'cls:mage' },
  { line: '물러나긴 늦었어, 이미 이쪽을 노리고 있잖아! 셋이서 한 번에 밀어붙이자!', who: 'cls:archer' },
  { do: { quest: 'report', id: 'tu6' } },
  { do: { quest: 'give', id: 'tu7' } },
];

/** 플레이어가 이 거리(월드 px) 안으로 들어오면 말풍선이 뜬다 */
export const NPC_BUBBLE_RANGE = 220;

/** 초대장 배달(bd3): 이 NPC 에게 초대장 1장 건네기 (대사 임시) */
const deliver = (id: string, reply: string, who?: string): { when: Cond; steps: DialogueStep[] } => ({
  when: { all: [{ quest: 'bd3', state: 'active' }, { flag: `bd3_${id}`, eq: 0 }, { has: 'invitation' }] },
  steps: [
    { line: '영주님 생신 잔치 초대장 전해 드리러 왔어요.', who: 'player' },
    { line: reply, who },
    { do: { item: 'invitation', n: -1 } },
    { do: { flag: `bd3_${id}`, set: 1 } },
  ],
});

// ---- 메인스토리 1장 「까마귀의 둥지」 상부 (2026-11-30, 대사는 유저 시나리오 그대로) ----
/** 까마귀단 습격 컷신을 본 뒤 (c1_raid) */
export const C1_RAID_DONE: Cond = { flag: 'c1_raid', gte: 1 };
/** [도움이 필요한 주민들]을 끝내고([예]) 아직 습격을 안 본 동안 (습격 장면 맵 town_raid 의 NPC · 놓쳤을 때 마을에서 다시) */
export const C1_RAID_PENDING: Cond = { all: [{ quest: 'bd_help', state: 'done' }, { flag: 'c1_raid', lt: 1 }] };
/** 마을 주민 퀘스트가 열림: [도움이 필요한 주민들]을 받은 뒤 */
const BD_OPEN: Cond = { not: { quest: 'bd_help', state: 'none' } };
/** 장면 대화 한 토막 (컷신 talk 로 차례로 엶): flag 값이 n 일 때, 끝나면 n + 1 */
const chunk = (flag: string, n: number, steps: DialogueStep[], extra?: Cond): { when: Cond; steps: DialogueStep[] } => ({
  when: extra ? { all: [extra, { flag, eq: n }] } : { flag, eq: n },
  steps: [...steps, { do: { flag, set: n + 1 } }],
});
/** Q6: 영지 광부들 (누구에게 말을 걸어도 같은 대화) */
const MINERS: { when: Cond; steps: DialogueStep[] } = {
  when: { all: [{ quest: 'c1q6', state: 'active' }, { flag: 'c1_miners', lt: 1 }] },
  steps: [
    { line: '어이쿠, 리암 대장! 그리고 마법학교 학생들까지! 정말 와 줬구만!', who: 'miner_a' },
    { line: '제발 살려 줘! 출입구가 전부 봉쇄돼서 며칠째 여기서 꼼짝도 못 하고 갇혀 있었어!', who: 'miner_b' },
    { line: '안심해. 우리가 밖으로 나갈 길을 열어 줄게. 그나저나 왜 너희만 안에 갇힌 거지?', who: 'cls:warrior' },
    { line: '며칠 전 검은 천칭 상회 놈들이 영주님 직인이 찍힌 계약서를 들고 와선 광부들을 내쫓았는데…… 하필 우리 몇 명이 철수하다가 제련소 안쪽에 산더미처럼 쌓인 빛바랜 무색 원석들을 봐 버렸거든! 입을 막으려고 놈들이 출구를 다 틀어막고 우릴 가둬 버린 거야!', who: 'miner_a' },
    { line: '게다가 오늘 아침엔 상단 용병들이 커다란 측정 기계를 짊어진 안경 쓴 여자까지 데려와서 그 무색 돌덩이들을 정밀하게 조사하고 있더라고!', who: 'miner_b' },
    { line: '안경 쓴 여자에 측정 기계……?! 상단이랑 같이 움직이는 연구원인가 봐!', who: 'cls:mage' },
    { do: { flag: 'c1_miners', set: 1 } },
  ],
};
/** 까마귀단 졸개 (습격 컷신에만) */
// ---- 메인스토리 1장 중부 「까마귀단 아지트」 (2026-12-01, 대사는 유저 시나리오 그대로) ----
/** 아지트 변장 (maps.ts CROW_DRESS 와 같음, 순환 import 를 피해서 따로) */
const CROW_DRESS_COND: Cond = { all: [{ wear: 'crow_hood' }, { wear: 'crow_uniform' }] };
/** 화자가 안 적힌 대사(선택지 답 안까지)를 이 NPC 의 말로 (NPC 대사를 장면 대화 c1_scene 에서 쓸 때) */
const speaker = (steps: DialogueStep[], who: string): DialogueStep[] => steps.map(st =>
  'line' in st && !st.who ? { ...st, who } : 'choices' in st ? { ...st, choices: st.choices.map(c => ({ ...c, reply: speaker(c.reply, who) })) } : st);
/** Q12-2: 녹스 귓속말 (브람 정신 팔기) */
const C1_NOX_WHISPER: DialogueStep[] = [
  { line: '안쪽 창고 열쇠는 브람 형이 갖고 있어. 상자 위에 드러누워서 카드 패 돌리는 사람. ……근데 형은 눈치가 귀신이라, 내가 그냥 가서 빼 오면 바로 들켜. 너희가 형 정신 좀 팔아 줘.' },
  { line: '아, 그리고 다른 단원들한테 말 걸어 보는 건 괜찮아. 대신 들키지 마라?' },
];
/** Q11 불청객의 거래 제안: 물건 반환 → 사건 되짚기 → 두목의 아들 → 질문 → 동행 */
const C1_NOX_DEAL: DialogueStep[] = [
  { line: '오, 진짜 셋이서만 왔네? 약속 지키는 우등생들이라 좋구먼.' },
  { line: '자, 먼저 이거. 돌려줄게.' },
  { line: '……가족의 부적. 흠집 하나 없군.', who: 'player', cls: ['warrior'] },
  { line: '부모님의 여행 일지……! 다행이다, 무사히 돌아왔어!', who: 'player', cls: ['mage'] },
  { line: '……정령의 목걸이. 이렇게 순순히 돌려주는 이유가 뭐지?', who: 'player', cls: ['archer'] },
  { do: { flag: 'c1_stolen', set: 2 } },
  { line: '이유야 있지. 근데 그 전에…… 너희, 요즘 이 동네에서 일어난 일들 하나씩 떠올려 봐.' },
  { line: '며칠 전 잊힌 공방. 너희가 골렘이랑 싸우던 그 공방에서 순수 마력 결정체가 사라졌지?' },
  { line: '응, 공방 깊은 곳에 있던 거! 누가 가져갔는지 끝내 못 찾았는데…….', who: 'cls:mage' },
  { line: '그다음은 영주님 생일잔치. 금반지, 은식기는 길바닥에 버리고 원소 불꽃, 마법 입문서, 동상 같은 마력 깃든 물건만 쓸어 갔고.' },
  { line: '그리고 어제 본 광산. 원석 속 순수 마력만 쪽 빨아먹고 껍데기만 남긴 거. 그 대가로 검은 천칭 상회한테 고대 유물을 넘기고 광산 뒷문을 얻은 거고.' },
  { line: '……전부 까마귀단 짓이라는 거군.', who: 'cls:archer' },
  { line: '정답. 공방도, 잔치도, 광산도. 전부 까마귀단이야.' },
  { line: '……그걸 네가 왜 그렇게 잘 알지? 넌 그냥 단원 아니었나.', who: 'cls:warrior' },
  { line: '……단원이긴 하지. 좀, 특별한 단원.' },
  { line: '특별한……? 간부 같은 거야?', who: 'cls:mage' },
  { line: '간부보다 더 위. ……아니, 위라고 하긴 좀 그렇다. 그냥, 두목이 시키는 일은 웬만하면 다 들어야 하는 자리야.' },
  { line: '까마귀단 두목 코르버스. ……내 아버지야.' },
  { line: '아, 아버지?! 도적단 두목이?!', who: 'cls:mage' },
  { line: '……두목의 아들이 직접 우리 물건을 훔쳤다는 거야?', who: 'cls:archer' },
  { line: '그럼 더 이야기할 것도 없군.', who: 'cls:warrior' },
  { line: '워워, 끝까지 들어! ……까마귀단이 원래 이런 데가 아니었어. 아버지는 갈 곳 없는 놈들 거둬서, 욕심 많은 상단 짐마차나 털던 사람이었다고. 가난한 마을은 절대 안 건드렸어.' },
  { line: '그런데 몇 달 전부터 이상한 검은 기운을 두르고 다니더니 사람이 변했어. 마력 냄새 나는 거라면 물불 안 가리고 긁어모아. 영주님 잔치를 턴 것도 그래서야.' },
  { line: '……그럼 내 물건도 두목 명령으로 훔친 건가.', who: 'cls:warrior' },
  { line: '아니. 그건 나 혼자 한 짓이야. 아버지는 몰라.' },
  { line: '에엥? 그럼 왜?!', who: 'cls:mage' },
  { line: '공방 골렘을 쓰러뜨린 학생들이 있다는 소문을 들었거든. 그냥 찾아가서 도와 달라고 하면 들어주겠어? 도적단 놈 말을. ……그래서 너희가 날 쫓아오게 만든 거야. 소중한 물건이면 끝까지 쫓아올 테니까.' },
  { line: '근데 어제 광산 일로 상회가 아버지랑 손을 끊었어. 그래서 아버지가 완전히 눈이 뒤집혔어. 이제 공방에서 훔친 결정체를 통째로 삼킬 생각이야.' },
  { line: '그걸 삼키면 아버지는 괴물이 돼. 그리고 괴물이 된 아버지가 제일 먼저 어딜 덮치겠어? 마력 물건이 제일 많은 곳…… 너희 마을이랑 학교야.' },
  { line: '웃기는군. 내가 쓰러뜨리고 싶은 건 지금 눈앞의 너거든.', who: 'cls:warrior' },
  { line: '에이, 조오금 괘씸한 건 사실이지만~ 물건 훔치기 전에 진작 말하지 그랬어? 그럼 도와줄 수 있었는데!', who: 'cls:mage' },
  { line: '……그렇게 간단한 이야기가 아니잖아. 너희 아버지는 도적단의 수장이라며. 정말 우리가 해결할 수 있는 일이 맞아?', who: 'cls:archer' },
  { line: '……다 맞는 말이야. 그러니까 궁금한 거 있으면 다 물어봐.' },
  {
    loop: true,
    choices: [
      { label: '왜 하필 우리야?', reply: [
        { line: '경비대한테 말하면 아버지는 끝이야. 습격 주범이니까 잡히면 감옥, 괴물이 되면 그 자리에서 토벌이겠지. 난 아버지를 가두고 싶은 게 아니라 멈추고 싶은 거야.' },
        { line: '단원들은 두목 말이면 다 따르고. ……그리고 너희, 어제 그 덩치랑 붙고도 버텼잖아. 그거 보고 확신했어.' },
      ] },
      { label: '광산으로 우리를 끌어들인 거야?', reply: [
        { line: '……티 났냐. 물건 마력 흔적을 일부러 광산 쪽으로 남겼어. 상회랑 아버지 거래도 누가 좀 터뜨려 줬으면 했고. 근데 상회가 손을 끊으니까 아버지가 더 급해질 줄은 몰랐어. 그건 내 실수야.' },
      ] },
      { label: '검은 기운은 어디서 생긴 거야?', reply: [
        { line: "나도 몰라. 어느 날 낯선 손님이 찾아왔다 간 뒤부터였어. 얼굴은 못 봤고……. 그 뒤로 아버지가 '선물'이 어쩌고 하는 소리만 자꾸 해." },
      ] },
      { label: '어른들한테 알리면 안 돼?', reply: [
        { line: '알리는 순간 아지트에 경비대가 들이닥치고, 아버지는 결정체를 바로 삼킬 거야. 그럼 늦어. 조용히 들어가서 삼키기 전에 뺏는 수밖에 없어.' },
      ] },
      { label: '그만 묻는다', end: true, reply: [] },
    ],
  },
  { line: '……결정체만 뺏으면 된다는 거지. 싸워서 이기라는 게 아니라.', who: 'cls:archer' },
  { line: '그래. 아지트 구조랑 암호는 내가 다 알아. 너희는 내 뒤만 따라오면 돼.' },
  { line: '결정체가 폭주하면 마을이랑 학교가 위험하잖아. 난 할래!', who: 'cls:mage' },
  { line: '……물건 값은 이걸로 갚는 거다. 허튼수작 부리면 그땐 정말 너부터 베겠어. 앞장서, 녹스.', who: 'cls:warrior' },
  { line: '히히, 고맙다! 아지트는 이 출입구 바로 뒤 숲이야. 가자고!' },
  { do: { quest: 'report', id: 'c1q11' } },
];
const crowGrunt = (): TalkNpcDef => ({ name: '까마귀단 졸개', icon: '🐦‍⬛', tint: 0x4a4458, dialogue: [] });

// ---- 서브퀘스트 「모리의 서당개 프로젝트」 (2026-12-04 유저 기획, 대사 임시: 흐름대로 Claude 가 씀) ----
/** 도강 작전 중 (mori5, 수업 컷신 전): 아침 고정, 모리가 따라다님 */
export const MORI_ESCORT: Cond = { all: [{ quest: 'mori5', state: 'active' }, { flag: 'mori_class', lt: 1 }] };
/** 매점 모리: 바로 거래 창 대신 [퀘스트] / 상점 열기 */
const moriQ = (quest: string, when: Cond, steps: DialogueStep[]): { when: Cond; steps: DialogueStep[] } => ({
  when,
  steps: [{ choices: [{ label: `[퀘스트] ${quest}`, reply: steps }, { label: '상점 열기', reply: [{ open: 'moriShop' }] }] }],
});
const MORI_TALKS: { when: Cond; steps: DialogueStep[] }[] = [
  moriQ('모리의 서당개 프로젝트', { all: [{ quest: 'c1q17b', state: 'done' }, { quest: 'mori1', state: 'none' }] }, [
    { line: '……아, 왔어? 요즘 자꾸 그날 생각이 나.' },
    { line: '입문서를 잃어버렸던 날 말이야. 그때 알았어. 내가 마법을 얼마나 배우고 싶어 하는지.' },
    { line: '근데 막상 혼자 읽어 보니까 무슨 소리인지 하나도 모르겠어……' },
    { line: '시간 있으면 내 얘기 좀 들어 줄래? 좀 길거든.' },
    { do: { quest: 'give', id: 'mori1' } },
  ]),
  moriQ('모리의 서당개 프로젝트', { quest: 'mori1', state: 'ready' }, [
    { line: '사실 나, 몇 년 전에 마법학교 입학시험을 봤었어.' },
    { line: '떨어졌지. 그다음 해에도, 그다음 해에도.' },
    { line: '재수하면서 하루도 그냥 보내기 싫어서, 학교 옆에서 부업으로 장사를 시작했거든.' },
    { line: '그게 하필 너무 잘돼서…… 정신 차려 보니 매점 주인이 돼 있더라.' },
    { line: '그래서 결심했어. 학생인 척하고 수업에 몰래 들어가서 직접 배울 거야!' },
    { line: '그런 일이라면 전문가가 한 명 떠오르는걸...', who: 'player' },
    { do: { quest: 'report', id: 'mori1' } },
  ]),
  moriQ('전문가의 불법적인 조언', { all: [{ quest: 'mori1', state: 'done' }, { quest: 'mori2', state: 'none' }] }, [
    { line: '전문가? 누군데? 얼른 물어봐 줘!' },
  ]),
  moriQ('전문가의 불법적인 조언', { quest: 'mori2', state: 'ready' }, [
    { line: '녹스가 그러는데, 가발이랑 교복만 있으면 된대.', who: 'player' },
    { line: '가발이랑 교복! 역시 전문가는 다르네.' },
    { do: { quest: 'report', id: 'mori2' } },
    { line: '근데 교복은 어디서 구하지……' },
    { line: '내 기숙사 방에 여벌 교복이 있었던 것 같은데.', who: 'player' },
    { line: '치마지만, 가발 쓸 거니까 상관 없겠지...?', who: 'player', gender: 'F' },
    { line: '정말? 그럼 그것 좀 빌려줘!' },
    { do: { quest: 'give', id: 'mori3' } },
  ]),
  ...(['M', 'F'] as const).map(g => moriQ('도강 준비 (1)', { all: [{ quest: 'mori3', state: 'ready' }, { gender: g }, { has: 'uniform_top' }, { has: g === 'M' ? 'uniform_pants' : 'uniform_skirt' }] }, [
    { line: '여기, 여벌 교복.', who: 'player' },
    { line: '오오, 진짜 교복이다! 이것만 입으면 나도 학생이야.' },
    { do: { item: 'uniform_top', n: -1 } },
    { do: { item: g === 'M' ? 'uniform_pants' : 'uniform_skirt', n: -1 } },
    { do: { quest: 'report', id: 'mori3' } },
    { line: '이제 가발만 있으면 돼. 가발은 내가 직접 만들어 볼게.' },
    { line: '짐승털 10개, 섬유 5개, 슬라임 점액 5개만 구해다 줘.' },
    { do: { quest: 'give', id: 'mori4' } },
  ])),
  moriQ('도강 준비 (2)', { quest: 'mori4', state: 'ready' }, [
    { line: '재료 다 모였네! 금방 만들게.' },
    { do: { quest: 'report', id: 'mori4' } },
    { line: '아침 수업 시간에 다시 말 걸어 줘. 그때 작전 개시야!' },
  ]),
  moriQ('도강 작전', { all: [{ quest: 'mori4', state: 'done' }, { quest: 'mori5', state: 'none' }, { time: 'morning' }] }, [
    { line: '드디어 때가 왔어! 짠, 어때? 완벽한 학생이지?' },
    { line: '(머리가…… 고슴도치 같다.)', who: 'player' },
    { line: '가자, 강의실로!' },
    { do: { quest: 'give', id: 'mori5' } },
  ]),
  moriQ('도강 작전', { all: [{ quest: 'mori4', state: 'done' }, { quest: 'mori5', state: 'none' }] }, [
    { line: '수업은 아침에 해. 아침에 다시 와 줘!' },
  ]),
  ...(['M', 'F'] as const).map(g => moriQ('도강 작전', { all: [{ quest: 'mori5', state: 'ready' }, { gender: g }] }, [
    { line: '하나도 못 알아들었어. 그래도 진짜 마법학교 학생이 된 것 같았어. 고마워!' },
    { line: '……근데 한 번 들어 보니까 알겠더라. 나, 마법은 정말 적성이 아닌가 봐.' },
    { line: '아, 이 교복은 너한테 돌려줄게!' },
    { do: { item: 'uniform_top', n: 1 } },
    { do: { item: g === 'M' ? 'uniform_pants' : 'uniform_skirt', n: 1 } },
    { do: { quest: 'report', id: 'mori5' } },
    { line: '가발은 기념으로 너 가져!' },
  ])),
];

export const TALK_NPCS: Record<string, TalkNpcDef> = {
  // ---- 마법공학의 유산 (대사는 줄거리만 알 수 있게 넣은 임시) ----
  // 동급생 마법사: 어느 맵에 서 있는지는 maps.ts 의 npcs (퀘스트 진행에 따라 자리를 옮김)
  mage_friend: {
    name: '동급생 마법사',
    icon: '🔮',
    avatar: 'mage',
    dialogue: [{ line: '하암… 요즘 통 잠을 못 자서 그런가, 머리가 멍해.' }],
    talks: [
      // 새 캐릭터: 동급생한테 말 걸면 입학식 첫 장면
      { when: { all: [{ quest: 'tu1', state: 'none' }, { quest: 'mg2', state: 'none' }, { quest: 'mgm2', state: 'none' }] }, steps: [{ cutscene: 'tu_open' }] },
      // 튜토리얼 (입학식): 벌청소 보고 → 노을 장면 / 그 밖에는 말 없음
      { when: { quest: 'tu2', state: 'ready' }, steps: [{ cutscene: 'tu_sunset' }] },
      { when: { not: TUT_DONE }, steps: [] },
      // 1. 사연 듣기 → 2. 숲 둘러보기 (2026-11-25: Lv 3 → 5, 튜토리얼을 끝낸 뒤)
      {
        when: { all: [{ level: { gte: 5 } }, { quest: 'mg2', state: 'none' }] },
        steps: [
          { line: '하암… 아, 미안. 요즘 밤마다 이상한 소리가 들려서 잠을 하나도 못 잤어.' },
          { line: '속삭이는 소리 같기도 하고, 뭔가 덜컹거리는 소리 같기도 하고… 학교 뒤 숲 쪽에서 나는 것 같아.' },
          { line: '혹시 숲 깊은 곳까지 한 번만 둘러봐 줄 수 있어?' },
          { do: { quest: 'give', id: 'mg2' } },
        ],
      },
      { when: { quest: 'mg2', state: 'active' }, steps: [{ line: '숲 깊은 곳, 갈림길 쪽이야. 부탁할게.' }] },
      // 3. 아무것도 없다고 알리기 → 4. 밤에 잠자기
      {
        when: { quest: 'mg2', state: 'ready' },
        steps: [
          { line: '갈림길까지 가 봤는데, 아무것도 없던데?', who: 'player' },
          { line: '그래…? 이상하다. 분명히 들렸는데.' },
          { line: '오늘 밤에도 들리면 깨우러 갈게. 일단 기숙사에서 푹 자 둬.' },
          { do: { quest: 'report', id: 'mg2' } },
          { do: { quest: 'give', id: 'mg4' } },
        ],
      },
      { when: { quest: 'mg4', state: 'ready' }, steps: [{ line: '밤에 기숙사에서 자 둬. 소리가 들리면 깨우러 갈게.' }] },
      // 6. 경비기계A 지역
      {
        when: { all: [{ quest: 'mg5', state: 'done' }, { quest: 'mg6', state: 'none' }] },
        steps: [{ line: '방금 그 목소리 들었지…? 기계들이 길을 막고 있어. 먼저 저것들부터 처리하자!' }, { do: { quest: 'give', id: 'mg6' } }],
      },
      { when: { quest: 'mg6', state: 'active' }, steps: [{ line: '기계들이 아직 남아 있어. 조심해!' }] },
      {
        when: { quest: 'mg6', state: 'ready' },
        steps: [{ line: '다 처리했구나! 길이 더 안쪽으로 이어져. 먼저 가 있을게.' }, { do: { quest: 'report', id: 'mg6' } }],
      },
      // 7. 경비기계B 지역
      {
        when: { all: [{ quest: 'mg6', state: 'done' }, { quest: 'mg7', state: 'none' }] },
        steps: [{ line: '여기도 기계투성이야. 아까랑은 생김새가 달라. 이것들도 부탁해!' }, { do: { quest: 'give', id: 'mg7' } }],
      },
      { when: { quest: 'mg7', state: 'active' }, steps: [{ line: '아까 것들보다 단단해 보여. 조심해!' }] },
      {
        when: { quest: 'mg7', state: 'ready' },
        steps: [{ line: '고마워! 저 안쪽에 뭔가 있는 것 같아. 먼저 가 볼게.' }, { do: { quest: 'report', id: 'mg7' } }],
      },
      // 8. 공방 입구
      {
        when: { all: [{ quest: 'mg7', state: 'done' }, { quest: 'mg9', state: 'none' }] },
        steps: [
          { line: '여기 입구가 있어! 그런데 단단히 잠겨 있네…' },
          { line: '여는 장치가 따로 있는 것 같아. 아까 그 경비기계B 중 하나가 가지고 있지 않을까?' },
          { do: { quest: 'give', id: 'mg9' } },
        ],
      },
      { when: { quest: 'mg9', state: 'active' }, steps: [{ line: '경비기계B 중 하나가 여는 장치를 가지고 있을 거야.' }] },
      {
        when: { quest: 'mg9', state: 'ready' },
        steps: [{ line: '찾았구나! 이걸로 열 수 있을 거야.' }, { do: { quest: 'report', id: 'mg9' } }, { line: '열렸다! 안에서 기다릴게.' }],
      },
      // 9. 공방 안
      {
        when: { all: [{ quest: 'mg9', state: 'done' }, { quest: 'mg10', state: 'none' }] },
        steps: [
          { line: '여기가 그 소리의 정체였구나… 오래전에 버려진 마법공방이야.' },
          { line: '저 가운데 결정, 마력이 아직 남아 있어. 그런데 그것보다…' },
          { line: '지하에서 엄청 강한 마력이 느껴져. 내려가 보자.' },
          { do: { quest: 'give', id: 'mg10' } },
        ],
      },
      { when: { quest: 'mg10', state: 'active' }, steps: [{ line: '지하에서 엄청 강한 마력이 느껴져. 조심해.' }] },
      // 10. 지하: 다 잡으면 골렘 방 문 옆에서
      {
        when: { quest: 'mg10', state: 'ready' },
        steps: [
          { line: '다 처리했네! 그런데 이 문 너머… 지금까지랑은 차원이 다른 기운이야.' },
          { do: { quest: 'report', id: 'mg10' } },
          { line: '이 공방의 마지막 경비일 거야. 쓰러뜨리자!' },
          { do: { quest: 'give', id: 'mg11' } },
        ],
      },
      // mg10 만 끝나고 mg11 을 못 받은 저장 (2026-11-30 버그): 다시 받기
      {
        when: { all: [{ quest: 'mg10', state: 'done' }, { quest: 'mg11', state: 'none' }] },
        steps: [{ line: '이 공방의 마지막 경비일 거야. 쓰러뜨리자!' }, { do: { quest: 'give', id: 'mg11' } }],
      },
      { when: { quest: 'mg11', state: 'active' }, steps: [{ line: '이 문 너머야. 준비되면 들어가자.' }] },
      // 12. 골렘을 잡은 뒤 (결정체를 빼앗긴 직후, 장면 전용 맵)
      {
        when: { quest: 'mg11', state: 'ready' },
        steps: [
          { line: '놓쳐 버렸네…' },
          { line: '그 결정체, 골렘을 움직이던 마력의 원천이었는데… 대체 누구였을까.' },
          { line: '일단 윗층으로 돌아가자.' },
          { do: { quest: 'report', id: 'mg11' } },
          { do: { quest: 'give', id: 'mg12' } },
        ],
      },
      { when: { quest: 'mg12', state: 'active' }, steps: [{ line: '윗층으로 돌아가서 얘기하자.' }] },
      // 13. 공방 윗층에서 후일담 → 교수님께 보고하러
      {
        when: { quest: 'mg12', state: 'ready' },
        steps: [
          { line: '여기가 밤마다 들리던 소리의 정체였어. 버려진 공방에서 기계들이 아직도 움직이고 있었던 거야.' },
          { line: '그런데 그 사람들… "우리"라고 했지. 처음부터 그 결정체를 노리고 있었던 것 같아.' },
          { line: '우리끼리 쫓을 수 있는 일이 아니야. 학교로 돌아가서 교수님께 말씀드리자.' },
          { line: '그리고… 고마워. 오늘 밤은 조금 잘 수 있을 것 같아.' },
          { do: { quest: 'report', id: 'mg12' } },
          { do: { quest: 'give', id: 'mg13' } },
        ],
      },
      { when: { quest: 'mg13', state: 'ready' }, steps: [{ line: '교수님께 같이 말씀드리자.' }] },
      { when: { quest: 'mg13', state: 'done' }, steps: [{ line: '요즘은 소리도 안 들리고 푹 자! 그 결정체는… 언젠가 꼭 되찾자.' }] },
    ],
    guide: true,
  },
  // ---- 마법사 직업용 (대사 임시) ----
  // 동급생 검사: 마법사에게는 동급생 마법사 대신 이 친구가 같이 감. 평소엔 학교 홀에 있음.
  // 피곤하고 심드렁하지만 부탁하면 마지못해 따라옴. '해 줘' 대신 '이렇게 해야 할 것 같아' 말투, 마력 얘기는 플레이어(마법사)가 함
  warrior_friend: {
    name: '동급생 검사',
    icon: '⚔️',
    avatar: 'warrior',
    dialogue: [{ line: '…하암. 수업 끝나면 바로 잘 거야.' }],
    talks: [
      // 새 캐릭터: 동급생한테 말 걸면 입학식 첫 장면
      { when: { all: [{ quest: 'tu1', state: 'none' }, { quest: 'mg2', state: 'none' }, { quest: 'mgm2', state: 'none' }] }, steps: [{ cutscene: 'tu_open' }] },
      // 튜토리얼 (입학식, 마법사일 때 벌청소 보고 상대) / 그 밖에는 말 없음
      { when: { all: [{ quest: 'tu2', state: 'ready' }, { cls: 'mage' }] }, steps: [{ cutscene: 'tu_sunset' }] },
      { when: { not: TUT_DONE }, steps: [] },
      // 밤에 깨우기 → 숲으로
      {
        when: { quest: 'mgm5', state: 'ready' },
        steps: [
          { line: '일어나, 일어나 봐! 그 소리가 또 들려!', who: 'player' },
          { line: '…으음. 지금 몇 시인데…' },
          { line: '숲 쪽에서 속삭이는 소리랑 덜컹거리는 소리! 이번엔 확실해. 같이 가 보자!', who: 'player' },
          { line: '하아… 내일 아침 수업 있는 거 알지?' },
          { line: '혼자 가기엔 좀 그렇단 말이야. 응? 부탁이야!', who: 'player' },
          { line: '…알았어, 알았다고. 검만 챙길게. 대신 빨리 끝내자.' },
          { do: { quest: 'report', id: 'mgm5' } },
          { do: { quest: 'give', id: 'mg5' } },
        ],
      },
      // 6. 경비기계A 지역
      {
        when: { all: [{ quest: 'mg5', state: 'done' }, { quest: 'mg6', state: 'none' }] },
        steps: [
          { line: '방금 그 목소리… 너도 들었지?' },
          { line: '응. 그리고 저 기계들, 몸에서 마력이 새어 나오고 있어. 누가 마력으로 움직이고 있는 거야.', who: 'player' },
          { line: '어쨌든 길을 막고 있네. 저것부터 치워야 지나갈 수 있겠어.' },
          { do: { quest: 'give', id: 'mg6' } },
        ],
      },
      { when: { quest: 'mg6', state: 'active' }, steps: [{ line: '아직 남아 있어. 다 치워야 안쪽으로 갈 수 있을 것 같아.' }] },
      {
        when: { quest: 'mg6', state: 'ready' },
        steps: [{ line: '다 치웠네. 길이 안쪽으로 더 이어져. 먼저 가서 살펴볼게.' }, { do: { quest: 'report', id: 'mg6' } }],
      },
      // 7. 경비기계B 지역
      {
        when: { all: [{ quest: 'mg6', state: 'done' }, { quest: 'mg7', state: 'none' }] },
        steps: [
          { line: '여기도 기계투성이네. 아까랑 생김새가 달라.' },
          { line: '마력이 흐르는 모양도 달라. 훨씬 단단하게 짜여 있어.', who: 'player' },
          { line: '그럼 이것들도 치우고 가야겠지.' },
          { do: { quest: 'give', id: 'mg7' } },
        ],
      },
      { when: { quest: 'mg7', state: 'active' }, steps: [{ line: '아까 것들보다 단단해. 무리하지 말고.' }] },
      {
        when: { quest: 'mg7', state: 'ready' },
        steps: [{ line: '이걸로 다 됐어. 저 안쪽에 뭔가 있는 것 같아. 먼저 가 있을게.' }, { do: { quest: 'report', id: 'mg7' } }],
      },
      // 8. 공방 입구
      {
        when: { all: [{ quest: 'mg7', state: 'done' }, { quest: 'mg9', state: 'none' }] },
        steps: [
          { line: '입구가 있긴 한데… 단단히 잠겨 있네. 힘으로는 안 열려.' },
          { line: '문에 마력 자물쇠가 걸려 있어. 여는 장치가 따로 있을 거야.', who: 'player' },
          { line: '그럼 아까 그 경비기계B 중 하나가 가지고 있을 것 같은데. 찾아봐야겠어.' },
          { do: { quest: 'give', id: 'mg9' } },
        ],
      },
      { when: { quest: 'mg9', state: 'active' }, steps: [{ line: '경비기계B 중 하나가 여는 장치를 가지고 있을 거야.' }] },
      {
        when: { quest: 'mg9', state: 'ready' },
        steps: [
          { line: '찾았어! 이걸로 열 수 있을 거야.', who: 'player' },
          { do: { quest: 'report', id: 'mg9' } },
          { line: '열렸네. 안에서 기다릴게.' },
        ],
      },
      // 9. 공방 안
      {
        when: { all: [{ quest: 'mg9', state: 'done' }, { quest: 'mg10', state: 'none' }] },
        steps: [
          { line: '여기가 그 소리의 정체였나… 오래된 공방 같은데.' },
          { line: '버려진 마법공방이야! 저 가운데 결정, 마력이 아직 남아 있어. 그런데 그것보다…', who: 'player' },
          { line: '지하에서 엄청 강한 마력이 느껴져.', who: 'player' },
          { line: '…그럼 지하부터 확인해 봐야겠네. 내려가 보자.' },
          { do: { quest: 'give', id: 'mg10' } },
        ],
      },
      { when: { quest: 'mg10', state: 'active' }, steps: [{ line: '지하가 수상하다고 했지. 조심해서 내려가자.' }] },
      // 10. 지하: 다 잡으면 골렘 방 문 옆에서
      {
        when: { quest: 'mg10', state: 'ready' },
        steps: [
          { line: '다 정리했어. 그런데 이 문은…' },
          { line: '문 너머 기운이 지금까지랑 차원이 달라. 이 공방의 마지막 경비일 거야.', who: 'player' },
          { do: { quest: 'report', id: 'mg10' } },
          { line: '그럼 저걸 쓰러뜨려야 끝나겠네. 준비되면 들어가자.' },
          { do: { quest: 'give', id: 'mg11' } },
        ],
      },
      // mg10 만 끝나고 mg11 을 못 받은 저장 (2026-11-30 버그): 다시 받기
      {
        when: { all: [{ quest: 'mg10', state: 'done' }, { quest: 'mg11', state: 'none' }] },
        steps: [{ line: '그럼 저걸 쓰러뜨려야 끝나겠네. 준비되면 들어가자.' }, { do: { quest: 'give', id: 'mg11' } }],
      },
      { when: { quest: 'mg11', state: 'active' }, steps: [{ line: '이 문 너머야. 준비되면 들어가자.' }] },
      // 12. 골렘을 잡은 뒤 (결정체를 빼앗긴 직후, 장면 전용 맵)
      {
        when: { quest: 'mg11', state: 'ready' },
        steps: [
          { line: '놓쳤어…' },
          { line: '그 결정체, 골렘을 움직이던 마력의 원천이었어. 대체 누구였을까.', who: 'player' },
          { line: '일단 윗층으로 돌아가서 정리하자.' },
          { do: { quest: 'report', id: 'mg11' } },
          { do: { quest: 'give', id: 'mg12' } },
        ],
      },
      { when: { quest: 'mg12', state: 'active' }, steps: [{ line: '윗층으로 돌아가서 얘기하자.' }] },
      // 13. 공방 윗층에서 후일담 → 교수님께 보고하러
      {
        when: { quest: 'mg12', state: 'ready' },
        steps: [
          { line: '밤마다 들리던 소리, 결국 여기 기계들이었네.' },
          { line: '그런데 그 사람들, "우리"라고 했어. 처음부터 그 결정체를 노리고 온 거야.', who: 'player' },
          { line: '우리끼리 쫓을 일은 아닌 것 같아. 학교로 돌아가서 교수님께 말씀드리는 게 좋겠어.' },
          { line: '…그리고 이제 진짜 잘 거야. 다음엔 아침에 깨워.' },
          { do: { quest: 'report', id: 'mg12' } },
          { do: { quest: 'give', id: 'mg13' } },
        ],
      },
      { when: { quest: 'mg13', state: 'ready' }, steps: [{ line: '교수님께 같이 말씀드리자.' }] },
      { when: { quest: 'mg13', state: 'done' }, steps: [{ line: '요즘은 밤에 조용하네. 덕분에 잘 자. …그 결정체는 좀 신경 쓰이지만.' }] },
    ],
    guide: true,
  },
  // 나 (혼잣말): 마법사가 혼자 하는 퀘스트. 내 머리 위에 [?](받기) · [✔](보고) 말풍선이 뜨고, 누르면 이 대사
  self: {
    name: '',
    icon: '💭',
    dialogue: [],
    talks: [
      // 1장 Q10 저마다의 밤 (Q9 를 끝내면 내 머리 위 !, 2026-11-30)
      {
        when: { all: [{ quest: 'c1q9', state: 'done' }, { quest: 'c1q10', state: 'none' }] },
        steps: [
          { line: '(오늘은 많은 일이 있었다. 기숙사 방으로 돌아가서 쉬자.)', who: 'player' },
          { do: { quest: 'give', id: 'c1q10' } },
        ],
      },
      {
        // 2026-11-25: Lv 3 → 5, 튜토리얼을 끝낸 뒤
        when: { all: [{ cls: 'mage' }, { level: { gte: 5 } }, { quest: 'mgm2', state: 'none' }, { quest: 'tu7', state: 'done' }] },
        steps: [
          { line: '(요즘 밤마다 학교 뒤 숲 쪽에서 속삭이는 소리가 들린다…)', who: 'player' },
          { line: '(덜컹거리는 소리도 섞여 있었어. 숲 깊은 곳 갈림길까지 한번 가 봐야겠다.)', who: 'player' },
          { do: { quest: 'give', id: 'mgm2' } },
        ],
      },
      {
        when: { quest: 'mgm2', state: 'ready' },
        steps: [
          { line: '(갈림길까지 와 봤는데… 아무것도 없네.)', who: 'player' },
          { line: '(분명히 들렸는데. 오늘 밤에도 들리는지 기숙사에서 자면서 확인해 보자.)', who: 'player' },
          { do: { quest: 'report', id: 'mgm2' } },
          { do: { quest: 'give', id: 'mgm4' } },
        ],
      },
    ],
  },
  // ---- 튜토리얼: 입학식 (2026-11-25, 대사 = document/scenario 튜토리얼 시나리오) ----
  // 동급생 궁수 (튜토리얼에서만, 궁수 플레이면 안 나옴)
  archer_friend: {
    name: '동급생 궁수',
    icon: '🏹',
    avatar: 'archer',
    dialogue: [],
    talks: [
      // 새 캐릭터: 동급생한테 말 걸면 입학식 첫 장면
      { when: { all: [{ quest: 'tu1', state: 'none' }, { quest: 'mg2', state: 'none' }, { quest: 'mgm2', state: 'none' }] }, steps: [{ cutscene: 'tu_open' }] },
    ],
  },
  // 훈련교관 레온 (학교 홀, 기숙사 문 옆): 기초 생활 안내
  leon: {
    name: '훈련교관 레온',
    icon: '📋',
    tint: 0xa8b8d8,
    guide: true,
    dialogue: [],
    talks: [
      {
        when: { all: [{ quest: 'tu2', state: 'done' }, { quest: 'tu3', state: 'none' }] },
        steps: [
          { line: '어이, 입학식 때 강당을 화려하게 장식했던 신입생들이군! 난 신입생 기초 안내를 맡은 훈련교관 레온이다.' },
          { line: '본격적인 학과 수업에 들어가기 전에, 학교생활의 기본부터 익혀 두자. 먼저 가방(I)을 열어 기본 지급된 무기와 포션을 확인해 봐.' },
          { line: '그리고 저쪽 오른쪽 끝 문이 너희가 지낼 기숙사 방이야. 밤이 되면 침대에서 휴식을 취할 수 있으니, 먼저 들러서 방 위치부터 확인하고 오도록!' },
          { do: { quest: 'give', id: 'tu3' } },
        ],
      },
      { when: { quest: 'tu3', state: 'active' }, steps: [{ line: '오른쪽 끝 문이 기숙사 방이다. 방 위치부터 확인하고 오도록!' }] },
      {
        when: { quest: 'tu3', state: 'ready' },
        steps: [
          { line: '좋아, 방 확인은 끝났군. 이제 학교 바깥 오른쪽 훈련동에 있는 훈련실로 이동해 봐. 거기 있는 카일라 교관님이 기초 전투를 가르쳐 주실 거다.' },
          { do: { quest: 'report', id: 'tu3' } },
          { do: { quest: 'give', id: 'tu4' } },
        ],
      },
    ],
  },
  // 훈련교관 카일라 (훈련실 · 합동 훈련실): 실전 기초
  kyla: {
    name: '훈련교관 카일라',
    icon: '🔥',
    tint: 0xe0a088,
    guide: true,
    dialogue: [],
    talks: [
      {
        when: { quest: 'tu4', state: 'ready' },
        steps: [
          { line: '늦었군, 신입생! 난 실전 기초를 담당하는 훈련교관 카일라다. 입학식 때 소란을 피운 만큼 몸놀림도 쓸만한지 어디 한 번 볼까?' },
          { line: '기본 공격은 Z 키, 배운 스킬은 스킬 창(K)을 열어 원하는 단축키에 등록할 수 있다. 앞에 있는 훈련 인형을 상대로 기초 타격 연습부터 실시해!' },
          { do: { quest: 'report', id: 'tu4' } },
          { do: { quest: 'give', id: 'tu5' } },
        ],
      },
      {
        when: { quest: 'tu5', state: 'ready' },
        steps: [
          { line: '흠, 자세는 나쁘지 않군. 마침 다른 학과 신입생들도 도착했으니, 바로 3인 1조 합동 연습 전투로 넘어가겠다! 각자 위치로 서라!' },
          { do: { quest: 'report', id: 'tu5' } },
          { do: { quest: 'give', id: 'tu6' } },
        ],
      },
      // 합동 훈련실: 폭주한 인형을 잡은 뒤 (컷신 tu_end 에서)
      {
        when: { quest: 'tu7', state: 'ready' },
        steps: [
          { line: '하아, 하아…… 무사하냐, 너희들?! 제어 장치가 고장 나서 하마터면 큰일 날 뻔했구나. 신입생 셋이서 저 출력을 제압하다니 대단하다!' },
          { line: '후우…… 방금 그 마력 파동 봤어?! 단순 오작동이 아니었던 것 같은데, 진짜 실전 같았다니까!', who: 'cls:mage' },
          { line: '……덕분에 신입생 첫날부터 죽을 뻔했네. 그래도 셋이 합 맞춘 것치곤 호흡이 나쁘지 않았어.', who: 'cls:archer' },
          { line: '……다친 데 없으면 됐어. 너희 둘 덕분에 수월하게 막았네.', who: 'cls:warrior' },
          { line: '헤헤, 이제 우리 진짜 같은 팀 같지 않아? 앞으로 무슨 일 생기면 꼭 서로 부르기다!', who: 'cls:mage' },
          { line: '……이상한 사고만 안 치면 생각해 볼게.', who: 'cls:archer' },
          { do: { quest: 'report', id: 'tu7' } },
        ],
      },
    ],
  },
  // 입학식 강당 (tu1 동안만)
  lord: {
    name: '펌블턴 경', icon: '👑', tint: 0xe8d08a, dialogue: [],
    // 1장: 까마귀단 습격 뒤 마을 (2026-11-30)
    talks: [
      {
        when: { all: [C1_RAID_DONE, { not: { quest: 'c1q1', state: 'none' } }] },
        steps: [
          { line: '이, 이 무엄한 산적 놈들!! 감히 내 생일잔치를 이 꼴로 만들어?! 세바스찬! 당장 왕립 경비대에 전령을 보내고 현상금을 걸어라! 놈들을 샅샅이 잡아들여야 내 분이 풀릴 것 같으니까아악!! 아이고오!!' },
          { line: '진정하십시오, 영주님. 지금 즉시 왕립 경비대에 지원을 요청하겠습니다. 그러니 먼저 안정을 취하시는 게 어떠신지요.', who: 'sebastian' },
          { line: '그, 그래. 그래야겠다... 이봐라, 마차를 대령해라!' },
        ],
      },
      { when: C1_RAID_DONE, steps: [{ line: '으으, 어디서 나타난 놈들이야!?' }] },
    ],
  },
  prof_sword: { name: '검술과 바르크 교수', icon: '⚔️', tint: 0xc89a8a, dialogue: [] },
  // ---- 검사 1라인 개인 스토리 1막 전반 (2026-12-05, 대사 임시. 흐름 document/scenario/전직_1막_검사_초안.md) ----
  parents_letter: { name: '고향에서 온 편지', icon: '✉️', dialogue: [] },
  shade_voice: { name: '???', icon: '👁️', dialogue: [] },
  // 장일도: 수련터에서 수락·대련·보고 (검사 1막 후반, 대사 임시)
  jang: {
    name: '장일도', icon: '🗡️', tint: 0x6a6a78, hat: '#141414', dialogue: [],
    talks: [
      { when: { all: [{ cls: 'warrior' }, { quest: 'em2b', state: 'done' }, { quest: 'em3', state: 'none' }] }, steps: [
        { line: '왔구나. 협곡 밑에서 겨우 눈을 떴던 녀석이 제 발로 여기까지 걸어 올라왔어.' },
        { line: '…아저씨, 그날 제가 얼마나 쓰러져 있었습니까.', who: 'player' },
        { line: '반나절이다. 그 와중에도 오른손은 칼자루를 놓지 않고 있더군.' },
        { line: '앉기 전에 하나만 묻자. 검을 잡으면 네 머릿속에서 어떤 목소리가 들리느냐?' },
        { line: '…제 탓이라고 합니다. 또 누군가를 다치게 할 거라고, 소중한 사람을 놓칠 거라고.', who: 'player' },
        { line: '그 소리를 억지로 지우려 들지 마라. 어둠은 쫓을수록 그림자가 길어지는 법이다.' },
        { line: '들리면 들리는 대로 두고, 지금 네 두 발이 어디를 딛고 있는지부터 보아라.' },
        { line: '말로는 여기까지다. 검을 들어라. 이기라는 게 아니다. 단 반식경, 도망치지 않고 서 있기만 하면 된다.' },
        { do: { quest: 'give', id: 'em3' } },
        { do: { flag: 'em_spar', set: 1 } },
      ] },
      { when: { all: [{ quest: 'em3', state: 'active' }, { flag: 'em_spar', lt: 1 }] }, steps: [
        { line: '망설일 틈이 없다. 검을 들어라.' },
        { do: { flag: 'em_spar', set: 1 } },
      ] },
      { when: { quest: 'em3', state: 'ready' }, steps: [
        { line: '끝까지 버텨 냈구나. 숨은 턱까지 차올랐지만, 발끝이 한 치도 물러서지 않았다.' },
        { line: '…아저씨 검을 막는 동안, 이상하게 손이 덜 떨렸습니다.', who: 'player' },
        { line: '내 칼끝을 보느라 머릿속 잡념에 귀 기울일 틈이 없었기 때문이다.' },
        { line: '하지만 대련이 끝나면 다시 찾아오겠지. 네 안의 불씨는 아직 길들지 않았으니까.' },
        { line: '당분간 이 산에 머물거라. 우선 벼랑길과 수련터 아래 날뛰는 짐승들부터 쫓아내며 호흡을 고르자.' },
        { line: '베려 들기 전에, 먼저 발을 딛고 숨을 내쉬는 연습부터 하거라.' },
        { do: { quest: 'report', id: 'em3' } },
      ] },
      { when: { quest: 'em4', state: 'active' }, steps: [
        { line: '서두르지 마라. 호흡이 흐트러지면 검 끝도 같이 흔들린다. 멧돼지와 도깨비불부터 정리하고 오너라.' },
      ] },
      { when: { quest: 'em4', state: 'ready' }, steps: [
        { line: '아까보다 칼을 거두는 동작이 훨씬 차분해졌구나.' },
        { line: '예전 일 때문이겠지. 어릴 적, 네 동생을 다치게 했던 그날 말이다.', gender: 'M' },
        { line: '예전 일 때문이겠지. 어릴 적, 네 오빠를 다치게 했던 그날 말이다.', gender: 'F' },
        { line: '…알고 계셨습니까.', who: 'player' },
        { line: '네 부모님 얼굴을 안 본 지가 꽤 됐어도, 네가 처음 내 앞에서 목검을 놓치던 날 눈빛은 잊지 않았다.' },
        { line: '힘을 두려워하는 자는 정작 필요할 때 칼을 뽑지 못한다. 네 검이 무서운 게 아니라, 네가 스스로를 못 믿는 게다.' },
        { line: '…그럼, 오늘은 조금 쉬어 가자꾸나. 이 너머 감나무 숲에 감이 잘 익었을 테니 몇 개 따 오너라.' },
        { line: '그 안쪽 단풍 안개숲에 안개 늑대들도 꽤 불어났더군. 겸사겸사 녀석들도 좀 몰아내고 오렴.' },
        { line: '…감이요? 수련 중에 먹으려고요?', who: 'player' },
        { line: '먹고 살아야 칼도 휘두르지. 어서 다녀오너라.' },
        { do: { quest: 'report', id: 'em4' } },
      ] },
      { when: { quest: 'em5', state: 'active' }, steps: [
        { line: '감나무 숲에서 감을 따고, 안쪽 단풍 안개숲의 안개 늑대들도 몰아내고 오너라.' },
      ] },
      { when: { quest: 'em5', state: 'ready' }, steps: [
        { line: '탐스러운 놈으로 잘 골라 왔구나. 자, 이건 지난가을에 내가 말려 둔 단감말랭이다. 틈틈이 씹어라.' },
        { line: '…달콤합니다. 이런 걸 챙겨 두실 줄은 몰랐습니다.', who: 'player' },
        { line: '나도 옛 스승님 밑에서 산을 탈 때, 주머니에 늘 이걸 넣고 다녔지. 추운 밤엔 이것만 한 게 없다.' },
        { line: '검이란 게 결국 사람을 살리고 지키는 물건 아니겠느냐. 네 동생도 지금쯤 자기 길을 잘 걷고 있을 게다.', gender: 'M' },
        { line: '검이란 게 결국 사람을 살리고 지키는 물건 아니겠느냐. 네 오빠도 지금쯤 자기 길을 잘 걷고 있을 게다.', gender: 'F' },
        { line: '이제 마지막 수련이다. 수련터의 떠도는 장승과 저 깊은 골짜기의 협곡 범은 어수선한 기운을 먹고 사납게 날뛴다.' },
        { line: '베되, 두려움이나 미움으로 베지 마라. 네 안의 불씨를 꺼뜨리지 않고 다스린다는 마음으로 부딪혀 보거라.' },
        { do: { quest: 'report', id: 'em5' } },
      ] },
      { when: { quest: 'em6', state: 'active' }, steps: [
        { line: '수련터의 떠도는 장승과 깊은 골짜기의 협곡 범을 상대하고 돌아오너라. 네 안의 불씨를 잊지 말고.' },
      ] },
      { when: { quest: 'em6', state: 'ready' }, steps: [
        { line: '…눈빛이 달라졌구나. 이제 그 목소리가 다시 들려와도 칼이 흔들리지 않겠어.' },
        { line: '아직 완전히 사라진 건 아닙니다. 하지만 이제는 그 소리에 끌려다니지 않을 수 있을 것 같습니다.', who: 'player' },
        { line: '그거면 됐다. 어둠을 없애는 게 아니라, 꺼지지 않을 불씨 하나를 품고 걸어가는 것. 그게 네가 찾은 검의 길이다.' },
        { line: '오늘부터 네 검은 「불씨지기」다. 이 산에서 배운 숨과 걸음을 잊지 마라.' },
        { do: { quest: 'report', id: 'em6' } },
        { cutscene: 'em_final' },
      ] },
    ],
  },
  em_rock: { name: '명상 자리', icon: '🪨', prop: 'rock', dialogue: [{ cutscene: 'em_meditate' }] },
  em_scene: {
    name: '',
    icon: '🗡️',
    dialogue: [],
    talks: [
      // 휴교 공지 뒤: 고향에서 온 편지
      chunk('em_s', 0, [
        { line: '{이름}, 학교생활은 어떠니. 밥은 거르지 않고, 다친 데는 없고?', who: 'parents_letter' },
        { line: '이곳은 여전히 조용하단다. 방학이 길어지거든 언제든 편히 들르렴.', who: 'parents_letter' },
        { line: '아 참, 네 동생이 자기 길을 찾아보겠다며 짐을 싸 집을 나섰단다. 네가 걱정할까 봐 말은 안 하려 했는데… 그래도 알리는 게 맞겠지.', who: 'parents_letter', gender: 'M' },
        { line: '아 참, 네 오빠가 자기 길을 찾아보겠다며 짐을 싸 집을 나섰단다. 네가 걱정할까 봐 말은 안 하려 했는데… 그래도 알리는 게 맞겠지.', who: 'parents_letter', gender: 'F' },
        { line: '…집을 나갔다고? 하필 이 시기에….', who: 'player' },
        { line: '(손끝이 다시 차갑게 굳고 떨린다. 이대로 가만히 있을 수 없다. 우선 훈련장에서 검이라도 잡아 보자.)', who: 'player' },
      ]),
      // 개인 훈련장: 바르크 교수 (마신의 씨앗은 모름)
      chunk('em_s', 1, [
        { line: '방학이라 아무도 없을 줄 알았는데. {이름}, 얼굴이 백지장 같구나. 무슨 일이라도 있나?', who: 'prof_sword' },
        { line: '…아무것도 아닙니다. 그냥 잠깐 검을 잡으러 왔습니다.', who: 'player' },
        { line: '검 끝이 그렇게 떨리는데 아무것도 아니라니. 자네답지 않군.', who: 'prof_sword' },
        { line: '…솔직히 말하면, 무섭습니다. 제 손에 쥔 검이 또 누군가를 다치게 할까 봐요.', who: 'player' },
        { line: '…그랬구나. 누구나 한 번쯤 자기 검의 무게에 짓눌릴 때가 있지.', who: 'prof_sword' },
        { line: '나도 마음이 복잡해질 때면 찾아가는 곳이 있다. 붉은 바람 협곡이지.', who: 'prof_sword' },
        { line: '꼭대기 바위에 앉아 바람 소리를 듣고 있으면 어수선한 생각이 조금은 가라앉더구나. 바람이나 쐬고 오거라.', who: 'prof_sword' },
      ]),
      // 협곡 꼭대기 명상: 속삭임 시작
      chunk('em_s', 2, [
        { line: '(눈을 감고 숨을 고른다. 붉은 바람 소리 사이로 낯선 속삭임이 스며든다.)', who: 'player' },
        { line: '…오랜만이야.', who: 'shade_voice' },
        { line: '그 손, 그때도 그렇게 떨렸지. 결국 또 누군가를 상처 입히고 말 거야.', who: 'shade_voice' },
        { line: '(이 목소리…. 어릴 적 실수로 동생을 크게 다치게 했던 날, 귓가를 맴돌던 그 차가운 목소리다.)', who: 'player', gender: 'M' },
        { line: '(이 목소리…. 어릴 적 실수로 오빠를 크게 다치게 했던 날, 귓가를 맴돌던 그 차가운 목소리다.)', who: 'player', gender: 'F' },
      ]),
      // 1차 결계전 직전 독백
      chunk('em_s', 3, [
        { line: '저건 내 잡념일 뿐이야. 잡념을 지우려면... 동생이 있어야 해.', who: 'player', gender: 'M' },
        { line: '저건 내 잡념일 뿐이야. 잡념을 지우려면... 오빠가 있어야 해.', who: 'player', gender: 'F' },
        { line: '…아냐, 언제까지고 기댈 순 없어. 나 혼자서도 이겨낼 수 있어. 검이 손에 감기는 감각에 집중해, {이름}!', who: 'player' },
      ]),
      // 1차 결계전 직후: 화면에 속삭임이 흩날린 뒤 다시 일어섬 → 2차 결계전
      chunk('em_s', 4, [
        { line: '(숨이 턱까지 차오른다. 눈앞이 어두워지며 귓가에 목소리가 겹쳐 들린다.)', who: 'player' },
        { line: '아직도 버티는 거야? 네가 휘두르는 검은 결국 남을 찌를 뿐인데.', who: 'shade_voice' },
        { line: '…시끄러워. 여기서 멈추면, 정말로 아무것도 지킬 수 없게 돼.', who: 'player' },
        { line: '(검을 땅에 짚고 억지로 몸을 일으킨다. 저 그림자들이 사라질 때까지, 절대 놓지 않는다!)', who: 'player' },
      ]),
      // 2차 결계전 후 탈진 뒤: 장일도
      chunk('em_s', 5, [
        { line: '끝까지 검을 놓지 않고 쓰러졌구나. 그것만은 내가 가르친 대로다.', who: 'jang' },
        { line: '…장일도 아저씨? 여긴 어떻게….', who: 'player' },
        { line: '오랜만이다, {이름}. 이 협곡에 붉은 바람이 거세질 때면 가끔 내려다보곤 하지. 우선 숨부터 고르거라.', who: 'jang' },
        { line: '몸이 좀 움직일 만해지거든 협곡 꼭대기에서 단풍 벼랑길을 따라 수련터로 올라오너라. 기다리고 있마.', who: 'jang' },
      ]),
      // 마지막 가르침 뒤: 장일도는 떠나고, 바르크 교수가 찾아옴
      chunk('em_s', 6, [
        { line: '(눈을 뜨니 아저씨가 보이지 않는다. 밤새 피워 두었던 모닥불 자리만 아직 온기를 머금고 있다.)', who: 'player' },
        { line: '{이름}! 여기 있었구나! 이틀이 넘도록 학교로 돌아오지 않아서 얼마나 찾아다녔는지 아느냐!', who: 'prof_sword' },
        { line: '…교수님. 벌써 이틀이나 지났습니까.', who: 'player' },
        { line: '얼굴이 그새 많이 탔구나. 게다가… 그 손, 이제 더는 떨리지 않는 것 같군.', who: 'prof_sword' },
        { line: '네. 지금까지는 남을 지켜야 한다는 무게에 눌려 검을 쥐었는데, 이제는 제 스스로를 지탱하는 법을 조금 알 것 같습니다.', who: 'player' },
        { line: '…실종된 줄 알았던 제자가 돌아오자마자 어른 같은 소리를 하는구나.', who: 'prof_sword' },
        { line: '그래, 잘 이겨냈다. 스스로를 지킬 줄 아는 검이라야 남도 오래 지키는 법이지. 자, 돌아가서 밥부터 먹자꾸나.', who: 'prof_sword' },
      ]),
    ],
  },
  prof_magic: {
    name: '마법학과 엘린 교수', icon: '🔮', tint: 0xb0a0e0, dialogue: [],
    // 마법사 1막: 현실 복귀 장면이 끊겼으면 다시
    talks: [{ when: { quest: 'el6', state: 'active' }, steps: [{ cutscene: 'el_return' }] }],
  },
  // ---- 마법사 개인 스토리 1막 (2026-12-06, 대사 document/scenario/전직_1막_마법사_대사초안.md: 제미나이 작성 · 코덱스 검토) ----
  // 엘린 교수가 훈련장 지하에 가 있는 동안 강의실 교탁 (안 보임): 교수님 메뉴를 대신 엶
  // 미지의 공간: 역광을 받아 까맣게 보이는 작은 보석 (정체 비공개, 코드 그림). 말을 걸면 일곱 잔상 (el_seven)
  el_gem: {
    name: '???', icon: '💎', prop: 'gem', dialogue: [],
    talks: [
      { when: { all: [{ quest: 'el4', state: 'done' }, { quest: 'el5', state: 'none' }] }, steps: [
        { line: '나에게로 돌아와, {이름}.' },
        { line: '어...? 여긴 어디지? 방금까지 분명 훈련장 지하에 있었는데...', who: 'player' },
        { line: '절대 길을 잃어선 안 돼. 내 손을 꼭 잡아...' },
        { line: '...이 느낌. 저수조에서 느꼈던 거랑 닮았는데, 훨씬 맑고... 따뜻해. 너무 그리워...', who: 'player' },
        { line: '혹시... 엄마...? 엄마야? 왜 그렇게 어두워서 안 보여...?', who: 'player' },
        { do: { quest: 'give', id: 'el5' } },
        { cutscene: 'el_seven' },
      ] },
      // 장면이 끊겼으면 다시 (엘린봇 보고 전에 끊겼으면 보고부터)
      { when: { quest: 'el4', state: 'ready' }, steps: [{ line: '...' }, { do: { quest: 'report', id: 'el4' } }] },
      { when: { quest: 'el5', state: 'active' }, steps: [{ cutscene: 'el_seven' }] },
      { when: { all: [{ quest: 'el5', state: 'done' }, { quest: 'el6', state: 'none' }] }, steps: [{ line: '...' }, { do: { quest: 'give', id: 'el6' } }, { cutscene: 'el_return' }] },
      { when: { quest: 'el6', state: 'active' }, steps: [{ cutscene: 'el_return' }] },
    ],
  },
  // 일곱 잔상 (대영웅 5인 + 성녀 + 짐꾼): 이름은 전부 ???, 맵·대화창 그림은 실루엣
  el_saint: { name: '???', icon: '👤', tint: 0x000000, silhouette: true, dialogue: [] },
  el_hero_fire: { name: '???', icon: '👤', tint: 0x000000, silhouette: true, dialogue: [] },
  el_hero_water: { name: '???', icon: '👤', tint: 0x000000, silhouette: true, dialogue: [] },
  el_hero_earth: { name: '???', icon: '👤', tint: 0x000000, silhouette: true, dialogue: [] },
  el_hero_dark: { name: '???', icon: '👤', tint: 0x000000, silhouette: true, dialogue: [] },
  el_hero_light: { name: '???', icon: '👤', tint: 0x000000, silhouette: true, dialogue: [] },
  el_porter: { name: '???', icon: '👤', tint: 0x000000, silhouette: true, dialogue: [] },
  lectern: { name: '교탁', icon: '📜', prop: 'bed', dialogue: [{ line: '엘린 교수님은 훈련장 지하에 계신다.' }, { open: 'professor' }] },
  el_scene: {
    name: '',
    icon: '🔮',
    dialogue: [],
    talks: [
      // 기숙사: 마력탄이 제멋대로 (폭발 전)
      chunk('el_s', 0, [
        { line: '어, 어어?! 잠깐만! 분명 물 원소로 불렀는데 왜 불이 튀어나와?!', who: 'player' },
        { line: '침착해, 침착해... 배운 대로, 숨 고르고 마력 회로를 똑바로... 앗—!', who: 'player' },
      ]),
      // 폭발 뒤: 동급생 둘
      chunk('el_s', 1, [
        { line: '……다쳤어?', who: 'warrior_friend' },
        { line: '연기가 꽉 찼네. 창문 열게. 무슨 일이야?', who: 'archer_friend' },
        { line: '콜록, 콜록... 아니야! 그냥 마력탄 하나 쏴 보려던 건데, 저수조 다녀온 뒤로 원소가 내 말을 안 들어!', who: 'player' },
      ]),
      // 훈련교관 둘이 들어옴
      chunk('el_s', 2, [
        { line: '야, 기숙사에서 또 무슨 폭탄을 터뜨린 거야— 아, 역시 너였구나.', who: 'leon' },
        { line: '하하, 입학식 날 이후로 조용하다 싶었지. 다친 데는 없고?', who: 'kyla' },
        { line: '으으... 일부러 그런 게 아니라요! 정말 배운 대로 했는데, 배운 대로 안 된단 말이에요...', who: 'player' },
        { line: '어이구, 울상 짓지 말고. 마력이 제멋대로 날뛰는 거라면 당연히 전문가부터 찾아가야지!', who: 'leon' },
        { line: '아...! 엘린 교수님! 맞다, 교수님한테 여쭤보면 되잖아! 다들 미안, 나 먼저 다녀올게!', who: 'player' },
      ]),
      // 강의실: 엘린 교수 · 루시안
      chunk('el_s', 3, [
        { line: '교수님 강의에서는 아직도 불과 물을 따로 가르치십니까? 학회에선 둘이 언제부터 갈라졌는지 묻고 있습니다만.', who: 'lucian' },
        { line: '기초를 건너뛴 연구가 얼마나 위험한지, 당신도 잘 알 텐데요, 루시안. 학생들 앞에서 그 오만한 태도는 거두시죠.', who: 'prof' },
        { line: '호오... 마침 재밌는 학생이 왔군요.', who: 'lucian' },
        { line: '어? 루시안 님? 교수님, 안녕하세요!', who: 'player' },
        { line: '저수조에서 코르버스를 상대할 때였지. 네가 마력을 해방하던 순간의 파동, 꽤 흥미로웠어. 무슨 일로 허겁지겁 달려온 거지?', who: 'lucian' },
        { line: '루시안, 이 아이는 내 제자입니다. 함부로 간섭하지 마세요. 무슨 일이니, 천천히 말해 보렴.', who: 'prof' },
        { line: '그게... 저수조 다녀온 뒤로 마력탄을 쓰면 원소가 제멋대로 바뀌어 나가요! 불을 쓰려는데 물이 나오고, 땅이 튀어나오고...', who: 'player' },
        { line: '흥... 역시 그렇군. 잘 들어둬라, 학생. 본래 과거에는 다섯 원소가 하나였고, 누구나 다섯 원소를 다루는 건 대단한 일도 아니었다.', who: 'lucian' },
        { line: '네?! 다섯 원소가... 하나였다고요?', who: 'player' },
        { line: '그래. 우리 왕립 마법학회는 다시 그 시대에 도달하기 위해 연구 중이다. 네 증상은 어쩌면 아주 귀한 단서일지도 모르지.', who: 'lucian' },
        { line: '그 아이의 증상이 학회 연구의 단서인지는 아직 모릅니다, 루시안. 더 이상 검증되지 않은 추측을 불어넣지 말고 돌아가 주세요.', who: 'prof' },
        { line: '후후, 알겠습니다. 기대하고 있지, 수석 학생. 조만간 학회에서 다시 보게 될지도 모르겠군.', who: 'lucian' },
      ]),
      // 루시안이 나간 뒤: 촉매 이야기 → 퀘스트
      chunk('el_s', 4, [
        { line: '교수님... 방금 루시안 님 말씀, 진짜예요? 뭔가 머릿속이 번쩍 트이는 기분이 들어요!', who: 'player' },
        { line: '...후우. 듣기 싫은 말투지만, 다섯 원소가 하나였다는 건 맞아. 300년 전 전쟁으로 마력이 한동안 끊겼고, 돌아왔을 땐 다섯 원소로 나뉘어 있었지.', who: 'prof' },
        { line: '지금은 누구나 한두 원소만 겨우 다루지만, 네 안에서 다섯 원소가 동시에 깨어나려는 모양이야.', who: 'prof' },
        { line: '와... 그럼 저, 어떻게 해야 해요? 억지로 막아야 하나요?', who: 'player' },
        { line: '아니, 억누르면 아까처럼 터질 뿐이야. \'촉매\'를 써서 넘치는 다섯 원소의 흐름을 순서대로 길들이고 안정시켜야 해.', who: 'prof' },
        { line: '그럼... 추가 훈련인가요?!', who: 'player' },
        { line: '전에도 느꼈지만, 과제를 내면 눈을 반짝이며 좋아하는 건 너뿐이었어. 기특해... 아니, 기특하다고 해야 할지, 특이한 학생이라고 해야 할지...', who: 'prof' },
        { line: '좋아. 먼저 다섯 원소의 기운이 깃든 촉매를 하나씩 모아 오렴. 불, 물, 땅, 빛, 어둠. 다섯 개를 전부 모아 오면 본격적으로 시작하자.', who: 'prof' },
        { line: '네!! 금방 모아 올게요!', who: 'player' },
      ]),
      // 미지의 공간: 일곱 잔상의 회상 (원본 대사는 document/scenario/전직_1막_마법사_초안.md 2절, 인게임은 깨진 글자만)
      chunk('el_s', 6, [
        { line: '■■... ■■ ■■■■■. ■■, ■■■■ ■ ■■ ■■■.', who: 'el_saint' },
        { line: '■■■■ ■■ ■. ■■■ ■ ■ ■■■■ ■■■ ■■ ■■.', who: 'el_hero_fire' },
        { line: '■■■... ■■ ■■■■ ■■. ■■■■ ■!', who: 'el_hero_water' },
        { line: '■■ ■■ ■■■. ■■, ■■■■!', who: 'el_hero_earth' },
        { line: '■, ■■ ■■■ ■■■■. ...■■■ ■■.', who: 'el_hero_dark' },
        { line: '■■ ■■■, ■■■■ ■■ ■ ■■ ■■ ■■.', who: 'el_hero_light' },
        { line: '■, ■■ ■■■■■! ■ ■■... ■■, ■■ ■■■ ■■ ■■■■...!', who: 'el_porter' },
        { line: '...■■■, ■■. ■■■... ■■ ■■■.', who: 'el_saint' },
      ]),
      // 현실 복귀: 엘린 교수 → 전직
      chunk('el_s', 7, [
        { line: '해냈구나! 완벽한 원소 반응이었어— 어? 잠깐, 얼굴이 왜 그렇게 창백해? 어디 불편하니?', who: 'prof_magic' },
        { line: '...하아... 아니, 괜찮아요. 방금...', who: 'player' },
        { line: '(그 작은 보석... 그리고 나를 둘러쌌던 일곱 사람. 무슨 말인지 하나도 들리지 않았는데, 왜 이렇게 가슴이 먹먹하지...?)', who: 'player' },
        { line: '...후! 괜찮아요, 교수님! 방금 감을 완전히 잡았거든요! 이제 다섯 원소를 어떻게 다뤄야 하는지 알 것 같아요!', who: 'player' },
        { line: '저, 꼭 왕립 마법사가 될 거예요! 왕도에 가면 옛 마법 기록도 볼 수 있겠죠? 다섯 원소가 어떻게 하나였는지, 꼭 제 눈으로 확인할래요!', who: 'player' },
        { line: '왕립 마법사가 되고 싶구나. 그래. 오늘처럼 궁금한 게 생기면 끝까지 붙들어 보렴. 나도 도울게.', who: 'prof_magic' },
        { line: '(루시안 그 사람이 마음에 안 드는 거지, 왕립 마법사라는 길 자체가 나쁜 건 아니니까...)', who: 'prof_magic' },
        { line: '축하해. 오늘부터 넌 다섯 원소를 아우르는 엘리멘탈리스트야. 앞으로도 절대 조급해하지 말고, 네 리듬대로 나아가렴.', who: 'prof_magic' },
        { line: '네!! 감사합니다, 엘린 교수님!!', who: 'player' },
      ]),
      // 훈련장 지하: 시험 설명
      chunk('el_s', 5, [
        { line: '잘 왔어. 여기라면 아무리 크게 터져도 학교가 무너질 일은 없을 거야.', who: 'prof_magic' },
        { line: '우와, 저 커다란 건 뭐예요?! 마법 골렘 같아요!', who: 'player' },
        { line: '내가 특별히 개조한 훈련용 골렘, \'엘린봇 2.0\'이야. 5초마다 몸을 감싸는 원소 실드가 바뀔 거야.', who: 'prof_magic' },
        { line: '그냥 때려선 흠집도 안 나. 물 실드엔 불을 맞혀 보렴. 증발처럼 원소 반응이 일어나야만 실드가 깨질 거야.', who: 'prof_magic' },
        { line: '이번 시험에선 다른 마법은 전부 봉인할게. 내가 준 촉매로 촉매 전환(C)을 써서, 평타 원소만 바꿔 가며 직접 깨뜨려 보렴!', who: 'prof_magic' },
        { line: '오직 평타 원소 전환으로만...! 재밌겠어요! 해 볼게요!', who: 'player' },
      ]),
    ],
  },
  prof_bow: { name: '궁술과 시엘 교수', icon: '🏹', tint: 0xa0d0a8, dialogue: [] },
  student: { name: '신입생', icon: '🎒', tint: 0x9aa0b0, scale: 0.95, dialogue: [] },
  // 장면 대화 (컷신의 talk 로만 엶, 맵에 없음). 화자는 대사마다 who
  tut_scene: {
    name: '',
    icon: '🏫',
    dialogue: [],
    talks: [
      // 장면 1. 학교 홀 — 첫 충돌
      {
        when: { quest: 'tu1', state: 'none' },
        steps: [
          { line: '으아앗! 죄, 죄송합니다!! 앞을 못 보고 그만…… 어엇?! 선배님?!', who: 'cls:mage' },
          { line: '……어깨 부딪힌 건 난데 왜 저쪽한테 사과하냐.', who: 'cls:archer' },
          { line: '그, 그치만 인상이 너무 무서우셔서…… 앗! 가슴에 신입생 명찰! 같은 신입생이었구나!', who: 'cls:mage' },
          { line: '……무섭다는 소리는 자주 들어. 괜찮아, 안 다쳤으면 됐어.', who: 'cls:warrior' },
          { line: '하아…… 입학식 첫날부터 소란스럽네. 야, 거기 떨어진 종이. 네 거 아니냐?', who: 'cls:archer' },
          { line: '헐! 내 신입생 대표 선서문! 큰일 날 뻔했네, 고마워! 난 마법학과 수석 입학생이야. 잘 부탁해!', who: 'cls:mage' },
          { line: '수석 입학생이 복도를 전력 질주하다 부딪히고 다니냐…… 난 궁술과. 저쪽은 검술과 명찰이네.', who: 'cls:archer' },
          { line: '……반가워. 식 시작할 시간 다 됐으니까, 얼른 강당으로 가자.', who: 'cls:warrior' },
          { do: { quest: 'give', id: 'tu1' } },
        ],
      },
      // 장면 2. 강당 — 폭발 뒤 (앞부분을 본 뒤: 플래그 tu_cer)
      {
        when: { all: [{ quest: 'tu1', state: 'ready' }, { flag: 'tu_cer', gte: 1 }] },
        steps: [
          { line: '쿨럭, 쿨럭! 어라…… 살아있네? 고마워, 나이스 캐치!', who: 'cls:mage' },
          { line: '……무모한 짓 좀 하지 마. 다칠 뻔했잖아.', who: 'cls:warrior' },
          { line: '……몸이 먼저 움직였네. 야, 너 수석 입학생 맞냐? 식장을 폭파시킬 셈이야?', who: 'cls:archer' },
          { line: '오오오!! 보았는가, 교수진! 시작부터 불꽃 튀는 패기와 완벽한 협동심! 역시 우리 영지의 미래들이오!', who: 'lord' },
          { line: '……영주님께서 저렇게 흡족해하시니 징계는 면했군.', who: 'prof_sword' },
          { line: '하지만 소란을 피운 책임은 져야겠죠. 거기 세 학생, 입학식 끝난 뒤 학교 홀과 정원 뒷정리는 너희 몫입니다.', who: 'prof_magic' },
          { line: '……전부 깔끔하게 치우고 돌아가도록.', who: 'prof_bow' },
          { line: '에에엑?! 첫날부터 벌청소라니!', who: 'cls:mage' },
          { line: '……내가 왜 휩쓸려서 청소를 해야 하는 건데.', who: 'cls:archer' },
          { do: { quest: 'report', id: 'tu1' } },
          { do: { quest: 'give', id: 'tu2' } },
        ],
      },
      // 장면 2. 강당 — 폭발 전
      {
        when: { quest: 'tu1', state: 'ready' },
        steps: [
          { line: '에헴! 우리 가문이 되살린 이 유서 깊은 마법학교에 입학한 신입생 여러분, 진심으로 환영하오! 자, 올해 수석 입학생의 기념 시연이 있겠소!', who: 'lord' },
          { line: '(정석대로 기초 불꽃만 보여주면 너무 뻔하지! 부모님 여행 일지에서 본 원소 조합을 살짝만 섞어 볼까……!)', who: 'cls:mage' },
          { line: '잠깐, 그 마력 배열은 아직 신입생이 다루기엔——', who: 'prof_magic' },
          { do: { flag: 'tu_cer', set: 1 } },
        ],
      },
      // 장면 3. 방과 후 학교 홀 (벌청소 보고)
      {
        when: { quest: 'tu2', state: 'ready' },
        steps: [
          { line: '후우, 드디어 끝났다! 둘 다 진짜 미안해. 나 때문에 첫날부터 고생만 시키고……', who: 'cls:mage' },
          { line: '괜찮아. 혼자 멍하니 있는 것보다 움직이는 게 나았어.', who: 'cls:warrior' },
          { line: '……뭐, 덕분에 사람 얼굴은 확실히 익혔네. 다음부턴 실험하기 전에 예고나 해. 피할 준비는 하게.', who: 'cls:archer' },
          { line: '헤헤, 약속할게! 그 대신 내가 야외매점에서 간식 쏠게! 학과는 달라도 앞으로 자주 보자!', who: 'cls:mage' },
          { do: { quest: 'report', id: 'tu2' } },
        ],
      },
      // 제3막 1. 합동 배치 (합동 훈련실에 처음 들어옴)
      {
        when: { all: [{ quest: 'tu6', state: 'active' }, { flag: 'tu_joint', lt: 1 }] },
        steps: [
          { line: '신입생 기초 실전 평가를 시작한다! 학과 구분 없이 3인 1조로 편성했으니, 서로 호흡을 맞춰 마법으로 움직이는 훈련 인형들을 제압해 봐라!', who: 'kyla' },
          { line: '우와! 또 우리 셋이 한 조야! 이거 완전 운명 아니야?!', who: 'cls:mage' },
          { line: '……제비뽑기 운이 지지리도 없는 거겠지. 얌전히 기본기만 맞춰서 빨리 끝내자.', who: 'cls:archer' },
          { line: '……좋아. 내가 앞에서 시선을 끌 테니까, 뒤에서 지원해 줘.', who: 'cls:warrior' },
          { do: { flag: 'tu_joint', set: 1 } },
        ],
      },
      // 제3막 2. 폭주 (검사로 할 때: 손끝 독백)
      {
        when: { all: [{ quest: 'tu6', state: 'ready' }, { cls: 'warrior' }] },
        steps: [
          { line: '……어? 방금 손끝이 왜 이렇게 차가웠지……?', who: 'player' } as DialogueStep,
        ].concat(BERSERK),
      },
      {
        when: { quest: 'tu6', state: 'ready' },
        steps: [{ line: '……?! 잠깐, 저 인형 상태가 이상해!', who: 'cls:warrior' } as DialogueStep].concat(BERSERK),
      },
    ],
  },
  // 결정체를 가져가는 수상한 자 (장면 전용 맵의 컷신에만 나옴, 대화 없음)
  villain: {
    name: '???',
    icon: '🎭',
    dialogue: [],
    tint: 0x3a3048,
  },
  // 교수님 (특수 NPC): 이야기 대사가 있으면 교수님 메뉴 대신 대화창
  // 세발토끼 채집가 (2026-11-22, 채집 공간 포탈 옆): '세발토끼' 조직. 채집 도구 상점
  gatherer: {
    name: '세발토끼 채집가',
    icon: '🐇',
    dialogue: [{ choices: [{ label: '거래하기', reply: [{ open: 'npcShop' }] }] }],
  },
  // 성형사 (2026-11-25, 테스트): [성형하기] = 성형 창 (얼굴·눈동자 색)
  surgeon: {
    name: '성형사',
    icon: '💄',
    // 2026-12-04 유저: 선택지 [누구세요?] [성형하기] (대사 임시)
    dialogue: [{
      choices: [
        { label: '누구세요?', reply: [{ line: '얼굴 하나로 인생을 바꿔 주는 사람이지~ 특히 눈빛은 내가 전문이야.' }] },
        { label: '성형하기', reply: [{ open: 'beauty' }] },
      ],
    }],
  },
  // 레이싱 걸 (2026-11-30): 마법 학교 앞, 탈것 상점
  racing_girl: {
    name: '레이싱 걸',
    icon: '🏁',
    dialogue: [{
      choices: [
        { label: '누구세요?', reply: [{ line: '저는 레이싱 가문의 셋째, 레이싱 걸이라고 해요~' }] },
        { label: '탈 것이란?', reply: [{ line: '이 드넓은 세계를 쉽게 이동하기 위해 만들어진 편리한 수단이죠~ 하나 장만해보세요~ 가격은 책임 못 지지만요!' }] },
        { label: '구매하기', reply: [{ open: 'mountShop' }] },
      ],
    }],
  },
  // 대장장이의 딸 (2026-11-21): 대장장이 옆, 대화만 (준비 중)
  smith_daughter: {
    name: '대 장부',
    icon: '🔨',
    scale: 0.8,
    dialogue: [{ line: '할 얘기 있어?' }],
  },
  prof: {
    name: '교수님',
    icon: '🧙',
    dialogue: [],
    talks: [
      {
        // 마법사 1막: 촉매 다섯 개 보고 → 엘린 교수는 훈련장 지하로 (el_leave)
        when: { all: [{ cls: 'mage' }, { quest: 'el2', state: 'ready' }] },
        steps: [
          { line: '교수님! 불, 물, 땅, 빛, 어둠— 다섯 원소 촉매 전부 모아 왔어요!', who: 'player' },
          { line: '정말 빠르구나. 상태도 아주 깨끗해. 이 정도면 안전하게 원소 흐름을 묶어 볼 수 있겠어.', who: 'prof' },
          { line: '강의실에선 또 폭발할지 모르니 자리를 옮기자. 나는 먼저 훈련장 지하에 내려가 준비하고 있을게. 준비되면 훈련장 쪽 포탈로 내려오렴.', who: 'prof' },
          { line: '훈련장 지하요? 알겠습니다! 바로 갈게요!', who: 'player' },
          { do: { quest: 'report', id: 'el2' } },
          { cutscene: 'el_leave' },
        ],
      },
      {
        when: { quest: 'mg13', state: 'ready' },
        steps: [
          { line: '숲 깊은 곳의 버려진 마법공방, 마법 골렘… 그리고 결정체를 가져간 자들이라.', who: 'prof' },
          { line: '잘 해냈다. 그 결정체 일은 학교에서도 알아보마. 너희는 너무 무리하지 말거라.', who: 'prof' },
          { line: '이건 수고한 보상이다.', who: 'prof' },
          { do: { quest: 'report', id: 'mg13' } },
        ],
      },
    ],
  },
  // ---- 서브퀘스트 「꿀벌 파업」 (2026-12-01, 대사 임시: 서브퀘스트 구상 ⓪ 흐름으로 Claude 가 씀). 이름 미정 ----
  // 퀘스트가 끝나면 벌집 조각 → 맛있는 꿀 바꿔 주기 (양봉 생활 콘텐츠 입구)
  beekeeper: {
    name: '양봉업자',
    icon: '🐝',
    guide: true,
    dialogue: [{ line: '꽃이 좋아야 꿀이 좋지. 요즘 들꽃이 아주 잘 폈어.' }],
    talks: [
      {
        when: { all: [{ quest: 'bd1', state: 'done' }, { quest: 'bee1', state: 'none' }] },
        steps: [
          { line: '아이고, 큰일이야 큰일. 우리 벌들이 일을 안 해.' },
          { line: '무슨 일인데요?', who: 'player' },
          { line: '꿀케이크 사건 이후로 마을에 소문이 돌았거든. 슬라임 꿀이 벌꿀보다 더 달다고.' },
          { line: '그 말을 우리 벌들이 들어 버렸지 뭐야. 자존심이 상했는지 머리띠 두르고 파업 중이야.' },
          { line: '저렇게 열받아서 윙윙대면 나도 못 다가가. 좀 진정시켜 줄 수 있겠나?' },
          { do: { quest: 'give', id: 'bee1' } },
        ],
      },
      { when: { quest: 'bee1', state: 'active' }, steps: [{ line: '조심해, 열받은 벌은 침이 아주 매워.' }] },
      {
        when: { quest: 'bee1', state: 'ready' },
        steps: [
          { line: '휴, 이제야 좀 조용하네. 고마워.' },
          { do: { quest: 'report', id: 'bee1' } },
          { line: '그런데 말이야, 이 와중에도 혼자 묵묵히 일하는 녀석이 있어. 성실한 꿀벌.' },
          { line: '그 녀석한테 살살 다가가면 벌집 조각을 나눠 줄 거야. 절대 때리면 안 돼. 걔도 열받으면 끝이야.' },
          { line: '성실한 녀석이라 아침 출근 시간에 잘 보여. 밤엔 퇴근하고.' },
          { do: { quest: 'give', id: 'bee2' } },
        ],
      },
      { when: { quest: 'bee2', state: 'active' }, steps: [{ line: '성실한 꿀벌은 아침에 잘 나와. 때리지 말고 살살 다가가.' }] },
      {
        when: { quest: 'bee2', state: 'ready' },
        steps: [
          { line: '오, 벌집 조각이네! 어디 한번 꿀을 내 볼까.' },
          { line: '……음! 이 맛이면 슬라임 꿀한테 안 지지!' },
          { do: { quest: 'report', id: 'bee2' } },
          { line: '앞으로도 벌집 조각을 가져오면 맛있는 꿀로 바꿔 줄게.' },
        ],
      },
      {
        when: { all: [{ quest: 'bee2', state: 'done' }, { has: 'honeycomb' }] },
        steps: [
          { line: '벌집 조각 가져왔나?' },
          {
            choices: [
              { label: '1개 꿀로 바꾸기', reply: [{ do: { item: 'honeycomb', n: -1 } }, { do: { item: 'tasty_honey', n: 1 } }, { line: '자, 맛있는 꿀이야.' }] },
              { label: '5개 꿀로 바꾸기', reply: [{ do: { item: 'honeycomb', n: -5 } }, { do: { item: 'tasty_honey', n: 5 } }, { line: '자, 맛있는 꿀 다섯 병.' }] },
              { label: '다음에', reply: [], end: true },
            ],
          },
        ],
      },
      { when: { quest: 'bee2', state: 'done' }, steps: [{ line: '성실한 꿀벌한테 벌집 조각을 받아 오면 맛있는 꿀로 바꿔 줄게.' }] },
    ],
  },
  // ---- 영주님의 생일잔치 (2026-11-21, 대사 임시: 유저 줄거리로 Claude 가 씀) ----
  // 마을 아주머니 마샤: 꿀케이크 (bd1)
  masha: {
    name: '마샤',
    icon: '🧁',
    dialogue: [{ line: '요즘 마을이 북적북적하지? 다들 영주님 생신 잔치 준비로 정신이 없어.' }],
    talks: [
      { when: C1_RAID_DONE, steps: [{ line: '어떡해, 정말 큰일이네... 도적단이 마을까지 들이닥치다니. 그런데 꿀케이크는 왜 하나도 훔쳐가지 않았을까?' }] },
      deliver('masha', '어머, 초대장이 이제야 왔네! 잔치 날 꿀케이크 잔뜩 구워 갈게.'),
      {
        when: { all: [BD_OPEN, { quest: 'bd1', state: 'none' }] },
        steps: [
          { line: '세상에, 들었어? 영주님 생신 잔치가 올해도 신기록이래. 이번엔 진짜 역대급이라고 또 예고를 하셨다지 뭐야.' },
          { line: '잔치에 온 사람들 모두한테 내 꿀케이크를 먹이려면… 꿀이 턱없이 모자라.' },
          { line: '딱 한 가지 방법이 있긴 한데…' },
          { line: '제가 도울게요. 어떤 방법인데요?', who: 'player' },
          { line: '(목소리를 낮추며) …깊은 숲에 꿀을 머금은 슬라임이 살아. 좀 께름칙하지만, 맛은 있을 거야.' },
          { line: '원소 슬라임 서식지 왼쪽 위로 올라가면 있대. 꿀 50개만 모아다 줘!' },
          { do: { quest: 'give', id: 'bd1' } },
        ],
      },
      { when: { quest: 'bd1', state: 'active' }, steps: [{ line: '꿀 50개, 부탁해! 원소 슬라임 서식지 왼쪽 위로 올라가면 꿀 슬라임이 있대.' }] },
      {
        when: { quest: 'bd1', state: 'ready' },
        steps: [
          { line: '어머, 벌써 다 모았어? 이 정도면 꿀케이크를 잔뜩 구울 수 있겠다!' },
          { line: '고마워. 이건 수고비야.' },
          { do: { quest: 'report', id: 'bd1' } },
        ],
      },
      { when: { quest: 'bd1', state: 'done' }, steps: [{ line: '잔치 날 꿀케이크 꼭 먹으러 와!' }] },
    ],
    guide: true,
  },
  // 영주의 집사 세바스찬: 초대장 배달 (bd3)
  sebastian: {
    name: '세바스찬',
    icon: '🎩',
    dialogue: [{ line: '영주님의 생신 잔치 준비로 영지 전체가 분주합니다. 저 역시 마찬가지고요.' }],
    talks: [
      // 1장 Q1: 까마귀단 습격 뒤 (2026-11-30)
      {
        when: { all: [C1_RAID_DONE, { quest: 'c1q1', state: 'none' }] },
        steps: [
          { line: '영주님께서는 지금 충격으로 성에 들어가셨으니, 왕립 경비대가 도착하기 전까지 영지 가도 쪽으로 도주한 잔당들이 흘리고 간 마을 사람들의 물건이라도 먼저 수습해야 할 것 같습니다.' },
          { line: '도난당한 물건이 있으시다면, 우선 [로스 경비대(마을 경비대)]의 파말 대장님께 말씀해 주시면 피해 장부에 기록해 두겠습니다. 학생분들께서도 혹시 잃어버리신 물건이 없는지 한번 확인해 보시겠습니까?' },
          { do: { quest: 'give', id: 'c1q1' } },
        ],
      },
      {
        when: { all: [{ quest: 'mg13', state: 'done' }, { level: { gte: 3 } }, { quest: 'bd3', state: 'none' }] },
        steps: [
          { line: '실례합니다. 저는 영주님을 모시는 집사, 세바스찬이라 합니다.' },
          { line: '생신 잔치 초대장은 진즉 보냈습니다만… 의문의 도적단에게 물자와 함께 통째로 약탈당하고 말았습니다.' },
          { line: '잔치가 코앞이라 이렇게 직접 돌고 있는데, 손이 모자라군요. 마을 분들께 초대장을 전해 주시겠습니까?' },
          { line: '대 장장이, 마샤 부인, 합창단 꼬마, 매점의 모리, 그리고 폭죽 장인. 이 다섯 분입니다.' },
          { do: { quest: 'give', id: 'bd3' } },
        ],
      },
      {
        when: { all: [{ quest: 'bd3', state: 'active' }, { not: { has: 'invitation' } }] },
        steps: [{ line: '초대장이 모자라십니까? 여분이 있으니 한 장 더 드리지요.' }, { do: { item: 'invitation', n: 1 } }],
      },
      { when: { quest: 'bd3', state: 'active' }, steps: [{ line: '대 장장이, 마샤 부인, 합창단 꼬마, 모리, 폭죽 장인. 잘 부탁드립니다.' }] },
      {
        when: { quest: 'bd3', state: 'ready' },
        steps: [{ line: '모두 전해 주셨군요. 덕분에 한시름 덜었습니다. 약소하지만 받아 주십시오.' }, { do: { quest: 'report', id: 'bd3' } }],
      },
      // 2026-12-04: 초대장 다음 [도움이 필요한 주민들] (받는 대사는 임시)
      {
        when: { all: [{ quest: 'bd3', state: 'done' }, { quest: 'bd_help', state: 'none' }, { flag: 'c1_raid', lt: 1 }] },
        steps: [{ line: '마을 분들이 잔치 준비로 곤란을 겪고 계십니다. 도와주시겠습니까?' }, { do: { quest: 'give', id: 'bd_help' } }],
      },
      {
        when: { quest: 'bd_help', state: 'ready' },
        steps: [
          { line: '영주님의 생일 잔치를 즐길 준비가 되셨습니까?' },
          { choices: [
            { label: '예', reply: [{ do: { quest: 'report', id: 'bd_help' } }, { cutscene: 'c1_raid' }] },
            { label: '아니오', reply: [] },
          ] },
        ],
      },
      { when: { quest: 'bd3', state: 'done' }, steps: [{ line: '잔치 날 뵙겠습니다. 그 도적단 일은… 저희도 알아보는 중입니다.' }] },
    ],
    guide: true,
  },
  // 합창단 꼬마: 날아간 악보 (bd4). 초대장을 받으면 열림
  choir_kid: {
    name: '합창단 꼬마',
    icon: '🎵',
    dialogue: [{ line: '……. (부끄러운 듯 고개를 돌린다)' }],
    talks: [
      { when: C1_RAID_DONE, steps: [{ line: '훌쩍... 축가 악보는 안 가져갔는데, 시커먼 아저씨들이 갑자기 소리를 질러서 너무 무서웠어요... 영주님 생일잔치가 엉망이 돼서 속상해요...' }] },
      deliver('choir_kid', '……초대장. 고, 고마워요.'),
      {
        when: { all: [BD_OPEN, { quest: 'bd4', state: 'none' }] },
        steps: [
          { line: '저, 저기… 잔치에서 노래하기로 했는데요…' },
          { line: '사람들 앞이 부끄러워서, 아무도 없는 밤에 가도에서 혼자 연습했어요.' },
          { line: '그랬더니 노랫소리를 듣고 들짐승들이 몰려와서… 가도를 점령해 버렸어요.' },
          { line: '그때 들짐승이 제 악보를 물고 가 버렸어요. 꼭 되찾아야 해요… 도와주실래요?' },
          { do: { quest: 'give', id: 'bd4' } },
        ],
      },
      { when: { quest: 'bd4', state: 'active' }, steps: [{ line: '악보는 영지 가도에 흩어져 있을 거예요… 다섯 장이에요.' }] },
      {
        when: { quest: 'bd4', state: 'ready' },
        steps: [{ line: '제 악보…! 정말 고마워요. 잔치 날, 꼭 들으러 와 주세요.' }, { do: { quest: 'report', id: 'bd4' } }],
      },
      { when: { quest: 'bd4', state: 'done' }, steps: [{ line: '라, 라라… (작게 연습 중이다)' }] },
    ],
    guide: true,
  },
  // 폭죽 장인: 폭죽은 처음이지? (bd_fw, 필수 아님·반복). 초대장을 받으면 열림
  firework_master: {
    name: '폭죽 장인',
    icon: '🎇',
    dialogue: [{ line: '이번 잔치 폭죽은 역대급이 될 거다. 두고 보라고!' }],
    talks: [
      // 1장 Q17: 되찾은 물건 돌려주기
      {
        when: { all: [{ quest: 'c1q17', state: 'active' }, { flag: 'c1_rt_fire', lt: 1 }, { has: 'elem_fire' }] },
        steps: [{ line: '하하, 원소 불꽃 재료도 무사히 돌아왔으니 영주님 생일잔치를 다시 열 때 밤하늘을 제대로 수놓을 수 있겠어!' }, { do: { item: 'elem_fire', n: -1 } }, { do: { flag: 'c1_rt_fire', set: 1 } }],
      },
      deliver('firework_master', '초대장? 당연히 가지. 내 폭죽이 없는 잔치는 잔치가 아니니까!'),
      {
        when: { all: [{ any: [BD_OPEN, C1_RAID_DONE] }, { quest: 'bd_fw', state: 'none' }] },
        steps: [
          { line: '이번에 내가 신기술을 개발했거든. 원소의 힘으로 하늘을 수놓는 거지!' },
          { line: '너한테도 특별히 보여 주마. 원소 구슬 10개만 가져와. 공짜로 만들어 줄 테니.' },
          { do: { quest: 'give', id: 'bd_fw' } },
        ],
      },
      // 한 번 끝낸 뒤로는 돈으로 삼 (2026-11-22). 나중에 제작 레시피도 팔 예정
      { when: { quest: 'bd_fw', state: 'done' }, steps: [{ choices: [{ label: '거래하기', reply: [{ open: 'npcShop' }] }] }] },
      { when: { quest: 'bd_fw', state: 'active' }, steps: [{ line: '원소 구슬 10개. 원소 슬라임들이 가끔 떨어뜨리지.' }] },
      {
        when: { quest: 'bd_fw', state: 'ready' },
        steps: [{ line: '좋아, 좋아! 자, 받아라. 하늘에 쏘아 올려 보면 내 실력을 알 거다.' }, { do: { quest: 'report', id: 'bd_fw' } }],
      },
    ],
  },
  // 떠돌이 상인 (학교 앞): 먼 지역에서 온 특별 상인. [거래하기] = 주화 상점 (items.ts 의 COIN_SHOP)
  wanderer: {
    name: '떠돌이 상인',
    icon: '🎒',
    // 2026-11-21 유저: 선택지 두 개, [누구세요?] 대사는 이스터에그
    dialogue: [{
      choices: [
        { label: '누구세요?', reply: [{ line: '감옥에서누가돌아왔게' }] },
        { label: '거래하기', reply: [{ open: 'coinShop' }] },
      ],
    }],
  },
  // 매점 모리 (특수 NPC): 초대장 받기만 대화, 나머지는 매점 창
  shop: {
    name: '모리',
    icon: '🛒',
    dialogue: [],
    talks: [
      deliver('shop', '초대장이요? 잔치 날엔 매점 문 닫고 놀러 가야겠네요!'),
      ...MORI_TALKS,
      // 까마귀단 습격 뒤 한 번만 (그다음은 매점 창)
      { when: { all: [C1_RAID_DONE, { flag: 'c1_mori', lt: 1 }] }, steps: [{ line: '으어엉... 내 마법입문서!' }, { do: { flag: 'c1_mori', set: 1 } }] },
    ],
  },
  // 대 장장이: 영주님 동상 (bd2). 줄 퀘스트·보고할 퀘스트가 없으면 대장간 창이 열림
  smith: {
    name: '대 장장이',
    icon: '🔨',
    dialogue: [],
    talks: [
      // 1장 Q17: 되찾은 물건 돌려주기
      {
        when: { all: [{ quest: 'c1q17', state: 'active' }, { flag: 'c1_rt_smith', lt: 1 }, { has: 'mini_statue' }] },
        steps: [{ line: '오오, 내 미니 동상들이 흠집 하나 없이 돌아왔구나! 게다가 영지 광산의 독점 계약도 해지돼서 오늘부터 다시 광부들이 일을 시작했네! 정말 고맙다, 꼬마 영웅들!', who: 'smith' }, { do: { item: 'mini_statue', n: -1 } }, { do: { flag: 'c1_rt_smith', set: 1 } }],
      },
      deliver('smith', '초대장? …동상 만드느라 바빠 죽겠는데. 뭐, 공짜 밥이면 가야지.', 'smith'),
      // 까마귀단 습격 뒤 한 번만 (그다음은 대장간 창)
      { when: { all: [C1_RAID_DONE, { flag: 'c1_smith', lt: 1 }] }, steps: [{ line: '젠장할, 내가 그 동상들을 어떻게 만들었는데...', who: 'smith' }, { do: { flag: 'c1_smith', set: 1 } }] },
      {
        when: { all: [BD_OPEN, { quest: 'bd2', state: 'none' }] },
        steps: [
          { line: '하… 영주님이 또 특별 의뢰를 하셨어. 잔치 때 모두한테 나눠 줄 본인 동상을, 그것도 작은 걸로 잔뜩.', who: 'smith' },
          { line: '귀찮아 죽겠는데… 보수가 워낙 두둑해서 말이야.', who: 'smith' },
          { line: '너, 심부름 좀 해 줄래? 쓸만한 고철 5개만 구해 와. 보수는 나눠 줄게. 용돈 삼아.', who: 'smith' },
          { do: { quest: 'give', id: 'bd2' } },
        ],
      },
      {
        when: { quest: 'bd2', state: 'ready' },
        steps: [
          { line: '오, 쓸만한 고철이네. 이 정도면 동상 몇 개는 뽑겠어.', who: 'smith' },
          { line: '약속한 보수다. 아껴 써라.', who: 'smith' },
          { do: { quest: 'report', id: 'bd2' } },
        ],
      },
    ],
  },
  // 기숙사 방 침대: 밤에 자면 다음으로 (검사·궁수: 동급생 마법사가 깨우러 옴 / 마법사: 소리에 깨서 동급생 검사를 깨우러 감)
  // 「모리의 서당개 프로젝트」: 기숙사 장롱 (그림은 배경 속, 안 보이는 NPC) · 강의실 빈자리 · 변장한 모리
  wardrobe: {
    name: '장롱', icon: '🚪', prop: 'bed',
    dialogue: [{ line: '(옷이 가지런히 걸려 있다.)', who: 'player' }],
    talks: (['M', 'F'] as const).map(g => ({
      when: { all: [{ quest: 'mori3', state: 'active' }, { flag: 'mori_uniform', lt: 1 }, { gender: g }] } as Cond,
      steps: [
        { line: '(여벌 교복을 찾았다.)', who: 'player' },
        { do: { item: 'uniform_top', n: 1 } },
        { do: { item: g === 'M' ? 'uniform_pants' : 'uniform_skirt', n: 1 } },
        { do: { flag: 'mori_uniform', set: 1 } },
      ] as DialogueStep[],
    })),
  },
  class_seat: {
    name: '빈자리', icon: '🪑', prop: 'bed',
    dialogue: [],
    talks: [{ when: MORI_ESCORT, steps: [{ cutscene: 'mori_class' }] }],
  },
  mori_d: { name: '모리', icon: '🛒', tint: 0x6a7aa8, hat: '#6b4526', dialogue: [{ line: '쉿, 나 지금 학생이야.' }] },
  bed: {
    name: '침대',
    icon: '🛏️',
    prop: 'bed',
    dialogue: [{ line: '(아직 잘 시간은 아니다.)', who: 'player' }],
    talks: [
      // 1장 Q10 저마다의 밤: 직업별 독백 (c1_scene) → 페이드
      { when: { quest: 'c1q10', state: 'ready' }, steps: [{ cutscene: 'c1_night' }] },
      {
        when: { all: [{ quest: 'mg4', state: 'ready' }, { time: 'night' }] },
        steps: [
          { line: '(잠이 든다…)', who: 'player' },
          { line: '일어나, 일어나 봐! 지금 그 소리가 또 들려!', who: 'mage_friend' },
          { line: '같이 가 보자. 지금이면 뭔가 찾을 수 있을지도 몰라!', who: 'mage_friend' },
          { do: { quest: 'report', id: 'mg4' } },
          { do: { quest: 'give', id: 'mg5' } },
        ],
      },
      {
        when: { all: [{ quest: 'mgm4', state: 'ready' }, { time: 'night' }] },
        steps: [
          { line: '(잠이 든다…)', who: 'player' },
          { line: '(……!)', who: 'player' },
          { line: '(또 그 소리다! 이번엔 확실히 들렸어.)', who: 'player' },
          { line: '(혼자 가기엔 좀 무서운데… 학교 홀에 있는 동급생 검사를 깨우자!)', who: 'player' },
          { do: { quest: 'report', id: 'mgm4' } },
          { do: { quest: 'give', id: 'mgm5' } },
        ],
      },
    ],
  },

  // ---- 메인스토리 1장 「까마귀의 둥지」 상부 (2026-11-30, 유저 시나리오 그대로) ----
  // 로스 경비대 리더 파말 (마을, 습격 때부터)
  pamal: {
    name: '파말',
    icon: '🛡️',
    dialogue: [{ line: '놓쳐버렸군...' }],
    talks: [
      // 1장 Q17: 물건을 다 돌려준 뒤 → 학교 홀로 (Q17-2)
      {
        when: { quest: 'c1q17', state: 'ready' },
        steps: [{ line: '다들 여기 있었구나! 왕립 경비대장님이 학교 홀에서 너희를 찾으신다. 나도 같이 가마.' }, { do: { quest: 'report', id: 'c1q17' } }, { do: { quest: 'give', id: 'c1q17b' } }],
      },
      // Q9: 광산의 진상 보고 → Q10 (내 머리 위 !)
      {
        when: { quest: 'c1q9', state: 'ready' },
        steps: [
          { line: '무사히 돌아왔구나! 방금 용병패 리암에게서 갇혀 있던 광부들을 무사히 구출해 인계받았다는 연락을 받았다. 그나저나 광산 안쪽에서는 대체 무슨 일이 벌어지고 있던 거냐?' },
          { line: '광산을 봉쇄한 건 뒷세계 상단인 검은 천칭 상회였습니다. 영주님 직인이 찍힌 계약서를 악용해 광부들을 내쫓고 감금한 채, 마력이 빠져나간 무색 원석을 조사하고 있었습니다.', who: 'cls:warrior' },
          { line: '게다가 통신 마도구로 엿들은 대화에 따르면, 원석에서 순수 마력을 강제로 빨아먹은 건 까마귀단이고, 그 뒤에는 고대 유물까지 얽혀 있대요!', who: 'cls:mage' },
          { line: '……까마귀단 리더 역시 그 광산을 자주 드나들었다는 광부들의 증언도 확보했습니다.', who: 'cls:archer' },
          { line: '……그렇군. 단순한 산적떼의 도둑질이 아니라 거대 상단과 고대 유물까지 얽힌 중대 사안이었단 말인가. 학생들끼리 무리하지 않고 이렇게 정확한 정보를 가져와 준 덕분에 큰 화를 면했다. 정말 수고 많았다.' },
          { line: '왕립 경비대 본대도 곧 당도할 테니, 당장 내일 경비대를 구성해서 광산에 직접 가보겠다. 오늘은 날도 저물었으니 너희는 어서 학교로 돌아가서 푹 쉬도록 해라.' },
          { do: { quest: 'report', id: 'c1q9' } },
        ],
      },
      // Q1: 피해 상황 보고 → 녹스 난입 컷신 (대화는 c1_scene)
      { when: { quest: 'c1q1', state: 'ready' }, steps: [{ cutscene: 'c1_nox' }] },
      // Q2: 도난품 보고 → 안개 늪지대 허가 (Q3 자동 수락)
      {
        when: { quest: 'c1q2', state: 'ready' },
        steps: [
          { line: '……이 녀석들, 시키지도 않은 위험한 추격을 감행하다니! 다치지 않았으니 다행이지만 다음부턴 무모하게 뛰어들지 마라. 그래도 덕분에 마을 사람들의 소중한 생계 물품들을 이렇게나 많이 되찾았군. 정말 고맙다.' },
          { line: '그런데 참 기이하군…… 값나가는 금붙이나 식기류는 가도 길바닥에 죄다 버리듯 흘려 놓고, 정작 일부 물건만 악착같이 챙겨 달아났으니 말이야. 무슨 속셈인지 도통 알 수가 없어.' },
          { line: '……무언가 기준이 있는 걸까.', who: 'cls:archer' },
          { line: '응! 나도 방금 그 생각 했어! 이거 봐, 값비싼 금반지나 은식기 같은 건 길바닥에 죄다 내팽개쳐 뒀잖아? 그런데 원소 불꽃, 마법 입문서, 그리고 방금 빼앗긴 부적까지…… 마력이 깃든 물건만 단 하나도 안 돌아왔어.', who: 'cls:mage', cls: ['warrior'] },
          { line: '응! 나도 방금 그 생각 했어! 이거 봐, 값비싼 금반지나 은식기 같은 건 길바닥에 죄다 내팽개쳐 뒀잖아? 그런데 원소 불꽃, 마법 입문서, 그리고 방금 빼앗긴 여행 일지까지…… 마력이 깃든 물건만 단 하나도 안 돌아왔어.', who: 'cls:mage', cls: ['mage'] },
          { line: '응! 나도 방금 그 생각 했어! 이거 봐, 값비싼 금반지나 은식기 같은 건 길바닥에 죄다 내팽개쳐 뒀잖아? 그런데 원소 불꽃, 마법 입문서, 그리고 방금 빼앗긴 목걸이까지…… 마력이 깃든 물건만 단 하나도 안 돌아왔어.', who: 'cls:mage', cls: ['archer'] },
          { line: '공방에서 훔쳐 간 것도 골렘의 \'순수 마력 결정체\'였지. 단순한 금품 목적의 범죄가 아니야.', who: 'cls:warrior' },
          { line: '아직 공기 중에 마력의 흐름이 남아있어! 가도 끝자락에서 남쪽 안개 늪지대 방면으로 이어지고 있어…… 지금 당장 추적해서 혼쭐을 내버리자!', who: 'cls:mage' },
          { line: '안 된다! 안개 늪지대는 짙은 독안개에 변이 몬스터까지 들끓는 위험 구역이다. 가도 순찰이라면 몰라도, 학생들끼리 늪지대에 들여보낼 순 없어.' },
          { line: '왕립 경비대가 올 때까지 기다리면 흔적이 전부 질 거예요. 제발 허락해주세요.', who: 'cls:warrior' },
          { line: '하지만 자네들은 영주님과 학교 교수님들께서 아끼시는 신입생들이야. 만약 늪지대에서 무슨 일이라도 생기면, 경비대장인 내가 무슨 면목으로 학교와 영주님을 뵙겠어!' },
          { line: '그, 그건 그렇지만…… 그래도 마력 흔적이 점점 옅어지고 있단 말이에요, 대장님!', who: 'cls:mage' },
          { line: '……죄송합니다, 대장님. 어른 말씀을 거역하려는 건 아닙니다. 위험한 곳이라는 것도 잘 알고 있어요.', who: 'cls:archer' },
          { line: '하지만 방금 빼앗긴 건 돈으로 다시 살 수 있는 물건이 아닙니다. 제 친구에게…… 둘도 없는 소중한 유품이자 약속이 담긴 물건이에요. 무모하게 싸우진 않겠습니다. 위험해지면 바로 물러날 테니, 부디 초입까지만이라도 흔적을 쫓게 허락해 주십시오.', who: 'cls:archer', cls: ['warrior', 'mage'] },
          { line: '하지만 방금 빼앗긴 목걸이는…… 제게 가족이나 다름없는 분들이 남겨 주신, 세상에서 하나뿐인 소중한 물건입니다. 무모하게 싸우진 않겠습니다. 위험해지면 바로 물러날 테니, 부디 초입까지만이라도 흔적을 쫓게 허락해 주십시오.', who: 'cls:archer', cls: ['archer'] },
          { line: '맞아요! 마력 흔적이 지워지기 전에 저희가 먼저 추적할 수 있게 남쪽 안개 늪지대 통행만 허가해 주세요, 대장님!', who: 'cls:mage' },
          { line: '좋다. 자네들의 눈빛을 보니 말린다고 들을 녀석들이 아니군. 마침 며칠 전 광부들 의뢰로 늪지대 초입을 살피던 소규모 용병패가 있을 테니 그쪽과 상황을 공유해 보도록 해. 나도 왕립 경비대가 도착하는 대로 뒤를 받치게 하겠다.' },
          { do: { quest: 'report', id: 'c1q2' } },
        ],
      },
    ],
  },
  // 은발의 까마귀단 도적 녹스 (Q1 컷신에만: 파말과 대화 중 왼쪽에서 들어와 소매치기)
  // 1장 중부 (2026-12-01): Q11 광산 출입구에서 물건 반환·동행 → 아지트 변장(Q12-1)·브람(Q12-2)·뒷길(Q13)
  nox: {
    name: '녹스', icon: '🐦‍⬛', tint: 0xd8d8e8, dialogue: [],
    talks: [
      // 「모리의 서당개 프로젝트」 2단계: 학교 홀에서 도강 조언
      {
        when: { all: [{ quest: 'mori1', state: 'done' }, { quest: 'mori2', state: 'none' }] },
        steps: [
          { line: '녹스, 물어볼 게 있어. 매점 모리가 학생인 척하고 수업에 몰래 들어가고 싶대.', who: 'player' },
          { line: '하, 도강이라. 마음에 드는데.' },
          { line: '티 안 나게 섞이는 핵심은 외형이야. 가발이랑 교복. 이 두 개면 아무도 몰라.' },
          { line: '내가 알려 줬다는 건 비밀이다.' },
          { do: { quest: 'give', id: 'mori2' } },
        ],
      },
      { when: { any: [{ quest: 'mori2', state: 'active' }, { quest: 'mori2', state: 'ready' }] }, steps: [{ line: '가발이랑 교복. 그거면 돼.' }] },
      // Q11: 긴 대화라 컷신으로 (그동안 몬스터가 가만히, 대화는 c1_scene 토막 c1_dl)
      { when: { quest: 'c1q11', state: 'ready' }, steps: [{ cutscene: 'c1_deal' }] },
      // Q12-1: 후드·유니폼을 둘 다 치장 칸에 끼고 말을 걸면
      {
        when: { all: [{ quest: 'c1q12a', state: 'active' }, CROW_DRESS_COND] },
        steps: [
          { line: '오, 그럴싸한데? 근데 표정이 너무 모범생 같잖아! 좀 불량하게 찡그려 봐!' },
          { line: '이, 이렇게 하면 무섭게 보여?! 크르릉!', who: 'cls:mage' },
          { line: "푸핫! 뭘 그르렁거려, 아기 고양이냐?! 그리고 여기선 말끝마다 무조건 '형님' 붙이는 거 잊지 마라. 내가 새로 데려온 신입 녀석들이라고 둘러댈 테니까." },
          { line: '……하아. 내 인생에 산적 신입 연기를 하는 날이 올 줄이야. 알겠어, 형님.', who: 'cls:archer' },
          { line: '이렇게 하면 되나. 형님.', who: 'cls:warrior' },
          { line: '오오, 검사는 눈빛이 워낙 살벌해서 합격점인데? 좋아, 들어가자!' },
          { do: { flag: 'c1_disguise', set: 1 } },
          { do: { quest: 'report', id: 'c1q12a' } },
          { do: { quest: 'give', id: 'c1q12b' } },
          ...C1_NOX_WHISPER,
        ],
      },
      { when: { quest: 'c1q12a', state: 'active' }, steps: [{ line: '자, 이거 입어. 까마귀단 후드랑 유니폼. 내 예비용이니까 냄새나도 참아라.' }] },
      { when: { quest: 'c1q12b', state: 'ready' }, steps: C1_NOX_WHISPER },
    ],
  },
  // ---- 1장 중부: 까마귀단 아지트 사람들 (2026-12-01) ----
  // 브람: 상자 위에 드러누워 카드 패를 돌리는 고참. 안쪽 창고 열쇠, 녹스의 소매치기 스승 → 야바위 (Q12-2)
  bram: {
    name: '브람', icon: '🃏', tint: 0x9a8a70, dialogue: [{ line: '……' }],
    talks: [{ when: { quest: 'c1q12b', state: 'ready' }, steps: [{ cutscene: 'c1_bram' }] }],
  },
  // 학교 앞 야바위 체험 브람 (2026-12-02 유저, 스토리와 상관없음). 야바위 하기 → 이기면 VICTORY, 지면 LOSE + HP −SHELL_LOSE_DMG
  bram_game: {
    name: '브람', icon: '🃏', tint: 0x9a8a70, dialogue: [{
      choices: [
        { label: '오랜만이네!', reply: [
          { line: '형이랑 놀고 싶었어? 자, 그럼 댈 준비 해.', gender: 'M' },
          { line: '오빠랑 놀고 싶었어? 자, 그럼 댈 준비 해.', gender: 'F' },
        ] },
        { label: '뭘 대라는 거야?', reply: [{ line: '알잖아~ 이마 대. 한 대 때려주게. (물론 내가 이겼을 때만^^)' }] },
        { label: '야바위 하기', reply: [{ open: 'shellGame' }] },
      ],
      // 대사를 듣고 나면 남은 선택지로 돌아옴
      loop: true,
    }],
  },
  // 엑스트라 단원 (말 걸면 한마디)
  crow_guard: { name: '까마귀단 단원', icon: '🐦‍⬛', tint: 0x4a4458, dialogue: [{ line: '신입이냐? 요즘 두목 기분 안 좋으니까 눈에 띄지 마라.' }] },
  crow_folded: { name: '까마귀단 단원', icon: '🐦‍⬛', tint: 0x5a4a5a, dialogue: [{ line: '잔치 때 털어 온 물건들? 두목이 죄다 어디론가 빼돌렸어. 우리 몫은 하나도 없고. 쳇.' }] },
  crow_grumble: { name: '까마귀단 단원', icon: '🐦‍⬛', tint: 0x4a4a50, dialogue: [{ line: '상회 놈들이랑 틀어졌다더라. 이제 광산 단물도 끝이지 뭐.' }] },
  crow_old: { name: '까마귀단 늙은 단원', icon: '🐦‍⬛', tint: 0x6a6460, dialogue: [{ line: '……예전 두목은 저런 눈빛이 아니었는데. 몇 달 전 그 순례자 계집이 다녀간 뒤로……. 쉿, 못 들은 걸로 해.' }] },
  crow_young: { name: '까마귀단 젊은 단원', icon: '🐦‍⬛', tint: 0x40485a, dialogue: [{ line: '녹스 도련님이 데려온 신입이라고? 도련님이 사람 데려온 건 처음 보네.' }] },
  // 1장을 끝낸 뒤 빈 아지트: 단원들이 떠나고 까마귀만 (조달자 자리도 까마귀, 같은 상점)
  hideout_crow: { name: '까마귀', icon: '🐦‍⬛', look: 'canyon_crow', scale: 0.7, dialogue: [{ line: '까악.' }] },
  crow_shop: { name: '까마귀', icon: '🐦‍⬛', look: 'canyon_crow', scale: 0.7, dialogue: [{ line: '까악.' }, { open: 'npcShop' }] },
  // ---- Q14 안쪽 창고 (컷신에만 말함) ----
  // 흑화 후 코르버스 (대사 화자만, 그림 corvus_after)
  corvus_dark: { name: '코르버스', icon: '🐦‍⬛', dialogue: [] },
  // 까마귀단 두목 코르버스 (녹스의 아버지). 싸울 때는 몬스터 corvus_x
  corvus: { name: '코르버스', icon: '🐦‍⬛', tint: 0x4a3a52, scale: 2, dialogue: [] },
  // 교단 「심연의 순례자」 여성 사제 베일. 그림자 속 목소리(veil_voice)로 먼저
  veil: { name: '베일', icon: '🕯️', tint: 0xf0ecf8, dialogue: [] },
  veil_voice: { name: '??? (여자의 목소리)', icon: '❔', dialogue: [] },
  // ---- 1장 하부 Q16 수문 관리소 (2026-12-01) ----
  sluice_lever: {
    name: '수문 레버', icon: '🕹️', prop: 'lever', dialogue: [],
    talks: [{ when: { all: [{ quest: 'c1q16', state: 'active' }, { flag: 'c1_sluice', lt: 1 }] }, steps: [{ line: '(레버를 당겼다.)', who: 'player' }, { do: { flag: 'c1_sluice', set: 1 } }] }],
  },
  // (진) 코르버스 목소리 (싸우는 건 몬스터 true_corvus)
  true_corvus_v: { name: '「(진) 코르버스」', icon: '🐦‍⬛', dialogue: [] },
  // 로스 경비대 병사 (2페이즈 협력·후일담 연출)
  guard_a1: { name: '로스 경비대', icon: '🛡️', tint: 0x8a9ab0, dialogue: [] },
  guard_a2: { name: '로스 경비대', icon: '🛡️', tint: 0x7a8aa0, dialogue: [] },
  // 왕립 경비대장 하웰 · 왕립 마법학회 감찰관 루시안 (Q16 끝 ~ Q17)
  howell: { name: '하웰', icon: '⚜️', tint: 0xb0a080, dialogue: [] },
  lucian: { name: '루시안', icon: '🧐', tint: 0xc8c8e0, dialogue: [] },
  // 검사의 쌍둥이 (검사로 할 때만 저수조 환기구 너머에 잠깐)
  twin: { name: '???', icon: '👤', tint: 0x3a3a48, dialogue: [] },
  // 조달자 (상인): 물건은 items.ts NPC_SHOPS
  crow_supplier: { name: '까마귀단 조달자', icon: '🎒', tint: 0x5a5040, dialogue: [{ line: '필요한 거 있으면 사 가. 출처는 묻지 말고.' }, { open: 'npcShop' }] },
  // 습격 컷신에만 나오는 사람들
  book_merchant: { name: '떠돌이 책 상인', icon: '📚', dialogue: [] },
  mori: {
    name: '모리', icon: '🛒', dialogue: [],
    talks: [{
      when: { all: [{ quest: 'c1q17', state: 'active' }, { flag: 'c1_rt_book', lt: 1 }, { has: 'mori_book' }] },
      // 서브 퀘스트 「모리의 도강 대작전」은 아직 없음 → 플래그만 (c1_mori_sub)
      steps: [
        { line: '으아앙, 내 소중한 마법입문서!! 정말 고마워! ……그런데 막상 펴 보니까 무슨 소리인지 하나도 모르겠네…… 에잇, 이럴 바엔 직접 강의실에 몰래 들어가서 수업을 들을 테야!' },
        { do: { item: 'mori_book', n: -1 } }, { do: { flag: 'c1_rt_book', set: 1 } }, { do: { flag: 'c1_mori_sub', set: 1 } },
      ],
    }],
  },
  crow1: crowGrunt(), crow2: crowGrunt(), crow3: crowGrunt(), crow4: crowGrunt(),
  // 장면 대화 (컷신 talk 로만 엶, 맵에 없음). 플래그 c1_rs = 습격 컷신 토막, c1_s = 녹스 컷신 토막
  c1_scene: {
    name: '',
    icon: '🏘️',
    dialogue: [],
    talks: [
      // ---- 습격: 잔치 당일 ----
      chunk('c1_rs', 0, [
        { line: '크흠, 마침 왕도에서 곧 열리는 300주년 봉인 기념제 때문에 고대 문헌 시세가 하늘을 찌르는데, 특별히 싸게 넘기는 겁니다. 마력이 은은하게 스며든 희귀 입문서라구요.', who: 'book_merchant' },
        { line: '헤헤, 이걸로 독학해서 나도 멋진 마법사가 될 거야!', who: 'mori' },
      ], C1_RAID_PENDING),
      chunk('c1_rs', 1, [
        { line: '에헴! 오늘 이렇게 성대한 잔치 자리에 모여 준 사랑하는 영지 주민 여러분, 진심으로 감사하오! 지난 한 해 여러분이 땀 흘려 일군 풍요로운 삶과 평화야말로 우리 가문의 가장 큰 자랑이라네!', who: 'lord' },
        { line: '그리고 무엇보다! 우리 가문이 되살린 명문 마법학교의 전도유망한 신입생들까지 오늘 주빈으로 함께해 주었으니, 이 영지의 앞날은 그야말로 찬란할 뿐이야! 자, 모두 잔을 높이 들고——', who: 'lord' },
      ], C1_RAID_PENDING),
      chunk('c1_rs', 2, [
        { line: '파티도 여기까지다!', who: 'crow1' },
        { line: '두목님의 명령이다, 마나 냄새 나는 물건은 모조리 쓸어 담아!', who: 'crow1' },
      ], C1_RAID_PENDING),
      chunk('c1_rs', 3, [
        { line: '뭐, 뭐야?! 도적단이다! 내 마법입문서에 손대지 마!', who: 'mori' },
        { line: '이 자식들이 감히 잔치판에 들이닥쳐?!', who: 'smith' },
        { line: '주민들은 뒤로 물러나십시오! 로스 경비대, 전원 방어 태세! 이놈들을 막아선다!', who: 'pamal' },
      ], C1_RAID_PENDING),
      // ---- Q1: 파말과 대화 중 녹스 난입 ----
      chunk('c1_s', 0, [
        { line: '학생, 무사해서 다행이군. 지금 마을 주민들의 도난 피해 내역을 장부에 정리하고 있는 중인데…… 혹시 자네도 도적단에게 도난당한 물건이 있나?', who: 'pamal' },
        { line: '아뇨, 저는 따로 도난당한 물건은 없어요.', who: 'player' },
      ], { quest: 'c1q1', state: 'ready' }),
      chunk('c1_s', 1, [
        { line: '어이쿠, 마을 분위기가 왜 이렇게 살벌한가 했더니 방금 한바탕 소동이 있었나 보네? 다들 표정이 아주 울상이잖아.', who: 'nox' },
        { line: '음? 못 보던 얼굴인데…… 아, 자네도 마법학교 신입생인가? 오늘 잔치에 초대받은 학생들이 여럿이라 미처 얼굴을 다 못 익혔군.', who: 'pamal' },
        { line: '아하하, 네, 뭐 그런 셈이죠! 마침 이 근처를 지나가던 길에 소란스럽길래 구경 좀 하러 왔습니다, 경비대장 아저씨.', who: 'nox' },
        { line: '그래, 다른 학생들처럼 다친 데가 없다니 다행이구나. 하필 영주님 생일잔치 날에 이런 변고가 생겨서 정신이 하나도 없네. 너희도 당분간은 가도 바깥으로 혼자 돌아다니지 말고 학교 울타리 안에 머물도록 해라.', who: 'pamal' },
        { line: '아이참, 걱정 마세요. 놈들이 워낙 날쌔서 어설프게 쫓아갔다간 코 베이기 십상일 텐데, 누가 겁 없이 쫓아가겠어요? 그죠?', who: 'nox' },
        { line: '(……우리 기수 중에 저런 얼굴은 없었던 것 같은데. 왠지 기척이 낯설어.)', who: 'player', cls: ['warrior'] },
        { line: '(어라? 입학식 때 신입생 명단에서 못 본 얼굴인데…… 저런 애가 있었나?)', who: 'player', cls: ['mage'] },
        { line: '(……신입생 명찰도 안 달고 있잖아. 저런 애가 있었나.)', who: 'player', cls: ['archer'] },
      ], { quest: 'c1q1', state: 'ready' }),
      chunk('c1_s', 2, [
        // 동급생 둘이 눈치챔
        { line: '잠깐만…… {이름}, 방금 저 녀석 손놀림 봤어?! 네 품속에서 뭔가 빼간 것 같은데!', who: 'cls:archer', cls: ['warrior'] },
        { line: '어?! 주머니 확인해 봐! 소중한 물건이 없어졌잖아!', who: 'cls:mage', cls: ['warrior'] },
        { line: '잠깐만…… {이름}, 방금 저 녀석 손놀림 봤어?! 네 가방 쪽에서 뭔가 빼간 것 같은데!', who: 'cls:archer', cls: ['mage'] },
        { line: '품속을 확인해 봐. 소중한 물건이 사라졌어.', who: 'cls:warrior', cls: ['mage'] },
        { line: '잠깐만…… {이름}, 방금 저 녀석 손놀림 봤어?! 네 품속에서 뭔가 빼간 것 같은데!', who: 'cls:mage', cls: ['archer'] },
        { line: '목 주변을 확인해 봐. 소중한 물건이 없어졌어.', who: 'cls:warrior', cls: ['archer'] },
        // 내 소중한 물건
        { line: '방금…… 도난당했어. 내 쌍둥이와 나눠 가진 부적이 없어……!', who: 'player', cls: ['warrior'] },
        { line: '방금…… 도난당했어요! 우리 부모님이 물려주신 여행 일지가 없어졌어요!', who: 'player', cls: ['mage'] },
        { line: '방금…… 도난당했어. 양부모님이 만들어 주신 목걸이가 없어……!', who: 'player', cls: ['archer'] },
      ], { quest: 'c1q1', state: 'ready' }),
      chunk('c1_s', 3, [
        { line: '하핫, 너희가 [까마귀단]을 잡을 수 있을 거 같아?♪ 잘 받아간다!', who: 'nox' },
      ], { quest: 'c1q1', state: 'ready' }),
      chunk('c1_s', 4, [
        { line: '저 좀도둑 녀석, 까마귀단 패거리였어!', who: 'cls:mage' },
        { line: '까마귀단……!', who: 'cls:warrior' },
        { line: '저 길은 영지 가도로 향하는 길이야. 까마귀단이 사라진 방향과 같아. 빨리 쫓아가자.', who: 'cls:archer' },
        { do: { flag: 'c1_stolen', set: 1 } },
        { do: { quest: 'report', id: 'c1q1' } },
        { do: { quest: 'give', id: 'c1q2' } },
      ], { quest: 'c1q1', state: 'ready' }),
      // ---- Q8: 마나폰을 쓰러뜨림 (readyScene c1_hacked) ----
      {
        when: { all: [{ quest: 'c1q8', state: 'ready' }, { flag: 'c1_hk', lt: 1 }] },
        steps: [
          { line: '우와앗, 진짜로 뚫렸어요! 역시 리암 씨 말대로 줘패니까 되네요!', who: 'cls:mage' },
          { line: '……정말 무식한 방법인데 반박할 수가 없네. 어서 확인해서 제련소 안쪽 상황을 살펴보자.', who: 'cls:archer' },
          { do: { flag: 'c1_hk', set: 1 } },
        ],
      },
      // ---- Q8: 원격 통신 훔쳐보기 (c1_remote, 토막 c1_rm) ----
      chunk('c1_rm', 0, [
        { line: '어때, 수나? 왕립 경비대 놈들 귀에 들어가기 전에 결론을 내야 하니까 서둘러 줘.', who: 'selena' },
        { line: '재촉하지 마세요, 지부장님. 마력 잔류 파동이 기이할 정도로 깔끔하게 잘려 나갔거든요. 고대 마법공학 문헌에서나 보던 \'강제 추출\' 패턴이랑 거의 일치하는데…… 방금 마지막 데이터 오차 검증까지 끝났습니다.', who: 'suna' },
        { line: '그래서? 자연 고갈인가, 아니면 누군가의 수작인가?', who: 'selena' },
        { line: '자연 고갈은 절대 아닙니다. 외부의 변이된 마력 핵이나 강제 추출 장치 같은 매개체로 원석 속 순수 마력만 기생충처럼 빨아먹은 껍데기예요.', who: 'suna' },
        { line: '……호오. 역시 내 감이 맞았군. 까마귀단 놈들이 원석 자체를 안 챙기고 단물만 쪽 빨아먹은 뒤 미련 없이 물러난 것도, 애초에 목적이 마력석 속 순수 마력뿐이었기 때문이었어.', who: 'selena' },
        { line: '상회 쪽에서도 그 도적단에게 넘겨받은 물건이 있다고 들었습니다만…… 그것도 같은 출처입니까?', who: 'suna' },
        { line: '흥, 거래 대가로 고대 유물 중 하나를 받아 챙기긴 했지. 문제라면 사용법조차 모르는 데다 완성품도 아닌 반쪽짜리라 당장은 아무 짝에도 쓸모가 없다는 거지만. 어쨌든 이 이상 놈들과 엮여서 왕국 눈밖에 날 필요는 없겠군.', who: 'selena' },
      ], { quest: 'c1q8', state: 'ready' }),
      chunk('c1_rm', 1, [
        { line: '방금 들으셨어요?! 원석 마력을 강제로 빨아먹은 건 까마귀단이고, 상회 쪽은 대가로 고대 유물까지 받았대요!', who: 'cls:mage' },
        { line: '……그리고 그 까마귀단 놈들은 이미 마력만 빨아먹고 이 광산에서 물러났다는 소리군.', who: 'cls:archer' },
        { line: '……그래. 우리가 여기 온 건 물건을 훔쳐 간 녹스와 까마귀단을 쫓기 위해서였지. 저 안쪽에 남은 건 상회 녀석들뿐이니, 지금 당장 우리가 덮칠 이유는 없어.', who: 'cls:warrior' },
        { line: '맞아, 아주 냉정한 판단이야. 저 화면에 비친 여자…… 뒷세계에서도 악명 높은 거대 상단 「검은 천칭 상회」의 지부장 셀레나야. 게다가 등 뒤에 서 있던 철갑 덩치 봤지? 상회에서도 손꼽히는 호위대장 가론인데, 현상금만 해도 어마어마한 실력자라 너희가 지금 정면으로 맞붙을 상대가 아니야.', who: 'liam' },
        { line: '거기다 나도 이놈의 마나 멀미 때문에 한계고, 무엇보다 중층에 대피시켜 둔 광부 아저씨들부터 어서 바깥으로 안전하게 모시고 나가야 하잖아. 광산 안에 까마귀단도 없는 마당에 더 깊숙이 내려갈 필요는 없어.', who: 'liam' },
        { line: '……리암 씨 말이 맞아. 목적이던 진상 파악은 끝났으니, 여기서 더 움직이는 건 무의미해.', who: 'cls:archer' },
        { line: '그래, 지금은 일단 복귀해서 로스 경비대(파말 대장)에게 우리가 알아낸 사실을 전부 전하자! 나는 중층 광부 아저씨들을 모시고 바깥 쪽으로 안전하게 인계해 둘게. 너희도 어서 영지 마을로 돌아가서 파말 대장한테 보고해!', who: 'liam' },
        { line: '네! 리암 씨도 조심해서 올라가세요!', who: 'cls:mage' },
        { do: { quest: 'report', id: 'c1q8' } },
      ], { quest: 'c1q8', state: 'ready' }),
      // ---- 1장 중부 Q11: 녹스의 거래 제안 (c1_deal, 토막 c1_dl) ----
      chunk('c1_dl', 0, speaker(C1_NOX_DEAL, 'nox'), { quest: 'c1q11', state: 'ready' }),
      // ---- 1장 중부 Q12-1: 아지트 외곽 입구 (c1_gate, 토막 c1_gt) ----
      chunk('c1_gt', 0, [
        { line: '잠깐 스톱! 너희 그 멀쩡한 교복 그대로 들어갈 셈이야? 잔치 습격 때 너희 얼굴 본 놈들도 있을 텐데!', who: 'nox' },
        { line: '자, 이거 입어. 까마귀단 후드랑 유니폼. 내 예비용이니까 냄새나도 참아라.', who: 'nox' },
        { do: { quest: 'give', id: 'c1q12a' } },
      ], { all: [{ quest: 'c1q11', state: 'done' }, { quest: 'c1q12a', state: 'none' }] }),
      // ---- Q12-2: 브람의 야바위 (c1_bram, 토막 c1_br · 결과 c1_shell 1 맞힘 / 2 틀림) ----
      chunk('c1_br', 0, [
        { line: '……못 보던 얼굴들이네. 녹스가 데려온 신입?', who: 'bram' },
        { line: '네, 넵! 신입입니다, 형님!', who: 'cls:mage' },
        { line: '형님이래. 좋아, 신입이면 신고식은 해야지. 이걸로 하자.', who: 'bram' },
        { line: '돌멩이 든 컵 맞히면 통과. 쉽지?', who: 'bram' },
      ], { quest: 'c1q12b', state: 'ready' }),
      chunk('c1_br', 1, [
        { line: '……호오? 이걸 맞혀? 녹스 이 자식, 물건 하나 제대로 물어 왔네.', who: 'bram' },
      ], { all: [{ quest: 'c1q12b', state: 'ready' }, { flag: 'c1_shell', eq: 1 }] }),
      chunk('c1_br', 1, [
        { line: '줘야지?', who: 'bram' },
        {
          choices: ['1골드를 내민다', '10골드를 내민다', '1000골드를 내민다'].map(label => ({ label, reply: [
            { line: '……내가 신입 대원 돈 털어먹는 사람으로 보여? 손목을 달라고. 한 대 때리게.', who: 'bram' },
            { line: '짝——!' },
            { line: '……윽.', who: 'player' },
          ] })),
        },
      ], { quest: 'c1q12b', state: 'ready' }),
      chunk('c1_br', 2, [
        { line: '……어이, 도련님. 그 손재주 누가 가르쳐 줬는지 잊지 마라. 다치지나 말고.', who: 'bram' },
      ], { quest: 'c1q12b', state: 'ready' }),
      chunk('c1_br', 3, [
        { line: '바, 방금 들킨 거 아니야?!', who: 'cls:mage' },
        { line: '……저 형은 괜찮아. 내 소매치기 스승이거든. 빙고, 열쇠 손에 넣었다. 복도 쪽은 경비가 삼엄하니까, 내가 아는 아지트 뒷길로 돌아서 안쪽 창고로 가자!', who: 'nox' },
        { do: { item: 'storage_key', n: 1 } },
        { do: { quest: 'report', id: 'c1q12b' } },
        { do: { quest: 'give', id: 'c1q13' } },
      ], { quest: 'c1q12b', state: 'ready' }),
      // ---- Q13: 아지트 뒷길 (c1_back, 토막 c1_bk) ----
      chunk('c1_bk', 0, [
        { line: '어라…… 원래 여기로 지나갈 수 있었는데. 언제 막아 놨지?', who: 'nox' },
        { line: '돌아가면 보초한테 걸려.', who: 'cls:warrior' },
      ], { quest: 'c1q13', state: 'active' }),
      chunk('c1_bk', 1, [
        { line: '히익?! 들킨 거야?!', who: 'cls:mage' },
        { line: '……아무도 없어. 적이었으면 우리를 쐈겠지.', who: 'cls:archer' },
        { line: '……숲 냄새가 나.', who: 'cls:archer' },
        { line: '누군진 몰라도 고맙네! 저 구멍이면 창고 바로 옆이야.', who: 'nox' },
        { do: { flag: 'c1_hole', set: 1 } },
        { do: { quest: 'report', id: 'c1q13' } },
      ], { quest: 'c1q13', state: 'active' }),
      // ---- Q14: 안쪽 창고, 싸우기 전 (c1_store, 토막 c1_sc) ----
      chunk('c1_sc', 0, [
        { line: '……아버지.', who: 'nox' },
        { line: '녹스? ……뒤에 그 꼬맹이들은 뭐냐. 신입이라더니, 냄새가 다르군.', who: 'corvus' },
        { line: '아버지, 그 결정체 내려놔요. 그걸 몸에 넣으면 아버지는 아버지가 아니게 돼요.', who: 'nox' },
        { line: '……상회 놈들이 등을 돌렸다. 이제 우리 같은 놈들을 누가 상대해 주겠냐. 힘이 있어야 해. 이게 있으면 다신 아무한테도 얕보이지 않아.', who: 'corvus' },
        { line: '예전 아버지는 그런 거 신경 안 썼잖아요! 갈 데 없는 사람들 거둬서 밥 먹이던 게 아버지였잖아!', who: 'nox' },
        { line: '……오지 마라, 녹스.', who: 'corvus' },
        { line: '안 가요. 대신 그거 저한테 줘요.', who: 'nox' },
      ], { quest: 'c1q14', state: 'active' }),
      chunk('c1_sc', 1, [
        { line: '……어머나. 아드님이 당신의 힘을 빼앗으려 하네요, 코르버스 씨. 지금 놓치면 두 번 다시 기회는 없을 텐데.', who: 'veil_voice' },
        { line: '닥쳐…… 닥쳐……! 이건 내 거다……!', who: 'corvus_dark' },
      ], { quest: 'c1q14', state: 'active' }),
      chunk('c1_sc', 2, [
        { line: '아버지!!', who: 'nox' },
        { line: '비켜라, 녹스! 네놈도…… 그 애송이들도…… 내 앞길을 막는 놈은 전부……!!', who: 'corvus_dark' },
        { line: '……저 검은 기운, 보통 마력이 아니야. 조심해!', who: 'cls:warrior' },
        { line: '(……이 느낌. 입학식 날 훈련실 인형에서 흘러나오던 것과 똑같아.)', who: 'player', cls: ['warrior'] },
      ], { quest: 'c1q14', state: 'active' }),
      // ---- Q14: 코르버스를 쓰러뜨린 뒤 (c1_store_end, 토막 c1_se) ----
      chunk('c1_se', 0, [
        { line: '크윽…… 이, 이럴 리가 없는데…… 아직…… 덜 섞여서……!', who: 'corvus_dark' },
      ], { quest: 'c1q14', state: 'ready' }),
      chunk('c1_se', 1, [
        { line: '녹스! 방금 그 소리 뭐야?! ……두목?!', who: 'bram' },
        { line: '두, 두목…… 그 몰골은 대체…….', who: 'crow_old' },
        { line: '형, 아버지 좀 말려 줘! 결정체를 몸에 넣으려고 해!', who: 'nox' },
        { line: '두목. 나요, 브람. ……그거 내려놓읍시다. 요 몇 달 두목 이상해진 거, 다들 알면서 말 못 했어. 이제 그만해요.', who: 'bram' },
        { line: '상회 놈들 없어도 돼요, 두목! 예전처럼 우리끼리 하면 되잖아!', who: 'crow_folded' },
        { line: '두목…… 도련님 우는 거 처음 봐요. 제발요.', who: 'crow_young' },
        { line: '……너희…… 나는…… 나는…….', who: 'corvus_dark' },
      ], { quest: 'c1q14', state: 'ready' }),
      chunk('c1_se', 2, [
        { line: '어머나, 감동적인 장면이네요. 하지만 곤란해요. 그릇이 아직 덜 익었는데, 여기서 식어 버리면 안 되거든요.', who: 'veil' },
        { line: '……아까 그 목소리. 너였구나.', who: 'cls:archer' },
        { line: '그저 길을 잃은 어린 양에게 작은 선물을 건네준 지나가던 순례자일 뿐이에요. 자, 코르버스 씨. 진짜 무대는 따로 마련해 두었답니다.', who: 'veil' },
      ], { quest: 'c1q14', state: 'ready' }),
      chunk('c1_se', 3, [
        { line: '아버지한테서 손 떼!!', who: 'nox' },
      ], { quest: 'c1q14', state: 'ready' }),
      chunk('c1_se', 4, [
        { line: '녹스!!', who: 'bram' },
        { line: '……아버지……!', who: 'nox' },
        { line: '…………힘…… 힘이…… 필요해…….', who: 'corvus_dark' },
      ], { quest: 'c1q14', state: 'ready' }),
      chunk('c1_se', 5, [
        { line: '저, 저건 공간 왜곡 파동?! 고대 유물을 강제로 깨뜨려서 차원문을 열었어!', who: 'cls:mage' },
      ], { quest: 'c1q14', state: 'ready' }),
      chunk('c1_se', 6, [
        { line: '그럼, 진짜 축제의 막이 오르는 곳에서 다시 뵙죠. 후후…….', who: 'veil' },
      ], { quest: 'c1q14', state: 'ready' }),
      chunk('c1_se', 7, [
        { line: '녹스! 괜찮아?!', who: 'cls:mage' },
        { line: '……괜찮아. ……아버지가 날 봤는데, 날 못 알아봤어.', who: 'nox' },
        { line: '……그 여자. 저번에 아지트에 왔던 순례자야. 그날부터 두목이 이상해졌어.', who: 'bram' },
        { line: '……생각해, 생각해……. 아버지가 결정체를 완전히 삼키려면 남들 눈에 안 띄고, 마력을 모아 둘 수 있는 곳이 필요해.', who: 'nox' },
        { line: '……수문 관리소. 붉은 바람 협곡 너머 버려진 옛 수문 관리소야! 예전에 경비대한테 쫓길 때 아버지가 날 데리고 숨었던 곳이야. 지하에 커다란 저수조가 있어.', who: 'nox' },
        { line: '……처음엔 결정체만 뺏으면 된다고 했지. 미안, 그건 이제 안 될 것 같아. 이제는 진짜 위험해. 너희가 다칠 수도 있어.', who: 'nox' },
        { line: '그래도…… 제발 도와줘. 나 혼자서는 아버지를 못 멈춰.', who: 'nox' },
        { line: '……배후에 교단 같은 조직까지 얽혀 있었어. 이제 단순한 도난 사건이 아니야. 여기서 빠질 생각 없어.', who: 'cls:warrior' },
        { line: '당연하지! 여기까지 왔는데 어떻게 돌아가!', who: 'cls:mage' },
        { line: '……네 아버지를 살려서 멈추는 거, 끝까지 같이 하자.', who: 'cls:archer' },
        { line: '협곡 지름길, 내가 가르쳐 준 거 기억하지? 아지트에 남은 두목 패거리는 우리가 붙잡아 둔다. 뒤는 신경 끄고 가, 꼬맹이.', who: 'bram' },
        { line: '……머리 만지지 마. ……고마워, 형. 가자! 붉은 바람 협곡 지름길로 가면 수문 관리소까지 제일 빨라!', who: 'nox' },
        { do: { quest: 'report', id: 'c1q14' } },
      ], { quest: 'c1q14', state: 'ready' }),
      // ---- 1장 하부 Q15: 붉은 바람 협곡 (c1_canyon 토막 c1_cy, c1_graven 토막 c1_gv, c1_graven_end 토막 c1_ge) ----
      chunk('c1_cy', 0, [
        { line: '……바람이 꽤 거칠군. 위쪽 절벽에서 까마귀 떼가 노리고 있어. 눈빛이 이상해. 경계하면서 이동하자.', who: 'cls:archer' },
        { line: '……아지트에서 키우던 놈들이야. 원래 사람 잘 따르는 녀석들인데.', who: 'nox' },
        { line: '저 건너편 폐허 감시초소만 지나면 바로 버려진 옛 수문 관리소야! 다들 조금만 더 힘내!', who: 'nox' },
      ], { quest: 'c1q15', state: 'active' }),
      chunk('c1_gv', 0, [
        { line: '……그레이븐? 저거, 아버지 까마귀야. 까마귀단 깃발에 그려진 그 녀석……. 내 손바닥만 할 때부터 아버지 어깨에 앉아 있었는데…….', who: 'nox' },
        { line: '엄청난 마기 파동이야! 코르버스한테서 번진 기운에 같이 물든 것 같아!', who: 'cls:mage' },
        { line: '……이대로 두면 저 녀석도 끝까지 괴물로 남겠지.', who: 'cls:archer' },
        { line: '기절시켜서 저 기운부터 빼낸다. 여기서 시간 끌 수 없어!', who: 'cls:warrior' },
      ], { quest: 'c1q15', state: 'active' }),
      chunk('c1_ge', 0, [
        { line: '……아버지도, 저렇게 돌려놓을 수 있겠지.', who: 'nox' },
        { line: '저기 아래가 수문 관리소야. 가자.', who: 'nox' },
        { do: { quest: 'report', id: 'c1q15' } },
      ], { quest: 'c1q15', state: 'ready' }),
      // ---- 1장 하부 Q16: 수문 관리소 (c1_sluice1 토막 c1_s1, c1_sluice2 토막 c1_s2) ----
      chunk('c1_s1', 0, [
        { line: '……지하 저수조로 내려가는 철문이 잠겨 있네. 저기 녹슨 톱니바퀴랑 수문 레버를 돌리면 수위가 빠지면서 길이 열릴 거야.', who: 'cls:archer' },
        { do: { flag: 'c1_s1f', set: 1 } },
      ], { quest: 'c1q16', state: 'active' }),
      chunk('c1_s2', 0, [
        { line: '어엇, 저기 구석 나무 상자들 좀 봐! 대 장장이 아저씨의 미니 동상, 모리의 마법 입문서, 그리고 원소 불꽃까지 전부 여기 모여 있어!', who: 'cls:mage' },
        { line: '여긴 원래 우리 비상용 장물 창고야. 아버지가 마력 깃든 물건은 아지트가 아니라 여기다 따로 모아 뒀거든. ……처음부터 여기서 뭘 할 생각이었던 거야.', who: 'nox' },
        { line: '일단 회수할 수 있는 물건부터 챙겨! 이제 진짜 마지막 계단 아래…… 지하 배수 저수조에 아버지가 있어!', who: 'nox' },
        { do: { flag: 'c1_s2f', set: 1 } },
      ], { quest: 'c1q16', state: 'active' }),
      // ---- Q16: 저수조 결전 (c1_true 토막 c1_tc, 2페이즈 c1_true_p2 토막 c1_p2) ----
      chunk('c1_tc', 0, [
        { line: '아버지……! 정신 차려요! 이미 사람의 모습이 아니잖아요!', who: 'nox' },
        { line: '크오오오…… 힘이다…… 이 힘만 있으면…… 전부 집어삼켜 주마……!!', who: 'true_corvus_v' },
        { line: '저 기계…… 결정체 마력을 억지로 몸에 밀어 넣고 있어! 저것부터 멈춰야 해!', who: 'cls:mage' },
        { line: '제정신이 아니야. 더 폭주하기 전에 쓰러뜨려서 멈춘다!', who: 'cls:warrior' },
        { line: '……죽이지는 마. 부탁이야.', who: 'nox' },
        { line: '알아. 살려서 멈추기로 했잖아.', who: 'cls:archer' },
      ], { quest: 'c1q16', state: 'active' }),
      chunk('c1_p2', 0, [
        { line: '아버지! 기억 안 나요?! 갈 데 없던 놈들 거둬서 같이 밥 먹던 거! 이게 아버지가 원하던 거예요?!', who: 'nox' },
        { line: '……녹……스……. 크, 크아아아아!!', who: 'true_corvus_v' },
        { line: '방금 멈칫했어! 아직 안에 남아 있어, 그 사람!', who: 'cls:mage' },
      ], { quest: 'c1q16', state: 'active' }),
      // 협력 (대사 임시, 2026-12-01: 브람이 파말에게 자수하고 지원을 요청해 같이 옴)
      chunk('c1_p2', 1, [
        { line: '로스 경비대다! 학생들, 엄호하마! 궁수대, 사격 준비!', who: 'pamal' },
        { line: '두목은 우리가 멈춘다. 꼬맹이들, 저 기계 전선은 우리가 맡을게!', who: 'bram' },
        { line: '형……!', who: 'nox' },
      ], { quest: 'c1q16', state: 'active' }),
      // ---- Q16: 이긴 뒤 (c1_true_end 토막 c1_te, 검사 c1_tw, 직업별 c1_tb) ----
      chunk('c1_te', 0, [
        { line: '아버지! 정신 드세요?!', who: 'nox' },
        { line: '……녹스……냐…… 내가…… 무슨 짓을…….', who: 'corvus_dark' },
      ], { quest: 'c1q16', state: 'ready' }),
      chunk('c1_tw', 0, [
        { line: '(……방금 그게, 내 안으로……? 몸이 뜨거워…….)', who: 'player' },
      ], { all: [{ quest: 'c1q16', state: 'ready' }, { cls: 'warrior' }] }),
      chunk('c1_te', 1, [
        { line: '훌륭해요, 정말 훌륭한 연극이었어요. 미완성 그릇은 부서졌지만…… 덕분에 씨앗은 한층 더 깊고 선명한 깨달음을 얻었답니다.', who: 'veil' },
        { line: '베일……! 거기 서라!', who: 'cls:warrior' },
        { line: '조급해하지 마세요. 곧 왕도에서 열리는 300주년 봉인 의식의 날…… 대륙 전체가 진정한 밤을 맞이할 테니까요. 그럼, 다시 만날 날을 기다리죠.', who: 'veil' },
      ], { quest: 'c1q16', state: 'ready' }),
      chunk('c1_te', 2, [
        { line: '전원 무기 내려놓아라! 왕립 경비대다! ……상황은 이미 종료된 모양이군.', who: 'howell' },
        { line: '……공간 균열 흔적에 고대 증폭 장치라. 결정체 도난 건으로 균열 파동을 쫓아왔더니, 학생들이 먼저 와 있을 줄이야.', who: 'lucian' },
        { line: '무사해서 정말 다행이구나, 얘들아! 뒤처리는 우리와 경비대에게 맡기거라.', who: 'prof_magic' },
      ], { quest: 'c1q16', state: 'ready' }),
      chunk('c1_te', 3, [
        { line: '……이상하군. 방금까지 여기서 아주 짙은 반응이 있었는데. 흔적이 통째로 사라졌어.', who: 'lucian', cls: ['warrior'] },
        { line: '(…….)', who: 'player', cls: ['warrior'] },
        { line: '(어……? 이 마력의 감각, 처음 느끼는 건데 어쩐지 너무 그리워……!)', who: 'player', cls: ['mage'] },
        { line: '……어디에도 온전히 속하지 못한다는 기분, 나도 조금은 알아. 그래도 네 아버지는 살아남았잖아. 이제부터 다시 시작하면 돼.', who: 'player', cls: ['archer'] },
        { line: '……고맙다, 친구. 이 빚은 꼭 갚을게.', who: 'nox', cls: ['archer'] },
        { do: { quest: 'report', id: 'c1q16' } },
      ], { quest: 'c1q16', state: 'ready' }),
      // ---- 1장 Q17: 학교 홀 (c1_hall 토막 c1_hl) → 엔딩 잔치 (토막 c1_ed) ----
      chunk('c1_hl', 0, [
        { line: '두목 코르버스는 마력이 소진된 빈사 상태로 왕립 감옥에 압송했다. 그리고 이 녀석, 녹스는 도적단 소속이었으나 이번 사건 해결에 결정적인 공을 세웠고…… 무엇보다 자네들이 보증을 섰더군.', who: 'howell' },
        { line: '아지트에 남아 있던 단원들도 고참 브람이라는 자가 직접 데리고 자수해 왔다. 당분간 광산 복구 노역으로 죗값을 치르게 될 거다.', who: 'howell' },
        { line: '크흠, 당분간 이 학교와 영지 근처에서 보호 관찰 신세로 지내게 됐어. 감시할 일 있으면 언제든 부르라고, 파트너들.', who: 'nox' },
        { line: '학생 신분으로 큰일을 해냈다. 왕국을 대신해 감사하지.', who: 'howell' },
        { line: '이번 일은 학회에도 보고가 올라갈 거다. 교단 사제와 직접 마주친 건 너희뿐이니까…… 앞으로도 몸에 이상한 변화가 있으면 숨기지 말고 학회로 알려 주도록. 너희 안전을 위해서다.', who: 'lucian' },
        { line: '……칭찬이라기엔, 좀 감시당하는 기분인데.', who: 'cls:archer' },
        { line: '그리고 교단 사제가 남긴 말이 마음에 걸린다. 곧 왕도에서 300주년 봉인 의식이 거행될 예정인데…… 최근 대륙 각지의 봉인 에너지원들이 심상치 않게 흔들리고 있어.', who: 'lucian' },
        { line: '우리 경비대와 학회도 곧 왕도로 복귀해 의식 경비를 강화할 예정이다. 자네들도 실력을 더 갈고닦아 두어라. ……머지않아 다시 보게 될 테니.', who: 'howell' },
      ], { quest: 'c1q17b', state: 'ready' }),
      chunk('c1_hl', 1, [
        { line: '흠흠, 왕국 분들은 말씀이 딱딱해서 원. ……자, 이건 영주님과 우리 로스 경비대가 드리는 거다.', who: 'pamal' },
        { line: '「로스 영지 협력자 증표」. 이걸 가진 사람은 영지 어디든 경비대와 같은 대우를 받는다. 영주님께서 직접 이름을 새기셨지. 너희는 이제 우리 영지의 은인이다!', who: 'pamal' },
        { do: { quest: 'report', id: 'c1q17b' } },
        { line: '교단 놈들의 계획, 반드시 우리가 막아내야 해.', who: 'cls:warrior' },
        { line: '응! 우선 각자 부족한 실력부터 더 키우고, 언제든 왕도로 떠날 수 있게 준비하자!', who: 'cls:mage' },
        { line: '……이제부터가 진짜 시작이네.', who: 'cls:archer' },
      ], { quest: 'c1q17b', state: 'ready' }),
      chunk('c1_ed', 0, [
        { line: '자, 자! 오늘은 미뤄졌던 영주님 생일잔치다! 경비대도 오늘만큼은 마음껏 먹어라!', who: 'pamal' },
        { line: '허허, 동상 하나에 흠집 하나 없지! 우리 꼬마 영웅들 덕분이야.', who: 'smith' },
      ], { flag: 'c1_party', eq: 1 }),
      chunk('c1_ed', 1, [
        { line: '으음~ 역시 잔치는 먹는 게 최고야!', who: 'mori' },
      ], { flag: 'c1_party', eq: 1 }),
      chunk('c1_ed', 2, [
        { line: '녹스! 거기서 뭐 해? 이리 와!', who: 'cls:mage' },
        { line: '……내가 털어 간 잔치에 내가 와 있어도 되나 몰라.', who: 'nox' },
        { line: '……돌려놨잖아. 그걸로 됐어.', who: 'cls:archer' },
        { line: '먹어. 빚은 천천히 갚고.', who: 'cls:warrior' },
        { line: '……쳇. 고맙다.', who: 'nox' },
        { line: '자, 다들 하늘 봐! 이번엔 진짜다!', who: 'firework_master' },
      ], { flag: 'c1_party', eq: 1 }),
      chunk('c1_ed', 3, [
        { line: '우와아……!', who: 'cls:mage' },
      ], { flag: 'c1_party', eq: 1 }),
      // ---- Q10: 저마다의 밤 (기숙사 침대, c1_night) ----
      {
        when: { quest: 'c1q10', state: 'ready' },
        steps: [
          { line: '(……손이 미세하게 떨리고 식은땀이 나네. 오늘 광산에서 너무 무리해서 몸살이라도 난 건가.)', who: 'player', cls: ['warrior'] },
          { line: '(……어릴 땐 이렇게 열이 나거나 몸이 아플 때마다, 항상 곁에 앉아서 차가운 물수건을 갈아주며 밤새 챙겨줬었는데.)', who: 'player', cls: ['warrior'] },
          { line: '(……나 혼자만 마법학교에 합격해 입학하게 되었다고 말했던 그날…… 언제나 따뜻하게 날 바라봐 주던 그 눈빛이, 순식간에 차가운 원망과 거리감으로 변했었지.)', who: 'player', cls: ['warrior'] },
          { line: '(고향에 남은 가족들은 지금쯤 잘 지내고 있을까…… 미안해, 정말 미안하다…….)', who: 'player', cls: ['warrior'] },
          { line: '(……적어도 내게 건네줬던 그 가족의 부적만큼은, 무슨 일이 있어도 내 손으로 반드시 되찾아야 해.)', who: 'player', cls: ['warrior'] },
          { line: '(후아…… 온몸이 뻐근하고 피곤하긴 한데, 가슴속 두근거림이 가시질 않네! 책으로만 보던 사건을 직접 파헤치는 건 역시 최고야!)', who: 'player', cls: ['mage'] },
          { line: '(특히 검사랑 궁수…… 입학한 지 며칠 되지도 않았는데, 묵묵히 앞장서 주는 검사랑 빈틈을 메워 주는 궁수랑 같이 있으면 오래전부터 함께해 온 친구처럼 정말 편하단 말이지.)', who: 'player', cls: ['mage'] },
          { line: '(그나저나 광산 폐기 구역에서 느꼈던 그 기묘한 마력 파동…… 마력석으로 가득해서 자칫하면 마나 멀미로 위험할 수 있는 곳이었는데도, 난 왜 그렇게 심장이 뛰었을까? 그 짙은 마력의 원리랑 원석의 비밀, 언젠가 꼭 내 눈으로 직접 확인해 보고 싶어!)', who: 'player', cls: ['mage'] },
          { line: '(그 전에 먼저 은발 도적에게 빼앗긴 부모님의 여행 일지부터 꼭 되찾아 와야지! 내일은 꼭 단서를 잡을 거야!)', who: 'player', cls: ['mage'] },
          { line: '(……영지 마을 습격, 순수 마력만 빨려 나간 무색 원석, 그리고 상회가 받아 챙겼다는 고대 유물까지. 단순한 산적패인 까마귀단과 거대 상단인 검은 천칭 상회가 그저 평범한 거래 관계로만 얽혀 있을 것 같진 않아.)', who: 'player', cls: ['archer'] },
          { line: '(……그래도 마법사랑 검사, 저 두 녀석은 생각보다 그리 나쁘지 않네. 시끄럽고 무모할 때도 있지만, 등을 맡길 수 있을 만큼 믿음직스러워.)', who: 'player', cls: ['archer'] },
          { line: '(고향 마을에서 날 거두어 사랑으로 길러 주신 아버지, 어머니…… 두 분은 지금쯤 무사히 잘 계시겠지.)', who: 'player', cls: ['archer'] },
          { line: '(비록 목걸이는 도적에게 빼앗겼지만…… 가슴팍 빈자리 너머로 미세하게 울리는 정령의 온기만큼은 아직 끊기지 않고 이어져 있어.)', who: 'player', cls: ['archer'] },
          { line: '(아버지, 어머니, 걱정 마세요. 두 분이 남겨 주신 그 [정령의 목걸이], 하루빨리 제 손으로 되찾아 오겠습니다.)', who: 'player', cls: ['archer'] },
          { do: { quest: 'report', id: 'c1q10' } },
        ],
      },
    ],
  },
  // 강철 늑대단 청년 리더 리암 (안개 늪지대 → 광산 뒷갱도 초입 → 중층)
  liam: {
    name: '리암',
    icon: '🐺',
    dialogue: [],
    talks: [
      // Q3: 안개 늪지대에 들어오면 (맵 enterScene → 이 대화)
      {
        when: { quest: 'c1q3', state: 'ready' },
        steps: [
          { line: '거기 마법학교 학생들, 잠깐 멈춰! 이 앞은 변이 몬스터 소굴이라 그냥 들어가면 위험해!' },
          { line: '우리는 영지 마을에서 물건을 훔쳐 달아난 은발의 까마귀단 도적을 쫓아왔어. 나한테 정말 소중한 물건까지 빼앗겼거든.', who: 'player', cls: ['warrior'] },
          { line: '저희는 영지 마을에서 물건을 훔쳐 간 은발의 까마귀단 도적을 쫓아왔어요! 제게 너무나 소중한 물건까지 빼앗겨서 꼭 되찾아야 하거든요!', who: 'player', cls: ['mage'] },
          { line: '……영지 마을에서 물건을 훔쳐 달아난 은발의 까마귀단 도적을 쫓아왔어. 소중한 물건까지 빼앗겼거든.', who: 'player', cls: ['archer'] },
          { line: '까마귀단? 아, 아까 마을 쪽이 소란스럽다 했더니 도적단 놈들이었나! 난 이 근처에서 잡일이나 몬스터 토벌로 밥 벌어먹는 소규모 용병패 「강철 늑대단」의 리암이야.' },
          { line: '용병단이 왜 며칠 전부터 이런 늪지대 한복판에 캠프를 치고 있는 거지?', who: 'cls:archer' },
          { line: '영지 광산 때문이지. 며칠 전 뒷세계 거대 상단인 「검은 천칭 상회」 놈들이 광산 정문을 틀어막으면서, 안에서 수상한 광경을 목격한 광부 아저씨 몇 명을 입막음하려고 통째로 가둬 버렸거든.' },
          { line: '네엣?! 광부 아저씨들이 안에 갇혀 있다고요?!', who: 'cls:mage' },
          { line: '응. 바깥으로 쫓겨난 광부들이 동료를 구해 달라고 쌈짓돈을 모아 의뢰했어. 우리도 어차피 이 마을 근처에서 신세 지며 일하는 처지라, 푼돈이어도 의리로 나섰지. 게다가 쫓겨난 광부 아저씨들 말로는…… 요즘 그 영지 광산에 까마귀단 놈들, 심지어 까마귀단의 리더까지 제집 드나들듯 자주 들락거렸다더군.' },
          { line: '까마귀단의 리더가 영지 광산을 드나들었다고……? 검은 천칭 상회와 까마귀단이 뒤에서 연결되어 있다는 뜻이군.', who: 'cls:warrior' },
          { line: '그럼 우리가 쫓던 도적단 단서도 전부 그 광산 안에 있을 가능성이 커요!', who: 'cls:mage' },
          { line: '사정이 딱 맞아떨어지네. 광부들이 알려준 옛 뒷갱도 우회로까지는 찾아냈는데, 우리 셋만으론 앞길을 막는 늪지 몬스터 놈들을 뚫기가 벅차서 발이 묶여 있던 참이야.' },
          { line: '우리도 반드시 광산 안으로 들어가야 해. 앞길 몬스터 정리를 도울 테니 우회로 위치를 알려줘.', who: 'cls:warrior' },
          { line: '오, 마법학교 학생들이 힘을 보태준다면야 대환영이지! 딱 앞길만 같이 뚫어주면 바로 안내해 줄게!' },
          { do: { quest: 'report', id: 'c1q3' } },
          { do: { quest: 'give', id: 'c1q4' } },
        ],
      },
      { when: { quest: 'c1q4', state: 'active' }, steps: [{ line: '딱 앞길만 같이 뚫어주면 바로 안내해 줄게!' }] },
      {
        when: { quest: 'c1q4', state: 'ready' },
        steps: [
          { line: '제법인데! 실전 감각이 살아 있어서 큰 도움이 됐어. 약속대로 늪지대 북동쪽 바위 틈의 광산 뒷갱도 우회로를 열어 둘게. 남은 두 녀석은 바깥 망을 보게 두고, 나도 너희랑 같이 들어가서 갇힌 아저씨들 구출을 돕겠어!' },
          { do: { quest: 'report', id: 'c1q4' } },
        ],
      },
      // Q5: 광산 뒷갱도 초입
      {
        when: { all: [{ quest: 'c1q4', state: 'done' }, { quest: 'c1q5', state: 'none' }] },
        steps: [
          { line: '여기야. 오랫동안 안 쓰던 우회 갱도라 먼지가 뽀얗구만. 중층으로 내려가는 통로가 막혀 있는데, 저 안쪽 옛 환기구 레버를 당기면 열릴 거야. 흙더미에서 튀어나오는 두더지 놈들만 조심해!' },
          { do: { quest: 'give', id: 'c1q5' } },
        ],
      },
      { when: { quest: 'c1q5', state: 'active' }, steps: [{ line: '저 안쪽 옛 환기구 레버를 당기면 열릴 거야. 흙더미에서 튀어나오는 두더지 놈들만 조심해!' }] },
      {
        when: { quest: 'c1q5', state: 'ready' },
        steps: [
          { line: '좋았어, 중층 통로가 열렸어! 자, 어서 내려가서 광부 아저씨들부터 찾아보자고!' },
          { do: { quest: 'report', id: 'c1q5' } },
        ],
      },
      // Q6: 광산 뒷갱도 중층, 갇혀 있던 광부들
      {
        when: { all: [{ quest: 'c1q5', state: 'done' }, { quest: 'c1q6', state: 'none' }] },
        steps: [
          { line: '아저씨들! 강철 늑대단 리암입니다! 다치신 데는 없으세요?!' },
          { do: { quest: 'give', id: 'c1q6' } },
        ],
      },
      // Q6 보고 → Q7 (광부들은 탈출해서 사라짐)
      {
        when: { quest: 'c1q6', state: 'ready' },
        steps: [
          { do: { quest: 'report', id: 'c1q6' } },
          { do: { quest: 'give', id: 'c1q7' } },
          { line: '아저씨들, 일단 이 중층 입구 쪽에서 숨을 좀 고르고 계세요. 학생들, 저쪽 중층 폐기 구역에 상단이 버리고 간 [무색 원석]들이 흩어져 있을 텐데…… 어엇, 조심해! 광산 바위를 등껍질처럼 뒤집어쓴 [돌게] 놈들이 원석을 죄다 삼키고 돌아다니잖아!' },
          { line: '돌게 놈들을 처치해서 [무색 원석]을 회수하자.', who: 'cls:warrior' },
        ],
      },
      // Q7 보고: 원석 파동 대화 → 빈 발판 위에 마나폰
      {
        when: { quest: 'c1q7', state: 'ready' },
        steps: [
          { line: '이거 봐! 원래 영지 광산에서 캐던 마력 광석 원석들인데 빛이 하나도 없어. 누군가 정밀 측정기로 파동까지 분석한 잔류 흔적이 남아 있어!', who: 'cls:mage' },
          { line: '……단순히 도굴만 한 게 아니라, 저쪽에서도 원석에 무슨 일이 일어났는지 캐내고 있었다는 뜻이군.', who: 'cls:archer' },
          { do: { quest: 'report', id: 'c1q7' } },
          { cutscene: 'c1_phone' },
        ],
      },
      // Q8: 마나폰 해킹 작전
      {
        when: { all: [{ quest: 'c1q7', state: 'done' }, { quest: 'c1q8', state: 'none' }] },
        steps: [
          { line: '어이쿠, 저 녀석은 왕국에서 쓰는 통신 도구 \'마나폰\'이잖아? 저게 이례적으로 이런 갱도 중층까지 혼자 올라온 걸 보니, 아까 우리가 떠드는 소리를 듣고 올라온 모양인데…….' },
          { line: '저 녀석, 아래쪽 본대랑 연결돼 있을 텐데. 해킹할 수만 있으면 안쪽 상황을 낱낱이 알 수 있을 것 같아.' },
          { line: '어떻게 하는 건데?', who: 'cls:warrior' },
          { line: '기술자가 아니면 어려울 텐데.', who: 'cls:archer' },
          { line: '에이, 별거 없어! 그냥 줘패면 돼!' },
          { line: '와, 멋지다! 너희 둘은 힘도 세니까 단번에 해낼 수 있을 거야!', who: 'cls:mage' },
          { line: '이게 무슨 무식한 소리야…….', who: 'cls:archer' },
          { line: '…….', who: 'cls:warrior' },
          { line: '하하, 진짜라니까! 기계는 원래 될 때까지 두들겨 패면 고쳐지거나 주파수가 뚫리는 법이야! 나도 어렸을 때 고장 난 장치는 주먹으로 툭툭 쳐서 고쳤거든.' },
          { line: '……그건 고친 게 아니라 부수기 직전까지 몰아붙인 거 아니야?', who: 'cls:archer' },
          { line: '괜찮아, 괜찮아! 망가지지 않을 정도로만 적당히 힘 조절해서 줘패면 되잖아! 자, 검사, 궁수, 부탁해!', who: 'cls:mage' },
          { line: '알았어. 일단 해 보는 수밖에 없겠군.', who: 'cls:warrior' },
          { line: '좋아, 그 기세야! 그럼 저 녀석 해킹은 너희한테 맡기고, 난 그사이에 구출한 광부 아저씨들을 모시고 바깥 경비대 쪽으로 안전하게 인계해 둘게! 조심들 하라고!' },
          { do: { quest: 'give', id: 'c1q8' } },
          { cutscene: 'c1_phone_fight' },
        ],
      },
    ],
    guide: true,
  },
  // 광산 뒷갱도 중층에 갇혀 있던 영지 광부들 (Q6, 대화를 마치고 Q6 을 보고하면 탈출해서 사라짐)
  miner_a: { name: '영지 광부 A', icon: '⛏️', tint: 0xb09070, dialogue: [], talks: [MINERS] },
  miner_b: { name: '영지 광부 B', icon: '⛏️', tint: 0x9a8470, dialogue: [], talks: [MINERS] },
  miner_c: { name: '영지 광부', icon: '⛏️', tint: 0x8a7a6a, dialogue: [], talks: [MINERS] },
  // 마나폰 (Q7 끝에 중층 빈 발판 위에 나타남, Q8 을 받으면 진짜 몬스터로)
  phone_idle: { name: '마나폰', icon: '📟', look: 'manaphone', dialogue: [] },
  // 해킹당한 마나폰 (Q8: 마나폰을 쓰러뜨린 자리) → 원격 통신 컷신
  hacked_phone: { name: '해킹당한 마나폰', icon: '📟', look: 'manaphone', dialogue: [], talks: [{ when: { quest: 'c1q8', state: 'ready' }, steps: [{ cutscene: 'c1_remote' }] }] },
  // 제련소 내부 (원격 통신 컷신에만)
  selena: { name: '셀레나', icon: '⚖️', tint: 0x6a3a5a, dialogue: [] },
  suna: { name: '수나', icon: '👓', tint: 0x8aa0c0, dialogue: [] },
  garon: { name: '가론', icon: '🛡️', tint: 0x50545c, scale: 1.25, dialogue: [] },
  refinery_phone: { name: '마나폰', icon: '📟', look: 'manaphone', dialogue: [] },
  // 광산 뒷갱도 초입 안쪽의 옛 환기구 레버 (Q5)
  mine_lever: {
    name: '옛 환기구 레버',
    icon: '🕹️',
    prop: 'lever',
    dialogue: [],
    talks: [{ when: { all: [{ quest: 'c1q5', state: 'active' }, { flag: 'c1_lever', lt: 1 }] }, steps: [{ line: '(레버를 당겼다.)', who: 'player' }, { do: { flag: 'c1_lever', set: 1 } }] }],
  },

  test: {
    name: '테스트 NPC',
    icon: '💬',
    // 이야기 테스트의 편지 전달 받는 쪽 (시나리오가 들어오면 지움)
    talks: [
      {
        when: { quest: 'test_deliver', state: 'ready' },
        steps: [{ line: '이야기 테스트: 편지 받음' }, { do: { quest: 'report', id: 'test_deliver' } }],
      },
    ],
    dialogue: [
      { line: '대화 테스트입니다. 1' },
      { line: '대화 테스트입니다. 2' },
      {
        choices: [
          { label: '1번 선택지', reply: [{ line: '1번 선택지 답변' }] },
          { label: '2번 선택지', reply: [{ line: '2번 선택지 답변' }] },
        ],
      },
    ],
    bubble: { text: '윗키를 눌러 상호작용하세요', life: 3 },
  },

  // ---- 이야기 장치 테스트용 (시나리오가 들어오면 지움). 대사는 전부 임시 ----
  // 흐름: 점액 퀘스트 → (보고) → 서식지 가 보기 퀘스트 → (보고) → 컷신 → 말 걸기 퀘스트 → 몬스터 컷신·이름표 몬스터 처치 → 끝
  story_test: {
    name: '이야기 테스트 NPC',
    icon: '📖',
    talks: [
      { when: { quest: 'test_gel', state: 'active' }, steps: [{ line: '이야기 테스트: 점액 3개 아직' }] },
      {
        when: { quest: 'test_gel', state: 'ready' },
        steps: [{ line: '이야기 테스트: 점액 3개 받음' }, { do: { quest: 'report', id: 'test_gel' } }, { line: '이야기 테스트: 서식지에 가 보기' }, { do: { quest: 'give', id: 'test_visit' } }],
      },
      { when: { quest: 'test_visit', state: 'active' }, steps: [{ line: '이야기 테스트: 서식지 아직' }] },
      {
        when: { quest: 'test_visit', state: 'ready' },
        steps: [{ line: '이야기 테스트: 서식지 다녀옴' }, { do: { quest: 'report', id: 'test_visit' } }, { do: { flag: 'story_test', set: 1 } }, { cutscene: 'test' }],
      },
      {
        when: { all: [{ flag: 'story_test', eq: 1 }, { quest: 'test_talk', state: 'none' }] },
        steps: [{ line: '이야기 테스트: 컷신 끝' }, { line: '이야기 테스트: 플레이어 대사', who: 'player' }, { do: { quest: 'give', id: 'test_talk' } }],
      },
      {
        when: { quest: 'test_talk', state: 'ready' },
        steps: [{ do: { quest: 'report', id: 'test_talk' } }, { do: { flag: 'story_test', set: 2 } }, { line: '이야기 테스트: 끝' }],
      },
      // 몬스터 연출 테스트: 연출용 몬스터 → 진짜 몬스터로 바뀌어 싸움 → 그 몬스터만 세는 퀘스트
      {
        when: { all: [{ flag: 'story_test', eq: 2 }, { quest: 'test_boss', state: 'none' }] },
        steps: [{ line: '이야기 테스트: 몬스터 테스트 시작' }, { do: { quest: 'give', id: 'test_boss' } }, { cutscene: 'test_mob' }],
      },
      { when: { quest: 'test_boss', state: 'active' }, steps: [{ line: '이야기 테스트: 이름표 몬스터 아직' }] },
      {
        when: { quest: 'test_boss', state: 'ready' },
        steps: [{ do: { quest: 'report', id: 'test_boss' } }, { do: { flag: 'story_test', set: 3 } }, { line: '이야기 테스트: 몬스터 테스트 끝' }],
      },
      // 전달 테스트: 편지를 받아 테스트 NPC 에게 → 목표 여러 개 테스트 (장비 끼기 + 레벨 + 처치)
      {
        when: { all: [{ flag: 'story_test', eq: 3 }, { quest: 'test_deliver', state: 'none' }] },
        steps: [{ line: '이야기 테스트: 편지 전달 시작' }, { do: { quest: 'give', id: 'test_deliver' } }],
      },
      { when: { any: [{ quest: 'test_deliver', state: 'active' }, { quest: 'test_deliver', state: 'ready' }] }, steps: [{ line: '이야기 테스트: 편지는 테스트 NPC 에게' }] },
      {
        when: { all: [{ flag: 'story_test', eq: 3 }, { quest: 'test_deliver', state: 'done' }, { quest: 'test_multi', state: 'none' }] },
        steps: [{ line: '이야기 테스트: 목표 여러 개 시작' }, { do: { quest: 'give', id: 'test_multi' } }],
      },
      { when: { quest: 'test_multi', state: 'active' }, steps: [{ line: '이야기 테스트: 목표 여러 개 아직' }] },
      {
        when: { quest: 'test_multi', state: 'ready' },
        steps: [{ do: { quest: 'report', id: 'test_multi' } }, { do: { flag: 'story_test', set: 4 } }, { line: '이야기 테스트: 목표 여러 개 끝' }],
      },
      { when: { flag: 'story_test', gte: 4 }, steps: [{ line: '이야기 테스트: 다 끝남 (다시 하려면 테스트 기능에서 초기화)' }] },
    ],
    dialogue: [
      { line: '이야기 테스트: 처음' },
      {
        choices: [
          { label: '이야기 테스트: 받기', reply: [{ do: { quest: 'give', id: 'test_gel' } }, { line: '이야기 테스트: 점액 3개 가져와' }] },
          { label: '이야기 테스트: 안 받기', reply: [{ line: '이야기 테스트: 다음에' }] },
        ],
      },
    ],
  },
};
