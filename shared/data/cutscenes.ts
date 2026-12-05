// 컷신: 위에서부터 차례로 실행. 하나가 끝나야 다음으로 (wait: false 면 기다리지 않고 바로 다음).
//
// who: 'player' = 플레이어, 'npc:<NPC id>' = 지금 맵의 NPC, 'mob:<이름>' = mob 단계로 만든 연출용 몬스터
// x 자리: 숫자(맵 좌표) 또는 who 와 같은 글자(그 캐릭터 위치)
//
//   { lock: true }                       플레이어 조작 막기 (false = 풀기). 컷신이 끝나면 자동으로 풀림
//   { ui: false }                        화면 UI 숨기기 (true = 보이기). 컷신이 끝나면 자동으로 보임
//   { cam: { x, zoom, time } }           카메라를 x 로 옮기고 zoom 배로 확대 (time 초 동안 부드럽게)
//   { cam: 'follow', time }              카메라를 원래대로 (플레이어 따라가기, 확대 1배)
//   { walk: { who, to, speed } }         걸어서 x = to 까지 (speed 생략 시 보통 걸음)
//   { pose: { who, motion, time } }      모션: 'idle' 서기 · 'crouch' 앉기 · 'jump' 점프 · 'attack' 공격 (time 초 유지)
//   { face: { who, dir } }               바라보는 방향 (1 오른쪽, -1 왼쪽)
//   { say: { who, text, life } }         머리 위 말풍선 (life 초)
//   { talk: 'NPC id' }                   그 NPC 대화창 (닫힐 때까지 기다림)
//   { mob: { id, elem, x, face } }       연출용 몬스터 등장 (겉모습만, 싸우지 않음). elem 생략 = 일반 슬라임
//   { remove: 'mob:<이름>' }              연출용 몬스터 없애기
//   { fight: { who: 'mob:<이름>', tag } } 연출용 몬스터를 그 자리에서 진짜 몬스터로 바꿈.
//                                         컷신이 끝날 때까지 가만히 있다가 끝나면 싸움 시작. tag = 이름표 (퀘스트에서 이 몬스터만 셀 때)
//   { wait: 초 }                          기다리기
//   { do: 효과 }                          이야기 효과 (npcs.ts 의 Effect: 플래그 바꾸기 등)
//
// 2026-11-25 튜토리얼에서 추가:
//   who: 'cls:<직업>'                      그 직업 캐릭터 = 내 직업이면 플레이어, 아니면 그 직업 동급생 NPC (npcs.ts CLASSMATE)
//   { place: { who, x, face } }           NPC·연출용 몬스터를 그 자리로 바로 옮김 (걷지 않고)
//   { fade: 'out' | 'in', time }          화면 어둡게 / 밝게 (time 초)
//   { notice: '글' }                       안내 팝업 (확인을 누를 때까지 기다림)
//   { tint: 'sunset' | null }             화면 색 (노을) / 원래대로. 컷신이 끝나면 원래대로
//   { fx: { kind, at, to, y } }           코드로 그린 임시 연출: boom 폭발 · smoke 연기 · pulse 파동(붉은 기운) · paper 날리는 종이 · flag 떨어지는 깃발 · arrow 화살(at → to)
//   { mob: { …, mob, elite } }            연출용 몬스터를 아무 몬스터로 (mob 없으면 슬라임), elite = 정예 특성
//   단계마다 cls: [직업…]                   그 직업으로 할 때만 이 단계를 함
//
// 2026-11-30 메인스토리 1장에서 추가:
//   { spawn: { mob, x, y, tag } }          그 자리에 진짜 몬스터 (y = 발 높이, 없으면 땅). 컷신이 끝나면 싸움 시작. tag = 이름표
//   { go: { map, x } }                     플레이어를 다른 맵으로 옮김 (장면 전환: 다른 곳 비추기 → 다시 돌아오기). 앞뒤로 fade 를 같이 씀
//
// 2026-12-01 메인스토리 1장 중부에서 추가:
//   { game: { kind: 'shell', flag } }      미니게임 (shell = 야바위, minigames.ts). 끝나면 플래그 = 1 (이김) / 2 (짐)
//   { whisper: true }                      탈진 환청 글 켜기 / 끄기 (emberStory.ts 의 WHISPERS). 컷신이 끝나면 자동으로 꺼짐
//   { tint: 'gloom' }                      음침하게 어둡게 (검사 1막)
//   fx kind: rift 차원 균열 · wave 검은 파동 · shot 위(at)에서 날아와 땅(to)에 꽂히는 화살 · firework 하늘의 불꽃 (y = 터지는 높이, 색은 자리마다 불·물·바람)
//   { tint: 'night' }                    화면을 밤처럼 어둡게 (엔딩 잔치)

import type { Element } from './elements';
import { GROUND_Y, type MapId } from './maps';
import type { Effect } from './npcs';
import type { ClassId } from './classes';
import type { EliteAffix, MonsterId } from './monsters';
import { EL_SEVEN, VOID_SPACE } from './elemStory';

export type Who = 'player' | `npc:${string}` | `mob:${string}` | `cls:${ClassId}`;
export type FxKind = 'boom' | 'smoke' | 'pulse' | 'paper' | 'flag' | 'arrow' | 'rift' | 'wave' | 'shot' | 'firework';
export type CutX = number | Who;
export type Motion = 'idle' | 'crouch' | 'jump' | 'attack';

export type CutStep = (
  | { lock: boolean }
  | { ui: boolean }
  | { cam: { x?: CutX; zoom?: number; time?: number } | 'follow'; time?: number }
  | { walk: { who: Who; to: CutX; speed?: number } }
  | { pose: { who: Who; motion: Motion; time?: number } }
  | { face: { who: Who; dir: 1 | -1 } }
  | { say: { who: Who; text: string; life?: number } }
  | { talk: string }
  | { mob: { id: string; elem?: Element | null; x: CutX; face?: 1 | -1; mob?: MonsterId; elite?: EliteAffix[] } }
  | { place: { who: Who; x: CutX; face?: 1 | -1 } }
  | { fade: 'out' | 'in'; time?: number }
  | { notice: string }
  | { tint: 'sunset' | 'night' | 'gloom' | null }
  | { whisper: boolean }
  | { fx: { kind: FxKind; at: CutX; to?: CutX; y?: number } }
  | { remove: Who }
  | { fight: { who: Who; tag?: string } }
  | { spawn: { mob: MonsterId; x: number; y?: number; tag?: string } }
  | { go: { map: MapId; x: number } }
  | { game: { kind: 'shell'; flag: string } }
  | { wait: number }
  | { do: Effect }
) & { wait?: number | false; cls?: ClassId[] };

/** 컷신 기본값 */
export const CUTSCENE = {
  /** walk 의 기본 걸음 속도 (월드 px/초) */
  walkSpeed: 160,
  /** cam 의 기본 이동 시간 (초) */
  camTime: 0.8,
  /** say 의 기본 표시 시간 (초) */
  sayLife: 2.5,
  /** fade 기본 시간 (초) */
  fadeTime: 0.6,
};

