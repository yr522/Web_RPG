// 플레이어에게 걸린 버프·디버프 (체력 바 위 아이콘 줄). 아이콘 그림이 생기기 전까지는 색 네모
import type { Enemy, PlayerState } from '../sim/entities';
import { EL_RESON, FIRE_SWORD } from './job';
import { HAEBANG_TIME } from '../sim/skills/mage';
import { GOLEM_AI, SLOW_DEBUFF, corvusAuraRadius } from './monsters';

export type BuffId = 'haebang' | 'firesword' | 'arcana' | 'stun' | 'slow' | 'magi_in' | 'magi_out' | 'magi_rot';

export const BUFFS: Record<BuffId, { name: string; color: string; debuff?: boolean; unit?: string }> = {
  haebang: { name: '마력 해방', color: '#b388ff' },
  firesword: { name: '불의 검', color: '#ff5a3c' },
  // 오원소 공명 중첩
  arcana: { name: '아르카나', color: '#e8c8ff', unit: '중첩' },
  stun: { name: '기절', color: '#ffd84a', debuff: true },
  slow: { name: '둔화', color: '#e0b040', debuff: true },
  // (진) 코르버스 마기 오라: 안 = 시야 침식, 밖 = 내 피해 억압 (단계 1~3)
  magi_in: { name: '마기 침식', color: '#6a2aa0', debuff: true },
  magi_out: { name: '마기 억압', color: '#a8304e', debuff: true },
  // 최대 HP 를 깎는 마기 침식 중첩 (노멀부터)
  magi_rot: { name: '마기 중독', color: '#2e0a3a', debuff: true },
};

/** 지금 걸린 버프들: 남은 시간 / 전체 시간 */
export function playerBuffs(p: PlayerState, enemies: readonly Enemy[] = []): { id: BuffId; t: number; max: number; level?: number }[] {
  const out: { id: BuffId; t: number; max: number; level?: number }[] = [];
  if (p.buffT > 0) out.push({ id: 'haebang', t: p.buffT, max: HAEBANG_TIME });
  if (p.fireSwordT > 0) out.push({ id: 'firesword', t: p.fireSwordT, max: FIRE_SWORD.time });
  if (p.arcana.n > 0) out.push({ id: 'arcana', t: p.arcana.t, max: EL_RESON.time, level: p.arcana.n });
  if (p.stunT > 0) out.push({ id: 'stun', t: p.stunT, max: GOLEM_AI.stunTime });
  if (p.slowT > 0) out.push({ id: 'slow', t: p.slowT, max: SLOW_DEBUFF.time });
  if (Math.floor(p.rot) > 0) out.push({ id: 'magi_rot', t: 1, max: 1, level: Math.floor(p.rot) });
  // 마기 오라: 단계가 있는 동안 계속 (남은 시간 없음)
  const c = enemies.find(e => e.mob === 'true_corvus' && !e.dead && (e.aura ?? 0) > 0);
  if (c) {
    const inside = Math.hypot(p.x + p.w / 2 - (c.x + c.w / 2), p.y + p.h / 2 - (c.y + c.h / 2)) <= corvusAuraRadius(c.phase, c.aura ?? 0);
    out.push({ id: inside ? 'magi_in' : 'magi_out', t: 1, max: 1, level: c.aura });
  }
  return out;
}
