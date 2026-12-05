// 키보드·터치 입력 → 틱마다 Command 로 변환.
// "새로 눌림"은 다음 틱이 읽어갈 때까지 보관해서, 프레임이 빨라도 느려도 입력이 사라지지 않게 한다.
import { emptyCommand, type Command } from '@shared/sim/types';
import { SLOT_KEYS, type SlotKey } from '@shared/data/classes';

export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | `skill${SlotKey}` | 'potionHp' | 'potionMp' | 'mount' | 'swap';

const KEYMAP: Record<string, Action> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  Space: 'jump',
  KeyZ: 'skillZ', KeyA: 'skillA', KeyS: 'skillS', KeyD: 'skillD',
  KeyQ: 'skillQ', KeyW: 'skillW', KeyE: 'skillE', KeyR: 'skillR',
  Digit1: 'potionHp', Digit2: 'potionMp', Numpad1: 'potionHp', Numpad2: 'potionMp',
  KeyV: 'mount',
};

export class Input {
  private held = new Set<Action>();
  private pressed = new Set<Action>();
  /** 키·버튼이 눌리고 떼질 때 (HUD 버튼 눌림 표시용) */
  onChange: (a: Action, down: boolean) => void = () => {};
  /** 키보드 단축키 (C 캐릭터 창 등) */
  onHotkey: (code: string) => void = () => {};

  constructor() {
    addEventListener('keydown', e => {
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      // Ctrl+R 새로고침은 그대로
      if (e.code === 'KeyR' && (e.ctrlKey || e.metaKey)) return;
      // 촉매 시험 맵: C = 촉매 전환 (캐릭터 창 대신)
      const a = KEYMAP[e.code] ?? (e.code === 'KeyC' && this.swapKey && !this._blocked ? 'swap' : undefined);
      // 컷신 중: 단축키까지 전부 막음
      if (this.cutLock) return;
      if (this._blocked) { if ((e.code === 'KeyC' || e.code === 'KeyI' || e.code === 'KeyU' || e.code === 'KeyJ' || e.code === 'KeyK') && !e.repeat) this.onHotkey(e.code); return; }
      if (a) {
        e.preventDefault();
        if (!e.repeat) this.set(a, true);
        return;
      }
      if (!e.repeat) this.onHotkey(e.code);
    });
    addEventListener('keyup', e => {
      const a = KEYMAP[e.code] ?? (e.code === 'KeyC' ? 'swap' : undefined);
      if (a) { e.preventDefault(); this.set(a, false); }
    });
    const releaseAll = () => { for (const a of [...this.held]) this.set(a, false); };
    addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', releaseAll);
  }

  set(a: Action, down: boolean) {
    if (down && this._blocked) return;
    if (down === this.held.has(a)) return;
    if (down) { this.held.add(a); this.pressed.add(a); } else this.held.delete(a);
    this.onChange(a, down);
  }

  isHeld(a: Action) { return this.held.has(a); }

  /** 촉매 시험 맵이면 C 가 촉매 전환 (GameScene 이 맵마다 켬) */
  swapKey = false;
  private _blocked = false;
  private dialogOpen = false;
  private cutLock = false;
  /** 창이 열려 있는 동안 게임 입력을 막는다 */
  set blocked(v: boolean) { this.dialogOpen = v; this.apply(); }
  get blocked() { return this._blocked; }
  /** 컷신 중 플레이어 조작 막기 (창이 닫혀도 계속 막힘) */
  set locked(v: boolean) { this.cutLock = v; this.apply(); }
  get locked() { return this.cutLock; }
  private apply() {
    this._blocked = this.dialogOpen || this.cutLock;
    if (this._blocked) {
      for (const a of [...this.held]) { this.held.delete(a); this.onChange(a, false); }
      this.pressed.clear();
    }
  }

  /** 틱마다 한 번 호출 */
  readCommand(): Command {
    const h = this.held, p = this.pressed;
    const c = emptyCommand();
    c.move = ((h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0)) as -1 | 0 | 1;
    c.up = h.has('up');
    c.down = h.has('down');
    c.jumpPressed = p.has('jump');
    c.upPressed = p.has('up');
    c.skillPressed = SLOT_KEYS.filter(k => p.has(`skill${k}`));
    c.skillHeld = SLOT_KEYS.filter(k => h.has(`skill${k}`));
    if (p.has('potionHp')) c.potionPressed.push('hp');
    if (p.has('potionMp')) c.potionPressed.push('mp');
    c.mountPressed = p.has('mount');
    c.swapPressed = p.has('swap');
    p.clear();
    return c;
  }
}
