/**
 * 코르버스 파츠 애니메이션 프로토타입 (그림: assets/img/sprites/enemies/boss_corvus/corvus_*.png, 64×128 한 장을 레이어별로 나눈 것)
 * 그림은 왼쪽을 봄(앞 = -x). 발바닥 = 맨 아래 줄. Phaser 없이 파츠 위치·회전만 계산한다.
 * 칼 그림은 아직 없어서 'blade' 는 코드로 만든 임시 그림.
 */

/** 파츠 (그리는 순서 = 아래 → 위, Pixelorama 레이어 순서 그대로) */
export const CORVUS_PARTS = [
  'blade', 'arm_r', 'leg_r', 'shin_r', 'leg_l', 'shin_l', 'body', 'arm_l', 'scarf', 'tail', 'head', 'bang_l', 'bang_r',
] as const;
export type CorvusPart = typeof CORVUS_PARTS[number];

export const CORVUS_CANVAS = { w: 64, h: 128 };
export const CORVUS_FOOT = { x: 30, y: 128 };
/** 그림 높이 (머리 위 ~ 발바닥) */
export const CORVUS_ART_H = 108;
/** 임시 칼 그림 크기 (손잡이가 위, 날이 아래로) */
export const CORVUS_BLADE = { w: 5, h: 42 };

type BoneId = 'hip' | 'torso' | 'head' | 'armF' | 'armB' | 'thighF' | 'shinF' | 'thighB' | 'shinB' | 'blade';

/** 뼈: 돌아가는 기준점(그림 좌표), 부모. armF = 앞(왼쪽)에 있는 팔 = 칼 든 팔 */
const BONES: Record<BoneId, { pivot: [number, number]; parent?: BoneId }> = {
  hip: { pivot: [30, 92] },
  torso: { pivot: [30, 92], parent: 'hip' },
  head: { pivot: [28, 58], parent: 'torso' },
  armF: { pivot: [14, 67], parent: 'torso' },
  blade: { pivot: [12, 100], parent: 'armF' },
  armB: { pivot: [46, 67], parent: 'torso' },
  thighF: { pivot: [22, 92], parent: 'hip' },
  shinF: { pivot: [22, 112], parent: 'thighF' },
  thighB: { pivot: [36, 92], parent: 'hip' },
  shinB: { pivot: [39, 111], parent: 'thighB' },
};
const ORDER: BoneId[] = ['hip', 'torso', 'head', 'armF', 'blade', 'armB', 'thighF', 'shinF', 'thighB', 'shinB'];

const PART_BONE: Record<CorvusPart, BoneId> = {
  blade: 'blade', arm_r: 'armF', leg_r: 'thighF', shin_r: 'shinF', leg_l: 'thighB', shin_l: 'shinB',
  body: 'torso', arm_l: 'armB', scarf: 'torso', tail: 'head', head: 'head', bang_l: 'head', bang_r: 'head',
};

/**
 * 뼈 하나의 움직임: 회전(라디안, 시계 방향 +), 이동(그림 픽셀).
 * 아래로 늘어진 팔·다리는 + 가 앞으로, 몸통은 + 가 뒤로 젖힘. 칼은 팔 기준 각도(0 = 팔과 같은 방향).
 */
interface Move { r?: number; x?: number; y?: number }
type Pose = Partial<Record<BoneId, Move>> & { root?: { x?: number; y?: number } };

export type CorvusMode =
  | 'idle' | 'walk' | 'slashWind' | 'slashHit' | 'lungeWind' | 'lunge' | 'stab'
  | 'boomWind' | 'boomThrow' | 'cast' | 'pull' | 'tired' | 'dead' | 'draw';

export interface CorvusState { mode: CorvusMode; p: number; t: number }

export interface PartDraw { part: CorvusPart; x: number; y: number; rot: number; ox: number; oy: number; visible: boolean }

const ease = (p: number) => 1 - (1 - p) * (1 - p);
const clamp01 = (p: number) => Math.max(0, Math.min(1, p));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

function mix(a: Pose, b: Pose, p: number): Pose {
  const out: Pose = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Pose>;
  for (const k of keys) {
    const ma = (a[k] ?? {}) as Move, mb = (b[k] ?? {}) as Move;
    (out as Record<string, Move>)[k] = { r: lerp(ma.r ?? 0, mb.r ?? 0, p), x: lerp(ma.x ?? 0, mb.x ?? 0, p), y: lerp(ma.y ?? 0, mb.y ?? 0, p) };
  }
  return out;
}

/** 평소 칼 각도: 팔 끝에서 앞쪽 아래로 */
const BLADE_REST = 1.1;

function idle(t: number): Pose {
  const b = Math.sin(t * 2);
  return {
    torso: { y: b * 0.6, r: b * 0.01 }, head: { r: Math.sin(t * 1.1) * 0.03 },
    armF: { r: 0.08 + b * 0.03 }, armB: { r: -0.05 - b * 0.03 }, blade: { r: BLADE_REST },
  };
}

