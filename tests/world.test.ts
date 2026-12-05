// 게임 판(World)을 화면 없이 돌려 보는 테스트: 드롭·줍기·방어력·던전 클리어
import { atkScale, hpScale, ATK_CURVE } from '../shared/data/curve';
import { deriveStats } from '../shared/sim/save';
import { describe, expect, it } from 'vitest';
import { World, TICK } from '../shared/sim/World';
import { MONSTERS, TRUE_CORVUS, CORVUS_HARD, corvusAuraRadius, corvusAuraOut } from '../shared/data/monsters';
import { DEFENSE } from '../shared/data/classes';
import { addItem, countItem, takeBagEntry, toggleEquip } from '../shared/rules/inventory';
import { GROUND_Y } from '../shared/data/maps';
import { ITEMS } from '../shared/data/items';
import { playerBuffs } from '../shared/data/buffs';
import { GATHER } from '../shared/data/gather';
import { keySkill } from '../shared/rules/progress';
import { repair } from '../shared/rules/gear';
import { newSave } from '../shared/sim/save';
import type { Enemy, PlayerState } from '../shared/sim/entities';
import { emptyCommand } from '../shared/sim/types';

// 테스트에서만 안쪽 함수를 부름
type Inside = { kill(e: Enemy, p: PlayerState): void; dropItem(x: number, y: number, item: string): void; hurtPlayer(p: PlayerState, d: number, dir: number, pierce?: boolean): void };
const inside = (w: World) => w as unknown as Inside;

const run = (w: World, sec: number) => { for (let i = 0; i < sec / TICK; i++) w.step(new Map()); };

function fieldWithPlayer(seed = 1) {
  const w = new World('field', seed);
  const s = newSave('t', 'warrior', 'M');
  const p = w.addPlayer('p', s, 600);
  return { w, s, p };
}

/** 떨어진 물건을 전부 플레이어 발밑으로 옮겨서 줍게 함 */
function pickAll(w: World, p: PlayerState) {
  for (let i = 0; i < 120 && w.coins.length; i++) {
    for (const c of w.coins) { c.x = p.x; c.y = p.y; c.vx = c.vy = 0; }
    w.step(new Map());
  }
}

describe('슬라임 드롭', () => {
  it('슬라임 표에 갑옷·반지가 있음', () => {
    for (const m of ['slime', 'slime_elem'] as const) {
      const items = (MONSTERS[m].drops ?? []).map(d => d.item);
      expect(items).toContain('slime_armor');
      expect(items).toContain('slime_ring');
    }
  });
  it('여러 번 잡으면 실제로 장비가 떨어지고, 주우면 가방에 들어가 옵션을 굴림', () => {
    const { w, s, p } = fieldWithPlayer(7);
    const slime = w.enemies.find(e => e.mob === 'slime')!;
    for (let i = 0; i < 400; i++) {
      slime.dead = false;
      inside(w).kill(slime, p);
      pickAll(w, p);
    }
    const gear = s.bag.filter(e => e && (e.id === 'slime_armor' || e.id === 'slime_ring'));
    expect(gear.length).toBeGreaterThan(5);
    // 하나하나 다른 번호
    expect(new Set(gear.map(e => e!.uid)).size).toBe(gear.length);
    // 커먼: 옵션은 0~1개, 1단계
    for (const e of gear) {
      expect((e!.opts ?? []).length).toBeLessThanOrEqual(1);
      for (const o of e!.opts ?? []) expect(o.tier).toBe(1);
    }
    // 대략 절반에 옵션 (50%)
    const withOpt = gear.filter(e => e!.opts?.length).length;
    expect(withOpt).toBeGreaterThan(0);
    expect(withOpt).toBeLessThan(gear.length);
  });
  it('가방이 가득 차면 장비가 바닥에 남음', () => {
    const { w, s, p } = fieldWithPlayer();
    for (let i = 0; s.bag.includes(null); i++) addItem(s, 'test_hat');
    inside(w).dropItem(p.x, p.y, 'slime_ring');
    for (const c of w.coins) { c.x = p.x; c.y = p.y; }
    w.step(new Map());
    expect(w.coins.some(c => c.item === 'slime_ring')).toBe(true);
  });
});

describe('방어력', () => {
  it('방어력만큼 받는 피해가 줄고, 관통 피해는 그대로', () => {
    const { w, s, p } = fieldWithPlayer();
    addItem(s, 'test_top');
    toggleEquip(s, s.bag.findIndex(e => e?.id === 'test_top'));
    w.refreshStats(p, true);
    expect(p.stats.def).toBe(5);
    p.invT = 0;
    const hp0 = p.hp;
    inside(w).hurtPlayer(p, 100, 1);
    expect(hp0 - p.hp).toBe(Math.round(100 * (1 - 5 / (5 + DEFENSE.k))));
    const hp1 = p.hp;
    inside(w).hurtPlayer(p, 100, 1, true);
    expect(hp1 - p.hp).toBe(100);
  });
  it('방어력이 아무리 높아도 최대 75%까지만 줄고 최소 1', () => {
    const { w, s, p } = fieldWithPlayer();
    addItem(s, 'slime_armor');
    const e = s.bag.find(x => x?.id === 'slime_armor')!;
    e.opts = [{ id: 'def', tier: 5 }];
    e.enh = 15;
    toggleEquip(s, s.bag.indexOf(e));
    s.level = 99; // HP 넉넉히
    w.refreshStats(p, true);
    const hp0 = p.hp;
    inside(w).hurtPlayer(p, 1000, 1);
    expect(hp0 - p.hp).toBeGreaterThanOrEqual(250);
    const hp1 = p.hp;
    inside(w).hurtPlayer(p, 1, 1);
    expect(hp1 - p.hp).toBe(1);
  });
});

describe('던전', () => {
  it('마지막 방을 다 잡으면 클리어 보상', () => {
    const w = new World('dungeon3', 3);
    const s = newSave('t', 'warrior', 'M');
    const p = w.addPlayer('p', s, 300);
    expect(w.cleared).toBe(false);
    const gold0 = s.gold;
    for (let guard = 0; guard < 20 && !w.cleared; guard++) {
      for (const e of w.enemies) if (!e.dead) inside(w).kill(e, p);
      run(w, 1.5);
    }
    expect(w.cleared).toBe(true);
    pickAll(w, p);
    expect(s.gold - gold0).toBeGreaterThanOrEqual(w.map.clearReward!.gold);
  });
});

describe('훈련장 허수아비', () => {
  it('학교 → 훈련동 복도 → 개인 훈련장 (오가는 포탈)', async () => {
    const { MAPS } = await import('../shared/data/maps');
    expect(MAPS.school.portals.some(p => p.to === 'training_wing')).toBe(true);
    expect(MAPS.training_wing.portals.some(p => p.to === 'school')).toBe(true);
    expect(MAPS.training_wing.portals.some(p => p.to === 'training')).toBe(true);
    expect(MAPS.training.portals.some(p => p.to === 'training_wing')).toBe(true);
    expect(MAPS.training.name).toBe('개인 훈련장');
  });
  it('안 움직이고, 안 죽고, 부딪혀도 피해 없음, 맞으면 초당 피해가 뜸', async () => {
    const { DUMMY } = await import('../shared/data/monsters');
    const w = new World('training', 1);
    const s = newSave('t', 'warrior', 'M');
    const d = w.enemies.find(e => e.mob === 'dummy')!;
    const p = w.addPlayer('p', s, d.x);
    const x0 = d.x, hp0 = p.hp;
    run(w, 1);
    expect(p.hp).toBe(hp0);
    expect(d.meter).toBeUndefined();
    // 2초 동안 매 틱 10씩 = 초당 600
    for (let i = 0; i < 2 / TICK; i++) { d.hp -= 10; w.step(new Map()); }
    expect(d.x).toBe(x0);
    expect(d.dead).toBe(false);
    expect(d.meter!.on).toBe(true);
    expect(d.meter!.dps).toBeGreaterThan(560);
    expect(d.meter!.dps).toBeLessThan(640);
    // 안 때리면 쉬는 시간만큼 내려가다가 idle 초 뒤 측정 끝, 값은 남음
    run(w, DUMMY.idle + 0.5);
    expect(d.meter!.on).toBe(false);
    expect(d.meter!.dps).toBeGreaterThan(560);
  });
  it('진짜 공격으로 때려도 재짐 (검사 일섬)', () => {
    const w = new World('training', 1);
    const s = newSave('t', 'warrior', 'M');
    s.learned.ilseom = 'fire';
    const d = w.enemies.find(e => e.mob === 'dummy')!;
    w.addPlayer('p', s, d.x - 40);
    for (let i = 0; i < 3 / TICK; i++) w.step(new Map([['p', { ...emptyCommand(), skillHeld: ['Z'] }]]));
    expect(d.meter!.dps).toBeGreaterThan(0);
    expect(d.x).toBe(d.spawnX);
  });
});

describe('이동기 (텔레포트 · 후방 도약)', () => {
  const learnAll = (s: ReturnType<typeof newSave>, id: string) => { s.learned[id] = null; s.skillKeys = { Q: id }; };
  it('마법사 텔레포트: 앞으로 순간이동, 사라진 동안 무적, 쿨타임', async () => {
    const { TELEPORT, SKILLS } = await import('../shared/data/classes');
    const w = new World('training', 1);
    const s = newSave('t', 'mage', 'M');
    learnAll(s, 'teleport');
    const p = w.addPlayer('p', s, 300);
    run(w, 0.5);
    p.face = 1;
    const x0 = p.x;
    w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Q'] }]]));
    expect(p.action?.inv).toBe(true);
    run(w, 0.5);
    expect(p.x - x0).toBeCloseTo(TELEPORT.dist, -1);
    expect(p.cd.teleport).toBeGreaterThan(0);
    expect(p.cd.teleport).toBeLessThanOrEqual(SKILLS.teleport.cd);
  });
  it('궁수 후방 도약: 뒤로 날아가며 정해진 세 자리(서 있던 자리 앞뒤)에 한 발씩, 먼 곳은 안 맞음', async () => {
    const { DOYAK } = await import('../shared/data/classes');
    const { MONSTERS } = await import('../shared/data/monsters');
    const w = new World('training', 1);
    const s = newSave('t', 'archer', 'M');
    learnAll(s, 'doyak');
    const p = w.addPlayer('p', s, 300);
    run(w, 0.5);
    p.face = 1;
    // 허수아비 4개: 화살 박히는 세 자리 + 멀리 하나 (먼 것은 안 맞아야 함)
    const inside = w as unknown as { spawnEnemy(m: string, x: number, e: null): Enemy };
    w.enemies.length = 0;
    const cx0 = p.x + p.w / 2;
    const ds = [...DOYAK.spots, 400].map(dx => inside.spawnEnemy('dummy', cx0 + dx - MONSTERS.dummy.w / 2, null));
    run(w, 0.1);
    const x0 = p.x;
    w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Q'] }]]));
    let hits: number[] = [0, 0, 0, 0];
    for (let i = 0; i < 1.5 / TICK; i++) { w.step(new Map()); ds.forEach((d, j) => { if (d.meter) hits[j] = d.meter.dmg; }); }
    expect(x0 - p.x).toBeGreaterThan(DOYAK.back * 0.8);
    expect(hits.slice(0, 3).every(h => h > 0)).toBe(true);
    expect(hits[3]).toBe(0);
    expect(MONSTERS.dummy).toBeDefined();
  });
});

