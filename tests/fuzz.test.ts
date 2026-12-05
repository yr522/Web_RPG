// 모든 맵에서 아무 키나 막 누르는 플레이어를 돌려 봄: 게임이 멈추지 않는지(에러), 숫자가 깨지지 않는지(NaN),
// 몬스터·플레이어가 맵 밖으로 나가지 않는지 (2026-12-01: 궁수 소용돌이가 맵 밖에서 터지면 몬스터를 맵 밖으로 끌고 가던 버그)
import { describe, expect, it } from 'vitest';
import { World, TICK } from '../shared/sim/World';
import { MAPS, type MapId } from '../shared/data/maps';
import { CLASSES, SLOT_KEYS, type ClassId } from '../shared/data/classes';
import { BOSSES } from '../shared/data/bosses';
import { newSave } from '../shared/sim/save';
import { ELEMENTALIST, EMBER } from '../shared/data/job';
import { completeEmber, completeJob } from '../shared/rules/job';
import { emptyCommand, type Command } from '../shared/sim/types';
import { mulberry32 } from '../shared/sim/rng';

/** Lv 20, 직업 스킬·힌트·패시브·이동기를 다 배우고 키에 올림 */
function strongSave(cls: ClassId) {
  const s = newSave('f', cls, 'M');
  s.level = 20;
  const c = CLASSES[cls];
  for (const id of [...c.skills, ...c.hints, ...c.passives, c.move]) if (id) s.learned[id] = null;
  s.skillKeys = { Z: c.skills[0], A: c.skills[1], S: c.skills[2], D: c.skills[3], Q: c.hints[0], W: c.hints[1], E: c.move };
  return s;
}

/** 불씨지기 전직 검사: 전직 스킬을 다 배우고 키에 올림 */
function emberSave() {
  const s = strongSave('warrior');
  s.level = 25;
  completeEmber(s);
  for (const id of EMBER.skills) s.learned[id] = null;
  s.skillKeys = { Z: 'ilseom', A: 'ember_wave', S: 'ember_flash', D: 'ember_wheel', Q: 'ember_draw', W: 'ember_cross', E: 'wolcham' };
  return s;
}

/** 엘리멘탈리스트 전직 마법사: 전직 스킬을 다 배우고 키에 올림 */
function elemSave() {
  const s = strongSave('mage');
  s.level = 25;
  completeJob(s, ELEMENTALIST);
  for (const id of ELEMENTALIST.skills) s.learned[id] = null;
  s.skillKeys = { Z: 'madan', A: 'el_shift', S: 'el_penta', D: 'el_frost', Q: 'el_radix', W: 'el_fulgur', E: 'el_shard', R: 'el_meteor' };
  return s;
}

function mash(map: MapId, cls: ClassId, sec: number, seed: number, ember = false) {
  const diff = BOSSES.some(b => b.room === map) ? 'hard' : undefined;
  const w = new World(map, seed, diff);
  const p = w.addPlayer('p', ember ? (cls === 'mage' ? elemSave() : emberSave()) : strongSave(cls), 300);
  const rng = mulberry32(seed);
  for (let i = 0; i < sec / TICK; i++) {
    const cmd: Command = emptyCommand();
    cmd.move = (Math.floor(i / 30) % 3 - 1) as -1 | 0 | 1;
    cmd.jumpPressed = rng() < 0.05;
    cmd.down = rng() < 0.05;
    if (rng() < 0.15) cmd.skillPressed = [SLOT_KEYS[Math.floor(rng() * SLOT_KEYS.length)]];
    if (rng() < 0.3) cmd.skillHeld = [SLOT_KEYS[Math.floor(rng() * SLOT_KEYS.length)]];
    // 쓰러지지 않게
    p.hp = Math.max(p.hp, p.stats.maxHp * 0.5); p.mp = p.stats.maxMp;
    w.step(new Map([['p', cmd]]));
    w.takeEvents();
    for (const o of [p, ...w.enemies]) {
      if (![o.x, o.y, o.vx, o.vy, o.hp].every(Number.isFinite)) return `${'mob' in o ? o.mob : '플레이어'} 숫자 깨짐`;
      if (('dead' in o && o.dead) || 'hidden' in o && o.hidden) continue;
      if (o.x < w.bounds.l - 5 || o.x + o.w > w.bounds.r + 5) return `${'mob' in o ? o.mob : '플레이어'} 맵 밖 x=${Math.round(o.x)}`;
    }
  }
  return null;
}

describe('모든 맵 막 누르기', () => {
  for (const cls of ['warrior', 'mage', 'archer'] as ClassId[]) {
    it(cls, () => {
      const bad: string[] = [];
      for (const map of Object.keys(MAPS) as MapId[]) {
        const r = mash(map, cls, 8, 7);
        if (r) bad.push(`${map}: ${r}`);
      }
      expect(bad).toEqual([]);
    }, 60_000);
  }
});

describe('모든 맵 막 누르기 (불씨지기)', () => {
  it('에러·맵 밖 없음', () => {
    const bad: string[] = [];
    for (const map of Object.keys(MAPS) as MapId[]) {
      const r = mash(map, 'warrior', 8, 11, true);
      if (r) bad.push(`${map}: ${r}`);
    }
    expect(bad).toEqual([]);
  }, 60_000);
});

describe('모든 맵 막 누르기 (엘리멘탈리스트)', () => {
  it('에러·맵 밖 없음', () => {
    const bad: string[] = [];
    for (const map of Object.keys(MAPS) as MapId[]) {
      const r = mash(map, 'mage', 8, 13, true);
      if (r) bad.push(`${map}: ${r}`);
    }
    expect(bad).toEqual([]);
  }, 60_000);
});

describe('소용돌이', () => {
  it('맵 밖에서 터져도 몬스터를 맵 안에 둠', () => {
    const w = new World('field', 1);
    const p = w.addPlayer('p', newSave('f', 'archer', 'M'), 300);
    const e = w.enemies.find(o => !o.dead)!;
    e.x = 10; e.y = 400;
    w.addVortex(p, { x: -300, y: 420, r: 400, t: 0, life: 2 } as Parameters<World['addVortex']>[1]);
    for (let i = 0; i < 60; i++) w.step(new Map());
    expect(e.x).toBeGreaterThanOrEqual(w.bounds.l);
  });
});