/** 마법공학의 유산 12번: 골렘을 쓰러뜨리자마자 수상한 자가 들이닥쳐 결정체를 가져감 (장면 전용 맵 golem_scene) */
const steal = (friend: Who): CutStep[] => [
  { lock: true },
  { ui: false },
  { face: { who: 'player', dir: 1 } },
  { cam: { x: 650, zoom: 1.15, time: 0.8 } },
  { say: { who: friend, text: '해냈다…!', life: 1.4 }, wait: 1.2 },
  { walk: { who: 'npc:villain', to: 820, speed: 320 } },
  { say: { who: 'npc:villain', text: '이건 우리가 가져간다.', life: 2.2 }, wait: 2 },
  { walk: { who: 'npc:villain', to: 1450, speed: 420 }, wait: false },
  { say: { who: friend, text: '거기 서!', life: 1.6 }, wait: 1.6 },
  { cam: 'follow', time: 0.6 },
  { do: { flag: 'mg_stolen', set: 1 } },
];

// ---- 튜토리얼: 입학식 (2026-11-25). 'cls:<직업>' = 그 직업 캐릭터 (내 직업이면 나). 연출은 임시 그림(fx) ----
const TUT: Record<string, CutStep[]> = {
  // 장면 1. 학교 홀 — 첫 충돌 (새 캐릭터가 학교 홀에 들어오면, 맵 enterScene)
  tu_open: [
    { lock: true },
    { ui: false },
    // 내 자리로: 검사 = 복도 쪽, 궁수 = 기둥, 마법사 = 오른쪽에서 달려옴
    { walk: { who: 'player', to: 620 }, cls: ['warrior'] },
    { walk: { who: 'player', to: 760 }, cls: ['archer'] },
    { walk: { who: 'player', to: 1080 }, cls: ['mage'] },
    { place: { who: 'cls:mage', x: 1120, face: -1 } },
    { face: { who: 'cls:warrior', dir: 1 } },
    { cam: { x: 760, zoom: 1.25, time: 0.8 } },
    { walk: { who: 'cls:mage', to: 'cls:archer', speed: 380 } },
    // 부딪혀 넘어짐 + 종이가 날아가 검사 얼굴에
    { fx: { kind: 'paper', at: 'cls:archer', to: 'cls:warrior' } },
    { pose: { who: 'cls:mage', motion: 'crouch', time: 0.2 }, wait: false },
    { say: { who: 'cls:mage', text: '!', life: 1.4 }, wait: 1.0 },
    { say: { who: 'cls:warrior', text: '……', life: 1.4 }, wait: 1.2 },
    { talk: 'tut_scene' },
    { cam: 'follow', time: 0.6 },
  ],
  // 장면 2. 강당 — 수석 대표의 돌발 사고 (강당에 들어가면, tu1 readyScene)
  tu_cer: [
    { lock: true },
    { ui: false },
    // 내 자리: 검사 = 앞줄, 궁수 = 뒷줄, 마법사 = 단상
    { walk: { who: 'player', to: 720 }, cls: ['warrior'] },
    { walk: { who: 'player', to: 300 }, cls: ['archer'] },
    { walk: { who: 'player', to: 980 }, cls: ['mage'] },
    { place: { who: 'cls:mage', x: 980, face: 1 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 1080, zoom: 1.2, time: 1 } },
    { talk: 'tut_scene' },
    { face: { who: 'cls:mage', dir: 1 } },
    { pose: { who: 'cls:mage', motion: 'attack' } },
    // 작은 폭발 + 검은 연기 → 마법사가 단상 아래로 튕겨 나가고, 앞줄 검사가 받아 냄
    { fx: { kind: 'boom', at: 1040 } },
    { fx: { kind: 'smoke', at: 1040 } },
    { walk: { who: 'cls:mage', to: 780, speed: 520 }, wait: false },
    { walk: { who: 'cls:warrior', to: 760, speed: 300 } },
    // 천장에서 불붙은 깃발 → 뒷줄 궁수가 활로 빗겨 냄
    { fx: { kind: 'flag', at: 640 }, wait: 0.35 },
    { face: { who: 'cls:archer', dir: 1 } },
    { pose: { who: 'cls:archer', motion: 'attack' }, wait: false },
    { fx: { kind: 'arrow', at: 'cls:archer', to: 640, y: GROUND_Y - 60 }, wait: 0.5 },
    { cam: { x: 720, zoom: 1, time: 0.8 } },
    { talk: 'tut_scene' },
    { cam: 'follow', time: 0.6 },
  ],
  // 장면 3. 방과 후 학교 홀 (벌청소 보고, 동급생 대화에서) → 페이드 → 안내
  tu_sunset: [
    { lock: true },
    { ui: false },
    { tint: 'sunset' },
    { cam: { x: 'player', zoom: 1.2, time: 0.8 } },
    { talk: 'tut_scene' },
    { fade: 'out', time: 0.8 },
    { tint: null },
    { cam: 'follow', time: 0.1 },
    { notice: '[입학식 완료! 학교 홀의 훈련교관 레온에게 말을 걸어 기초 안내를 받으세요.]' },
    { fade: 'in', time: 0.6 },
  ],
  // 기숙사 방에 처음 들어옴 (tu3): 혼잣말
  tu_dorm: [
    { say: { who: 'player', text: '여기가 내가 지낼 기숙사 방이군. 침대도 깔끔하고…… 밤이 되면 여기서 쉴 수 있겠어.', life: 4 } },
    { do: { flag: 'tu_dorm', set: 1 } },
  ],
  // 제3막 1. 합동 훈련실에 처음 들어옴 (tu6)
  tu_joint: [
    { lock: true },
    { ui: false },
    { cam: { x: 600, zoom: 1.1, time: 0.8 } },
    { talk: 'tut_scene' },
    { do: { flag: 'tu_joint', set: 1 } },
  ],
  // 제3막 2. 인형 3기를 다 잡으면 (tu6 readyScene, 폭주한 인형이 있는 맵으로): 검사로 할 때만 손끝 파동, 그다음 인형 줌인
  tu_berserk: [
    { lock: true },
    { ui: false },
    { cam: { x: 'player', zoom: 1.5, time: 0.6 }, cls: ['warrior'] },
    { fx: { kind: 'pulse', at: 'player' }, cls: ['warrior'], wait: 1.2 },
    { cam: { x: 920, zoom: 1.5, time: 0.8 } },
    { fx: { kind: 'pulse', at: 920 }, wait: 1.2 },
    { cam: { x: 660, zoom: 1.1, time: 0.6 } },
    { talk: 'tut_scene' },
  ],
  // 제3막 3. 폭주한 인형을 잡으면 (tu7 readyScene): 카일라가 달려옴 → 마무리 대화 → 보상 → 안내
  tu_end: [
    { lock: true },
    { ui: false },
    { walk: { who: 'npc:kyla', to: 'player', speed: 340 } },
    { talk: 'kyla' },
    { notice: '[튜토리얼 완료! 각 학과 강의실(학교 복도)에서 첫 기본 스킬을 배우고, 레벨 5를 달성해 밤마다 들리는 소음 사건(「마법공학의 유산」)을 확인하세요.]' },
  ],
};

