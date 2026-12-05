// 마법사 개인 스토리 1막 앞부분: 기숙사 폭발 → 강의실 엘린·루시안 → 촉매 다섯 개 → [교탁] · 훈련장 지하
import { describe, expect, it } from 'vitest';
import { CUTSCENES } from '../shared/data/cutscenes';
import { MAPS, type MapId } from '../shared/data/maps';
import { EL_CATALYSTS } from '../shared/data/elemStory';
import { itemDef } from '../shared/data/items';
import { applyEffect, checkCond, mapNpcs, mapPortals, pickTalk } from '../shared/rules/story';
import { questState, questsOnGather, questsOnVisit } from '../shared/rules/quests';
import { newSave, type SaveData } from '../shared/sim/save';
import type { ClassId } from '../shared/data/classes';
import { World, TICK } from '../shared/sim/World';
import { emptyCommand, type Command } from '../shared/sim/types';
import { REACTIONS, reactionKey } from '../shared/data/elements';

function chapter1Done(cls: ClassId = 'mage', level = 20): SaveData {
  const s = newSave('t', cls, 'F');
  s.level = level;
  s.quests.c1q17b = { active: false, counts: [], done: true };
  return s;
}
/** 컷신의 효과·대화만 차례로 (대화 안의 컷신도) */
function playCut(s: SaveData, id: string) {
  for (const c of CUTSCENES[id]) {
    if ('do' in c) applyEffect(s, c.do);
    if ('talk' in c) playTalk(s, c.talk);
  }
}
function playTalk(s: SaveData, npc: string) {
  const pk = pickTalk(s, npc)!;
  expect(pk.talk, npc).toBeGreaterThanOrEqual(0);
  for (const st of pk.steps) {
    if ('do' in st) applyEffect(s, st.do);
    if ('cutscene' in st) playCut(s, st.cutscene);
  }
}
const sceneOf = (s: SaveData, map: MapId) => (MAPS[map].enterScene ?? []).find(e => checkCond(s, e.when))?.cutscene;
const ids = (s: SaveData, map: MapId) => mapNpcs(s, map).map(n => n.id);
/** 촉매 줍기 (World 의 줍기와 같은 플래그·가방·퀘스트 수) */
function pickAll(s: SaveData) {
  for (const c of EL_CATALYSTS) {
    const pk = MAPS[c.map].pickups!.find(o => o.id === c.id)!;
    expect(checkCond(s, pk.when!)).toBe(true);
    s.flags[`got_${c.id}`] = 1;
    applyEffect(s, { item: c.item, n: 1 });
    questsOnGather(s, c.item);
  }
}

describe('마법사 1막 시작', () => {
  it('마법사 · Lv 20 · 1장 완료일 때 학교·기숙사·강의실에 들어오면', () => {
    for (const m of ['school', 'school_hall', 'dorm', 'classroom_magic'] as MapId[]) expect(sceneOf(chapter1Done(), m), m).toBe('el_start');
    expect(sceneOf(chapter1Done('mage', 19), 'school')).toBeUndefined();
    expect(sceneOf(chapter1Done('archer'), 'school')).toBeUndefined();
    expect(sceneOf(chapter1Done('warrior'), 'school')).toBe('em_start');
  });
  it('기숙사에 동급생 둘과 훈련교관 둘, 장면이 끝나면 강의실로', () => {
    const s = chapter1Done();
    expect(ids(s, 'dorm')).toEqual(expect.arrayContaining(['warrior_friend', 'archer_friend', 'leon', 'kyla']));
    playCut(s, 'el_start');
    expect(questState(s, 'el1')).toBe('active');
    expect(sceneOf(s, 'school')).toBeUndefined();
    expect(ids(s, 'dorm')).not.toContain('leon');
  });
});

