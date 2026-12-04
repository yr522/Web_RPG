// 캐릭터 창 (C). 게임을 멈추지 않는 떠 있는 창.
// 3칸 (UI 「신입생 등록부」 2026-12-04): 왼쪽 = 그림·이름·경험치·칭호·처치, 가운데 = 올리는 것(능력치·부스탯), 오른쪽 = 전투 수치.
// 장비 칸은 장비창(U)에만 있음. 이름에 마우스를 올리면 설명.
import { CLASSES, expNeed, type ClassId, type StatId } from '@shared/data/classes';
import { SUB, SUB_STATS, SUB_STAT_IDS, subCost } from '@shared/data/substats';
import { achievementDef } from '@shared/data/achievements';
import { subPoints, subStep, subUnlocked } from '@shared/rules/substats';
import { equipBonus } from '@shared/rules/inventory';
import { EMBER } from '@shared/data/job';
import { isEmber } from '@shared/rules/job';
import type { ActionResult } from '@shared/rules/progress';
import { deriveStats, type DerivedStats } from '@shared/sim/save';
import type { Session } from '../session/LocalSession';
import type { Hud } from '../hud/Hud';
import { PanelWindow } from './PanelWindow';
import { el, esc } from './Dialog';
import walkBody from '../../../assets/img/sprites/bones/player_bone_walk_body_true.png';
import walkHead from '../../../assets/img/sprites/bones/player_bone_walk_head_true.png';
import walkArm from '../../../assets/img/sprites/bones/player_bone_walk_front_arm_true.png';

const STATS: Record<StatId, { name: string; desc: string }> = {
  str: { name: '근력', desc: '검사 데미지 · 최대 체력' },
  dex: { name: '민첩', desc: '궁수 데미지 · 이동속도' },
  int: { name: '지능', desc: '마법사 데미지 · MP 회복속도' },
};
/** 이름표 옆 도장 */
const DEPT: Record<ClassId, string> = { warrior: '검술과', mage: '마법학과', archer: '궁술과' };

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;

export class CharWindow extends PanelWindow {
  constructor(private session: Session, private hud: Hud) {
    super('캐릭터<small>C</small>', 'cwin', [], '');
  }

  protected signature() {
    const s = this.session.save, st = this.session.me()?.stats;
    return JSON.stringify([s.name, s.cls, s.level, s.exp, s.kills, s.title, s.stats, s.statPts, s.sub, s.equip, s.bag.filter(e => e?.uid !== undefined && Object.values(s.equip).includes(e.uid)), isEmber(s), st]);
  }

  protected render() {
    this.body.innerHTML = '';
    this.body.append(this.profile(), this.invest(), this.combat());
  }

  /** 왼쪽: 캐릭터 그림 + 이름·레벨·직업·경험치·칭호·처치 */
  private profile() {
    const s = this.session.save, col = el('div', 'cw-who');
    const fig = el('div', 'cw-figure');
    const sprite = el('div', 'cw-sprite');
    sprite.style.backgroundImage = [walkArm, walkHead, walkBody].map(u => `url("${u}")`).join(', ');
    fig.append(sprite, el('span', 'stamp', DEPT[s.cls]));
    col.append(fig, el('div', 'cw-name', esc(s.name)));
    col.appendChild(el('div', 'cw-job', `Lv ${s.level} · ${CLASSES[s.cls].name}${isEmber(s) ? ` · ${esc(EMBER.name)}` : ''}`));
    const need = expNeed(s.level), rate = need > 0 && Number.isFinite(need) ? Math.min(1, s.exp / need) : 1;
    const exp = el('div', 'cw-exp', `<span>EXP</span><span>${(rate * 100).toFixed(2)}%</span>`);
    exp.title = `${s.exp} / ${need}`;
    col.append(exp, el('div', 'cw-xp', `<i style="width:${rate * 100}%"></i>`));
    col.appendChild(row('칭호', `<b>${esc(achievementDef(s.title)?.name ?? '없음')}</b>`));
    col.appendChild(row('처치', `<b>${s.kills.toLocaleString('ko-KR')}</b>`));
    return col;
  }

