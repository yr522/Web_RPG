import { describe, expect, it } from 'vitest';
import { applyAction } from '../shared/rules/progress';
import { countItem, equippedEntry } from '../shared/rules/inventory';
import { questState } from '../shared/rules/quests';
import { newSave } from '../shared/sim/save';
import type { ClassId } from '../shared/data/classes';

const run = (cls: ClassId, what: 'skipBirthdayStart' | 'skipBirthdayDone') => {
  const s = newSave('t', cls, 'M');
  expect(applyAction(s, { type: 'debug', what }, 0).ok).toBe(true);
  return s;
};

describe('개발자 건너뛰기', () => {
  for (const cls of ['warrior', 'mage', 'archer'] as ClassId[]) {
    it(`${cls}: 생일 준비 시작까지`, () => {
      const s = run(cls, 'skipBirthdayStart');
      expect(s.level).toBe(7);
      expect(s.statPts).toBe(3 * 6);
      expect(questState(s, 'mg13')).toBe('done');
      expect(questState(s, 'tu7')).toBe('done');
      for (const id of ['bd1', 'bd2', 'bd3', 'bd4']) expect(questState(s, id)).toBe('none');
      expect(equippedEntry(s, 'weapon')?.id).toContain('golem_');
      expect(equippedEntry(s, 'top')?.id).toBe('slime_armor');
      expect(countItem(s, 'hp_m')).toBe(20);
      expect(countItem(s, 'mp_m')).toBe(20);
    });
    it(`${cls}: 생일 준비 완료까지`, () => {
      const s = run(cls, 'skipBirthdayDone');
      expect(s.level).toBe(9);
      for (const id of ['bd1', 'bd2', 'bd3', 'bd4']) expect(questState(s, id)).toBe('done');
      expect(s.flags.c1_raid).toBeUndefined();
    });
  }
});
