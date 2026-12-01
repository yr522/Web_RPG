// 탈 것 창 (메뉴 → 탈 것). 유저 시안: 왼쪽 = 탑승 모습, 오른쪽 = 가진 탈것 목록.
// 목록에서 누르면 타기 / 내리기 (V 키와 같음, 한 번 타거나 내리면 MOUNT.cooldown 초 동안 못 함)
import { MOUNTS } from '@shared/data/mounts';
import type { Session } from '../session/LocalSession';
import { el, esc } from './Dialog';
import { PanelWindow } from './PanelWindow';
import { cartPicture } from './mountArt';
import walkBody from '../../../assets/img/sprites/bones/player_bone_walk_body_true.png';
import walkHead from '../../../assets/img/sprites/bones/player_bone_walk_head_true.png';
import walkArm from '../../../assets/img/sprites/bones/player_bone_walk_front_arm_true.png';

/** 목록 칸 수 (시안: 4줄). 탈것이 늘면 그만큼 */
const LIST_ROWS = 4;

export class MountWindow extends PanelWindow {
  private picked: string | null = null;

  constructor(private session: Session) { super('탈 것', 'mountw', [], ''); }

  protected signature() {
    const s = this.session.save, me = this.session.me();
    return JSON.stringify([this.picked, s.mounts, s.riding, Math.ceil(me?.mountCd ?? 0)]);
  }

  protected render() {
    const s = this.session.save, me = this.session.me();
    const show = this.picked ?? s.riding ?? s.mountPick ?? s.mounts[0] ?? null;
    this.body.innerHTML = '';

    // 왼쪽: 탑승 모습
    const view = el('div', 'mw-view');
    if (show && MOUNTS[show]) {
      const stage = el('div', 'mw-stage');
      const rider = el('div', 'mw-rider');
      rider.style.backgroundImage = [walkArm, walkHead, walkBody].map(u => `url("${u}")`).join(', ');
      stage.appendChild(rider);
      const cart = cartPicture(1);
      cart.className = 'mw-cart';
      stage.appendChild(cart);
      view.appendChild(stage);
      view.appendChild(el('div', 'mw-name', esc(MOUNTS[show].name)));
    }
    this.body.appendChild(view);

    // 오른쪽: 탈것 목록
    const list = el('div', 'mw-list');
    const cd = Math.ceil(me?.mountCd ?? 0);
    for (let i = 0; i < Math.max(LIST_ROWS, s.mounts.length); i++) {
      const id = s.mounts[i];
      if (!id || !MOUNTS[id]) { list.appendChild(el('div', 'mw-item empty')); continue; }
      const on = s.riding === id;
      const row = el('div', `mw-item${on ? ' on' : ''}${id === show ? ' sel' : ''}`, `<span class="mw-iname">${esc(MOUNTS[id].name)}</span>${cd > 0 ? `<span class="mw-cd">${cd}</span>` : ''}`, () => {
        this.picked = id;
        this.session.toggleMount(id);
        this.refresh();
      });
      list.appendChild(row);
    }
    this.body.appendChild(list);
  }
}
