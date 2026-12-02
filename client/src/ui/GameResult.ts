// 미니게임 결과 큰 글씨 (학교 앞 브람 야바위, 2026-12-02 유저): 이기면 호들갑 VICTORY (색종이), 지면 축 처진 LOSE...
import { el } from './Dialog';

const COLORS = ['#ffd84a', '#ff7b5c', '#ABC4AA', '#8ab0ff', '#ff9ad8', '#ffffff'];

export function showGameResult(win: boolean) {
  const root = el('div', `game-result ${win ? 'gr-is-win' : 'gr-is-lose'}`);
  root.appendChild(el('div', 'gr-text', win ? 'VICTORY!!' : 'LOSE...'));
  if (win) {
    for (let i = 0; i < 70; i++) {
      const c = el('i', 'gr-confetti');
      c.style.left = `${Math.random() * 100}%`;
      c.style.background = COLORS[i % COLORS.length];
      c.style.animationDelay = `${Math.random() * 0.6}s`;
      c.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
      c.style.setProperty('--r', `${(Math.random() - 0.5) * 1440}deg`);
      c.style.setProperty('--dx', `${(Math.random() - 0.5) * 200}px`);
      root.appendChild(c);
    }
  }
  document.body.appendChild(root);
  setTimeout(() => root.remove(), win ? 3200 : 2400);
}
