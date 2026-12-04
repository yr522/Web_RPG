import { dayKey } from '@shared/data/quests';
import { itemDef, STORAGE_SIZE } from '@shared/data/items';
import { checkAchievements } from '@shared/rules/achievements';
import { depositItem, takeBagEntry, withdrawItem, type Bag } from '@shared/rules/inventory';
import { loadSharedStorage, saveSharedStorage } from '@shared/store/Store';
// 세션 교체 구조: 지금은 LocalSession(브라우저에서 시뮬레이션), 나중에 RemoteSession(서버 연결).
// 화면은 Session 인터페이스만 보고, 시뮬레이션이 어디서 돌아가는지 모른다.
import { World, TICK, type PlayerState } from '@shared/sim/World';
import type { Command, EntityId, GameEvent } from '@shared/sim/types';
import { normalizeSave, type SaveData } from '@shared/sim/save';
import type { Store } from '@shared/store/Store';
import type { MapId } from '@shared/data/maps';
import type { Element } from '@shared/data/elements';
import type { EliteAffix, MonsterId } from '@shared/data/monsters';
import { applyAction, BOSS_LOCKED, BOSS_LOCKED_MSG, type ActionResult, type MenuAction } from '@shared/rules/progress';
import { autoReport, isAuto, lockedPhase, newlyReady, questReadyText } from '@shared/rules/quests';
import { JANG_SEAT, MAPS } from '@shared/data/maps';
import { EM_FAREWELL } from '@shared/data/emberStory';
import { checkCond } from '@shared/rules/story';
import { morningOf, nightOf, timeInfo } from '@shared/sim/clock';
import { BOSSES, bossDef, roomDifficulty, type Difficulty } from '@shared/data/bosses';
import { questDef } from '@shared/data/quests';
import { CUTSCENES } from '@shared/data/cutscenes';

export interface Session {
  readonly playerId: EntityId;
  readonly save: SaveData;
  readonly world: World;
  /** 0~1, 마지막 틱과 다음 틱 사이 어디쯤인지 (그리기 보간용) */
  readonly alpha: number;
  me(): PlayerState;
  /** 직전 틱의 내 위치 (보간용) */
  prevPos(): { x: number; y: number };
  update(realDt: number, readCommand: () => Command): GameEvent[];
  /** 메뉴 행동 (상점, 퀘스트, 수업 등) */
  act(action: MenuAction): ActionResult;
  sharedBox(): Bag;
  shareMove(kind: 'deposit' | 'withdraw', index: number): ActionResult;
  /** 게임 안 시계 (테스트용 시간 당기기 포함) */
  nowMs(): number;
  returnHome(): boolean;
  /** 쓰러져 있을 때 [부활하기] */
  revive(): void;
  /** 탈것 타기·내리기 (탈 것 창). id 를 주면 그 탈것 */
  toggleMount(id?: string): boolean;
  /** 보스 메뉴: 열린 보스의 입장 포탈이 있는 맵으로 이동 */
  warpBoss(id: string): boolean;
  /** 보스 입장 포탈에서 난이도를 골라 보스 방으로 */
  enterBoss(id: string, difficulty: Difficulty): boolean;
  /** 물어보는 포탈에서 "예" */
  takePortal(to: MapId, toX: number, toY?: number): void;
  /** 인벤토리에서 포션 사용 (1·2번 키와 같음) */
  usePotion(kind: string): void;
  /** 인벤토리에서 폭죽 쓰기 */
  useFirework(): void;
  /** 인벤토리 칸을 캐릭터 자리 바닥에 버리기 */
  dropBag(index: number, n?: number): boolean;
  /** 컷신: 이야기용 진짜 몬스터 만들기 (x = 가운데), 붙잡아 둔 몬스터 풀기 */
  spawnStory(x: number, elem: Element | null, tag?: string, mob?: MonsterId, elite?: EliteAffix[], footY?: number): void;
  /** 잠든 보스 깨우기 (클릭): 가까우면 true */
  wakeBoss(): 'ok' | 'far' | null;
  holdAll(): void;
  releaseHeld(): void;
  /** 컷신 재생 중: 귀환·포탈·보스 이동·포션·폭죽·버리기·탈것을 전부 막고, 피해를 안 받음 */
  readonly cinematic: boolean;
  beginCutscene(id: string): void;
  endCutscene(): void;
  /** 컷신의 장면 전환 (막힘 없이 맵 이동) */
  cutGo(to: MapId, toX: number): void;
}

