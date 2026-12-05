// 데미지 숫자 = 이미지 폰트 「마법공학 계기판」 (assets/img/font/damage/0~9.png, tools/art/digits.mjs 로 자름).
// 흰 글자 + 검은 외곽선이라 setTint 로 원소 색을 곱해도 외곽선은 그대로
import Phaser from 'phaser';

const FILES = import.meta.glob('../../../assets/img/font/damage/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const key = (d: string) => `dmg:${d}`;
/** 한 몬스터 데미지 흩뿌리기: 최대 동시 표시 수 · 흩뿌리는 폭(좌우 ±jx, 위아래 ±jy) */
export const DAMAGE_STACK = { row: 32, max: 10, jx: 34, jy: 16 };

/**
 * 데미지 표기만 고름: "123" · "-45".
 * "+20 MP", "1 / 3", "연계 제2초 …" 같은 안내 글자는 안 걸림 (글자 폰트 그대로)
 */
const DAMAGE = /^(-?)(\d+)$/;

export function preloadDamageDigits(scene: Phaser.Scene) {
  for (const [path, url] of Object.entries(FILES)) scene.load.image(key(path.split('/').pop()!.replace(/\.png$/, '')), url);
}

/** 치명타 별 반지름 · 별과 숫자 사이 · 반응 줄 간격 · 반응 이름 간격 · 반응이 늦게 뜨는 시간(ms) */
const STAR_R = 7, STAR_GAP = 4, REACT_ROW_GAP = 6, NAME_GAP = 4, REACT_DELAY = 40;

export interface DamageStyle {
  crit?: boolean;
  react?: { name?: string; nameColor?: string; text: string; color: string; color2: string };
}

const hex = (c: string) => Phaser.Display.Color.HexStringToColor(c).color;

/** 숫자 그림을 이어 붙임 (x = 왼쪽 끝 0, y = 밑선 0). color2 가 있으면 위 color → 아래 color2 */
function digitRow(scene: Phaser.Scene, digits: string, size: number, color: string, color2 = color) {
  const top = hex(color), bottom = hex(color2);
  let x = 0;
  const parts = [...digits].map((d, i) => {
    const img = scene.add.image(0, 0, key(d)).setOrigin(0, 1).setTint(top, top, bottom, bottom);
    img.setScale(size / img.height);
    if (i) x -= size * 0.05; // 이웃한 숫자는 외곽선 두께만큼 겹침
    img.x = x;
    x += img.displayWidth;
    return img;
  });
  return { parts, width: x };
}

/** 치명타 표시: 원소색 4갈래 별 + 아이보리 심 + 검은 테 */
function critStar(scene: Phaser.Scene, x: number, y: number, color: string) {
  const points = (r: number, k: number) => Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 - Math.PI / 2, d = i % 2 ? r * k : r;
    return new Phaser.Math.Vector2(x + Math.cos(a) * d, y + Math.sin(a) * d);
  });
  const g = scene.add.graphics();
  g.lineStyle(2, 0x111111).strokePoints(points(STAR_R, 0.36), true, true);
  g.fillStyle(hex(color)).fillPoints(points(STAR_R, 0.36), true);
  g.fillStyle(0xfff6dc).fillPoints(points(STAR_R * 0.46, 0.42), true);
  return g;
}

/**
 * 데미지면 숫자 그림을 이어 붙여 돌려줌 (기준점 = 타격 숫자의 아래 가운데), 아니면 null.
 * size = 숫자 높이(월드 px), label = 숫자 앞 글자(-) 및 반응 이름을 만드는 함수
 */
export function damageNumber(
  scene: Phaser.Scene,
  text: string,
  color: string,
  size: number,
  label: (s: string, sz?: number, col?: string) => Phaser.GameObjects.Text,
  style: DamageStyle = {},
) {
  const m = DAMAGE.exec(text);
  if (!m) return null;
  const [, minus, digits] = m;
  const row = digitRow(scene, digits, size, color);
  const sign = minus ? label(minus).setOrigin(0, 1) : null;
  const signW = sign?.displayWidth ?? 0;
  const totalW = signW + row.width;
  const left = -totalW / 2;
  // 글자는 아래 여백이 있어 조금 내려야 숫자와 밑선이 맞음
  sign?.setPosition(left, size * 0.15);
  for (const p of row.parts) p.x += left + signW;
  const box = scene.add.container(0, 0, sign ? [sign, ...row.parts] : row.parts);
  // 치명타 별: 숫자 우측 위
  if (style.crit) box.add(critStar(scene, totalW / 2 + STAR_GAP + STAR_R * 0.55, -size + 1, color));
  if (style.react) {
    const r = style.react, rs = Math.min(26, Math.round(size * 1.18));
    const sub = digitRow(scene, r.text, rs, r.color, r.color2);
    const nameTxt = r.name ? label(r.name, Math.max(12, Math.round(rs * 0.72)), r.nameColor ?? r.color).setOrigin(0, 1) : null;
    const nameW = nameTxt ? nameTxt.displayWidth + NAME_GAP : 0;
    const rw = nameW + sub.width;
    const rLeft = -rw / 2;
    if (nameTxt) nameTxt.setPosition(rLeft, Math.round(rs * 0.12));
    for (const p of sub.parts) p.x += rLeft + nameW;
    const side = scene.add.container(0, -(size + REACT_ROW_GAP), nameTxt ? [nameTxt, ...sub.parts] : sub.parts).setVisible(false);
    box.add(side);
    scene.time.delayedCall(REACT_DELAY, () => {
      if (!side.active) return;
      side.setVisible(true).setScale(1.28);
      scene.tweens.add({ targets: side, scale: 1, duration: 110, ease: 'Back.Out' });
    });
  }
  return box;
}
