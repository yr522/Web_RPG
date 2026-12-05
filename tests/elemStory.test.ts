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
  });
  it('다른 직업 강의실은 그대로', () => {
    const s = chapter1Done('warrior');
    expect(ids(s, 'classroom_sword')).toContain('prof');
    expect(ids(s, 'classroom_sword')).not.toContain('lectern');
    expect(mapPortals(s, 'training_wing').some(p => p.to === 'training_under')).toBe(false);
  });
});
