// 미니 챕터 "마법공학의 유산"을 직업마다 처음부터 끝까지 자동으로 진행해 본다 (막히는 곳이 없는지).
// 사람이 하듯이: 보이는 NPC 에게 말 걸기(대사 효과 적용, 선택지는 첫 번째) → 퀘스트 목표 채우기 → 자동 보고.
import { describe, expect, it } from 'vitest';
import { TALK_NPCS, type DialogueStep } from '../shared/data/npcs';
import { CUTSCENES } from '../shared/data/cutscenes';
import { MAPS, type MapId } from '../shared/data/maps';
import { expNeed, type ClassId } from '../shared/data/classes';
import { questDef } from '../shared/data/quests';
import { bossDef } from '../shared/data/bosses';
import { applyEffect, checkCond, mapNpcs, mapPickups, mapPortals, npcMark, pickTalk } from '../shared/rules/story';
import { World } from '../shared/sim/World';
import { GROUND_Y } from '../shared/data/maps';
import { ADVANCE, ADVANCE_LINES } from '../shared/data/advance';
import { advanceLine } from '../shared/rules/advance';
import { acceptQuest, profQuests, autoReport, companionNpc, nightLocked, questState, questsOnGather, questsOnKill, questsOnVisit } from '../shared/rules/quests';
import { addItem, countItem, removeItem } from '../shared/rules/inventory';
import { applyAction, gainExp } from '../shared/rules/progress';
import { PHASE_MS } from '../shared/sim/clock';
import { newSave, type SaveData } from '../shared/sim/save';

const TUT = ['tu1', 'tu2', 'tu3', 'tu4', 'tu5', 'tu6', 'tu7'];
const STORY = [...TUT, 'mg2', 'mg4', 'mgm2', 'mgm4', 'mgm5', 'mg5', 'mg6', 'mg7', 'mg9', 'mg10', 'mg11', 'mg12', 'mg13'];
const PHASE_NOW = [PHASE_MS * 0.5, PHASE_MS * 1.5, PHASE_MS * 2.5];

/** 대사를 위에서부터: 효과는 적용, 실패하면 거기서 멈춤 (게임과 같음), 컷신은 그 안의 효과까지 */
function play(s: SaveData, steps: DialogueStep[]): boolean {
  for (const st of steps) {
    if ('do' in st && !applyEffect(s, st.do).ok) return false;
    if ('cutscene' in st) playCut(s, st.cutscene);
    if ('choices' in st && !play(s, st.choices[0].reply)) return false;
  }
  return true;
}

/** 컷신: 그 직업 단계만, 효과 적용 + 대화(talk)는 그 NPC 대사까지 */
function playCut(s: SaveData, id: string) {
  for (const c of CUTSCENES[id] ?? []) {
    if (c.cls && !c.cls.includes(s.cls)) continue;
    if ('do' in c) applyEffect(s, c.do);
    if ('talk' in c) { const pk = pickTalk(s, c.talk); if (pk && pk.talk >= 0) play(s, pk.steps); }
  }
}

/** 맵에 들어가면 나오는 컷신 (enterScene) */
function enterScenes(s: SaveData, map: MapId) {
  const sc = (MAPS[map].enterScene ?? []).find(e => checkCond(s, e.when));
  if (sc) playCut(s, sc.cutscene);
}

/** 보고할 수 있게 된 퀘스트의 장면 (골렘 → 결정체 컷신) */
function readyScenes(s: SaveData, seen: Set<string>) {
  for (const id of STORY) {
    const q = questDef(id)!;
    if (!q.readyScene || seen.has(id) || questState(s, id) !== 'ready') continue;
    seen.add(id);
    const cut = q.readyScene.cutsceneFor?.[s.cls] ?? q.readyScene.cutscene;
    s.map = q.readyScene.map;
    playCut(s, cut);
  }
}

/** 하는 중인 이야기 퀘스트의 목표를 채움 */
function doGoals(s: SaveData) {
  for (const id of STORY) {
    if (questState(s, id) !== 'active') continue;
    for (const g of questDef(id)!.goals) {
      if (g.kind === 'visit') { s.map = g.map; questsOnVisit(s, g.map); enterScenes(s, g.map); }
      if (g.kind === 'gather') for (let i = 0; i < g.n; i++) { addItem(s, g.item, 1); questsOnGather(s, g.item); }
      if (g.kind === 'kill') for (let i = 0; i < g.n; i++) questsOnKill(s, g.mob ?? 'slime', g.tag);
      if (g.kind === 'collect') addItem(s, g.item, g.n);
      if (g.kind === 'level') while (s.level < g.n) gainExp(s, expNeed(s.level));
    }
  }
}