function walk(t: number, speed = 1): Pose {
  const ph = t * 7 * speed, s = Math.sin(ph), c = Math.cos(ph);
  return {
    hip: { y: -Math.abs(c) * 1.5 },
    torso: { r: -0.05 },
    thighF: { r: s * 0.45 }, shinF: { r: -Math.max(0, -s) * 0.6 },
    thighB: { r: -s * 0.45 }, shinB: { r: -Math.max(0, s) * 0.6 },
    armF: { r: 0.1 - s * 0.3 }, armB: { r: s * 0.3 }, blade: { r: BLADE_REST },
    head: { r: s * 0.02 },
  };
}

/** 칼을 머리 뒤로 들어 올림 */
const SLASH_UP: Pose = { torso: { r: 0.14 }, head: { r: 0.05 }, armF: { r: -2.5 }, blade: { r: -0.4 }, armB: { r: 0.3 }, thighF: { r: 0.25 }, thighB: { r: -0.2 }, hip: { y: 2 } };
/** 앞으로 내려 벤 자세 */
const SLASH_DOWN: Pose = { torso: { r: -0.28 }, head: { r: -0.1 }, armF: { r: 1.5 }, blade: { r: 0.3 }, armB: { r: -0.5 }, thighF: { r: 0.5 }, shinF: { r: -0.3 }, thighB: { r: -0.4 }, hip: { y: 5, x: -4 } };
/** 몸을 낮추고 칼을 뒤로 */
const CROUCH: Pose = { hip: { y: 8 }, torso: { r: -0.3 }, head: { r: 0.15 }, armF: { r: -0.9 }, blade: { r: 1.6 }, armB: { r: 0.5 }, thighF: { r: 0.7 }, shinF: { r: -1.0 }, thighB: { r: -0.5 }, shinB: { r: -0.4 } };
/** 칼을 앞으로 뻗어 찌름 */
const THRUST: Pose = { hip: { y: 4, x: -3 }, torso: { r: -0.35 }, head: { r: 0.2 }, armF: { r: 1.7 }, blade: { r: -1.6 }, armB: { r: -0.6 }, thighF: { r: 0.6 }, shinF: { r: -0.3 }, thighB: { r: -0.6 } };
/** 던지기 직전 (팔을 뒤로 크게) */
const THROW_BACK: Pose = { torso: { r: 0.2 }, armF: { r: -1.9 }, blade: { r: 0.8 }, armB: { r: 0.4 }, thighF: { r: 0.3 }, thighB: { r: -0.3 }, hip: { y: 2 } };
const THROW_OUT: Pose = { torso: { r: -0.25 }, armF: { r: 1.9 }, blade: { r: 0 }, armB: { r: -0.4 }, thighF: { r: 0.45 }, thighB: { r: -0.35 }, hip: { y: 4, x: -3 } };
/** 두 팔을 벌려 마기를 모음 */
const CAST: Pose = { torso: { r: 0.18 }, head: { r: 0.25 }, armF: { r: 2.3 }, armB: { r: -2.3 }, blade: { r: 0 }, hip: { y: 2 } };
/** 칼 안 든 손(뒤쪽 팔)을 앞으로 쭉 뻗음 */
const PULL: Pose = { torso: { r: -0.14 }, head: { r: -0.05 }, armB: { r: 1.4, x: -16, y: -5 }, armF: { r: 0.15 }, blade: { r: BLADE_REST }, thighF: { r: 0.35 }, shinF: { r: -0.2 }, thighB: { r: -0.3 }, hip: { y: 3, x: -2 } };
/** 발도 자세 (하드 마기 파도 준비): 자세를 한껏 낮추고 칼을 허리 뒤로, 뒷손은 칼집 쪽으로 */
const DRAW: Pose = { hip: { y: 12, x: 2 }, torso: { r: -0.45 }, head: { r: 0.3 }, armF: { r: -0.35 }, blade: { r: 2.5 }, armB: { r: 0.8, x: -6 }, thighF: { r: 0.9 }, shinF: { r: -1.2 }, thighB: { r: -0.7 }, shinB: { r: -0.3 } };
const TIRED: Pose = { hip: { y: 9 }, torso: { r: -0.4 }, head: { r: -0.35 }, armF: { r: 0.4 }, armB: { r: 0.2 }, blade: { r: 1.9 }, thighF: { r: 0.6 }, shinF: { r: -0.9 }, thighB: { r: -0.3 }, shinB: { r: -0.5 } };

