import type Phaser from 'phaser';
import { GROUND_Y } from '@shared/data/maps';

type Graphics = Phaser.GameObjects.Graphics;
const LEAVES = [0xb2452d, 0xd25b30, 0xe47b35, 0xec9e49];
const ORCHARD_LEAVES = [0x677748, 0x8a8145, 0xa19a55, 0xb6ae68];
const SKY = [0x927271, 0xaa8077, 0xc59279, 0xdba480, 0xefb984];

export function drawMapleTree(g: Graphics, x: number, y: number, scale: number, persimmon?: { ripe: boolean }) {
  const px = (n: number) => x + n * scale;
  const py = (n: number) => y + n * scale;
  g.lineStyle(9 * scale, 0x58332b).lineBetween(px(-6), y, px(2), py(-86));
  g.lineStyle(5 * scale, 0x644031).lineBetween(px(-1), py(-36), px(-27), py(-75));
  g.lineBetween(px(0), py(-52), px(25), py(-82));
  for (const [dx, dy, r, color] of [[-24, -79, 22, 0], [22, -86, 28, 1], [0, -104, 31, 2], [-18, -105, 16, 1], [17, -114, 15, 3]]) {
    g.fillStyle((persimmon ? ORCHARD_LEAVES : LEAVES)[color]);
    g.fillEllipse(px(dx), py(dy), r * 2 * scale, r * 1.45 * scale);
  }
  if (!persimmon?.ripe) return;
  for (const [dx, dy] of [[-31, -82], [-15, -95], [9, -91], [30, -87], [13, -110]]) {
    g.fillStyle(0x844327).fillCircle(px(dx), py(dy), 6 * scale);
    g.fillStyle(0xf39535).fillCircle(px(dx - 1), py(dy - 1), 4.5 * scale);
  }
}

export function drawMapleBackdrop(g: Graphics, width: number) {
  g.fillStyle(SKY[0]).fillRect(0, -900, width, GROUND_Y + 900);
  for (let i = 1; i < SKY.length; i++) {
    const y = i * 86 - 45;
    g.fillStyle(SKY[i]).fillRect(0, y, width, GROUND_Y - y);
  }
  g.fillStyle(0xffd2a1, 0.72).fillCircle(width * 0.73, 118, 55);
  for (const [layer, color, base, height] of [[0, 0xb38577, 365, 220], [1, 0x996457, 414, 176], [2, 0x774d44, 464, 130]]) {
    const points = [{ x: 0, y: GROUND_Y }];
    for (let x = 0; x <= width + 60; x += 60) {
      const ridge = 0.5 + 0.29 * Math.sin(x / 170 + layer * 2) + 0.19 * Math.cos(x / 53 - layer);
      points.push({ x, y: base - ridge * height });
    }
    points.push({ x: width + 60, y: GROUND_Y });
    g.fillStyle(color).fillPoints(points, true);
  }
  for (let i = 0; i < 16; i++) {
    const x = i * 117 + 25;
    drawMapleTree(g, x, GROUND_Y + 5, 0.45 + 0.24 * (1 + Math.sin(i * 2.1)));
  }
}

/** 장일도 거점의 기와 지붕과 마루 */
export function drawRidgeShelter(g: Graphics, x: number, y: number) {
  g.fillStyle(0x492d26).fillRect(x - 76, y - 9, 152, 9);
  for (const dx of [-62, 62]) {
    g.fillStyle(0x7a3b2e).fillRect(x + dx - 5, y - 77, 10, 68);
    g.fillStyle(0xa37c64).fillRect(x + dx - 9, y - 12, 18, 8);
  }
  g.fillStyle(0x312a31).fillPoints([
    { x: x - 100, y: y - 80 }, { x: x - 65, y: y - 92 }, { x: x - 35, y: y - 119 },
    { x: x + 35, y: y - 119 }, { x: x + 65, y: y - 92 }, { x: x + 100, y: y - 80 },
    { x: x + 65, y: y - 74 }, { x: x - 65, y: y - 74 },
  ], true);
  g.lineStyle(3, 0x87625d).lineBetween(x - 34, y - 119, x + 34, y - 119);
}