// ---- 메인스토리 1장 「까마귀의 둥지」 상부 (2026-11-30). 대사는 npcs.ts c1_scene, 마을 자리는 maps.ts town ----
/** 습격 때 까마귀단 졸개 넷 */
const CROWS = ['npc:crow1', 'npc:crow2', 'npc:crow3', 'npc:crow4'] as const;
const C1: Record<string, CutStep[]> = {
  // 잔치 당일: 세바스찬의 [도움이 필요한 주민들] 보고에서 [예]. 장면 맵 town_raid 에서 하고 마을로 돌아옴
  c1_raid: [
    { do: { flag: 'c1_rs', set: 0 } },
    { lock: true },
    { ui: false },
    { fade: 'out', time: 0.5 },
    { go: { map: 'town_raid', x: 840 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 270, zoom: 1.3, time: 0 } },
    { fade: 'in', time: 0.6 },
    // 마을 입구: 모리가 떠돌이 책 상인에게서 입문서를 삼
    { cam: { x: 270, zoom: 1.3, time: 0.8 } },
    { talk: 'c1_scene' },
    // 잔치 준비가 끝난 마을을 왼쪽에서 오른쪽으로
    { cam: { x: 300, zoom: 1.15, time: 0.6 } },
    { cam: { x: 1400, zoom: 1.15, time: 3.5 } },
    // 광장 단상의 영주님
    { cam: { x: 'npc:lord', zoom: 1.25, time: 1 } },
    { talk: 'c1_scene' },
    // 오른쪽(카메라 밖)에서 졸개들이 걸어 들어옴
    { cam: { x: 1250, zoom: 1.1, time: 0.8 }, wait: false },
    { walk: { who: CROWS[0], to: 1230, speed: 220 }, wait: false },
    { walk: { who: CROWS[1], to: 1310, speed: 220 }, wait: false },
    { walk: { who: CROWS[2], to: 1390, speed: 220 }, wait: false },
    { walk: { who: CROWS[3], to: 1470, speed: 220 } },
    { talk: 'c1_scene' },
    ...CROWS.map((who, i): CutStep => ({ say: { who, text: '네!', life: 1.6 }, wait: i === CROWS.length - 1 ? 1.2 : 0.12 })),
    { talk: 'c1_scene' },
    // 졸개들이 각자 NPC 에게 다가감 → 페이드 (그림이 생기면 장식이 뜯긴 마을로)
    { walk: { who: CROWS[0], to: 'npc:pamal', speed: 260 }, wait: false },
    { walk: { who: CROWS[1], to: 'npc:smith', speed: 260 }, wait: false },
    { walk: { who: CROWS[2], to: 'npc:lord', speed: 260 }, wait: false },
    { walk: { who: CROWS[3], to: 'npc:sebastian', speed: 260 }, wait: 1.2 },
    { fade: 'out', time: 0.8 },
    { go: { map: 'town', x: 840 } },
    { do: { flag: 'c1_raid', set: 1 } },
    { wait: 0.4 },
    { cam: 'follow', time: 0.1 },
    { fade: 'in', time: 0.8 },
  ],
  // Q1: 파말에게 피해 상황 보고 → 녹스 난입·소매치기 (파말 대화에서)
  c1_nox: [
    { do: { flag: 'c1_s', set: 0 } },
    { lock: true },
    { ui: false },
    // 파말과 플레이어를 비추는 줌 인, 플레이어 위치 조정
    { walk: { who: 'player', to: 910 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 935, zoom: 1.3, time: 0.8 } },
    { talk: 'c1_scene' },
    // 녹스가 왼쪽(카메라 밖)에서 걸어 들어옴 (토막 1 이 켜지면 마을에 나타남)
    { wait: 0.2 },
    { cam: { x: 880, zoom: 1.2, time: 0.6 }, wait: false },
    { walk: { who: 'npc:nox', to: 845, speed: 260 } },
    { face: { who: 'npc:nox', dir: 1 } },
    { face: { who: 'player', dir: -1 } },
    { talk: 'c1_scene' },
    // 맞장구치며 플레이어 곁을 스치듯 지나간 뒤, 손을 흔들며 화면 밖으로
    { walk: { who: 'npc:nox', to: 'player', speed: 200 } },
    { wait: 0.3 },
    { walk: { who: 'npc:nox', to: 120, speed: 240 } },
    { talk: 'c1_scene' },
    // 카메라를 왼쪽으로: 녹스가 이쪽을 보며
    { face: { who: 'npc:nox', dir: 1 } },
    { cam: { x: 'npc:nox', zoom: 1.3, time: 1 } },
    { talk: 'c1_scene' },
    { fade: 'out', time: 0.6 },
    { cam: 'follow', time: 0.1 },
    { fade: 'in', time: 0.6 },
    { talk: 'c1_scene' },
  ],
  // Q7 보고 직후: 중층 빈 발판 위에 마나폰이 불쑥 (Q7 이 끝나면 발판에 나타남)
  c1_phone: [
    { lock: true },
    { ui: false },
    { wait: 0.3 },
    { cam: { x: 'npc:phone_idle', zoom: 1.4, time: 0.8 } },
    { say: { who: 'npc:phone_idle', text: '삐삐, 삐삐. 침입자인가?', life: 2.6 }, wait: 2.4 },
    { cam: 'follow', time: 0.6 },
  ],
  // Q8 받기 (또는 Q8 중에 중층에 다시 들어옴): 발판 위 마나폰이 진짜 몬스터로
  c1_phone_fight: [
    { lock: true },
    { ui: false },
    { wait: 0.3 },
    { cam: { x: 720, zoom: 1.2, time: 0.6 } },
    { spawn: { mob: 'manaphone', x: 720, y: 360, tag: 'c1_phone' } },
    { wait: 0.6 },
    { cam: 'follow', time: 0.5 },
  ],
  // Q8: 마나폰을 쓰러뜨림 → 스파크와 함께 잠금이 풀리고 그 자리에 해킹당한 마나폰 (readyScene)
  c1_hacked: [
    { lock: true },
    { ui: false },
    { wait: 0.3 },
    { cam: { x: 720, zoom: 1.3, time: 0.6 } },
    { fx: { kind: 'boom', at: 720, y: 320 } },
    { wait: 0.8 },
    { talk: 'c1_scene' },
    { cam: 'follow', time: 0.5 },
  ],
  // Q8: 해킹당한 마나폰에 접속 → 카메라가 제련소 내부로 (셀레나·수나) → 치지직, 다시 중층으로
  c1_remote: [
    { do: { flag: 'c1_rm', set: 0 } },
    { do: { flag: 'c1_hk', set: 1 } },
    { lock: true },
    { ui: false },
    { fade: 'out', time: 0.5 },
    { go: { map: 'refinery', x: 1300 } },
    { cam: { x: 420, zoom: 1.4, time: 0.1 } },
    { fade: 'in', time: 0.6 },
    { talk: 'c1_scene' },
    { fx: { kind: 'smoke', at: 450 } },
    { wait: 0.4 },
    { fade: 'out', time: 0.3 },
    { go: { map: 'mine_mid', x: 680 } },
    { cam: { x: 'player', zoom: 1.2, time: 0.1 } },
    { fade: 'in', time: 0.5 },
    { talk: 'c1_scene' },
  ],
  // Q10: 기숙사 침대 → 직업별 독백 → 페이드
  c1_night: [
    { lock: true },
    { ui: false },
    { cam: { x: 'player', zoom: 1.3, time: 0.8 } },
    { talk: 'c1_scene' },
    { fade: 'out', time: 1.2 },
    { wait: 0.8 },
    { cam: 'follow', time: 0.1 },
    { fade: 'in', time: 0.8 },
  ],
  // ---- 1장 중부 (2026-12-01) ----
  // Q11: 광산 출입구에서 기다리던 녹스에게 말을 걸면 (긴 대화 + 질문 선택지)
  c1_deal: [
    { do: { flag: 'c1_dl', set: 0 } },
    { lock: true },
    { ui: false },
    { cam: { x: 'npc:nox', zoom: 1.3, time: 0.7 } },
    { talk: 'c1_scene' },
  ],
  // Q12-1: 아지트 외곽 입구에 처음 들어오면 녹스가 멈춰 세우고 후드·유니폼을 줌 (hideout_gate enterScene, Q12-1 받기)
  c1_gate: [
    { do: { flag: 'c1_gt', set: 0 } },
    { lock: true },
    { ui: false },
    { place: { who: 'npc:nox', x: 860, face: 1 } },
    { walk: { who: 'player', to: 960 } },
    { face: { who: 'player', dir: -1 } },
    { cam: { x: 910, zoom: 1.3, time: 0.7 } },
    { talk: 'c1_scene' },
  ],
  // Q12-2: 브람에게 말을 걸면 → 신고식 야바위 → (틀리면 손목) → 그 사이 녹스가 등 뒤로 열쇠를 슬쩍
  c1_bram: [
    { do: { flag: 'c1_br', set: 0 } },
    { lock: true },
    { ui: false },
    { place: { who: 'npc:nox', x: 640, face: 1 } },
    { walk: { who: 'player', to: 760 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 820, zoom: 1.35, time: 0.7 } },
    { talk: 'c1_scene' },
    { game: { kind: 'shell', flag: 'c1_shell' } },
    { talk: 'c1_scene' },
    // 녹스가 브람 등 뒤를 스쳐 지나감
    { walk: { who: 'npc:nox', to: 1000, speed: 200 } },
    { talk: 'c1_scene' },
    { say: { who: 'npc:nox', text: '……', life: 1.2 }, wait: 1 },
    { talk: 'c1_scene' },
  ],
  // Q13: 뒷길 끝이 막혀 있음 → 어디선가 날아온 화살이 덤불 앞 땅에 꽂혀 개구멍을 알려 줌 (쏜 사람은 안 보여 줌)
  c1_back: [
    { do: { flag: 'c1_bk', set: 0 } },
    { lock: true },
    { ui: false },
    { walk: { who: 'npc:nox', to: 1080, speed: 260 }, wait: false },
    { walk: { who: 'player', to: 1000 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 1040, zoom: 1.3, time: 0.7 } },
    { talk: 'c1_scene' },
    { wait: 0.4 },
    { fx: { kind: 'shot', at: 760, to: 1140 } },
    { wait: 0.5 },
    { face: { who: 'npc:nox', dir: 1 } },
    { cam: { x: 1110, zoom: 1.5, time: 0.6 } },
    { wait: 0.6 },
    { cam: { x: 1040, zoom: 1.3, time: 0.5 } },
    { talk: 'c1_scene' },
  ],
  // Q14: 안쪽 창고에 들어가면 → 코르버스와 녹스 → 그림자 속 목소리 → 폭주 → 싸움 (녹스가 같이 싸움)
  c1_store: [
    { do: { flag: 'c1_sc', set: 0 } },
    { lock: true },
    { ui: false },
    { walk: { who: 'player', to: 300 } },
    { face: { who: 'player', dir: 1 } },
    { face: { who: 'npc:nox', dir: 1 } },
    { face: { who: 'npc:corvus', dir: -1 } },
    { cam: { x: 640, zoom: 1.2, time: 0.8 } },
    { talk: 'c1_scene' },
    { walk: { who: 'npc:nox', to: 740, speed: 110 } },
    { fx: { kind: 'smoke', at: 1220 } },
    { cam: { x: 820, zoom: 1.3, time: 0.5 } },
    { talk: 'c1_scene' },
    { fx: { kind: 'pulse', at: 'npc:corvus', y: 410 } },
    { wait: 0.4 },
    { fx: { kind: 'pulse', at: 'npc:corvus', y: 410 } },
    { talk: 'c1_scene' },
    { walk: { who: 'npc:nox', to: 480, speed: 320 } },
    { do: { flag: 'c1_cv', set: 1 } },
    { spawn: { mob: 'corvus_x', x: 900, tag: 'c1_corvus' } },
    { wait: 0.5 },
    { cam: 'follow', time: 0.5 },
  ],
  // Q14 중에 졌다가 다시 들어오면: 바로 싸움
  c1_store_fight: [
    { lock: true },
    { ui: false },
    { cam: { x: 900, zoom: 1.2, time: 0.5 } },
    { spawn: { mob: 'corvus_x', x: 900, tag: 'c1_corvus' } },
    { wait: 0.5 },
    { cam: 'follow', time: 0.5 },
  ],
  // Q14: 코르버스를 쓰러뜨림 → 브람·단원들이 말림 → 베일 → 녹스가 튕겨 나감 → 차원 균열로 도주 → 녹스의 부탁
  c1_store_end: [
    { do: { flag: 'c1_se', set: 0 } },
    { lock: true },
    { ui: false },
    { place: { who: 'npc:nox', x: 480, face: 1 } },
    { place: { who: 'npc:corvus', x: 900, face: -1 } },
    { pose: { who: 'npc:corvus', motion: 'crouch', time: 90 }, wait: false },
    { walk: { who: 'player', to: 620 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 760, zoom: 1.25, time: 0.6 } },
    { talk: 'c1_scene' },
    // 계단 위에서 브람과 단원들이 뛰어 내려옴
    { cam: { x: 520, zoom: 1.1, time: 0.6 }, wait: false },
    { walk: { who: 'npc:crow_young', to: 300, speed: 300 }, wait: false },
    { walk: { who: 'npc:crow_folded', to: 350, speed: 300 }, wait: false },
    { walk: { who: 'npc:crow_old', to: 400, speed: 300 }, wait: false },
    { walk: { who: 'npc:bram', to: 560, speed: 320 } },
    { face: { who: 'npc:bram', dir: 1 } },
    { talk: 'c1_scene' },
    // 그림자 속에서 베일
    { do: { flag: 'c1_veil', set: 1 } },
    { fx: { kind: 'smoke', at: 1200 } },
    { cam: { x: 1000, zoom: 1.25, time: 0.7 } },
    { face: { who: 'npc:veil', dir: -1 } },
    { talk: 'c1_scene' },
    { walk: { who: 'npc:veil', to: 960, speed: 70 } },
    { talk: 'c1_scene' },
    // 녹스가 달려들다 검은 파동에 튕겨 나가 엎어짐
    { walk: { who: 'npc:nox', to: 880, speed: 420 } },
    { fx: { kind: 'wave', at: 'npc:veil', to: 'npc:nox', y: 440 } },
    { place: { who: 'npc:nox', x: 700, face: 1 } },
    { pose: { who: 'npc:nox', motion: 'crouch', time: 6 }, wait: false },
    { cam: { x: 820, zoom: 1.2, time: 0.3 } },
    { talk: 'c1_scene' },
    // 균열의 조각 → 차원 균열
    { fx: { kind: 'rift', at: 1100 } },
    { cam: { x: 1000, zoom: 1.2, time: 0.6 } },
    { wait: 0.6 },
    { talk: 'c1_scene' },
    { pose: { who: 'npc:corvus', motion: 'idle', time: 0.1 } },
    { walk: { who: 'npc:corvus', to: 1100, speed: 110 } },
    { talk: 'c1_scene' },
    { walk: { who: 'npc:veil', to: 1100, speed: 140 } },
    { do: { flag: 'c1_gone', set: 1 } },
    { wait: 1.4 },
    { cam: { x: 600, zoom: 1.2, time: 0.8 } },
    { talk: 'c1_scene' },
    { cam: 'follow', time: 0.5 },
  ],
  // ---- 1장 하부 (2026-12-01) ----
  // Q15: 붉은 바람 협곡에 처음 들어오면 (까마귀 떼, 녹스가 같이 싸움)
  c1_canyon: [
    { do: { flag: 'c1_cy', set: 0 } },
    { lock: true },
    { ui: false },
    { cam: { x: 700, zoom: 1.1, time: 1 } },
    { talk: 'c1_scene' },
    { do: { flag: 'c1_cy', set: 1 } },
    { cam: 'follow', time: 0.5 },
  ],
  // Q15: 폐허 감시초소 가운데에 그레이븐이 내려앉아 길을 막음 → 싸움
  c1_graven: [
    { do: { flag: 'c1_gv', set: 0 } },
    { lock: true },
    { ui: false },
    { walk: { who: 'player', to: 420 } },
    { face: { who: 'player', dir: 1 } },
    { fx: { kind: 'smoke', at: 900 } },
    { cam: { x: 760, zoom: 1.2, time: 0.8 } },
    { talk: 'c1_scene' },
    { do: { flag: 'c1_gv', set: 1 } },
    { cam: 'follow', time: 0.5 },
  ],
  // Q15: 그레이븐을 쓰러뜨림 → 검은 기운이 빠져나가고 작아진 까마귀가 날아감 (장면 맵 outpost_scene)
  c1_graven_end: [
    { do: { flag: 'c1_ge', set: 0 } },
    { lock: true },
    { ui: false },
    { mob: { id: 'small_crow', x: 900, mob: 'canyon_crow', face: -1 } },
    { cam: { x: 760, zoom: 1.25, time: 0.6 } },
    { fx: { kind: 'smoke', at: 900 } },
    { wait: 0.8 },
    { pose: { who: 'mob:small_crow', motion: 'jump' } },
    { remove: 'mob:small_crow' },
    { fx: { kind: 'paper', at: 900 } },
    { face: { who: 'npc:nox', dir: 1 } },
    { wait: 0.6 },
    { talk: 'c1_scene' },
    { cam: 'follow', time: 0.5 },
  ],
  // Q16 수문 관리소 1·2구역에 처음 들어오면
  c1_sluice1: [
    { do: { flag: 'c1_s1', set: 0 } },
    { lock: true },
    { ui: false },
    { cam: { x: 1300, zoom: 1.1, time: 1 } },
    { talk: 'c1_scene' },
    { cam: 'follow', time: 0.6 },
  ],
  c1_sluice2: [
    { do: { flag: 'c1_s2', set: 0 } },
    { lock: true },
    { ui: false },
    { cam: { x: 780, zoom: 1.2, time: 0.8 } },
    { talk: 'c1_scene' },
    { cam: 'follow', time: 0.5 },
  ],
  // Q16 저수조: 결전 앞 대화 → 싸움 (녹스가 같이 싸움)
  c1_true: [
    { do: { flag: 'c1_tc', set: 0 } },
    { do: { flag: 'c1_p2', set: 0 } },
    { lock: true },
    { ui: false },
    { walk: { who: 'player', to: 520 } },
    { face: { who: 'player', dir: 1 } },
    { face: { who: 'npc:nox', dir: 1 } },
    { cam: { x: 650, zoom: 1.15, time: 0.8 } },
    { fx: { kind: 'pulse', at: 850, y: 400 } },
    { talk: 'c1_scene' },
    { do: { flag: 'c1_tc', set: 1 } },
    { cam: 'follow', time: 0.5 },
  ],
  c1_true_again: [
    { do: { flag: 'c1_p2', set: 0 } },
  ],
  // Q16: HP 절반 → 녹스의 외침 → 멈칫 → 폭주 (2페이즈) → 로스 경비대·브람 합류 (협력, 대사 임시)
  c1_true_p2: [
    { do: { flag: 'c1_p2', set: 0 } },
    { lock: true },
    { ui: false },
    { cam: { x: 'player', zoom: 1.2, time: 0.5 } },
    { talk: 'c1_scene' },
    { fx: { kind: 'pulse', at: 'player', y: 300 } },
    { do: { flag: 'c1_p2', set: 1 } },
    // 플래그가 켜져서 NPC 가 맵에 나타난 뒤에 걷게
    { wait: 0.2 },
    { cam: { x: 300, zoom: 1.1, time: 0.6 } },
    { walk: { who: 'npc:guard_a1', to: 240, speed: 260 }, wait: false },
    { walk: { who: 'npc:guard_a2', to: 290, speed: 260 }, wait: false },
    { walk: { who: 'npc:pamal', to: 190, speed: 260 }, wait: false },
    { walk: { who: 'npc:bram', to: 340, speed: 300 } },
    { talk: 'c1_scene' },
    { cam: 'follow', time: 0.5 },
  ],
  // Q16: 이긴 뒤 (장면 맵 reservoir_scene) → 씨앗 (검사만 흡수) → 베일 환영 → 하웰·루시안·교수진 → 직업별
  c1_true_end: [
    { do: { flag: 'c1_te', set: 0 } },
    { do: { flag: 'c1_tw', set: 0 } },
    { lock: true },
    { ui: false },
    { wait: 0.2 },
    { place: { who: 'npc:nox', x: 900, face: 1 } },
    { pose: { who: 'npc:corvus', motion: 'crouch', time: 90 }, wait: false },
    { walk: { who: 'player', to: 700 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 880, zoom: 1.25, time: 0.6 } },
    { fx: { kind: 'boom', at: 1100, y: 420 } },
    { wait: 0.6 },
    { fx: { kind: 'pulse', at: 1000, y: 420 } },
    { talk: 'c1_scene' },
    // 검사: 바닥에 떨어진 씨앗이 검사의 손끝으로 → 환기구 너머 쌍둥이
    { fx: { kind: 'pulse', at: 'player', y: 420 }, cls: ['warrior'] },
    { wait: 0.8, cls: ['warrior'] },
    { talk: 'c1_scene', cls: ['warrior'] },
    { do: { flag: 'c1_twin', set: 1 }, cls: ['warrior'] },
    { cam: { x: 1280, zoom: 1.4, time: 0.6 }, cls: ['warrior'] },
    { wait: 1.2, cls: ['warrior'] },
    { do: { flag: 'c1_twin', set: 0 }, cls: ['warrior'] },
    // 베일 환영
    { do: { flag: 'c1_vl', set: 1 } },
    { wait: 0.2 },
    { pose: { who: 'npc:corvus', motion: 'crouch', time: 90 }, wait: false },
    { fx: { kind: 'smoke', at: 1300 } },
    { cam: { x: 1100, zoom: 1.2, time: 0.6 } },
    { face: { who: 'npc:veil', dir: -1 } },
    { talk: 'c1_scene' },
    { fx: { kind: 'smoke', at: 1300 } },
    { do: { flag: 'c1_vl', set: 0 } },
    { wait: 0.6 },
    // 하웰·루시안·교수진·병사들
    { do: { flag: 'c1_kg', set: 1 } },
    { wait: 0.2 },
    { pose: { who: 'npc:corvus', motion: 'crouch', time: 90 }, wait: false },
    { cam: { x: 600, zoom: 1.1, time: 0.6 }, wait: false },
    { walk: { who: 'npc:guard_a1', to: 330, speed: 260 }, wait: false },
    { walk: { who: 'npc:guard_a2', to: 370, speed: 260 }, wait: false },
    { walk: { who: 'npc:prof_bow', to: 420, speed: 240 }, wait: false },
    { walk: { who: 'npc:prof_magic', to: 470, speed: 240 }, wait: false },
    { walk: { who: 'npc:prof_sword', to: 520, speed: 240 }, wait: false },
    { walk: { who: 'npc:lucian', to: 570, speed: 240 }, wait: false },
    { walk: { who: 'npc:howell', to: 620, speed: 260 } },
    { face: { who: 'player', dir: -1 } },
    { talk: 'c1_scene' },
    // 직업별
    { face: { who: 'npc:lucian', dir: 1 }, cls: ['warrior', 'mage'] },
    { fx: { kind: 'pulse', at: 'player', y: 420 }, cls: ['mage'] },
    { talk: 'c1_scene' },
    { do: { flag: 'c1_kg', set: 2 } },
    { cam: 'follow', time: 0.5 },
  ],
  // Q17-2: 학교 홀 (하웰·루시안·녹스·파말) → 협력자 증표 → 그날 밤 마을 광장 잔치 (1장 엔딩)
  c1_hall: [
    { do: { flag: 'c1_hl', set: 0 } },
    { do: { flag: 'c1_ed', set: 0 } },
    { lock: true },
    { ui: false },
    { walk: { who: 'player', to: 720 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 880, zoom: 1.2, time: 0.7 } },
    { talk: 'c1_scene' },
    // 하웰과 루시안이 홀을 떠남 (오른쪽)
    { walk: { who: 'npc:lucian', to: 1420, speed: 160 }, wait: false },
    { walk: { who: 'npc:howell', to: 1420, speed: 160 } },
    { face: { who: 'npc:pamal', dir: -1 } },
    { talk: 'c1_scene' },
    // ---- 엔딩: 그날 밤 마을 광장, 다시 열린 영주님의 생일잔치 ----
    { fade: 'out', time: 1 },
    { do: { flag: 'c1_party', set: 1 } },
    { go: { map: 'town', x: 900 } },
    { tint: 'night' },
    { cam: { x: 900, zoom: 1.15, time: 0.1 } },
    { fade: 'in', time: 1 },
    { talk: 'c1_scene' },
    // 합창단 아이들이 되찾은 악보로 축가
    { cam: { x: 'npc:choir_kid', zoom: 1.25, time: 0.7 } },
    { say: { who: 'npc:choir_kid', text: '♪ ~', life: 2.5 }, wait: 2 },
    { cam: { x: 'npc:mori', zoom: 1.25, time: 0.7 } },
    { talk: 'c1_scene' },
    // 광장 구석 기둥에 기대 선 녹스
    { cam: { x: 'npc:nox', zoom: 1.25, time: 0.8 } },
    { wait: 0.6 },
    { talk: 'c1_scene' },
    { walk: { who: 'npc:nox', to: 840, speed: 120 } },
    // 원소 불꽃: 불 · 물 · 바람
    { cam: { x: 900, zoom: 1, time: 0.8 } },
    { fx: { kind: 'firework', at: 700, y: 140 } },
    { wait: 0.6 },
    { fx: { kind: 'firework', at: 1000, y: 110 } },
    { wait: 0.6 },
    { fx: { kind: 'firework', at: 850, y: 90 } },
    { wait: 0.5 },
    { talk: 'c1_scene' },
    { fx: { kind: 'firework', at: 760, y: 120 } },
    { wait: 0.4 },
    { fx: { kind: 'firework', at: 940, y: 100 } },
    { wait: 0.4 },
    { fx: { kind: 'firework', at: 1100, y: 130 } },
    { wait: 1.6 },
    { fade: 'out', time: 1.5 },
    { notice: '메인스토리 1장 「까마귀의 둥지」 완료' },
    { do: { flag: 'c1_party', set: 2 } },
    { tint: null },
    { cam: 'follow', time: 0.1 },
    { fade: 'in', time: 1 },
  ],
  // Q3: 안개 늪지대에 처음 들어오면 리암이 멈춰 세움 (swamp enterScene)
  c1_swamp: [
    { lock: true },
    { ui: false },
    { cam: { x: 'npc:liam', zoom: 1.25, time: 0.8 } },
    { talk: 'liam' },
  ],
};