function playthrough(cls: ClassId) {
  const s = newSave('t', cls, 'M');
  const log: string[] = [];
  const scenes = new Set<string>();
  for (let turn = 0; turn < 200 && questState(s, 'mg13') !== 'done'; turn++) {
    const before = JSON.stringify(s);
    // 들어가면 나오는 장면 (학교 홀 입학식 첫 장면, 합동 훈련실 등)
    for (const m of Object.keys(MAPS) as MapId[]) enterScenes(s, m);
    // 이야기 진행에 레벨이 필요한 대사가 있어서 (밤 침대 Lv 3 등) 조금씩 올려 둠
    if (s.level < 5) gainExp(s, expNeed(s.level));
    const phases = nightLocked(s) ? [PHASE_NOW[2]] : PHASE_NOW;
    for (const now of phases) {
      // 'self' = 내 머리 위 !·? (어느 맵에서나)
      for (const map of ['self', ...Object.keys(MAPS)] as (MapId | 'self')[]) {
        for (const n of map === 'self' ? [{ id: 'self' }] : mapNpcs(s, map)) {
          if (!TALK_NPCS[n.id] && n.id !== 'prof') continue;
          const pick = pickTalk(s, n.id, now);
          if (!pick || pick.talk < 0) continue;
          const b = JSON.stringify(s);
          play(s, pick.steps);
          if (JSON.stringify(s) !== b) log.push(`${map}:${n.id}`);
        }
      }
    }
    doGoals(s);
    readyScenes(s, scenes);
    autoReport(s);
    if (JSON.stringify(s) === before) break;
  }
  return { s, log };
}

describe('마법사 처음 부분', () => {
  it('튜토리얼을 끝내고 Lv5 가 되면 내 머리 위 [?], 갈림길에 가면 [✔], 밤에 자면 동급생 검사를 깨우러, 깨우면 동행', async () => {
    const { selfMark } = await import('../shared/rules/story');
    const s = newSave('t', 'mage', 'M');
    expect(selfMark(s)).toBeNull();
    while (s.level < 5) gainExp(s, expNeed(s.level));
    // 튜토리얼 전에는 안 뜸
    expect(selfMark(s)).toBeNull();
    s.quests.tu7 = { active: false, counts: [], done: true };
    expect(selfMark(s)).toBe('!');
    play(s, pickTalk(s, 'self')!.steps);
    expect(questState(s, 'mgm2')).toBe('active');
    expect(selfMark(s)).toBeNull();
    questsOnVisit(s, 'crossroad');
    expect(selfMark(s)).toBe('?');
    play(s, pickTalk(s, 'self')!.steps);
    expect(questState(s, 'mgm4')).toBe('ready');
    expect(pickTalk(s, 'bed', PHASE_NOW[1])!.talk).toBe(-1);
    play(s, pickTalk(s, 'bed', PHASE_NOW[2])!.steps);
    expect(questState(s, 'mgm5')).toBe('ready');
    expect(nightLocked(s)).toBe(true);
    expect(mapNpcs(s, 'school_hall').some(n => n.id === 'warrior_friend')).toBe(true);
    play(s, pickTalk(s, 'warrior_friend')!.steps);
    expect(questState(s, 'mg5')).toBe('active');
    expect(companionNpc(s)).toBe('warrior_friend');
  });
  it('검사·궁수에게는 [?] 가 안 뜨고 동급생 검사도 안 보임', async () => {
    const { selfMark } = await import('../shared/rules/story');
    const s = newSave('t', 'warrior', 'M');
    while (s.level < 3) gainExp(s, expNeed(s.level));
    expect(selfMark(s)).toBeNull();
    expect(mapNpcs(s, 'school_hall').some(n => n.id === 'warrior_friend')).toBe(false);
  });
});

describe('미니 챕터 끝까지', () => {
  for (const cls of ['warrior', 'mage', 'archer'] as ClassId[]) {
    it(`${cls}`, () => {
      const { s, log } = playthrough(cls);
      // 마법사는 처음 부분이 다름 (mgm: 혼자 + 동급생 검사), 검사·궁수는 mg2·mg4 (동급생 마법사)
      const skip = cls === 'mage' ? ['mg2', 'mg4'] : ['mgm2', 'mgm4', 'mgm5'];
      const stuck = STORY.find(id => questState(s, id) !== 'done' && !skip.includes(id));
      expect(stuck, `막힌 곳: ${stuck} (${stuck && questState(s, stuck)}) · 지나온 대화 ${log.join(' → ')}`).toBeUndefined();
      for (const id of skip) expect(questState(s, id), id).toBe('none');
      expect(s.flags.mg_stolen).toBe(1);
      // 마법사는 동급생 마법사를 만나지 않고 동급생 검사와 감
      const friend = cls === 'mage' ? 'warrior_friend' : 'mage_friend', other = cls === 'mage' ? 'mage_friend' : 'warrior_friend';
      // 학교 홀 동급생 말걸기 = 입학식 시작 (튜토리얼, 미니 챕터와 상관없음)
      expect(log.some(l => l.endsWith(`:${friend}`))).toBe(true);
      expect(log.some(l => l.endsWith(`:${other}`) && l !== `school_hall:${other}`)).toBe(false);
      if (cls === 'mage') expect(log.filter(l => l === 'self:self').length).toBe(2);
    });
  }
});

