// 컷신 재생기: cutscenes.ts 의 단계를 차례로 실행한다.
// 플레이어는 진짜 입력 대신 이 재생기가 만든 명령(걷기·앉기·점프·공격)으로 움직인다 → 게임 규칙 그대로 움직임.
// NPC·연출용 몬스터는 화면에서만 움직인다 (컷신이 끝나면 NPC 는 제자리로, 연출용 몬스터는 사라짐).
// fight 단계: 연출용 몬스터를 그 자리에서 진짜 몬스터로 바꾼다 → 컷신이 끝나면 싸움 시작.
import { CUTSCENES, CUTSCENE, type CutStep, type CutX, type FxKind, type Motion, type Who } from '@shared/data/cutscenes';
import { resolveWho } from '@shared/data/npcs';
import type { EliteAffix, MonsterId } from '@shared/data/monsters';
import { emptyCommand, type Command } from '@shared/sim/types';
import type { Element } from '@shared/data/elements';
import type { Session } from '../session/LocalSession';
import type { Input } from '../input/Input';

/** 컷신이 화면(GameScene)에 시키는 일. who = 'npc:id' 또는 'mob:이름' */
export interface Stage {
  /** 카메라: x = 화면 가운데에 올 맵 좌표 (null = 플레이어 따라가기), zoom 배, time 초 동안 */
  camTo(x: number | null, zoom: number, time: number): void;
  /** 위치 (없으면 null) */
  actorX(who: string): number | null;
  actorWalk(who: string, to: number, speed: number): void;
  /** 걷거나 점프하는 중 */
  actorMoving(who: string): boolean;
  actorPose(who: string, motion: Motion | null): void;
  actorFace(who: string, dir: 1 | -1): void;
  actorElem(who: string): Element | null;
  mobSpawn(id: string, elem: Element | null, x: number, face: 1 | -1, mob?: MonsterId, elite?: EliteAffix[]): void;
  /** 연출용 몬스터의 종류·정예 특성 (fight 때 같은 것으로) */
  actorMob(who: string): { mob?: MonsterId; elite?: EliteAffix[] } | null;
  /** 그 자리로 바로 옮김 */
  actorPlace(who: string, x: number, face?: 1 | -1): void;
  /** 화면 어둡게(1)/밝게(0), time 초 동안 */
  fadeTo(v: number, time: number): void;
  /** 안내 팝업 (닫힐 때까지) */
  notice(text: string): Promise<void>;
  /** 화면 색 (null = 원래대로) */
  setTint(t: 'sunset' | 'night' | 'gloom' | null): void;
  /** 탈진 환청 글 켜기 / 끄기 */
  whisper(on: boolean): void;
  /** 미니게임 (끝날 때까지). 이겼으면 true */
  minigame(kind: 'shell'): Promise<boolean>;
  /** 임시 연출 */
  cutFx(kind: FxKind, x: number, toX: number | null, y: number | null): void;
  mobRemove(id: string): void;
  /** 컷신이 끝나면: NPC 제자리, 연출용 몬스터 없앰 */
  resetActors(): void;
  say(who: string, text: string, life: number): void;
  /** 화면 UI 보이기/숨기기 */
  setUi(v: boolean): void;
}

/** 걷다가 이 거리(px) 안이면 도착 */
const ARRIVE = 6;
/** 플레이어가 막혀서 못 가는 등, 한 단계가 이 시간(초)을 넘으면 그냥 다음으로 */
const STEP_LIMIT = 8;

export class CutscenePlayer {
  running = false;
  /** 지금 재생 중인 컷신 · 재생 중에 들어온 다음 컷신들 (버리지 않고 차례로) */
  private current: string | null = null;
  private queue: string[] = [];
  /** 지금 플레이어를 직접 움직이는 중 */
  private driving = false;
  private held = { move: 0 as -1 | 0 | 1, down: false };
  private once: { jump?: boolean; attack?: boolean } = {};
  private waits: { check: () => boolean; resolve: () => void }[] = [];
  private t = 0;

  constructor(
    private stage: Stage,
    private session: Session,
    private input: Input,
    private talk: (npc: string) => Promise<void>,
    /** 컷신 시작(true)·끝(false): 열린 창 닫기, 창을 못 닫게 잠그기 등 */
    private cinematic: (on: boolean) => void,
  ) {}

  /** 매 프레임 */
  update(dt: number) {
    this.t += dt;
    this.waits = this.waits.filter(w => { if (w.check()) { w.resolve(); return false; } return true; });
  }