/** 서브퀘스트 「모리의 서당개 프로젝트」 도강 작전 (2026-12-04, 대사·연출 임시). 강의실 빈자리 x 620, 모리 520 */
const MORI: Record<string, CutStep[]> = {
  mori_class: [
    { lock: true },
    { ui: false },
    { walk: { who: 'player', to: 600 } },
    { face: { who: 'player', dir: 1 } },
    { face: { who: 'npc:mori_d', dir: 1 } },
    { cam: { x: 760, zoom: 1.2, time: 0.8 } },
    { say: { who: 'npc:prof', text: '자, 오늘은 마력의 흐름부터 짚어 보겠다.', life: 2.2 }, wait: 2.4 },
    { say: { who: 'npc:mori_d', text: '(초롱초롱)', life: 1.6 }, wait: 1.8 },
    { say: { who: 'npc:prof', text: '음? 거기 머리가 독특한 학생.', life: 2 }, wait: 2.2 },
    { say: { who: 'npc:mori_d', text: '네, 넵?!', life: 1.4 }, wait: 1.6 },
    { say: { who: 'npc:prof', text: '자세가 아주 모범적이군. 다들 본받도록.', life: 2.2 }, wait: 2.4 },
    { say: { who: 'npc:mori_d', text: '가, 감사합니다!', life: 1.6 }, wait: 1.8 },
    { fade: 'out', time: 0.8 },
    { do: { flag: 'mori_class', set: 1 } },
    { go: { map: 'school', x: 1060 } },
    { cam: 'follow', time: 0 },
    { fade: 'in', time: 0.8 },
  ],
};

