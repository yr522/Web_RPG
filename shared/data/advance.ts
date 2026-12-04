// 전직 갈래. 고른 갈래는 플래그 adv_line (1·2·3, 0 = 전직 전). 갈래 이름·원소는 document/스킬트리_v0.1.md 1장.
// 전직 스킬이 있는 것은 검사 1라인 「불씨지기」(job.ts)뿐. 나머지는 아직 못 고름 (예전 Lv 15 전직 시험 뼈대는 2026-12-05 에 닫음)
import type { ClassId } from './classes';
import type { Element } from './elements';

export const ADVANCE = { flag: 'adv_line' };

export interface AdvanceLine { name: string; elems: Element[] }

/** 직업별 전직 갈래 (1·2·3라인 순서) */
export const ADVANCE_LINES: Record<ClassId, AdvanceLine[]> = {
  warrior: [
    { name: '사무라이', elems: ['fire', 'light'] },
    { name: '암살자', elems: ['dark', 'water'] },
    { name: '수호기사', elems: ['water', 'light'] },
  ],
  mage: [
    { name: '원소술사', elems: ['fire', 'water', 'earth', 'light', 'dark'] },
    { name: '빛술사', elems: ['light', 'earth'] },
    { name: '마도학자', elems: ['water', 'dark'] },
  ],
  archer: [
    { name: '엘프 궁수', elems: ['earth', 'water'] },
    { name: '인간의 길', elems: ['fire', 'earth'] },
    { name: '일식 사수', elems: ['light', 'dark'] },
  ],
};
