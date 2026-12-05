// 1차 전직 「불씨지기」: 해금·보존·공격력 도약·스킬 8종·연타 호출
import { describe, expect, it } from 'vitest';
import { World, TICK } from '../shared/sim/World';
import { EMBER } from '../shared/data/job';
import { SKILLS, SLOT_KEYS } from '../shared/data/classes';
import { deriveStats, newSave, normalizeSave, type SaveData } from '../shared/sim/save';
import { applyAction, keySkill, learnable, learned } from '../shared/rules/progress';
import { completeEmber, isEmber } from '../shared/rules/job';
import { addItem } from '../shared/rules/inventory';
import { profQuests } from '../shared/rules/quests';
import { emptyCommand, type Command, type GameEvent } from '../shared/sim/types';
import { GROUND_Y } from '../shared/data/maps';
import type { Enemy, PlayerState } from '../shared/sim/entities';

type Inside = { spawnEnemy(mob: string, x: number, elem: null, y?: number): Enemy };

function emberSave(level = 25, learn: string[] = EMBER.skills): SaveData {
  const s = newSave('t', 'warrior', 'M');
  s.level = level;
  completeEmber(s);
  for (const id of learn) if (!EMBER.granted.includes(id)) s.learned[id] = SKILLS[id].elements[0] ?? null;
  s.skillKeys = { Z: 'ilseom', Q: 'ember_wave', W: 'ember_flash', E: 'ember_wheel', R: 'ember_draw', A: 'ember_cross' };
  return s;
}

/** 빈 방 + 안 움직이는 허수 몬스터. 난수 0.5 = 피해 편차 없음, 치명타 없음 */
function arena(s: SaveData, dists: number[] = [60]) {
  const w = new World('golem_room', 1);
  (w as unknown as { rng: () => number }).rng = () => 0.5;
  for (const e of w.enemies) { e.dead = true; e.once = true; }
  w.orb = null;
  const p = w.addPlayer('p', s, 600);
  p.face = 1;
  const mobs = dists.map(d => {
    const e = (w as unknown as Inside).spawnEnemy('guard_c', 600 + p.w / 2 + d, null);
    e.x -= e.w / 2; e.y = GROUND_Y - e.h; e.maxHp = e.hp = 1e7; e.held = true; e.once = true;
    return e;
  });
  const events: GameEvent[] = [];
  const step = (cmd: Command = emptyCommand()) => { p.invT = 5; events.push(...w.step(new Map([['p', cmd]]))); };
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec / TICK); i++) step(); };
  const press = (key: (typeof SLOT_KEYS)[number]) => { const c = emptyCommand(); c.skillPressed = [key]; step(c); };
  return { w, p, mobs, events, run, press };
}

const lost = (e: Enemy) => 1e7 - e.hp;
const near = (got: number, want: number, tol = 3) => { expect(got).toBeGreaterThanOrEqual(want - tol); expect(got).toBeLessThanOrEqual(want + tol); };
const FIRE = 1.06;
const reset = (p: PlayerState) => { p.cd = {}; p.mp = p.stats.maxMp; };