describe('검사 회류참 (4식)', () => {
  it('뒤로 물러나며 앞쪽 몬스터를 끌어오고, 조금 뒤에 걸친 몬스터도 맞음, 보스는 안 끌려옴', async () => {
    const { HOERYU } = await import('../shared/data/classes');
    const w = new World('training', 1);
    const s = newSave('t', 'warrior', 'M');
    s.learned.hoeryu = 'water'; s.skillKeys = { Q: 'hoeryu' };
    const p = w.addPlayer('p', s, 500);
    run(w, 0.5);
    p.face = 1;
    const inside = w as unknown as { spawnEnemy(m: string, x: number, e: null): Enemy };
    w.enemies.length = 0;
    const far = inside.spawnEnemy('guard_a', p.x + p.w + 110, null);
    const behind = inside.spawnEnemy('guard_a', p.x - 30, null);
    const out = inside.spawnEnemy('guard_a', p.x + p.w + HOERYU.front + 120, null);
    const boss = inside.spawnEnemy('guard_boss', p.x + p.w + 70, null);
    for (const e of [far, behind, out, boss]) { e.maxHp = e.hp = 1e6; }
    const bossX = boss.x, x0 = p.x;
    w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Q'] }]]));
    run(w, HOERYU.time + 0.05);
    expect(x0 - p.x).toBeGreaterThan(HOERYU.back * 0.8);
    expect(far.hp).toBeLessThan(1e6);
    expect(behind.hp).toBeLessThan(1e6);
    expect(out.hp).toBe(1e6);
    expect(boss.hp).toBeLessThan(1e6);
    // 끌려옴: 내 앞 가까이
    expect(Math.abs(far.x - (p.x + p.w))).toBeLessThan(120);
    expect(Math.abs(boss.x - bossX)).toBeLessThan(40);
  });
  it('일섬 → 월참 → 질풍참 → 회류참으로 이어야 천붕이 열림', () => {
    const w = new World('training', 1);
    const s = newSave('t', 'warrior', 'M');
    s.level = 10;
    for (const id of ['ilseom', 'wolcham', 'jilpung', 'hoeryu', 'cheonbung']) s.learned[id] = 'fire';
    s.skillKeys = { Z: 'ilseom', A: 'wolcham', S: 'jilpung', Q: 'hoeryu', D: 'cheonbung' };
    const d = w.enemies.find(e => e.mob === 'dummy')!;
    const p = w.addPlayer('p', s, d.x - 60);
    run(w, 0.3);
    p.face = 1;
    const press = (k: 'Z' | 'A' | 'S' | 'Q' | 'D') => w.step(new Map([['p', { ...emptyCommand(), skillPressed: [k] }]]));
    const until = (cond: () => boolean) => { for (let i = 0; i < 120 && !cond(); i++) w.step(new Map()); };
    press('Z'); until(() => !p.action && p.lockT <= 0);
    p.face = 1; press('A'); until(() => !p.action && p.lockT <= 0);
    expect(p.combo).toBe(2);
    // 질풍참은 허수아비를 지나쳐 가므로 다시 허수아비 앞에서
    p.face = 1; press('S'); until(() => !p.action);
    expect(p.combo).toBe(3);
    expect(p.cbWindow).toBe(0);
    p.x = d.x - 120; p.face = 1; press('Q'); until(() => !p.action);
    expect(p.cbWindow).toBeGreaterThan(0);
    press('D');
    expect(p.action?.name).toBe('cheonbung');
  });
});

describe('검사 연타 호출 (월참 키)', () => {
  const setup = (learnedIds: string[]) => {
    const w = new World('training', 1);
    const s = newSave('t', 'warrior', 'M');
    s.level = 10;
    for (const id of learnedIds) s.learned[id] = 'fire';
    s.skillKeys = { Z: 'ilseom', R: 'wolcham', S: 'jilpung' };
    // 몬스터 없는 곳: 하나도 안 맞혀도 이어져야 함
    w.enemies.length = 0;
    const p = w.addPlayer('p', s, 600);
    run(w, 0.3);
    const press = (k: 'Z' | 'R' | 'S') => w.step(new Map([['p', { ...emptyCommand(), skillPressed: [k] }]]));
    const idle = () => { for (let i = 0; i < 120 && (p.action || p.lockT > 0); i++) w.step(new Map()); };
    const used = (k: 'Z' | 'R' | 'S') => { press(k); const a = p.action; const name = a ? (a.name === 'dash' ? a.skill : a.name) : null; idle(); return name; };
    return { w, p, used, press };
  };
  const ALL = ['ilseom', 'wolcham', 'jilpung', 'hoeryu', 'cheonbung'];

  it('연타하면 월참 → 질풍참 → 회류참 → 천붕, 맞히지 않아도', () => {
    const { p, used } = setup(ALL);
    expect([used('R'), used('R'), used('R'), used('R')]).toEqual(['wolcham', 'jilpung', 'hoeryu', 'cheonbung']);
    expect(p.callStep).toBe(0);
  });
  it('시간이 지나면 다시 월참부터', () => {
    const { w, p, used } = setup(ALL);
    expect(used('R')).toBe('wolcham');
    run(w, 3);
    p.cd = {};
    expect(used('R')).toBe('wolcham');
  });
  it('사이에 일섬을 섞어도 이어지고, 제 키로 쓴 초식도 이어짐', () => {
    const { used } = setup(ALL);
    expect(used('R')).toBe('wolcham');
    expect(used('Z')).toBe('ilseom');
    expect(used('S')).toBe('jilpung');
    expect(used('R')).toBe('hoeryu');
  });
  it('버퍼에 담긴 입력은 이어지는 시간이 끝나도 그 초식', () => {
    const { w, p, used, press } = setup(ALL);
    used('R');
    press('Z');
    for (let i = 0; i < 60 && p.action && p.action.dur - p.action.t > 0.05; i++) w.step(new Map());
    p.callT = 0.05;
    press('R');
    run(w, 0.25);
    expect(p.action?.skill ?? p.action?.name).toBe('jilpung');
  });
  it('미습득·쿨타임·MP 부족이면 막힘, 쿨타임은 칸끼리 같이 씀', () => {
    const a = setup(['ilseom', 'wolcham']);
    a.used('R');
    expect(a.used('R')).toBeNull();
    const b = setup(ALL);
    expect(b.used('S')).toBe('jilpung');
    b.used('R');
    expect(b.used('R')).toBeNull();
    const c = setup(ALL);
    c.used('R');
    c.p.mp = 0;
    expect(c.used('R')).toBeNull();
  });
});

describe('보스전 판정', () => {
  it('깨어난 보스가 살아 있을 때만', async () => {
    const { BOSS_LOCKED } = await import('../shared/rules/progress');
    const w = new World('training', 1);
    expect(w.inBossFight()).toBe(false);
    const id = w.spawnStory(600, null, undefined, false, 'golem');
    const e = w.enemies.find(o => o.id === id)!;
    e.dormant = true;
    expect(w.inBossFight()).toBe(false);
    e.dormant = false;
    expect(w.inBossFight()).toBe(true);
    e.dead = true;
    expect(w.inBossFight()).toBe(false);
    expect(BOSS_LOCKED.has('bindSkill')).toBe(true);
    expect(BOSS_LOCKED.has('moveItem')).toBe(false);
  });
});

describe('포션 5단계', () => {
  it('1번 키는 가진 것 중 가장 작은 것부터, 가방에서 고르면 그 포션', async () => {
    const { POTIONS, POTION } = await import('../shared/data/items');
    const { countItem } = await import('../shared/rules/inventory');
    const { w, s, p } = fieldWithPlayer();
    s.bag = s.bag.map(() => null);
    addItem(s, 'hp_m', 1); addItem(s, 'hp_xl', 1);
    p.hp = 1;
    w.usePotion(p, 'hp');
    expect(countItem(s, 'hp_m')).toBe(0);
    expect(p.hp).toBe(Math.min(p.stats.maxHp, 1 + POTIONS.hp_m.amount));
    // 같은 HP 포션끼리는 쿨타임 공유 (크기가 달라도 못 씀), MP 포션은 따로 돎
    w.usePotion(p, 'hp_xl');
    expect(countItem(s, 'hp_xl')).toBe(1);
    addItem(s, 'mp_m', 1); p.mp = 1;
    w.usePotion(p, 'mp');
    expect(countItem(s, 'mp_m')).toBe(0);
    p.potionCd.hp = 0; p.hp = 1;
    w.usePotion(p, 'hp_xl');
    expect(countItem(s, 'hp_xl')).toBe(0);
    expect(p.hp).toBe(Math.min(p.stats.maxHp, 1 + POTIONS.hp_xl.amount));
    expect(POTION.cooldown).toBeGreaterThan(0);
  });
});

describe('궁수 소용돌이 화살', () => {
  it('소용돌이 안 잔 피해 4번 + 큰 화살, 반지름 밖은 안 맞음', async () => {
    const { SOYONG_PULL_R, SOYONG_TICK } = await import('../shared/data/classes');
    const w = new World('training', 1);
    const s = newSave('t', 'archer', 'M');
    s.learned.soyong = 'earth'; s.skillKeys = { Q: 'soyong' };
    const p = w.addPlayer('p', s, 300);
    run(w, 0.5);
    p.face = 1;
    const inside = w as unknown as { spawnEnemy(m: string, x: number, e: null): Enemy };
    w.enemies.length = 0;
    const inn = inside.spawnEnemy('dummy', p.x + p.w / 2 + 270, null);
    const out = inside.spawnEnemy('dummy', p.x + p.w / 2 + 270 + SOYONG_PULL_R + 60, null);
    run(w, 0.1);
    w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Q'] }]]));
    // 큰 화살(0.24 + 0.4 초) 전까지는 잔 피해만
    run(w, 0.24 + SOYONG_TICK.first + SOYONG_TICK.gap * (SOYONG_TICK.n - 1) + 0.05);
    const small = inn.meter?.dmg ?? 0;
    expect(small).toBeGreaterThan(0);
    run(w, 1);
    expect(inn.meter?.dmg ?? 0).toBeGreaterThan(small * 3);
    expect(out.meter?.dmg ?? 0).toBe(0);
  });
});

