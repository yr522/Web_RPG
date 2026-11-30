// 부스탯 7종 (유저 기획 `document/능력치_부스탯_1차전직_v0.1.md`, 2026-11-30).
// 코어 스탯(근력·민첩·지능)과 따로, 부스탯 포인트로 올린다.
// 수치는 임시 (기획 문서에서 "수치 미정").

export type SubStatId = 'agility' | 'resonance' | 'precision' | 'keen' | 'flow' | 'grit' | 'vitality';

export interface SubStatDef {
  name: string;
  desc: string;
  /** 1단계당 오르는 값 (비율은 0~1) */
  per: number;
  /** 창에 보여 줄 효과 이름 (값 앞) */
  label: string;
}

export const SUB_STATS: Record<SubStatId, SubStatDef> = {
  agility: { name: '기민함', desc: '공격 속도 · 시전(차징/캐스팅) 속도 증가', label: '공격·시전 속도', per: 0.015 },
  resonance: { name: '원소 공명', desc: '원소 반응 피해량 증가', label: '원소 반응 피해', per: 0.04 },
  precision: { name: '정밀함', desc: '치명타 확률 증가', label: '치명타 확률', per: 0.01 },
  keen: { name: '예리함', desc: '치명타 피해량 증가', label: '치명타 피해', per: 0.05 },
  flow: { name: '마력 순환', desc: '스킬 재사용 대기시간(쿨타임) 감소', label: '쿨타임 감소', per: 0.015 },
  grit: { name: '투지', desc: '확률로 슈퍼아머 + 받는 피해량 일부 감소', label: '발동 확률', per: 0.015 },
  vitality: { name: '활력', desc: '회복 아이템(포션) 효율 상승', label: '포션 회복량', per: 0.04 },
};

export const SUB_STAT_IDS = Object.keys(SUB_STATS) as SubStatId[];

export const SUB = {
  /** 이 레벨부터 레벨마다 부스탯 포인트 1 (이 레벨에 올라오면 첫 1포인트) */
  unlockLevel: 10,
  /** 스탯마다 최대 단계 */
  maxStep: 10,
  /** 투지가 발동하면 받는 피해가 이만큼 줄어듦 */
  gritCut: 0.3,
};

/** n 단계 → n+1 단계로 올리는 데 드는 포인트 (1단계 1, 2단계 2, … 10단계 10) */
export const subCost = (step: number) => step + 1;