// ---- 검사 1라인 개인 스토리 1막 (2026-12-05). 대사는 npcs.ts 의 em_scene (플래그 em_s) ----
const EMBER_STORY: Record<string, CutStep[]> = {
  // 학교에 들어오면: 휴교 공지 → 고향 편지 → 훈련장으로
  em_start: [
    { do: { flag: 'em_s', set: 0 } },
    { lock: true },
    { notice: '마법학교 임시 휴교(방학) 공지' },
    { talk: 'em_scene' },
    { do: { quest: 'give', id: 'em1' } },
  ],
  // 개인 훈련장: 바르크 교수 → 협곡 추천
  em_barg: [
    { do: { flag: 'em_s', set: 1 } },
    { lock: true },
    { walk: { who: 'npc:prof_sword', to: 'player', speed: 200 } },
    { face: { who: 'player', dir: 1 } },
    { talk: 'em_scene' },
    { fade: 'out', time: 0.4 },
    { do: { quest: 'report', id: 'em1' } },
    { do: { quest: 'give', id: 'em2' } },
    { fade: 'in', time: 0.4 },
  ],
  // 협곡 5층 명상 → 속삭임 → 음침해짐 → 끝나면 1차 결계전 (맵이 canyon_trial 로 바뀜)
  em_meditate: [
    { do: { flag: 'em_s', set: 2 } },
    { lock: true },
    { pose: { who: 'player', motion: 'crouch', time: 1.6 } },
    { talk: 'em_scene' },
    { tint: 'gloom' },
    { fx: { kind: 'wave', at: 'player' } },
    { wait: 1 },
    { do: { flag: 'em_s', set: 3 } },
    { talk: 'em_scene' },
    { do: { flag: 'em_med', set: 1 } },
  ],
  // 1차 결계전 뒤: 짙어지는 속삭임 연출 → 검을 다시 고쳐 잡고 2차 결계전 (canyon_trial2)
  em_whisper_raid: [
    { lock: true },
    { tint: 'gloom' },
    { pose: { who: 'player', motion: 'crouch', time: 2.0 } },
    { whisper: true },
    { wait: 2.5 },
    { do: { flag: 'em_s', set: 4 } },
    { talk: 'em_scene' },
    { whisper: false },
    { do: { quest: 'report', id: 'em2' } },
    { do: { quest: 'give', id: 'em2b' } },
    { go: { map: 'canyon_trial2', x: 300 } },
  ],
  // 2차 [???] 처치 뒤: 1층에서 탈진 + 환청 → 장일도
  em_collapse: [
    { do: { flag: 'em_s', set: 5 } },
    { lock: true },
    { fade: 'out', time: 0.4 },
    { go: { map: 'canyon_rest', x: 600 } },
    { tint: 'gloom' },
    { fade: 'in', time: 0.6 },
    { whisper: true },
    { pose: { who: 'player', motion: 'crouch', time: 6 } },
    { walk: { who: 'npc:jang', to: 'player', speed: 300 }, wait: false },
    { pose: { who: 'player', motion: 'crouch', time: 3 } },
    { whisper: false },
    { tint: null },
    { face: { who: 'player', dir: 1 } },
    { talk: 'em_scene' },
    { fade: 'out', time: 0.6 },
    { do: { quest: 'report', id: 'em2b' } },
    { fade: 'in', time: 0.6 },
  ],
  // 마지막 보고(전직) 뒤: 장일도가 떠남 → 바르크 교수가 찾아옴 → 1막 끝
  em_final: [
    { lock: true },
    { fade: 'out', time: 0.8 },
    { do: { flag: 'em_gone', set: 1 } },
    { do: { flag: 'em_s', set: 6 } },
    { wait: 0.8 },
    { fade: 'in', time: 0.8 },
    { walk: { who: 'npc:prof_sword', to: 'player', speed: 180 } },
    { talk: 'em_scene' },
    { fade: 'out', time: 0.6 },
    { do: { flag: 'em_barg2', set: 1 } },
    { fade: 'in', time: 0.6 },
  ],
};

