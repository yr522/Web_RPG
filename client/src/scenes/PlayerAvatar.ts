// 플레이어 외형: 파츠(몸·머리·앞팔 …)를 같은 96×96 칸에 겹쳐 그린다.
// 파츠마다 그림 파일 한 장, 모션은 줄로 나뉨 (2026-11-21 유저 정리, *_true.png). 모든 파츠가 같은 칸 배치
// → 모션(줄) + 프레임 번호(칸) 하나로 전부 맞춰서 바꾼다.
import Phaser from 'phaser';
import type { PlayerState } from '@shared/sim/entities';
import type { ClassId } from '@shared/data/classes';
import { DRAW_START_TIME } from '@shared/sim/skills/archer';
import bodyUrl from '../../../assets/img/sprites/bones/player_bone_walk_body_true.png';
import headUrl from '../../../assets/img/sprites/bones/player_bone_walk_head_true.png';
import armUrl from '../../../assets/img/sprites/bones/player_bone_walk_front_arm_true.png';
import { SKIN, clothCanvas, eyeCanvas, hoodCanvas, skinCanvas } from './skin';
import { itemDef, type EquipSlot } from '@shared/data/items';
import { DEFAULT_FACE, FACES, isFace, type FaceId } from '@shared/data/looks';
import swordsmanFace from '../../../assets/img/sprites/players/faces/001_swordsman/swordsman_face.png';
import swordsmanEyes from '../../../assets/img/sprites/players/faces/001_swordsman/swordsman_eyes.png';
import swordsmanHair from '../../../assets/img/sprites/players/hairs/001_swordsman/swordsman_hair.png';
import magicianFace from '../../../assets/img/sprites/players/faces/002_magician/magician_face.png';
import magicianEyes from '../../../assets/img/sprites/players/faces/002_magician/magician_eyes.png';
import swordsmanUpperBody from '../../../assets/img/sprites/players/looks/upper/001_swordsman_upper/swordsman_upper_body.png';
import swordsmanUpperSleeves from '../../../assets/img/sprites/players/looks/upper/001_swordsman_upper/swordsman_upper_sleeves.png';
import swordsmanLegs from '../../../assets/img/sprites/players/looks/legs/001_swordsman_legs/swordsman_legs.png';

/** 파츠 한 칸 크기 (에셋 규격: 96×96) */
export const CELL = 96;
/** 발 기준점: 칸 안에서 발바닥이 닿는 위치 (Pixelorama 의 dot 레이어 = 49, 95 픽셀 → 그 픽셀의 아래쪽 끝) */
export const FOOT_X = 49;
export const FOOT_Y = 96;
/** 화면 배율 (예전 임시 스프라이트와 비슷한 크기) */
export const AVATAR_SCALE = 1.25;
/** 발에서 머리 꼭대기까지 높이 (화면 px, 뼈대 그림 기준: 머리 맨 위 = 칸의 49번째 줄) → 말풍선 위치 */
export const AVATAR_HEAD = (FOOT_Y - 49) * AVATAR_SCALE;

/** 레이어 순서 (아래 → 위). 에셋 문서의 파츠 표와 같다. 아직 그림이 없는 파츠는 생기면 순서대로 끼워 넣는다. */
export const PARTS = ['body', 'head', 'front_arm'] as const;
type Part = (typeof PARTS)[number];

/** 파츠별 그림 (뼈대, 임시). 한 장 = 가로 SHEET_COLS 칸 × 모션 줄 */
export const PART_FILES: Record<Part, string> = { body: bodyUrl, head: headUrl, front_arm: armUrl };
/** 한 줄의 칸 수 (가장 긴 모션 = 기본 6칸) */
export const SHEET_COLS = 6;

/**
 * 모션 = 그림의 몇 번째 줄 (0부터). 지금은 모든 직업이 같은 뼈대(bone) 그림을 임시로 쓴다.
 * - walk (1줄): 0 기본 · 1·2 걷기 · 3 공중 · 4 앉기 · 5 쓰러짐
 * - sword (2줄): 0 휘두르기 전 · 1 휘두름
 * - staff (3줄): 0 마법 쏘기 전 · 1 쏨 (검과 같은 방식으로 씀)
 * - bow (4줄): 0 활 당기기 시작 · 1 당기는 중 · 2 화살 발사됨
 */
export const SHEETS = { walk: 0, sword: 1, staff: 2, bow: 3 } as const;
export type SheetName = keyof typeof SHEETS;