describe('엘린봇 2.0 시험', () => {
  function trial() {
    const s = chapter1Done();
    s.quests.el4 = { active: true, counts: [0], done: false };
    expect(MAPS.training_under.becomes && checkCond(s, MAPS.training_under.becomes.when)).toBe(true);
    const w = new World('training_trial', 1);
    const p = w.addPlayer('p', s, 600);
    const bot = w.enemies.find(e => e.mob === 'elinbot')!;
    const step = (c: Command = emptyCommand()) => { p.invT = 5; p.mp = 1e6; w.step(new Map([['p', c]])); };
    const run = (sec: number, c?: () => Command) => { for (let i = 0; i < Math.round(sec / TICK); i++) step(c?.()); };
    return { s, w, p, bot, step, run };
  }
  const press = (o: Partial<Command>) => ({ ...emptyCommand(), ...o });
  it('실드 원소와 반응 안 하는 원소는 막히고, 반응하면 깨짐', () => {
    const { p, bot, step, run } = trial();
    step();
    bot.elShield = 'water'; bot.elShieldT = 5; bot.x = p.x + 150; bot.held = true;
    p.elemIdx = 1; // 물: 막힘
    step(press({ skillPressed: ['Z'] })); run(1);
    expect(bot.hp).toBe(bot.maxHp);
    expect(bot.elShield).toBe('water');
    p.elemIdx = 0; // 불: 증발 → 깨짐
    step(press({ skillPressed: ['Z'] })); run(1);
    expect(bot.elShield).toBeNull();
    expect(bot.hp).toBeLessThan(bot.maxHp);
  });
  it('C 로 평타 원소가 바뀌고, Z 말고는 잠김', () => {
    const { p, w, step, run } = trial();
    p.data.learned.gidung = 'fire'; p.data.skillKeys.A = 'gidung';
    const before = p.elemIdx;
    step(press({ swapPressed: true })); run(0.6);
    expect(p.elemIdx).toBe((before + 1) % 5);
    step(press({ skillPressed: ['A'] })); run(0.1);
    expect(w.tornadoes).toHaveLength(0);
  });
  it('반응만으로 쓰러뜨릴 수 있음 (Lv 20 맨몸 마법사)', () => {
    const { p, bot, run } = trial();
    const order = ['fire', 'water', 'earth', 'light', 'dark'];
    let t = 0;
    const brain = () => {
      p.face = bot.x > p.x ? 1 : -1;
      const sh = bot.elShield, mine = order[p.elemIdx];
      // 실드가 있는데 지금 원소로 반응이 안 나면 바꿈
      if (sh && (sh === mine || !REACTIONS[reactionKey(sh, mine as never)])) return press({ swapPressed: !p.action });
      return press({ skillHeld: ['Z'], skillPressed: ['Z'] });
    };
    while (!bot.dead && t < 400) { run(0.1, brain); t += 0.1; p.x = Math.max(200, bot.x - 260); }
    console.log(`엘린봇 2.0 처치 ${t.toFixed(1)}초`);
    expect(bot.dead).toBe(true);
  });
});

