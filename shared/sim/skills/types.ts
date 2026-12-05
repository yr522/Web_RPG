import type { Element } from '../../data/elements';
import type { Fx } from '../types';
import type { Enemy, Hitbox, PlayerState, Projectile, Tornado, Vortex } from '../entities';

export type HitboxSpec = Omit<Hitbox, 'owner' | 't' | 'hit' | 'sm' | 'face' | 'order' | 'chain' | 'dx' | 'dy' | 'w' | 'h'> & {
  dx?: number; dy?: number; w?: number; h?: number;
  face?: number; order?: number; chain?: boolean; skill: string;
};

export interface ProjSpec {
  kind: Projectile['kind'];
  x: number; y: number; vx: number; vy: number;
  range: number; size: number; len?: number;
  coef: number; elem: Element | null; kb: number;
  pierce?: boolean; order?: number; chain?: boolean;
  skill: string;
  tall?: number; max?: number; seq?: number;
  exec?: { pct: number; cap: number };
  /** 이 몬스터만 맞음 */
  only?: string;
}

/** 스킬 코드가 월드에 할 수 있는 일 */
export interface SkillWorld {
  time: number;
  readonly enemies: readonly Enemy[];
  /** 움직일 수 있는 범위 */
  readonly bounds: { l: number; r: number; top: number };
  rng: () => number;
  addHB(p: PlayerState, h: HitboxSpec): void;
  addProj(p: PlayerState, s: ProjSpec): Projectile;
  addVortex(p: PlayerState, v: Vortex): void;
  addTornado(t: Tornado): void;
  /** 화륜 설치 (몸 가운데, 시전자당 1개) */
  addWheel(p: PlayerState, chain: boolean, seq?: number): void;
  /** 펜타 서클 설치 (내 앞, 시전자당 1개) */
  addPenta(p: PlayerState): void;
  /** 메테오: 땅 (x, y) 로 떨어짐 */
  addMeteor(p: PlayerState, x: number, y: number): void;
  /** x 에서 y 아래로 처음 만나는 땅·발판 윗면 높이 (없으면 맵 바닥) */
  surfaceBelow(x: number, y: number): number;
  /** 중심에서 반지름 안 몬스터 모두에게 무속성 피해 한 번 */
  hitRadius(p: PlayerState, x: number, y: number, r: number, coef: number, skill: string): void;
  /** t 초 뒤에 실행 */
  later(p: PlayerState, t: number, fn: () => void): void;
  /** 바라보는 쪽에서 가장 가까운 몬스터 */
  nearestFront(p: PlayerState, range: number): Enemy | null;
  fx(f: Fx): void;
  float(x: number, y: number, text: string, color: string, size?: number, life?: number): void;
  chainText(p: PlayerState, skill: string, chain: boolean): void;
  elemOf(p: PlayerState, skill: string): Element | null;
  learned(p: PlayerState, skill: string): boolean;
  held(p: PlayerState, skill: string): boolean;
  /** 덫 설치 (x = 가운데, 바닥 위) */
  addTrap(p: PlayerState, x: number): void;
}

/** 직업별 스킬 묶음 */
export interface ClassSkills {
  /** 쓸 수 있는지 검사 (true 또는 안 되는 이유) */
  can: Record<string, (w: SkillWorld, p: PlayerState) => true | string>;
  start: Record<string, (w: SkillWorld, p: PlayerState, chain: boolean) => void>;
  /** 공격 중에도 걸을 수 있는 행동 (값 = 이동 속도 배율) */
  walk: Record<string, number>;
  /** Z 를 누르고 있으면 계속 나가는 스킬 */
  auto: string[];
}
