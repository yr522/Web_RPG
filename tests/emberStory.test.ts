// 검사 개인 스토리 1막: 고향 편지 → 협곡 결계전 → 장일도 수련 → 불씨지기 전직.
// 일섬 SP 환급 · 화상의 보스 오라 감소 · 전직 스킬 설명도 여기서
import { describe, expect, it } from 'vitest';
import { World, TICK } from '../shared/sim/World';
import { LocalSession } from '../client/src/session/LocalSession';
import { CUTSCENES } from '../shared/data/cutscenes';
import { GROUND_Y, MAPS, CANYON_SEAT, JANG_SEAT, type MapId } from '../shared/data/maps';
import { EM_SEALED, EM_SPAR_SECONDS, EM_WAVES, EM_WAVE_SIZE } from '../shared/data/emberStory';
import { EMBER, FIRE_SWORD } from '../shared/data/job';
import { GATHER } from '../shared/data/gather';
import { itemDef, POTIONS } from '../shared/data/items';
import { MONSTERS } from '../shared/data/monsters';
import { SKILL_DESC } from '../shared/data/skillDesc';
import { findMapNode, regionLinks } from '../shared/data/worldmap';
import { applyEffect, checkCond, mapNpcs, mapPortals, pickTalk } from '../shared/rules/story';
import { questState, questsOnKill, questsOnVisit } from '../shared/rules/quests';
import { countItem } from '../shared/rules/inventory';
import { applyAction, learnable, learned } from '../shared/rules/progress';
import { completeEmber, isEmber } from '../shared/rules/job';
import { newSave, normalizeSave, type SaveData } from '../shared/sim/save';
import type { ClassId } from '../shared/data/classes';
import { emptyCommand, type GameEvent } from '../shared/sim/types';
import type { Enemy, PlayerState } from '../shared/sim/entities';

function chapter1Done(cls: ClassId = 'warrior', level = 20): SaveData {
  const s = newSave('t', cls, 'M');
  s.level = level;
  s.quests.c1q17b = { active: false, counts: [], done: true };
  return s;
}
/** 컷신의 효과·대화만 차례로 */
function playCut(s: SaveData, id: string) {
  for (const c of CUTSCENES[id]) {
    if ('do' in c) applyEffect(s, c.do);
    if ('talk' in c) {
      const pk = pickTalk(s, c.talk)!;
      expect(pk.talk, `${id} ${c.talk}`).toBeGreaterThanOrEqual(0);
      for (const st of pk.steps) if ('do' in st) applyEffect(s, st.do);
    }
  }
}
const sceneOf = (s: SaveData, map: MapId) => (MAPS[map].enterScene ?? []).find(e => checkCond(s, e.when))?.cutscene;
/** 명상까지 끝낸 저장 */
function toTrial() {
  const s = chapter1Done();
  playCut(s, 'em_start');
  questsOnVisit(s, 'training');
  playCut(s, 'em_barg');
  playCut(s, 'em_meditate');
  return s;
}
const store = { save: async () => {} } as unknown as ConstructorParameters<typeof LocalSession>[1];
const kill = (w: World, p: PlayerState, e: Enemy) => (w as unknown as { kill(e: Enemy, p: PlayerState): void }).kill(e, p);

describe('시작 조건', () => {
  it('검사 · Lv 20 · 1장 완료일 때만 학교에 들어오면 시작', () => {
    expect(sceneOf(chapter1Done(), 'school')).toBe('em_start');
    expect(sceneOf(chapter1Done(), 'school_hall')).toBe('em_start');
    expect(sceneOf(chapter1Done('warrior', 19), 'school')).toBeUndefined();
    expect(sceneOf(chapter1Done('mage'), 'school')).not.toBe('em_start');
    expect(sceneOf(chapter1Done('archer'), 'dorm')).toBeUndefined();
    const s = chapter1Done();
    delete s.quests.c1q17b;
    expect(sceneOf(s, 'school')).toBeUndefined();
  });
  it('편지 → 훈련장 바르크 교수 → 협곡 5층 명상 자리', () => {
    const s = chapter1Done();
    playCut(s, 'em_start');
    expect(questState(s, 'em1')).toBe('active');
    expect(sceneOf(s, 'school')).toBeUndefined();
    expect(mapNpcs(s, 'training')).toEqual([]);
    questsOnVisit(s, 'training');
    expect(mapNpcs(s, 'training').map(n => n.id)).toEqual(['prof_sword']);
    playCut(s, 'em_barg');
    expect(questState(s, 'em1')).toBe('done');
    expect(questState(s, 'em2')).toBe('active');
    expect(mapNpcs(s, 'canyon')).toEqual([{ id: 'em_rock', ...CANYON_SEAT, when: expect.anything() }]);
  });
});