  /** 가운데: 능력치 · 부스탯 올리기 */
  private invest() {
    const s = this.session.save, cls = CLASSES[s.cls], col = el('div', 'cw-invest');
    col.appendChild(head('능력치', `남은 ${s.statPts}`));
    const bonus = equipBonus(s);
    for (const k of Object.keys(STATS) as StatId[]) {
      const r = row(STATS[k].name + (cls.main === k ? ' ★' : ''), `<b>${s.stats[k]}</b>${bonus[k] ? `<em>+${bonus[k]}</em>` : ''}`);
      r.title = STATS[k].desc + (cls.main === k ? `\n★ = ${cls.name} 주 능력치` : '');
      r.appendChild(plusButton(s.statPts <= 0, () => { this.session.act({ type: 'stat', stat: k }); this.update(); }));
      col.appendChild(r);
    }
    const open = subUnlocked(s), pts = subPoints(s);
    col.appendChild(head('부스탯', open ? `남은 ${pts}` : `Lv ${SUB.unlockLevel}`));
    for (const id of SUB_STAT_IDS) {
      const d = SUB_STATS[id], step = subStep(s, id), max = step >= SUB.maxStep, cost = subCost(step);
      // 2포인트 넘게 드는 단계만 비용을 적음
      const r = row(d.name, `${step ? `<em>+${pct(step * d.per)}</em>` : ''}<span class="cw-step">${step} / ${SUB.maxStep}</span>${!max && cost > 1 ? `<small>${cost}P</small>` : ''}`);
      r.title = d.desc;
      if (!open) r.classList.add('locked');
      r.appendChild(plusButton(!open || max || pts < cost, () => { this.result(this.session.act({ type: 'subStat', stat: id })); }));
      col.appendChild(r);
    }
    return col;
  }

  /** 오른쪽: 전투 수치. 장비로 오른 것이 있으면 아래에 「기본 + 장비」 */
  private combat() {
    const s = this.session.save, st = this.session.me()?.stats ?? deriveStats(s);
    const now = deriveStats(s), bare = deriveStats({ ...s, equip: {} });
    const col = el('div', 'cw-combat');
    col.appendChild(head('전투', ''));
    const line = (name: string, k: keyof DerivedStats, fmt: (v: number) => string) => {
      const gear = now[k] - bare[k], total = st[k];
      const sub = Math.abs(gear) >= .05 ? `<em>${fmt(total - gear)} ${gear > 0 ? '+' : '−'} ${fmt(Math.abs(gear))}</em>` : '';
      col.appendChild(row(name, `<b>${fmt(total)}</b>${sub}`));
    };
    const int = (v: number) => String(Math.round(v)), one = (v: number) => v.toFixed(1);
    line('공격력', 'atk', one);
    line('방어력', 'def', int);
    line('최대 HP', 'maxHp', int);
    line('최대 MP', 'maxMp', int);
    line('이동속도', 'speed', int);
    line('MP 회복', 'regen', v => `${one(v)}/초`);
    // 장비 옵션 등으로 생긴 것만
    const extra = (name: string, v: number, text: string) => { if (v > 0) col.appendChild(row(name, `<b>${text}</b>`)); };
    extra('HP 회복', st.hpRegen, `${one(st.hpRegen)}/초`);
    extra('치명타 확률', st.crit, `+${pct(st.crit)}`);
    extra('치명타 피해', st.critDmg, `+${pct(st.critDmg)}`);
    extra('MP 소모 감소', st.mpCost, pct(st.mpCost));
    extra('보스 피해', st.boss, `+${pct(st.boss)}`);
    extra('일반몹 피해', st.mob, `+${pct(st.mob)}`);
    return col;
  }

  private result(r: ActionResult) {
    if (r.banner) this.hud.showBanner(r.banner, '#c8b8ff');
    else if (!r.ok && r.msg) this.hud.toast(r.msg);
    this.update();
  }
}

const head = (name: string, right: string) => el('h5', 'ui-head', `<span>${name}</span><b>${right}</b>`);
const row = (name: string, value: string) => el('div', 'cw-row', `<span>${name}</span><span class="cw-val">${value}</span>`);
function plusButton(disabled: boolean, onClick: () => void) {
  const b = el('button', 'cw-plus', '+', onClick) as HTMLButtonElement;
  b.disabled = disabled;
  return b;
}
