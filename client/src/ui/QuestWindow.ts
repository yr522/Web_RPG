// 퀘스트 창 (왼쪽 위 [퀘스트]). 게임을 멈추지 않는 떠 있는 창.
// 탭: 진행 중 / 수락 대기 / 완료. 왼쪽 = 챕터별 목록, 오른쪽 = 제목·관련 NPC·개요·목표·보상.
// 진행 중 탭은 아래 버튼으로 고정·해제 (고정한 퀘스트는 화면 왼쪽 맨 위에 항상 보임).
import { QUEST_PIN_MAX, classNpc, questChapter, questTitle, type QuestDef } from '@shared/data/quests';
import { itemDef } from '@shared/data/items';
import { MAPS } from '@shared/data/maps';
import { doneQuests, npcName, questLines, sortedActive } from '@shared/rules/quests';
import { offeredQuests } from '@shared/rules/story';
import type { Session } from '../session/LocalSession';
import type { Hud } from '../hud/Hud';
import { PIN_SVG } from '../hud/Hud';
import { PanelWindow } from './PanelWindow';
import { npcPortrait } from './NpcDialog';
import { el, esc } from './Dialog';

type Tab = 'active' | 'offer' | 'done';
const TABS: { id: Tab; label: string }[] = [
  { id: 'active', label: '진행 중' },
  { id: 'offer', label: '수락 대기' },
  { id: 'done', label: '완료' },
];

export class QuestWindow extends PanelWindow<Tab> {
  /** 탭마다 고른 퀘스트 */
  private picked: Record<Tab, string | null> = { active: null, offer: null, done: null };
  /** 접어 둔 챕터 (탭마다 따로) */
  private folded: Record<Tab, Set<string>> = { active: new Set(), offer: new Set(), done: new Set() };

  constructor(private session: Session, private hud: Hud) {
    super('퀘스트', 'qwin', TABS, 'active');
  }

  /** 탭별 목록 */
  private entries(tab: Tab): QuestDef[] {
    const s = this.session.save;
    if (tab === 'active') return sortedActive(s);
    if (tab === 'offer') return offeredQuests(s, this.session.nowMs());
    return doneQuests(s);
  }

  protected signature() {
    const s = this.session.save, list = this.entries(this.tab);
    return JSON.stringify([s.level, this.tab, this.picked[this.tab], [...this.folded[this.tab]], s.questPins, this.entries('active').length, this.entries('offer').length, list.map(q => [q.id, questLines(s, q, this.lineState())])]);
  }

  /** 조건 줄 상태: 완료 탭은 전부 다 함, 수락 대기 탭은 전부 0 */
  private lineState() { return this.tab === 'done' ? 'done' as const : this.tab === 'offer' ? 'none' as const : undefined; }

  protected render() {
    const list = this.entries(this.tab), tab = this.tab;
    if (!list.some(q => q.id === this.picked[tab])) this.picked[tab] = list[0]?.id ?? null;
    // 탭 이름 옆 개수 (완료는 없음)
    for (const b of this.tabsEl.children) {
      const id = (b as HTMLElement).dataset.tab as Tab, n = id === 'done' ? 0 : this.entries(id).length;
      b.textContent = `${TABS.find(t => t.id === id)!.label}${n ? ` ${n}` : ''}`;
    }
    const scroll = this.body.querySelector('.qw-list')?.scrollTop ?? 0;
    this.body.innerHTML = '';
    const left = this.listEl(list);
    this.body.append(left, this.detail(list));
    left.scrollTop = scroll;
  }

