// 전직 뒤 노력형 스펙업 창 (메뉴 → 성장, 2026-12-01 뼈대, 그림은 코드로 그린 임시).
// 왼쪽 = 직업별 내면 그림 (단계만큼 자람), 오른쪽 = 단계 · 노력치 · 오른 능력치 · [성장] 버튼
import { GROWTH, GROWTH_DEFS } from '@shared/data/growth';
import { ADVANCE } from '@shared/data/advance';
import { growthBonus, growthNext } from '@shared/rules/growth';
import type { ActionResult } from '@shared/rules/progress';
import type { ClassId } from '@shared/data/classes';
import type { Session } from '../session/LocalSession';
import type { Hud } from '../hud/Hud';
import { el, esc } from './Dialog';
import { PanelWindow } from './PanelWindow';

/** 그림 캔버스 크기 (CSS 로 창 배율에 맞춤) */
const W = 230, H = 200;

export class GrowthWindow extends PanelWindow {
  private canvas = document.createElement('canvas');

  constructor(private session: Session, private hud: Hud) {
    super(GROWTH_DEFS[session.save.cls].name, 'groww', [], '');
    this.canvas.width = W * 2; this.canvas.height = H * 2;
    this.canvas.className = 'gw-art';
  }

  protected signature() {
    const s = this.session.save;
    return JSON.stringify([s.growth, s.flags[ADVANCE.flag] ?? 0]);
  }

  protected render() {
    const s = this.session.save, g = s.growth, line = Math.max(1, s.flags[ADVANCE.flag] ?? 1);
    this.body.innerHTML = '';
    const view = el('div', 'gw-view');
    view.appendChild(this.canvas);
    drawGrowth(this.canvas, s.cls, g.stage, GROWTH_DEFS[s.cls].colors[line - 1]);
    this.body.appendChild(view);

    const side = el('div', 'gw-side');
    const cost = growthNext(s), b = growthBonus(s);
    const row = (k: string, v: string) => side.appendChild(el('div', 'gw-row', `<span>${esc(k)}</span><b>${esc(v)}</b>`));
    row('단계', `${g.stage} / ${GROWTH.maxStage}`);
    row('노력치', g.pts.toLocaleString('ko-KR'));
    row('필요', cost === null ? '-' : cost.toLocaleString('ko-KR'));
    side.appendChild(el('div', 'gw-sep'));
    if (b.atk) row('공격력', `+${b.atk}`);
    if (b.hp) row('최대 HP', `+${b.hp}`);
    if (b.mp) row('최대 MP', `+${b.mp}`);
    if (b.crit) row('치명타', `+${b.crit}%`);
    const btn = el('button', 'gw-btn', '성장', () => this.result(this.session.act({ type: 'grow' }))) as HTMLButtonElement;
    btn.disabled = cost === null || g.pts < cost;
    side.appendChild(btn);
    this.body.appendChild(side);
  }

  private result(r: ActionResult) {
    if (!r.ok && r.msg) this.hud.toast(r.msg);
    this.refresh();
  }
}

/** 직업별 내면 그림. stage 0 ~ GROWTH.maxStage, color = 전직 갈래 색 */
function drawGrowth(c: HTMLCanvasElement, cls: ClassId, stage: number, color: string) {
  const g = c.getContext('2d')!;
  g.setTransform(2, 0, 0, 2, 0, 0);
  g.clearRect(0, 0, W, H);
  const t = stage / GROWTH.maxStage, cx = W / 2, cy = H / 2 + 6;
  // 뒤 빛
  const glow = g.createRadialGradient(cx, cy, 4, cx, cy, 40 + 50 * t);
  glow.addColorStop(0, hexA(color, 0.15 + 0.45 * t)); glow.addColorStop(1, hexA(color, 0));
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  if (cls === 'warrior') drawSeed(g, cx, cy, stage, color);
  else if (cls === 'mage') drawStone(g, cx, cy, stage, color);
  else drawBond(g, cx, cy, stage, color);
}