describe('영주님의 생일잔치: 초대장·악보·폭죽', () => {
  const talk = (s: SaveData, npc: string) => play(s, pickTalk(s, npc)!.steps);
  function ready() {
    const s = newSave('t', 'warrior', 'M');
    s.quests.mg13 = { active: false, counts: [], done: true };
    s.level = 5;
    return s;
  }
  it('세바스찬에게 받으면 초대장 5장, 다섯 명에게 하나씩 건네면 보고', () => {
    const s = ready();
    talk(s, 'sebastian');
    expect(questState(s, 'bd3')).toBe('active');
    expect(countItem(s, 'invitation')).toBe(5);
    for (const npc of ['smith', 'masha', 'choir_kid', 'shop', 'firework_master']) {
      expect(npcMark(s, npc)).toBe('?');
      talk(s, npc);
    }
    expect(countItem(s, 'invitation')).toBe(0);
    expect(questState(s, 'bd3')).toBe('ready');
    talk(s, 'sebastian');
    expect(questState(s, 'bd3')).toBe('done');
  });
  it('초대장을 잃어버리면 세바스찬이 한 장 더 줌', () => {
    const s = ready();
    talk(s, 'sebastian');
    removeItem(s, 'invitation', 5);
    talk(s, 'sebastian');
    expect(countItem(s, 'invitation')).toBe(1);
  });
  it('악보: 가도에서 5장 주우면 완료 (버려도 주운 수로 셈), 주운 것은 다시 안 보임', () => {
    const s = ready();
    s.quests.bd_help = { active: true, counts: [] };
    talk(s, 'choir_kid');
    expect(questState(s, 'bd4')).toBe('active');
    const w = new World('road', 1);
    const p = w.addPlayer('p', s, 300);
    for (const o of mapPickups(s, 'road')) {
      p.x = o.x - p.w / 2; p.y = (o.y ?? GROUND_Y) - p.h; p.onGround = true;
      (w as unknown as { takePickup(p: unknown, o: unknown): void }).takePickup(p, o);
    }
    expect(mapPickups(s, 'road')).toHaveLength(0);
    removeItem(s, 'music_sheet', 2);
    expect(questState(s, 'bd4')).toBe('ready');
    talk(s, 'choir_kid');
    expect(questState(s, 'bd4')).toBe('done');
    expect(countItem(s, 'music_sheet')).toBe(0);
  });
  it('폭죽 장인: 원소 구슬 10개 → 폭죽 (한 번만), 그 뒤로는 돈으로 삼', () => {
    const s = ready();
    s.quests.bd_help = { active: true, counts: [] };
    talk(s, 'firework_master');
    addItem(s, 'elem_orb', 10);
    talk(s, 'firework_master');
    expect(countItem(s, 'firework')).toBe(5);
    expect(questState(s, 'bd_fw')).toBe('done');
    expect(npcMark(s, 'firework_master')).toBeNull();
    // 이제는 [거래하기] → 골드로 1개씩
    const pick = pickTalk(s, 'firework_master', 0)!;
    expect(pick.steps.some(st => 'choices' in st)).toBe(true);
    s.gold = 100;
    expect(applyAction(s, { type: 'npcBuy', npc: 'firework_master', item: 'firework' }, 0).ok).toBe(true);
    expect(countItem(s, 'firework')).toBe(6);
    expect(s.gold).toBe(0);
    expect(applyAction(s, { type: 'npcBuy', npc: 'firework_master', item: 'firework' }, 0).ok).toBe(false);
  });
  it('폭죽: 서 있는 자리에 설치, 3초 뒤 발사, 터지고 나면 사라짐', () => {
    const s = ready();
    addItem(s, 'firework', 1);
    const w = new World('school', 1);
    const p = w.addPlayer('p', s, 600);
    for (let i = 0; i < 60; i++) w.step(new Map());
    expect(w.useFirework(p)).toBe(true);
    expect(countItem(s, 'firework')).toBe(0);
    expect(w.fireworks[0].x).toBeCloseTo(p.x + p.w / 2);
    for (let i = 0; i < 400; i++) w.step(new Map());
    expect(w.fireworks).toHaveLength(0);
  });
});