describe('결계전', () => {
  it('접촉 피해 38, 탑승한 채 입장해도 내리고 버튼·V 키로 다시 탈 수 없음', () => {
    const s = toTrial();
    s.map = 'canyon';
    s.mounts = ['old_cart'];
    s.riding = 'old_cart';
    const session = new LocalSession(s, store);
    expect(session.world.mapId).toBe('canyon_trial');
    expect(MONSTERS.shade.touch).toBe(38);
    expect(s.riding).toBeNull();
    expect(session.toggleMount('old_cart')).toBe(false);
    session.update(TICK, () => ({ ...emptyCommand(), mountPressed: true }));
    expect(s.riding).toBeNull();
    const outside = new World('canyon', 1);
    expect(outside.toggleMount(outside.addPlayer('p', s, 600), 'old_cart')).toBe(true);
  });
  it('명상하면 협곡이 결계전으로 바뀌고, 포탈·귀환·보스 이동이 막힘', () => {
    const s = toTrial();
    s.map = 'canyon';
    const session = new LocalSession(s, store);
    expect(session.world.mapId).toBe('canyon_trial');
    expect(mapPortals(s, 'canyon_trial').every(p => p.closed === EM_SEALED)).toBe(true);
    expect(session.returnHome()).toBe(false);
    s.flags.c1_gv = 1;
    expect(session.warpBoss('graven')).toBe(false);
    expect(session.enterBoss('graven', 'easy')).toBe(false);
    expect(session.world.mapId).toBe('canyon_trial');
    // 포탈 앞에서 ↑ → 안내만
    const p = session.me();
    p.x = 70 - p.w / 2; p.y = GROUND_Y - p.h; p.onGround = true;
    session.world.enemies.splice(0);
    const c = emptyCommand(); c.upPressed = true;
    const ev = session.world.step(new Map([[session.playerId, c]]));
    expect(ev.some(e => e.type === 'portal')).toBe(false);
    expect(ev.some(e => e.type === 'float' && e.text === EM_SEALED)).toBe(true);
  });
  it('1차 3웨이브(걷기+비행) → 속삭임 연출 → 2차 2웨이브 → 탈진 장면 → 장일도 → 완료', () => {
    const s = toTrial();
    const w = new World('canyon_trial', 1);
    const p = w.addPlayer('p', s, 600);
    const events: GameEvent[] = [];
    let total = 0;
    for (let wave = 0; wave < EM_WAVES; wave++) {
      const alive = w.enemies.filter(e => !e.dead);
      expect(alive.length).toBe(EM_WAVE_SIZE);
      expect(alive.some(e => e.mob === 'shade')).toBe(true);
      expect(alive.some(e => e.mob === 'shade_fly')).toBe(true);
      for (const e of alive) { kill(w, p, e); total++; }
      events.push(...w.takeEvents());
      if (wave < EM_WAVES - 1) {
        for (let i = 0; i < 2 / TICK; i++) { p.invT = 9; events.push(...w.step(new Map())); }
      }
    }
    expect(total).toBe(30);
    expect(events.filter(e => e.type === 'questReady' && e.quest === 'em2').length).toBe(1);
    expect(questState(s, 'em2')).toBe('ready');
    expect(sceneOf(s, 'canyon_trial')).toBe('em_whisper_raid');
    playCut(s, 'em_whisper_raid');
    expect(questState(s, 'em2')).toBe('done');
    expect(questState(s, 'em2b')).toBe('active');
    const w2 = new World('canyon_trial2', 1);
    const p2 = w2.addPlayer('p', s, 600);
    for (let wave = 0; wave < 2; wave++) {
      const alive = w2.enemies.filter(e => !e.dead);
      expect(alive.length).toBe(EM_WAVE_SIZE);
      for (const e of alive) kill(w2, p2, e);
      if (wave < 1) {
        for (let i = 0; i < 2 / TICK; i++) { p2.invT = 9; w2.step(new Map()); }
      }
    }
    expect(questState(s, 'em2b')).toBe('ready');
    expect(sceneOf(s, 'canyon_rest')).toBe('em_collapse');
    expect(mapNpcs(s, 'canyon_rest').map(n => n.id)).toEqual(['jang']);
    playCut(s, 'em_collapse');
    expect(questState(s, 'em2b')).toBe('done');
    expect(mapNpcs(s, 'canyon_rest')).toEqual([]);
    expect(checkCond(s, MAPS.canyon.becomes!.when)).toBe(false);
  });
  it('쓰러지거나 다시 들어오면 처음 웨이브부터 (처치 수도 0), 결계 밖으로 안 나감', () => {
    const s = toTrial();
    for (let i = 0; i < 12; i++) questsOnKill(s, 'shade');
    expect(s.quests.em2.counts[1]).toBe(12);
    s.map = 'canyon_trial';
    const session = new LocalSession(s, store);
    expect(session.world.mapId).toBe('canyon_trial');
    expect(s.quests.em2.counts[1]).toBe(0);
    expect(MAPS.canyon_trial.respawn?.map).toBe('canyon_trial');
  });
  it('협곡은 땅 위로 4층, 맨 위 오른쪽에 포탈을 세울 발판', () => {
    const floors = [...new Set(MAPS.canyon.platforms.map(p => p.y))].sort((a, b) => b - a);
    expect(floors).toEqual([360, 250, 140, 30]);
    expect(MAPS.canyon.platforms.some(p => p.y === 30 && p.x + p.w === MAPS.canyon.width)).toBe(true);
  });
});