  /** 같은 챕터 퀘스트는 묶음 (챕터 줄을 누르면 접고 펼침). 묶음 자리 = 그 챕터 퀘스트가 처음 나오는 자리 */
  private listEl(list: QuestDef[]) {
    const box = el('div', 'qw-list'), tab = this.tab;
    const shown = new Set<string>();
    const anyChapter = list.some(q => questChapter(q));
    let etc = false;
    // 챕터 없는 것은 뒤에 모음
    for (const q0 of [...list.filter(q => questChapter(q)), ...list.filter(q => !questChapter(q))]) {
      const ch = questChapter(q0);
      if (ch && shown.has(ch.id)) continue;
      if (ch) {
        shown.add(ch.id);
        const group = list.filter(o => questChapter(o)?.id === ch.id), open = !this.folded[tab].has(ch.id);
        box.appendChild(el('div', `qw-chapter ui-head${open ? ' open' : ''}`, `<span>${esc(ch.name)}</span><b>${open ? '' : group.length}</b>`,
          () => { if (open) this.folded[tab].add(ch.id); else this.folded[tab].delete(ch.id); this.refresh(); }));
        if (open) for (const q of group) box.appendChild(this.listItem(q));
      } else {
        if (anyChapter && !etc) { etc = true; box.appendChild(el('div', 'ui-head', '<span>그 밖</span>')); }
        box.appendChild(this.listItem(q0));
      }
    }
    return box;
  }

  private listItem(q: QuestDef) {
    const s = this.session.save, tab = this.tab;
    const pinned = tab === 'active' && s.questPins.includes(q.id);
    const kind = [q.main ? '메인' : '서브', q.where ? MAPS[q.where].name : ''].filter(Boolean).join(' · ');
    return el('div', `qw-item${q.main ? ' main' : ''}${q.id === this.picked[tab] ? ' on' : ''}`,
      `<span class="qw-name">${esc(questTitle(q))}</span><span class="qw-kind">${esc(kind)}</span>${pinned ? `<i class="qw-pinned">${PIN_SVG}</i>` : ''}`,
      () => { this.picked[tab] = q.id; this.refresh(); });
  }

  private detail(list: QuestDef[]) {
    const s = this.session.save, tab = this.tab, box = el('div', 'qw-detail');
    const q = list.find(o => o.id === this.picked[tab]);
    if (!q) return box;
    box.appendChild(el('div', 'qw-title', `<b>${esc(questTitle(q))}</b>${q.main ? '<span class="stamp">메인</span>' : ''}`));
    const who = el('div', 'qw-who');
    const giver = classNpc(q.giver, s.cls), name = npcName(s, q.giver), pic = npcPortrait(giver, s.cls);
    const face = el('div', 'qw-face', pic ? `<img src="${pic}" alt=""><span>${esc(name)}</span>` : `<span>${esc(name)}</span>`);
    if (!pic) face.classList.add('none');
    who.append(face, el('p', '', esc(q.desc)));
    box.appendChild(who);
    box.appendChild(el('h5', 'ui-head', '<span>목표</span>'));
    for (const l of questLines(s, q, this.lineState())) {
      // "이름 1/3" → 개수는 오른쪽에
      const m = /^(.*?)\s+(\d+\/\d+)$/.exec(l.text);
      box.appendChild(el('div', `qw-goal${l.done ? ' done' : ''}`, `<span>${l.done ? '■' : '□'} ${esc(m ? m[1] : l.text)}</span>${m ? `<b>${m[2]}</b>` : ''}`));
    }
    const r = q.reward, exp = typeof r.exp === 'function' ? r.exp(s.level) : r.exp ?? 0;
    const chips = [
      ...(exp ? [`EXP ${exp}`] : []), ...(r.gold ? [`${r.gold} G`] : []),
      ...(r.items ?? []).map(it => `${itemDef(it.id)?.name ?? it.id} ×${it.n}`),
    ];
    if (chips.length) {
      box.appendChild(el('h5', 'ui-head', '<span>보상</span>'));
      box.appendChild(el('div', 'qw-rewards', chips.map(c => `<span>${esc(c)}</span>`).join('')));
    }
    if (tab === 'active') {
      const pin = s.questPins.includes(q.id);
      const b = el('button', 'qw-pin-btn', pin ? '고정 해제' : '고정', () => {
        const res = this.session.act({ type: 'questPin', id: q.id });
        if (!res.ok && res.msg) this.hud.toast(res.msg);
        this.refresh();
      }) as HTMLButtonElement;
      b.disabled = !pin && s.questPins.length >= QUEST_PIN_MAX;
      box.appendChild(b);
    }
    return box;
  }
}