describe('전직 (뼈대)', () => {
  for (const cls of ['warrior', 'mage', 'archer'] as ClassId[]) {
    it(`${cls}: 레벨이 되면 교수님 메뉴에 나오고, 골렘을 잡고 보고하면서 고른 갈래로 전직`, () => {
      const s = newSave('t', cls, 'M');
      expect(profQuests(s).some(q => q.id === ADVANCE.quest)).toBe(false);
      s.level = ADVANCE.level;
      expect(profQuests(s).some(q => q.id === ADVANCE.quest)).toBe(true);
      expect(acceptQuest(s, ADVANCE.quest)).toBeTruthy();
      questsOnKill(s, 'golem');
      expect(questState(s, ADVANCE.quest)).toBe('ready');
      const pick = pickTalk(s, 'prof', PHASE_NOW[1])!;
      const ch = pick.steps.find(st => 'choices' in st) as Extract<DialogueStep, { choices: unknown }>;
      expect(ch.choices.map(c => c.label)).toEqual(ADVANCE_LINES[cls].map(l => l.name));
      expect(play(s, ch.choices[1].reply)).toBe(true);
      expect(questState(s, ADVANCE.quest)).toBe('done');
      expect(advanceLine(s)?.name).toBe(ADVANCE_LINES[cls][1].name);
    });
  }
});