/** 미지의 공간: 일곱 잔상이 안개 속에서 걸어 나와 둘러섬 (가장 멀리 걷는 잔상이 도착할 때까지 기다림) */
/** 현실 복귀 (화면이 어두운 상태에서): 훈련장 지하 → 엘린 교수 → 엘리멘탈리스트 전직 → 엘린 교수는 강의실로 */
const EL_RETURN: CutStep[] = [
  { do: { flag: 'el_s', set: 7 } },
  { go: { map: 'training_under', x: 500 } },
  { cam: 'follow', time: 0 },
  { ui: true },
  { fade: 'in', time: 1 },
  { walk: { who: 'npc:prof_magic', to: 'player', speed: 220 } },
  { face: { who: 'player', dir: 1 } },
  { talk: 'el_scene' },
  { do: { flag: 'el_return', set: 1 } },
  { do: { quest: 'report', id: 'el6' } },
  // 1막 끝: 엘린 교수는 강의실로 (교탁 대신 다시 교수님)
  { do: { flag: 'el_back', set: 1 } },
];
const farthestSeven = EL_SEVEN.reduce((best, o, i) => (Math.abs(o.to - o.from) > Math.abs(EL_SEVEN[best].to - EL_SEVEN[best].from) ? i : best), 0);
const sevenWalk: CutStep[] = EL_SEVEN.map((o, i) => ({ walk: { who: `npc:${o.id}` as Who, to: o.to, speed: 150 }, wait: i === farthestSeven ? undefined : false }));
const sevenFace: CutStep[] = EL_SEVEN.map(o => ({ face: { who: `npc:${o.id}` as Who, dir: (o.to < VOID_SPACE.gem ? 1 : -1) as 1 | -1 } }));