describe('궁수 사슬 화살', () => {
  it('최대 길이에 닿으면 사라지지 않고 잠시 남고(피해 없음), 그동안 한 번 더 누르면 끌려감. 시간이 지나면 사라짐', async () => {
    const { MOVE_SKILL } = await import('../shared/data/classes');
    for (const grapple of [false, true]) {
      const w = new World('training', 1);
      const s = newSave('t', 'archer', 'M');
      s.learned.sasl = 'earth'; s.skillKeys = { Q: 'sasl' };
      const p = w.addPlayer('p', s, 300);
      run(w, 0.5);
      p.face = 1; p.mp = p.stats.maxMp;
      w.enemies.length = 0;
      w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Q'] }]]));
      // 조준 후 발사까지, 최대 길이(540)까지 날아가 멈출 때까지
      let stuck = false, x0 = p.x;
      for (let i = 0; i < 3 / TICK && !stuck; i++) { w.step(new Map([['p', emptyCommand()]])); stuck = !!p.chainArrow && p.chainArrow.stay !== undefined; }
      expect(stuck).toBe(true);
      const ax = p.chainArrow!.x;
      run(w, MOVE_SKILL.sasl.stay * 0.5);
      expect(p.chainArrow).not.toBeNull();
      expect(p.chainArrow!.x).toBe(ax);
      if (grapple) {
        w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Q'] }]]));
        run(w, 0.4);
        expect(p.x).toBeGreaterThan(x0 + 300);
      } else {
        run(w, MOVE_SKILL.sasl.stay);
        expect(p.chainArrow).toBeNull();
      }
    }
  });
});

describe('후방 도약 화살이 박히는 자리', () => {
  it('발판 위에서 쓰면 발판에, 발판 밖은 바닥까지', async () => {
    const { GROUND_Y, MAPS } = await import('../shared/data/maps');
    const w = new World('field', 1);
    const pl = MAPS.field.platforms[0];
    expect(w.surfaceBelow(pl.x + 20, pl.y - 50)).toBe(pl.y);
    expect(w.surfaceBelow(pl.x - 30, pl.y - 50)).toBe(GROUND_Y);
    // 발판보다 아래에서 쏘면 발판은 무시
    expect(w.surfaceBelow(pl.x + 20, pl.y + 5)).toBe(GROUND_Y);
  });
});

describe('마법사 원소 기둥 토네이도', () => {
  it('키를 한 번 더 누르면 바라보는 방향으로 움직이고, 맵 끝에 닿으면 반대로 감', async () => {
    const { GIDUNG } = await import('../shared/data/classes');
    const w = new World('training', 1);
    const s = newSave('t', 'mage', 'M');
    s.learned.gidung = 'fire'; s.skillKeys = { Q: 'gidung' };
    const p = w.addPlayer('p', s, 300);
    run(w, 0.5);
    p.face = 1; p.mp = 999;
    w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Q'] }]]));
    run(w, GIDUNG.cast + 0.1);
    expect(w.tornadoes.length).toBe(1);
    const t = w.tornadoes[0], x0 = t.x;
    run(w, 0.3);
    expect(t.x).toBe(x0); // 누르기 전엔 제자리
    w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Q'] }]]));
    run(w, 0.3);
    expect(t.x).toBeGreaterThan(x0);
    // 맵 오른쪽 끝 근처로 옮기면 부딪혀서 왼쪽으로
    t.x = w.bounds.r - GIDUNG.w / 2 - 2;
    run(w, 0.1);
    expect(t.dir).toBe(-1);
    expect(t.x + GIDUNG.w / 2).toBeLessThanOrEqual(w.bounds.r);
  });
});

describe('영주님의 생일잔치', () => {
  it('꿀 슬라임: 가까우면 제자리에서 휘둘러 피해 + 둔화 (걷는 속도 느려짐)', async () => {
    const { SNAIL_AI, SLOW_DEBUFF } = await import('../shared/data/monsters');
    const w = new World('honey_field', 1);
    const s = newSave('t', 'warrior', 'M');
    const p = w.addPlayer('p', s, 100);
    const inside = w as unknown as { spawnEnemy(m: string, x: number, e: null): Enemy };
    w.enemies.length = 0;
    run(w, 0.5);
    const e = inside.spawnEnemy('honey_slime', p.x + p.w + 20, null);
    e.leapCd = 0;
    const hp0 = p.hp;
    p.invT = 0;
    // 몸통이 안 닿게 몬스터를 붙잡아 두지 않고, 휘두를 때까지 기다림
    for (let i = 0; i < (SNAIL_AI.windup + 0.2) / TICK; i++) { p.invT = Math.min(p.invT, 0); w.step(new Map()); if (p.slowT > 0) break; }
    expect(p.slowT).toBeGreaterThan(0);
    expect(p.hp).toBeLessThan(hp0);
    expect(p.slowT).toBeLessThanOrEqual(SLOW_DEBUFF.time);
  });
  it('고철은 녹슨 것 또는 쓸만한 것 하나만 (같이 안 떨어짐), 꿀 슬라임은 꿀', async () => {
    const { MONSTERS } = await import('../shared/data/monsters');
    expect(MONSTERS.guard_a.drops!.filter(d => d.group === 'scrap').map(d => [d.item, d.chance])).toEqual([['scrap_rusty', 0.3], ['scrap_good', 0.15]]);
    expect(MONSTERS.guard_b.drops!.some(d => d.item === 'scrap_good')).toBe(true);
    expect(MONSTERS.honey_slime.drops).toEqual([{ item: 'honey', chance: 0.7 }]);
    const w = new World('guard_a', 3);
    const s = newSave('t', 'warrior', 'M');
    const p = w.addPlayer('p', s, 300);
    let both = 0, any = 0;
    for (let i = 0; i < 300; i++) {
      const e = w.enemies.find(x => !x.dead)!;
      const n0 = w.coins.filter(c => c.item).length;
      inside(w).kill(e, p);
      const got = w.coins.slice(n0).filter(c => c.item === 'scrap_rusty' || c.item === 'scrap_good').length;
      if (got > 1) both++;
      if (got) any++;
      w.coins.length = 0; e.dead = false; e.hp = e.maxHp;
    }
    expect(both).toBe(0);
    expect(any).toBeGreaterThan(60);
  });
  it('[도움이 필요한 주민들]을 받아야 마샤·대 장장이가 퀘스트를 줌', async () => {
    const { npcMark } = await import('../shared/rules/story');
    const s = newSave('t', 'mage', 'M');
    s.level = 5;
    expect(npcMark(s, 'masha')).toBeNull();
    expect(npcMark(s, 'smith')).toBeNull();
    s.quests.mg13 = { active: false, counts: [], done: 1 } as never;
    expect(npcMark(s, 'masha')).toBeNull();
    s.quests.bd_help = { active: true, counts: [] };
    expect(npcMark(s, 'masha')).toBe('!');
    expect(npcMark(s, 'smith')).toBe('!');
  });
});

describe('인벤토리에서 바닥에 버리기', () => {
  it('캐릭터 발밑에 떨어지고, 2초 동안 못 줍고, 그 뒤에 닿으면 강화 그대로 주움', () => {
    const { w, s, p } = fieldWithPlayer();
    w.enemies.length = 0;
    addItem(s, 'slime_armor');
    const idx = s.bag.findIndex(e => e?.id === 'slime_armor');
    s.bag[idx]!.enh = 7;
    w.dropEntry(p, takeBagEntry(s, idx)!);
    expect(w.coins).toHaveLength(1);
    expect(Math.abs(w.coins[0].x + w.coins[0].w / 2 - (p.x + p.w / 2))).toBeLessThan(1);
    run(w, 1.9);
    expect(s.bag.some(x => x?.id === 'slime_armor')).toBe(false);
    run(w, 0.3);
    pickAll(w, p);
    expect(s.bag.find(x => x?.id === 'slime_armor')?.enh).toBe(7);
  });
  it('쌓인 물건은 개수만큼 나눠서 버림', () => {
    const s = newSave('t', 'warrior', 'M');
    addItem(s, 'honey', 5);
    const idx = s.bag.findIndex(e => e?.id === 'honey');
    expect(takeBagEntry(s, idx, 2)).toEqual({ id: 'honey', n: 2 });
    expect(s.bag[idx]?.n).toBe(3);
    expect(takeBagEntry(s, idx, 0)).toBeNull();
  });
  it('끼고 있는 장비는 못 버림', () => {
    const s = newSave('t', 'warrior', 'M');
    addItem(s, 'slime_armor');
    const idx = s.bag.findIndex(e => e?.id === 'slime_armor');
    toggleEquip(s, idx);
    expect(takeBagEntry(s, idx)).toBeNull();
  });
});

describe('채집 (2026-11-22)', () => {
  /** 채집 공간에서 도구를 끼고 node 종류 채집물 앞에 섬 */
  function gatherSetup(tool: 'sickle' | 'pickaxe', node: 'blue_herb' | 'tin') {
    const w = new World('gather_test', 1);
    const s = newSave('t', 'mage', 'M');
    addItem(s, tool);
    toggleEquip(s, s.bag.findIndex(e => e?.id === tool));
    const g = w.gathers.find(o => o.node === node && o.y === GROUND_Y) ?? w.gathers.find(o => o.node === node)!;
    const p = w.addPlayer('p', s, g.x - 14, undefined, undefined, g.y);
    run(w, 0.3);
    return { w, s, p, g };
  }
  const pressZ = (w: World) => w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Z'] }]]));

  it('도구를 끼면 Z 가 채집, 맞는 채집물 앞에서 1개 얻고 내구도 −1, 채집물은 잠깐 사라짐', () => {
    const { w, s, g } = gatherSetup('sickle', 'blue_herb');
    expect(keySkill(s, 'Z')).toBe('gather');
    pressZ(w); run(w, 1);
    expect(countItem(s, 'blue_herb')).toBe(1);
    expect(s.bag.find(e => e?.id === 'sickle')?.dur).toBe(ITEMS.sickle.dur! - 1);
    expect(g.t).toBeGreaterThan(0);
    pressZ(w); run(w, 1);
    expect(countItem(s, 'blue_herb')).toBe(1);
    run(w, GATHER.respawn);
    expect(g.t).toBe(0);
  });
  it('도구 종류가 안 맞으면 못 캠', () => {
    const { w, s } = gatherSetup('sickle', 'tin');
    pressZ(w); run(w, 1);
    expect(countItem(s, 'tin')).toBe(0);
  });
  it('내구도 0 이면 파괴되고 장비 칸에서 빠짐 → Z 는 주먹질, 대장장이 수리로 내구도 가득', () => {
    const { w, s, g } = gatherSetup('pickaxe', 'tin');
    const e = s.bag.find(x => x?.id === 'pickaxe')!;
    e.dur = 1;
    pressZ(w); run(w, 1);
    expect(countItem(s, 'tin')).toBe(1);
    expect(e.broken).toBe(true);
    expect(s.equip.weapon).toBeUndefined();
    expect(keySkill(s, 'Z')).toBe('punch');
    expect(g.t).toBeGreaterThan(0);
    s.gold = GATHER.repair;
    expect(repair(s, e.uid!).ok).toBe(true);
    expect(e.dur).toBe(ITEMS.pickaxe.dur);
    expect(s.gold).toBe(0);
  });
  it('맞는 무기가 없으면 Z 말고 다른 스킬은 못 씀', () => {
    const w = new World('field', 1);
    const s = newSave('t', 'warrior', 'M');
    s.learned.wolcham = 'fire'; s.learned.ilseom = 'fire';
    const p = w.addPlayer('p', s, 600);
    run(w, 0.3);
    toggleEquip(s, s.bag.findIndex(e => e?.id === 'plain_sword'));
    w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['A'] }]]));
    expect(p.action).toBeNull();
    w.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Z'] }]]));
    expect(p.action?.name).toBe('punch');
  });
});