describe('메인스토리 1장 상부: 습격 → Q1 ~ Q5', () => {
  const talk = (s: SaveData, npc: string) => play(s, pickTalk(s, npc)!.steps);
  const visible = (s: SaveData, map: MapId, id: string) => mapNpcs(s, map).some(n => n.id === id);
  for (const cls of ['warrior', 'mage', 'archer'] as ClassId[]) {
    it(cls, () => {
      const s = newSave('t', cls, 'M');
      for (const id of ['mg13', 'bd3']) s.quests[id] = { active: false, counts: [], done: true };
      s.level = 9;
      // 초대장 다음: 세바스찬 [도움이 필요한 주민들] → 주민 퀘스트가 열리고, 폭죽 빼고 3개를 끝내면 보고할 수 있음
      talk(s, 'sebastian');
      expect(questState(s, 'bd_help')).toBe('active');
      for (const id of ['bd1', 'bd2', 'bd4']) {
        expect(questState(s, 'bd_help')).toBe('active');
        s.quests[id] = { active: false, counts: [], done: true };
      }
      expect(questState(s, 'bd_help')).toBe('ready');
      // 다 끝내도 마을에는 까마귀단이 안 생김 ([예] 를 골라야 장면 맵에서 시작)
      expect(visible(s, 'town', 'crow1')).toBe(false);
      expect(visible(s, 'town_raid', 'crow1')).toBe(false);
      expect(npcMark(s, 'sebastian')).toBe('?');
      // 습격 장면 동안에는 장면 맵의 나가기 포탈이 안 보임
      s.quests.bd_help = { active: false, counts: [], done: true };
      expect(mapPortals(s, 'town_raid')).toHaveLength(0);
      s.quests.bd_help = { active: true, counts: [] };
      // [예](첫 선택지) → 퀘스트 완료 + 습격 컷신
      talk(s, 'sebastian');
      expect(questState(s, 'bd_help')).toBe('done');
      expect(s.flags.c1_raid).toBe(1);
      expect(visible(s, 'town', 'crow1')).toBe(false);
      expect(visible(s, 'town', 'pamal')).toBe(true);
      expect((MAPS.town.enterScene ?? []).some(e => checkCond(s, e.when))).toBe(false);
      // Q1: 세바스찬 → 파말 (녹스 컷신)
      expect(npcMark(s, 'sebastian')).toBe('!');
      talk(s, 'sebastian');
      expect(questState(s, 'c1q1')).toBe('ready');
      talk(s, 'pamal');
      expect(questState(s, 'c1q1')).toBe('done');
      expect(questState(s, 'c1q2')).toBe('active');
      expect(s.flags.c1_stolen).toBe(1);
      expect(visible(s, 'town', 'nox')).toBe(false);
      // Q2: 가도 도난품 5개 (주울 때 혼잣말)
      const w = new World('road', 1);
      const p = w.addPlayer('p', s, 300);
      const goods = mapPickups(s, 'road').filter(o => o.item === 'stolen_goods');
      expect(goods.length).toBe(5);
      for (const o of goods) {
        p.x = o.x - p.w / 2; p.y = (o.y ?? GROUND_Y) - p.h; p.onGround = true;
        (w as unknown as { takePickup(p: unknown, o: unknown): void }).takePickup(p, o);
      }
      expect(w.takeEvents().filter(e => e.type === 'say').length).toBe(5);
      expect(questState(s, 'c1q2')).toBe('ready');
      expect(mapPortals(s, 'road').some(pt => pt.to === 'swamp')).toBe(false);
      talk(s, 'pamal');
      expect(questState(s, 'c1q2')).toBe('done');
      expect(questState(s, 'c1q3')).toBe('active');
      expect(mapPortals(s, 'road').some(pt => pt.to === 'swamp')).toBe(true);
      // Q3: 늪지대에 들어가면 리암이 멈춰 세움 → Q4
      s.map = 'swamp'; questsOnVisit(s, 'swamp'); enterScenes(s, 'swamp');
      expect(questState(s, 'c1q3')).toBe('done');
      expect(questState(s, 'c1q4')).toBe('active');
      for (let i = 0; i < 10; i++) { questsOnKill(s, 'swamp_frog'); questsOnKill(s, 'swamp_vine'); }
      talk(s, 'liam');
      expect(questState(s, 'c1q4')).toBe('done');
      expect(visible(s, 'swamp', 'liam')).toBe(false);
      expect(visible(s, 'mine_entry', 'liam')).toBe(true);
      expect(mapPortals(s, 'swamp').some(pt => pt.to === 'mine_entry')).toBe(true);
      // Q5: 초입에서 리암 → 두더지 + 레버 → 리암, 리암은 중층으로
      talk(s, 'liam');
      expect(questState(s, 'c1q5')).toBe('active');
      for (let i = 0; i < 10; i++) questsOnKill(s, 'mine_mole');
      expect(questState(s, 'c1q5')).toBe('active');
      talk(s, 'mine_lever');
      expect(questState(s, 'c1q5')).toBe('ready');
      talk(s, 'liam');
      expect(questState(s, 'c1q5')).toBe('done');
      expect(visible(s, 'mine_mid', 'liam')).toBe(true);
      expect(mapPortals(s, 'mine_entry').some(pt => pt.to === 'mine_mid')).toBe(true);
      // Q6: 중층에서 리암 → 광부와 대화 → 리암 (광부들 탈출) → Q7
      expect(visible(s, 'mine_mid', 'miner_a')).toBe(true);
      talk(s, 'liam');
      expect(questState(s, 'c1q6')).toBe('active');
      talk(s, 'miner_b');
      expect(questState(s, 'c1q6')).toBe('ready');
      talk(s, 'liam');
      expect(questState(s, 'c1q6')).toBe('done');
      expect(questState(s, 'c1q7')).toBe('active');
      expect(visible(s, 'mine_mid', 'miner_a')).toBe(false);
      // Q7: 무색 원석 5개 (보고해도 안 가져감) → 마나폰이 발판에
      addItem(s, 'colorless_ore', 5);
      expect(questState(s, 'c1q7')).toBe('ready');
      talk(s, 'liam');
      expect(questState(s, 'c1q7')).toBe('done');
      expect(countItem(s, 'colorless_ore')).toBe(5);
      expect(visible(s, 'mine_mid', 'phone_idle')).toBe(true);
      // Q8: 리암 → 마나폰(이름표) 처치 → 해킹당한 마나폰 → 원격 통신 → Q9
      talk(s, 'liam');
      expect(questState(s, 'c1q8')).toBe('active');
      expect(visible(s, 'mine_mid', 'phone_idle')).toBe(false);
      questsOnKill(s, 'manaphone', 'c1_phone');
      expect(questState(s, 'c1q8')).toBe('ready');
      playCut(s, questDef('c1q8')!.readyScene!.cutscene);
      expect(visible(s, 'mine_mid', 'hacked_phone')).toBe(true);
      talk(s, 'hacked_phone');
      expect(questState(s, 'c1q8')).toBe('done');
      expect(questState(s, 'c1q9')).toBe('ready');
      // Q9: 파말 보고 → Q10 (내 머리 위 !) → 기숙사 침대
      talk(s, 'pamal');
      expect(questState(s, 'c1q9')).toBe('done');
      expect(npcMark(s, 'self')).toBe('!');
      talk(s, 'self');
      expect(questState(s, 'c1q10')).toBe('ready');
      talk(s, 'bed');
      expect(questState(s, 'c1q10')).toBe('done');
      // ---- 1장 중부 (2026-12-01) ----
      // Q11: 다음 날 광산 출입구의 녹스 → 물건 반환 → 아지트 길이 열림
      expect(questState(s, 'c1q11')).toBe('active');
      s.map = 'mine_entry'; questsOnVisit(s, 'mine_entry');
      expect(visible(s, 'mine_entry', 'nox')).toBe(true);
      talk(s, 'nox');
      expect(questState(s, 'c1q11')).toBe('done');
      expect(s.flags.c1_stolen).toBe(2);
      expect(visible(s, 'mine_entry', 'nox')).toBe(false);
      expect(mapPortals(s, 'mine_entry').some(pt => pt.to === 'hideout_gate')).toBe(true);
      // Q12-1: 외곽 입구 컷신에서 후드·유니폼 → 둘 다 치장 칸에 끼고 녹스 → Q12-2
      enterScenes(s, 'hideout_gate');
      expect(questState(s, 'c1q12a')).toBe('active');
      expect(countItem(s, 'crow_hood')).toBe(1);
      expect(mapPortals(s, 'hideout_gate').some(pt => pt.to === 'hideout')).toBe(false);
      talk(s, 'nox');
      expect(questState(s, 'c1q12a')).toBe('active');
      const wear = (id: string) => applyAction(s, { type: 'equip', index: s.bag.findIndex(e => e?.id === id) }, 0);
      wear('crow_hood');
      expect(checkCond(s, MAPS.hideout.dress!.when)).toBe(false);
      wear('crow_uniform');
      expect(checkCond(s, MAPS.hideout.dress!.when)).toBe(true);
      talk(s, 'nox');
      expect(questState(s, 'c1q12a')).toBe('done');
      expect(questState(s, 'c1q12b')).toBe('ready');
      expect(mapPortals(s, 'hideout_gate').some(pt => pt.to === 'hideout')).toBe(true);
      // Q12-2: 브람 야바위 → 열쇠 → Q13
      expect(visible(s, 'hideout', 'nox')).toBe(true);
      talk(s, 'bram');
      expect(questState(s, 'c1q12b')).toBe('done');
      expect(countItem(s, 'storage_key')).toBe(1);
      expect(questState(s, 'c1q13')).toBe('active');
      // Q13: 뒷길에 들어가면 화살 컷신
      enterScenes(s, 'hideout_back');
      expect(questState(s, 'c1q13')).toBe('done');
      // Q14: 개구멍 → 안쪽 창고 컷신 → 코르버스(이름표) → 베일·균열 컷신
      expect(questState(s, 'c1q14')).toBe('active');
      expect(mapPortals(s, 'hideout_back').some(pt => pt.to === 'hideout_store')).toBe(true);
      expect(visible(s, 'hideout_store', 'corvus')).toBe(true);
      enterScenes(s, 'hideout_store');
      expect(s.flags.c1_cv).toBe(1);
      expect(visible(s, 'hideout_store', 'corvus')).toBe(false);
      expect(visible(s, 'hideout_store', 'nox')).toBe(false);
      expect(checkCond(s, MAPS.hideout_store.allyNpcs![0].when!)).toBe(true);
      questsOnKill(s, 'corvus_x', 'c1_corvus');
      expect(questState(s, 'c1q14')).toBe('ready');
      expect(visible(s, 'hideout_store', 'corvus')).toBe(true);
      expect(checkCond(s, MAPS.hideout_store.allyNpcs![0].when!)).toBe(false);
      playCut(s, questDef('c1q14')!.readyScene!.cutscene);
      expect(questState(s, 'c1q14')).toBe('done');
      expect(visible(s, 'hideout_store', 'corvus')).toBe(false);
      expect(visible(s, 'hideout_store', 'veil')).toBe(false);
      // Q15: 협곡 지름길 → 까마귀 20 + 감시초소 그레이븐 → 장면 → 보스 메뉴 열림
      expect(questState(s, 'c1q15')).toBe('active');
      expect(mapPortals(s, 'hideout_store').some(pt => pt.to === 'canyon')).toBe(true);
      enterScenes(s, 'canyon');
      expect(s.flags.c1_cy).toBe(1);
      expect(checkCond(s, MAPS.canyon.allyNpcs![0].when!)).toBe(true);
      enterScenes(s, 'outpost');
      expect(s.flags.c1_gv).toBe(1);
      for (let i = 0; i < 20; i++) questsOnKill(s, 'canyon_crow');
      questsOnKill(s, 'graven');
      expect(questState(s, 'c1q15')).toBe('ready');
      expect(visible(s, 'outpost_scene', 'nox')).toBe(true);
      playCut(s, questDef('c1q15')!.readyScene!.cutscene);
      expect(questState(s, 'c1q15')).toBe('done');
      expect(checkCond(s, bossDef('graven')!.unlock)).toBe(true);
      expect(checkCond(s, MAPS.outpost.allyNpcs![0].when!)).toBe(false);
      // Q16: 수문 관리소 1구역(정예 + 레버) → 2구역(도난품 3개) → 저수조 → 2페이즈 컷신 → 이긴 뒤 장면
      expect(questState(s, 'c1q16')).toBe('active');
      expect(mapPortals(s, 'canyon').some(pt => pt.to === 'sluice1')).toBe(true);
      enterScenes(s, 'sluice1');
      expect(mapPortals(s, 'sluice1').some(pt => pt.to === 'sluice2')).toBe(false);
      talk(s, 'sluice_lever');
      expect(mapPortals(s, 'sluice1').some(pt => pt.to === 'sluice2')).toBe(true);
      for (let i = 0; i < 6; i++) questsOnKill(s, 'crow_elite');
      enterScenes(s, 'sluice2');
      expect(mapPortals(s, 'sluice2').some(pt => pt.to === 'reservoir')).toBe(false);
      const w2 = new World('sluice2', 1);
      const p2 = w2.addPlayer('p', s, 300);
      for (const o of mapPickups(s, 'sluice2')) {
        p2.x = o.x - p2.w / 2; p2.y = GROUND_Y - p2.h; p2.onGround = true;
        (w2 as unknown as { takePickup(p: unknown, o: unknown): void }).takePickup(p2, o);
      }
      expect(countItem(s, 'mini_statue') + countItem(s, 'mori_book') + countItem(s, 'elem_fire')).toBe(3);
      expect(mapPortals(s, 'sluice2').some(pt => pt.to === 'reservoir')).toBe(true);
      enterScenes(s, 'reservoir');
      expect(s.flags.c1_tc).toBe(1);
      playCut(s, 'c1_true_p2');
      expect(s.flags.c1_p2).toBeGreaterThanOrEqual(1);
      expect(visible(s, 'reservoir', 'bram')).toBe(true);
      questsOnKill(s, 'true_corvus');
      expect(questState(s, 'c1q16')).toBe('ready');
      playCut(s, questDef('c1q16')!.readyScene!.cutscene);
      expect(questState(s, 'c1q16')).toBe('done');
      expect(checkCond(s, bossDef('true_corvus')!.unlock)).toBe(true);
      // Q17: 되찾은 물건 돌려주기 → 파말 → 학교 홀 → 증표 → 엔딩 잔치 → 빈 아지트
      expect(questState(s, 'c1q17')).toBe('active');
      expect(visible(s, 'town', 'smith')).toBe(true);
      expect(visible(s, 'town', 'mori')).toBe(true);
      for (const npc of ['smith', 'firework_master', 'mori']) { expect(npcMark(s, npc)).toBe('?'); talk(s, npc); }
      expect(countItem(s, 'mini_statue') + countItem(s, 'mori_book') + countItem(s, 'elem_fire')).toBe(0);
      expect(questState(s, 'c1q17')).toBe('ready');
      talk(s, 'pamal');
      expect(questState(s, 'c1q17')).toBe('done');
      s.map = 'school_hall'; questsOnVisit(s, 'school_hall');
      expect(questState(s, 'c1q17b')).toBe('ready');
      expect(visible(s, 'school_hall', 'howell')).toBe(true);
      playCut(s, questDef('c1q17b')!.readyScene!.cutscene);
      expect(questState(s, 'c1q17b')).toBe('done');
      expect(countItem(s, 'ross_badge')).toBe(1);
      expect(s.flags.c1_party).toBe(2);
      expect(visible(s, 'town', 'nox')).toBe(false);
      expect(checkCond(s, MAPS.hideout.becomes!.when)).toBe(true);
      expect(visible(s, 'hideout_store', 'bram')).toBe(false);
      // 치장을 낀 채로는 못 버림
      expect(applyAction(s, { type: 'unlook', slot: 'hat' }, 0).ok).toBe(true);
      expect(checkCond(s, MAPS.hideout.dress!.when)).toBe(false);
    });
  }
  it('직업마다 자기 소중한 물건 대사만 나옴', () => {
    const lines = (TALK_NPCS.c1_scene.talks ?? []).flatMap(t => t.steps).filter((st): st is { line: string; who?: string; cls?: ClassId[] } => 'line' in st);
    for (const [cls, item] of [['warrior', '부적'], ['mage', '여행 일지'], ['archer', '목걸이']] as const) {
      const mine = lines.filter(l => l.who === 'player' && l.cls?.includes(cls) && l.line.includes('도난당했'));
      expect(mine.length).toBe(1);
      expect(mine[0].line).toContain(item);
    }
  });
});

