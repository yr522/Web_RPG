import { describe, expect, it } from 'vitest';
import { applyAction } from '../shared/rules/progress';
import { countItem, equippedEntry } from '../shared/rules/inventory';
import { questState } from '../shared/rules/quests';
import { newSave } from '../shared/sim/save';
import type { ClassId } from '../shared/data/classes';
import { QUESTS } from '../shared/data/quests';
import { MAPS } from '../shared/data/maps';
import { bossDef } from '../shared/data/bosses';
import { checkCond, mapNpcs } from '../shared/rules/story';

const run = (cls: ClassId, what: 'skipBirthdayStart' | 'skipBirthdayDone' | 'skipChapter1') => {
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
      expect(questState(s, 'bd_help')).toBe('ready');
      expect(s.flags.c1_raid).toBeUndefined();
    });
    it(`${cls}: 메인스토리 1장 끝까지`, () => {
      const s = run(cls, 'skipChapter1');
      expect(s.level).toBe(20);
      for (const q of QUESTS) if (/^(tu|mg|bd[1-4]$|bd_help|c1)/.test(q.id)) expect(questState(s, q.id), q.id).toBe('done');
      // 마을에 들어가도 습격 컷신이 안 나옴, 아지트는 빈 아지트, 녹스는 마을에 없음
      expect((MAPS.town.enterScene ?? []).some(e => checkCond(s, e.when))).toBe(false);
      expect(checkCond(s, MAPS.hideout.becomes!.when)).toBe(true);
      expect(mapNpcs(s, 'town').some(n => n.id === 'nox')).toBe(false);
      expect(countItem(s, 'ross_badge')).toBe(1);
      for (const b of ['true_corvus', 'graven']) expect(checkCond(s, bossDef(b)!.unlock)).toBe(true);
    });
  }
});