  /** 틱마다: 컷신이 플레이어를 움직이는 중이면 그 명령, 조작만 막힌 상태면 가만히, 아니면 null(진짜 입력) */
  command(): Command | null {
    if (!this.running || (!this.driving && !this.input.locked)) return null;
    const c = emptyCommand();
    c.move = this.held.move;
    c.down = this.held.down;
    if (this.once.jump) { c.jumpPressed = true; }
    if (this.once.attack) { c.skillPressed = ['Z']; c.skillHeld = ['Z']; }
    this.once = {};
    return c;
  }

  async play(id: string) {
    const steps = CUTSCENES[id];
    if (!steps) return;
    if (this.running) {
      if (id !== this.current && !this.queue.includes(id)) this.queue.push(id);
      return;
    }
    this.running = true;
    this.current = id;
    // 컷신 동안은 처음부터 끝까지 조작·메뉴·창·피해를 막고, 재생 중이라는 것을 저장 (도중에 끄면 다음에 처음부터)
    this.cinematic(true);
    this.session.beginCutscene(id);
    this.input.locked = true;
    // 컷신 동안 몬스터는 가만히 (끝나면 releaseHeld)
    this.session.holdAll();
    const cls = this.session.save.cls;
    try {
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        // 직업마다 다른 단계
        if (step.cls && !step.cls.includes(cls)) continue;
        // 이야기 효과 (플래그 등): 세션이 데이터에서 직접 찾아 적용
        if ('do' in step) { this.session.act({ type: 'cutDo', cut: id, step: i }); continue; }
        if ('game' in step) { const win = await this.stage.minigame(step.game.kind); this.session.act({ type: 'cutGame', cut: id, step: i, win }); continue; }
        const done = this.run(step);
        if (step.wait !== false) await done;
        if (typeof step.wait === 'number') await this.sleep(step.wait);
      }
    } catch (e) {
      // 단계 하나가 터져도 게임이 잠긴 채 남지 않게
      console.error(`컷신 ${id} 오류`, e);
    } finally {
      this.driving = false;
      this.held = { move: 0, down: false };
      this.input.locked = false;
      this.stage.setUi(true);
      this.stage.setTint(null);
      this.stage.whisper(false);
      this.stage.fadeTo(0, 0.3);
      this.stage.camTo(null, 1, 0.5);
      this.stage.resetActors();
      this.session.releaseHeld();
      this.once = {};
      this.session.endCutscene();
      this.cinematic(false);
      this.running = false;
      this.current = null;
    }
    const next = this.queue.shift();
    if (next) void this.play(next);
  }

  private until(check: () => boolean, limit = STEP_LIMIT) {
    const end = this.t + limit;
    return new Promise<void>(resolve => this.waits.push({ check: () => check() || this.t >= end, resolve }));
  }

  private sleep(sec: number) {
    const end = this.t + sec;
    return this.until(() => this.t >= end, sec + 1);
  }

  private me() { return this.session.me(); }
  private meX() { const p = this.me(); return p.x + p.w / 2; }

  /** 'cls:<직업>' → 'player' 또는 'npc:<동급생>' */
  private w(who: Who): Who {
    const r = resolveWho(who, this.session.save.cls);
    return (r === 'player' || r.includes(':') ? r : `npc:${r}`) as Who;
  }

  private xOf(x: CutX): number | null {
    if (typeof x === 'number') return x;
    const who = this.w(x);
    if (who === 'player') return this.meX();
    return this.stage.actorX(who);
  }

  private async run(raw: CutStep): Promise<void> {
    const step = this.fixWho(raw);
    if ('place' in step) { const x = this.xOf(step.place.x); if (x !== null) this.stage.actorPlace(step.place.who, x, step.place.face); return; }
    if ('fade' in step) { const t = step.time ?? CUTSCENE.fadeTime; this.stage.fadeTo(step.fade === 'out' ? 1 : 0, t); await this.sleep(t); return; }
    if ('notice' in step) { await this.stage.notice(step.notice); return; }
    if ('tint' in step) { this.stage.setTint(step.tint); return; }
    if ('whisper' in step) { this.stage.whisper(step.whisper); return; }
    if ('fx' in step) {
      const x = this.xOf(step.fx.at);
      const to = step.fx.to === undefined ? null : this.xOf(step.fx.to);
      if (x !== null) this.stage.cutFx(step.fx.kind, x, to, step.fx.y ?? null);
      return;
    }
    if ('lock' in step) { this.input.locked = step.lock; return; }
    if ('ui' in step) { this.stage.setUi(step.ui); return; }
    if ('talk' in step) { await this.talk(step.talk); return; }
    if ('mob' in step) {
      const x = this.xOf(step.mob.x);
      if (x !== null) this.stage.mobSpawn(step.mob.id, step.mob.elem ?? null, x, step.mob.face ?? -1, step.mob.mob, step.mob.elite);
      return;
    }
    if ('remove' in step) { if (step.remove.startsWith('mob:')) this.stage.mobRemove(step.remove.slice(4)); return; }
    if ('fight' in step) {
      const who = step.fight.who, x = this.stage.actorX(who);
      if (x === null || !who.startsWith('mob:')) return;
      const m = this.stage.actorMob(who);
      this.session.spawnStory(x, this.stage.actorElem(who), step.fight.tag, m?.mob, m?.elite);
      this.stage.mobRemove(who.slice(4));
      return;
    }
    if ('spawn' in step) { const sp = step.spawn; this.session.spawnStory(sp.x, null, sp.tag, sp.mob, undefined, sp.y); return; }
    // 새 맵의 몬스터도 컷신 동안 가만히
    if ('go' in step) { this.session.cutGo(step.go.map, step.go.x); this.session.holdAll(); await this.sleep(0.4); return; }
    if ('say' in step) { this.stage.say(step.say.who, step.say.text, step.say.life ?? CUTSCENE.sayLife); return; }
    if ('cam' in step) {
      const c = step.cam;
      const time = c === 'follow' ? step.time ?? CUTSCENE.camTime : c.time ?? CUTSCENE.camTime;
      if (c === 'follow') this.stage.camTo(null, 1, time);
      else this.stage.camTo(c.x === undefined ? null : this.xOf(c.x), c.zoom ?? 1, time);
      await this.sleep(time);
      return;
    }
    if ('face' in step) {
      const { who, dir } = step.face;
      if (who === 'player') {
        // 앉은 채로 방향키 = 제자리에서 방향만 돌리기
        this.driving = true;
        this.held = { move: dir, down: true };
        await this.sleep(0.05);
        this.held = { move: 0, down: false };
        this.driving = false;
      } else this.stage.actorFace(who, dir);
      return;
    }
    if ('walk' in step) {
      const { who, to, speed } = step.walk;
      const target = this.xOf(to);
      if (target === null) return;
      if (who === 'player') {
        this.driving = true;
        this.held = { move: target > this.meX() ? 1 : -1, down: false };
        const dir = this.held.move;
        await this.until(() => (target - this.meX()) * dir <= ARRIVE);
        this.held = { move: 0, down: false };
        this.driving = false;
      } else {
        // 다른 캐릭터에게 걸어갈 때는 바로 옆에서 멈춤
        const from = this.stage.actorX(who);
        if (from === null) return;
        const stop = typeof to === 'string' ? target + (from > target ? 40 : -40) : target;
        this.stage.actorWalk(who, stop, speed ?? CUTSCENE.walkSpeed);
        await this.until(() => !this.stage.actorMoving(who));
      }
      return;
    }
    if ('pose' in step) {
      const { who, motion, time } = step.pose;
      if (who !== 'player') {
        this.stage.actorPose(who, motion);
        if (motion === 'jump') await this.until(() => !this.stage.actorMoving(who), 2);
        if (motion !== 'jump' || time) await this.sleep(time ?? 0.6);
        this.stage.actorPose(who, null);
        return;
      }
      await this.playerPose(motion, time);
    }
  }

  /** 단계 안의 who 를 'cls:' 없이 바꿈 */
  private fixWho(st: CutStep): CutStep {
    const f = <T extends { who: Who }>(o: T): T => ({ ...o, who: this.w(o.who) });
    if ('walk' in st) return { ...st, walk: f(st.walk) };
    if ('pose' in st) return { ...st, pose: f(st.pose) };
    if ('face' in st) return { ...st, face: f(st.face) };
    if ('say' in st) return { ...st, say: f(st.say) };
    if ('place' in st) return { ...st, place: f(st.place) };
    if ('fight' in st) return { ...st, fight: f(st.fight) };
    if ('remove' in st) return { ...st, remove: this.w(st.remove) };
    return st;
  }

  private async playerPose(motion: Motion, time?: number) {
    this.driving = true;
    const me = () => this.me();
    if (motion === 'crouch') {
      this.held = { move: 0, down: true };
      await this.sleep(time ?? 0.6);
      this.held = { move: 0, down: false };
    } else if (motion === 'jump') {
      this.once.jump = true;
      await this.until(() => !me().onGround, 1);
      await this.until(() => me().onGround, 3);
      if (time) await this.sleep(time);
    } else if (motion === 'attack') {
      this.once.attack = true;
      await this.until(() => !!me().action, 1);
      await this.until(() => !me().action && me().lockT <= 0, 3);
      if (time) await this.sleep(time);
    } else await this.sleep(time ?? 0);
    this.driving = false;
  }
}

export type { Who };
