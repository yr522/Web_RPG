// 캐릭터 선택 화면: 가운데 단상에 고른 캐릭터의 도트, 왼쪽에 슬롯 3개 + 바로 아래 시작·삭제 (한 동선),
// 오른쪽은 글자만 있는 정보칸
// 빈 슬롯의 + → 캐릭터 생성 화면
import { CLASSES, MAX_LEVEL, expNeed } from '@shared/data/classes';
import { CHAR_SLOTS } from '@shared/data/account';
import { MAPS } from '@shared/data/maps';
import { LocalStore, slotKey } from '@shared/store/Store';
import { normalizeSave, type SaveData } from '@shared/sim/save';
import { el, esc } from './Dialog';
import { showCreateScreen } from './CreateScreen';
import { loadAvatar } from './avatarCanvas';
import { PEDESTAL, SELECT_BG } from './charArt';
import { CELL, FOOT_X } from '../scenes/PlayerAvatar';

/** 슬롯 목록의 도트 얼굴: 기본 자세에서 머리가 있는 자리 (칸 안 좌표) */
const HEAD_CROP = { x: FOOT_X - 20, y: 40, size: 40 };

/** 도트 캔버스. head = 머리만 잘라 보여 줌 */
function dot(save: SaveData, cls: string, head = false, onDrawn?: () => void) {
  const c = el('canvas', cls) as HTMLCanvasElement;
  c.width = c.height = head ? HEAD_CROP.size : CELL;
  const full = head ? el('canvas') as HTMLCanvasElement : c;
  if (head) full.width = full.height = CELL;
  void loadAvatar(full, save).then(draw => {
    draw('walk', 0);
    if (head) c.getContext('2d')!.drawImage(full, HEAD_CROP.x, HEAD_CROP.y, HEAD_CROP.size, HEAD_CROP.size, 0, 0, HEAD_CROP.size, HEAD_CROP.size);
    onDrawn?.();
  });
  return c;
}

/** 캐릭터를 바꿀 때 배경·단상·도트가 사라지는 시간(ms). style.css 의 .cs-bg, .cs-stage transition 과 같게 */
const FADE_OUT = 180;
const wait = (ms: number) => new Promise<void>(res => setTimeout(res, ms));
function loadImg(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().catch(() => {});
}

/** 시작할 캐릭터를 고를 때까지 화면을 띄우고, 그 슬롯의 저장소와 저장 데이터를 돌려준다 */
export async function showSelectScreen(): Promise<{ store: LocalStore; save: SaveData }> {
  const stores = Array.from({ length: CHAR_SLOTS }, (_, i) => new LocalStore(slotKey(i)));
  const load = async () => Promise.all(stores.map(async st => { const d = await st.load(); return d ? normalizeSave(d) : null; }));
  let saves = await load();
  let sel = saves.findIndex(s => s);

  for (;;) {
    const r = await new Promise<{ start: number } | { create: number }>(resolve => {
      const root = el('div', 'cs swap');
      const bg = el('div', 'cs-bg');
      const stage = el('div', 'cs-stage');
      const slots = el('div', 'cs-slots');
      const side = el('div', 'cs-side');
      const btns = el('div', 'cs-btns');
      const info = el('div', 'cs-info');
      let asking = false;
      // 두 번 누르기: 첫 클릭에 슬롯을 다시 그려서 dblclick 이 안 걸리므로 직접 잼
      let last = { i: -1, at: 0 };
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
      side.append(slots, btns);
      root.append(bg, stage, side, info);
      document.body.appendChild(root);

      // 가운데 장면(배경·단상·도트): 보여 줄 캐릭터가 바뀌면 흐려졌다가, 그림이 준비되면 다시 나타남. UI 는 그대로
      let shown: number | null = null, turn = 0;
      async function showScene() {
        if (shown === sel) return;
        const first = shown === null, mine = ++turn;
        shown = sel;
        const cur = sel >= 0 ? saves[sel] : null;
        const cls = cur?.cls ?? 'warrior';
        root.classList.add('swap');
        const ped = el('img', 'cs-pedestal') as HTMLImageElement;
        ped.src = PEDESTAL[cls].url;
        ped.alt = '';
        ped.style.setProperty('--top', `${PEDESTAL[cls].top * 100}%`);
        let drawn = Promise.resolve();
        const hero: HTMLElement[] = [];
        if (cur) drawn = new Promise<void>(res => { hero.push(dot(cur, 'cs-dot', false, res)); });
        // 그림을 못 읽어도 화면이 비어 있지 않게 최대 1.5초만 기다림
        await Promise.all([wait(first ? 0 : FADE_OUT), Promise.race([Promise.all([drawn, loadImg(SELECT_BG[cls]), loadImg(ped.src)]), wait(1500)])]);
        if (mine !== turn) return;
        bg.style.backgroundImage = `url("${SELECT_BG[cls]}")`;
        stage.replaceChildren(ped, ...hero);
        root.classList.remove('swap');
      }

      function render() {
        const cur = sel >= 0 ? saves[sel] : null;
        root.dataset.cls = cur?.cls ?? 'warrior';
        void showScene();

        slots.innerHTML = '';
        saves.forEach((s, i) => {
          if (!s) {
            const b = el('button', 'cs-slot empty', '<span class="cs-plus">+</span>', () => done({ create: i }));
            b.setAttribute('aria-label', '캐릭터 생성');
            slots.appendChild(b);
            return;
          }
          const b = el('button', `cs-slot${i === sel ? ' sel' : ''}`, '', () => {
            const now = performance.now();
            if (last.i === i && now - last.at < 400) { done({ start: i }); return; }
            last = { i, at: now };
            if (sel !== i) { sel = i; asking = false; render(); }
          });
          b.dataset.cls = s.cls;
          b.append(dot(s, 'cs-head', true), el('div', 'cs-slot-text', `<b>${esc(s.name)}</b><span>Lv ${s.level} ${CLASSES[s.cls].name}</span>`));
          slots.appendChild(b);
        });

        info.hidden = !cur;
        if (cur) {
          const row = (k: string, v: string | number) => `<div class="cs-row"><span>${k}</span><b>${v}</b></div>`;
          const exp = cur.level >= MAX_LEVEL ? 'MAX' : `${Math.floor((cur.exp / expNeed(cur.level)) * 100)}%`;
          info.innerHTML = `<div class="cs-name">${esc(cur.name)}</div><div class="cs-sub">Lv ${cur.level} ${CLASSES[cur.cls].name}</div><hr>`
            + row('근력', cur.stats.str) + row('민첩', cur.stats.dex) + row('지능', cur.stats.int) + '<hr>'
            + row('경험치', exp) + row('골드', cur.gold.toLocaleString()) + row('위치', esc(MAPS[cur.map]?.name ?? ''));
        }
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
