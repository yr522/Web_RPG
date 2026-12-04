// 성장곡선 (2026-12-04, 레벨당 약 17%): 공격력·일반 몬스터 체력과 피해의 레벨별 기준. 배열은 Lv1 부터
/** 그 레벨 캐릭터의 목표 공격력 (처음 무기 + 주 능력치 몰아 주기) */
export const ATK_CURVE = [31, 36, 42, 50, 58, 68, 79, 93, 109, 127, 149, 174, 204, 239, 280, 327, 382, 447, 522, 610];
/** 같은 레벨 일반 몬스터 체력 (마력탄 2번) */
export const MOB_HP_CURVE = [75, 87, 102, 119, 140, 164, 191, 223, 261, 305, 357, 418, 489, 572, 670, 783, 915, 1074, 1256, 1470];
/** 같은 레벨 일반 몬스터 접촉 피해 (마법사 10대) */
export const MOB_DMG_CURVE = [11, 14, 17, 21, 26, 32, 40, 50, 61, 76, 95, 117, 145, 180, 224, 277, 344, 426, 528, 655];
/** 나보다 1~5레벨 높은 일반 몬스터에게 주는 피해 배수 (그보다 높으면 마지막 값, 같거나 낮으면 1) */
export const LEVEL_PENALTY = [0.76, 0.7, 0.7, 0.67, 0.65];

const at = (a: number[], level: number) => a[Math.min(a.length, Math.max(1, level)) - 1];
/** 곡선 도입 전의 레벨별 공격력·체력 (마법사 기준) */
const oldAtk = (level: number) => 31 + 4.8 * (Math.min(level, ATK_CURVE.length) - 1);
const oldHp = (level: number) => 110 + 8 * (Math.min(level, MOB_DMG_CURVE.length) - 1);

/** 레벨업으로 더해지는 공격력 */
export const curveAtkBonus = (level: number) => Math.max(0, at(ATK_CURVE, level) - oldAtk(level));
/** 곡선 도입 전보다 공격력이 몇 배인지 (고정 피해로 정해 둔 값에 곱함: 보스 체력·동료 공격) */
export const atkScale = (level: number) => at(ATK_CURVE, level) / oldAtk(level);
/** 곡선 도입 전보다 체력이 몇 배인지 (캐릭터 체력·보스 피해·HP 포션에 곱함) */
export const hpScale = (level: number) => (10 * at(MOB_DMG_CURVE, level)) / oldHp(level);

export const levelPenalty = (diff: number) => (diff <= 0 ? 1 : at(LEVEL_PENALTY, diff));
