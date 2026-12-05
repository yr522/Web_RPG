// 마법사 1차 전직 「엘리멘탈리스트」: 전직 틀·평타 원소 바꾸기·오원소 공명(아르카나)·빙결·스킬 (수치는 임시라 수치 대신 규칙만 확인)
import { describe, expect, it } from 'vitest';
import { World, TICK } from '../shared/sim/World';
import { ELEMENTALIST, EL_ORDER, EL_PENTA, EL_RESON, EMBER, FREEZE } from '../shared/data/job';
import { SKILLS, SLOT_KEYS } from '../shared/data/classes';
import { deriveStats, newSave, normalizeSave, type SaveData } from '../shared/sim/save';
import { applyAction, keySkill, learnable, learned } from '../shared/rules/progress';
import { completeJob, isElem, jobOf } from '../shared/rules/job';
import { emptyCommand, type Command } from '../shared/sim/types';
import { GROUND_Y } from '../shared/data/maps';
import type { Enemy } from '../shared/sim/entities';

type Inside = { spawnEnemy(mob: string, x: number, elem: null, y?: number): Enemy };

function elemSave(level = 25): SaveData {
  const s = newSave('t', 'mage', 'F');
  s.level = level;
  completeJob(s, ELEMENTALIST);
  for (const id of ELEMENTALIST.skills) if (!ELEMENTALIST.granted.includes(id)) s.learned[id] = SKILLS[id].elements[0] ?? null;
  s.learned.madan = 'fire';
  s.skillKeys = { Z: 'madan', A: 'el_shift', S: 'el_penta', D: 'el_frost', Q: 'el_radix', W: 'el_fulgur', E: 'el_shard', R: 'el_meteor' };
  return s;
}

/** 빈 방 + 안 움직이는 허수 몬스터. 난수 0.5 = 피해 편차 없음 */
function arena(s: SaveData, dists: number[] = [60], mob = 'guard_c') {
  const w = new World('golem_room', 1);
  (w as unknown as { rng: () => number }).rng = () => 0.5;
  for (const e of w.enemies) { e.dead = true; e.once = true; }
  w.orb = null;
  const p = w.addPlayer('p', s, 600);
  p.face = 1;
  const mobs = dists.map(d => {
    const e = (w as unknown as Inside).spawnEnemy(mob, 600 + p.w / 2 + d, null);
    e.x -= e.w / 2; e.y = GROUND_Y - e.h; e.maxHp = e.hp = 1e7; e.held = true; e.once = true;
    return e;
  });
  const step = (cmd: Command = emptyCommand()) => { p.invT = 5; w.step(new Map([['p', cmd]])); };
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec / TICK); i++) step(); };
  const press = (key: (typeof SLOT_KEYS)[number]) => { const c = emptyCommand(); c.skillPressed = [key]; step(c); };
  return { w, p, mobs, run, press };
}

describe('엘리멘탈리스트 전직 틀', () => {
  it('마법사만 전직, 공격력 +40%, 불씨지기와 안 섞임', () => {
    expect(completeJob(newSave('t', 'warrior', 'M'), ELEMENTALIST)).toBe(false);
    const s = newSave('t', 'mage', 'F');
    s.level = 23;
    const before = deriveStats(s);
    completeJob(s, ELEMENTALIST);
    expect(isElem(s)).toBe(true);
    expect(jobOf(s)).toBe(ELEMENTALIST);
    expect(deriveStats(s).atk).toBeCloseTo(before.atk * 1.4, 8);
    expect(learnable(s).some(id => EMBER.skills.includes(id))).toBe(false);
  });
  it('레벨 23 / 24 / 25 에 차례로, 오원소 공명은 전직하면 바로', () => {
    const s = newSave('t', 'mage', 'F');
    completeJob(s, ELEMENTALIST);
    const at = (lv: number) => { s.level = lv; return learnable(s).filter(id => id.startsWith('el_')); };
    expect(at(22)).toEqual([]);
    expect(at(23)).toEqual(['el_bolt', 'el_shift', 'el_penta', 'el_frost']);
    expect(at(24)).toEqual(expect.arrayContaining(['el_radix', 'el_fulgur', 'el_shard', 'el_mystic']));
    expect(at(24)).not.toContain('el_meteor');
    expect(at(25)).toContain('el_meteor');
    expect(learned(s, 'el_reson')).toBe(true);
    expect(applyAction(s, { type: 'learn', skill: 'el_bolt', element: null }, 0).ok).toBe(true);
    expect(applyAction(s, { type: 'learn', skill: 'el_frost', element: 'water' }, 0).ok).toBe(true);
  });
  it('프리마 볼트를 배우면 Z 가 바뀌고, 마력탄에 올린 레벨은 SP 로 돌려받음', () => {
    const s = newSave('t', 'mage', 'F');
    s.level = 23;
    s.learned.madan = 'fire';
    s.skillLevels.madan = 4;
    completeJob(s, ELEMENTALIST);
    expect(applyAction(s, { type: 'learn', skill: 'el_bolt', element: null }, 0).ok).toBe(true);
    expect(keySkill(s, 'Z')).toBe('el_bolt');
    expect(s.skillPts).toBe(3);
    expect(s.skillLevels.madan).toBeUndefined();
    expect(applyAction(s, { type: 'bindSkill', key: 'Q', skill: 'el_bolt' }, 0).ok).toBe(false);
  });
  it('저장을 다시 불러와도 전직 키가 남음', () => {
    const s = normalizeSave(elemSave());
    expect(s.skillKeys.S).toBe('el_penta');
    expect(s.skillKeys.R).toBe('el_meteor');
  });
});

