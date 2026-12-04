// 검사 개인 스토리 1막 전반: 시작 조건 → 훈련장 → 협곡 명상 → 결계전(3웨이브 × 10, 탈출 불가) → 탈진 → 장일도.
// 일섬 SP 환급 · 화상의 보스 오라 감소 · 전직 스킬 설명도 여기서
import { describe, expect, it } from 'vitest';
import { World, TICK } from '../shared/sim/World';
import { LocalSession } from '../client/src/session/LocalSession';
import { CUTSCENES } from '../shared/data/cutscenes';
import { GROUND_Y, MAPS, CANYON_SEAT, type MapId } from '../shared/data/maps';
import { EM_SEALED, EM_WAVES, EM_WAVE_SIZE } from '../shared/data/emberStory';
import { EMBER, FIRE_SWORD } from '../shared/data/job';
import { SKILL_DESC } from '../shared/data/skillDesc';
import { applyEffect, checkCond, mapNpcs, mapPortals, pickTalk } from '../shared/rules/story';
import { questState, questsOnKill, questsOnVisit } from '../shared/rules/quests';
import { applyAction } from '../shared/rules/progress';
import { completeEmber } from '../shared/rules/job';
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
    expect(sceneOf(chapter1Done('mage'), 'school')).toBeUndefined();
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
  it('3웨이브 × 10 마리, 다 잡으면 탈진 장면으로 → 장일도 → 퀘스트 완료', () => {
    const s = toTrial();
    const w = new World('canyon_trial', 1);
    const p = w.addPlayer('p', s, 600);
    const events: GameEvent[] = [];
    let total = 0;
    for (let wave = 0; wave < EM_WAVES; wave++) {
      const alive = w.enemies.filter(e => !e.dead);
      expect(alive.length).toBe(EM_WAVE_SIZE);
      expect(alive.every(e => e.mob === 'shade')).toBe(true);
      for (const e of alive) { kill(w, p, e); total++; }
      events.push(...w.takeEvents());
      if (wave < EM_WAVES - 1) {
        for (let i = 0; i < 2 / TICK; i++) { p.invT = 9; events.push(...w.step(new Map())); }
      }
    }
    expect(total).toBe(30);
    expect(events.filter(e => e.type === 'questReady' && e.quest === 'em2').length).toBe(1);
    expect(questState(s, 'em2')).toBe('ready');
    expect(sceneOf(s, 'canyon_rest')).toBe('em_collapse');
    expect(mapNpcs(s, 'canyon_rest').map(n => n.id)).toEqual(['jang']);
    playCut(s, 'em_collapse');
    expect(questState(s, 'em2')).toBe('done');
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