export class LocalSession implements Session {
  readonly playerId = 'p1';
  world!: World;
  alpha = 0;
  private acc = 0;
  private shared: Bag | null = null;
  private prev = { x: 0, y: 0 };
  private saveTimer = 0;
  private pending: GameEvent[] = [];
  cinematic = false;

  constructor(readonly save: SaveData, private store: Store) {
    // 보스 방에서 끝냈으면 (고른 난이도는 저장 안 함) 그 방에서 쓰러졌을 때 깨어나는 곳에서 시작
    const r = BOSSES.some(b => b.room === save.map) ? MAPS[save.map].respawn : undefined;
    // 컷신 도중에 껐으면: 시작했던 자리로 돌아감 (화면이 save.cutscene 을 보고 처음부터 재생).
    // 보스 방은 다시 들어갈 때 맵의 enterScene 이 처리
    const c = save.cutscene;
    if (c && CUTSCENES[c.id] && MAPS[c.map] && !BOSSES.some(b => b.room === c.map)) {
      Object.assign(save, normalizeSave(JSON.parse(c.before) as SaveData));
      this.enter(c.map, c.x, undefined, c.y);
    } else {
      delete save.cutscene;
      if (r) this.enter(r.map, r.x, undefined, r.y);
      else if (save.map === 'maple_ridge' && checkCond(save, EM_FAREWELL)) this.enter(save.map, JANG_SEAT.x, undefined, JANG_SEAT.y);
      else this.enter(save.map, 600);
    }
  }

  beginCutscene(id: string) {
    const p = this.me();
    this.cinematic = this.world.cinematic = true;
    this.world.resetCombat(p);
    // 타던 것에서 내리고, 쓰러지기 직전이면 일으켜 세움 (컷신 중에 쓰러지면 흐름이 깨짐)
    p.data.riding = null;
    p.vx = 0; p.downT = 0; p.stunT = 0; p.slowT = 0;
    p.hp = Math.max(1, p.hp);
    delete this.save.cutscene;
    this.save.cutscene = { id, map: this.world.mapId, x: Math.round(p.x + p.w / 2), y: Math.round(p.y + p.h), before: JSON.stringify(this.save) };
    void this.store.save(this.save);
  }

  endCutscene() {
    this.cinematic = this.world.cinematic = false;
    delete this.save.cutscene;
    this.checkBecomes();
    void this.store.save(this.save);
  }

  me() { return this.world.players.get(this.playerId)!; }
  prevPos() { return this.prev; }

  private enter(map: MapId, x: number, keep?: { hp: number; mp: number }, y?: number, difficulty?: Difficulty) {
    // 포탈 등으로 옮겨 갈 때는 콤보가 이어짐 (쓰러지거나 처음 들어올 때는 0)
    const old = keep ? this.world?.players.get(this.playerId) : undefined;
    this.world = new World(map, undefined, roomDifficulty(map, difficulty));
    this.world.cinematic = this.cinematic;
    const p = this.world.addPlayer(this.playerId, this.save, x, keep?.hp, keep?.mp, y);
    if (old) { p.hits = old.hits; p.hitsT = old.hitsT; p.mountCd = old.mountCd; }
    this.prev = { x: p.x, y: p.y };
    this.save.map = map;
    void this.store.save(this.save);
    this.checkBecomes();
  }

  /** 지금 맵이 조건에 따라 다른 맵으로 바뀌어야 하면 같은 자리로 옮김 (몬스터 없는 숲 → 있는 숲) */
  private checkBecomes() {
    if (this.cinematic) return;
    const b = MAPS[this.world.mapId].becomes;
    if (!b || !checkCond(this.save, b.when)) return;
    const me = this.me();
    this.pending.push(...this.world.takeEvents());
    this.enter(b.to, b.x ?? me.x, { hp: me.hp, mp: me.mp }, b.y ?? me.y + me.h);
    this.pending.push({ type: 'mapEnter', playerId: this.playerId, map: b.to });
  }

  nowMs() {
    const t = Date.now() + this.save.timeOffset;
    // 밤·아침 고정 퀘스트 중에는 그날 밤·아침 한가운데에 멈춤
    const lock = lockedPhase(this.save);
    return lock === 2 ? nightOf(t) : lock === 0 ? morningOf(t) : t;
  }