describe('공방 지하: mg10 만 끝나고 mg11 을 못 받은 저장 (2026-11-30 버그)', () => {
  for (const cls of ['warrior', 'mage', 'archer'] as ClassId[]) {
    it(cls, () => {
      const s = newSave('t', cls, 'M');
      for (const id of ['tu7', 'mg2', 'mg4', 'mgm2', 'mgm4', 'mgm5', 'mg5', 'mg6', 'mg7', 'mg9', 'mg10']) s.quests[id] = { active: false, counts: [], done: true };
      s.level = 7;
      const friend = cls === 'mage' ? 'warrior_friend' : 'mage_friend';
      expect(mapNpcs(s, 'under_cleared').some(n => n.id === friend)).toBe(true);
      expect(npcMark(s, friend)).toBe('!');
      play(s, pickTalk(s, friend)!.steps);
      expect(questState(s, 'mg11')).toBe('active');
      expect(mapNpcs(s, 'under_cleared').some(n => n.id === friend)).toBe(true);
    });
  }
});

describe('서브퀘스트 모리의 서당개 프로젝트', () => {
  for (const g of ['M', 'F'] as const) {
    it(`처음부터 끝까지 (${g})`, async () => {
      const { lockedPhase } = await import('../shared/rules/quests');
      const { GATHER_NODES } = await import('../shared/data/gather');
      const s = newSave('t', 'mage', g);
      s.quests.c1q17b = { active: false, done: true, counts: [] } as unknown as SaveData['quests'][string];
      const talk = (npc: string, now = PHASE_NOW[1]) => {
        const pk = pickTalk(s, npc, now);
        expect(pk && pk.talk >= 0, npc).toBe(true);
        play(s, pk!.steps);
      };
      // 매점: [퀘스트] / 상점 열기
      const first = pickTalk(s, 'shop', PHASE_NOW[1])!.steps[0];
      expect('choices' in first && first.choices[1].reply[0]).toEqual({ open: 'moriShop' });
      talk('shop');
      expect(questState(s, 'mori1')).toBe('ready');
      talk('shop');
      expect(mapNpcs(s, 'school_hall').some(n => n.id === 'nox')).toBe(true);
      talk('nox');
      talk('shop');
      expect(questState(s, 'mori3')).toBe('active');
      talk('wardrobe');
      const bottom = g === 'M' ? 'uniform_pants' : 'uniform_skirt';
      expect(countItem(s, 'uniform_top')).toBe(1);
      expect(countItem(s, bottom)).toBe(1);
      expect(pickTalk(s, 'wardrobe')!.talk).toBe(-1);
      talk('shop');
      expect(countItem(s, 'uniform_top')).toBe(0);
      expect(questState(s, 'mori4')).toBe('active');
      addItem(s, 'beast_fur', 10); addItem(s, 'fiber', 5); addItem(s, 'slime_gel', 5);
      talk('shop');
      expect(questState(s, 'mori4')).toBe('done');
      expect(GATHER_NODES.blue_herb.extra?.item).toBe('fiber');
      // 아침이 아니면 안 줌
      talk('shop', PHASE_NOW[2]);
      expect(questState(s, 'mori5')).toBe('none');
      talk('shop', PHASE_NOW[0]);
      expect(questState(s, 'mori5')).toBe('active');
      expect(lockedPhase(s)).toBe(0);
      expect(companionNpc(s, 'school')).toBe('mori_d');
      expect(companionNpc(s, 'classroom_magic')).toBe(null);
      expect(mapNpcs(s, 'school').some(n => n.id === 'shop')).toBe(false);
      expect(mapNpcs(s, 'classroom_magic').map(n => n.id)).toEqual(['prof', 'class_seat', 'mori_d']);
      expect(mapNpcs(s, 'classroom_sword').some(n => n.id === 'class_seat')).toBe(false);
      expect(companionNpc(s, 'classroom_sword')).toBe('mori_d');
      talk('class_seat');
      expect(questState(s, 'mori5')).toBe('ready');
      expect(lockedPhase(s)).toBe(null);
      expect(companionNpc(s, 'school')).toBe(null);
      talk('shop');
      expect(questState(s, 'mori5')).toBe('done');
      expect(countItem(s, 'messy_wig')).toBe(1);
      expect(countItem(s, 'uniform_top')).toBe(1);
      expect(countItem(s, bottom)).toBe(1);
    });
  }
});