describe('검사 1막 후반', () => {
  function afterTrial() {
    const s = chapter1Done('warrior', 21);
    s.quests.em2 = { active: false, counts: [], done: true };
    s.quests.em2b = { active: false, counts: [], done: true };
    return s;
  }

  function talkToJang(session: LocalSession) {
    const { talk, steps } = pickTalk(session.save, 'jang')!;
    for (const [i, line] of steps.entries()) {
      if ('do' in line) expect(session.act({ type: 'storyDo', npc: 'jang', talk, path: [i] }).ok).toBe(true);
    }
  }

  it('협곡 5층 포탈과 다섯 필드가 이어지고 대련도 지도에서 수련터로 표시', () => {
    const s = afterTrial();
    const portal = mapPortals(s, 'canyon').find(p => p.to === 'maple_path');
    expect(portal).toMatchObject({ x: 1900, y: 30 });
    expect(MAPS.maple_path.portals[0]).toMatchObject({ to: 'canyon', toY: 30 });
    expect(mapNpcs(s, 'maple_ridge')).toEqual([expect.objectContaining({ id: 'jang', ...JANG_SEAT })]);
    expect(mapNpcs(chapter1Done('mage'), 'maple_ridge')).toEqual([]);
    const here = findMapNode('maple_spar')!;
    expect(here.node.id).toBe('maple_ridge');
    const edges = regionLinks(here.region).edges.map(([a, b]) => [a, b].sort().join('|'));
    expect(edges).toEqual(expect.arrayContaining(['canyon|maple_path', 'maple_path|maple_ridge', 'maple_grove|maple_ridge', 'maple_grove|maple_mist', 'maple_deep|maple_mist']));
  });

  it('대련 중 나갔다 오면 다시 시작하고 30초에 보고 가능, HP 1에서도 쓰러지지 않음', () => {
    const s = afterTrial();
    s.map = 'maple_ridge';
    const session = new LocalSession(s, store);
    talkToJang(session);
    session.update(TICK, emptyCommand);
    expect(session.world.mapId).toBe('maple_spar');
    expect(questState(s, 'em3')).toBe('active');
    for (let i = 0; i < 120; i++) session.update(TICK, emptyCommand);
    session.takePortal('maple_path', 1650);
    session.takePortal('maple_ridge', 140);
    expect(session.world.mapId).toBe('maple_spar');
    const p = session.me();
    p.hp = 1;
    const events: GameEvent[] = [];
    for (let i = 0; i < EM_SPAR_SECONDS / TICK - 1; i++) events.push(...session.update(TICK, emptyCommand));
    expect(events.some(e => e.type === 'float' && e.text === '!')).toBe(true);
    expect(events.some(e => e.type === 'died')).toBe(false);
    expect(p.hp).toBe(1);
    expect(p.downT).toBe(0);
    expect(questState(s, 'em3')).toBe('active');
    expect(session.update(TICK, emptyCommand).filter(e => e.type === 'questReady' && e.quest === 'em3')).toHaveLength(1);
    expect(questState(s, 'em3')).toBe('ready');
    expect(session.world.mapId).toBe('maple_ridge');
    expect(session.me().y + session.me().h).toBe(JANG_SEAT.y);
    talkToJang(session);
    expect(questState(s, 'em3')).toBe('done');
    expect(questState(s, 'em4')).toBe('active');
  });

  it.each([[65, 'slash'], [185, 'charge']] as const)('거리 %ipx에서 %s 예고 후 피해를 주는 대련 패턴', (distance, pattern) => {
    const world = new World('maple_spar', 1);
    const e = world.enemies[0], p = world.addPlayer('p', afterTrial(), e.x + e.w / 2 + distance);
    world.step(new Map());
    e.leapCd = 0;
    world.step(new Map());
    expect(e.leap).toBe('crouch');
    expect(e.pat).toBe(pattern);
    expect(p.hp).toBe(p.stats.maxHp);
    for (let i = 0; i < 65; i++) world.step(new Map());
    expect(p.hp).toBeLessThan(p.stats.maxHp);
  });

  it('감을 맨손 ↑로 따고 리젠 후 다시 따며, 교환한 요리는 한 개만 소모', () => {
    const s = afterTrial();
    s.quests.em3 = { active: false, counts: [], done: true };
    s.quests.em4 = { active: false, counts: [], done: true };
    s.quests.em5 = { active: true, counts: [0, 0] };
    const world = new World('maple_grove', 1);
    world.enemies.splice(0);
    const p = world.addPlayer('p', s, world.gathers[0].x);
    expect(world.step(new Map([['p', { ...emptyCommand(), skillPressed: ['Z'] }]])).some(e => e.type === 'questReady')).toBe(false);
    expect(countItem(s, 'persimmon')).toBe(0);
    for (let i = 0; i < 60; i++) world.step(new Map());
    const up = new Map([['p', { ...emptyCommand(), upPressed: true }]]);
    world.step(up); world.step(up);
    expect(countItem(s, 'persimmon')).toBe(1);
    for (let i = 0; i < Math.ceil(GATHER.respawn / TICK) + 1; i++) world.step(new Map());
    world.step(up);
    expect(countItem(s, 'persimmon')).toBe(2);
    for (let i = 0; i < 15; i++) questsOnKill(s, 'maple_wolf');
    expect(questState(s, 'em5')).toBe('active');
    const gathered: GameEvent[] = [];
    for (const tree of world.gathers.slice(1, 4)) {
      p.x = tree.x - p.w / 2;
      gathered.push(...world.step(up));
    }
    expect(gathered.filter(e => e.type === 'questReady' && e.quest === 'em5')).toHaveLength(1);
    expect(questState(s, 'em5')).toBe('ready');
    s.map = 'maple_ridge';
    const session = new LocalSession(s, store);
    talkToJang(session);
    expect(countItem(s, 'persimmon')).toBe(0);
    expect(countItem(s, 'dried_persimmon')).toBe(5);
    expect(questState(s, 'em6')).toBe('active');
    expect(itemDef('dried_persimmon')).toMatchObject({ kind: 'use', food: true });
    expect(POTIONS.dried_persimmon).toBeUndefined();
    session.me().hp = 10;
    session.me().mp = 5;
    const before = { ...session.me() };
    const index = s.bag.findIndex(e => e?.id === 'dried_persimmon');
    expect(session.act({ type: 'eat', item: 'dried_persimmon', index })).toEqual({ ok: true });
    expect(countItem(s, 'dried_persimmon')).toBe(4);
    expect(session.me()).toMatchObject({ hp: before.hp, mp: before.mp, buffT: before.buffT, stats: before.stats });
  });

  it('마지막 보고로 전직해 공격력 도약, 기본 패시브와 레벨별 스킬, 바르크 교수 재회 해금', () => {
    const s = afterTrial();
    s.level = 23;
    s.map = 'maple_ridge';
    s.quests.em3 = { active: false, counts: [], done: true };
    s.quests.em4 = { active: false, counts: [], done: true };
    s.quests.em5 = { active: false, counts: [], done: true };
    s.quests.em6 = { active: true, counts: [0, 0] };
    const session = new LocalSession(s, store);
    const atk = session.me().stats.atk;
    expect(isEmber(s)).toBe(false);
    expect(learned(s, EMBER.granted[0])).toBe(false);
    for (let i = 0; i < 15; i++) questsOnKill(s, 'maple_jangseung');
    for (let i = 0; i < 10; i++) questsOnKill(s, 'maple_tiger');
    talkToJang(session);
    expect(questState(s, 'em6')).toBe('done');
    expect(isEmber(s)).toBe(true);
    expect(session.me().stats.atk).toBeCloseTo(atk * 1.4);
    expect(learned(s, EMBER.granted[0])).toBe(true);
    expect(learnable(s)).toEqual(expect.arrayContaining(['ember_slash', 'ember_wave', 'ember_flash', 'ember_wheel']));
    expect(learnable(s)).not.toContain('ember_draw');
    s.level = 24;
    expect(learnable(s)).toContain('ember_draw');
    expect(learnable(s)).not.toContain('ember_mirror');
    s.level = 25;
    expect(learnable(s)).toEqual(expect.arrayContaining(['ember_mirror', 'ember_cross']));
    expect(sceneOf(s, 'maple_ridge')).toBe('em_final');
    const resumed = new LocalSession(normalizeSave(s), store);
    expect(resumed.me().y + resumed.me().h).toBe(JANG_SEAT.y);
    playCut(s, 'em_final');
    expect(mapNpcs(s, 'maple_ridge')).toEqual([]);
    expect(sceneOf(s, 'maple_ridge')).toBeUndefined();
  });
});