// ---- 마법사 개인 스토리 1막 (2026-12-06). 대사는 npcs.ts 의 el_scene (플래그 el_s) ----
const ELEM_STORY: Record<string, CutStep[]> = {
  // 엘린봇을 쓰러뜨리는 순간: 미지의 공간 (안개·역광). 보석에게 말을 걸면 이어짐
  el_void: [
    { lock: true },
    { fade: 'out', time: 0 },
    { do: { quest: 'report', id: 'el4' } },
    { face: { who: 'player', dir: 1 } },
    { fade: 'in', time: 1.6 },
    { cam: { x: VOID_SPACE.gem, zoom: 1.2, time: 1.2 } },
    { wait: 1.2 },
    { cam: 'follow', time: 0.8 },
  ],
  // 보석 대화 뒤: 일곱 잔상 → 깨진 말 → 빛 → 훈련장 지하로 돌아와 엘린 교수 → 엘리멘탈리스트 전직
  el_seven: [
    { do: { flag: 'el_s', set: 6 } },
    { lock: true },
    { ui: false },
    { walk: { who: 'player', to: 780 } },
    { face: { who: 'player', dir: 1 } },
    { cam: { x: 860, zoom: 1.1, time: 1 } },
    ...sevenWalk,
    ...sevenFace,
    { wait: 0.6 },
    { talk: 'el_scene' },
    { fx: { kind: 'pulse', at: 'player' } },
    { wait: 0.8 },
    { fade: 'out', time: 1 },
    { do: { flag: 'el_seen', set: 1 } },
    { do: { quest: 'report', id: 'el5' } },
    { do: { quest: 'give', id: 'el6' } },
    ...EL_RETURN,
  ],
  // 현실 복귀가 끊겼을 때 다시 (미지의 공간 보석 · 훈련장 지하 엘린 교수에게 말 걸면)
  el_return: [{ lock: true }, { fade: 'out', time: 0.6 }, ...EL_RETURN],
  // 학교에 들어오면: 기숙사 → 마력탄이 튀어 작은 폭발 → 동급생 · 훈련교관 둘 → 엘린 교수님께
  el_start: [
    { do: { flag: 'el_s', set: 0 } },
    { lock: true },
    { fade: 'out', time: 0.5 },
    { go: { map: 'dorm', x: 560 } },
    { face: { who: 'player', dir: 1 } },
    { face: { who: 'npc:warrior_friend', dir: -1 } },
    { face: { who: 'npc:archer_friend', dir: -1 } },
    { fade: 'in', time: 0.6 },
    { pose: { who: 'player', motion: 'attack' } },
    { fx: { kind: 'pulse', at: 'player' } },
    { talk: 'el_scene' },
    { fx: { kind: 'boom', at: 'player' } },
    { fx: { kind: 'smoke', at: 'player' } },
    { wait: 1 },
    { talk: 'el_scene' },
    { walk: { who: 'npc:leon', to: 330, speed: 280 }, wait: false },
    { walk: { who: 'npc:kyla', to: 250, speed: 280 } },
    { face: { who: 'player', dir: -1 } },
    { talk: 'el_scene' },
    { do: { quest: 'give', id: 'el1' } },
    { walk: { who: 'player', to: 140, speed: 300 }, wait: false },
    { say: { who: 'npc:warrior_friend', text: '...또 뛰어갔네.', life: 1.8 }, wait: 1.8 },
    { say: { who: 'npc:archer_friend', text: '별일 아니면 좋겠는데.', life: 2 }, wait: 2 },
  ],
  // 마법학과 강의실: 엘린 교수 · 루시안 → 루시안이 나감 → 촉매 이야기
  el_class: [
    { do: { flag: 'el_s', set: 3 } },
    { lock: true },
    { face: { who: 'player', dir: 1 } },
    { face: { who: 'npc:lucian', dir: 1 } },
    { cam: { x: 760, zoom: 1.15, time: 0.8 } },
    { talk: 'el_scene' },
    { walk: { who: 'npc:lucian', to: 20, speed: 240 } },
    { face: { who: 'player', dir: 1 } },
    { talk: 'el_scene' },
    { fade: 'out', time: 0.5 },
    { do: { quest: 'report', id: 'el1' } },
    { do: { quest: 'give', id: 'el2' } },
    { go: { map: 'classroom_magic', x: 560 } },
    { cam: 'follow', time: 0 },
    { fade: 'in', time: 0.5 },
  ],
  // 촉매 보고 뒤: 엘린 교수가 강의실을 나감 → 다시 들어오면 [교탁]
  el_leave: [
    { lock: true },
    { walk: { who: 'npc:prof', to: 70, speed: 220 } },
    { fade: 'out', time: 0.5 },
    { go: { map: 'classroom_magic', x: 560 } },
    { fade: 'in', time: 0.5 },
  ],
  // 훈련장 지하: 엘린 교수의 시험 설명
  el_under: [
    { do: { flag: 'el_s', set: 5 } },
    { lock: true },
    { walk: { who: 'npc:prof_magic', to: 'player', speed: 200 } },
    { face: { who: 'player', dir: 1 } },
    { talk: 'el_scene' },
    { fade: 'out', time: 0.5 },
    { do: { quest: 'report', id: 'el3' } },
    { do: { quest: 'give', id: 'el4' } },
    { go: { map: 'training_trial', x: 400 } },
    { fade: 'in', time: 0.5 },
  ],
};

