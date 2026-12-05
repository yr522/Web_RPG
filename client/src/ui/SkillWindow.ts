// 스킬 창 (왼쪽 위 [스킬], K). 게임을 멈추지 않는 떠 있는 창.
// 왼쪽 = 스킬 트리(줄 = 열리는 레벨, 칸 = 기본 · 2라인 · 3라인 · 패시브), 오른쪽 = 고른 스킬 설명 · 원소 · 키 등록 · 강화.
// 키 등록: 키를 누르면 고른 스킬이 들어감. 트리에서 끌어다 놓기, 키끼리 끌어서 바꾸기,
// 키 우클릭(모바일 두 번 터치) = 빼기 (화면 아래 고정 스킬 칸은 끌기 안 됨)
import { CLASSES, MAX_SKILL_LEVEL, SKILLS, SLOT_KEYS, UNLOCK_LEVELS, skillTree, type ClassId, type SlotKey } from '@shared/data/classes';
import { SKILL_DESC } from '@shared/data/skillDesc';
import { isJobZ } from '@shared/data/job';
import { jobOf } from '@shared/rules/job';
import { ELEMENTS } from '@shared/data/elements';
import { canLevel, learned, skillLevel } from '@shared/rules/progress';
import type { ActionResult } from '@shared/rules/progress';
import type { Session } from '../session/LocalSession';
import type { Hud } from '../hud/Hud';
import { PanelWindow } from './PanelWindow';
import { el, esc } from './Dialog';
import { skillIconUrl } from './icons';

/** 이만큼(px) 움직이면 끌기 시작 */
const DRAG_START = 6;
/** 두 번 터치 인정 시간 (ms) */
const DOUBLE_TAP = 350;
const COLS = ['기본', '2라인', '3라인', '패시브'];
const DEPT: Record<ClassId, string> = { warrior: '검술과', mage: '마법학과', archer: '궁술과' };
/** 스킬 레벨이 올라도 피해가 안 느는 스킬 */
const NO_DAMAGE = ['haebang', 'el_shift'];

type DragSrc = { skill: string } | { key: SlotKey };

export class SkillWindow extends PanelWindow {
  /** 오른쪽에 보여 줄 스킬 */
  private picked = '';
  /** 전직 스킬 장을 보는 중 */
  private jobTab = false;
  /** 모바일 두 번 터치 (키 칸) */
  private lastTap = { key: '', t: 0 };
  /** 마지막으로 누른 포인터 종류 (모바일 길게 누르기가 우클릭으로 처리되지 않게) */
  private lastPointer = 'mouse';
  private drag: { pid: number; src: DragSrc; x: number; y: number; on: boolean; ghost: HTMLElement | null } | null = null;

  constructor(private session: Session, private hud: Hud) {
    super('스킬<small>K</small>', 'skw', [], '');
    addEventListener('pointermove', e => this.dragMove(e));
    addEventListener('pointerup', e => this.dragEnd(e));
    addEventListener('pointercancel', e => { if (this.drag?.pid === e.pointerId) this.dragCancel(); });
  }

  override close() { this.dragCancel(); super.close(); }
  /** 끄는 중에는 다시 그리지 않음 */
  override update() { if (!this.drag?.on) super.update(); }

  protected signature() {
    const s = this.session.save;
    return JSON.stringify([s.cls, s.level, s.learned, s.skillLevels, s.skillPts, s.skillKeys, this.picked, this.jobTab, jobOf(s)?.name]);
  }

  protected render() {
    const s = this.session.save, job = jobOf(s);
    if (!job) this.jobTab = false;
    const ids = this.jobTab && job ? job.skills : skillTree(s.cls).map(c => c.id);
    if (!ids.includes(this.picked)) this.picked = ids.find(id => learned(s, id)) ?? ids[0];
    this.body.innerHTML = '';
    this.body.append(this.jobTab ? this.jobTree() : this.tree(), this.detail());
  }

  /** 스킬 트리 */
  private tree() {
    const s = this.session.save, cls = CLASSES[s.cls], cells = skillTree(s.cls);
    const box = el('div', 'skw-left');
    box.appendChild(this.head());
    const tree = el('div', 'skw-tree');
    tree.appendChild(el('span', ''));
    for (const c of COLS) tree.appendChild(el('span', 'skw-col', c));
    cls.skills.forEach((_, i) => {
      tree.appendChild(el('span', `skw-lv${s.level >= UNLOCK_LEVELS[i] ? ' open' : ''}`, `Lv ${UNLOCK_LEVELS[i]}`));
      for (let c = 0; c < COLS.length; c++) {
        const cell = cells.find(o => o.row === i && o.col === c);
        const slot = el('div', `skw-slot c${c}${c === 0 && i > 0 ? ' link' : ''}`);
        if (cell) slot.appendChild(this.node(cell.id, c === COLS.length - 1));
        tree.appendChild(slot);
      }
    });
    box.appendChild(tree);
    return box;
  }

