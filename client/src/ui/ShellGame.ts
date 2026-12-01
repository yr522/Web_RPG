// 야바위 미니게임 (1장 Q12-2 브람, 2026-12-01). 컵 3개를 빠르게 섞은 뒤 하나 고르기 → 맞혔는지 돌려줌.
// 그림이 없어서 컵·돌멩이는 CSS 로 그린 임시. 창을 닫으면(Esc) 틀린 것으로
import { SHELL_GAME } from '@shared/data/minigames';
import { el, type DialogHost } from './Dialog';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

export function playShellGame(host: DialogHost): Promise<boolean> {
  const { cups: n, show, swaps, swapMs, fastMs } = SHELL_GAME;
  const box = el('div', 'npc-dlg shell-game');
  const panel = el('div', 'npc-panel');
  const table = el('div', 'shell-table');
  const stone = el('div', 'shell-stone');
  table.appendChild(stone);
  // 컵 i 의 자리 (0 ~ n-1). 돌멩이는 컵 0 아래
  const pos = Array.from({ length: n }, (_, i) => i);
  const cups = pos.map(i => {
    const c = el('div', 'shell-cup');
    c.style.left = `${slotX(i)}%`;
    table.appendChild(c);
    return c;
  });
  const ball = Math.floor(Math.random() * n);
  panel.appendChild(table);
  box.appendChild(panel);
  let done = false, picked: (v: boolean) => void = () => {};
  const result = new Promise<boolean>(r => { picked = r; });
  host.open(box, () => { if (!done) { done = true; picked(false); } });

  const placeStone = () => { stone.style.left = `${slotX(pos[ball])}%`; };
  const setSpeed = (ms: number) => { for (const c of cups) c.style.transitionDuration = `${ms}ms`; };
  (async () => {
    placeStone();
    setSpeed(200);
    cups[ball].classList.add('up');
    await wait(show);
    cups[ball].classList.remove('up');
    await wait(400);
    stone.style.visibility = 'hidden';
    for (let k = 0; k < swaps && !done; k++) {
      const ms = Math.round(swapMs + (fastMs - swapMs) * (k / Math.max(1, swaps - 1)));
      setSpeed(ms);
      const a = Math.floor(Math.random() * n);
      const b = (a + 1 + Math.floor(Math.random() * (n - 1))) % n;
      [pos[a], pos[b]] = [pos[b], pos[a]];
      cups[a].style.left = `${slotX(pos[a])}%`;
      cups[b].style.left = `${slotX(pos[b])}%`;
      cups[a].classList.toggle('front', true); cups[b].classList.toggle('front', false);
      await wait(ms + 20);
    }
    if (done) return;
    setSpeed(200);
    table.classList.add('pick');
    cups.forEach((c, i) => c.addEventListener('click', async () => {
      if (done || !table.classList.contains('pick')) return;
      table.classList.remove('pick');
      placeStone();
      stone.style.visibility = 'visible';
      c.classList.add('up');
      if (i !== ball) cups[ball].classList.add('up');
      await wait(1100);
      if (done) return;
      done = true;
      picked(i === ball);
      host.close();
    }));
  })();
  return result;
}

/** 자리 i 의 가로 위치 (%) */
function slotX(i: number) { return 18 + i * 32; }