describe('강의실 → 촉매 → 훈련장 지하', () => {
  it('흐름 전체', () => {
    const s = chapter1Done();
    playCut(s, 'el_start');
    // 강의실에 들어가면 루시안이 엘린 교수와 이야기 중
    questsOnVisit(s, 'classroom_magic');
    expect(questState(s, 'el1')).toBe('ready');
    expect(ids(s, 'classroom_magic')).toEqual(expect.arrayContaining(['prof', 'lucian']));
    playCut(s, 'el_class');
    expect(questState(s, 'el1')).toBe('done');
    expect(questState(s, 'el2')).toBe('active');
    expect(ids(s, 'classroom_magic')).not.toContain('lucian');
    // 촉매는 받은 뒤에만 보임
    const pk = MAPS.canyon.pickups!.find(o => o.item === 'cat_fire')!;
    expect(checkCond(chapter1Done(), pk.when!)).toBe(false);
    for (const c of EL_CATALYSTS) expect(itemDef(c.item), c.item).toBeTruthy();
    pickAll(s);
    expect(questState(s, 'el2')).toBe('ready');
    // 문은 아직 닫힘
    expect(mapPortals(s, 'training_wing').some(p => p.to === 'training_under')).toBe(false);
    // 엘린 교수에게 보고 → 훈련장 지하로, 강의실엔 교탁
    playTalk(s, 'prof');
    expect(questState(s, 'el2')).toBe('done');
    expect(questState(s, 'el3')).toBe('active');
    expect(ids(s, 'classroom_magic')).toEqual(expect.arrayContaining(['lectern']));
    expect(ids(s, 'classroom_magic')).not.toContain('prof');
    expect(mapPortals(s, 'training_wing').some(p => p.to === 'training_under' && !p.closed)).toBe(true);
    expect(ids(s, 'training_under')).toContain('prof_magic');
    // 훈련장 지하: 시험 설명
    questsOnVisit(s, 'training_under');
    expect(questState(s, 'el3')).toBe('ready');
    playCut(s, 'el_under');
    expect(questState(s, 'el3')).toBe('done');
    expect(questState(s, 'el4')).toBe('active');
    expect(MAPS.training_trial.becomes && checkCond(s, MAPS.training_trial.becomes.when)).toBe(false);
    // 엘린봇 처치 후: 미지의 공간(el_void) → 보석 대화(el5) → 7인 실루엣(el_seven) → 엘리멘탈리스트 전직(el6)
    s.quests.el4.counts[0] = 1;
    expect(questState(s, 'el4')).toBe('ready');
    playCut(s, 'el_void');
    expect(questState(s, 'el4')).toBe('done');
    expect(ids(s, 'void_space')).toEqual(expect.arrayContaining(['el_gem', 'el_saint', 'el_porter', 'el_hero_fire']));
    playTalk(s, 'el_gem');
    expect(questState(s, 'el5')).toBe('done');
    expect(questState(s, 'el6')).toBe('done');
    expect(s.flags.job_elem).toBe(1);
    expect(s.flags.el_back).toBe(1);
    // 1막 완료 후: 엘린 교수 강의실 복귀
    expect(ids(s, 'classroom_magic')).toContain('prof');
    expect(ids(s, 'classroom_magic')).not.toContain('lectern');
  });
  it('장면이 끊겨도 마저 할 수 있음 (보석·엘린 교수에게 다시 말 걸기)', () => {
    const base = () => {
      const s = chapter1Done();
      for (const id of ['el1', 'el2', 'el3']) s.quests[id] = { active: false, counts: [], done: true };
      s.quests.el4 = { active: true, counts: [1], done: false };
      return s;
    };
    // 엘린봇 보고 전에 끊김 → 보석이 보고부터, 그다음 대화로 이어짐
    const a = base();
    playTalk(a, 'el_gem');
    expect(questState(a, 'el4')).toBe('done');
    playTalk(a, 'el_gem');
    expect(a.flags.job_elem).toBe(1);
    // 일곱 잔상 도중에 끊김 (el5 하는 중)
    const b = base();
    playCut(b, 'el_void');
    applyEffect(b, { quest: 'give', id: 'el5' });
    playTalk(b, 'el_gem');
    expect(b.flags.job_elem).toBe(1);
    // el5 보고 직후 el6 받기 전에 끊김
    const d = base();
    playCut(d, 'el_void');
    applyEffect(d, { quest: 'give', id: 'el5' });
    d.flags.el_seen = 1;
    applyEffect(d, { quest: 'report', id: 'el5' });
    playTalk(d, 'el_gem');
    expect(d.flags.job_elem).toBe(1);
    // el6 보고 직후 끝 플래그 전에 끊김: 그래도 엘린 교수는 강의실로
    d.flags.el_back = 0;
    expect(ids(d, 'classroom_magic')).toContain('prof');
    expect(ids(d, 'training_under')).not.toContain('prof_magic');
    // 현실 복귀 도중에 끊김 (el6 하는 중): 보석 또는 엘린 교수
    for (const npc of ['el_gem', 'prof_magic']) {
      const c = base();
      playCut(c, 'el_void');
      applyEffect(c, { quest: 'give', id: 'el5' });
      c.flags.el_seen = 1;
      applyEffect(c, { quest: 'report', id: 'el5' });
      applyEffect(c, { quest: 'give', id: 'el6' });
      expect(ids(c, 'training_under')).toContain('prof_magic');
      playTalk(c, npc);
      expect(questState(c, 'el6'), npc).toBe('done');
      expect(c.flags.job_elem).toBe(1);
    }
  });
  it('다른 직업 강의실은 그대로', () => {
    const s = chapter1Done('warrior');
    expect(ids(s, 'classroom_sword')).toContain('prof');
    expect(ids(s, 'classroom_sword')).not.toContain('lectern');
    expect(mapPortals(s, 'training_wing').some(p => p.to === 'training_under')).toBe(false);
  });
});