describe('평타 원소 바꾸기', () => {
  it('엘리멘탈 시프트를 쓸 때마다 불 → 물 → 땅 → 빛 → 어둠 → 불, 프리마 볼트가 그 원소로', () => {
    const { p, mobs, run, press } = arena(elemSave(), [120]);
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      press('Z'); run(0.6);
      seen.push(mobs[0].record!);
      press('A'); run(0.5);
    }
    expect(seen).toEqual([...EL_ORDER, 'fire']);
    expect(p.elemIdx).toBe(1);
    // 맵을 옮겨도 그대로
    expect(new World('field', 1).addPlayer('q', p.data, 300).elemIdx).toBe(1);
  });
});

describe('오원소 공명 (아르카나)', () => {
  it('반응 1회 = 1중첩, 스킬 한 번에 1중첩까지 (여러 마리·여러 타격이어도)', () => {
    const { p, mobs, run, press } = arena(elemSave(), [40, 60, 80]);
    for (const e of mobs) e.record = 'fire';
    // 프로스트: 물 3타 × 3마리, 첫 타에 증발 3번 → 1중첩
    press('D'); run(1);
    expect(p.arcana.n).toBe(1);
    // 다른 시전이면 또 쌓임
    for (const e of mobs) e.record = 'fire';
    p.cd = {};
    press('E'); run(0.6);
    expect(p.arcana.n).toBe(2);
  });
  it('펜타 서클은 타격마다 쌓이고, 불부터 순서대로 원소가 바뀜', () => {
    const { p, w, mobs, run, press } = arena(elemSave(), [EL_PENTA.dist]);
    press('S'); run(EL_PENTA.cast + EL_PENTA.first + 0.05);
    expect(mobs[0].record).toBe('fire');
    run(EL_PENTA.every);
    expect(mobs[0].record).toBe('water');
    run(EL_PENTA.every * 2);
    expect(mobs[0].record).toBe('light');
    // 불→물 증발, 물→땅 생명, 땅→빛 개화: 3중첩
    expect(p.arcana.n).toBe(3);
    expect(w.pentas).toHaveLength(1);
  });
  it('최대치까지만, 시간이 다 되면 한꺼번에 사라짐, 중첩마다 캐스팅이 짧아짐', () => {
    const { p, run, press } = arena(elemSave(), [EL_PENTA.dist]);
    p.arcana.n = EL_RESON.max - 1;
    press('S'); run(EL_PENTA.first + EL_PENTA.every * 8);
    expect(p.arcana.n).toBe(EL_RESON.max);
    // 최대 효과: 피해 +15%, 캐스팅 −20%
    expect(EL_RESON.max).toBe(15);
    expect(EL_RESON.dmg * EL_RESON.max).toBeCloseTo(0.15, 8);
    expect(EL_RESON.cast * EL_RESON.max).toBeCloseTo(0.2, 8);
    run(EL_PENTA.life + EL_RESON.time);
    expect(p.arcana.n).toBe(0);
  });
  it('엘리멘탈리스트가 아니면 안 쌓임', () => {
    const s = elemSave();
    delete s.flags[ELEMENTALIST.flag];
    s.learned.gidung = 'water';
    s.skillKeys.A = 'gidung';
    const { p, mobs, run, press } = arena(s, [150]);
    mobs[0].record = 'fire';
    press('A'); run(1.5);
    expect(p.arcana.n).toBe(0);
  });
});

describe('스킬 효과', () => {
  it('프로스트 트라이어드: 일반 몬스터는 빙결, 보스는 안 걸림', () => {
    const a = arena(elemSave(), [60]);
    a.press('D'); a.run(0.5);
    expect(a.mobs[0].freeze).toBeGreaterThan(FREEZE.time - 0.6);
    const b = arena(elemSave(), [80], 'guard_boss');
    b.press('D'); b.run(0.5);
    expect(b.mobs[0].freeze ?? 0).toBe(0);
  });
  it('실바 라딕스: 가까운 3마리만 묶음 (뒤쪽 포함)', () => {
    const { mobs, run, press } = arena(elemSave(), [-60, 40, 120, 200]);
    press('Q'); run(0.4);
    expect(mobs.filter(e => (e.root ?? 0) > 0)).toHaveLength(3);
    expect(mobs[3].root ?? 0).toBe(0);
  });
  it('풀구르: 다섯 번, 한 번에 한 명', () => {
    const { p, mobs, run, press } = arena(elemSave(), [80, 160]);
    press('W'); run(3);
    // 빛 1.2 × 5번 (원소의 비의 +6%), 반응 없음
    const total = mobs.reduce((n, e) => n + (1e7 - e.hp), 0), one = p.stats.atk * 1.2 * 1.06;
    expect(total / one).toBeCloseTo(5, 1);
  });
  it('풀구르: 겹쳐 있어도 고른 적만 맞음', () => {
    const { p, mobs, run, press } = arena(elemSave(), [80, 80]);
    press('W'); run(3);
    const one = p.stats.atk * 1.2 * 1.06, n = mobs.map(e => Math.round((1e7 - e.hp) / one));
    expect(n[0] + n[1]).toBe(5);
  });
  it('메테오: 떨어지는 길은 원소를 안 묻히고, 땅에 닿을 때 불', () => {
    const { w, mobs, run, press } = arena(elemSave(), [260]);
    mobs[0].record = 'water';
    press('R');
    run(0.75 + 0.5);
    expect(w.meteors).toHaveLength(1);
    expect(mobs[0].record).toBe('water');
    run(1);
    expect(w.meteors).toHaveLength(0);
    expect(mobs[0].record).toBe('fire');
  });
});