function pose(s: CorvusState): Pose {
  const shake = (amt: number) => Math.sin(s.t * 70) * amt;
  switch (s.mode) {
    case 'walk': return walk(s.t);
    case 'slashWind': {
      const pz = mix(idle(s.t), SLASH_UP, ease(clamp01(s.p / 0.7)));
      if (s.p > 0.7) pz.root = { x: shake(0.8) };
      return pz;
    }
    case 'slashHit':
      if (s.p < 0.15) return mix(SLASH_UP, SLASH_DOWN, s.p / 0.15);
      if (s.p < 0.6) return SLASH_DOWN;
      return mix(SLASH_DOWN, idle(s.t), ease((s.p - 0.6) / 0.4));
    case 'lungeWind': {
      const pz = mix(idle(s.t), CROUCH, ease(clamp01(s.p / 0.5)));
      pz.root = { x: shake(0.3 + 0.8 * s.p) };
      return pz;
    }
    case 'lunge': {
      const w = walk(s.t, 2.2);
      return mix(w, { ...w, ...THRUST, thighF: w.thighF, thighB: w.thighB, shinF: w.shinF, shinB: w.shinB }, 0.85);
    }
    case 'stab': {
      // 한 번 찌를 때마다 뒤로 당겼다가 뻗음 (p = 다음 찌르기까지 남은 비율)
      const k = Math.sin(clamp01(s.p) * Math.PI);
      return mix(THRUST, CROUCH, k * 0.6);
    }
    case 'boomWind': return mix(idle(s.t), THROW_BACK, ease(clamp01(s.p / 0.6)));
    case 'boomThrow':
      if (s.p < 0.2) return mix(THROW_BACK, THROW_OUT, s.p / 0.2);
      return mix(THROW_OUT, idle(s.t), ease((s.p - 0.2) / 0.8));
    case 'cast': {
      const pz = mix(idle(s.t), CAST, ease(clamp01(s.p * 3)));
      pz.root = { x: shake(1.2), y: -Math.abs(Math.sin(s.t * 3)) * 3 };
      return pz;
    }
    case 'pull': {
      // 뻗은 팔이 부들부들 떨림 (손 뻗는 동안 크게, 끌어당기는 동안 작게)
      const pz = mix(idle(s.t), PULL, 1);
      const tr = Math.sin(s.t * 62) * (s.p < 0.5 ? 0.09 : 0.04);
      pz.armB = { r: 1.4 + tr, x: -16 + Math.sin(s.t * 71) * 0.8, y: -5 + Math.sin(s.t * 83) * 0.8 };
      pz.root = { x: Math.sin(s.t * 55) * (s.p < 0.5 ? 0.9 : 0.4) };
      return pz;
    }
    case 'tired': {
      const pz = mix(TIRED, TIRED, 1);
      pz.torso = { r: -0.4 + Math.sin(s.t * 3) * 0.04 };
      return pz;
    }
    case 'draw': {
      const pz = mix(idle(s.t), DRAW, ease(clamp01(s.p / 0.4)));
      if (s.p > 0.4) pz.root = { x: shake(0.5) };
      return pz;
    }
    case 'dead': return TIRED;
    default: return idle(s.t);
  }
}

/** 파츠별 그릴 위치 (발 기준점에서) */
export function corvusPose(s: CorvusState, bladeShown = true): PartDraw[] {
  const pz = pose(s);
  const world = {} as Record<BoneId, { rot: number; tx: number; ty: number }>;
  const apply = (m: { rot: number; tx: number; ty: number }, x: number, y: number): [number, number] => {
    const c = Math.cos(m.rot), sn = Math.sin(m.rot);
    return [c * x - sn * y + m.tx, sn * x + c * y + m.ty];
  };
  const rx = pz.root?.x ?? 0, ry = pz.root?.y ?? 0;
  for (const id of ORDER) {
    const b = BONES[id], mv = pz[id] ?? {};
    const parent = b.parent ? world[b.parent] : { rot: 0, tx: rx, ty: ry };
    const [px, py] = apply(parent, b.pivot[0] + (mv.x ?? 0), b.pivot[1] + (mv.y ?? 0));
    const rot = parent.rot + (mv.r ?? 0);
    const c = Math.cos(rot), sn = Math.sin(rot);
    world[id] = { rot, tx: px - (c * b.pivot[0] - sn * b.pivot[1]), ty: py - (sn * b.pivot[0] + c * b.pivot[1]) };
  }
  return CORVUS_PARTS.map(part => {
    const id = PART_BONE[part], m = world[id], pv = BONES[id].pivot;
    const [x, y] = apply(m, pv[0], pv[1]);
    if (part === 'blade') {
      // 칼 그림: 손잡이(위 가운데)가 손 자리에
      return { part, x: x - CORVUS_FOOT.x, y: y - CORVUS_FOOT.y, rot: m.rot, ox: 0.5, oy: 0.12, visible: bladeShown };
    }
    return { part, x: x - CORVUS_FOOT.x, y: y - CORVUS_FOOT.y, rot: m.rot, ox: pv[0] / CORVUS_CANVAS.w, oy: pv[1] / CORVUS_CANVAS.h, visible: true };
  });
}
