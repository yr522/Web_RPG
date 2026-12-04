import { describe, expect, it } from 'vitest';
import { completeEmber, isEmber } from '../shared/rules/job';
import { deriveStats, newSave, normalizeSave } from '../shared/sim/save';

describe('성장 노력치 삭제', () => {
  it('예전 노력치와 Lv 15 전직 정보가 능력치나 전직을 해금하지 않는다', () => {
    const clean = newSave('t', 'warrior', 'M');
    const legacy = structuredClone(clean);
    legacy.flags.adv_line = 3;
    legacy.quests.adv = { active: true, counts: [20] };
    legacy.questPins.push('adv');
    const migrated = normalizeSave({ ...legacy, growth: { pts: 500, stage: 10 } } as typeof legacy);
    expect(migrated).not.toHaveProperty('growth');
    expect(migrated.flags).not.toHaveProperty('adv_line');
    expect(migrated.quests).not.toHaveProperty('adv');
    expect(migrated.questPins).not.toContain('adv');
    expect(isEmber(migrated)).toBe(false);
    expect(deriveStats(migrated)).toEqual(deriveStats(clean));
  });

  it('기존 불씨지기 저장은 공격력 도약과 성장창 해금 조건을 유지한다', () => {
    const s = newSave('t', 'warrior', 'M');
    const base = deriveStats(s);
    completeEmber(s);
    s.flags.adv_line = 1;
    const migrated = normalizeSave(s);
    expect(isEmber(migrated)).toBe(true);
    expect(migrated.flags).not.toHaveProperty('adv_line');
    expect(deriveStats(migrated)).toEqual({ ...base, atk: base.atk * 1.4, punchAtk: base.punchAtk * 1.4 });
  });
});