describe('NPC 상호작용 높이 (2026-11-22)', () => {
  it('NPC 와 x 가 같아도 다른 층(3층 포탈 자리)에서는 말이 안 걸림', () => {
    const w = new World('school', 1);
    const s = newSave('t', 'warrior', 'M');
    const smith = w.map.npcs.find(n => n.id === 'smith')!;
    const p = w.addPlayer('p', s, smith.x - 14, undefined, undefined, 250);
    run(w, 0.3);
    expect(w.npcNear(p)).toBeNull();
    p.y = GROUND_Y - p.h; p.vy = 0;
    expect(w.npcNear(p)?.id).toBe('smith');
  });
});

describe('튜토리얼 합동 훈련실: 같이 싸우는 동급생', () => {
  it('내 직업이 아닌 둘이 나오고, 인형을 때려서 잡음 (경험치는 플레이어)', () => {
    const w = new World('training_joint', 3);
    const s = newSave('t', 'archer', 'M');
    const p = w.addPlayer('p', s, 200);
    expect(w.allies.map(a => a.cls).sort()).toEqual(['mage', 'warrior']);
    const exp0 = s.exp;
    // 플레이어는 가만히, 맞아도 안 죽게
    for (let i = 0; i < 40 / TICK && w.enemies.some(e => !e.dead); i++) { p.hp = p.stats.maxHp; w.step(new Map()); }
    expect(w.enemies.every(e => e.dead)).toBe(true);
    expect(s.exp + s.level * 1000).toBeGreaterThan(exp0 + 1000);
  });
  it('다른 맵에는 동급생이 없음', () => {
    const w = new World('training_room', 3);
    w.addPlayer('p', newSave('t', 'archer', 'M'), 200);
    expect(w.allies).toHaveLength(0);
  });
});

describe('코르버스 (1장 Q14, 2026-12-01)', () => {
  const setup = () => {
    const w = new World('hideout_store', 3);
    const s = newSave('t', 'warrior', 'M');
    s.level = 13;
    const p = w.addPlayer('p', s, 300);
    p.hp = 1e6; p.stats.maxHp = 1e6;
    const id = w.spawnStory(700, null, 'c1_corvus', false, 'corvus_x');
    return { w, p, e: w.enemies.find(o => o.id === id)! };
  };
  it('세 패턴을 다 씀 (휘두르기·달려들기·부메랑)', () => {
    const { w, p, e } = setup();
    const seen = new Set<string>();
    for (let i = 0; i < 40 / TICK; i++) {
      p.invT = 0; w.step(new Map());
      if (e.pat) seen.add(e.pat);
      // 가까이 · 멀리 번갈아 (2초마다)
      p.x = Math.floor(i * TICK / 2) % 2 ? Math.max(0, e.x - 450) : e.x - 60;
    }
    expect([...seen].sort()).toEqual(['boom', 'lunge', 'slash']);
  });
  it('칼날 부메랑은 앉으면 안 맞고, 뒤쪽은 안전', () => {
    for (const crouch of [false, true]) {
      const { w, p, e } = setup();
      e.dir = -1; e.leap = 'crouch'; e.pat = 'boom'; e.leapT = 0.01; e.leapCd = 99;
      p.x = e.x - 200; p.onGround = true;
      const hp0 = p.hp;
      for (let i = 0; i < 0.6 / TICK; i++) {
        const c = emptyCommand(); c.down = crouch;
        e.x = 700 - e.w / 2; e.leapCd = 99;
        w.step(new Map([['p', c]]));
        p.x = e.x - 200;
      }
      expect(p.hp < hp0).toBe(!crouch);
    }
    const { w, p, e } = setup();
    e.dir = -1; e.leap = 'crouch'; e.pat = 'boom'; e.leapT = 0.01;
    p.x = e.x + 150;
    const hp0 = p.hp;
    for (let i = 0; i < 0.5 / TICK; i++) { p.invT = 0; e.leapCd = 99; e.vx = 0; w.step(new Map()); p.x = e.x + 150; }
    expect(w.blades.length).toBe(1);
    expect(p.hp).toBe(hp0);
  });
});

describe('폭풍부리 그레이븐 (1장 Q15, 2026-12-01)', () => {
  const setup = () => {
    const w = new World('outpost', 5, 'story');
    const s = newSave('t', 'warrior', 'M');
    const p = w.addPlayer('p', s, 300);
    p.hp = 1e6; p.stats.maxHp = 1e6;
    return { w, p, e: w.enemies.find(o => o.mob === 'graven')! };
  };
  it('네 패턴을 다 쓰고, 급강하 중엔 사라지고, 깃털은 20개', () => {
    const { w, p, e } = setup();
    const seen = new Set<string>();
    let hidden = false, maxFeathers = 0, shots = 0;
    for (let i = 0; i < 90 / TICK; i++) {
      p.invT = 0; w.step(new Map());
      if (e.pat) seen.add(e.pat);
      if (e.hidden) hidden = true;
      maxFeathers = Math.max(maxFeathers, w.feathers.length);
      if (e.pat === 'feather') shots = Math.max(shots, e.shots ?? 0);
      p.x = Math.floor(i * TICK / 3) % 2 ? Math.max(0, e.x - 500) : e.x - 60;
    }
    expect([...seen].sort()).toEqual(['dive', 'feather', 'gust', 'peck']);
    expect(hidden).toBe(true);
    expect(shots).toBe(20);
    expect(maxFeathers).toBeGreaterThan(0);
  });
  it('폭풍 날갯짓은 피해 없이 밀어냄', () => {
    const { w, p, e } = setup();
    e.pat = 'gust'; e.ph = 1; e.phT = 1; e.leap = 'leap';
    p.x = e.x - 100;
    const x0 = p.x, hp0 = p.hp;
    for (let i = 0; i < 0.5 / TICK; i++) { p.invT = 0; w.step(new Map()); }
    expect(p.x).toBeLessThan(x0 - 50);
    expect(p.hp).toBe(hp0);
  });
});

/** HP 를 깎아 2페이즈로: 전환 연출(무적) 동안 흘러간 이벤트를 모아 돌려줌 */
function toP2(w: World, e: Enemy) {
  e.hp = e.maxHp * 0.4;
  const evs: { type: string }[] = [];
  for (let i = 0; i < 6 / TICK && e.phase !== 2; i++) evs.push(...w.step(new Map()));
  return evs;
}

