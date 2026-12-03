// 데미지 숫자 = 이미지 폰트 「마법공학 계기판」 (assets/img/font/damage/0~9.png, tools/art/digits.mjs 로 자름).
// 흰 글자 + 검은 외곽선이라 setTint 로 원소 색을 곱해도 외곽선은 그대로
import Phaser from 'phaser';

const FILES = import.meta.glob('../../../assets/img/font/damage/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const key = (d: string) => `dmg:${d}`;

/**
 * 데미지 표기만 고름: "123" · "-45".
 * "+20 MP", "1 / 3", "연계 제2초 …" 같은 안내 글자는 안 걸림 (글자 폰트 그대로)
 */
const DAMAGE = /^(-?)(\d+)$/;

export function preloadDamageDigits(scene: Phaser.Scene) {
  for (const [path, url] of Object.entries(FILES)) scene.load.image(key(path.split('/').pop()!.replace(/\.png$/, '')), url);
}

/**
 * 데미지면 숫자 그림을 이어 붙여 돌려줌 (기준점 = 아래 가운데), 아니면 null.
 * size = 숫자 높이(월드 px), label = 숫자 앞 글자(-)를 만드는 함수,
 * color2 = 있으면 위 color → 아래 color2 그라데이션 (원소 반응)
 */
export function damageNumber(scene: Phaser.Scene, text: string, color: string, size: number, label: (s: string) => Phaser.GameObjects.Text, color2?: string) {
  const m = DAMAGE.exec(text);
  if (!m) return null;
  const [, minus, digits] = m;
  const hex = (c: string) => Phaser.Display.Color.HexStringToColor(c).color;
  const top = hex(color), bottom = color2 ? hex(color2) : top;
  const parts: (Phaser.GameObjects.Text | Phaser.GameObjects.Image)[] = [];
  const word = (s: string) => { if (s) parts.push(label(s).setOrigin(0, 1)); };
  word(minus);
  for (const d of digits) {
    const img = scene.add.image(0, 0, key(d)).setOrigin(0, 1).setTint(top, top, bottom, bottom);
    parts.push(img.setScale(size / img.height));
  }
  // 이웃한 숫자끼리만 외곽선 두께만큼 겹침 (앞 글자는 안 겹침)
  const isImg = (p: unknown) => p instanceof Phaser.GameObjects.Image;
  const overlap = parts.map((p, i) => (i && isImg(p) && isImg(parts[i - 1]) ? size * 0.05 : 0));
  const width = parts.reduce((w, p, i) => w + p.displayWidth - overlap[i], 0);
  let x = -width / 2;
  for (const [i, p] of parts.entries()) {
    x -= overlap[i];
    // 글자는 아래 여백이 있어 조금 내려야 숫자와 밑선이 맞음
    p.setPosition(x, p instanceof Phaser.GameObjects.Text ? size * 0.15 : 0);
    x += p.displayWidth;
  }
  return scene.add.container(0, 0, parts);
}
