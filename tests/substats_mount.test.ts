// 부스탯 (포인트·비용·효과) · 탈것 (사기·타기·쿨타임·무적)
import { describe, expect, it } from 'vitest';
import { World, TICK } from '../shared/sim/World';
import { newSave, deriveStats, normalizeSave } from '../shared/sim/save';
import { applyAction } from '../shared/rules/progress';
import { subPoints } from '../shared/rules/substats';
import { SUB } from '../shared/data/substats';
import { MOUNT, MOUNTS } from '../shared/data/mounts';
import type { PlayerState } from '../shared/sim/entities';

const run = (w: World, sec: number) => { for (let i = 0; i < sec / TICK; i++) w.step(new Map()); };

describe('부스탯', () => {
  it('Lv 10 부터 레벨마다 1 포인트, 그 전에는 못 올림', () => {
    const s = newSave('t', 'warrior', 'M');
    s.level = 9;
    expect(subPoints(s)).toBe(0);
    expect(applyAction(s, { type: 'subStat', stat: 'precision' }, 0).ok).toBe(false);
    s.level = 10;
    expect(subPoints(s)).toBe(1);
    s.level = 20;
    expect(subPoints(s)).toBe(11);
  });
  it('n 단계 → n+1 단계는 n+1 포인트, 최대 10 단계', () => {
    const s = newSave('t', 'warrior', 'M');
    s.level = 12; // 3 포인트
    expect(applyAction(s, { type: 'subStat', stat: 'precision' }, 0).ok).toBe(true); // 1
    expect(applyAction(s, { type: 'subStat', stat: 'precision' }, 0).ok).toBe(true); // 2
    expect(subPoints(s)).toBe(0);
    expect(applyAction(s, { type: 'subStat', stat: 'precision' }, 0).ok).toBe(false);
    s.level = 200;
    for (let i = 0; i < 20; i++) applyAction(s, { type: 'subStat', stat: 'precision' }, 0);
    expect(s.sub.precision).toBe(SUB.maxStep);
  });
  it('효과가 능력치에 들어감', () => {
    const s = newSave('t', 'warrior', 'M');
    const base = deriveStats(s);
    s.sub = { precision: 2, keen: 1, flow: 3 };
    const st = deriveStats(s);
    expect(st.crit).toBeCloseTo(base.crit + 0.02);
    expect(st.critDmg).toBeCloseTo(0.05);
    expect(st.cdr).toBeCloseTo(0.045);
  });
  it('예전 저장에 부스탯이 없어도 불러와짐', () => {
    const s = newSave('t', 'warrior', 'M') as unknown as Record<string, unknown>;
    delete s.sub; delete s.mounts; delete s.riding;
    const n = normalizeSave(s as never);
    expect(n.sub).toEqual({});
    expect(n.mounts).toEqual([]);
    expect(n.riding).toBe(null);
  });
});

describe('탈것', () => {
  it('한 번만 살 수 있음', () => {
    const s = newSave('t', 'warrior', 'M');
    s.gold = MOUNTS.old_cart.price * 2;
    expect(applyAction(s, { type: 'mountBuy', mount: 'old_cart' }, 0).ok).toBe(true);
    expect(applyAction(s, { type: 'mountBuy', mount: 'old_cart' }, 0).ok).toBe(false);
    expect(s.gold).toBe(MOUNTS.old_cart.price);
  });
  it('타면 빨라지고 안 맞고, 쿨타임 동안은 못 내림', () => {
    const w = new World('field', 1);
    const s = newSave('t', 'warrior', 'M');
    s.mounts = ['old_cart'];
    const p = w.addPlayer('p', s, 600);
    run(w, 0.5);
    expect(w.toggleMount(p)).toBe(true);
    expect(s.riding).toBe('old_cart');
    expect(w.toggleMount(p)).toBe(false);
    const hp = p.hp;
    (w as unknown as { hurtPlayer(p: PlayerState, d: number, dir: number): void }).hurtPlayer(p, 50, 1);
    expect(p.hp).toBe(hp);
    run(w, MOUNT.cooldown + 0.1);
    expect(w.toggleMount(p)).toBe(true);
    expect(s.riding).toBe(null);
  });
});
