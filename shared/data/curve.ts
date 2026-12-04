// 성장곡선 (2026-12-04, 도약 없이 고르게: 공격력 레벨당 11%, 체력·몬스터 12%. 큰 도약은 Lv 20 전직에서): 공격력·일반 몬스터 체력과 피해의 레벨별 기준. 배열은 Lv1 부터
/** 그 레벨 캐릭터의 목표 공격력 (처음 무기 + 주 능력치 몰아 주기) */
export const ATK_CURVE = [31, 34, 38, 42, 47, 52, 58, 64, 71, 79, 88, 98, 108, 120, 134, 148, 165, 183, 203, 225, 250, 277, 308, 342, 379];
/** 같은 레벨 일반 몬스터 체력 (마력탄 2번) */
export const MOB_HP_CURVE = [75, 84, 94, 105, 118, 132, 148, 166, 186, 208, 233, 261, 292, 327, 367, 411, 460, 515, 577, 646, 723, 810, 908, 1016, 1138];
/** 같은 레벨 일반 몬스터 접촉 피해 (마법사 10대) */
export const MOB_DMG_CURVE = [11, 12, 14, 16, 17, 19, 22, 24, 27, 31, 34, 38, 43, 48, 54, 60, 67, 76, 85, 95, 106, 119, 133, 149, 167];
/** 나보다 1~5레벨 높은 일반 몬스터에게 주는 피해 배수 (그보다 높으면 마지막 값, 같거나 낮으면 1) */
export const LEVEL_PENALTY = [0.76, 0.7, 0.7, 0.67, 0.65];

const at = (a: number[], level: number) => a[Math.min(a.length, Math.max(1, level)) - 1];
/** 곡선 도입 전의 레벨별 공격력·체력 (마법사 기준) */
const oldAtk = (level: number) => 31 + 4.8 * (Math.min(level, ATK_CURVE.length) - 1);
const oldHp = (level: number) => 110 + 8 * (Math.min(level, MOB_DMG_CURVE.length) - 1);

/** 레벨업으로 더해지는 공격력 (낮은 레벨은 조금 빠질 수 있음) */
export const curveAtkBonus = (level: number) => at(ATK_CURVE, level) - oldAtk(level);
/** 곡선 도입 전보다 공격력이 몇 배인지 (고정 피해로 정해 둔 값에 곱함: 보스 체력·동료 공격) */
export const atkScale = (level: number) => at(ATK_CURVE, level) / oldAtk(level);
/** 곡선 도입 전보다 체력이 몇 배인지 (캐릭터 체력·보스 피해·HP 포션에 곱함) */
export const hpScale = (level: number) => (10 * at(MOB_DMG_CURVE, level)) / oldHp(level);

export const levelPenalty = (diff: number) => (diff <= 0 ? 1 : at(LEVEL_PENALTY, diff));
