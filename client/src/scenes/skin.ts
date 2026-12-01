// 피부색: 뼈대 그림(회색 몸)을 피부색으로 바꿔 칠함. 회색 밝기(그림자·하이라이트)는 그대로 살리고, 검은 테두리는 그대로.
// 뼈대 기본 회색 = 164 (조금 밝은 168 · 어두운 159·142 도 섞여 있음) → 피부색 × (밝기 / 164)
import type { ClassId } from '@shared/data/classes';
import { EYE_SHADE } from '@shared/data/looks';

/** 직업별 피부색 (2026-11-21 유저 검사 스케치 #F5C8A5). 없으면 뼈대 회색 그대로 */
export const SKIN: Partial<Record<ClassId, string>> = {
  warrior: '#F5C8A5',
};

const BONE_GRAY = 164;

/** 그림을 피부색으로 바꾼 캔버스 (원본은 그대로) */
export function skinCanvas(img: CanvasImageSource & { width: number; height: number }, hex: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height), p = d.data;
  const sr = parseInt(hex.slice(1, 3), 16), sg = parseInt(hex.slice(3, 5), 16), sb = parseInt(hex.slice(5, 7), 16);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i], g = p[i + 1], b = p[i + 2];
    // 회색 칠(테두리 검정 빼고)만 바꿈
    if (r !== g || g !== b || r < 60) continue;
    const k = r / BONE_GRAY;
    p[i] = Math.min(255, Math.round(sr * k));
    p[i + 1] = Math.min(255, Math.round(sg * k));
    p[i + 2] = Math.min(255, Math.round(sb * k));
  }
  ctx.putImageData(d, 0, 0);
  return c;
}

/** 눈동자 색 입히기: 순수 검정(테두리)은 그대로, 나머지 회색은 밝기 구간(EYE_SHADE)대로 고른 색 */
export function eyeCanvas(img: CanvasImageSource & { width: number; height: number }, hex: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height), p = d.data;
  const col = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i];
    if (r !== p[i + 1] || r !== p[i + 2] || r === 0) continue;
    const sh = EYE_SHADE.find(z => r <= z.upTo)!;
    const v = col.map(x => x * sh.bright);
    const gray = (v[0] + v[1] + v[2]) / 3;
    for (let k = 0; k < 3; k++) {
      const s = gray + (v[k] - gray) * sh.sat;
      p[i + k] = Math.round(s + (255 - s) * sh.white);
    }
  }
  ctx.putImageData(d, 0, 0);
  return c;
}

const hexRgb = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/**
 * 치장 임시 그림 (2026-12-01): 그림이 오기 전까지 코드로 덧그림.
 * 상의 = 뼈대 몸·앞팔의 회색 칠을 그 색으로 (밝기는 살림)
 */
export function clothCanvas(img: CanvasImageSource & { width: number; height: number }, hex: string): HTMLCanvasElement {
  return skinCanvas(img, hex);
}

/**
 * 모자(후드) 임시 그림: 머리 그림의 칸마다 머리 윗부분·뒤통수를 그 색으로 덮고, 바깥으로 2px 두께를 더 씌움 (얼굴 앞쪽은 비움).
 * cell = 칸 크기. 결과는 머리 위에 겹쳐 그리는 그림 (덮지 않는 곳은 투명)
 */
export function hoodCanvas(img: CanvasImageSource & { width: number; height: number }, hex: string, cell: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const src = ctx.getImageData(0, 0, c.width, c.height), p = src.data;
  const out = ctx.createImageData(c.width, c.height), o = out.data;
  const col = hexRgb(hex), W = c.width;
  const op = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < c.height && p[(y * W + x) * 4 + 3] > 0;
  for (let cy = 0; cy + cell <= c.height; cy += cell) {
    for (let cx = 0; cx + cell <= W; cx += cell) {
      let l = cell, r = -1, t = cell, b = -1;
      for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) if (op(cx + x, cy + y)) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
      if (r < 0) continue;
      const h = b - t + 1, w = r - l + 1;
      // 덮는 곳: 머리 위 절반 + 뒤통수 (그림은 오른쪽을 봄 → 왼쪽이 뒤)
      const inHood = (x: number, y: number) => y < t + h * 0.48 || x < l + w * 0.38;
      for (let y = Math.max(0, t - 3); y < cell; y++) {
        for (let x = Math.max(0, l - 3); x < Math.min(cell, r + 4); x++) {
          const X = cx + x, Y = cy + y, i = (Y * W + X) * 4;
          if (!inHood(x, y)) continue;
          if (op(X, Y)) {
            const v = p[i], k = v < 60 ? 0.35 : 0.75 + (v / 164) * 0.25;
            o[i] = col[0] * k; o[i + 1] = col[1] * k; o[i + 2] = col[2] * k; o[i + 3] = 255;
            continue;
          }
          // 바깥 두께: 머리에서 2px 안 → 색, 3px → 검은 테두리
          let d = 9;
          for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (op(X + dx, Y + dy) && cy + y + dy >= cy) d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy)));
          if (d > 3 || y > t + h * 0.8) continue;
          if (d <= 2) { o[i] = col[0]; o[i + 1] = col[1]; o[i + 2] = col[2]; } else { o[i] = o[i + 1] = o[i + 2] = 0; }
          o[i + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(out, 0, 0);
  return c;
}