  /** 트리 위 제목. 전직했으면 눌러서 장 바꾸기 */
  private head() {
    const s = this.session.save;
    const head = el('h5', 'ui-head', `<span>${DEPT[s.cls]}</span><b>SP ${s.skillPts}</b>`);
    const jd = jobOf(s);
    if (!jd) return head;
    const first = head.querySelector('span')!;
    const tabs = el('span', 'skw-tabs');
    for (const [name, job] of [[DEPT[s.cls], false], [jd.name, true]] as const) {
      tabs.appendChild(el('button', this.jobTab === job ? 'on' : '', esc(name), () => { this.jobTab = job; this.refresh(); }));
    }
    first.replaceWith(tabs);
    return head;
  }

  /** 전직 스킬 장: 줄 = 배우는 레벨, 패시브는 오른쪽 칸 */
  private jobTree() {
    const s = this.session.save, box = el('div', 'skw-left');
    box.appendChild(this.head());
    const tree = el('div', 'skw-tree');
    for (let i = 0; i < 5; i++) tree.appendChild(el('span', ''));
    for (const [lv, ids] of jobOf(s)?.layout ?? []) {
      tree.appendChild(el('span', `skw-lv${s.level >= lv ? ' open' : ''}`, `Lv ${lv}`));
      ids.forEach((id, c) => {
        const slot = el('div', `skw-slot c${c}`);
        if (id) slot.appendChild(this.node(id, SKILLS[id].passive === true));
        tree.appendChild(slot);
      });
    }
    box.appendChild(tree);
    return box;
  }

  /** 스킬 칸 하나: 아이콘(있으면) 또는 이름 + 아래 레벨. 아래 줄 색 = 배운 원소 */
  private node(id: string, passive: boolean) {
    const s = this.session.save, sk = SKILLS[id], on = learned(s, id);
    const lv = on ? skillLevel(s, id) : 0;
    const badge = sk.fixed ? '' : `<span class="skw-badge">${lv}/${MAX_SKILL_LEVEL}</span>`;
    const ico = skillIconUrl(id);
    const body = ico
      ? `<img class="skw-ico" src="${ico}" alt="${esc(sk.name)}" draggable="false">${badge}`
      : `<span class="skw-name">${esc(sk.short ?? sk.name)}</span>${badge}`;
    const cell = el('div', `skw-node${on ? '' : ' off'}${passive ? ' passive' : ''}${ico ? ' has-ico' : ''}${id === this.picked ? ' on' : ''}`, body);
    cell.title = sk.name;
    cell.style.setProperty('--ec', this.color(id));
    cell.addEventListener('click', () => { this.picked = id; this.refresh(); });
    if (on && !sk.passive && !isJobZ(id)) this.bindSkillDrag(cell, { skill: id });
    return cell;
  }

  /** 고른 스킬 */
  private detail() {
    const s = this.session.save, id = this.picked, sk = SKILLS[id], on = learned(s, id);
    const lv = on ? skillLevel(s, id) : 0, mine = on ? s.learned[id] : null;
    const box = el('div', 'skw-detail');
    const names = sk.elements.map(e => ELEMENTS[e].name);
    const ico = skillIconUrl(id);
    const head = el('div', 'skw-detail-head');
    if (ico) { const img = document.createElement('img'); img.className = 'skw-detail-ico'; img.src = ico; img.alt = ''; img.draggable = false; head.appendChild(img); }
    const titleWrap = el('div', 'skw-detail-titles');
    titleWrap.appendChild(el('div', 'skw-title', esc(sk.name)));
    titleWrap.appendChild(el('div', 'skw-sub', sk.fixed ? '패시브' : `Lv ${lv} / ${MAX_SKILL_LEVEL}${sk.passive ? ' · 패시브' : ''}`));
    head.appendChild(titleWrap);
    box.appendChild(head);
    if (!sk.passive) {
      const next = lv < MAX_SKILL_LEVEL && !NO_DAMAGE.includes(id) ? `<span class="skw-next">다음 Lv <b>+10%</b></span>` : '';
      box.appendChild(el('div', 'skw-nums', `<span>MP <b>${sk.mp}</b></span><span>재사용 <b>${sk.cd ? `${sk.cd}초` : '없음'}</b></span>${next}`));
    }
    box.appendChild(el('p', 'skw-desc', esc(SKILL_DESC[id] ?? '')));
    if (names.length) {
      box.appendChild(el('h5', 'ui-head', '<span>원소</span>'));
      const chips = el('div', 'skw-elems');
      for (const e of sk.elements) {
        const chip = el('span', mine === e ? 'on' : '', ELEMENTS[e].name);
        chip.style.setProperty('--ec', ELEMENTS[e].color);
        chips.appendChild(chip);
      }
      box.appendChild(chips);
    }
    if (!sk.passive && !isJobZ(id)) {
      box.appendChild(el('h5', 'ui-head', '<span>키 등록</span>'));
      box.appendChild(this.keys());
    }
    if (on && canLevel(s, id) && s.skillPts > 0 && lv < MAX_SKILL_LEVEL) {
      box.appendChild(el('button', 'skw-up', '강화 · SP 1', () => this.result(this.session.act({ type: 'skillUp', skill: id }))));
    }
    return box;
  }

