// 탈것 임시 그림 (코드로 그린 픽셀 그림, 그림이 오면 교체). 오른쪽을 보고 그림.
// 낡은 수레: 몸통(나무 상자 + 앞 손잡이) 과 바퀴(몸통 앞)를 따로 그려서 게임에서는 바퀴만 굴린다.

/** 그림 1칸 = 화면 몇 px (월드 기준) */
export const CART_PX = 2;
/** 몸통 그림 크기 (칸) */
export const CART_W = 38, CART_H = 11;
/** 바퀴 지름 (칸), 바퀴 가운데 x (몸통 왼쪽 기준, 칸) · y (몸통 위 기준, 칸) */
export const WHEEL_D = 10, WHEELS_X = [9, 24], WHEEL_Y = 10;
/** 발(땅)에서 몸통 위까지 높이 (칸) */
export const CART_TOP = WHEEL_Y + WHEEL_D / 2;

const C = { out: '#3d2714', wood: '#8a5a32', light: '#b07a45', dark: '#6b4423', iron: '#55504a', rim: '#2e2620', spoke: '#7a5a3a', hub: '#c8b08a' };

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  return { c, g, px: (x: number, y: number, col: string, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); } };
}

/** 몸통: 나무 상자(판자 3줄 · 쇠 띠) + 앞으로 뻗은 손잡이 */
export function cartBody(): HTMLCanvasElement {
  const { c, px } = canvas(CART_W, CART_H);
  const L = 1, R = 31;
  // 상자
  px(L, 0, C.out, R - L + 1, CART_H);
  px(L + 1, 1, C.wood, R - L - 1, CART_H - 2);
  for (const y of [1, 4, 7]) px(L + 1, y, C.light, R - L - 1, 1);
  for (const y of [3, 6]) px(L + 1, y, C.dark, R - L - 1, 1);
  // 깨진 판자 (낡음)
  px(18, 4, C.out, 3, 1); px(19, 5, C.out, 1, 1); px(6, 7, C.dark, 2, 1);
  // 쇠 띠·못
  for (const x of [L + 3, R - 4]) { px(x, 1, C.iron, 2, CART_H - 2); px(x, 2, C.hub); px(x, CART_H - 3, C.hub); }
  // 위 테두리
  px(L - 1, 0, C.out, R - L + 3, 1);
  // 손잡이 (앞으로 비스듬히)
  for (let i = 0; i < 6; i++) px(R + 1 + i, 6 - Math.floor(i / 2), C.out, 1, 2);
  px(R + 6, 2, C.dark, 1, 2);
  return c;
}

/** 바퀴: 테두리 + 바퀴살 4개 + 가운데 */
export function cartWheel(): HTMLCanvasElement {
  const d = WHEEL_D, { c, px } = canvas(d, d);
  const r = d / 2 - 0.5;
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
    const dist = Math.hypot(x - r, y - r);
    if (dist <= r + 0.3 && dist > r - 1.3) px(x, y, C.rim);
  }
  for (let i = 1; i < d - 1; i++) { px(i, r - 0.5, C.spoke); px(r - 0.5, i, C.spoke); }
  px(r - 1, r - 1, C.hub, 2, 2);
  return c;
}

/** 창에 보여 줄 수레 한 장 (몸통 + 바퀴), 배율 scale */
export function cartPicture(scale: number): HTMLCanvasElement {
  const w = CART_W, h = CART_TOP;
  const { c, g } = canvas(w * scale, h * scale);
  g.imageSmoothingEnabled = false;
  const wheel = cartWheel();
  g.drawImage(cartBody(), 0, 0, w * scale, CART_H * scale);
  for (const x of WHEELS_X) g.drawImage(wheel, (x - WHEEL_D / 2) * scale, (WHEEL_Y - WHEEL_D / 2) * scale, WHEEL_D * scale, WHEEL_D * scale);
  return c;
}