/**
 * 직업별 얼굴·머리 (없는 것은 빼도 됨). 뼈대와 같은 칸 배치 (한 줄 6칸, 모션은 줄).
 * 그림에 없는 줄(모션)에서는 그 파츠만 숨김 → 검사·마법사 얼굴은 모든 모션(4줄), 검사 앞머리는 기본 줄만.
 * 레이어: 머리(뼈대) 위 → 얼굴 → 앞머리 → 앞팔 아래
 */
export const LOOKS: Partial<Record<ClassId, { hair?: string }>> = {
  warrior: { hair: swordsmanHair },
};
const lookKey = (cls: ClassId, part: 'hair') => `pl_look_${cls}_${part}`;

/** 얼굴 그림 (얼굴(흰자 포함) + 눈동자 레이어, 눈동자 색은 눈동자 레이어에만) */
export const FACE_FILES: Record<FaceId, { face: string; eyes: string }> = {
  swordsman: { face: swordsmanFace, eyes: swordsmanEyes },
  magician: { face: magicianFace, eyes: magicianEyes },
};

/**
 * 치장 그림 (아이템 lookArt). 뼈대와 같은 칸 배치. 레이어 (에셋 규격 순서):
 * legs = 신발·하의 자리, body = 상의 몸통(뒷소매 포함), sleeve = 앞소매 (앞팔 위)
 */