describe('일섬 SP 환급', () => {
  const ready = () => {
    const s = newSave('t', 'warrior', 'M');
    s.level = 23;
    s.learned.ilseom = 'fire';
    s.skillLevels.ilseom = 4;
    s.skillPts = 1;
    return s;
  };
  it('불씨베기를 배우면 올려 둔 만큼 SP 로', () => {
    const s = ready();
    completeEmber(s);
    expect(s.skillPts).toBe(1);
    expect(applyAction(s, { type: 'learn', skill: 'ember_slash', element: 'fire' }, 0).ok).toBe(true);
    expect(s.skillPts).toBe(4);
    expect(s.skillLevels.ilseom).toBeUndefined();
  });
  it('이미 배운 저장은 불러올 때 한 번만', () => {
    const s = ready();
    completeEmber(s);
    s.learned.ember_slash = 'fire';
    const once = normalizeSave(s);
    expect(once.skillPts).toBe(4);
    expect(normalizeSave(once).skillPts).toBe(4);
  });
});

describe('화상과 보스 오라', () => {
  const burn = (aura: number) => {
    const s = newSave('t', 'warrior', 'M');
    s.level = 25;
    completeEmber(s);
    const w = new World('reservoir', 1, 'normal');
    const p = w.addPlayer('p', s, 100);
    const e = w.enemies.find(o => o.mob === 'true_corvus')!;
    e.x = 900; e.aura = aura; e.hp = e.maxHp = 1e9;
    e.burns = [{ owner: p, t: 3, tick: FIRE_SWORD.tick, sm: 1 }];
    (w as unknown as { stepBurns(e: Enemy, dt: number): void }).stepBurns(e, FIRE_SWORD.tick);
    return 1e9 - e.hp;
  };
  it('오라 밖에서는 화상 피해도 줄어듦', () => {
    expect(burn(0)).toBeGreaterThan(0);
    expect(burn(2)).toBeLessThan(burn(0));
  });
});

describe('전직 스킬 설명', () => {
  it('8종 다 있음', () => {
    for (const id of EMBER.skills) expect(SKILL_DESC[id], id).toBeTruthy();
  });
});