  private pushLogs(r: ActionResult) {
    for (const l of r.logs ?? []) this.pending.push({ type: 'log', playerId: this.playerId, text: l.text, color: l.color });
  }

  private logBossLocked() { this.pushLogs({ ok: false, logs: [{ text: BOSS_LOCKED_MSG }] }); }

  act(action: MenuAction): ActionResult {
    let r: ActionResult = { ok: false };
    if (BOSS_LOCKED.has(action.type) && this.world.inBossFight()) { this.logBossLocked(); return r; }
    // 레벨·스킬·장비 목표처럼 행동으로 끝나는 퀘스트 알림
    const ready = newlyReady(this.save, () => { r = applyAction(this.save, action, this.nowMs()); });
    for (const q of ready) {
      if (isAuto(this.save, q)) continue;
      if (!r.banner) r.banner = questReadyText(q, this.save);
      else this.pending.push({ type: 'banner', playerId: this.playerId, text: questReadyText(q, this.save), color: '#9ef0a0' });
    }
    // 자동 보고 퀘스트 (다음 퀘스트를 받자마자 끝나는 경우 포함)
    // 퀘스트 보상·받은 물건 → 시스템 로그
    this.pushLogs(r);
    for (const a of autoReport(this.save)) {
      if (a.banner) this.pending.push({ type: 'banner', playerId: this.playerId, text: a.banner, color: '#9ef0a0' });
      this.pushLogs(a);
    }
    if (r.ok) {
      this.world.refreshStats(this.me(), r.fullHeal);
      if (action.type === 'useReset') this.world.resetCombat(this.me());
      void this.store.save(this.save);
    }
    return r;
  }

  /** 공용 창고 (캐릭터끼리 같이 씀) */
  sharedBox(): Bag {
    if (!this.shared) this.shared = Array.from({ length: STORAGE_SIZE }, (_, i) => loadSharedStorage()?.[i] ?? null);
    return this.shared;
  }
  /** 공용 창고에 맡기기 / 꺼내기: 캐릭터 저장과 공용 창고를 같이 저장 */
  shareMove(kind: 'deposit' | 'withdraw', index: number): ActionResult {
    const box = this.sharedBox();
    const r = kind === 'deposit' ? depositItem(this.save, box, index) : withdrawItem(this.save, box, index);
    if (r.ok) { this.world.refreshStats(this.me()); saveSharedStorage(box); void this.store.save(this.save); }
    return r;
  }

  takePortal(to: MapId, toX: number, toY?: number) {
    if (!this.cinematic) this.move(to, toX, toY);
  }

  cutGo(to: MapId, toX: number) { this.move(to, toX); }

  private move(to: MapId, toX: number, toY?: number) {
    const { hp, mp } = this.me();
    this.enter(to, toX, { hp, mp }, toY);
    this.pending.push({ type: 'mapEnter', playerId: this.playerId, map: to });
  }

  usePotion(kind: string) { if (!this.cinematic) this.world.usePotion(this.me(), kind); }
  useFirework() { if (!this.cinematic && this.world.useFirework(this.me())) void this.store.save(this.save); }
  dropBag(index: number, n?: number) {
    const p = this.me();
    if (this.cinematic || p.hp <= 0) return false;
    // 보스전 중에는 장비를 못 버림
    const id = this.save.bag[index]?.id;
    if (id && itemDef(id)?.part && this.world.inBossFight()) { this.logBossLocked(); return false; }
    const e = takeBagEntry(this.save, index, n);
    if (!e) return false;
    this.world.dropEntry(p, e);
    this.world.refreshStats(p);
    void this.store.save(this.save);
    return true;
  }
  spawnStory(x: number, elem: Element | null, tag?: string, mob?: MonsterId, elite?: EliteAffix[], footY?: number) { this.world.spawnStory(x, elem, tag, true, mob, elite, footY); }
  wakeBoss(): 'ok' | 'far' | null {
    const e = this.world.enemies.find(o => !o.dead && o.dormant);
    if (!e) return null;
    const me = this.me();
    if (this.world.dormantNear(me, 280) !== e) return 'far';
    this.world.wakeBoss(e);
    return 'ok';
  }
  holdAll() { this.world.holdAll(); }
  releaseHeld() { this.world.releaseHeld(); }

  revive() { this.world.revive(this.playerId); }

  toggleMount(id?: string) {
    const ok = !this.cinematic && this.world.toggleMount(this.me(), id);
    if (ok) void this.store.save(this.save);
    return ok;
  }

