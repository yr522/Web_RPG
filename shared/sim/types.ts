// 시뮬레이션 ↔ 화면 사이에 오가는 것들.
// 입력은 "명령", 결과는 "이벤트". 나중에 멀티가 되면 이 둘이 그대로 네트워크로 오간다.
import type { MapId } from '../data/maps';
import type { SlotKey } from '../data/classes';

export type EntityId = string;

/** 한 틱 동안의 플레이어 입력 */
export interface Command {
  /** -1 왼쪽, 0 정지, 1 오른쪽 */
  move: -1 | 0 | 1;
  up: boolean;
  down: boolean;
  /** 이번 틱에 새로 눌렀는지 (누르고 있는 동안 계속 true 아님) */
  jumpPressed: boolean;
  upPressed: boolean;
  /** 이번 틱에 새로 누른 스킬 슬롯 */
  skillPressed: SlotKey[];
  /** 지금 누르고 있는 스킬 슬롯 (꾹 누르기·연타용) */
  skillHeld: SlotKey[];
  potionPressed: ('hp' | 'mp')[];
  /** 탈것 타기·내리기 (V) */
  mountPressed: boolean;
  /** 촉매 전환 (C, 촉매 시험 맵에서만) */
  swapPressed?: boolean;
}

export const emptyCommand = (): Command => ({
  move: 0, up: false, down: false, jumpPressed: false, upPressed: false, skillPressed: [], skillHeld: [], potionPressed: [], mountPressed: false, swapPressed: false,
});

export type GameEvent =
  | { type: 'portal'; playerId: EntityId; to: MapId; toX: number; toY?: number; confirm?: string; boss?: string; choose?: { label: string; to: MapId; toX: number }[] }
  | { type: 'mapEnter'; playerId: EntityId; map: MapId }
  | { type: 'notice'; playerId: EntityId; text: string }
  /** NPC 앞에서 ↑ */
  | { type: 'interact'; playerId: EntityId; npc: string }
  /** 머리 위 말풍선 (who = 플레이어 id 또는 'npc:<NPC id>'). 시나리오 장면용 */
  | { type: 'say'; who: string; text: string; life?: number }
  /** 머리 위에 떠오르는 글자 (피해, 회복 등) */
  /**
   * stack = 맞은 몬스터 id (같은 몬스터의 데미지 그룹), crit = 치명타(별 표시),
   * react = 이 타격이 터뜨린 원소 반응 (윗줄에 반응 이름 + 위 color → 아래 color2 그라데이션 숫자)
   */
  | { type: 'float'; x: number; y: number; text: string; color: string; size?: number; life?: number; stack?: EntityId; crit?: boolean; react?: { name?: string; nameColor?: string; text: string; color: string; color2: string } }
  /** 화면 가운데 큰 글씨 */
  | { type: 'banner'; playerId: EntityId; text: string; color?: string }
  /** 화면 오른쪽 아래 시스템 로그 한 줄 (경험치·골드·아이템 획득 등, 2026-12-01) */
  | { type: 'log'; playerId: EntityId; text: string; color?: string }
  /** 몬스터가 맞음 (화면 흔들림·멈칫·번쩍임용) */
  | { type: 'hit'; enemyId: EntityId; heavy: boolean; reaction: boolean }
  /** 이펙트 (검기, 원 퍼짐 등) */
  | { type: 'fx'; fx: Fx }
  | { type: 'died'; playerId: EntityId }
  /** 화면 흔들림 (보스 공격 등) */
  | { type: 'shake'; amount: number }
  | { type: 'kill'; playerId: EntityId; enemyId: EntityId; tag?: string }
  /** 퀘스트 완료 조건을 채움 (장면 전환 등) */
  | { type: 'questReady'; playerId: EntityId; quest: string }
  /** 화면: 이 컷신 재생 */
  | { type: 'cutscene'; id: string };

export type Fx =
  | { kind: 'arc'; x: number; y: number; face: number; r: number; a0: number; a1: number; color: string; w: number; life: number }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; w: number; life: number }
  /** 궤적: 한 번에 그려졌다가 서서히 가늘어지며 사라짐 (그림자 화살) */
  /** proj 가 있으면 그 화살의 깃 끝을 따라 선이 늘어나다가, 화살이 맞히거나 사라지면 멈추고 서서히 사라짐 */
  | { kind: 'streak'; x1: number; y1: number; x2: number; y2: number; color: string; w: number; life: number; proj?: string }
  /** 모으기: 큰 원이 점점 줄어들어 끝날 때 가운데(x, y)로 모임 (그림자 화살 선딜) */
  | { kind: 'charge'; x: number; y: number; color: string; r0: number; r1: number; life: number }
  | { kind: 'ring'; x: number; y: number; color: string; r0: number; r1: number; life: number }
  /** 잔상. owner 가 있으면 그 플레이어의 지금 모습을 본뜬 그림 (없으면 네모) */
  | { kind: 'ghost'; x: number; y: number; w: number; h: number; color: string; life: number; owner?: string }
  /** 일륜십자섬 잔상: 가운데 (x, y), 가로·세로 두 줄기 */
  | { kind: 'cross'; x: number; y: number; wide: { w: number; h: number }; tall: { w: number; h: number }; color: string; life: number }
  /** 원소 기둥: x = 가운데, by = 바닥 */
  | { kind: 'pillar'; x: number; by: number; w: number; h: number; color: string; life: number }
  /** 원소 파도 한 칸: x = 왼쪽, y = 바닥 */
  | { kind: 'flame'; x: number; y: number; w: number; h: number; color: string; life: number }
  /** 화살비 범위 (땅까지 세로 띠) */
  | { kind: 'zone'; x: number; w: number; color: string; life: number }
  /**
   * 그림 이펙트 (client/src/scenes/vfx.ts 의 이름). owner 가 있으면 그 플레이어를 따라감: (x, y) 대신 몸 가운데 + (dx × 바라보는 방향, dy).
   * color 가 있으면 그 색을 입힘 (원소 색). flipY = 위아래 뒤집기. life 는 쓰지 않음 (그림이 끝나면 사라짐)
   */
  /** 후방 도약 화살: (sx, sy) 에서 나타나 (x, y) = 박히는 촉 끝으로 fly 초 동안 날아감. 나타나기·사라지기 박자는 DOYAK.arrow */
  | { kind: 'droparrow'; x: number; y: number; sx: number; sy: number; fly: number; color?: string; life: number }
  | { kind: 'anim'; anim: string; x: number; y: number; face: number; owner?: string; dx?: number; dy?: number; color?: string; flipY?: boolean; scale?: number; /** 설치기처럼 오래 있는 그림: 생김 → hold 초 동안 반복 → 사라짐 (그림에 in·loop·out 구간이 있을 때) */ hold?: number; life: number };