describe('「(진) 코르버스」 (1장 Q16, 2026-12-01)', () => {
  const setup = (coop = false, diff: 'story' | 'normal' = 'story') => {
    const w = new World('reservoir', 7, diff);
    const s = newSave('t', 'warrior', 'M');
    if (coop) s.quests.c1q16 = { active: true, counts: [0, 0, 0, 0] };
    const p = w.addPlayer('p', s, 300);
    p.hp = 1e6; p.stats.maxHp = 1e6;
    const e = w.enemies.find(o => o.mob === 'true_corvus')!;
    e.dormant = false; e.held = false;
    return { w, p, e };
  };
  it('잠든 보스: 상호작용 전엔 가만히·무적, 누르면 딜레이 뒤 시작', () => {
    const w = new World('reservoir', 7, 'story');
    const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 700);
    const e = w.enemies.find(o => o.mob === 'true_corvus')!;
    run(w, 2);
    expect(e.dormant).toBe(true); expect(e.held).toBe(true); expect(p.hp).toBe(p.stats.maxHp);
    w.releaseHeld(); expect(e.held).toBe(true);
    w.wakeBoss(w.dormantNear(p)!);
    expect(e.held).toBe(true);
    run(w, 2);
    expect(e.held).toBe(false);
  });
  it('달려들기: 스토리·이지는 한 번만(휘두른 뒤 딜레이가 김), 노멀·하드는 3연 달려들기 (2·3번째는 자리를 다시 찍고 순식간에 이동)', () => {
    for (const diff of ['story', 'normal', 'hard'] as const) {
      const w = new World('reservoir', 7, diff);
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.hp = p.stats.maxHp = 1e9;
      e.leap = 'crouch'; e.pat = 'lunge'; e.leapT = 0.01; e.leapCd = 99; e.speed = 0; e.lungeX = e.x - 300; e.pillarT = 99; e.boomT = 99; e.dagT = 99;
      let hits = 0, maxJump = 0, end = 0, prevX = e.x, prevS = -1;
      for (let i = 0; i < 6 / TICK; i++) {
        p.invT = 9999; w.step(new Map()); const sNow = e.stabs ?? 0; if (prevS > sNow && !end) hits++; prevS = e.pat === 'lunge' ? sNow : prevS;
        maxJump = Math.max(maxJump, Math.abs(e.x - prevX)); prevX = e.x;
        p.x = e.x - 300;
        if (!end && !e.pat) { end = i * TICK; e.leapCd = 99; }
      }
      if (diff === 'story') expect(hits).toBe(1); else expect(hits).toBe(3);
      if (diff === 'normal' || diff === 'hard') expect(maxJump).toBeGreaterThan(30);
      expect(end).toBeGreaterThan(0);
    }
  });
  it('3연 달려들기 이동 중에는 몸통 접촉 피해 없음', () => {
    const w = new World('reservoir', 7, 'normal');
    const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
    const e = w.enemies.find(o => o.mob === 'true_corvus')!;
    e.dormant = false; e.held = false;
    p.hp = p.stats.maxHp = 1e9; e.speed = 0; e.leapCd = 99;
    e.pat = 'lunge'; e.leap = 'leap'; e.ph = 2; e.leapT = 5; e.stabs = 2; e.vx = 0; e.lungeX = e.x + 500; e.onGround = true;
    p.x = e.x; p.y = e.y;
    for (let i = 0; i < 20; i++) { p.invT = 0; w.step(new Map()); e.leapT = 5; e.ph = 2; p.x = e.x; }
    expect(p.hp).toBe(p.stats.maxHp);
  });
  it('달려들기: 기억한 자리로 점프해서 떨어짐 (자리를 피하면 안 맞음)', () => {
    const { w, p, e } = setup();
    e.leapCd = 0; e.pat = undefined; e.leap = 'none';
    p.x = e.x - 400;
    let top = e.y, started = false, hit = false;
    const y0 = e.y;
    for (let i = 0; i < 4 / TICK; i++) {
      if (e.pat === 'lunge' && !started) { started = true; p.x = e.x - 400 - 300; }
      if (started && e.pat !== 'lunge') break;
      if (e.pat && e.pat !== 'lunge') { e.pat = undefined; e.leap = 'none'; e.leapCd = 0; }
      const h = p.hp; p.invT = 0; w.step(new Map()); if (p.hp < h) hit = true;
      top = Math.min(top, e.y);
    }
    expect(started).toBe(true);
    expect(top).toBeLessThan(y0 - 40);
    expect(hit).toBe(false);
  });
  describe('마기 오라 · 마기 실드', () => {
    // 2페이즈로: HP 를 깎으면 전환 연출(무적) → 끝나면 2페이즈
    // (아래 describe 밖에서도 쓰도록 맨 위 toP2 사용)
    // 한 대 때려 본 피해 (코르버스에게 직접)
    const hit = (w: World, p: PlayerState, e: Enemy) => {
      const h0 = e.hp;
      (w as unknown as { hitEnemy(e: Enemy, h: unknown): void }).hitEnemy(e, { owner: p, face: 1, coef: 1, elem: null, order: 0, chain: false, kb: 0, sm: 1, skill: 'basic' });
      return h0 - e.hp;
    };
    it('버프 칸: 오라 안 = 마기 침식, 밖 = 마기 억압 (단계 표시), 오라가 꺼지면 없음', () => {
      const { w, p, e } = setup();
      w.step(new Map());
      p.x = e.x - 100;
      expect(playerBuffs(p, w.enemies).find(b => b.id === 'magi_in')?.level).toBe(3);
      p.x = e.x - 600;
      expect(playerBuffs(p, w.enemies).some(b => b.id === 'magi_out')).toBe(true);
      e.aura = 0;
      expect(playerBuffs(p, w.enemies).some(b => b.id.startsWith('magi'))).toBe(false);
    });
    it('오라 밖에서 때리면 피해가 줄고, 안에서는 그대로', () => {
      const { w, p, e } = setup();
      w.step(new Map());
      expect(e.aura).toBe(3);
      const avg = (x: number) => { let t = 0; for (let i = 0; i < 40; i++) { p.x = x; t += hit(w, p, e); } return t / 40; };
      const inside = avg(e.x - 100), outside = avg(e.x - 500);
      // 1페이즈: 밖에서 -30%
      expect(outside / inside).toBeGreaterThan(0.58);
      expect(outside / inside).toBeLessThan(0.82);
    });
    it('오라 반경: 1페이즈 170, 2페이즈는 단계가 낮을수록 좁음 (340·260·190), 밖 피해 감소 1페 30%·2페 단계별', () => {
      expect(corvusAuraRadius(1, 3)).toBe(260);
      expect([3, 2, 1].map(l => corvusAuraRadius(2, l))).toEqual([340, 260, 190]);
      expect(corvusAuraOut(1, 3)).toBe(0.3);
      expect([3, 2, 1].map(l => corvusAuraOut(2, l))).toEqual([0.5, 0.35, 0.2]);
    });
    it('2페이즈: 실드가 생기고, 평소엔 조금씩, 탈진 중엔 크게 깎임. 실드가 줄면 오라 단계가 내려가고 0이면 해제', () => {
      const { w, p, e } = setup();
      toP2(w, e);
      expect(e.phase).toBe(2);
      expect(e.shield).toBe(1);
      e.hp = e.maxHp * 0.4; e.pat = undefined; e.leap = 'none';
      hit(w, p, e);
      expect(e.shield!).toBeGreaterThan(0.95);
      e.shield = 0.5; w.step(new Map()); expect(e.aura).toBe(2);
      e.shield = 0.2; w.step(new Map()); expect(e.aura).toBe(1);
      e.shield = 0; w.step(new Map()); expect(e.aura).toBe(0);
      e.shield = 1; e.pat = 'tired'; e.phT = 5; e.leap = 'crouch';
      const before = e.shield; hit(w, p, e);
      expect(before - e.shield!).toBeGreaterThan(0.05);
      w.step(new Map()); expect(e.aura).toBe(0);
    });
  });
  it('2페이즈 전환 연출: 잠시 무적(HP 그대로)이다가 2페이즈, 그동안 오라는 그대로', () => {
    const { w, p, e } = setup();
    e.hp = e.maxHp * 0.4;
    w.step(new Map());
    expect(e.pat).toBe('transform');
    expect(e.phase).toBe(1);
    const lock = e.hp;
    for (let i = 0; i < 1.5 / TICK; i++) { e.hp -= 500; w.step(new Map()); }
    expect(e.hp).toBe(lock);
    expect(e.phase).toBe(1);
    for (let i = 0; i < 4 / TICK && e.phase !== 2; i++) w.step(new Map());
    expect(e.phase).toBe(2);
    expect(e.pat).toBeUndefined();
    void p;
  });
  it('끌어당기기: 떨다가 점점 빨리 끌려감 (반대로 걸어도 끌려옴), 코앞에서 멈춤', () => {
    const { w, p, e } = setup();
    toP2(w, e);
    e.pat = 'pull'; e.ph = 0; e.phT = TRUE_CORVUS.pullWindup; e.leap = 'crouch'; e.leapCd = 99;
    p.x = e.x - 330;
    const x0 = p.x;
    const away = { ...emptyCommand(), move: -1 as const };
    // 떠는 동안은 안 끌려감
    for (let i = 0; i < (TRUE_CORVUS.pullWindup - 0.1) / TICK; i++) { e.pillarT = 99; w.step(new Map([[p.id, away]])); }
    expect(e.pat).toBe('pull');
    const d1 = Math.abs(p.x - x0);
    for (let i = 0; i < 3 / TICK && e.pat === 'pull'; i++) { e.pillarT = 99; w.step(new Map([[p.id, away]])); }
    expect(e.pat).toBeUndefined();
    // 떠는 동안 계속 도망쳐 590 이나 벌어졌어도 (걸어서만 도망쳤다면 1000 넘게) 코앞 가까이 끌려옴
    expect(Math.abs(p.x + p.w / 2 - (e.x + e.w / 2))).toBeLessThan(260);
    void d1;
  });
  it('마기 기둥은 일발형: 솟는 순간 그 자리에 있으면 한 번 맞고 코르버스 키 안팎으로 뜸, 피하면 안 맞음, 곧 사라짐', () => {
    for (const stay of [true, false]) {
      const { w, p, e } = setup();
      toP2(w, e);
      e.pillarT = 99; e.legendT = 99; e.leapCd = 99;
      const T = TRUE_CORVUS;
      p.invT = 0; p.x = 1000 - p.w / 2; p.y = GROUND_Y - p.h; p.vy = 0;
      (w as unknown as { pillars: { x: number; t: number }[] }).pillars.push({ x: 1000, t: 0 });
      const hp0 = p.hp, y0 = p.y;
      let top = p.y, hits = 0, air = 0;
      for (let i = 0; i < (T.pillarWarn + 0.6) / TICK; i++) {
        e.pillarT = 99; e.legendT = 99; e.leapCd = 99;
        if (!stay && i * TICK < T.pillarWarn - 0.1) p.x = 300;
        const h = p.hp; w.step(new Map()); if (p.hp < h) hits++;
        top = Math.min(top, p.y);
        if (stay && i * TICK >= T.pillarWarn && !p.onGround) air += TICK;
      }
      expect(w.pillars.length).toBe(0);
      if (stay) { expect(air).toBeLessThan(1.2); expect(air).toBeGreaterThan(0.4); }
      if (stay) {
        expect(hits).toBe(1);
        expect(p.hp).toBeLessThan(hp0);
        expect(y0 - top).toBeGreaterThan(350);
        expect(y0 - top).toBeLessThan(470);
      } else expect(hits).toBe(0);
    }
  });
  it('마기 기둥 피해: 스토리는 고정 피해(방어력·난이도 배율), 노멀 최대 HP 10%, 하드 20%', () => {
    for (const diff of ['story', 'normal', 'hard'] as const) {
      const w = new World('reservoir', 7, diff);
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 1000);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.stats.def = 0;
      const max = p.stats.maxHp;
      e.leapCd = 99; e.pillarT = 99; e.legendT = 99; e.speed = 0;
      p.invT = 0; p.x = 1000 - p.w / 2; p.y = GROUND_Y - p.h; p.vy = 0; p.hp = max;
      (w as unknown as { pillars: { x: number; t: number }[] }).pillars.push({ x: 1000, t: 0 });
      let lost = 0;
      for (let i = 0; i < (TRUE_CORVUS.pillarWarn + 0.3) / TICK; i++) { e.pillarT = 99; e.legendT = 99; e.leapCd = 99; const h = p.hp; w.step(new Map()); lost = Math.max(lost, h - p.hp); }
      if (diff === 'story') expect(lost).toBe(Math.round(TRUE_CORVUS.pillarDmg * hpScale(18) * 0.7));
      else expect(lost).toBe(Math.round(max * (diff === 'normal' ? 0.1 : 0.2)));
    }
  });
  it('마기 파도 피해: 스토리 최대 HP 30%, 노멀 60%, 하드 즉사', () => {
    for (const diff of ['story', 'normal', 'hard'] as const) {
      const w = new World('reservoir', 7, diff);
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      p.hp = p.stats.maxHp;
      p.invT = 0; p.y = GROUND_Y - p.h; p.onGround = true;
      (w.shockwaves as { x: number; dir: number; hit: Set<string> }[]).push({ x: p.x - 30, dir: 1, hit: new Set() });
      for (let i = 0; i < 0.3 / TICK; i++) w.step(new Map());
      if (diff === 'story') { expect(p.hp).toBeCloseTo(p.stats.maxHp * 0.7, -1); expect(p.stunT).toBe(0); }
      else if (diff === 'normal') expect(p.hp).toBeCloseTo(p.stats.maxHp * 0.4, -1);
      else expect(p.hp).toBeLessThanOrEqual(0);
    }
  });
  it('마기 기둥은 노멀부터 더 자주 생김', () => {
    const count = (diff: 'story' | 'normal') => {
      const w = new World('reservoir', 7, diff);
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.invT = 9999; p.hp = p.stats.maxHp = 1e9;
      e.hp = e.maxHp * 0.4;
      for (let i = 0; i < 6 / TICK && e.phase !== 2; i++) w.step(new Map());
      e.legendT = 99; e.pullT = 99; e.vortexT = 99; e.dagT = 99; e.boomT = 99; e.volleyT = 99; e.speed = 0; e.pillarT = 0;
      let n = 0, prev = 0;
      for (let i = 0; i < 60 / TICK; i++) {
        e.legendT = 99; e.pullT = 99; e.vortexT = 99; e.dagT = 99; e.boomT = 99; e.volleyT = 99; p.x = 20;
        w.step(new Map());
        if (w.pillars.length > prev) n += w.pillars.length - prev;
        prev = w.pillars.length;
      }
      return n;
    };
    expect(count('normal')).toBeGreaterThan(count('story') * 1.3);
  });
  it('탈진한 코르버스는 받는 피해가 2배 (골렘 기절처럼)', () => {
    const dmg = (tired: boolean) => {
      const w = new World('reservoir', 7, 'normal');
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.x = e.x - 60; e.phase = 2; e.aura = 0; e.shield = 0;
      if (tired) { e.pat = 'tired'; e.phT = 99; }
      const hp0 = e.hp;
      let total = 0;
      for (let i = 0; i < 40; i++) { e.phT = 99; if (tired) e.pat = 'tired'; (w as unknown as { hitEnemy(e: Enemy, h: unknown): void }).hitEnemy(e, { owner: p, face: 1, coef: 1, elem: null, order: 0, chain: false, kb: 0, sm: 1, skill: 'basic' }); }
      total = hp0 - e.hp;
      return total;
    };
    expect(dmg(true) / dmg(false)).toBeGreaterThan(1.7);
    expect(dmg(true) / dmg(false)).toBeLessThan(2.3);
  });
  it('받는 피해 2배는 마기 실드가 깨진 채 탈진했을 때만 (둘 중 하나만이면 1배), 노멀·하드는 체력 계수가 더 곱해짐', () => {
    const dmg = (shield: number, tired: boolean) => {
      const w = new World('reservoir', 7, 'normal');
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.x = e.x - 60; e.phase = 2; e.aura = 0; e.shield = shield;
      if (tired) { e.pat = 'tired'; e.phT = 99; }
      let total = 0;
      for (let i = 0; i < 40; i++) { const h0 = e.hp; e.shield = shield; (w as unknown as { hitEnemy(e: Enemy, h: unknown): void }).hitEnemy(e, { owner: p, face: 1, coef: 1, elem: null, order: 0, chain: false, kb: 0, sm: 1, skill: 'basic' }); total += h0 - e.hp; }
      return total;
    };
    const base = dmg(1, false);
    expect(dmg(0, false) / base).toBeLessThan(1.3);
    expect(dmg(1, true) / base).toBeLessThan(1.3);
    expect(dmg(0, true) / base).toBeGreaterThan(1.7);
    expect(dmg(0, true) / base).toBeLessThan(2.3);
    for (const [diff, k] of [['story', 0.7], ['normal', 1.89], ['hard', 2.7]] as const) {
      const w = new World('reservoir', 7, diff);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      expect(e.maxHp).toBe(Math.round(MONSTERS.true_corvus.hp * k * atkScale(diff === 'hard' ? 20 : 18)));
    }
  });
  it('마기 침식: 노멀부터 오라 안에서 중첩이 쌓여 최대 HP 가 줄고(노멀 30%), 밖에서 줄어듦. 스토리는 쌓이기만 하고 최대 HP 는 안 줄어듦 (하드는 아래 따로)', () => {
    for (const diff of ['story', 'normal'] as const) {
      const w = new World('reservoir', 7, diff);
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.hp = p.stats.maxHp;
      toP2(w, e);
      const hold = () => { e.leapCd = 99; e.pillarT = 99; e.legendT = 99; e.pullT = 99; e.vortexT = 99; e.dagT = 99; e.boomT = 99; e.volleyT = 99; e.speed = 0; e.shield = 0.2; };
      p.invT = 9999; p.x = e.x - 100;
      const max = p.stats.maxHp;
      for (let i = 0; i < 14 / TICK; i++) { hold(); w.step(new Map()); p.x = e.x - 100; }
      const cut = { story: 0, normal: 0.3 }[diff];
      expect(p.rot).toBeGreaterThan(diff === 'story' ? 5 : 19);
      if (diff === 'story') { expect(p.hpCut).toBe(0); expect(p.hp).toBe(max); continue; }
      expect(p.hpCut).toBeCloseTo(cut, 2);
      expect(p.hp).toBeLessThanOrEqual(Math.round(max * (1 - cut)));
      // 오라 밖으로: 초당 줄어듦
      for (let i = 0; i < 4 / TICK; i++) { hold(); w.step(new Map()); p.x = e.x - 600; }
      expect(p.rot).toBeLessThan(13);
      expect(p.hpCut).toBeLessThan(cut);
      // 코르버스가 탈진하면 훨씬 빨리 풀림
      p.rot = 20; e.pat = 'tired'; e.phT = 99; e.leap = 'crouch';
      for (let i = 0; i < 2 / TICK; i++) { hold(); e.pat = 'tired'; e.phT = 99; w.step(new Map()); p.x = e.x - 600; }
      expect(p.rot).toBeLessThan(10);
    }
  });
  describe('스토리 (CORVUS_STORY, 2026-12-02)', () => {
    const storySetup = () => {
      const w = new World('reservoir', 11, 'story');
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.hp = p.stats.maxHp;
      toP2(w, e);
      return { w, p, e };
    };
    it('까마귀 안 날림, 부메랑 없음, 대흡입 없음', () => {
      const { w, p, e } = storySetup();
      let crows = 0, boom = 0, vortex = 0;
      p.invT = 9999;
      for (let i = 0; i < 70 / TICK; i++) {
        e.pillarT = 99; e.bigT = 99; e.volleyT = 99;
        w.step(new Map()); p.x = 20;
        crows += w.enemies.filter(o => o.mob === 'magi_crow' && !o.dead).length;
        boom += w.blades.length; if (e.pat === 'vortex') vortex++;
      }
      expect(crows).toBe(0); expect(boom).toBe(0); expect(vortex).toBe(0);
    });
    it('마기 파도: 벽 없음, 코르버스는 한쪽에 고정, 파도 3번, 맞으면 최대 HP 30% (기절 없음)', () => {
      const { w, p, e } = storySetup();
      e.bigT = 0; e.leapCd = 0; e.bigNext = 'wave'; e.pillarT = 99; e.volleyT = 99;
      p.invT = 0; p.hp = p.stats.maxHp = 1e6;
      let waves = 0, prev = 0, walls = false, xs = new Set<number>(), stun = 0, tired = false, grace = false;
      for (let i = 0; i < 40 / TICK; i++) {
        if (e.pat === 'tired') tired = true;
        if (e.pat === 'legend' && e.ph === 7) grace = true;
        if (tired) break;
        e.pillarT = 99; e.volleyT = 99; e.orbT = 99;
        w.step(new Map());
        if (w.magiWalls) walls = true;
        if (e.pat === 'hwave') xs.add(Math.round(e.x));
        const n = w.shockwaves.length; if (n > prev) waves += n - prev; prev = n;
        if (p.stunT > 0) stun++;
        p.x = 600; p.onGround = false; p.y = GROUND_Y - p.h - 400; p.vy = 0;
      }
      expect(tired).toBe(true); expect(grace).toBe(false);
      expect(walls).toBe(false); expect(waves).toBe(3); expect(stun).toBe(0);
      expect(xs.size).toBe(1);
    });
    it('마기 파도 피해: 최대 HP 30%', () => {
      const { w, p } = storySetup();
      p.invT = 0; p.hp = p.stats.maxHp; p.y = GROUND_Y - p.h; p.onGround = true;
      (w.shockwaves as { x: number; dir: number; hit: Set<string> }[]).push({ x: p.x - 30, dir: 1, hit: new Set() });
      const max = p.stats.maxHp;
      for (let i = 0; i < 0.3 / TICK; i++) w.step(new Map());
      expect(p.hp).toBeLessThanOrEqual(Math.round(max * 0.7) + 1);
      expect(p.hp).toBeGreaterThan(max * 0.6);
    });
    it('결계 즉사: 준비 10초, 시전 중 결계 밖이면 현재 HP 의 90% 를 딱 한 번만 (결계를 들락거려도)', () => {
      const { w, p, e } = storySetup();
      e.bigT = 0; e.leapCd = 0; e.bigNext = 'purge'; e.pillarT = 99; e.volleyT = 99;
      p.invT = 9999; p.hp = p.stats.maxHp = 1000;
      let t = 0;
      for (; t < 20 / TICK && e.ph !== 2; t++) { e.pillarT = 99; w.step(new Map()); p.x = 20; }
      expect(e.pat).toBe('purge');
      expect(t * TICK).toBeGreaterThan(10.5); expect(t * TICK).toBeLessThan(12.5);
      // 결계 밖에서 맞고, 결계 안으로 갔다가 다시 밖으로 나와도 더 안 맞음
      w.step(new Map());
      expect(p.hp).toBeLessThanOrEqual(110); expect(p.hp).toBeGreaterThanOrEqual(1);
      const hp1 = p.hp;
      w.barrier = { x: p.x + p.w / 2, t: 1 };
      for (let i = 0; i < 0.3 / TICK; i++) w.step(new Map());
      w.barrier = null;
      for (let i = 0; i < 1.5 / TICK; i++) w.step(new Map());
      expect(p.hp).toBe(hp1);
    });
  });
  describe('노멀 (CORVUS_NORMAL, 2026-12-03)', () => {
    const normalSetup = () => {
      const w = new World('reservoir', 11, 'normal');
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.hp = p.stats.maxHp;
      toP2(w, e);
      return { w, p, e };
    };
    it('오라 밖 피해 감소: 2페이즈 1·2·3단계 20/30/40%, 1페이즈 30%', () => {
      expect(corvusAuraOut(2, 1, true)).toBe(0.2);
      expect(corvusAuraOut(2, 2, true)).toBe(0.3);
      expect(corvusAuraOut(2, 3, true)).toBe(0.4);
      expect(corvusAuraOut(1, 3, true)).toBe(0.3);
    });
    it('까마귀·대흡입·단검 없음, 정화 구슬은 나옴', () => {
      const { w, p, e } = normalSetup();
      let crows = 0, vortex = 0, dagger = 0, orbs = 0;
      p.invT = 9999;
      for (let i = 0; i < 70 / TICK; i++) {
        e.pillarT = 99; e.bigT = 99; e.volleyT = 99;
        w.step(new Map()); p.x = 20;
        crows += w.enemies.filter(o => o.mob === 'magi_crow' && !o.dead).length;
        if (e.pat === 'vortex') vortex++;
        dagger += w.daggers.length; orbs = Math.max(orbs, w.cleanseOrbs.length);
      }
      expect(crows).toBe(0); expect(vortex).toBe(0); expect(dagger).toBe(0); expect(orbs).toBeGreaterThan(0);
    });
    it('마기 파도: 벽(맵 폭 10%), 파도 4번, 뒤에 유예(6초) → 탈진, 못 하면 실드 회복', () => {
      const { w, p, e } = normalSetup();
      e.bigT = 0; e.leapCd = 0; e.bigNext = 'wave'; e.pillarT = 99; e.volleyT = 99;
      p.invT = 0; p.hp = p.stats.maxHp = 1e6;
      let waves = 0, prev = 0, wall = 0, grace = false;
      e.shield = 0.2;
      for (let i = 0; i < 50 / TICK; i++) {
        e.pillarT = 99; e.volleyT = 99; e.orbT = 99;
        w.step(new Map());
        if (w.magiWalls) wall = Math.max(wall, w.magiWalls.l - w.bounds.l);
        if (e.pat === 'legend' && e.ph === 7) { grace = true; if ((e.phT ?? 9) < 5.5) break; }
        const n = w.shockwaves.length; if (n > prev) waves += n - prev; prev = n;
        p.x = 600; p.onGround = false; p.y = GROUND_Y - p.h - 400; p.vy = 0;
      }
      expect(waves).toBe(4); expect(grace).toBe(true);
      expect(wall).toBeCloseTo((w.bounds.r - w.bounds.l) * 0.1, 0);
      // 유예 동안 못 때리면 실드 회복
      for (let i = 0; i < 8 / TICK; i++) { e.pillarT = 99; e.volleyT = 99; w.step(new Map()); p.x = 20; }
      expect(e.shield ?? 0).toBeGreaterThan(0.5);
    });
  });
  describe('하드 2페이즈 리메이크 (CORVUS_HARD, 2026-12-02)', () => {
    const hardSetup = (diff: 'hard' | 'hard_lite' = 'hard') => {
      const w = new World('reservoir', 11, diff);
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.hp = p.stats.maxHp;
      toP2(w, e);
      return { w, p, e };
    };
    it('침식: 쌓이는 속도는 노멀의 절반, 오라 밖이어도 마지막으로 쌓이고 2초 뒤부터 2초마다 1씩만 줄어듦 (최대 HP 50%)', () => {
      const { w, p, e } = hardSetup();
      const hold = () => { e.leapCd = 99; e.pillarT = 99; e.bigT = 99; e.orbT = 99; e.crowT = 99; e.pullT = 99; e.vortexT = 99; e.boomT = 99; e.speed = 0; e.shield = 0.2; };
      p.invT = 9999;
      for (let i = 0; i < 10 / TICK; i++) { hold(); w.step(new Map()); p.x = e.x - 100; }
      const r10 = p.rot;
      expect(r10).toBeGreaterThan(TRUE_CORVUS.hpRot.gain[1] * CORVUS_HARD.rot.gainMul * 10 - 0.5);
      expect(r10).toBeLessThan(TRUE_CORVUS.hpRot.gain[1] * TRUE_CORVUS.hpRot.gainMul * 10 - 2);
      p.rot = 20;
      for (let i = 0; i < 1 / TICK; i++) { hold(); w.step(new Map()); p.x = e.x - 100; }
      expect(p.hpCut).toBeCloseTo(0.5, 2);
      for (let i = 0; i < 4.1 / TICK; i++) { hold(); w.step(new Map()); p.x = e.x - 700; }
      expect(p.rot).toBe(18);
    });
    it('까마귀에 부딪히면 침식 +1, 정화 구슬을 먹으면 −10', () => {
      const { w, p, e } = hardSetup();
      e.crowT = 0; e.leapCd = 99; e.bigT = 99; e.pillarT = 99;
      w.step(new Map());
      const crows = w.enemies.filter(o => o.mob === 'magi_crow' && !o.dead);
      expect(crows.length).toBe(CORVUS_HARD.crows.n);
      p.rot = 5; p.invT = 0; p.hp = 1e9; crows[0].x = p.x; crows[0].y = p.y;
      w.step(new Map());
      expect(Math.floor(p.rot)).toBeGreaterThanOrEqual(6);
      p.rot = 15;
      w.cleanseOrbs.push({ id: 'o', x: p.x + p.w / 2, y: p.y + p.h / 2, t: 0 });
      w.step(new Map());
      expect(p.rot).toBeLessThan(6);
    });
    it('큰 패턴 순환: 마기 파도(벽 + 텔레포트 5번 즉사 파도) → 탈진 → 35초 뒤 결계 즉사 (구체를 깨고 결계 안이면 삶) → 착지', () => {
      const { w, p, e } = hardSetup();
      e.bigT = 0; e.leapCd = 0;
      let waves = 0, sawWalls = false, sides = new Set<number>(), sawTired = false;
      for (let i = 0; i < 30 / TICK; i++) {
        p.hp = p.stats.maxHp; p.invT = 9999; p.rot = 0;
        const n = w.shockwaves.length;
        w.step(new Map());
        if (w.shockwaves.length > n) { waves++; sides.add(Math.sign(w.shockwaves[w.shockwaves.length - 1].dir)); }
        if (w.magiWalls) sawWalls = true;
        if (e.pat === 'tired' || (e.pat === 'legend' && e.ph === 7)) sawTired = true;
        if (sawTired && !e.pat) break;
      }
      expect(waves).toBe(CORVUS_HARD.wave.waves);
      expect(sawWalls).toBe(true);
      expect(w.magiWalls).toBeNull();
      expect(sawTired).toBe(true);
      expect(e.bigNext).toBe('purge');
      // 결계 즉사
      e.bigT = 0; e.leapCd = 0; e.pat = undefined; e.leap = 'none';
      let started = false;
      for (let i = 0; i < 3 / TICK && !started; i++) { p.hp = p.stats.maxHp; w.step(new Map()); started = e.pat === 'purge'; }
      expect(started).toBe(true);
      const seal = w.enemies.find(o => o.mob === 'magi_seal' && !o.dead)!;
      expect(seal).toBeTruthy();
      e.shield = 0.3; const sh0 = 0.3;
      // 구체를 깸 → 결계 안에 서 있음
      for (let i = 0; i < 2 / TICK; i++) w.step(new Map());
      expect(e.y).toBeLessThan(GROUND_Y - e.h - 200);
      (w as unknown as { kill(e: Enemy, p: PlayerState): void }).kill(seal, p);
      expect(w.barrier).toBeTruthy();
      let died = false, attacked = false;
      for (let i = 0; i < 16 / TICK && e.pat === 'purge'; i++) {
        p.x = w.barrier!.x - p.w / 2; p.y = GROUND_Y - p.h; p.rot = Math.max(p.rot, 0);
        w.step(new Map());
        if (w.crowStorm?.ph === 'attack') attacked = true;
        if (p.hp <= 0) died = true;
      }
      expect(attacked).toBe(true);
      expect(died).toBe(false);
      expect(e.pat).toBeUndefined();
      expect(e.y).toBe(GROUND_Y - e.h);
      expect((e.shield ?? 0) - sh0).toBeCloseTo(CORVUS_HARD.shield.charge, 1);
    });
    it('마기 파도 준비: 경고 문구 → 벽이 맵 끝에서 좁혀 옴 → 발도 자세 → 가운데 붉은 예고 → 첫 파도', () => {
      const { w, p, e } = hardSetup();
      e.bigT = 0; e.bigNext = 'wave'; e.leapCd = 0;
      for (let i = 0; i < 3 / TICK && e.pat !== 'hwave'; i++) { p.invT = 9999; w.step(new Map()); }
      expect(e.pat).toBe('hwave');
      expect(w.bossAlert?.text).toBe(CORVUS_HARD.alert.wave);
      const l0 = w.magiWalls!.l;
      for (let i = 0; i < 1.5 / TICK; i++) { p.invT = 9999; p.hp = p.stats.maxHp; w.step(new Map()); }
      expect(w.magiWalls!.l).toBeGreaterThan(l0 + 20);
      expect(w.shockwaves.length).toBe(0);
      let t = 0;
      for (let i = 0; i < 8 / TICK && !w.shockwaves.length; i++) { p.invT = 9999; p.hp = p.stats.maxHp; w.step(new Map()); t += TICK; }
      const P = CORVUS_HARD.wavePrep;
      expect(t + 1.5).toBeGreaterThan(P.close + P.draw + P.warnLead + CORVUS_HARD.wave.raise - 0.1);
      expect(w.bossAlert).toBeNull();
    });
    it('마기 파도 뒤 탈진을 못 시키면 마기 실드 2단계 회복', () => {
      const { w, p, e } = hardSetup();
      e.shield = 0.1; e.pat = 'legend'; e.ph = 7; e.phT = 0.01; e.graceDmg = 0; e.leap = 'none';
      for (let i = 0; i < 3; i++) { p.invT = 9999; w.step(new Map()); }
      expect(e.pat).not.toBe('tired');
      expect(e.shield).toBeCloseTo(0.1 + CORVUS_HARD.shield.failRegen, 3);
    });
    it('결계 즉사: 구체를 못 깨면 즉사', () => {
      const { w, p, e } = hardSetup();
      e.bigT = 0; e.bigNext = 'purge'; e.leapCd = 0;
      let died = false;
      for (let i = 0; i < 20 / TICK && !died; i++) { p.invT = 9999; w.step(new Map()); if (p.hp <= 0 || p.downT > 0) died = true; }
      expect(died).toBe(true);
    });
    it('마기 실드: 하드는 깎기 빡세고 마기 파도에서 다시 안 참, 하드(열화판)는 노멀만큼 깎임', () => {
      for (const diff of ['hard', 'hard_lite'] as const) {
        const { w, p, e } = hardSetup(diff);
        e.shield = 0.5; e.bigT = 0; e.leapCd = 0;
        for (let i = 0; i < 1 / TICK; i++) { p.invT = 9999; w.step(new Map()); }
        expect(e.pat).toBe('hwave');
        expect(e.shield).toBe(0.5);
        const hit = diff === 'hard' ? CORVUS_HARD.shield.hit : CORVUS_HARD.shield.lite.hit;
        expect(hit).toBe(diff === 'hard' ? CORVUS_HARD.shield.hit : TRUE_CORVUS.shieldHit);
      }
      expect(CORVUS_HARD.shield.hit).toBeLessThan(TRUE_CORVUS.shieldHit);
    });
    it('2페이즈에서 단검 던지기·작은 파도 없음', () => {
      const { w, p, e } = hardSetup();
      let dag = false, small = false;
      for (let i = 0; i < 90 / TICK; i++) {
        p.hp = p.stats.maxHp; p.invT = 9999; p.rot = 0;
        w.step(new Map());
        if (w.daggers.length) dag = true;
        if (w.shockwaves.some(s => s.small)) small = true;
        if (w.barrier === null && e.pat === 'purge' && e.ph === 1) { const s2 = w.enemies.find(o => o.mob === 'magi_seal' && !o.dead); if (s2) (w as unknown as { kill(e: Enemy, p: PlayerState): void }).kill(s2, p); }
        if (w.barrier) { p.x = w.barrier.x - p.w / 2; p.y = GROUND_Y - p.h; }
      }
      expect(dag).toBe(false);
      expect(small).toBe(false);
    });
  });
  it('하드: 침식 20중첩이면 코르버스가 자힐, 노멀은 자힐 없음', () => {
    for (const diff of ['normal', 'hard'] as const) {
      const w = new World('reservoir', 7, diff);
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      toP2(w, e);
      p.invT = 9999; p.rot = 20;
      e.hp = e.maxHp * 0.8;
      const h0 = e.hp;
      for (let i = 0; i < 3 / TICK; i++) { e.leapCd = 99; e.pillarT = 99; e.legendT = 99; e.pullT = 99; e.vortexT = 99; e.dagT = 99; e.boomT = 99; e.volleyT = 99; e.speed = 0; p.x = e.x - 100; p.rot = 20; w.step(new Map()); }
      if (diff === 'hard') expect(e.hp).toBeGreaterThan(h0 + e.maxHp * 0.004 * 2); else expect(e.hp).toBe(h0);
    }
  });
  it('탈진 조건: 유예 (스토리는 확정 탈진, 마기 파도 테스트에서) 동안 최대 HP 3% 이상 줘야 탈진 (못 주면 탈진 없이 다시 패턴)', () => {
    for (const [diff, give] of [['normal', false], ['normal', true], ['hard', true]] as const) {
      const w = new World('reservoir', 7, diff);
      const p = w.addPlayer('p', newSave('t', 'warrior', 'M'), 300);
      const e = w.enemies.find(o => o.mob === 'true_corvus')!;
      e.dormant = false; e.held = false;
      p.invT = 9999; p.hp = p.stats.maxHp = 1e9;
      e.hp = e.maxHp * 0.4;
      for (let i = 0; i < 6 / TICK && e.phase !== 2; i++) w.step(new Map());
      e.legendT = 0; e.leapCd = 0; e.pillarT = 99; e.pat = undefined; e.leap = 'none';
      let tired = false, grace = false, legendSeen = false;
      for (let i = 0; i < 40 / TICK; i++) {
        e.pillarT = 99; e.volleyT = 99; w.step(new Map()); p.x = 20;
        if (e.pat === 'legend') legendSeen = true;
        if (e.pat === 'legend' && e.ph === 7) {
          grace = true;
          if (give) { e.graceDmg = e.maxHp * TRUE_CORVUS.tiredHpPct; }
        }
        if (e.pat === 'tired') { tired = true; break; }
        if (legendSeen && !e.pat && !e.legendT) break;
        if (legendSeen && !e.pat) { e.legendT = 999; break; }
      }
      expect(tired).toBe(give);
      expect(grace).toBe(true);
    }
  });
  it('HP 절반 아래로 → 2페이즈 (느려짐), 이야기로 깰 때만 컷신', () => {
    for (const coop of [false, true]) {
      const { w, e } = setup(coop);
      const sp = e.speed;
      const evs = toP2(w, e);
      expect(e.phase).toBe(2);
      expect(e.speed).toBeLessThan(sp);
      expect(evs.some(ev => ev.type === 'cutscene')).toBe(coop);
    }
  });
  it('2페이즈: 마기 기둥이 솟아 맞으면 피해', () => {
    const { w, p, e } = setup(false, 'normal');
    toP2(w, e);
    e.legendT = 99; e.pillarT = 0; e.leapCd = 99;
    const hp0 = p.hp;
    for (let i = 0; i < 1.5 / TICK; i++) { e.leapCd = 99; e.legendT = 99; w.step(new Map()); if (w.pillars.length) { for (const pl of w.pillars) pl.x = p.x + p.w / 2; } }
    expect(p.hp).toBeLessThan(hp0);
  });
});

