// 보스 창 (왼쪽 위 [보스]). 왼쪽 = 보스 목록(잡은 적 있으면 「토벌」 도장), 오른쪽 = 그림 · 권장 레벨 · 난이도 · 입장.
// 아직 안 열린 보스는 이름만 보이고 못 고름. 보스 방 앞 포탈의 난이도 고르기는 NpcDialog.openDifficulty.
import { BOSSES, DIFFICULTIES, bossDifficulties, type BossEntry, type Difficulty } from '@shared/data/bosses';
import { MONSTERS, type MonsterId } from '@shared/data/monsters';
import { MAPS } from '@shared/data/maps';
import { checkCond } from '@shared/rules/story';
import type { Session } from '../session/LocalSession';
import { PanelWindow } from './PanelWindow';
import { el, esc } from './Dialog';
import golemArt from '../../../assets/img/ui/boss_golem.png';
import corvusArt from '../../../assets/img/portrait/corvus_after.png';
import canyonBg from '../../../assets/img/bg/canyon_outpost.png';
import golemBg from '../../../assets/img/bg/golem_room.png';
import reservoirBg from '../../../assets/img/bg/sluice_reservoir.png';

/** 보스마다: 목록 작은 그림(자르는 자리), 큰 그림 배경, 앞에 세울 그림 */
const ART: Record<string, { thumb: string; pos: string; bg: string; figure?: string }> = {
  golem: { thumb: golemArt, pos: 'center', bg: golemBg, figure: golemArt },
  graven: { thumb: canyonBg, pos: '68% 30%', bg: canyonBg },
  true_corvus: { thumb: corvusArt, pos: 'center 8%', bg: reservoirBg, figure: corvusArt },
};

export class BossWindow extends PanelWindow {
  private picked = '';
  private diff: Difficulty | null = null;

  constructor(private session: Session) {
    super('보스', 'bwin', [], '');
  }

  private unlocked(b: BossEntry) { return checkCond(this.session.save, b.unlock); }
  private openDiff(b: BossEntry, d: Difficulty) { const need = b.open[d]; return !need || checkCond(this.session.save, need); }

  protected signature() {
    const s = this.session.save;
    return JSON.stringify([this.picked, this.diff, BOSSES.map(b => [this.unlocked(b), (s.mobKills[b.id] ?? 0) > 0, bossDifficulties(b.id).map(d => this.openDiff(b, d))])]);
  }

  protected render() {
    const s = this.session.save;
    let b = BOSSES.find(o => o.id === this.picked && this.unlocked(o)) ?? BOSSES.find(o => this.unlocked(o));
    this.picked = b?.id ?? '';
    this.body.innerHTML = '';
    const list = el('div', 'bw-list');
    for (const o of BOSSES) {
      const open = this.unlocked(o), art = ART[o.id];
      const item = el('button', `bw-item${o.id === this.picked ? ' on' : ''}`, '', () => { this.picked = o.id; this.diff = null; this.refresh(); }) as HTMLButtonElement;
      item.disabled = !open;
      const thumb = el('div', 'bw-thumb');
      if (open && art) { thumb.style.backgroundImage = `url("${art.thumb}")`; thumb.style.backgroundPosition = art.pos; }
      item.append(thumb, el('div', 'bw-info', `<b>${esc(o.name)}</b><span>권장 Lv ${MONSTERS[o.id as MonsterId].level}</span>`));
      if ((s.mobKills[o.id] ?? 0) > 0) item.appendChild(el('span', 'stamp', '토벌'));
      list.appendChild(item);
    }
    const main = el('div', 'bw-main');
    this.body.append(list, main);
    if (!b) return;
    const art = ART[b.id], banner = el('div', 'bw-banner');
    if (art) banner.style.backgroundImage = `url("${art.bg}")`;
    if (art?.figure) {
      const img = el('img', 'bw-figure') as HTMLImageElement;
      img.src = art.figure;
      img.draggable = false;
      banner.appendChild(img);
    }
    banner.appendChild(el('div', 'bw-name', `<b>${esc(b.name)}</b><span>권장 Lv ${MONSTERS[b.id as MonsterId].level}${MAPS[b.room].name === '???' ? '' : ` · ${esc(MAPS[b.room].name)}`}</span>`));
    main.appendChild(banner);

    const diffs = bossDifficulties(b.id);
    if (!this.diff || !diffs.includes(this.diff) || !this.openDiff(b, this.diff)) this.diff = diffs.find(d => this.openDiff(b!, d)) ?? null;
    const row = el('div', 'bw-diffs');
    for (const d of diffs) {
      const btn = el('button', d === this.diff ? 'on' : '', DIFFICULTIES[d].name, () => { this.diff = d; this.refresh(); }) as HTMLButtonElement;
      btn.disabled = !this.openDiff(b, d);
      row.appendChild(btn);
    }
    const boss = b.id;
    const go = el('button', 'bw-go', '입장', () => { if (this.diff && this.session.enterBoss(boss, this.diff)) this.close(); }) as HTMLButtonElement;
    go.disabled = !this.diff;
    main.append(row, go);
  }
}