describe('전직 틀', () => {
  it('일반 상태에서는 전직 스킬이 안 열리고, 예전 전직 시험도 없음', () => {
    const s = newSave('t', 'warrior', 'M');
    s.level = 25;
    expect(isEmber(s)).toBe(false);
    expect(learnable(s).some(id => id.startsWith('ember'))).toBe(false);
    expect(profQuests(s).some(q => q.id === 'adv')).toBe(false);
    expect(applyAction(s, { type: 'learn', skill: 'ember_wave', element: 'fire' }, 0).ok).toBe(false);
  });
  it('마법사·궁수는 전직할 수 없음', () => {
    for (const cls of ['mage', 'archer'] as const) {
      const s = newSave('t', cls, 'M');
      expect(completeEmber(s)).toBe(false);
      s.flags[EMBER.flag] = 1;
      expect(isEmber(s)).toBe(false);
    }
  });
  it('공격력이 정확히 +40%', () => {
    const s = newSave('t', 'warrior', 'M');
    s.level = 23;
    const before = deriveStats(s);
    completeEmber(s);
    expect(deriveStats(s).atk).toBeCloseTo(before.atk * 1.4, 8);
    expect(deriveStats(s).punchAtk).toBeCloseTo(before.punchAtk * 1.4, 8);
  });
  it('레벨 23 / 24 / 25 에 차례로 배울 수 있고 불씨의 의지는 바로', () => {
    const s = newSave('t', 'warrior', 'M');
    completeEmber(s);
    const at = (lv: number) => { s.level = lv; return learnable(s).filter(id => id.startsWith('ember')); };
    expect(at(22)).toEqual([]);
    expect(at(23)).toEqual(['ember_slash', 'ember_wave', 'ember_flash', 'ember_wheel']);
    expect(at(24)).toContain('ember_draw');
    expect(at(24)).not.toContain('ember_cross');
    expect(at(25)).toEqual(expect.arrayContaining(['ember_mirror', 'ember_cross']));
    expect(learned(s, 'ember_will')).toBe(true);
    expect(applyAction(s, { type: 'learn', skill: 'ember_wave', element: 'fire' }, 0).ok).toBe(true);
  });
  it('스킬트리 초기화 주문서를 써도 전직 스킬·레벨·전직 상태는 남음', () => {
    const s = emberSave();
    s.learned.ilseom = 'fire';
    s.skillLevels = { ilseom: 3, ember_wave: 4 };
    addItem(s, 'reset');
    expect(applyAction(s, { type: 'useReset' }, 0).ok).toBe(true);
    expect(isEmber(s)).toBe(true);
    expect(s.learned.ilseom).toBeUndefined();
    for (const id of EMBER.skills) expect(learned(s, id)).toBe(true);
    expect(s.skillLevels).toEqual({ ember_wave: 4 });
    expect(s.skillPts).toBe(2);
  });
  it('패시브(불씨의 의지·명경지수)는 레벨이 없음', () => {
    const s = emberSave();
    s.skillPts = 3;
    expect(applyAction(s, { type: 'skillUp', skill: 'ember_mirror' }, 0).ok).toBe(false);
    expect(applyAction(s, { type: 'skillUp', skill: 'ember_will' }, 0).ok).toBe(false);
  });
  it('불씨베기로 대체된 일섬에는 SP 를 못 씀', () => {
    const s = emberSave();
    s.learned.ilseom = 'fire';
    s.skillPts = 1;
    expect(applyAction(s, { type: 'skillUp', skill: 'ilseom' }, 0).ok).toBe(false);
    expect(applyAction(s, { type: 'skillUp', skill: 'ember_slash' }, 0).ok).toBe(true);
  });
  it('저장을 다시 불러와도 키가 남고, 불씨베기를 배우면 Z 가 바뀜', () => {
    const s = normalizeSave(emberSave());
    expect(s.skillKeys.Q).toBe('ember_wave');
    expect(keySkill(s, 'Z')).toBe('ember_slash');
    delete s.learned.ember_slash;
    expect(keySkill(s, 'Z')).not.toBe('ember_slash');
  });
});

describe('불씨지기 스킬', () => {
  it('불씨베기: 0.70 (불 +6%), 최대 2체', () => {
    const { p, mobs, run, press } = arena(emberSave(), [30, 40, 50]);
    press('Z'); run(0.15);
    near(lost(mobs[0]), p.stats.atk * 0.7 * FIRE);
    expect(mobs.filter(e => lost(e) > 0)).toHaveLength(2);
  });
  it('화염검기: 1.95 관통 + 불의 검 7초 + 화상 4틱', () => {
    const { p, mobs, run, press } = arena(emberSave(), [60, 200, 340]);
    press('Q'); run(0.5);
    expect(p.fireSwordT).toBeGreaterThan(6);
    for (const e of mobs) near(lost(e), p.stats.atk * 1.95 * FIRE);
    const hit = lost(mobs[0]);
    run(4);
    near(lost(mobs[0]) - hit, p.stats.atk * 0.48 * FIRE);
    expect(mobs[0].record).toBe('fire');
  });
  it('화상: 다시 맞으면 시간만 새로, 한 사람당 하나', () => {
    const { p, mobs, run, press } = arena(emberSave());
    press('Q'); run(1);
    reset(p); press('Z'); run(0.2);
    expect(mobs[0].burns).toHaveLength(1);
    expect(mobs[0].burns![0].t).toBeGreaterThan(2.7);
  });
  it('섬광참: 2.25 빛, 84px 전진, 최대 5체, 일반 적은 바깥으로 약 40px', () => {
    const { p, mobs, run, press } = arena(emberSave(), [120, 130]);
    mobs[0].held = false;
    mobs[0].speed = 0;
    const x0 = p.x, e0 = mobs[0].x;
    press('W'); run(0.17);
    near(lost(mobs[0]), p.stats.atk * 2.25 * FIRE);
    run(0.3);
    near(p.x - x0, 84, 12);
    expect(mobs[0].x - e0).toBeGreaterThan(30);
    expect(mobs[0].x - e0).toBeLessThan(55);
  });
  it('화륜: 6틱 0.52, 플레이어를 따라다니며 1·4번째만 불 부착', () => {
    const { p, w, mobs, run, press } = arena(emberSave(), [40]);
    const e = mobs[0];
    press('E'); run(0.3);
    expect(e.record).toBe('fire');
    expect(w.wheels[0]?.x).toBeCloseTo(p.x + p.w / 2, 1);
    e.record = null;
    p.x += 20; run(1.2);
    expect(w.wheels[0]?.x).toBeCloseTo(p.x + p.w / 2, 1);
    expect(e.record).toBeNull();
    run(2);
    near(lost(e), p.stats.atk * 3.12 * FIRE, 6);
    expect(w.wheels).toHaveLength(0);
  });
  it('광휘발도: 1.15 최대 3체, 연계 기록을 안 건드림', () => {
    const { p, mobs, run, press } = arena(emberSave(), [40, 60, 80, 100]);
    press('R'); run(0.3);
    near(lost(mobs[0]), p.stats.atk * 1.15 * FIRE);
    expect(mobs.filter(e => lost(e) > 0)).toHaveLength(3);
    expect(p.emberCast).toBeNull();
    expect(p.lastHit).toBeNull();
  });
  it('일륜십자섬: 0.80 × 4, 겹친 곳도 타격당 한 번, 첫 타만 빛 부착', () => {
    const { p, mobs, run, press } = arena(emberSave(), [0, 220, 320]);
    press('A'); run(0.2);
    expect(mobs[0].record).toBe('light');
    mobs[0].record = null; run(0.8);
    expect(mobs[0].record).toBeNull();
    near(lost(mobs[0]), p.stats.atk * 3.2 * FIRE, 6);
    near(lost(mobs[1]), p.stats.atk * 3.2 * FIRE, 6);
    expect(lost(mobs[2])).toBe(0);
  });
  it('작열 반응에 +12% (반응에는 원소 +6% 가 안 붙음)', () => {
    const { p, mobs, run, press } = arena(emberSave());
    mobs[0].record = 'fire';
    press('R'); run(0.3);
    const direct = Math.round(p.stats.atk * 1.15 * FIRE), react = Math.round(p.stats.atk * 1.15 * 0.5 * 1.12);
    near(lost(mobs[0]), direct + react);
  });
});