export const CUTSCENES: Record<string, CutStep[]> = {
  ...MORI,
  ...TUT,
  ...C1,
  ...EMBER_STORY,
  ...ELEM_STORY,
  mg_steal: steal('npc:mage_friend'),
  // 마법사 직업: 동급생 검사와 함께
  mg_steal_w: steal('npc:warrior_friend'),
  // ---- 이야기 장치 테스트용 (시나리오가 들어오면 지움). 대사는 전부 임시 ----
  test: [
    { lock: true },
    { walk: { who: 'player', to: 440 } },
    { ui: false },
    { cam: { x: 'npc:story_test', zoom: 1.5, time: 1 } },
    { say: { who: 'npc:story_test', text: '컷신 테스트 1', life: 1.5 }, wait: 1.5 },
    { walk: { who: 'npc:story_test', to: 'player' } },
    { face: { who: 'player', dir: -1 } },
    { pose: { who: 'player', motion: 'crouch', time: 0.8 } },
    { say: { who: 'player', text: '컷신 테스트 2', life: 1.5 }, wait: 1.5 },
    { pose: { who: 'player', motion: 'jump' } },
    { pose: { who: 'player', motion: 'attack' } },
    { walk: { who: 'player', to: 420 } },
    { walk: { who: 'npc:story_test', to: 340 } },
    { cam: 'follow', time: 0.8 },
    { ui: true },
    { lock: false },
    { talk: 'story_test' },
  ],
  // 몬스터 연출 테스트: 불 슬라임 등장 → 카메라·말풍선·점프·다가옴 → 진짜 몬스터로 바뀌고 컷신 끝나면 싸움
  test_mob: [
    { lock: true },
    { ui: false },
    { walk: { who: 'player', to: 600 } },
    { mob: { id: 'boss', elem: 'fire', x: 1010 } },
    { cam: { x: 'mob:boss', zoom: 1.6, time: 0.8 } },
    { say: { who: 'mob:boss', text: '!', life: 1 }, wait: 0.6 },
    { pose: { who: 'mob:boss', motion: 'jump' } },
    { pose: { who: 'mob:boss', motion: 'crouch', time: 0.5 } },
    { walk: { who: 'mob:boss', to: 'player', speed: 120 }, wait: false },
    { cam: { x: 'player', zoom: 1.2, time: 1.2 } },
    { fight: { who: 'mob:boss', tag: 'test_boss' } },
    { cam: 'follow', time: 0.5 },
  ],
};