describe('들꽃 양봉장 (성실한 꿀벌)', () => {
  const up = () => ({ ...emptyCommand(), upPressed: true });
  function farm(phase: 0 | 1 | 2, seed = 3) {
    const w = new World('bee_farm', seed);
    w.dayPhase = phase;
    const s = newSave('t', 'warrior', 'M');
    const p = w.addPlayer('p', s, 50);
    return { w, s, p };
  }
  /** 꿀벌을 모두 잡고 플레이어를 멀리 둔 채 다시 나오게 함 */
  function respawnAll(w: World, p: PlayerState) {
    for (const e of w.enemies) if (!e.dead) inside(w).kill(e, p);
    w.coins = [];
    p.x = 5000;
    run(w, 6);
  }

  it('밤에는 성실한 꿀벌이 안 나오고, 아침에는 나오지만 맵에 하나만', () => {
    const night = farm(2);
    for (let i = 0; i < 20; i++) respawnAll(night.w, night.p);
    expect(night.w.enemies.some(e => e.mob === 'worker_bee')).toBe(false);
    const morning = farm(0);
    let seen = false;
    for (let i = 0; i < 20; i++) {
      respawnAll(morning.w, morning.p);
      const n = morning.w.enemies.filter(e => !e.dead && e.mob === 'worker_bee').length;
      expect(n).toBeLessThanOrEqual(1);
      if (n) seen = true;
    }
    expect(seen).toBe(true);
  });

  it('↑ 로 채집하면 벌집 조각을 얻고 꿀벌은 사라짐 (경험치 없음)', () => {
    const { w, s, p } = farm(0);
    let bee: Enemy | undefined;
    for (let i = 0; i < 40 && !bee; i++) { respawnAll(w, p); bee = w.enemies.find(e => !e.dead && e.mob === 'worker_bee'); }
    expect(bee).toBeTruthy();
    w.enemies.splice(0, w.enemies.length, bee!); // 같은 무리 꿀벌은 빼고
    // 플레이어를 꿀벌 바로 아래로
    p.x = bee!.x + bee!.w / 2 - p.w / 2; p.y = GROUND_Y - p.h;
    bee!.y = GROUND_Y - bee!.h - 20; bee!.hoverY = bee!.y;
    run(w, 0.2);
    const exp = s.exp;
    w.step(new Map([['p', up()]]));
    run(w, 1.3);
    expect(countItem(s, 'honeycomb')).toBe(1);
    expect(bee!.dead).toBe(true);
    expect(s.exp).toBe(exp);
  });

  it('성실한 꿀벌을 때리면 열받은 꿀벌이 됨, 부딪혀도 피해 없음', () => {
    const { w, p } = farm(0);
    let bee: Enemy | undefined;
    for (let i = 0; i < 40 && !bee; i++) { respawnAll(w, p); bee = w.enemies.find(e => !e.dead && e.mob === 'worker_bee'); }
    w.enemies.splice(0, w.enemies.length, bee!); // 같은 무리 꿀벌은 빼고
    p.x = bee!.x; p.y = bee!.y;
    const hp = p.hp;
    run(w, 0.1);
    expect(p.hp).toBe(hp);
    (w as unknown as { hitEnemy(e: Enemy, h: unknown): void }).hitEnemy(bee!, { owner: p, coef: 1, sm: 1, elem: null });
    expect(bee!.mob).toBe('angry_bee');
  });
});

