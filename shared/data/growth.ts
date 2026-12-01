// 전직 뒤 노력형 스펙업 (2026-12-01 뼈대, 유저 기획 document/능력치_부스탯_1차전직_v0.1.md 2-2장).
// 전직한 뒤 적정 레벨 몬스터를 잡으면 노력치가 쌓이고, 노력치를 써서 직업별 내면 성장 단계를 올린다.
// 검사 = 내면의 마신 씨앗 (불꽃처럼 피어남, 갈래마다 불꽃 색) · 마법사 = 내면의 마력석 (파편을 이어 붙여 커짐) · 궁수 = 존재와의 결속 (결속 대상은 미정)
// 수치는 전부 임시
import type { ClassId } from './classes';

export const GROWTH = {
  /** 적정 레벨: 몬스터 목표 레벨이 (내 레벨 − gap) 이상이면 셈 (= 경험치가 안 깎이는 몬스터, monsters.ts EXP_GAP.free) */
  gap: 3,
  /** 한 마리당 노력치: 보통 · 정예 · 보스 */
  normal: 1, elite: 4, boss: 30,
  /** 최대 단계 */
  maxStage: 10,
};

/** stage 단계 → stage+1 단계에 드는 노력치 (100, 200, … 1000 → 다 올리면 5500) */
export const growthCost = (stage: number) => 100 * (stage + 1);

/** 한 단계당 오르는 능력치 (deriveStats 에 더함). crit 은 % */
export interface GrowthBonus { atk?: number; hp?: number; mp?: number; crit?: number }

export interface GrowthDef {
  /** 창 제목 */
  name: string;
  /** 한 단계당 */
  per: GrowthBonus;
  /** 전직 갈래(1·2·3)별 그림 색 */
  colors: [string, string, string];
}

export const GROWTH_DEFS: Record<ClassId, GrowthDef> = {
  // 사무라이 = 순수한 불꽃 · 암살자 = 흑염 · 수호기사 = 빛이 섞인 불꽃
  warrior: { name: '내면의 마신 씨앗', per: { atk: 3, hp: 20 }, colors: ['#ff7a2a', '#7a3ab0', '#ffd860'] },
  // 원소술사 · 빛술사 · 마도학자
  mage: { name: '내면의 마력석', per: { atk: 3, mp: 15 }, colors: ['#c8b8ff', '#ffe9a0', '#4a6ad0'] },
  // 엘프 궁수 · 인간의 길 · 일식 사수
  archer: { name: '존재와의 결속', per: { atk: 3, crit: 1 }, colors: ['#7ad070', '#e0a050', '#b090e0'] },
};
