// 전직 뒤 노력형 스펙업 (data/growth.ts · rules/growth.ts)
import { describe, expect, it } from 'vitest';
import { World } from '../shared/sim/World';
import { newSave, deriveStats, normalizeSave, type SaveData } from '../shared/sim/save';
import { GROWTH, GROWTH_DEFS, growthCost } from '../shared/data/growth';
import { ADVANCE } from '../shared/data/advance';
import { growthOnKill } from '../shared/rules/growth';
import { applyAction } from '../shared/rules/progress';
import type { Enemy, PlayerState } from '../shared/sim/entities';

const inside = (w: World) => w as unknown as { kill(e: Enemy, p: PlayerState): void };

describe('노력형 스펙업', () => {
  it('전직 전에는 노력치가 안 쌓이고 성장도 안 됨', () => {
    const s = newSave('t', 'warrior', 'M');
    s.level = 10;
    expect(growthOnKill(s, 10, false, false)).toBe(0);
    s.growth.pts = 9999;
    expect(applyAction(s, { type: 'grow' }, 0).ok).toBe(false);
  });

  it('적정 레벨(내 레벨 − 3 이상)만 셈, 정예·보스는 더', () => {
    const s = newSave('t', 'warrior', 'M');
    s.level = 15; s.flags[ADVANCE.flag] = 1;
    expect(growthOnKill(s, 11, false, false)).toBe(0);
    expect(growthOnKill(s, 12, false, false)).toBe(GROWTH.normal);
    expect(growthOnKill(s, 15, true, false)).toBe(GROWTH.elite);
    expect(growthOnKill(s, 18, false, true)).toBe(GROWTH.boss);
    expect(growthOnKill(s, undefined, false, false)).toBe(0);
    expect(s.growth.pts).toBe(GROWTH.normal + GROWTH.elite + GROWTH.boss);
  });

  it('실제로 잡으면 쌓임 (월드)', () => {
    const s = newSave('t', 'mage', 'M');
    s.level = 9; s.flags[ADVANCE.flag] = 2;
    const w = new World('road', 1);
    const p = w.addPlayer('p', s, 300);
    inside(w).kill(w.enemies.find(e => e.mob === 'beast')!, p);
    expect(s.growth.pts).toBe(1);
  });

  for (const cls of ['warrior', 'mage', 'archer'] as const) {
    it(`${cls}: 노력치를 써서 단계를 올리면 능력치가 오르고, 최대 단계에서 멈춤`, () => {
      const s: SaveData = newSave('t', cls, 'M');
      s.level = 15; s.flags[ADVANCE.flag] = 1;
      const before = deriveStats(s);
      s.growth.pts = growthCost(0) - 1;
      expect(applyAction(s, { type: 'grow' }, 0).ok).toBe(false);
      s.growth.pts = growthCost(0);
      expect(applyAction(s, { type: 'grow' }, 0).ok).toBe(true);
      expect(s.growth).toEqual({ pts: 0, stage: 1 });
      const after = deriveStats(s), per = GROWTH_DEFS[cls].per;
      expect(after.atk - before.atk).toBeCloseTo(per.atk ?? 0);
      expect(after.maxHp - before.maxHp).toBe(per.hp ?? 0);
      expect(after.maxMp - before.maxMp).toBe(per.mp ?? 0);
      expect(after.crit - before.crit).toBeCloseTo((per.crit ?? 0) / 100);
      s.growth.pts = 1e9;
      for (let i = 0; i < 20; i++) applyAction(s, { type: 'grow' }, 0);
      expect(s.growth.stage).toBe(GROWTH.maxStage);
    });
  }

  it('예전 저장에는 0 으로 채워짐', () => {
    const s = newSave('t', 'archer', 'M') as Partial<SaveData>;
    delete s.growth;
    expect(normalizeSave(s as SaveData).growth).toEqual({ pts: 0, stage: 0 });
  });
});

describe('시스템 로그: 퀘스트 보상·받은 물건', () => {
  it('퀘스트를 보고하면 경험치·골드·아이템 줄이 남음', async () => {
    const { reportQuest } = await import('../shared/rules/quests');
    const { applyEffect } = await import('../shared/rules/story');
    const s = newSave('t', 'warrior', 'M');
    s.quests.bee2 = { active: true, counts: [3] };
    for (let i = 0; i < 3; i++) applyEffect(s, { item: 'honeycomb', n: 1 });
    const r = reportQuest(s, 'bee2');
    expect(r.ok).toBe(true);
    expect(r.logs?.map(l => l.text)).toEqual(['경험치 +300', '골드 +600', '맛있는 꿀 3개 획득']);
    expect(applyEffect(s, { gold: 50 }).logs?.[0].text).toBe('골드 +50');
    expect(applyEffect(s, { item: 'honey', n: 1 }).logs?.[0].text).toBe('꿀 획득');
  });
});
