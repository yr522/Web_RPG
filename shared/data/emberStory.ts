// 검사 1라인 개인 스토리 1막 (전반): 조건과 환청 글. 흐름 원본 document/scenario/전직_1막_검사_초안.md
// (maps.ts · npcs.ts 가 같이 가져다 씀. 순환을 피하려고 여기는 타입만 가져옴)
import type { Cond } from './npcs';

/** 시작: 검사 · Lv 20 · 메인스토리 1장 완료, 아직 안 받음. 마법사·궁수 스토리는 아직 없음 */
export const EM_START: Cond = { all: [{ cls: 'warrior' }, { level: { gte: 20 } }, { quest: 'c1q17b', state: 'done' }, { quest: 'em1', state: 'none' }] };
/** 협곡 꼭대기 명상을 기다리는 중 */
export const EM_MEDITATE: Cond = { all: [{ quest: 'em2', state: 'active' }, { flag: 'em_med', lt: 1 }] };
/** 결계전 중 (명상 뒤 ~ [???] 를 다 잡기 전) */
export const EM_TRIAL: Cond = { all: [{ quest: 'em2', state: 'active' }, { flag: 'em_med', gte: 1 }] };
/** 다 잡고 탈진 장면을 기다리는 중 */
export const EM_COLLAPSE: Cond = { quest: 'em2', state: 'ready' };

/** 결계전: 웨이브 수 × 한 웨이브 마릿수 */
export const EM_WAVES = 3;
export const EM_WAVE_SIZE = 10;

/** 결계에 막혔을 때 뜨는 말 */
export const EM_SEALED = '결계에 막혀 나갈 수 없다.';

/**
 * 탈진 환청: 화면 곳곳에 흐린 글이 불규칙하게 나타났다 사라짐 (마신의 속삭임 + 가족의 속삭임, 대사 임시). {이름} = 플레이어 이름
 */
export const WHISPERS = {
  demon: ['네가 그랬잖아.', '또 놓칠 거야.', '검을 놓지 마… 베어.', '너는 지키지 못해.', '그때처럼 하면 돼.', '나를 받아들여.'],
  family: ['{이름}, 밥은 먹었니?', '괜찮아, 네 잘못이 아니야.', '아프지 마.', '언제 돌아오니?', '나도 내 길을 찾아볼게.', '다치지만 말아라.'],
};
/**
 * 글이 뜨는 자리 (게임 화면 비율). 메뉴·퀘스트 칸(왼쪽) · 맵 이름·미니맵(오른쪽 위) · HP·스킬 칸·로그(아래)를 피함.
 * every = 새 글 간격(초, 최소~최대), life = 한 글이 떠 있는 시간(초)
 */
export const WHISPER_AREA = { x: [0.24, 0.68], y: [0.2, 0.64], every: [0.25, 0.8], life: [1.8, 3] } as const;