  private keys() {
    const s = this.session.save, grid = el('div', 'skw-keys');
    for (const k of SLOT_KEYS) {
      const id = s.skillKeys[k];
      const cell = el('div', 'skw-key' + (id === this.picked ? ' mine' : ''), `<b>${k}</b>`);
      cell.dataset.key = k;
      cell.addEventListener('pointerdown', e => { this.lastPointer = e.pointerType; });
      // 키를 누르면 고른 스킬 등록 (이미 그 스킬이면 아무 일 없음)
      cell.addEventListener('click', () => {
        const cur = this.session.save;
        if (learned(cur, this.picked) && !SKILLS[this.picked].passive && cur.skillKeys[k] !== this.picked) {
          this.result(this.session.act({ type: 'bindSkill', key: k, skill: this.picked }));
        }
      });
      if (id) {
        const sk = SKILLS[id];
        cell.appendChild(el('span', learned(s, id) ? '' : 'off', esc(sk.short ?? sk.name)));
        this.bindSkillDrag(cell, { key: k });
        // 키에서 빼기: PC 우클릭, 모바일 두 번 터치
        const unbind = () => this.result(this.session.act({ type: 'unbindKey', key: k }));
        cell.addEventListener('contextmenu', e => { e.preventDefault(); if (this.lastPointer === 'mouse') unbind(); });
        cell.addEventListener('pointerup', e => {
          if (e.pointerType === 'mouse' || this.drag?.on) return;
          const now = performance.now();
          if (this.lastTap.key === k && now - this.lastTap.t < DOUBLE_TAP) { this.lastTap = { key: '', t: 0 }; unbind(); }
          else this.lastTap = { key: k, t: now };
        });
      }
      grid.appendChild(cell);
    }
    return grid;
  }

  /** 배운 원소 색 (안 배움·무속성은 투명) */
  private color(id: string) {
    const s = this.session.save, e = learned(s, id) ? s.learned[id] : null;
    return e ? ELEMENTS[e].color : 'transparent';
  }

  // ---------- 끌어다 놓기 (스킬 → 키, 키 → 키) ----------
  private bindSkillDrag(cell: HTMLElement, src: DragSrc) {
    cell.classList.add('drag');
    cell.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.dragCancel();
      this.drag = { pid: e.pointerId, src, x: e.clientX, y: e.clientY, on: false, ghost: null };
    });
  }

  private dragMove(e: PointerEvent) {
    const d = this.drag;
    if (!d || d.pid !== e.pointerId) return;
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_START) return;
      // 패시브를 보고 있으면 키 칸이 없으니 끄는 스킬로 바꿔서 보여 줌
      const id = 'skill' in d.src ? d.src.skill : this.session.save.skillKeys[d.src.key]!;
      if (this.picked !== id) { this.picked = id; this.refresh(); }
      d.on = true;
      const sk = SKILLS[id], ico = skillIconUrl(id);
      d.ghost = el('div', `skw-ghost${ico ? ' has-ico' : ''}`, ico ? `<img class="skw-ico" src="${ico}" alt="" draggable="false">` : esc(sk.short ?? sk.name));
      d.ghost.style.setProperty('--ec', this.color(id));
      d.ghost.style.setProperty('--s', getComputedStyle(this.root).getPropertyValue('--s'));
      document.body.appendChild(d.ghost);
    }
    e.preventDefault();
    d.ghost!.style.left = `${e.clientX}px`;
    d.ghost!.style.top = `${e.clientY}px`;
    const t = this.dropTarget(e);
    for (const c of this.body.querySelectorAll('.drop')) if (c !== t) c.classList.remove('drop');
    t?.classList.add('drop');
  }

  private dragEnd(e: PointerEvent) {
    const d = this.drag;
    if (!d || d.pid !== e.pointerId) return;
    if (!d.on) { this.drag = null; return; }
    const t = this.dropTarget(e);
    this.dragCancel();
    // 끌기 직후의 터치는 두 번 터치로 치지 않음
    this.lastTap = { key: '', t: 0 };
    const key = t?.dataset.key as SlotKey | undefined;
    if (!key) return;
    if ('skill' in d.src) this.result(this.session.act({ type: 'bindSkill', key, skill: d.src.skill }));
    else if (d.src.key !== key) this.result(this.session.act({ type: 'swapKeys', from: d.src.key, to: key }));
  }

  private dragCancel() {
    this.drag?.ghost?.remove();
    this.drag = null;
    for (const c of this.body.querySelectorAll('.drop')) c.classList.remove('drop');
  }

  private dropTarget(e: PointerEvent): HTMLElement | null {
    const hit = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    return hit?.closest<HTMLElement>('.skw-key') ?? null;
  }

  private result(r: ActionResult) {
    if (r.banner) this.hud.showBanner(r.banner, '#c8b8ff');
    else if (!r.ok && r.msg) this.hud.toast(r.msg);
    this.refresh();
  }
}
