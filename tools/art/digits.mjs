// 데미지 숫자 원본(마젠타 배경, 윗줄 12345 · 아랫줄 67890) → 숫자별 투명 PNG 0.png ~ 9.png (높이 통일)
//   node tools/art/digits.mjs tools/art/damage_digits_source.png assets/img/font/damage
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const HEIGHT = 64; // 저장 높이 (px)
const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('사용법: digits.mjs <원본.png> <저장 폴더>'); process.exit(1); }

const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
// 마젠타 빼기. 외곽선(검정)과 섞인 가장자리는 섞인 만큼 반투명한 검정으로
for (let i = 0; i < data.length; i += 4) {
  const m = Math.min(data[i], data[i + 2]) - data[i + 1];
  if (m <= 20) continue;
  data[i] = data[i + 1] = data[i + 2] = 0;
  data[i + 3] = m >= 200 ? 0 : 255 - m;
}
const ink = (x, y) => data[(y * W + x) * 4 + 3] > 128;
// 잉크가 있는 구간 [시작, 끝] 목록
function runs(n, has) {
  const list = [];
  for (let i = 0, from = -1; i <= n; i++) {
    const on = i < n && has(i);
    if (on && from < 0) from = i;
    if (!on && from >= 0) { if (i - from > 8) list.push([from, i - 1]); from = -1; }
  }
  return list;
}
const any = (n, f) => { for (let i = 0; i < n; i++) if (f(i)) return true; return false; };
const rows = runs(H, y => any(W, x => ink(x, y)));
const boxes = rows.flatMap(([y0, y1]) => runs(W, x => any(y1 - y0 + 1, k => ink(x, y0 + k))).map(([x0, x1]) => ({ x0, x1, y0, y1 })));
if (boxes.length !== 10) { console.error(`숫자 10개가 아니라 ${boxes.length}개를 찾음`); process.exit(1); }

const full = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
mkdirSync(out, { recursive: true });
for (const [i, b] of boxes.entries()) {
  // 숫자마다 위아래를 다시 재서 높이를 똑같이 맞춤
  const w = b.x1 - b.x0 + 1;
  const inkRows = runs(b.y1 - b.y0 + 1, k => any(w, x => ink(b.x0 + x, b.y0 + k)));
  const top = b.y0 + inkRows[0][0], h = inkRows.at(-1)[1] - inkRows[0][0] + 1;
  const cut = await sharp(full).extract({ left: b.x0, top, width: w, height: h }).png().toBuffer();
  const file = join(out, `${'1234567890'[i]}.png`);
  const r = await sharp(cut).resize({ height: HEIGHT }).png().toFile(file);
  console.log(`${file} ${r.width}x${r.height}`);
}