type LookLayer = 'legs' | 'body' | 'sleeve';
export const LOOK_ART: Record<string, Partial<Record<LookLayer, string>>> = {
  swordsman_upper: { body: swordsmanUpperBody, sleeve: swordsmanUpperSleeves },
  swordsman_legs: { legs: swordsmanLegs },
};
const artKey = (art: string, layer: LookLayer) => `pl_art_${art}_${layer}`;
export const faceKey = (f: FaceId) => `pl_face_${f}`;
const eyesKey = (f: FaceId) => `pl_eyes_${f}`;
/** 지금 얼굴: 고른 얼굴, 없으면 직업 기본 */
export const faceOf = (d: { face?: string; cls: ClassId }): FaceId | undefined => (isFace(d.face) ? d.face : DEFAULT_FACE[d.cls]);
/** 눈동자 색을 입힌 그림 (색마다 처음 쓸 때 만듦). 색 없으면 원래 그림 */
function ensureEyes(scene: Phaser.Scene, f: FaceId, hex?: string): string {
  if (!hex) return eyesKey(f);
  const key = `${eyesKey(f)}_${hex}`;
  if (scene.textures.exists(key)) return key;
  const c = eyeCanvas(scene.textures.get(eyesKey(f)).getSourceImage() as HTMLImageElement, hex);
  const tex = scene.textures.addCanvas(key, c)!;
  const cols = Math.floor(c.width / CELL), rows = Math.floor(c.height / CELL);
  for (let i = 0; i < cols * rows; i++) tex.add(i, 0, (i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL);
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

/** 직업별 공격 그림 */
export const ATTACK_SHEET: Record<ClassId, SheetName> = { warrior: 'sword', mage: 'staff', archer: 'bow' };

const texKey = (part: Part) => `pl_${part}`;
/** 피부색을 입힌 파츠 그림 (직업마다, 처음 쓸 때 만듦) */
const skinKey = (part: Part, cls: ClassId) => `pl_${part}_skin_${cls}`;
function ensureSkin(scene: Phaser.Scene, cls: ClassId): boolean {
  const hex = SKIN[cls];
  if (!hex) return false;
  for (const part of PARTS) {
    const key = skinKey(part, cls);
    if (scene.textures.exists(key)) continue;
    const src = scene.textures.get(texKey(part)).getSourceImage() as HTMLImageElement;
    const c = skinCanvas(src, hex);
    const tex = scene.textures.addCanvas(key, c)!;
    const cols = Math.floor(c.width / CELL), rows = Math.floor(c.height / CELL);
    for (let i = 0; i < cols * rows; i++) tex.add(i, 0, (i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL);
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  return true;
}
/** 프레임 칸을 나눈 캔버스 그림 등록 */
function addSheet(scene: Phaser.Scene, key: string, c: HTMLCanvasElement) {
  const tex = scene.textures.addCanvas(key, c)!;
  const cols = Math.floor(c.width / CELL), rows = Math.floor(c.height / CELL);
  for (let i = 0; i < cols * rows; i++) tex.add(i, 0, (i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL);
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
/** 치장 임시 그림 (2026-12-01): 상의 = 몸·앞팔을 그 색으로, 모자 = 머리에 씌우는 후드. 색마다 처음 쓸 때 만듦 */
function ensureCloth(scene: Phaser.Scene, part: Part, hex: string): string {
  const key = `pl_${part}_cloth_${hex}`;
  if (!scene.textures.exists(key)) addSheet(scene, key, clothCanvas(scene.textures.get(texKey(part)).getSourceImage() as HTMLImageElement, hex));
  return key;
}
function ensureHood(scene: Phaser.Scene, hex: string): string {
  const key = `pl_hood_${hex}`;
  if (!scene.textures.exists(key)) addSheet(scene, key, hoodCanvas(scene.textures.get(texKey('head')).getSourceImage() as HTMLImageElement, hex, CELL));
  return key;
}
type LookData = { looks?: Partial<Record<EquipSlot, number>>; bag?: ({ id: string; uid?: number } | null)[] };
const lookItem = (data: LookData, slot: EquipSlot) => {
  const uid = data.looks?.[slot];
  if (uid === undefined || !data.bag) return undefined;
  const e = data.bag.find(b => b?.uid === uid);
  return e ? itemDef(e.id) : undefined;
};
/** 치장 칸에 낀 물건의 임시 그림 색 (치장 그림이 있으면 null) */
function lookColor(data: LookData, slot: EquipSlot): string | null {
  const d = lookItem(data, slot);
  return d && !d.lookArt ? d.lookColor ?? null : null;
}
/** 치장 칸에 낀 물건의 그림 이름 */
function lookArt(data: LookData, slot: EquipSlot): string | null {
  const a = lookItem(data, slot)?.lookArt;
  return a && LOOK_ART[a] ? a : null;
}

/** 모션 + 그 모션 안의 프레임 → 그림 전체에서의 칸 번호 */
export const cellIndex = (sheet: SheetName, frame: number) => SHEETS[sheet] * SHEET_COLS + frame;

/** 걷기 등 반복 모션: 프레임 번호와 한 프레임 시간(초) */
const LOOPS = {
  idle: { frames: [0], frameTime: 1 },
  // 걷기는 2프레임뿐이라 천천히 번갈아 보여 준다
  walk: { frames: [1, 2], frameTime: 0.22 },
  /** 공중 (올라갈 때·떨어질 때 같은 그림) */
  jump: { frames: [3], frameTime: 1 },
  /** 땅에서 ↓ */
  crouch: { frames: [4], frameTime: 1 },
  /** 쓰러짐 (체력 0) */
  down: { frames: [5], frameTime: 1 },
} as const;
type LoopName = keyof typeof LOOPS;
/** 따라다니는 NPC 가 뛸 때 걷기 프레임 시간 배율 */
const RUN_FRAME = 0.55;

/** 마법사가 쏘기 전(지팡이 1번 그림) 부들거림: 이 간격(초)마다 좌우로 이만큼(월드 px) 흔들림 */
const SHAKE = { every: 0.035, amp: 1 };

/** 검 휘두름·마법 쏨: 판정이 나온 뒤 이 시간 동안 휘두른(쏜) 그림 */
const SWING_SHOW = 0.07;

interface Pose { sheet: SheetName; frame: number }

/** 공격 그림 줄: 주먹질·채집은 직업 상관없이 검사 공격 모션 */
const attackSheet = (me: PlayerState): SheetName => (me.action?.name === 'punch' || me.action?.name === 'gather' ? 'sword' : ATTACK_SHEET[me.data.cls]);

/** 공격 중 그림. 공격 중이 아니면 null */
function attackPose(me: PlayerState): Pose | null {
  const a = me.action;
  if (!a) return null;
  const sheet = attackSheet(me);
  if (sheet === 'bow') {
    // 당기기 시작 → 당기는 중 → (놓으면) 발사됨. 다시 누르면 바로 처음부터.
    if (a.name === 'charge' || a.name === 'aim' || a.name === 'draw') return { sheet, frame: a.t < DRAW_START_TIME ? 0 : 1 };
    // 쏜 직후 · 후방 도약으로 날아가며 쏘는 중
    if (a.name === 'recover' || a.name === 'leap') return { sheet, frame: 2 };
    return null;
  }
  if (a.name === 'dash') return { sheet, frame: 1 };
  // 흘려베기 받아내기: 휘두르기 전 자세로 버팀
  if (a.name === 'guard') return { sheet, frame: 0 };
  if (a.events?.length) {
    // 판정이 나오는 순간 휘두른 그림, 다음 판정 전에는 다시 휘두르기 전 그림
    let last = -1;
    for (const ev of a.events) if (ev.done) last = Math.max(last, ev.at);
    if (last < 0) return { sheet, frame: 0 };
    const allDone = a.events.every(ev => ev.done);
    return { sheet, frame: allDone || a.t - last < SWING_SHOW ? 1 : 0 };
  }
  // 캐스팅(원소 기둥 등): 끝날 때까지 휘두르기 전 그림
  if (a.name === 'cast') return { sheet, frame: 0 };
  return null;
}

/** 공격이 끝난 뒤 잠깐 쉬는 동안 유지할 그림 (휘두름 / 화살 발사됨) */
const followThrough = (sheet: SheetName): Pose => ({ sheet, frame: sheet === 'bow' ? 2 : 1 });

export function preloadAvatar(scene: Phaser.Scene) {
  for (const part of PARTS) scene.load.spritesheet(texKey(part), PART_FILES[part], { frameWidth: CELL, frameHeight: CELL });
  for (const [cls, l] of Object.entries(LOOKS) as [ClassId, { hair?: string }][]) {
    if (l.hair) scene.load.spritesheet(lookKey(cls, 'hair'), l.hair, { frameWidth: CELL, frameHeight: CELL });
  }
  for (const [art, layers] of Object.entries(LOOK_ART)) {
    for (const [layer, url] of Object.entries(layers) as [LookLayer, string][]) scene.load.spritesheet(artKey(art, layer), url, { frameWidth: CELL, frameHeight: CELL });
  }
  for (const f of FACES) {
    scene.load.spritesheet(faceKey(f), FACE_FILES[f].face, { frameWidth: CELL, frameHeight: CELL });
    scene.load.spritesheet(eyesKey(f), FACE_FILES[f].eyes, { frameWidth: CELL, frameHeight: CELL });
  }
}

/** 움직이지 않는 캐릭터 그림 (대화 NPC 임시 모습: 뼈대 기본 자세). (x, y) = 발 기준점 */
export function makeStaticAvatar(scene: Phaser.Scene, x: number, y: number, face: 1 | -1) {
  const parts = PARTS.map(part => {
    scene.textures.get(texKey(part)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    return scene.add.sprite(0, 0, texKey(part), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL);
  });
  return scene.add.container(x, y, parts).setScale(AVATAR_SCALE * face, AVATAR_SCALE);
}

/** 움직이지 않는 캐릭터 그림에 머리에 쓴 것 (임시: 후드 모양, 색만). 걷기 모션도 같이 따라감 */
export function addStaticHat(scene: Phaser.Scene, root: Phaser.GameObjects.Container, hex: string) {
  root.add(scene.add.sprite(0, 0, ensureHood(scene, hex), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL));
}

/** 움직이지 않는 캐릭터 그림에 걷기 모션: t = 걷기 시작부터 지난 시간(초), null = 서 있기. fast = 뛰기(프레임 빠르게) */
export function poseStaticAvatar(root: Phaser.GameObjects.Container, t: number | null, fast = false) {
  const l = t === null ? LOOPS.idle : LOOPS.walk;
  const ft = fast ? l.frameTime * RUN_FRAME : l.frameTime;
  const frame = l.frames[Math.floor((t ?? 0) / ft) % l.frames.length];
  for (const sp of root.list as Phaser.GameObjects.Sprite[]) sp.setFrame(frame);
}

export class PlayerAvatar {
  readonly root: Phaser.GameObjects.Container;
  private parts: Phaser.GameObjects.Sprite[];
  /** 얼굴·앞머리 (직업 그림이 있을 때만 보임) */
  private face: Phaser.GameObjects.Sprite;
  private hair: Phaser.GameObjects.Sprite;
  private eyes: Phaser.GameObjects.Sprite;
  /** 치장 모자 (임시 후드) */
  private hood: Phaser.GameObjects.Sprite;
  /** 치장 그림: 하의 · 상의 몸통 · 앞소매 */
  private legs: Phaser.GameObjects.Sprite;
  private top: Phaser.GameObjects.Sprite;
  private sleeve: Phaser.GameObjects.Sprite;
  private loop: LoopName = 'idle';
  private t = 0;
  /** 마지막으로 보여 준 공격 그림 (공격 직후 쉬는 시간 동안 유지) */
  private attacked = false;
  private shakeT = 0;
  private shakeX = 0;

  constructor(scene: Phaser.Scene) {
    for (const part of PARTS) scene.textures.get(texKey(part)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    for (const cls of Object.keys(LOOKS) as ClassId[]) {
      if (LOOKS[cls]?.hair) scene.textures.get(lookKey(cls, 'hair')).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    for (const f of FACES) for (const k of [faceKey(f), eyesKey(f)]) scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
    for (const [art, layers] of Object.entries(LOOK_ART)) for (const layer of Object.keys(layers) as LookLayer[]) scene.textures.get(artKey(art, layer)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.parts = PARTS.map(part => scene.add.sprite(0, 0, texKey(part), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL));
    this.face = scene.add.sprite(0, 0, texKey('head'), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL).setVisible(false);
    this.eyes = scene.add.sprite(0, 0, texKey('head'), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL).setVisible(false);
    this.hair = scene.add.sprite(0, 0, texKey('head'), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL).setVisible(false);
    this.hood = scene.add.sprite(0, 0, texKey('head'), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL).setVisible(false);
    this.legs = scene.add.sprite(0, 0, texKey('head'), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL).setVisible(false);
    this.top = scene.add.sprite(0, 0, texKey('head'), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL).setVisible(false);
    this.sleeve = scene.add.sprite(0, 0, texKey('head'), 0).setOrigin(FOOT_X / CELL, FOOT_Y / CELL).setVisible(false);
    // 컨테이너의 (0,0) = 발 기준점. 좌우 반전은 컨테이너 배율을 뒤집어서 기준점 그대로 뒤집는다.
    // 순서: 몸 · 하의 · 상의 몸통 · 머리(뼈대) · 얼굴 · 눈동자 · 앞머리 · 모자(치장) · 앞팔 · 앞소매
    const [body, head, arm] = this.parts;
    this.root = scene.add.container(0, 0, [body, this.legs, this.top, head, this.face, this.eyes, this.hair, this.hood, arm, this.sleeve]).setScale(AVATAR_SCALE);
  }

  /** 마지막 공격 그림 줄 (공격 뒤 쉬는 동안 그대로) */
  private lastSheet: SheetName = 'sword';

  setDepth(d: number) { this.root.setDepth(d); return this; }

  /** 매 프레임 호출: 상태에 맞는 모션을 고르고 프레임을 넘긴다 */
  update(dt: number, me: PlayerState, x: number, y: number) {
    let pose = attackPose(me);
    if (pose) { this.attacked = true; this.lastSheet = pose.sheet; }
    else if (this.attacked && !me.action && me.lockT > 0 && me.hurt <= 0) pose = followThrough(this.lastSheet);
    else this.attacked = false;

    if (!pose) {
      const walking = me.onGround && !me.action && Math.abs(me.vx) > 20;
      // 탈것을 타고 있으면 앉은 모습 (앉기 그림)
      const next: LoopName = me.downT > 0 ? 'down' : me.data.riding ? 'crouch' : !me.onGround ? 'jump' : me.crouch ? 'crouch' : walking ? 'walk' : 'idle';
      if (next !== this.loop) { this.loop = next; this.t = 0; }
      this.t += dt;
      const l = LOOPS[this.loop];
      pose = { sheet: 'walk', frame: l.frames[Math.floor(this.t / l.frameTime) % l.frames.length] };
    } else {
      this.loop = 'idle'; this.t = 0;
    }
    const cell = cellIndex(pose.sheet, pose.frame), cls = me.data.cls;
    const skinned = ensureSkin(this.root.scene, cls);
    const top = lookColor(me.data, 'top'), hat = lookColor(me.data, 'hat');
    const topArt = lookArt(me.data, 'top'), legArt = lookArt(me.data, 'bottom');
    const art = (a: string | null, layer: LookLayer) => (a && LOOK_ART[a][layer] ? artKey(a, layer) : null);
    PARTS.forEach((part, i) => {
      const key = top && part !== 'head' ? ensureCloth(this.root.scene, part, top) : skinned ? skinKey(part, cls) : texKey(part), sp = this.parts[i];
      if (sp.texture.key !== key) sp.setTexture(key, cell);
      else sp.setFrame(cell);
    });
    // 얼굴·앞머리·치장 그림: 그 그림이 있고, 그림에 이 모션 줄이 있을 때만
    const f = faceOf(me.data);
    const layers: [Phaser.GameObjects.Sprite, string | null][] = [
      [this.face, f ? faceKey(f) : null],
      [this.eyes, f ? ensureEyes(this.root.scene, f, me.data.eyeColor) : null],
      [this.hair, LOOKS[cls]?.hair && !hat ? lookKey(cls, 'hair') : null],
      [this.hood, hat ? ensureHood(this.root.scene, hat) : null],
      [this.legs, art(legArt, 'legs')],
      [this.top, art(topArt, 'body')],
      [this.sleeve, art(topArt, 'sleeve')],
    ];
    for (const [sp, key] of layers) {
      const has = !!key && this.root.scene.textures.get(key).has(String(cell));
      sp.setVisible(has);
      if (!has) continue;
      if (sp.texture.key !== key) sp.setTexture(key!, cell);
      else sp.setFrame(cell);
    }
    // 마법 쏘기 전(지팡이 1번 그림, 동작 중)에는 부들부들 떨림
    if (pose.sheet === 'staff' && pose.frame === 0 && me.action) {
      this.shakeT += dt;
      if (this.shakeT >= SHAKE.every) { this.shakeT = 0; this.shakeX = this.shakeX > 0 ? -SHAKE.amp : SHAKE.amp; }
    } else { this.shakeT = 0; this.shakeX = 0; }
    // 그림은 오른쪽을 보고 있다 → 왼쪽을 볼 때 뒤집기
    this.root.setPosition(x + this.shakeX, y).setScale(AVATAR_SCALE * (me.face < 0 ? -1 : 1), AVATAR_SCALE);
  }

  setVisible(v: boolean) { this.root.setVisible(v); }

  /** 잔상: 지금 모습을 그대로 본뜬 그림이 한 색으로 칠해져 제자리에 남았다가 서서히 사라짐 */
  ghost(color: number, life: number, alpha = 0.55) {
    if (!this.root.visible) return;
    const scene = this.root.scene;
    const shown = (this.root.list as Phaser.GameObjects.Sprite[]).filter(sp => sp.visible);
    const parts = shown.map(sp => scene.add.sprite(0, 0, sp.texture.key, sp.frame.name).setOrigin(sp.originX, sp.originY).setTintFill(color));
    const c = scene.add.container(this.root.x, this.root.y, parts).setScale(this.root.scaleX, this.root.scaleY).setDepth(this.root.depth - 0.1).setAlpha(alpha);
    scene.tweens.add({ targets: c, alpha: 0, duration: life * 1000, onComplete: () => c.destroy() });
  }
}

/** 동급생 그림의 상태 */
export type ClassmateMode = 'idle' | 'walk' | 'jump' | 'crouch';

/**
 * 동급생 NPC·같이 싸우는 동급생: 그 직업 플레이어 그림 (피부·얼굴·앞머리·공격 모션 그대로).
 * 진짜 플레이어 상태 대신 가짜 상태를 만들어 PlayerAvatar 에 넘긴다 (2026-11-25)
 */
export class ClassAvatar {
  readonly av: PlayerAvatar;
  private atkT = -1;
  private readonly fake: { data: { cls: ClassId }; action: { name: string; t: number; events?: { at: number; done: boolean }[] } | null; lockT: number; hurt: number; onGround: boolean; vx: number; downT: number; crouch: boolean; face: number };

  constructor(scene: Phaser.Scene, readonly cls: ClassId) {
    this.av = new PlayerAvatar(scene);
    this.fake = { data: { cls }, action: null, lockT: 0, hurt: 0, onGround: true, vx: 0, downT: 0, crouch: false, face: 1 };
  }

  get root() { return this.av.root; }

  /** 공격 모션 한 번 */
  attack() { this.atkT = 0; }

  update(dt: number, x: number, y: number, face: 1 | -1, mode: ClassmateMode) {
    const f = this.fake;
    f.face = face; f.onGround = mode !== 'jump'; f.crouch = mode === 'crouch'; f.vx = mode === 'walk' ? 100 : 0;
    f.action = null; f.lockT = 0;
    if (this.atkT >= 0) {
      this.atkT += dt;
      const t = this.atkT;
      if (this.cls === 'archer') {
        if (t < 0.28) f.action = { name: 'draw', t };
        else if (t < 0.45) f.action = { name: 'recover', t };
        else this.atkT = -1;
      } else {
        if (t < 0.24) f.action = { name: 'atk', t, events: [{ at: 0.12, done: t >= 0.12 }] };
        else if (t < 0.4) f.lockT = 0.1;
        else this.atkT = -1;
      }
    }
    this.av.update(dt, f as unknown as PlayerState, x, y);
  }
}