  /** 결계 안이면 안내를 띄우고 true (귀환·보스 이동 막기) */
  private sealed() {
    const text = this.world.map.sealed;
    if (text) this.pushLogs({ ok: false, logs: [{ text }] });
    return !!text;
  }

  /** 학교로 돌아가기 */
  returnHome(): boolean {
    if (this.cinematic || this.sealed() || this.world.mapId === 'school') return false;
    const { hp, mp } = this.me();
    this.enter('school', 600, { hp, mp });
    this.pending.push({ type: 'mapEnter', playerId: this.playerId, map: 'school' });
    return true;
  }

  warpBoss(id: string): boolean {
    const b = bossDef(id);
    if (this.cinematic || this.sealed() || !b || !checkCond(this.save, b.unlock)) return false;
    this.takePortal(b.gate.map, b.gate.x);
    return true;
  }

  enterBoss(id: string, difficulty: Difficulty): boolean {
    const b = bossDef(id);
    const need = b?.open[difficulty];
    if (this.cinematic || this.sealed() || !b || (need && !checkCond(this.save, need))) return false;
    const { hp, mp } = this.me();
    this.enter(b.room, b.roomX, { hp, mp }, undefined, difficulty);
    this.pending.push({ type: 'mapEnter', playerId: this.playerId, map: b.room });
    return true;
  }

  update(realDt: number, readCommand: () => Command): GameEvent[] {
    const out: GameEvent[] = this.pending;
    this.pending = [];
    this.acc += Math.min(realDt, 0.25);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      const p = this.me();
      this.prev = { x: p.x, y: p.y };
      this.world.dayPhase = timeInfo(this.nowMs()).phase;
      const events = this.world.step(new Map([[this.playerId, readCommand()]]));
      for (const ev of events) {
        out.push(ev);
        // 완료 조건을 채우는 순간 장면 전용 맵으로 옮기고 컷신 (골렘 처치 → 결정체를 빼앗기는 장면)
        if (ev.type === 'questReady' && ev.playerId === this.playerId) {
          const sc = questDef(ev.quest)?.readyScene;
          if (sc) {
            // 이미 그 맵이면 옮기지 않고 컷신만 (합동 훈련실 등)
            if (this.world.mapId !== sc.map) {
              const { hp, mp } = this.me();
              this.enter(sc.map, sc.x, { hp, mp });
              out.push({ type: 'mapEnter', playerId: this.playerId, map: sc.map });
            }
            out.push({ type: 'cutscene', id: sc.cutsceneFor?.[this.save.cls] ?? sc.cutscene });
            break;
          }
        }
        if (ev.type === 'portal' && ev.playerId === this.playerId) {
          // 물어보는 포탈은 화면이 "예"를 누르면 takePortal
          if (ev.confirm || ev.boss || ev.choose) continue;
          const { hp, mp } = this.me();
          this.enter(ev.to, ev.toX, { hp, mp }, ev.toY);
          out.push({ type: 'mapEnter', playerId: this.playerId, map: ev.to });
          break;
        }
        if (ev.type === 'died' && ev.playerId === this.playerId) {
          // 맵에 정해진 곳(보스 방 → 공방 지하 등)이 있으면 거기서, 아니면 학교에서 깨어남
          const r = this.world.map.respawn;
          this.enter(r?.map ?? 'school', r?.x ?? 600, undefined, r?.y);
          out.push({ type: 'mapEnter', playerId: this.playerId, map: this.world.mapId });
          out.push({ type: 'banner', playerId: this.playerId, text: r ? '쓰러졌다…' : '쓰러졌다… 학교에서 깨어났다', color: '#ff8080' });
          break;
        }
      }
    }
    this.checkBecomes();
    // 일일 퀘스트 날짜 (내 컴퓨터 날짜가 바뀌면 일일 퀘스트를 다시 받을 수 있음)
    const day = dayKey(Date.now());
    if (this.save.dailyDay !== day) this.save.dailyDay = day;
    // 업적 달성 → 큰 글씨 알림
    for (const a of checkAchievements(this.save)) out.push({ type: 'banner', playerId: this.playerId, text: `업적 달성 「${a.name}」`, color: a.color ?? '#ffe066' });
    out.push(...this.pending.splice(0));
    this.alpha = this.acc / TICK;
    this.saveTimer += realDt;
    if (this.saveTimer > 5) { this.saveTimer = 0; void this.store.save(this.save); }
    return out;
  }
}