describe('걷는 몬스터와 발판', () => {
  const onLedge = () => {
    const { w, p } = fieldWithPlayer();
    const plat = w.solids.find(s => !s.ground)!;
    const e = w.enemies.find(m => m.mob === 'slime')!;
    w.enemies.splice(0, w.enemies.length, e);
    e.x = plat.x + plat.w / 2 - e.w / 2; e.y = plat.y - e.h; e.vx = e.vy = 0;
    p.x = 0; p.y = GROUND_Y - p.h;
    return { w, e, plat };
  };
  it('돌아다녀도 발판에서 안 떨어짐', () => {
    const { w, e, plat } = onLedge();
    for (let i = 0; i < 30 / TICK; i++) {
      e.leapCd = 99;
      w.step(new Map());
      expect(e.y + e.h).toBeLessThanOrEqual(plat.y + 0.5);
    }
  });
  it('맞아서 밀리면 떨어질 수 있음', () => {
    const { w, e, plat } = onLedge();
    run(w, 0.1);
    e.stun = 1; e.vx = 900; e.vy = -200; e.onGround = false;
    run(w, 1.5);
    expect(e.y + e.h).toBeGreaterThan(plat.y + 1);
  });
});

describe('평타 마릿수', () => {
  const hits = (cls: 'warrior' | 'mage') => {
    const w = new World('canyon', 1);
    const p = w.addPlayer('p', newSave('t', cls, 'M'), 600);
    p.face = 1;
    const mobs = w.enemies.slice(0, 4);
    w.enemies.splice(0, w.enemies.length, ...mobs);
    mobs.forEach((e, i) => { e.x = p.x + p.w + 5 + i * 8; e.y = GROUND_Y - e.h; e.held = true; });
    return { w, p, mobs };
  };
  it.each(['warrior', 'mage'] as const)('%s 평타는 한 번에 2마리까지', cls => {
    const { w, p, mobs } = hits(cls);
    (w as unknown as { tryStart(p: PlayerState, n: string): boolean }).tryStart(p, 'basic');
    run(w, 0.6);
    expect(mobs.filter(e => e.hp < e.maxHp).length).toBe(2);
  });
});

