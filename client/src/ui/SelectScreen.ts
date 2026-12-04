// 캐릭터 선택 화면: 가운데 단상에 고른 캐릭터의 도트, 왼쪽 슬롯 3개, 오른쪽 정보 + 시작·삭제.
// 빈 슬롯의 + → 캐릭터 생성 화면
import { CLASSES } from '@shared/data/classes';
import { CHAR_SLOTS } from '@shared/data/account';
import { MAPS } from '@shared/data/maps';
import { LocalStore, slotKey } from '@shared/store/Store';
import { normalizeSave, type SaveData } from '@shared/sim/save';
import { el, esc } from './Dialog';
import { showCreateScreen } from './CreateScreen';
import { loadAvatar, type AvatarDraw } from './avatarCanvas';
import { BANNERS, BOXED_BANNERS, PEDESTAL, SELECT_BG } from './charArt';
import { CELL, FOOT_X } from '../scenes/PlayerAvatar';

/** 슬롯 목록의 도트 얼굴: 기본 자세에서 머리가 있는 자리 (칸 안 좌표) */
const HEAD_CROP = { x: FOOT_X - 20, y: 40, size: 40 };

/** 도트 캔버스. head = 머리만 잘라 보여 줌 */
function dot(save: SaveData, cls: string, head = false) {
  const c = el('canvas', cls) as HTMLCanvasElement;
  c.width = c.height = head ? HEAD_CROP.size : CELL;
  const full = head ? el('canvas') as HTMLCanvasElement : c;
  if (head) full.width = full.height = CELL;
  void loadAvatar(full, save).then((draw: AvatarDraw) => {
    draw('walk', 0);
    if (head) c.getContext('2d')!.drawImage(full, HEAD_CROP.x, HEAD_CROP.y, HEAD_CROP.size, HEAD_CROP.size, 0, 0, HEAD_CROP.size, HEAD_CROP.size);
  });
  return c;
}

/** 시작할 캐릭터를 고를 때까지 화면을 띄우고, 그 슬롯의 저장소와 저장 데이터를 돌려준다 */
export async function showSelectScreen(): Promise<{ store: LocalStore; save: SaveData }> {
  const stores = Array.from({ length: CHAR_SLOTS }, (_, i) => new LocalStore(slotKey(i)));
  const load = async () => Promise.all(stores.map(async st => { const d = await st.load(); return d ? normalizeSave(d) : null; }));
  let saves = await load();
  let sel = saves.findIndex(s => s);

  for (;;) {
    const r = await new Promise<{ start: number } | { create: number }>(resolve => {
      const root = el('div', 'cs');
      const bg = el('div', 'cs-bg');
      const art = el('img', 'cs-art') as HTMLImageElement;
      art.alt = '';
      const stage = el('div', 'cs-stage');
      const slots = el('div', 'cs-slots');
      const side = el('div', 'cs-side');
      const info = el('div', 'cs-info');
      const btns = el('div', 'cs-btns');
      let asking = false;
      const done = (v: { start: number } | { create: number }) => { root.remove(); resolve(v); };
      const start = el('button', 'cs-start', '시작', () => { if (sel >= 0 && saves[sel]) done({ start: sel }); }) as HTMLButtonElement;
      const del = el('button', 'cs-del', '삭제', async () => {
        if (sel < 0 || !saves[sel]) return;
        if (!asking) { asking = true; render(); return; }
        await stores[sel].clear();
        saves = await load();
        sel = saves.findIndex(s => s);
        asking = false;
        render();
      }) as HTMLButtonElement;
      btns.append(start, del);
      side.append(info, btns);
      root.append(bg, art, stage, slots, side);
      document.body.appendChild(root);

      function render() {
        const cur = sel >= 0 ? saves[sel] : null;
        const cls = cur?.cls ?? 'warrior';
        root.dataset.cls = cls;
        bg.style.backgroundImage = `url("${SELECT_BG[cls]}")`;
        art.hidden = !cur;
        if (cur) art.src = BANNERS[cur.cls][cur.gender];
        art.classList.toggle('boxed', !!cur && BOXED_BANNERS.includes(art.getAttribute('src')!));

        const ped = el('img', 'cs-pedestal') as HTMLImageElement;
        ped.src = PEDESTAL[cls].url;
        ped.alt = '';
        ped.style.setProperty('--top', `${PEDESTAL[cls].top * 100}%`);
        stage.replaceChildren(ped, ...(cur ? [dot(cur, 'cs-dot')] : []));

        slots.innerHTML = '';
        saves.forEach((s, i) => {
          if (!s) {
            const b = el('button', 'cs-slot empty', '<span class="cs-plus">+</span>', () => done({ create: i }));
            b.setAttribute('aria-label', '캐릭터 생성');
            slots.appendChild(b);
            return;
          }
          const b = el('button', `cs-slot${i === sel ? ' sel' : ''}`, '', () => { if (sel !== i) { sel = i; asking = false; render(); } });
          b.dataset.cls = s.cls;
          b.addEventListener('dblclick', () => done({ start: i }));
          b.append(dot(s, 'cs-head', true), el('div', 'cs-slot-text', `<b>${esc(s.name)}</b><span>Lv ${s.level} ${CLASSES[s.cls].name}</span>`));
          slots.appendChild(b);
        });

        info.innerHTML = cur
          ? `<div class="cs-name">${esc(cur.name)}</div><div class="cs-sub">Lv ${cur.level} ${CLASSES[cur.cls].name}</div><div class="cs-sub">${esc(MAPS[cur.map]?.name ?? '')}</div>`
          : '';
        start.disabled = !cur;
        del.disabled = !cur;
        del.textContent = asking ? '정말 삭제' : '삭제';
        del.classList.toggle('ask', asking);
      }
      render();
    });

    if ('start' in r) return { store: stores[r.start], save: saves[r.start]! };
    // 빈 슬롯: 캐릭터 생성 → 만들면 그 슬롯에 저장하고 선택 화면으로
    const made = await showCreateScreen();
    if (made) {
      await stores[r.create].save(made);
      saves = await load();
      sel = r.create;
    }
  }
}
