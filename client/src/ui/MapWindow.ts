// 지도 창 (M): 지역 탭 4개 + 도형 지도 (맵 = 점, 포탈 = 선). 지금 있는 맵은 깜빡이는 표시.
// 다른 지역으로 나가는 문은 점선 끝의 이름표를 누르면 그 지역으로 넘어감
import { MAPS } from '@shared/data/maps';
import { MAP_H, MAP_REGIONS, MAP_W, findMapNode, regionLinks, type MapRegion } from '@shared/data/worldmap';
import type { Session } from '../session/LocalSession';
import { esc } from './Dialog';
import { PanelWindow } from './PanelWindow';

export class MapWindow extends PanelWindow {
  constructor(private session: Session) {
    super('지도<small>M</small>', 'wmap', MAP_REGIONS.map(r => ({ id: r.id, label: r.name })), MAP_REGIONS[0].id);
    this.body.addEventListener('click', e => {
      const go = (e.target as HTMLElement).closest<SVGElement>('[data-region]');
      if (go?.dataset.region) { this.tab = go.dataset.region; this.refresh(); }
    });
  }

  /** 열 때는 지금 있는 맵의 지역으로 */
  open() {
    const here = findMapNode(this.session.world.mapId);
    if (here) this.tab = here.region.id;
    super.open();
  }

  protected signature() { return `${this.tab}|${this.session.world.mapId}`; }

  protected render() {
    const region = MAP_REGIONS.find(r => r.id === this.tab) ?? MAP_REGIONS[0];
    this.body.innerHTML = this.svg(region);
  }

  private svg(region: MapRegion) {
    const pos = new Map(region.nodes.map(n => [n.id as string, n]));
    const { edges, exits } = regionLinks(region);
    const here = findMapNode(this.session.world.mapId);
    let g = '';
    // 길: 굵은 선 위에 밝은 선
    for (const [a, b] of edges) {
      const p = pos.get(a)!, q = pos.get(b)!;
      g += `<line class="wm-road" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`;
    }
    for (const [a, b] of edges) {
      const p = pos.get(a)!, q = pos.get(b)!;
      g += `<line class="wm-road in" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`;
    }
    // 다른 지역으로 가는 문 (바깥쪽으로 점선 + 이름표)
    const taken = new Map<string, number[]>();
    for (const ex of exits) {
      const n = pos.get(ex.from)!, dest = findMapNode(ex.to)!;
      const label = `${MAPS[dest.node.id].name} ▸`;
      const labelWidth = Math.max(124, label.length * 15 + 16);
      const margin = labelWidth / 2 + 8;
      const distance = Math.max(100, labelWidth / 2 + 28);
      // 이웃 점·먼저 낸 문과 가장 안 겹치는 방향 (16방향 중). 화면 안에 들어오는 쪽만
      const used = [...edges.filter(e => e.includes(n.id)).map(e => { const m = pos.get(e[0] === n.id ? e[1] : e[0])!; return Math.atan2(m.y - n.y, m.x - n.x); }), ...(taken.get(ex.from) ?? [])];
      let ang = 0, best = -1;
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const px = n.x + Math.cos(t) * distance, py = n.y + Math.sin(t) * distance;
        if (px < margin || px > MAP_W - margin || py < 30 || py > MAP_H - 30) continue;
        const sc = Math.min(Math.PI, ...used.map(u => Math.abs(Math.atan2(Math.sin(t - u), Math.cos(t - u)))));
        if (sc > best) { best = sc; ang = t; }
      }
      taken.set(ex.from, [...(taken.get(ex.from) ?? []), ang]);
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const ex2 = Math.max(margin, Math.min(MAP_W - margin, n.x + dx * distance)), ey2 = Math.max(30, Math.min(MAP_H - 30, n.y + dy * distance));
      g += `<line class="wm-exit" x1="${n.x}" y1="${n.y}" x2="${ex2}" y2="${ey2}"/>`
        + `<g class="wm-go" data-region="${dest.region.id}"><title>${esc(dest.region.name)}</title>`
        + `<rect x="${ex2 - labelWidth / 2}" y="${ey2 - 15}" width="${labelWidth}" height="30" rx="8"/><text x="${ex2}" y="${ey2 + 6}" text-anchor="middle">${esc(label)}</text></g>`;
    }
    for (const n of region.nodes) {
      const me = here?.node.id === n.id;
      g += `<g class="wm-node ${n.kind}${me ? ' me' : ''}"><title>${esc(MAPS[n.id].name)}</title>`
        + (me ? `<circle class="wm-ring" cx="${n.x}" cy="${n.y}" r="14"/>` : '')
        + `<circle class="wm-dot" cx="${n.x}" cy="${n.y}" r="${n.kind === 'town' ? 15 : 11}"/>`
        + `<text x="${n.x}" y="${n.y + 36}" text-anchor="middle">${esc(MAPS[n.id].name)}</text></g>`;
    }
    return `<svg class="wm-svg" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="xMidYMid meet">${g}</svg>`;
  }
}
