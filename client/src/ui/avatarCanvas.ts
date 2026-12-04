// 게임 밖 화면(캐릭터 선택·생성)에서 캐릭터 도트를 canvas 에 그림. 레이어 순서는 PlayerAvatar 와 같다:
// 몸 · 하의 · 상의 몸통 · 머리(뼈대) · 얼굴 · 눈동자 · 앞머리 · 모자(치장) · 앞팔 · 앞소매
import type { SaveData } from '@shared/sim/save';
import { itemDef, type EquipSlot } from '@shared/data/items';
import { CELL, FACE_FILES, LOOKS, LOOK_ART, PARTS, PART_FILES, SHEETS, faceOf, type SheetName } from '../scenes/PlayerAvatar';
import { SKIN, clothCanvas, eyeCanvas, hoodCanvas, skinCanvas } from '../scenes/skin';

export type AvatarData = Pick<SaveData, 'cls' | 'face' | 'eyeColor' | 'looks' | 'bag'>;
type Layer = HTMLImageElement | HTMLCanvasElement;
/** 그림 한 칸을 그리는 함수: (모션 줄, 프레임) */
export type AvatarDraw = (sheet: SheetName, frame: number) => void;

const cache = new Map<string, Promise<HTMLImageElement>>();
function load(src: string) {
  let p = cache.get(src);
  if (!p) {
    p = new Promise<HTMLImageElement>(res => {
      const img = new Image();
      img.onload = img.onerror = () => res(img);
      img.src = src;
    });
    cache.set(src, p);
  }
  return p;
}

async function layersOf(d: AvatarData): Promise<Layer[]> {
  const worn = (slot: EquipSlot) => {
    const uid = d.looks?.[slot];
    const e = uid === undefined ? undefined : d.bag?.find(b => b?.uid === uid);
    return e ? itemDef(e.id) : undefined;
  };
  const top = worn('top'), hat = worn('hat'), bottom = worn('bottom');
  const topArt = top?.lookArt ? LOOK_ART[top.lookArt] : undefined;
  const legArt = bottom?.lookArt ? LOOK_ART[bottom.lookArt] : undefined;
  const cloth = top && !top.lookArt ? top.lookColor : undefined;
  const hatColor = hat && !hat.lookArt ? hat.lookColor : undefined;

  const [body, head, arm] = await Promise.all(PARTS.map(async (part): Promise<Layer> => {
    const img = await load(PART_FILES[part]);
    if (!img.naturalWidth) return img;
    if (cloth && part !== 'head') return clothCanvas(img, cloth);
    const skin = SKIN[d.cls];
    return skin ? skinCanvas(img, skin) : img;
  }));
  const opt = (url?: string) => (url ? load(url) : null);
  const f = faceOf(d);
  const eyesImg = f ? await load(FACE_FILES[f].eyes) : null;
  const eyes = eyesImg && eyesImg.naturalWidth && d.eyeColor ? eyeCanvas(eyesImg, d.eyeColor) : eyesImg;
  let hood: Layer | null = null;
  if (hatColor) {
    const img = await load(PART_FILES.head);
    if (img.naturalWidth) hood = hoodCanvas(img, hatColor, CELL);
  }
  const hairUrl = hatColor ? undefined : LOOKS[d.cls]?.hair;
  const all = [
    body, await opt(legArt?.legs), await opt(topArt?.body), head, await opt(f ? FACE_FILES[f].face : undefined), eyes,
    await opt(hairUrl), hood, arm, await opt(topArt?.sleeve),
  ];
  return all.filter((l): l is Layer => !!l && l.width > 0);
}

/** 캐릭터 그림을 불러오고, canvas 에 한 칸을 그리는 함수를 돌려줌. 그 모션 줄이 없는 파츠는 빠짐 */
export async function loadAvatar(canvas: HTMLCanvasElement, d: AvatarData): Promise<AvatarDraw> {
  const layers = await layersOf(d);
  const ctx = canvas.getContext('2d')!;
  return (sheet, frame) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const row = SHEETS[sheet];
    for (const img of layers) {
      if ((row + 1) * CELL <= img.height) ctx.drawImage(img, frame * CELL, row * CELL, CELL, CELL, 0, 0, CELL, CELL);
    }
  };
}