/** 검사: 마신 씨앗 → 불꽃 꽃잎이 단계만큼 피어남 */
function drawSeed(g: CanvasRenderingContext2D, cx: number, cy: number, stage: number, color: string) {
  const petals = stage, len = 26 + stage * 4;
  for (let i = 0; i < petals; i++) {
    const a = -Math.PI / 2 + (i - (petals - 1) / 2) * (Math.PI * 1.6 / Math.max(petals, 1)) / 1.2;
    g.save(); g.translate(cx, cy); g.rotate(a + Math.PI / 2);
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(-11, -len * 0.4, -5, -len * 0.8, 0, -len);
    g.bezierCurveTo(5, -len * 0.8, 11, -len * 0.4, 0, 0);
    g.fillStyle = hexA(color, 0.85); g.fill();
    g.strokeStyle = '#3a2010'; g.lineWidth = 1.2; g.stroke();
    g.restore();
  }
  // 씨앗
  g.beginPath(); g.ellipse(cx, cy, 9, 12, 0, 0, Math.PI * 2);
  g.fillStyle = '#2a1820'; g.fill(); g.strokeStyle = color; g.lineWidth = 2; g.stroke();
  g.fillStyle = hexA(color, 0.9); g.beginPath(); g.ellipse(cx - 2, cy - 3, 2.5, 4, 0, 0, Math.PI * 2); g.fill();
}

/** 마법사: 흩어진 파편이 붙을수록 마력석이 커짐 (남은 파편은 주위를 떠다님) */
function drawStone(g: CanvasRenderingContext2D, cx: number, cy: number, stage: number, color: string) {
  const r = 14 + stage * 4;
  const pts = [[0, -1.4], [0.8, -0.5], [0.7, 0.8], [0, 1.3], [-0.7, 0.8], [-0.8, -0.5]];
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, cx + x * r, cy + y * r)); g.closePath();
  g.fillStyle = hexA(color, 0.9); g.fill(); g.strokeStyle = '#2a2040'; g.lineWidth = 1.5; g.stroke();
  // 붙은 파편 이음선
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1;
  for (let i = 0; i < stage; i++) {
    const [x, y] = pts[i % pts.length];
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + x * r, cy + y * r); g.stroke();
  }
  // 남은 파편
  const left = GROWTH.maxStage - stage;
  for (let i = 0; i < left; i++) {
    const a = (i / Math.max(left, 1)) * Math.PI * 2, d = r * 1.4 + 22;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.7;
    g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 4, y); g.lineTo(x, y + 6); g.lineTo(x - 4, y); g.closePath();
    g.fillStyle = hexA(color, 0.45); g.fill(); g.strokeStyle = '#2a2040'; g.lineWidth = 1; g.stroke();
  }
}

/** 궁수: 나와 결속 대상(미정, 빛 덩어리)을 잇는 실이 단계만큼 늘어남 */
function drawBond(g: CanvasRenderingContext2D, cx: number, cy: number, stage: number, color: string) {
  const ax = cx - 60, bx = cx + 60;
  for (let i = 0; i < stage; i++) {
    const k = (i - (stage - 1) / 2) * 6;
    g.beginPath(); g.moveTo(ax, cy); g.quadraticCurveTo(cx, cy + k * 2.2, bx, cy);
    g.strokeStyle = hexA(color, 0.75); g.lineWidth = 1.5; g.stroke();
  }
  // 나
  g.beginPath(); g.arc(ax, cy, 14, 0, Math.PI * 2); g.fillStyle = '#675D50'; g.fill();
  g.strokeStyle = '#F3DEBA'; g.lineWidth = 2; g.stroke();
  // 결속 대상 (그림 미정)
  const r = 12 + stage * 1.5;
  const o = g.createRadialGradient(bx, cy, 2, bx, cy, r);
  o.addColorStop(0, '#ffffff'); o.addColorStop(1, hexA(color, 0.2 + 0.06 * stage));
  g.beginPath(); g.arc(bx, cy, r, 0, Math.PI * 2); g.fillStyle = o; g.fill();
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