describe('전직 연타 호출', () => {
  /** Q 를 끝날 때마다 이어 누름 */
  function chainAll(s: SaveData) {
    const a = arena(s);
    const casts: string[] = [], chains: boolean[] = [];
    let seen = 0;
    for (let i = 0; i < 150; i++) {
      const c = emptyCommand();
      if (i % 4 === 0 && casts.length < 4) c.skillPressed = ['Q'];
      a.p.invT = 5;
      a.events.push(...a.w.step(new Map([['p', c]])));
      const act = a.p.action;
      if (act && a.p.emberCast && a.p.emberCast.seq !== seen) { seen = a.p.emberCast.seq; casts.push(act.name); }
    }
    for (const ev of a.events) if (ev.type === 'float' && ev.text.startsWith('연계')) chains.push(true);
    return { ...a, casts, chains };
  }
  it('화염검기 → 섬광참 → 화륜 → 일륜십자섬, 섬광참·화륜 연계', () => {
    const r = chainAll(emberSave());
    expect(r.casts).toEqual(['ember_wave', 'ember_flash', 'ember_wheel', 'ember_cross']);
    expect(r.chains).toHaveLength(2);
  });
  it('이어 쓴 오의에 연계 +25% (명경지수), 없으면 +20%', () => {
    for (const [mirror, mult] of [[true, 1.25], [false, 1.2]] as const) {
      const s = emberSave();
      if (!mirror) delete s.learned.ember_mirror;
      const r = chainAll(s);
      const big = r.events.filter(ev => ev.type === 'float' && ev.stack && ev.color === '#ffd84a').map(ev => Number((ev as { text: string }).text));
      // 마지막 타격 = 일륜십자섬
      near(big[big.length - 1], r.p.stats.atk * 0.8 * mult * FIRE);
    }
  });
  it('오의를 안 배웠으면 4식에서 끝', () => {
    const r = chainAll(emberSave(25, EMBER.skills.filter(id => id !== 'ember_cross')));
    expect(r.casts.slice(0, 3)).toEqual(['ember_wave', 'ember_flash', 'ember_wheel']);
    expect(r.casts).not.toContain('ember_cross');
    expect(r.p.callT).toBe(0);
  });
  it('연타 호출의 초식도 쿨타임·MP 를 같이 씀', () => {
    const { p, run, press } = arena(emberSave());
    p.cd.ember_flash = 5;
    press('Q'); run(0.4); press('Q'); run(0.05);
    expect(p.action).toBeNull();
    p.cd.ember_flash = 0; p.mp = 0; press('Q'); run(0.05);
    expect(p.action).toBeNull();
  });
  it('불씨베기로 시작해도 예전 월참 호출이 천붕까지 이어짐', () => {
    const s = emberSave();
    for (const id of ['wolcham', 'jilpung', 'hoeryu', 'cheonbung']) s.learned[id] = 'fire';
    s.skillKeys.S = 'wolcham';
    const { p, run, press } = arena(s);
    for (const t of [0.4, 0.4, 0.4]) { press('S'); run(t); }
    expect(p.cbWindow).toBeGreaterThan(0);
  });
});
