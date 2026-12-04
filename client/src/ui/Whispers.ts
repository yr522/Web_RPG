// 탈진 환청: 게임 화면 곳곳에 흐린 글이 불규칙하게 나타났다 사라짐. UI 를 안 가리는 자리에만, UI 보다 아래 층에 (눌리지 않음)
import { WHISPERS, WHISPER_AREA } from '@shared/data/emberStory';
import { canvasRect } from './stage';

export class Whispers {
  private box: HTMLDivElement | null = null;
  private timer = 0;

  /** name = 글 안의 {이름} */
  start(name: string) {
    if (this.box) return;
    const box = document.createElement('div');
    box.className = 'whispers';
    document.body.appendChild(box);
    this.box = box;
    const range = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);
    const spawn = () => {
      const kind = Math.random() < 0.5 ? 'demon' : 'family';
      const pool = WHISPERS[kind], r = canvasRect(), life = range(WHISPER_AREA.life);
      const s = document.createElement('span');
      s.className = kind;
      s.textContent = pool[Math.floor(Math.random() * pool.length)].replaceAll('{이름}', name);
      s.style.left = `${r.x + r.w * range(WHISPER_AREA.x)}px`;
      s.style.top = `${r.y + r.h * range(WHISPER_AREA.y)}px`;
      s.style.fontSize = `${r.h * (0.022 + Math.random() * 0.016)}px`;
      s.style.animationDuration = `${life}s`;
      s.addEventListener('animationend', () => s.remove());
      box.appendChild(s);
      this.timer = window.setTimeout(spawn, range(WHISPER_AREA.every) * 1000);
    };
    spawn();
  }

  stop() {
    clearTimeout(this.timer);
    this.box?.remove();
    this.box = null;
  }
}
