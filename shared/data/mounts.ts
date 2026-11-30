// 탈것 (2026-11-30, 유저 기획). 레이싱 걸에게 사고, 탈 것 창(메뉴) 또는 V 키로 타고 내린다.
// 타고 있는 동안: 빠르게 이동, 몬스터 공격을 전혀 안 받음, 공격·NPC 대화·줍기 못 함 (포탈은 됨). 수치 임시.

export interface MountDef {
  name: string;
  /** 레이싱 걸 가격 (골드) */
  price: number;
  /** 걷는 속도 배율 */
  speed: number;
}

export const MOUNTS: Record<string, MountDef> = {
  old_cart: { name: '낡은 수레', price: 3000, speed: 1.6 },
};

/** 레이싱 걸이 파는 탈것 (한 번만 살 수 있음) */
export const MOUNT_SHOP = ['old_cart'];

export const MOUNT = {
  /** 타거나 내린 뒤 다시 타고 내릴 수 있을 때까지 (초) */
  cooldown: 5,
};