describe('성장곡선 (2026-12-04)', () => {
  it('처음 무기를 든 마법사는 레벨마다 곡선의 공격력', () => {
    for (const lv of [1, 5, 10, 20]) {
      const d = newSave('t', 'mage', 'M');
      d.level = lv; d.stats.int = 10 + 3 * (lv - 1);
      expect(Math.round(deriveStats(d).atk)).toBe(ATK_CURVE[lv - 1]);
    }
  });
  it('나보다 높은 일반 몬스터에게만 피해가 줄어듦', () => {
    const hit = (level: number) => {
      const w = new World('canyon', 7);
      const d = newSave('t', 'warrior', 'M'); d.level = level;
      const p = w.addPlayer('p', d, 300);
      p.stats.atk = 1000; p.stats.crit = 0;
      const e = w.enemies.find(o => o.mob === 'canyon_crow')!;
      e.hp = e.maxHp = 1e9;
      (w as unknown as { hitEnemy(e: unknown, h: unknown): void }).hitEnemy(e, { owner: p, face: 1, coef: 1, elem: null, order: 0, chain: false, kb: 0, sm: 1, skill: 'basic' });
      return 1e9 - e.hp;
    };
    expect(hit(14) / hit(15)).toBeCloseTo(0.76, 1);
    expect(hit(20) / hit(15)).toBeCloseTo(1, 1);
  });
  it('원소 반응 이름이 뜨고 0.5초 안의 같은 반응은 이름만 생략된다', () => {
    const w = new World('canyon', 7);
    const d = newSave('t', 'warrior', 'M');
    const p = w.addPlayer('p', d, 300);
    const e = w.enemies[0]!;
    e.hp = e.maxHp = 1e9;
    const hit = (elem: 'fire' | 'light') => {
      w.takeEvents();
      (w as unknown as { hitEnemy(e: unknown, h: unknown): void }).hitEnemy(e, { owner: p, face: 1, coef: 1, elem, order: 0, chain: false, kb: 0, sm: 1, skill: 'basic' });
      return w.takeEvents().find(ev => ev.type === 'float' && ev.react);
    };
    hit('fire');
    const r1 = hit('light');
    expect(r1 && r1.type === 'float' ? r1.react?.name : undefined).toBe('작열');
    run(w, 0.1);
    const r2 = hit('fire');
    expect(r2 && r2.type === 'float' && r2.react ? r2.react.name : 'missing').toBeUndefined();
    run(w, 0.55);
    const r3 = hit('light');
    expect(r3 && r3.type === 'float' ? r3.react?.name : undefined).toBe('작열');
  });
});
