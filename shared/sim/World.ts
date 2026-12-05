// 맵 하나 = 방 하나. 화면(Phaser)·DOM을 모르는 순수 시뮬레이션.
// 지금은 브라우저(LocalSession)가 돌리고, 나중에는 서버가 같은 코드를 돌린다.
import { BOSS_WAKE_DELAY } from '../data/bosses';
import { GROUND_Y, MAPS, type MapDef, type MapId } from '../data/maps';
import { BASIC_TARGETS, GIDUNG, SKILLS, WARRIOR_CHAIN, WARRIOR_CALL, DOWN_TIME, COMBO, HINT, PASSIVE, unlockLevel, CLASSES, DEFENSE, MOVE_SKILL } from '../data/classes';
import { ELEMENTS, REACTIONS, STRONG_AGAINST, reactionKey, type Element } from '../data/elements';
import { FIREWORK, POTION, POTIONS, dropChance, itemDef, potionIds, type PotionKind } from '../data/items';
import { BAG_FULL, addItem, countItem, equipBonus, hasWeapon, heldTool, putBagEntry, removeItem, type BagEntry } from '../rules/inventory';
import { GATHER, GATHER_NODES } from '../data/gather';
import { rollOptions } from '../rules/gear';
import { questDef, type QuestDef } from '../data/quests';
import { autoReport, isAuto, newlyReady, questReadyText, questState, questsOnGather, questsOnKill, questsOnVisit, resetKillCounts, readyQuestIds } from '../rules/quests';
import { checkCond, mapNpcs, mapPickups, mapPortals } from '../rules/story';
import { DIFFICULTIES, BOSS_DIFF, BOSS_SUMMONS, bossRefLevel, type Difficulty } from '../data/bosses';
import { atkScale, hpScale, levelPenalty } from '../data/curve';
import { type EliteAffix } from '../data/monsters';
import { MONSTERS, MONSTER_AI, CORVUS_AI, CROUCH_TOP, GRAVEN_AI, TRUE_CORVUS, CORVUS_HARD, CORVUS_STORY, CORVUS_NORMAL, corvusAuraRadius, corvusAuraOut, SLIME_AI, SNAIL_AI, SLOW_DEBUFF, CHARGER_AI, SPAR_AI, FLYER_AI, BEE_GATHER, GOLEM_AI, GOLEM_NORMAL, GOLEM_HARD, BOSS_ORB, ELITE, ELITE_AFFIXES, DUMMY, COIN, ITEM_DROP, expGapMult, type MonsterId } from '../data/monsters';
import { stepBody, overlaps, JUMP_VELOCITY, GRAVITY, type Bounds, type Solid } from './physics';
import { emptyCommand, type Command, type EntityId, type Fx, type GameEvent } from './types';
import { deriveStats, type DerivedStats, type SaveData } from './save';
import { gainExp, keySkill, learned, passiveLv, skillKeyOf, skillLevel } from '../rules/progress';
import { isElem, isEmber } from '../rules/job';
import { EL_METEOR, EL_MYSTIC, EL_ORDER, EL_PENTA, EL_RESON, EMBER_CALL, EMBER_CHAIN, EMBER_MIRROR, EMBER_WHEEL, EMBER_WILL, FIRE_SWORD, FREEZE } from '../data/job';
import type { Ally, Attack, Coin, Enemy, Firework, Hitbox, Meteor, PentaCircle, PlayerState, Projectile, Rect, Tornado, Trap, Vortex, Wheel } from './entities';
import type { HitboxSpec, ProjSpec, SkillWorld } from './skills/types';
import { CLASS_SKILLS } from './skills';
import { CHARGE_SKILLS, startGrapple } from './skills/archer';
import { mulberry32, type Rng } from './rng';
import { HIT_COMBO, comboExpMult } from '../data/combo';
import { ALLY, ALLY_AI, NPC_ALLY } from '../data/allies';
import { CLASSMATE } from '../data/npcs';
import { ELINBOT } from '../data/elemStory';
import type { ClassId } from '../data/classes';
import { SUB } from '../data/substats';
import { MOUNT, MOUNTS } from '../data/mounts';

export type { PlayerState, Enemy, Coin, Projectile, Vortex, Tornado, Trap, Wheel } from './entities';
export const TICK = 1 / 60;

const cx = (o: { x: number; w: number }) => o.x + o.w / 2;
const cy = (o: { y: number; h: number }) => o.y + o.h / 2;

/** 원소 상성 배율 (기획서 3장) */
export function elemMult(atk: Element | null, target: Enemy) {
  if (!atk || !target.elem) return 1;
  if (atk === target.elem) return target.elemental ? 0.25 : 1;
  if (STRONG_AGAINST[atk] === target.elem) return target.elemental ? 2 : 1.1;
  if (STRONG_AGAINST[target.elem] === atk) return target.elemental ? 0.5 : 0.9;
  return 1;
}

/** 난이도를 안 고른 맵: 배수 없음 */
const NO_DIFFICULTY: (typeof DIFFICULTIES)[Difficulty] = { name: '', hp: 1, dmg: 1, exp: 1, gold: 1 };

export class World implements SkillWorld {
  readonly map: MapDef;
  readonly solids: Solid[];
  readonly players = new Map<EntityId, PlayerState>();
  readonly enemies: Enemy[] = [];
  /** 컷신 재생 중: 플레이어는 피해를 받지 않음 */
  cinematic = false;
  /** 같이 싸우는 동급생 (맵 allies) */
  allies: Ally[] = [];
  coins: Coin[] = [];
  hitboxes: Hitbox[] = [];
  projectiles: Projectile[] = [];
  vortices: Vortex[] = [];
  tornadoes: Tornado[] = [];
  /** 화륜 (불씨지기 설치기) */
  wheels: Wheel[] = [];
  /** 엘리멘탈리스트 펜타 서클 · 메테오 */
  pentas: PentaCircle[] = [];
  meteors: Meteor[] = [];
  traps: Trap[] = [];
  fireworks: Firework[] = [];
  /** 채집물 (맵 gathers). t > 0 = 캔 뒤 다시 생기기까지 남은 시간 (그동안 안 보임) */
  gathers: { id: number; x: number; y: number; node: string; t: number }[] = [];
  private timers: { t: number; fn: () => void; owner: PlayerState }[] = [];
  time = 0;
  readonly rng: Rng;
  private events: GameEvent[] = [];
  /** 보스 방 천장 보안장치: 조준 중이면 dir (고정된 방향), aimT = 발사까지 */
  /** dir 이 있으면 조준 중: locked 전에는 플레이어를 따라가고(track 초), locked 뒤에는 고정 → aimT 초 뒤 발사 */
  orb: { x: number; y: number; t: number; aimT: number; track: number; locked: boolean; dir: { x: number; y: number } | null } | null = null;
  /** 보스 패턴 예고 (반투명 상자). 화면 그리기용 */
  warns: { x: number; y: number; w: number; h: number; t: number; life: number; color: string; boss?: boolean }[] = [];
  /** 천장 잔해 (노멀부터): t 가 warn 이 되면 떨어짐 */
  rubble: { x: number; t: number }[] = [];
  private rubbleT = 0;
  /** 던전 방: 지금 웨이브 번호, 다음 웨이브까지 남은 시간, 다 잡았는지 (던전이 아니면 처음부터 true) */
  wave = 0;
  private waveT = -1;
  cleared = true;
  private sparTicks = 0;
  /** 코르버스 칼날 부메랑: 나간 거리(dist)가 max 가 되면 되돌아옴(back), 주인에게 닿으면 사라짐. hit = 이번 방향에 맞은 플레이어 */
  blades: { id: string; owner: string; x: number; dir: 1 | -1; dist: number; max: number; back: boolean; hit: Set<string> }[] = [];
  /** (진) 코르버스 마기 기둥 (t = 예고부터 지난 시간) · 전설행동 바닥 파동 */
  pillars: { x: number; t: number; hit?: Set<string> }[] = [];
  shockwaves: { x: number; dir: 1 | -1; hit: Set<string>; small?: boolean }[] = [];
  /** 하드 코르버스 (CORVUS_HARD): 마기 파도 양옆 기둥 벽 (안쪽 x, rise = 솟아오른 정도 0~1) · 정화 구슬 · 결계(구체를 깬 자리) · 결계 즉사 (charge 준비 / attack 시전, 화면 그리기용) */
  magiWalls: { l: number; r: number; rise: number } | null = null;
  cleanseOrbs: { id: string; x: number; y: number; t: number }[] = [];
  barrier: { x: number; t: number } | null = null;
  crowStorm: { ph: 'charge' | 'attack'; t: number; len: number } | null = null;
  /** 큰 패턴 준비 중 화면 위 경고 문구 · 왼쪽 대사 칸 (없으면 null) */
  bossAlert: { text: string; shout?: string } | null = null;
  /** 코르버스 단검: fly 날아감 → stuck 벽에 박힘 → shake 떨림(회수 준비) → back 직선으로 돌아옴 */
  daggers: { id: string; owner: string; x: number; dir: 1 | -1; st: 'fly' | 'stuck' | 'shake' | 'back'; t: number; hit: Set<string> }[] = [];
  /** 그레이븐 깃털 (작은 탄) */
  feathers: { id: string; x: number; y: number; vx: number; vy: number }[] = [];
  /** 그레이븐 폭풍 날갯짓: 바람이 부는 중이면 (그레이븐 자리, 남은 시간). 화면 그리기용 */
  gust: { x: number; t: number } | null = null;
  /** 보안장치가 쏜 탄 */
  orbShots: { id: string; x: number; y: number; vx: number; vy: number }[] = [];
  private nextId = 1;
  /** 지금 시간대 (0 아침 · 1 낮 · 2 밤, clock.ts). 세션이 매 틱 넣어 줌 (성실한 꿀벌처럼 시간대에 따라 나오는 몬스터) */
  dayPhase: 0 | 1 | 2 = 1;

  /** 플레이어·몬스터가 움직일 수 있는 범위 (맵 walk) */
  readonly bounds: Bounds;
  /** 난이도 배수 (보스 방에서 고른 난이도, 그 밖은 보통) */
  readonly diff: (typeof DIFFICULTIES)[Difficulty];

  /** difficulty: 보스 방에서 고른 난이도. 없으면(사냥터·던전) 몬스터 표 수치 그대로 */
  constructor(readonly mapId: MapId, seed = Date.now(), readonly difficulty?: Difficulty) {
    this.rng = mulberry32(seed);
    this.diff = difficulty ? DIFFICULTIES[difficulty] : NO_DIFFICULTY;
    this.map = MAPS[mapId];
    const [l, r] = this.map.walk ?? [0, this.map.width];
    this.bounds = { l, r, top: (this.map.top ?? 0) - 200 };
    this.solids = [
      { x: 0, y: GROUND_Y, w: this.map.width, h: 200, ground: true },
      ...this.map.platforms.map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h ?? 14 })),
    ];
    for (const sp of this.map.spawns) {
      const e = this.spawnEnemy(sp.mob, sp.x, sp.elem ?? null, sp.y);
      e.once = sp.once;
      e.tag = sp.tag;
      if (sp.dormant) { e.dormant = true; e.held = true; }
      if (sp.rare) { e.base = sp.mob; e.rare = sp.rare; }
      // 맵에 들어올 때는 정예 없음 (정해 둔 자리만). 정예 뽑기는 죽고 다시 나올 때부터
      if (sp.elite) this.makeElite(e, sp.elite);
    }
    this.gathers = (this.map.gathers ?? []).map((g, id) => ({ id, x: g.x, y: g.y ?? GROUND_Y, node: g.node, t: 0 }));
    if (this.map.waves) { this.cleared = false; this.spawnWave(0); }
    if (this.map.spar) {
      const sp = this.map.spar, e = this.spawnEnemy(sp.mob, sp.x - MONSTERS[sp.mob].w / 2, null);
      e.once = true; e.dir = -1; e.leapCd = this.range(SPAR_AI.every);
    }
    if (this.map.orb) this.orb = { x: this.map.orb.x, y: this.map.orb.y, t: 0, aimT: 0, track: 0, locked: false, dir: null };
    this.rubbleT = this.range(GOLEM_NORMAL.rubbleEvery);
  }

  // ===================== 입장 · 퇴장 =====================
  addPlayer(id: EntityId, data: SaveData, x: number, hp?: number, mp?: number, y = GROUND_Y): PlayerState {
    const stats = deriveStats(data);
    const p: PlayerState = {
      id, name: data.name, data, stats, x, y: y - 46, w: 28, h: 46, vx: 0, vy: 0, face: 1,
      onGround: false, drop: 0, plat: null, hp: hp ?? stats.maxHp, mp: mp ?? stats.maxMp,
      cmd: emptyCommand(), potionCd: { hp: 0, mp: 0 }, warnCd: 0, action: null, cd: {}, lockT: 0, buffer: null,
      lastHit: null, hits: 0, hitsT: 0, combo: 0, cbWindow: 0, callStep: 0, callT: 0, callSet: 'base', emberCast: null, fireSwordT: 0, castSeq: 0, elemIdx: Number.isInteger(data.elemIdx) ? Math.abs(data.elemIdx!) % EL_ORDER.length : 0, arcana: { n: 0, t: 0, used: [] }, invT: 0, downT: 0, hurt: 0, stunT: 0, slowT: 0, rot: 0, hpCut: 0, crouch: false, buffT: 0, chainArrow: null, ropeTo: null, mountCd: 0,
    };
    this.players.set(id, p);
    if (this.map.noMount) data.riding = null;
    // 동급생 (내 직업이 아닌 둘): 플레이어 뒤에
    if (this.map.allies && !this.allies.length) {
      const others = (Object.keys(CLASSMATE) as ClassId[]).filter(c => c !== data.cls);
      this.allies = others.map((cls, i) => ({ id: `a${i}`, cls, npc: CLASSMATE[cls], x: x - ALLY_AI.follow * (i + 1), face: 1, cd: 0.5 + i * 0.4, swing: 0, walking: false }));
    }
    // 결계전: 들어올 때마다 (쓰러짐·다시 접속 포함) 웨이브가 처음부터라 처치 수도 처음부터
    if (this.map.sealed) resetKillCounts(data, this.map.waves!.flat().map(sp => sp.mob));
    // 가기 퀘스트: 이 맵에 들어오면 완료
    for (const q of questsOnVisit(data, this.mapId)) this.questReady(p, q);
    return p;
  }

  /** 퀘스트를 다 했을 때 큰 글씨 알림 (누구에게 보고하는지) */
  private questReady(p: PlayerState, q: QuestDef) {
    this.events.push({ type: 'questReady', playerId: p.id, quest: q.id });
    // 자동 보고 퀘스트는 바로 보고 (다음 퀘스트도 바로 받음)
    if (isAuto(p.data, q)) {
      for (const r of autoReport(p.data)) {
        if (r.banner) this.events.push({ type: 'banner', playerId: p.id, text: r.banner, color: '#9ef0a0' });
        if (r.statsChanged) this.refreshStats(p, r.fullHeal);
        for (const l of r.logs ?? []) this.log(p, l.text, l.color);
      }
      return;
    }
    this.events.push({ type: 'banner', playerId: p.id, text: questReadyText(q, p.data), color: '#9ef0a0' });
  }

  removePlayer(id: EntityId) {
    const p = this.players.get(id);
    this.players.delete(id);
    if (!p) return;
    // 이 사람이 건 출혈·씨앗·덫은 같이 사라짐
    this.traps = this.traps.filter(o => o.owner !== p);
    this.wheels = this.wheels.filter(o => o.owner !== p);
    this.pentas = this.pentas.filter(o => o.owner !== p);
    this.meteors = this.meteors.filter(o => o.owner !== p);
    for (const e of this.enemies) { if (e.bleed?.owner === p) e.bleed = null; if (e.seed?.owner === p) e.seed = null; if (e.burns) e.burns = e.burns.filter(b => b.owner !== p); }
  }

  /** 틱 밖에서 생긴 이벤트(입장 때 퀘스트 완료 등)를 꺼냄 */
  takeEvents() { const out = this.events; this.events = []; return out; }

  /** 레벨·능력치가 바뀌면 다시 계산 */
  refreshStats(p: PlayerState, fullHeal = false) {
    p.stats = deriveStats(p.data);
    if (fullHeal) { p.hp = p.stats.maxHp; p.mp = p.stats.maxMp; }
    p.hp = Math.min(p.hp, p.stats.maxHp);
    p.mp = Math.min(p.mp, p.stats.maxMp);
  }

  /** 스킬트리 초기화 등으로 배운 스킬이 바뀌면 진행 중인 전투 상태를 푼다 */
  /** 쓰러져 있을 때 [부활하기]: 다음 틱에 바로 깨어남 */
  revive(id: EntityId) {
    const p = this.players.get(id);
    if (p && p.downT > 0) p.downT = Math.min(p.downT, 1e-6);
  }

  resetCombat(p: PlayerState) {
    p.cd = {}; p.action = null; p.buffer = null; p.lockT = 0; p.combo = 0; p.cbWindow = 0; p.callStep = 0; p.callT = 0; p.lastHit = null; p.emberCast = null; p.fireSwordT = 0;
    p.buffT = 0; p.chainArrow = null; p.ropeTo = null;
    this.hitboxes = this.hitboxes.filter(h => h.owner !== p);
    this.projectiles = this.projectiles.filter(o => o.owner !== p);
    this.timers = this.timers.filter(o => o.owner !== p);
    this.traps = this.traps.filter(o => o.owner !== p);
    this.wheels = this.wheels.filter(o => o.owner !== p);
    this.pentas = this.pentas.filter(o => o.owner !== p);
    this.meteors = this.meteors.filter(o => o.owner !== p);
    p.arcana = { n: 0, t: 0, used: [] };
  }

  /**
   * 이야기용 몬스터: 컷신이 그 자리에 진짜 몬스터를 만든다. 한 번만 나오고, held 면 컷신이 끝날 때까지 가만히.
   * x = 가운데. 만든 몬스터 id 를 돌려준다.
   */
  spawnStory(x: number, elem: Element | null, tag?: string, held = true, mob?: MonsterId, elite?: EliteAffix[], footY?: number) {
    const m: MonsterId = mob ?? (elem ? 'slime_elem' : 'slime');
    // footY: 발이 닿는 높이 (발판 위 등, 없으면 땅)
    const e = this.spawnEnemy(m, x - MONSTERS[m].w / 2, elem, footY === undefined ? undefined : footY - MONSTERS[m].h - 1);
    e.tag = tag; e.held = held; e.once = true;
    if (elite?.length) { this.makeElite(e, elite); e.x = x - e.w / 2; e.y = GROUND_Y - e.h; }
    return e.id;
  }

  /** 붙잡아 둔 몬스터 풀기 (컷신 끝) */
  releaseHeld() { for (const e of this.enemies) if (!e.dormant && !(e.wakeT && e.wakeT > 0)) e.held = false; }

  /** 잠든 보스 근처인지 (플레이어 몸 기준) */
  dormantNear(p: PlayerState, rangeX = 140) {
    return this.enemies.find(e => !e.dead && e.dormant && Math.abs(cx(e) - cx(p)) < rangeX + e.w / 2) ?? null;
  }

  /** 잠든 보스 깨우기: 잠시 뒤 싸움 시작 */
  wakeBoss(e: Enemy) {
    e.dormant = false; e.wakeT = BOSS_WAKE_DELAY;
    this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff3030', r0: 10, r1: 120, life: BOSS_WAKE_DELAY });
  }
  /** 보스전 중: 깨어난 보스가 살아 있음 (스킬·장비 교체를 막음) */
  inBossFight() { return this.enemies.some(e => !e.dead && !e.dormant && !!MONSTERS[e.mob].boss); }
  /** 컷신 동안 몬스터를 모두 붙잡아 둠 (끝나면 releaseHeld) */
  holdAll() { for (const e of this.enemies) if (!e.dead) e.held = true; }

  private spawnEnemy(mob: MonsterId, x: number, elem: Element | null, y?: number) {
    const def = MONSTERS[mob];
    const sy = y ?? GROUND_Y - def.h;
    const hpK = this.hpMul(mob);
    const e: Enemy = {
      id: `e${this.nextId++}`, mob, x, y: sy, w: def.w, h: def.h, vx: 0, vy: 0, onGround: false, drop: 0, plat: null,
      elem, elemental: !!def.elemental, maxHp: Math.round(def.hp * hpK), hp: Math.round(def.hp * hpK),
      dir: this.rng() < 0.5 ? -1 : 1, turnT: 1 + this.rng() * 2, hopT: this.rng() * 2, stun: 0, record: null,
      dead: false, deadT: 0, spawnX: x, spawnY: sy, speed: this.range(def.speed), leap: 'none', leapT: 0,
      leapCd: this.patternCd(mob), pulled: false,
    };
    this.enemies.push(e);
    return e;
  }

  // ===================== 틱 =====================
  /** 고정 틱 한 번 진행. 명령은 플레이어별. */
  step(commands: Map<EntityId, Command>): GameEvent[] {
    const dt = TICK;
    this.time += dt;
    // 컷신 중: 즉사 장치처럼 HP 를 직접 깎는 것까지 틱 끝에 되돌림
    const keep = this.cinematic ? [...this.players.values()].map(p => ({ p, hp: p.hp })) : null;
    for (const p of this.players.values()) this.stepPlayer(p, commands.get(p.id) ?? emptyCommand(), dt);
    this.stepEnemies(dt);
    this.stepAllies(dt);
    // 화륜은 판정을 만든 틱에 바로 맞도록 판정 처리 앞에서
    this.stepWheels(dt);
    this.stepPentas(dt);
    this.stepMeteors(dt);
    this.stepHitboxes(dt);
    this.stepProjectiles(dt);
    this.stepVortices(dt);
    this.stepTornadoes(dt);
    this.stepTraps(dt);
    this.fireworks = this.fireworks.filter(f => (f.t += dt) < FIREWORK.fuse + FIREWORK.rise + FIREWORK.burst);
    for (const g of this.gathers) if (g.t > 0) g.t = Math.max(0, g.t - dt);
    this.stepWaves(dt);
    this.stepSpar();
    this.stepOrb(dt);
    this.stepBlades(dt);
    this.stepDaggers(dt);
    this.stepFeathers(dt);
    this.stepPillars(dt);
    this.stepCorvusHard(dt);
    this.stepShockwaves(dt);
    this.stepCorvusRot(dt);
    this.stepTimers(dt);
    this.stepCoins(dt);
    for (const k of keep ?? []) { k.p.hp = Math.max(k.p.hp, k.hp); k.p.downT = 0; k.p.stunT = 0; k.p.slowT = 0; }
    const out = this.events;
    this.events = [];
    return out;
  }

  private stepPlayer(p: PlayerState, cmd: Command, dt: number) {
    // 이동기(질풍참 돌진·사슬 화살 끌려가기 등 무적 행동)가 이번 틱에 끝나도 이번 틱까지는 무적
    const invAtStart = !!(p.action && p.action.inv);
    // 쓰러짐: 조작 불가, 시간이 다 되면 깨어나는 곳으로
    const wasDown = p.downT > 0;
    if (wasDown) {
      cmd = emptyCommand();
      p.downT -= dt;
      if (p.downT <= 0) { p.downT = 0; this.events.push({ type: 'died', playerId: p.id }); }
    }
    // 기절: 조작 불가
    if (p.stunT > 0) { p.stunT = Math.max(0, p.stunT - dt); cmd = emptyCommand(); }
    if (p.slowT > 0) p.slowT = Math.max(0, p.slowT - dt);
    p.cmd = cmd;
    p.drop = Math.max(0, p.drop - dt);
    p.potionCd.hp = Math.max(0, p.potionCd.hp - dt);
    p.potionCd.mp = Math.max(0, p.potionCd.mp - dt);
    p.mountCd = Math.max(0, p.mountCd - dt);
    p.warnCd = Math.max(0, p.warnCd - dt);
    p.invT = Math.max(0, p.invT - dt);
    p.hurt = Math.max(0, p.hurt - dt);
    p.cbWindow = Math.max(0, p.cbWindow - dt);
    p.fireSwordT = Math.max(0, p.fireSwordT - dt);
    // 아르카나: 시간이 다 되면 중첩이 한꺼번에 사라짐
    if (p.arcana.t > 0) { p.arcana.t -= dt; if (p.arcana.t <= 0) { p.arcana.t = 0; p.arcana.n = 0; } }
    // 검사 연타 호출: 초식 동작 중에는 시간이 안 줄고, 사이에 평타를 섞어도 이어짐
    if (!p.action || p.action.name === 'ilseom' || p.action.name === 'basic' || p.action.name === 'ember_slash') p.callT = Math.max(0, p.callT - dt);
    // 콤보: 정해진 시간 동안 못 맞히면 끊김
    if (p.hits > 0) { p.hitsT -= dt; if (p.hitsT <= 0) p.hits = 0; }
    // 기민함(부스탯): 공격 뒤 쉬는 시간도 빨리 끝남
    p.lockT = Math.max(0, p.lockT - dt * (1 + p.stats.aspd));
    // 마력 해방: 쿨타임 2배속, 끝나면 그때부터 해방 쿨타임
    if (p.buffT > 0) {
      p.buffT -= dt;
      if (p.buffT <= 0) { p.buffT = 0; p.cd.haebang = SKILLS.haebang.cd * (1 - p.stats.cdr); this.float(cx(p), p.y - 26, '해방 종료', '#aaaaaa', 14); }
    }
    const rate = p.buffT > 0 ? 2 : 1;
    for (const s in p.cd) p.cd[s] = Math.max(0, p.cd[s] - dt * (s === 'haebang' ? 1 : rate));
    if (!p.action || p.action.name !== 'grapple') p.ropeTo = null;
    const cs = CLASS_SKILLS[p.data.cls];
    p.mp = Math.min(p.stats.maxMp, p.mp + p.stats.regen * dt);
    if (this.map.safe) p.hp = Math.min(p.stats.maxHp, p.hp + 6 * hpScale(p.data.level) * dt);
    if (p.stats.hpRegen > 0 && p.hp > 0) p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.hpRegen * dt);

    for (const k of cmd.potionPressed) this.usePotion(p, k);
    if (cmd.mountPressed) this.toggleMount(p);
    const riding = !!p.data.riding;

    // ↑ : NPC 대화 / 포탈
    if (cmd.upPressed && !p.action && p.hurt <= 0) {
      // 탈것을 타고 있으면 NPC 대화·줍기는 안 되고 포탈만
      const npc = riding ? null : this.npcNear(p);
      if (npc) { this.events.push({ type: 'interact', playerId: p.id, npc: npc.id }); return; }
      const pick = riding ? null : this.pickupNear(p);
      if (pick && p.onGround) { this.takePickup(p, pick); return; }
      const sleeper = riding ? null : this.dormantNear(p);
      if (sleeper && p.onGround) { this.wakeBoss(sleeper); return; }
      const bee = riding ? null : this.workerNear(p);
      if (bee && p.onGround) { this.startWorkerGather(p, bee); return; }
      const tree = this.treeNear(p);
      if (tree) { this.finishGather(p, tree); return; }
      const portal = this.portalNear(p);
      if (portal?.closed && p.onGround) { this.warn(p, portal.closed); return; }
      if (portal && p.onGround) { this.events.push({ type: 'portal', playerId: p.id, to: portal.to, toX: portal.toX, toY: portal.toY, confirm: portal.confirm, boss: portal.boss, choose: portal.choose }); return; }
    }

    // 촉매 시험 (마법사 1막): C (모바일·키보드 A 칸도) = 촉매 전환 (엘리멘탈 시프트와 같음)
    const trial = !!this.map.catalyst;
    if (trial && (cmd.swapPressed || cmd.skillPressed.includes('A')) && !riding) {
      if (!p.action && p.lockT <= 0) this.tryStart(p, 'el_shift');
      else p.buffer = { name: 'el_shift', t: this.time, call: false };
    }
    // 스킬 입력. 공격이 완전히 끝나기 전 입력은 무효, 끝나기 0.2초 전 입력만 끝나자마자 실행(버퍼)
    for (const key of riding ? [] : cmd.skillPressed) {
      const bound = p.data.skillKeys[key];
      if (!bound) continue;
      // 맞는 무기가 없으면(맨손·채집 도구) Z 말고는 못 씀
      if (key !== 'Z' && !hasWeapon(p.data)) continue;
      // 촉매 시험: Z 말고는 잠김
      if (trial && key !== 'Z') continue;
      const name = trial ? this.trialSkill(p, key) : keySkill(p.data, key), a = p.action;
      if (!name) { this.warn(p, `Lv ${unlockLevel(p.data.cls, bound)}에 배울 수 있어`); continue; }
      // 원소 기둥 토네이도가 제자리에 있을 때 한 번 더 누르면 바라보는 방향으로 지면을 따라 움직이기 시작
      if (name === 'gidung') { const tn = this.tornadoes.find(o => o.owner === p && o.dir === 0); if (tn) { tn.dir = p.face; continue; } }
      // 사슬 화살이 날아가는 중 한 번 더 누르면 끌려감
      if (name === 'sasl' && p.chainArrow && !p.chainArrow.dead && !(a && a.name === 'aim')) { startGrapple(this, p); continue; }
      // 조준·충전·돌진·끌려가는 중에는 다른 스킬 완전 무효
      if (a && (a.name === 'aim' || a.name === 'charge' || a.name === 'dash' || a.name === 'grapple')) continue;
      const remain = (a ? a.dur - a.t : 0) + p.lockT;
      // 검사: 월참 키 · 화염검기 키는 연타 호출 키
      const call = p.data.cls === 'warrior' && (name === WARRIOR_CALL[0] || name === EMBER_CALL[0]);
      const next = call ? this.callNext(p, name) : name;
      if (!a && p.lockT <= 0 && !this.holdInput(p, next)) this.tryStart(p, name, false, call);
      // 궁수 충전: 쏜 직후에 눌러도 바로 당기기 시작 (발사는 쉬는 시간이 지난 뒤)
      else if (p.data.cls === 'archer' && CHARGE_SKILLS.includes(name) && (!a || a.name === 'recover') && p.hurt <= 0) this.tryStart(p, name);
      // 연타 호출은 누른 때의 다음 초식으로 담아 둠 (실행 전에 이어지는 시간이 끝나도 그 초식)
      else if (remain <= 0.2) p.buffer = { name: next, t: this.time, call };
    }

    // 안전장치: 행동이 비정상적으로 길어지면 풀기
    if (p.action && p.action.t > (p.action.name === 'charge' ? 6 : 2.5)) { p.action = null; p.vx = p.vy = 0; }
    if (!Number.isFinite(p.lockT) || p.lockT > 3) p.lockT = 0;
    const a = p.action;
    if (a) {
      // 기민함(부스탯): 공격·시전·충전 동작이 빨라짐 (이동기·무적 동작·조준은 그대로)
      a.t += dt * (a.inv || a.noGravity ? 1 : 1 + p.stats.aspd);
      if (a.events) for (const ev of a.events) if (!ev.done && a.t >= ev.at) { ev.done = true; ev.fn(); }
      a.update?.(dt);
      if (p.action === a && a.t >= a.dur) { p.action = null; a.end?.(); }
    }
    if (!p.action && p.lockT <= 0 && p.buffer && !this.holdInput(p, p.buffer.name)) {
      const b = p.buffer; p.buffer = null;
      if (this.time - b.t < 0.35) this.tryStart(p, b.name, false, b.call);
    }
    // 기본기(기본 공격·일섬·마력탄) 키를 누르고 있으면 연타
    if (!riding && !p.action && p.lockT <= 0 && p.hurt <= 0) {
      const z = cmd.skillHeld.filter(k => k === 'Z' || hasWeapon(p.data)).map(k => (trial ? this.trialSkill(p, k) : keySkill(p.data, k))).find(n => n && cs.auto.includes(n));
      if (z) this.tryStart(p, z, true);
    }

    // 이동
    const walkMul = p.action ? cs.walk[p.action.name] : undefined;
    if (p.action && walkMul !== undefined && p.hurt <= 0) {
      // 검사·궁수: 공격 중에도 이동 (바라보는 방향은 공격 방향 유지)
      if (cmd.move) p.vx = cmd.move * this.walkSpeed(p) * walkMul;
      else if (p.onGround && p.action.name !== 'ilseom' && p.action.name !== 'wolcham') p.vx = 0;
      if (cmd.jumpPressed && p.onGround && !p.action.noGravity) p.vy = JUMP_VELOCITY;
    }
    // 앉기: 땅에서 ↓ 를 누르고 있으면 멈춰서 방향만 돌린다 (↓+점프는 발판 내려가기 그대로)
    p.crouch = !p.action && p.hurt <= 0 && p.onGround && cmd.down;
    if (!p.action) {
      if (p.hurt > 0) p.vx *= 1 - 5 * dt;
      else {
        p.vx = p.crouch ? 0 : cmd.move * this.walkSpeed(p);
        if (cmd.move) p.face = cmd.move;
        if (cmd.jumpPressed && p.onGround) {
          const onPlatform = p.plat && !p.plat.ground && p.y + p.h < GROUND_Y - 2;
          if (cmd.down && onPlatform) p.drop = 0.25;
          else p.vy = JUMP_VELOCITY;
        }
      }
    }
    stepBody(p, dt, this.solids, this.bounds, !(p.action && p.action.noGravity));

    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.vx) || !Number.isFinite(p.vy)) {
      p.action = null; p.x = 300; p.y = GROUND_Y - p.h; p.vx = p.vy = 0;
    }

    // 몬스터와 부딪히면 피해
    // 이동기 무적은 다 막음. 몸통 접촉 무적은 보스 돌진을 못 막음
    if (!this.cinematic && !riding && !invAtStart && !(p.action && p.action.inv)) {
      for (const e of this.enemies) {
        if (e.dead || e.held || MONSTERS[e.mob].ai === 'dummy' || MONSTERS[e.mob].ai === 'seal' || MONSTERS[e.mob].ai === 'spar' || MONSTERS[e.mob].gather || !overlaps(p, e)) continue;
        // 3연 달려들기 이동 중(순식간에 이동)에는 몸통 접촉 피해 없음
        if (e.mob === 'true_corvus' && e.pat === 'lunge' && e.ph === 2) continue;
        // 골렘 돌진에 맞으면 기절
        const charging = e.pat === 'charge' && e.leap === 'leap';
        if (p.invT > 0 && !(charging && p.touchInv)) continue;
        const grit = this.gritRoll(p);
        const dmg = this.gritDmg(grit, this.guardDmg(p, this.defDmg(p, charging || this.isBossMob(e.mob) ? this.mobDmg(charging ? GOLEM_AI.chargeDmg : this.touchDmg(e)) : this.fieldDmg(this.touchDmg(e)))));
        p.hp -= dmg;
        this.float(cx(p), p.y - 10, `-${dmg}`, '#ff6b6b', 18);
        if (charging) { p.stunT = GOLEM_AI.stunTime; this.float(cx(p), p.y - 34, '기절', '#ffd84a', 18, 1.2); }
        p.touchInv = !charging;
        // 하드 코르버스 마기 까마귀: 부딪힐 때마다 침식 +1
        if (e.mob === 'magi_crow') this.addRot(p, 1);
        if (grit || this.armorRoll(p)) p.invT = 0.6;
        else {
          p.invT = 1.0; p.hurt = 0.3; p.action = null;
          const dir = Math.sign(cx(p) - cx(e)) || 1;
          p.vx = dir * 280; p.vy = -320;
        }
        break;
      }
    }
    if (p.hp <= 0 && !wasDown) {
      // 쓰러짐: 쓰러져 있는 동안 무적 (몸통 접촉 무적이 아니라서 골렘 돌진도 막음)
      p.hp = 0;
      this.resetCombat(p);
      p.downT = DOWN_TIME; p.invT = DOWN_TIME + 1; p.touchInv = false; p.stunT = 0; p.slowT = 0; p.rot = 0; p.hpCut = 0; p.hits = 0;
    }
  }

  // ===================== 스킬 =====================
  private slotOf(p: PlayerState, skill: string) {
    // 불씨지기 초식은 따로 (2식부터라 한 칸 밀림)
    const em = EMBER_CHAIN.indexOf(skill);
    if (em >= 0) return em + 1;
    // 검사는 연계 순서(5초식), 나머지는 기본 스킬 순서
    const list = p.data.cls === 'warrior' ? WARRIOR_CHAIN : CLASSES[p.data.cls].skills;
    return Math.max(0, list.indexOf(skill));
  }

  /** 연타 호출 키를 눌렀을 때 나갈 초식 (이어지는 중이면 다음 것) */
  private callNext(p: PlayerState, name: string) {
    const set = EMBER_CALL.includes(name) ? 'ember' : 'base';
    return p.callT > 0 && p.callSet === set ? (set === 'ember' ? EMBER_CALL : WARRIOR_CALL)[p.callStep] : name;
  }

  /** 오의는 방금 설치한 화륜의 첫 타격이 나온 뒤에 (바로 이어 눌러도 연계가 되게) */
  private holdInput(p: PlayerState, name: string) {
    return name === 'ember_cross' && p.emberCast?.order === 3 && this.wheels.some(o => o.owner === p && o.seq === p.emberCast?.seq && o.n === 0);
  }

  /** 촉매 시험: Z 는 지금 평타 원소로 쏘는 마력탄 (프리마 볼트와 같은 동작), 다른 키는 잠김 */
  private trialSkill(p: PlayerState, key: string): string | null {
    if (key !== 'Z') return null;
    return p.data.cls === 'mage' ? 'el_bolt' : keySkill(p.data, 'Z');
  }

  private tryStart(p: PlayerState, name: string, silent = false, call = false) {
    // 연타 호출: 이어지는 중이면 다음 초식
    if (call) name = this.callNext(p, name);
    if (call && !learned(p.data, name)) { if (!silent) this.warn(p, `Lv ${unlockLevel(p.data.cls, name)}에 배울 수 있어`); return false; }
    if (name === 'gather') return this.startGather(p, silent);
    const sk = SKILLS[name], cs = CLASS_SKILLS[p.data.cls];
    const can = cs.can[name]?.(this, p);
    if (can !== undefined && can !== true) { if (!silent) this.warn(p, can); return false; }
    if ((p.cd[name] ?? 0) > 0) { if (!silent) this.warn(p, '쿨타임'); return false; }
    const mpCost = sk.mp * (1 - p.stats.mpCost);
    if (p.mp < mpCost) { if (!silent) this.warn(p, 'MP 부족'); return false; }
    const start = cs.start[name];
    if (!start) { if (!silent) this.warn(p, '아직 못 쓰는 스킬이야'); return false; }
    p.mp -= mpCost;
    // 마력 해방의 쿨타임은 버프가 끝난 뒤부터
    // 마력 순환(부스탯): 쿨타임 감소
    if (sk.cd && name !== 'haebang') p.cd[name] = sk.cd * (1 - p.stats.cdr);
    const order = this.slotOf(p, name);
    // 연계 보너스는 검사 전용. 불씨지기 초식은 앞 초식(화염검기부터)이 맞았을 때만
    const ember = EMBER_CHAIN.includes(name), prev = p.emberCast;
    const chain = p.data.cls === 'warrior' && (ember
      ? !!(prev && prev.order < order && this.time - prev.hitT < this.comboWindow(p))
      : !!(p.lastHit && this.time - p.lastHit.t < this.comboWindow(p) && order > p.lastHit.order));
    if (ember) p.emberCast = { order, seq: this.nextId++, hitT: -Infinity };
    // 검사 초식 순서: 일섬 → 월참 → 질풍참 → 회류참이 이어져야(연계) 천붕이 열린다
    // 불씨베기는 일섬 자리 (제1초)
    if (name === 'ilseom' || name === 'ember_slash') p.combo = 1;
    else if (name === 'wolcham') p.combo = chain && p.combo === 1 ? 2 : 0;
    else if (name === 'jilpung') p.combo = chain && p.combo === 2 ? 3 : 0;
    else if (name === 'hoeryu') p.combo = chain && p.combo === 3 ? 4 : 0;
    else p.combo = 0;
    if (p.data.cls === 'warrior') {
      const set = ember ? 'ember' : 'base', list = ember ? EMBER_CALL : WARRIOR_CALL, i = list.indexOf(name);
      // 호출 키로 썼거나, 이어지는 중에 다음 초식을 제 키로 쓴 것
      if (i >= 0 && (call || (p.callT > 0 && p.callSet === set && i === p.callStep))) {
        // 맞히지 않아도 초식이 이어진 것으로 쳐서 회류참 뒤 천붕이 열림
        if (!ember && name !== 'cheonbung') p.combo = i + 2;
        p.callSet = set;
        p.callStep = (i + 1) % list.length;
        // 오의를 아직 안 배웠으면 4식에서 끝
        if (list[p.callStep] === 'ember_cross' && !learned(p.data, 'ember_cross')) p.callStep = 0;
        p.callT = p.callStep ? this.comboWindow(p) : 0;
      } else if (name !== 'ilseom' && name !== 'basic' && name !== 'ember_slash') p.callT = 0;
    }
    // 시전 번호 (오원소 공명: 시전 한 번에 1중첩)
    p.castSeq = this.nextId++;
    start(this, p, chain);
    return true;
  }

  /** 연계 인정 시간·보너스 (검의 길 패시브로 늘어남) */
  private comboWindow(p: PlayerState) { return COMBO.window + PASSIVE.geomgil.window * passiveLv(p.data, 'geomgil'); }
  private comboBonus(p: PlayerState) { return COMBO.bonus + PASSIVE.geomgil.bonus * passiveLv(p.data, 'geomgil'); }

  // SkillWorld 구현 (스킬 코드가 쓰는 것들)
  private skillMult(p: PlayerState, skill: string) {
    return skill === 'basic' || skill === 'punch' ? 1 : 1 + 0.1 * (skillLevel(p.data, skill) - 1);
  }
  addHB(p: PlayerState, h: HitboxSpec) {
    this.hitboxes.push({
      dx: 0, dy: 0, w: 0, h: 0, cast: p.castSeq, ...h, max: this.basicLimit(p, h.skill)?.max ?? h.max,
      owner: p, face: h.face ?? p.face, order: h.order ?? 0, chain: h.chain ?? false, t: 0, hit: new Set(), sm: this.skillMult(p, h.skill),
    });
  }
  private basicLimit(p: PlayerState, skill: string | undefined) {
    const L = BASIC_TARGETS[p.data.cls];
    return L && skill && L.skills.includes(skill) ? L : undefined;
  }
  addProj(p: PlayerState, s: ProjSpec): Projectile {
    const L = this.basicLimit(p, s.skill);
    const o: Projectile = {
      id: `j${this.nextId++}`, kind: s.kind, x: s.x, y: s.y, ang: Math.atan2(s.vy, s.vx), speed: Math.hypot(s.vx, s.vy),
      range: s.range, traveled: 0, size: s.size, len: s.len, pierce: s.pierce, hit: new Set(), dead: false,
      owner: p, face: Math.sign(s.vx) || p.face, coef: s.coef, elem: s.elem, order: s.order ?? 0, chain: s.chain ?? false, kb: s.kb,
      sm: this.skillMult(p, s.skill), skill: s.skill, exec: s.exec, only: s.only, tall: s.tall, max: s.max, seq: s.seq, cast: p.castSeq,
      splash: L?.splash ? { r: L.splash, n: L.max - 1 } : undefined,
    };
    this.projectiles.push(o);
    return o;
  }
  /** 소용돌이 가운데는 맵 안으로 (화살이 맵 밖에서 터지면 몬스터를 맵 밖으로 끌고 가던 것, 2026-12-01) */
  addVortex(_p: PlayerState, v: Vortex) { v.x = Math.max(this.bounds.l, Math.min(this.bounds.r, v.x)); this.vortices.push(v); }
  addTornado(t: Tornado) { t.cast ??= t.owner.castSeq; this.tornadoes.push(t); }
  /** 펜타 서클: 내 앞 (몸 높이 그대로), 시전자당 1개 */
  addPenta(p: PlayerState) {
    const S = EL_PENTA, x = Math.max(this.bounds.l + S.r, Math.min(this.bounds.r - S.r, cx(p) + p.face * S.dist));
    this.pentas = this.pentas.filter(o => o.owner !== p);
    this.pentas.push({ id: `pc${this.nextId++}`, owner: p, x, y: cy(p), t: 0, n: 0, cast: p.castSeq });
  }
  /** 펜타 서클: first 뒤 every 초마다 원 안을 때림. 원소는 불부터 순서대로 (오원소 공명 중첩 제한 없음) */
  private stepPentas(dt: number) {
    const S = EL_PENTA;
    for (const o of this.pentas) {
      o.t += dt;
      if (o.t < S.life && o.t >= S.first + S.every * o.n - 1e-6) {
        const elem = EL_ORDER[o.n % EL_ORDER.length];
        o.n++;
        this.addHB(o.owner, {
          abs: { x: o.x - S.r, y: o.y - S.r, w: S.r * 2, h: S.r * 2 }, r: S.r, max: S.max, coef: S.coef, elem, cast: o.cast, freeStack: true,
          kb: 0, launch: -60, life: 0.01, light: true, face: 1, skill: 'el_penta',
        });
        this.fx({ kind: 'ring', x: o.x, y: o.y, color: ELEMENTS[elem].color, r0: S.r * 0.3, r1: S.r, life: 0.3 });
      }
    }
    this.pentas = this.pentas.filter(o => o.t < S.life);
  }
  /** 메테오: (x0, y0) 에서 땅 (x1, y1) 로 떨어짐 */
  addMeteor(p: PlayerState, x1: number, y1: number) {
    const S = EL_METEOR;
    this.meteors.push({ id: `mt${this.nextId++}`, owner: p, x0: x1 - p.face * S.back, y0: y1 - S.high, x1, y1, t: 0, n: 0, cast: p.castSeq, face: p.face });
  }
  /** 메테오: 떨어지는 동안 every 초마다 지나는 자리를 때림 (원소 안 묻힘), 땅에 닿으면 큰 한 방 */
  private stepMeteors(dt: number) {
    const S = EL_METEOR;
    for (const o of this.meteors) {
      o.t += dt;
      const k = Math.min(1, o.t / S.fall), x = o.x0 + (o.x1 - o.x0) * k, y = o.y0 + (o.y1 - o.y0) * k;
      if (k < 1 && o.t >= S.every * (o.n + 1)) {
        o.n++;
        this.addHB(o.owner, {
          abs: { x: x - S.pathR, y: y - S.pathR, w: S.pathR * 2, h: S.pathR * 2 }, r: S.pathR, coef: S.pathCoef, elem: 'fire', noAttach: true, cast: o.cast,
          kb: 0, launch: -40, life: 0.01, light: true, face: o.face, skill: 'el_meteor',
        });
      }
      if (k >= 1) {
        this.addHB(o.owner, {
          abs: { x: o.x1 - S.r, y: o.y1 - S.r, w: S.r * 2, h: S.r * 2 }, r: S.r, max: S.max, coef: S.coef, elem: 'fire', cast: o.cast,
          kb: 260, launch: -380, radial: true, life: 0.05, face: o.face, skill: 'el_meteor',
        });
        this.fx({ kind: 'ring', x: o.x1, y: o.y1 - 20, color: ELEMENTS.fire.color, r0: 20, r1: S.r * 1.2, life: 0.45 });
        this.fx({ kind: 'flame', x: o.x1 - S.r, y: o.y1, w: S.r * 2, h: 70, color: ELEMENTS.fire.color, life: 0.6 });
        this.events.push({ type: 'shake', amount: 7 });
      }
    }
    this.meteors = this.meteors.filter(o => o.t < S.fall);
  }
  addWheel(p: PlayerState, chain: boolean, seq?: number) {
    this.wheels = this.wheels.filter(o => o.owner !== p);
    this.wheels.push({ id: `w${this.nextId++}`, owner: p, x: cx(p), y: cy(p), t: 0, n: 0, chain, seq });
  }
  /** 화륜: 시전자 몸에 붙어 first 뒤 every 초마다 반지름 안을 때림. attach 번째 타격만 불 부착 */
  private stepWheels(dt: number) {
    const S = EMBER_WHEEL;
    for (const o of this.wheels) {
      o.t += dt;
      if (o.owner.downT <= 0) {
        o.x = cx(o.owner);
        o.y = cy(o.owner);
      }
      if (o.n < S.ticks && o.t >= S.first + S.every * o.n - 1e-6) {
        o.n++;
        this.addHB(o.owner, {
          abs: { x: o.x - S.r, y: o.y - S.r, w: S.r * 2, h: S.r * 2 }, r: S.r, max: S.max, coef: S.coef, elem: 'fire', noAttach: !S.attach.includes(o.n),
          order: 3, chain: o.chain, seq: o.seq, kb: 0, launch: -60, life: 0.01, light: true, face: 1, skill: 'ember_wheel',
        });
      }
    }
    this.wheels = this.wheels.filter(o => o.t < S.life);
  }
  surfaceBelow(x: number, y: number) {
    let best = Infinity;
    for (const s of this.solids) if (x >= s.x && x <= s.x + s.w && s.y >= y && s.y < best) best = s.y;
    return best === Infinity ? GROUND_Y : best;
  }
  hitRadius(p: PlayerState, x: number, y: number, r: number, coef: number, skill: string) {
    const atk: Attack = { owner: p, face: p.face, coef, elem: null, order: 0, chain: false, kb: 0, sm: this.skillMult(p, skill), skill };
    for (const e of this.enemies) if (!e.dead && Math.hypot(cx(e) - x, cy(e) - y) <= r) this.hitEnemy(e, atk);
  }
  addTrap(p: PlayerState, x: number) {
    const H = HINT.deot, mine = this.traps.filter(o => o.owner === p);
    if (mine.length >= H.max) this.traps = this.traps.filter(o => o !== mine[0]);
    this.traps.push({ id: `t${this.nextId++}`, owner: p, x, y: p.y + p.h, w: 44, elem: this.elemOf(p, 'deot'), t: 0 });
  }
  /** 나중 타격도 걸어 둔 때의 시전 번호로 (사이에 다른 스킬을 써도) */
  later(p: PlayerState, t: number, fn: () => void) {
    const seq = p.castSeq;
    this.timers.push({ t, owner: p, fn: () => { const cur = p.castSeq; p.castSeq = seq; try { fn(); } finally { p.castSeq = cur; } } });
  }
  nearestFront(p: PlayerState, range: number) {
    let best: Enemy | null = null, bd = Infinity;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = cx(e) - cx(p), dy = cy(e) - cy(p);
      if (dx * p.face < -10 || Math.abs(dx) > range || Math.abs(dy) > 220) continue;
      const d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  fx(f: Fx) { this.events.push({ type: 'fx', fx: f }); }
  float(x: number, y: number, text: string, color: string, size?: number, life?: number) {
    this.events.push({ type: 'float', x, y, text, color, size, life });
  }
  /** 몬스터가 맞은 데미지 숫자. 돌려준 이벤트에 원소 반응을 덧붙일 수 있음 */
  private hitFloat(e: Enemy, dmg: number, color: string, size: number, crit = false) {
    const ev: Extract<GameEvent, { type: 'float' }> = { type: 'float', x: cx(e), y: e.y - 8, text: `${dmg}`, color, size, stack: e.id, crit };
    this.events.push(ev);
    return ev;
  }
  chainText(p: PlayerState, skill: string, chain: boolean) {
    if (chain) this.float(cx(p), p.y - 30, `연계 제${this.slotOf(p, skill) + 1}초 ${SKILLS[skill].name}`, '#ffffff', 16, 0.8);
  }
  elemOf(p: PlayerState, skill: string) { return p.data.learned[skill] ?? null; }
  learned(p: PlayerState, skill: string) { return learned(p.data, skill); }
  held(p: PlayerState, skill: string) { const k = skillKeyOf(p.data, skill); return !!k && p.cmd.skillHeld.includes(k); }

  warn(p: PlayerState, text: string) {
    if (p.warnCd > 0) return;
    p.warnCd = 0.6;
    this.float(cx(p), p.y - 26, text, '#dddddd', 14);
  }

  // ===================== 공격 판정 =====================
  hitboxRect(h: Hitbox): Rect {
    if (h.abs) return h.abs;
    const p = h.owner;
    if (h.center) return { x: cx(p) - h.w / 2, y: cy(p) - h.h / 2, w: h.w, h: h.h };
    const x = h.face > 0 ? cx(p) + h.dx : cx(p) - h.dx - h.w;
    return { x, y: cy(p) + h.dy, w: h.w, h: h.h };
  }

  private stepHitboxes(dt: number) {
    for (const h of this.hitboxes) {
      h.t += dt;
      const r = this.hitboxRect(h);
      // 마릿수 제한이 있으면 가까운 적부터
      // 가까운 기준점: 고정 판정이면 그 가운데, 아니면 플레이어
      const ox = h.abs ? r.x + r.w / 2 : cx(h.owner), oy = h.abs ? r.y + r.h / 2 : cy(h.owner);
      const list = h.max === undefined ? this.enemies : [...this.enemies].sort((a, b) => Math.hypot(cx(a) - ox, cy(a) - oy) - Math.hypot(cx(b) - ox, cy(b) - oy));
      for (const e of list) {
        if (h.max !== undefined && h.hit.size >= h.max) break;
        if (e.dead || h.hit.has(e.id) || (h.only && e.id !== h.only) || !overlaps(r, e)) continue;
        if (h.parts && !h.parts.some(q => overlaps(q, e))) continue;
        if (h.r !== undefined && Math.hypot(ox - Math.max(e.x, Math.min(e.x + e.w, ox)), oy - Math.max(e.y, Math.min(e.y + e.h, oy))) > h.r) continue;
        h.hit.add(e.id);
        this.hitEnemy(e, h);
      }
    }
    this.hitboxes = this.hitboxes.filter(h => h.t < h.life);
  }

  private stepProjectiles(dt: number) {
    for (const o of this.projectiles) {
      if (o.dead) continue;
      if (o.orbit && !this.steerOrbit(o, dt)) continue;
      // 사슬 화살: 최대 길이에서 멈춰 잠시 남음 (이동기 타이밍을 맞추기 쉽게)
      if (o.stay !== undefined) { o.stay -= dt; if (o.stay <= 0) o.dead = true; continue; }
      const step = o.speed * dt;
      o.x += Math.cos(o.ang) * step; o.y += Math.sin(o.ang) * step; o.traveled += step;
      const th = o.tall ?? o.size, r = { x: o.x - o.size / 2, y: o.y - th / 2, w: o.size, h: th };
      for (const e of this.enemies) {
        if (o.max !== undefined && o.hit.size >= o.max) break;
        if (e.dead || o.hit.has(e.id) || (o.only && e.id !== o.only) || !overlaps(r, e)) continue;
        o.hit.add(e.id);
        this.hitEnemy(e, o);
        if (o.splash) this.splashHit(o);
        if (!o.pierce) {
          o.dead = true;
          const col = o.elem ? ELEMENTS[o.elem].color : '#dddddd';
          // 마력탄·마법사 기본 공격: 동그란 몸이 찌그러지며 터짐 (mana_burst). 기본 공격은 작게
          if (o.kind === 'orb' && (o.skill === 'madan' || o.skill === 'basic' || o.skill === 'el_bolt')) this.fx({ kind: 'anim', anim: 'mana_burst', x: o.x, y: o.y, face: o.face, color: col, scale: o.skill === 'basic' ? 0.8 : 1, life: 0.4 });
          else this.fx({ kind: 'ring', x: o.x, y: o.y, color: col, r0: 4, r1: 26, life: 0.2 });
          break;
        }
      }
      if (o.traveled >= o.range) { if (o.kind === 'chain') o.stay = MOVE_SKILL.sasl.stay; else o.dead = true; }
    }
    for (const p of this.players.values()) if (p.chainArrow?.dead) p.chainArrow = null;
    this.projectiles = this.projectiles.filter(o => !o.dead);
  }

  /** 터진 자리에서 가까운 적을 더 때림 */
  private splashHit(o: Projectile) {
    const { r, n } = o.splash!;
    const dist = (e: Enemy) => Math.hypot(o.x - Math.max(e.x, Math.min(e.x + e.w, o.x)), o.y - Math.max(e.y, Math.min(e.y + e.h, o.y)));
    const near = this.enemies.filter(e => !e.dead && !o.hit.has(e.id) && dist(e) <= r).sort((a, b) => dist(a) - dist(b)).slice(0, n);
    for (const e of near) { o.hit.add(e.id); this.hitEnemy(e, o); }
  }

  /** 궤도탄: 몸 주위를 돌다가 가까운 적을 찾으면 쫓아감. false = 이번 틱은 날아가지 않음 */
  private steerOrbit(o: Projectile, dt: number) {
    const H = HINT.gwedo, own = o.owner, orb = o.orbit!;
    const near = (x: number, y: number) => {
      let best: Enemy | null = null, bd = H.range;
      for (const e of this.enemies) {
        if (e.dead || e.held) continue;
        const d = Math.hypot(cx(e) - x, cy(e) - y);
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    };
    if (!o.target) {
      orb.t -= dt; orb.ang += 4.5 * dt;
      o.x = cx(own) + Math.cos(orb.ang) * H.r; o.y = cy(own) - 6 + Math.sin(orb.ang) * H.r;
      if (orb.t <= 0 || !this.players.has(own.id) || own.downT > 0) { o.dead = true; return false; }
      const e = near(cx(own), cy(own));
      if (!e) return false;
      if (orb.wait > 0) { orb.wait -= dt; return false; }
      o.target = e.id;
    }
    let e = this.enemies.find(x => x.id === o.target);
    if (!e || e.dead) {
      e = near(o.x, o.y) ?? undefined;
      if (!e) { o.dead = true; return false; }
      o.target = e.id;
    }
    o.ang = Math.atan2(cy(e) - o.y, cx(e) - o.x);
    return true;
  }

  /** 덫: 설치 뒤 잠깐 지나면 작동. 몬스터가 밟으면 불 = 폭발, 땅 = 묶기 */
  private stepTraps(dt: number) {
    const H = HINT.deot;
    this.traps = this.traps.filter(tr => {
      tr.t += dt;
      if (tr.t > H.life) return false;
      if (tr.t < H.arm) return true;
      const r = { x: tr.x - tr.w / 2, y: tr.y - 40, w: tr.w, h: 40 };
      if (!this.enemies.some(e => !e.dead && !e.held && overlaps(r, e))) return true;
      const p = tr.owner, c = tr.elem ? ELEMENTS[tr.elem].color : '#dddddd';
      if (tr.elem === 'earth') {
        this.addHB(p, { abs: { x: tr.x - 60, y: tr.y - 70, w: 120, h: 70 }, coef: H.rootCoef, elem: tr.elem, kb: 0, launch: -60, root: H.rootTime, life: 0.05, face: 1, skill: 'deot' });
        this.fx({ kind: 'flame', x: tr.x - 60, y: tr.y, w: 120, h: 40, color: c, life: 0.5 });
      } else {
        this.addHB(p, { abs: { x: tr.x - H.boomW / 2, y: tr.y - 110, w: H.boomW, h: 110 }, coef: H.boomCoef, elem: tr.elem, kb: 220, launch: -420, life: 0.05, face: 1, skill: 'deot' });
        this.fx({ kind: 'ring', x: tr.x, y: tr.y - 30, color: c, r0: 10, r1: H.boomW * 0.6, life: 0.4 });
        this.events.push({ type: 'shake', amount: 4 });
      }
      return false;
    });
  }

  /** 원소 기둥 토네이도: tick 마다 범위 안 적을 때리고, 움직이는 중이면 지면을 따라 이동 (맵 끝·발판 끝에서 반대로) */
  private stepTornadoes(dt: number) {
    const G = GIDUNG;
    for (const o of this.tornadoes) {
      o.t += dt;
      if (o.dir) {
        const nx = o.x + o.dir * G.speed * dt, hw = G.w / 2;
        // 바닥 밖(발판 끝)이나 맵 끝이면 방향을 바꿈
        const off = nx - hw < this.bounds.l || nx + hw > this.bounds.r || Math.abs(this.surfaceBelow(nx, o.by - 1) - o.by) > 1;
        if (off) o.dir = -o.dir; else o.x = nx;
      }
      o.tick -= dt;
      if (o.tick <= 0 && o.t < o.life) {
        o.tick += G.tick;
        if (this.players.has(o.owner.id)) this.addHB(o.owner, { abs: { x: o.x - G.w / 2, y: o.by - G.h, w: G.w, h: G.h }, coef: G.coef, elem: o.elem, kb: 0, launch: G.launch, life: 0.05, light: true, skill: 'gidung', cast: o.cast });
      }
    }
    this.tornadoes = this.tornadoes.filter(o => o.t < o.life);
  }

  /** 소용돌이: 범위 안 몬스터를 가운데로 끌어당김 */
  private stepVortices(dt: number) {
    for (const v of this.vortices) {
      v.t += dt;
      for (const e of this.enemies) {
        if (e.dead || MONSTERS[e.mob].boss || MONSTERS[e.mob].ai === 'dummy' || MONSTERS[e.mob].ai === 'spar') continue;
        const dx = v.x - cx(e), dy = v.y - cy(e);
        if (Math.hypot(dx, dy) > v.r) continue;
        const f = Math.min(1, dt * 7);
        e.x += dx * f; e.y += dy * f; e.vx = 0; e.vy = 0; e.stun = 0.3; e.pulled = true; e.leap = 'none';
        e.x = Math.max(this.bounds.l, Math.min(this.bounds.r - e.w, e.x));
      }
    }
    this.vortices = this.vortices.filter(v => v.t < v.life);
  }

  private stepTimers(dt: number) {
    const due: (() => void)[] = [];
    for (const o of this.timers) { o.t -= dt; if (o.t <= 0) due.push(o.fn); }
    this.timers = this.timers.filter(o => o.t > 0);
    for (const fn of due) fn();
  }

  /** 엘린봇 2.0 원소 실드: 처음 · change 초마다 · 깨진 뒤 broken 초가 지나면 다른 원소로 */
  private stepElShield(e: Enemy, dt: number) {
    if (e.elShield === undefined) e.elShieldT = 0;
    e.elShieldT = (e.elShieldT ?? 0) - dt;
    if (e.elShieldT > 0) return;
    const prev = e.elShield ?? e.elShieldLast, list = EL_ORDER.filter(x => x !== prev);
    e.elShield = list[Math.floor(this.rng() * list.length)];
    e.elShieldT = ELINBOT.change;
    e.record = e.elShield;
  }

  private hitEnemy(e: Enemy, h: Attack) {
    if (e.dormant || (e.wakeT && e.wakeT > 0) || MONSTERS[e.mob].ai === 'spar') return;
    const p = h.owner;
    if (MONSTERS[e.mob].gather) this.angerWorker(e);
    // 엘린봇 2.0 원소 실드: 실드 원소와 반응하는 원소로 맞혀야 깨짐 (그 반응은 아래에서 그대로 터짐), 아니면 막힘
    if (e.mob === 'elinbot' && e.elShield === undefined) this.stepElShield(e, 0);
    if (e.elShield) {
      e.record = e.elShield;
      if (!h.elem || h.noAttach || h.elem === e.elShield || !REACTIONS[reactionKey(e.elShield, h.elem)]) {
        this.float(cx(e), e.y - 24, '실드', '#9a9ab0', 15, 0.5);
        this.events.push({ type: 'hit', enemyId: e.id, heavy: false, reaction: false });
        return;
      }
      e.elShieldLast = e.elShield;
      e.elShield = null;
      e.elShieldT = ELINBOT.broken;
      this.float(cx(e), e.y - 44, '실드 파괴', ELEMENTS[h.elem].color, 22, 1.2);
    }
    // 기절(취약) 중인 보스는 피해 배수
    const weak = e.groggy && e.groggy > 0 ? GOLEM_AI.groggyMult : e.mob === 'true_corvus' && e.pat === 'tired' && e.phase === 2 && (e.shield ?? 1) <= 0 ? TRUE_CORVUS.tiredMult : 1;
    // 원소 공명 (마법사 패시브): 마지막으로 맞은 원소와 다른 원소
    const res = h.elem && e.record && e.record !== h.elem ? PASSIVE.gongmyeong.bonus * passiveLv(p.data, 'gongmyeong') : 0;
    // 치명타 (궁수 패시브)
    const critLv = passiveLv(p.data, 'crit');
    const crit = this.rng() < PASSIVE.crit.chance * critLv + p.stats.crit;
    // 명경지수: 연계로 이은 섬광참·화륜·일륜십자섬
    const mirror = EMBER_MIRROR.skills.includes(h.skill) && learned(p.data, 'ember_mirror') ? EMBER_MIRROR.bonus : 0;
    let base = (h.skill === 'punch' ? p.stats.punchAtk : p.stats.atk) * h.coef * h.sm * (h.chain ? 1 + this.comboBonus(p) + mirror : 1) * (0.92 + this.rng() * 0.16) * weak * (1 + res) * (crit ? PASSIVE.crit.mult + p.stats.critDmg : 1) * (1 + (MONSTERS[e.mob].boss ? p.stats.boss : p.stats.mob))
      // 아르카나 (오원소 공명): 중첩당 피해 + (반응 피해에도)
      * (1 + EL_RESON.dmg * p.arcana.n);
    // 그림자 화살: 잃은 HP 비례 추가 피해
    if (h.exec) base += Math.min((e.maxHp - e.hp) * h.exec.pct, p.stats.atk * h.exec.cap) * h.sm;
    // 나보다 레벨이 높은 일반 몬스터: 주는 피해 감소
    base *= this.penaltyOn(p, e);
    // 정예 강철: 받는 피해 감소
    if (e.elite?.includes('iron')) base *= ELITE.affixes.iron.taken;
    // (진) 코르버스: 오라 밖에서 때리면 피해 감소 · 2페이즈 마기 실드가 조금씩 깎임 (탈진 중엔 크게)
    if (e.mob === 'true_corvus') {
      base *= this.auraTaken(e, p);
      if ((e.shield ?? 0) > 0) {
        const S = this.storyCorvus ? CORVUS_STORY.shield : this.hardCorvus ? (this.difficulty === 'hard_lite' ? CORVUS_HARD.shield.lite : CORVUS_HARD.shield) : { hit: TRUE_CORVUS.shieldHit, hitTired: TRUE_CORVUS.shieldHitTired };
        e.shield = Math.max(0, (e.shield ?? 0) - (e.pat === 'tired' ? S.hitTired : S.hit));
        if (e.shield <= 0) this.float(cx(e), e.y - 44, '마기 실드 파괴', '#c080ff', 22, 1.4);
      }
    }
    const m = elemMult(h.elem, e);
    // 불씨의 의지: 불·빛 직접 타격 (반응 피해에는 안 붙음)
    const d = Math.max(1, Math.round(base * m * (1 + this.willBonus(p, h.elem))));
    e.hp -= d;
    if (e.pat === 'legend' && e.ph === 7) e.graceDmg = (e.graceDmg ?? 0) + d;
    const col = h.elem ? ELEMENTS[h.elem].color : '#c8c8e0';
    // 크기는 타격 무게(큰 스킬)만. 상성은 표시 안 함, 치명타는 별로 표시
    const num = this.hitFloat(e, d, col, h.coef >= 2.5 ? 23 : 19, crit);
    let dealt = d;
    let reaction = false;
    // 원소 반응: 마지막으로 맞은 원소 + 이번 원소
    if (h.elem && !h.noAttach && e.record && e.record !== h.elem) {
      const r = REACTIONS[reactionKey(e.record, h.elem)];
      if (r) {
        reaction = true;
        const rm = elemMult(r.element, e);
        // 원소 공명(부스탯): 반응 피해 +
        const will = r.name === EMBER_WILL.reactionName && isEmber(p.data) ? EMBER_WILL.reaction : 0;
        // 원소의 비의: 반응 피해 +
        const mystic = isElem(p.data) && learned(p.data, 'el_mystic') ? EL_MYSTIC.react : 0;
        const rd = Math.max(1, Math.round(base * 0.5 * rm * (1 + p.stats.react) * (1 + will) * (1 + mystic)));
        e.hp -= rd;
        dealt += rd;
        const rc = ELEMENTS[r.element].color;
        // 같은 적·같은 반응이 0.5초 안에 또 터지면 이름만 생략 (마지막으로 이름을 띄운 시점 기준)
        const showName = !e.lastReactName || e.lastReactName.name !== r.name || this.time - e.lastReactName.t >= 0.5;
        if (showName) e.lastReactName = { name: r.name, t: this.time };
        num.react = {
          ...(showName ? { name: r.name, nameColor: rc } : {}),
          text: `${rd}`,
          color: ELEMENTS[h.elem].color,
          color2: ELEMENTS[e.record].color,
        };
        this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: rc, r0: 10, r1: 70, life: 0.35 });
        if (isElem(p.data)) this.addArcana(p, h);
      }
    }
    if (h.elem && !h.noAttach) e.record = h.elem;
    // 정예 분노: HP 가 절반 아래로 내려가면 빨라지고 세짐
    if (e.elite?.includes('rage') && !e.raged && e.hp > 0 && e.hp < e.maxHp * ELITE.affixes.rage.below) {
      e.raged = true; e.speed *= ELITE.affixes.rage.speed;
      this.float(cx(e), e.y - 30, '분노', '#ff5040', 20, 1.0);
    }
    // 보스·강철 정예는 밀리지 않고 경직 없음
    if (!MONSTERS[e.mob].boss && !e.elite?.includes('iron') && MONSTERS[e.mob].ai !== 'dummy') {
      if (h.radial) { e.vx = (Math.sign(cx(e) - cx(p)) || h.face) * h.kb; e.vy = h.launch ?? -140; }
      else if (h.kbAng !== undefined) { e.vx = Math.cos(h.kbAng) * h.face * h.kb; e.vy = Math.min(-150, Math.sin(h.kbAng) * h.kb); }
      else { e.vx = h.face * h.kb; e.vy = h.launch ?? -140; }
      e.stun = h.launch && h.launch < -300 ? 0.7 : 0.3;
      e.leap = 'none';
    }
    // 스킬별 효과
    if (h.root && !MONSTERS[e.mob].boss) { e.root = h.root; e.vx = 0; }
    if (h.freeze && !MONSTERS[e.mob].boss) e.freeze = Math.max(e.freeze ?? 0, h.freeze);
    if (h.skill === 'hyeolseom') {
      const H = HINT.hyeolseom;
      e.bleed = { t: H.bleedTime + 0.05, tick: H.tick, dmg: Math.max(1, Math.round(p.stats.atk * H.tickCoef * h.sm * this.penaltyOn(p, e))), owner: p, elem: h.elem };
    }
    if (e.seed?.owner === p && h.skill !== 'ssiat') {
      e.seed.dmg += dealt;
      if (e.seed.dmg >= HINT.ssiat.burstDmg * atkScale(p.data.level)) this.burstSeed(e);
    }
    if (h.skill === 'ssiat') {
      for (const o of this.enemies) if (o.seed?.owner === p) o.seed = null;
      e.seed = { owner: p, dmg: 0, elem: h.elem };
    }
    // 불씨지기 초식은 따로 기록 (마지막으로 쓴 초식이 맞혔는지). 광휘발도는 연계에 안 낌
    if (EMBER_CHAIN.includes(h.skill)) { if (p.emberCast && h.seq === p.emberCast.seq) p.emberCast.hitT = this.time; }
    else if (h.skill !== 'ember_draw') p.lastHit = { order: h.order, t: this.time };
    if (p.fireSwordT > 0 && FIRE_SWORD.skills.includes(h.skill)) this.addBurn(e, p);
    p.hits = Math.min(HIT_COMBO.max, p.hits + 1); p.hitsT = HIT_COMBO.timeout;
    this.events.push({ type: 'hit', enemyId: e.id, heavy: !h.light, reaction });
    if (e.hp <= 0 && !e.dead) this.kill(e, p);
  }

  /**
   * 동급생: 가까운 몬스터에게 다가가 쿨마다 한 대 (고정 피해, 잡으면 경험치는 플레이어).
   * 몬스터가 없거나 컷신으로 붙잡혀 있으면 플레이어 뒤를 따라감
   */
  /** 이야기 NPC 동료 (맵 allyNpcs): 조건이 맞으면 나타나고, 안 맞으면 사라짐 */
  private syncNpcAllies() {
    const list = this.map.allyNpcs, p = this.players.values().next().value as PlayerState | undefined;
    if (!list || !p) return;
    for (const a of list) {
      const want = !a.when || checkCond(p.data, a.when), has = this.allies.find(o => o.cls === null && o.npc === a.npc);
      if (want && !has) {
        const at = mapNpcs(p.data, this.mapId).find(n => n.id === a.npc)?.x ?? cx(p) - p.face * ALLY_AI.follow;
        this.allies.push({ id: `n_${a.npc}`, cls: null, npc: a.npc, x: at, face: 1, cd: 0.6, swing: 0, walking: false });
      } else if (!want && has) this.allies = this.allies.filter(o => o !== has);
    }
  }

  private allyStat(a: Ally) { return a.cls ? ALLY[a.cls] : NPC_ALLY[a.npc] ?? ALLY.warrior; }

  private stepAllies(dt: number) {
    this.syncNpcAllies();
    if (!this.allies.length) return;
    const p = this.players.values().next().value as PlayerState | undefined;
    this.allies.forEach((a, i) => {
      a.cd = Math.max(0, a.cd - dt);
      a.swing = Math.max(0, a.swing - dt);
      a.walking = false;
      const st = this.allyStat(a);
      let target: Enemy | null = null, best = ALLY_AI.sight;
      for (const e of this.enemies) {
        if (e.dead || e.held || e.hidden || MONSTERS[e.mob].ai === 'dummy') continue;
        const d = Math.abs(cx(e) - a.x);
        if (d < best) { best = d; target = e; }
      }
      let goal: number | null = null;
      if (target) {
        const tx = cx(target), d = tx - a.x;
        a.face = d >= 0 ? 1 : -1;
        if (Math.abs(d) > st.range) goal = tx - a.face * st.range * 0.8;
        else if (a.cd <= 0 && a.swing <= 0) this.allyHit(a, target);
      } else if (p) {
        const want = cx(p) - p.face * ALLY_AI.follow * (i + 1);
        if (Math.abs(want - a.x) > 24) goal = want;
        else a.face = p.face as 1 | -1;
      }
      if (goal !== null && a.swing <= 0) {
        const d = goal - a.x, step = st.speed * dt;
        a.x += Math.sign(d) * Math.min(Math.abs(d), step);
        a.face = d >= 0 ? 1 : -1;
        a.walking = true;
      }
      a.x = Math.max(this.bounds.l + 20, Math.min(this.bounds.r - 20, a.x));
    });
  }

  private allyHit(a: Ally, e: Enemy) {
    const st = this.allyStat(a);
    a.cd = st.every; a.swing = ALLY_AI.swing;
    if (MONSTERS[e.mob].gather) this.angerWorker(e);
    const target = bossRefLevel(e.mob, this.difficulty) ?? MONSTERS[e.mob].level ?? 1;
    const d = Math.max(1, Math.round(st.dmg * atkScale(target) * (0.92 + this.rng() * 0.16) * (e.elite?.includes('iron') ? ELITE.affixes.iron.taken : 1)));
    e.hp -= d;
    const col = a.cls === null ? NPC_ALLY[a.npc]?.color ?? '#ffffff' : a.cls === 'mage' ? '#c8b8ff' : a.cls === 'archer' ? '#b8f0a0' : '#ffd8a0';
    this.hitFloat(e, d, col, 17);
    // 원거리: 날아가는 선 (임시 연출)
    if (a.cls === 'mage' || a.cls === 'archer') this.fx({ kind: 'line', x1: a.x, y1: GROUND_Y - 34, x2: cx(e), y2: cy(e), color: col, w: a.cls === 'mage' ? 4 : 2, life: 0.18 });
    else this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: col, r0: 6, r1: 30, life: 0.2 });
    if (!MONSTERS[e.mob].boss && !e.elite?.includes('iron')) { e.vx = a.face * ALLY_AI.kb; e.stun = Math.max(e.stun, 0.15); }
    if (e.elite?.includes('rage') && !e.raged && e.hp > 0 && e.hp < e.maxHp * ELITE.affixes.rage.below) {
      e.raged = true; e.speed *= ELITE.affixes.rage.speed;
      this.float(cx(e), e.y - 30, '분노', '#ff5040', 20, 1.0);
    }
    this.events.push({ type: 'hit', enemyId: e.id, heavy: false, reaction: false });
    const p = this.players.values().next().value as PlayerState | undefined;
    if (e.hp <= 0 && !e.dead && p) this.kill(e, p);
  }

  private kill(e: Enemy, p: PlayerState) {
    e.dead = true; e.deadT = 0; e.bleed = null; e.burns = undefined; e.root = 0; e.freeze = 0;
    if (e.seed) this.burstSeed(e);
    if (e.mob === 'magi_seal') this.openBarrier(e);
    if (e.mob === 'true_corvus') this.clearCorvusHard();
    this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ffffff', r0: 5, r1: 40, life: 0.3 });
    this.onKill(p, e);
  }

  /** 마력 씨앗이 터짐: 심은 사람 MP 회복 */
  private burstSeed(e: Enemy) {
    const sd = e.seed;
    e.seed = null;
    if (!sd || !this.players.has(sd.owner.id)) return;
    const p = sd.owner, n = HINT.ssiat.mp, c = sd.elem ? ELEMENTS[sd.elem].color : '#c8b8ff';
    p.mp = Math.min(p.stats.maxMp, p.mp + n);
    this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: c, r0: 6, r1: 50, life: 0.35 });
    this.fx({ kind: 'line', x1: cx(e), y1: cy(e), x2: cx(p), y2: cy(p), color: c, w: 2, life: 0.25 });
    this.float(cx(p), p.y - 10, `+${n} MP`, '#8ab0ff', 16);
  }

  /** 불씨의 의지: 불·빛 피해 + · 원소의 비의: 원소 피해 + */
  private willBonus(p: PlayerState, elem: Element | null) {
    if (elem && isElem(p.data) && learned(p.data, 'el_mystic')) return EL_MYSTIC.elem;
    return (elem === 'fire' || elem === 'light') && isEmber(p.data) ? EMBER_WILL[elem] : 0;
  }

  /** 오원소 공명: 반응이 터지면 아르카나 1중첩. 같은 시전으로는 한 번만 (펜타 서클은 제한 없음) */
  private addArcana(p: PlayerState, h: Attack) {
    const A = p.arcana;
    if (!h.freeStack) {
      if (h.cast === undefined || A.used.includes(h.cast)) return;
      A.used.push(h.cast);
      if (A.used.length > 32) A.used.shift();
    }
    A.n = Math.min(EL_RESON.max, A.n + 1);
    A.t = EL_RESON.time;
  }

  /** 화상: 시전자당 하나. 다시 맞으면 남은 시간만 새로 (틱 시계는 그대로) */
  private addBurn(e: Enemy, p: PlayerState) {
    const F = FIRE_SWORD, old = e.burns?.find(b => b.owner === p), sm = this.skillMult(p, 'ember_wave');
    if (old) { old.t = F.burnTime + 0.01; old.sm = sm; }
    else (e.burns ??= []).push({ owner: p, t: F.burnTime + 0.01, tick: F.tick, sm });
  }

  /** 보스 오라 밖에서 주는 피해 배수 (직접 타격·화상 같이. 오라가 없는 몬스터는 1) */
  private auraTaken(e: Enemy, p: PlayerState) {
    const lv = e.mob === 'true_corvus' ? e.aura ?? 0 : 0;
    if (lv <= 0 || this.inCorvusAura(e, p)) return 1;
    return 1 - (this.storyCorvus ? CORVUS_STORY.auraOut : corvusAuraOut(e.phase, lv, this.normalCorvus));
  }

  /** 화상 피해: 불 피해. 원소 기록은 안 건드림 */
  private stepBurns(e: Enemy, dt: number) {
    for (const b of e.burns!) {
      const p = b.owner;
      b.t -= dt; b.tick -= dt;
      if (b.tick > 1e-6) continue;
      b.tick += FIRE_SWORD.tick;
      const base = p.stats.atk * FIRE_SWORD.coef * b.sm * (1 + (MONSTERS[e.mob].boss ? p.stats.boss : p.stats.mob)) * this.penaltyOn(p, e) * (e.elite?.includes('iron') ? ELITE.affixes.iron.taken : 1) * this.auraTaken(e, p);
      const d = Math.max(1, Math.round(base * elemMult('fire', e) * (1 + this.willBonus(p, 'fire'))));
      e.hp -= d;
      this.float(cx(e) - 10, e.y - 4, `${d}`, ELEMENTS.fire.color, 14, 0.6);
      if (e.seed?.owner === p) { e.seed.dmg += d; if (e.seed.dmg >= HINT.ssiat.burstDmg * atkScale(p.data.level)) this.burstSeed(e); }
      if (e.hp <= 0) { this.kill(e, p); return; }
    }
    e.burns = e.burns!.filter(b => b.t > 0 && this.players.has(b.owner.id));
  }

  /** 출혈 피해 (혈섬) */
  private stepBleed(e: Enemy, dt: number) {
    const b = e.bleed!;
    if (!this.players.has(b.owner.id)) { e.bleed = null; return; }
    b.t -= dt; b.tick -= dt;
    if (b.tick <= 0) {
      b.tick += HINT.hyeolseom.tick;
      e.hp -= b.dmg;
      this.float(cx(e) + 10, e.y - 4, `${b.dmg}`, '#d04050', 14, 0.6);
      if (e.seed?.owner === b.owner) { e.seed.dmg += b.dmg; if (e.seed.dmg >= HINT.ssiat.burstDmg * atkScale(b.owner.data.level)) this.burstSeed(e); }
      if (e.hp <= 0) { this.kill(e, b.owner); return; }
    }
    if (b.t <= 0) e.bleed = null;
  }

  private onKill(p: PlayerState, e: Enemy) {
    const s = p.data;
    // 처치 목표 + 레벨업(레벨 목표)으로 새로 끝난 퀘스트
    const before = readyQuestIds(s);
    s.kills++;
    s.mobKills[e.mob] = (s.mobKills[e.mob] ?? 0) + 1;
    this.events.push({ type: 'kill', playerId: p.id, enemyId: e.id, tag: e.tag });
    const def = MONSTERS[e.mob];
    const em = e.elite ? ELITE.exp : 1;
    const r = gainExp(s, Math.round(def.exp * this.diff.exp * em * comboExpMult(p.hits) * expGapMult(s.level, def.level)));
    if (r.msg) this.log(p, r.msg.replace(/^\+(\d+) EXP$/, '경험치 +$1'), '#9ef0a0');
    if (r.banner) {
      this.events.push({ type: 'banner', playerId: p.id, text: r.banner, color: '#ffe066' });
      this.fx({ kind: 'ring', x: cx(p), y: cy(p), color: '#ffe066', r0: 10, r1: 120, life: 0.6 });
    }
    if (r.statsChanged) this.refreshStats(p, r.fullHeal);
    const [g0, g1] = def.gold;
    this.dropGold(cx(e), cy(e), Math.round((g0 + Math.floor(this.rng() * (g1 - g0 + 1))) * this.diff.gold * (e.elite ? ELITE.gold : 1)));
    // group 이 같은 드롭은 한 번만 굴림 (누적 확률 안에 들면 그것 하나)
    const groupRoll = new Map<string, { r: number; acc: number; done: boolean }>();
    // 아이템 드롭률 보너스 (장비): 확률마다 × (1 + 합 / 100)
    const dropBonus = equipBonus(s).drop;
    for (const d of def.drops ?? []) {
      const chance = dropChance(d.chance, dropBonus);
      if (d.quest && questState(s, d.quest) !== 'active') continue;
      // 최대 개수: 가방 + 바닥에 떨어져 있는 것
      if (d.max !== undefined && countItem(s, d.item) + this.coins.filter(c => c.item === d.item).length >= d.max) continue;
      if (d.group) {
        let g = groupRoll.get(d.group);
        if (!g) { g = { r: this.rng(), acc: 0, done: false }; groupRoll.set(d.group, g); }
        g.acc += chance;
        if (!g.done && g.r < g.acc) { g.done = true; this.dropItem(cx(e), cy(e), d.item); }
        continue;
      }
      if (this.rng() < chance) this.dropItem(cx(e), cy(e), d.item);
    }
    questsOnKill(s, e.mob, e.tag);
    for (const id of readyQuestIds(s)) if (!before.includes(id)) this.questReady(p, questDef(id)!);
  }

  // ===================== 가끔 나오는 몬스터 (성실한 꿀벌) =====================
  /** 다시 나올 때: rare 확률·시간대가 맞고 맵에 아직 없으면 rare 몬스터로, 아니면 원래 몬스터로 */
  private rollRare(e: Enemy) {
    if (!e.rare || !e.base) return;
    const r = e.rare, chance = r.chance[(['morning', 'day', 'night'] as const)[this.dayPhase]] ?? 0;
    const ok = chance > 0 && !this.enemies.some(o => o !== e && !o.dead && o.mob === r.mob) && this.rng() < chance;
    this.setMob(e, ok ? r.mob : e.base);
  }

  /** 몬스터 종류 바꾸기 (크기·체력·속도를 새 종류로, 발 자리는 그대로) */
  private setMob(e: Enemy, mob: MonsterId) {
    if (e.mob === mob) return;
    const def = MONSTERS[mob];
    e.x += (e.w - def.w) / 2; e.y += e.h - def.h;
    e.mob = mob; e.w = def.w; e.h = def.h;
    e.maxHp = e.hp = Math.round(def.hp * this.hpMul(e.mob));
    e.speed = this.range(def.speed); e.leap = 'none'; e.leapCd = this.patternCd(mob);
  }

  /** 성실한 꿀벌을 때림: 열받은 꿀벌로 바뀜 (채집 못 함) */
  private angerWorker(e: Enemy) {
    const g = MONSTERS[e.mob].gather;
    if (!g) return;
    this.setMob(e, g.becomes);
    e.hoverY = undefined;
    this.float(cx(e), e.y - 24, '열받음', '#ff6040', 18, 1.0);
  }

  /** 채집할 수 있는 가까운 몬스터 (성실한 꿀벌) */
  workerNear(p: PlayerState) {
    return this.enemies.find(e => !e.dead && MONSTERS[e.mob].gather && Math.abs(cx(e) - cx(p)) < BEE_GATHER.rangeX && Math.abs(cy(e) - cy(p)) < BEE_GATHER.rangeY) ?? null;
  }

  /** ↑ 성실한 꿀벌 채집: BEE_GATHER.time 초 동안 꿀벌이 멈춰 있고 → 물건 1개, 꿀벌은 꾸벅 인사하고 사라짐 */
  private startWorkerGather(p: PlayerState, e: Enemy) {
    const mob = e.mob;
    p.vx = 0;
    e.stun = BEE_GATHER.time + 0.1; e.vx = e.vy = 0;
    p.face = cx(e) > cx(p) ? 1 : -1;
    p.action = {
      name: 'gather', t: 0, dur: BEE_GATHER.time,
      events: [{ at: BEE_GATHER.time - 0.02, fn: () => {
        // 그 사이에 맞아서 바뀌었거나 사라졌으면 없음
        const g = MONSTERS[e.mob].gather;
        if (e.dead || e.mob !== mob || !g) return;
        if (!addItem(p.data, g.item)) return this.warn(p, BAG_FULL);
        this.logItem(p, g.item);
        this.float(cx(e), e.y - 8, '꾸벅', '#ffe9a0', 14, 0.8);
        e.dead = true; e.deadT = 0; e.bleed = null; e.root = 0;
        for (const q of questsOnGather(p.data, g.item)) this.questReady(p, q);
      } }],
      end: () => { p.lockT = 0.1; },
      update: () => { p.vx = 0; },
    };
  }

  /** 성실한 꿀벌: 안 쫓아오고 처음 자리 근처를 천천히 맴돎 (둥실둥실) */
  private workerAi(e: Enemy, dt: number) {
    e.hoverY ??= e.y;
    e.turnT -= dt;
    if (e.turnT < 0 || Math.abs(cx(e) - (e.spawnX + e.w / 2)) > BEE_GATHER.wander) {
      e.dir = cx(e) > e.spawnX + e.w / 2 ? -1 : 1; e.turnT = 1.5 + this.rng() * 2.5;
    }
    e.vx = e.dir * e.speed;
    const want = e.hoverY + Math.sin(this.time * FLYER_AI.bobSpeed + e.spawnX) * FLYER_AI.bob * 0.5;
    e.vy = (want - e.y) * 2;
  }

  // ===================== 정예몹 · 던전 =====================
  /** 사냥터 몬스터가 다시 나올 때: 일정 확률로 정예 (특성 하나). 보스·안전 지대·던전은 제외. 맵에 처음 들어올 때는 안 뽑음 (포탈 왕복으로 정예 고르기 방지) */
  private rollElite(e: Enemy) {
    if (MONSTERS[e.mob].boss || e.once || this.map.safe || this.map.waves) return;
    if (this.rng() < ELITE.chance) this.makeElite(e, [ELITE_AFFIXES[Math.floor(this.rng() * ELITE_AFFIXES.length)]]);
  }

  /** 정예로 만들기: 체력·크기 배수 + 특성 */
  private makeElite(e: Enemy, affixes: EliteAffix[]) {
    e.elite = affixes;
    // 보스는 특성만 (체력·크기는 그대로)
    if (MONSTERS[e.mob].boss) return;
    e.maxHp = e.hp = Math.round(e.maxHp * ELITE.hp);
    const w = Math.round(e.w * ELITE.size), h = Math.round(e.h * ELITE.size);
    e.x -= (w - e.w) / 2; e.y -= h - e.h; e.w = w; e.h = h;
    if (affixes.includes('swift')) e.speed *= ELITE.affixes.swift.speed;
  }

  /** 다시 나올 때 보통 몬스터로 되돌림 (다시 정예를 뽑음) */
  private resetElite(e: Enemy) {
    const def = MONSTERS[e.mob];
    e.elite = undefined; e.raged = false;
    e.x += (e.w - def.w) / 2; e.w = def.w; e.h = def.h;
    e.maxHp = Math.round(def.hp * this.hpMul(e.mob));
    e.speed = this.range(def.speed);
  }

  /**
   * 허수아비: 제자리, 출혈만 흐름. 지난 틱에 깎인 HP = 받은 피해 → 측정에 더하고 HP 를 다시 채움 (DUMMY)
   */
  private stepDummy(e: Enemy) {
    if (e.bleed) this.stepBleed(e, TICK);
    if (e.burns?.length) this.stepBurns(e, TICK);
    e.x = e.spawnX; e.y = e.spawnY; e.vx = e.vy = 0; e.stun = 0; e.root = 0; e.leap = 'none'; e.dead = false;
    const lost = e.maxHp - e.hp;
    e.hp = e.maxHp;
    const m = e.meter;
    if (lost > 0) {
      if (!m || !m.on) e.meter = { dmg: lost, t0: this.time - TICK, last: this.time, dps: 0, on: true };
      else { m.dmg += lost; m.last = this.time; }
    }
    const cur = e.meter;
    if (!cur?.on) return;
    if (this.time - cur.last > DUMMY.idle) {
      // 측정 끝: 마지막으로 때린 순간까지로 계산한 값을 남김
      cur.on = false;
      cur.dps = cur.dmg / Math.max(DUMMY.minTime, cur.last - cur.t0);
      return;
    }
    cur.dps = cur.dmg / Math.max(DUMMY.minTime, this.time - cur.t0);
  }

  /** 몸통 피해 (정예·분노 배수) */
  private touchDmg(e: Enemy) {
    let d = MONSTERS[e.mob].touch;
    if (e.elite) d *= ELITE.touch;
    if (e.raged) d *= ELITE.affixes.rage.touch;
    return Math.round(d);
  }

  /** 던전 웨이브 i 를 내보냄 (한 번만 나오는 몬스터) */
  private spawnWave(i: number) {
    this.wave = i;
    for (const sp of this.map.waves![i]) {
      const e = this.spawnEnemy(sp.mob, sp.x - MONSTERS[sp.mob].w / 2, sp.elem ?? null, sp.y);
      e.once = true;
      if (sp.elite) this.makeElite(e, sp.elite);
      this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: e.elite ? ELITE.color : '#c8b8ff', r0: 50, r1: 8, life: 0.4 });
    }
  }

  /** 던전: 웨이브를 다 잡으면 잠깐 뒤 다음 웨이브, 마지막까지 잡으면 클리어 (다음 방 포탈 + 마지막 방 보상) */
  private stepWaves(dt: number) {
    const waves = this.map.waves;
    if (!waves || this.cleared) return;
    if (this.waveT < 0) {
      if (this.enemies.some(e => !e.dead)) return;
      this.waveT = 1.2;
      return;
    }
    this.waveT -= dt;
    if (this.waveT > 0) return;
    this.waveT = -1;
    if (this.wave + 1 < waves.length) {
      this.spawnWave(this.wave + 1);
      for (const p of this.players.values()) this.events.push({ type: 'banner', playerId: p.id, text: `WAVE ${this.wave + 1} / ${waves.length}`, color: '#c8b8ff' });
      return;
    }
    this.cleared = true;
    // 결계전은 퀘스트 장면이 이어받음
    if (this.map.sealed) return;
    const rw = this.map.clearReward;
    for (const p of this.players.values()) {
      if (!rw) { this.events.push({ type: 'banner', playerId: p.id, text: '클리어. 다음 방이 열렸다', color: '#9ef0a0' }); continue; }
      p.data.gold += rw.gold;
      const r = gainExp(p.data, rw.exp);
      if (r.statsChanged) this.refreshStats(p, r.fullHeal);
      this.events.push({ type: 'banner', playerId: p.id, text: `던전 클리어 +${rw.gold} G · +${rw.exp} EXP`, color: '#ffe066' });
      if (r.banner) this.events.push({ type: 'banner', playerId: p.id, text: r.banner, color: '#ffe066' });
    }
  }

  // ===================== 몬스터 =====================
  private stepEnemies(dt: number) {
    const players = [...this.players.values()];
    for (const e of this.enemies) {
      if (e.dead) {
        e.deadT += dt;
        if (e.once) continue;
        // 5초 뒤, 근처에 플레이어가 없으면 다시 나타남
        if (e.deadT > 5 && players.every(p => Math.abs(cx(p) - e.spawnX) > 320)) {
          this.rollRare(e);
          this.resetElite(e); if (!MONSTERS[e.mob].gather) this.rollElite(e);
          e.dead = false; e.hp = e.maxHp; e.bleed = null; e.burns = undefined; e.seed = null; e.root = 0; e.freeze = 0; e.x = e.spawnX; e.y = e.spawnY - 40; e.vx = e.vy = 0; e.record = null; e.stun = 0; e.leap = 'none'; e.leapCd = this.patternCd(e.mob); e.perch = null;
        }
        continue;
      }
      if (MONSTERS[e.mob].ai === 'dummy') { this.stepDummy(e); continue; }
      if (e.burns?.length) { this.stepBurns(e, dt); if (e.dead) continue; }
      // 결계 구체: 허공에 가만히 (안 밀림)
      if (MONSTERS[e.mob].ai === 'seal') { e.vx = 0; e.vy = 0; e.x = e.spawnX; e.y = e.spawnY; continue; }
      if (e.bleed) { this.stepBleed(e, dt); if (e.dead) continue; }
      if (e.freeze && e.freeze > 0) e.freeze = Math.max(0, e.freeze - dt);
      // 소용돌이에 끌려가는 중: 스스로 움직이지 않음 (stepVortices 가 다음 틱에 다시 끌어당김)
      if (e.pulled) { e.pulled = false; e.perch = null; continue; }
      // 묶임 (땅 덫): 제자리
      if (e.root && e.root > 0) {
        e.root = Math.max(0, e.root - dt); e.vx = 0; e.leap = 'none';
        if (MONSTERS[e.mob].ai === 'flyer') e.vy = 0; else stepBody(e, dt, this.solids, this.bounds);
        continue;
      }
      if (e.wakeT && e.wakeT > 0) { e.wakeT -= dt; if (e.wakeT <= 0) { e.wakeT = 0; e.held = false; } }
      // 컷신 중 붙잡힘: 제자리에 서 있기 (떨어지는 것만)
      if (e.held) { e.vx = 0; e.leap = 'none'; stepBody(e, dt, this.solids, this.bounds); continue; }
      if (e.mob === 'elinbot') this.stepElShield(e, dt);
      const target = this.nearestPlayer(e);
      e.leapCd -= dt;
      if (e.stun > 0) {
        e.stun -= dt;
        e.leap = 'none';
        if (e.onGround) e.vx *= 1 - 6 * dt;
        if (MONSTERS[e.mob].ai === 'flyer') { e.vx *= 1 - 6 * dt; e.vy *= 1 - 6 * dt; }
      } else {
        const ai = MONSTERS[e.mob].ai;
        if (ai === 'slime') this.slimeAi(e, target, dt);
        else if (ai === 'snail') this.snailAi(e, target, dt);
        else if (MONSTERS[e.mob].gather) this.workerAi(e, dt);
        else if (ai === 'flyer') this.flyerAi(e, target, dt);
        else if (ai === 'golem') this.golemAi(e, target, dt);
        else if (ai === 'corvus') this.corvusAi(e, target, dt);
        else if (ai === 'graven') this.gravenAi(e, target, dt);
        else if (ai === 'spar') this.sparAi(e, target, dt);
        else this.groundAi(e, target, dt);
      }
      // 빙결·출혈: 스스로 움직이는 옆 이동이 느려짐 (보스 제외, 맞아서 밀려나는 건 그대로). 둘이 겹치지 않고 빙결이 먼저
      const boss = !!MONSTERS[e.mob].boss, moving = e.stun <= 0 && !boss;
      const slow = moving && e.freeze ? 1 - FREEZE.slow : moving && e.bleed ? 1 - HINT.hyeolseom.slow : 1;
      if (e.air) {
        // 하늘에 뜬 보스 (그레이븐): AI 가 직접 움직임
      } else if (MONSTERS[e.mob].ai === 'flyer') {
        // 날아다님: 중력·발판 없이 맵 안에서만
        e.x = Math.max(this.bounds.l, Math.min(this.bounds.r - e.w, e.x + e.vx * slow * dt));
        e.y = Math.max(this.map.top ?? 0, Math.min(GROUND_Y - e.h, e.y + e.vy * slow * dt));
      } else {
        const vx = e.vx;
        e.vx *= slow;
        stepBody(e, dt, this.solids, this.bounds);
        if (slow !== 1 && e.vx !== 0) e.vx = vx;
        this.keepOnPlatform(e, target);
      }
      // 맵 끝에 닿으면 돌아섬 (골렘 돌진 중은 제외: 돌진이 벽에서 끝나야 함)
      if (!(e.pat === 'charge' && e.leap === 'leap')) {
        if (e.x <= this.bounds.l) e.dir = 1;
        if (e.x >= this.bounds.r - e.w) e.dir = -1;
      }
    }
  }

  /**
   * 걷는 몬스터는 발판에서 스스로 내려오지 않는다: 발판 끝에서 멈추고, 돌아다니던 중이면 돌아선다.
   * 큰 점프·돌진(leap) 중이거나 맞아서 밀리는 중(stun)이면 벗어날 수 있음
   */
  private keepOnPlatform(e: Enemy, target: PlayerState | null) {
    if (e.stun > 0 || e.leap === 'leap') { e.perch = null; return; }
    if (e.onGround) e.perch = e.plat?.ground ? null : e.plat;
    const p = e.perch;
    if (!p) return;
    // 이미 발판 아래로 내려간 경우는 놓아줌
    if (e.y + e.h > p.y + 1) { e.perch = null; return; }
    const mid = e.x + e.w / 2, kept = Math.max(p.x, Math.min(p.x + p.w, mid));
    if (kept === mid) return;
    e.x = kept - e.w / 2; e.vx = 0;
    // 돌아다니던 중이면 돌아섬. 쫓는 중이면 플레이어 쪽을 계속 봄
    if (!target || Math.abs(cx(target) - cx(e)) >= MONSTER_AI.sight || Math.abs(cy(target) - cy(e)) >= 110) e.dir = mid < p.x ? 1 : -1;
  }

  /** 다음 특수 패턴(슬라임 큰 점프, 돌진)까지 시간 */
  private patternCd(mob: MonsterId) {
    const ai = MONSTERS[mob].ai;
    return ai === 'slime' ? this.range(SLIME_AI.leapEvery) : ai === 'snail' ? this.range(SNAIL_AI.every) : ai === 'charger' ? this.range(CHARGER_AI.every) : 0;
  }

  /** 쫓을 대상이 보이면 그쪽으로, 아니면 돌아다니기. 쫓는 중인지 돌려준다 */
  private walk(e: Enemy, target: PlayerState | null, dt: number) {
    const dx = target ? cx(target) - cx(e) : 9999, dy = target ? cy(target) - cy(e) : 9999;
    const chasing = Math.abs(dx) < MONSTER_AI.sight && Math.abs(dy) < 110;
    if (chasing) {
      // 거의 겹쳐 있으면 방향을 바꾸지 않고 멈춘다 (매 틱 좌우로 떨리는 것 방지)
      const near = Math.abs(dx) <= MONSTER_AI.chaseDeadZone;
      if (!near) e.dir = dx > 0 ? 1 : -1;
      e.vx = near ? 0 : e.dir * e.speed * MONSTERS[e.mob].chase;
    } else {
      e.turnT -= dt;
      if (e.turnT < 0) { e.dir = e.dir > 0 ? -1 : 1; e.turnT = 1.5 + this.rng() * 2.5; }
      e.vx = e.dir * e.speed;
    }
    return { chasing, dx };
  }

  /** 꿀 슬라임(달팽이): 쫓아오다가 앞쪽 가까이 있으면 멈춰서 점액 휘두르기 (준비 → 휘두름). 맞으면 피해 + 둔화 */
  private snailAi(e: Enemy, target: PlayerState | null, dt: number) {
    const A = SNAIL_AI;
    if (e.leap === 'crouch') {
      e.vx = 0;
      e.leapT -= dt;
      if (e.leapT <= 0) {
        e.leap = 'leap'; e.leapT = A.swing;
        // 휘두르는 순간: 앞쪽 범위 안 플레이어가 맞음
        const zone = { x: e.dir > 0 ? cx(e) : cx(e) - A.range, y: e.y + e.h - A.rangeY, w: A.range, h: A.rangeY + 10 };
        for (const p of this.players.values()) {
          if (p.data.riding || p.downT > 0 || p.invT > 0 || (p.action && p.action.inv) || !overlaps(p, zone)) continue;
          this.hurtPlayer(p, this.fieldDmg(A.dmg * (e.elite ? ELITE.touch : 1)), e.dir);
          p.slowT = SLOW_DEBUFF.time;
          this.float(cx(p), p.y - 34, '둔화', '#e0b040', 16, 1.0);
        }
      }
      return;
    }
    if (e.leap === 'leap') {
      e.vx = 0;
      e.leapT -= dt;
      if (e.leapT <= 0) { e.leap = 'none'; e.leapCd = this.range(A.every); }
      return;
    }
    const { chasing, dx } = this.walk(e, target, dt);
    const dy = target ? Math.abs(target.y + target.h - (e.y + e.h)) : 9999;
    if (chasing && Math.abs(dx) < A.range + e.w / 2 && dy < A.rangeY) {
      e.vx = 0;
      if (e.leapCd <= 0 && e.onGround) { e.dir = dx > 0 ? 1 : -1; e.leap = 'crouch'; e.leapT = A.windup; }
    }
  }

  /** 슬라임: 폴짝 + 웅크렸다 크게 점프 */
  private slimeAi(e: Enemy, target: PlayerState | null, dt: number) {
    if (e.leap === 'crouch') {
      // 웅크림(예고): 멈춰서 잠깐 기다렸다가 뛰어듦
      e.vx = 0;
      e.leapT -= dt;
      if (e.leapT <= 0) {
        e.leap = 'leap';
        e.vy = SLIME_AI.leapVy * (0.9 + this.rng() * 0.2);
        e.vx = e.dir * SLIME_AI.leapVx;
        e.onGround = false;
      }
      return;
    }
    if (e.leap === 'leap') {
      // 공중: 방향 유지, 땅에 닿으면 끝
      if (e.onGround) { e.leap = 'none'; e.leapCd = this.range(SLIME_AI.leapEvery); e.hopT = this.range(SLIME_AI.hopEvery); }
      return;
    }
    const { chasing } = this.walk(e, target, dt);
    if (e.onGround && chasing && e.leapCd <= 0) {
      // 쫓아오다가 가끔 웅크렸다 크게 점프
      if (this.rng() < SLIME_AI.leapChance) { e.leap = 'crouch'; e.leapT = SLIME_AI.crouchTime; e.vx = 0; }
      else e.leapCd = this.range(SLIME_AI.leapEvery) * 0.5;
    } else {
      e.hopT -= dt;
      if (e.onGround && e.hopT < 0) { e.vy = -this.range(SLIME_AI.hopPower); e.hopT = this.range(SLIME_AI.hopEvery); }
    }
  }

  /** 걷는 몬스터 (기계 등): 점프 없음. 돌진형은 가끔 멈춰 떨다가(crouch) 앞으로 돌진(leap) */
  private groundAi(e: Enemy, target: PlayerState | null, dt: number) {
    if (e.leap === 'crouch') {
      e.vx = 0;
      e.leapT -= dt;
      if (e.leapT <= 0) { e.leap = 'leap'; e.leapT = CHARGER_AI.dashTime; }
      return;
    }
    if (e.leap === 'leap') {
      e.vx = e.dir * CHARGER_AI.dashSpeed;
      e.leapT -= dt;
      if (e.leapT <= 0) { e.leap = 'none'; e.leapCd = this.range(CHARGER_AI.every); }
      return;
    }
    const { chasing, dx } = this.walk(e, target, dt);
    if (MONSTERS[e.mob].ai === 'charger' && chasing && e.onGround && e.leapCd <= 0 && Math.abs(dx) < CHARGER_AI.range) {
      e.dir = dx > 0 ? 1 : -1;
      e.leap = 'crouch'; e.leapT = CHARGER_AI.windup; e.vx = 0;
    }
  }

  /** 대련 상대: 걸어서 다가오다 가끔 예고(crouch) 뒤 베기 또는 돌진 (SPAR_AI) */
  private sparAi(e: Enemy, target: PlayerState | null, dt: number) {
    const A = SPAR_AI;
    const hit = (range: number, pct: number) => {
      const zone = { x: e.dir > 0 ? cx(e) : cx(e) - range, y: e.y + e.h - A.slash.height, w: range, h: A.slash.height };
      for (const p of this.players.values()) {
        if (p.invT > 0 || (p.action && p.action.inv) || !overlaps(p, zone)) continue;
        this.hurtPlayer(p, Math.round(p.stats.maxHp * pct), e.dir, true);
      }
    };
    if (e.leap === 'crouch') {
      e.vx = 0; e.leapT -= dt;
      if (e.leapT > 0) return;
      e.leap = 'leap';
      if (e.pat === 'charge') e.leapT = A.dash.time;
      else {
        e.leapT = A.slash.swing;
        this.fx({ kind: 'ring', x: cx(e) + e.dir * A.slash.range / 2, y: cy(e), color: '#e8e8f0', r0: 10, r1: A.slash.range / 2, life: A.slash.swing });
        hit(A.slash.range, A.slash.hpPct);
      }
      return;
    }
    if (e.leap === 'leap') {
      e.vx = e.pat === 'charge' ? e.dir * A.dash.speed : 0;
      // 돌진: 몸에 닿으면 (맞은 뒤에는 잠깐 무적이라 한 번)
      if (e.pat === 'charge') hit(e.w, A.dash.hpPct);
      e.leapT -= dt;
      if (e.leapT <= 0) { e.leap = 'none'; e.pat = undefined; e.vx = 0; e.leapCd = this.range(A.every); }
      return;
    }
    const dx = target ? cx(target) - cx(e) : 0, dist = Math.abs(dx);
    if (dist > 4) e.dir = dx > 0 ? 1 : -1;
    e.vx = dist > A.slash.range * 0.6 ? e.dir * e.speed : 0;
    if (!target || e.leapCd > 0 || !e.onGround || dist > A.dash.range) return;
    e.pat = dist <= A.slash.range ? 'slash' : 'charge';
    e.leap = 'crouch'; e.leapT = A.windup; e.vx = 0;
    this.float(cx(e), e.y - 14, '!', '#ffd84a', 24, A.windup);
  }

  /** 대련: 시간을 재고(남은 초를 상대 머리 위에), 다 버티면 상대가 물러나고 플래그 */
  private stepSpar() {
    const sp = this.map.spar;
    if (!sp || this.cinematic || !this.players.size) return;
    const e = this.enemies.find(o => o.mob === sp.mob && !o.dead);
    if (!e) return;
    const ticksPerSecond = Math.round(1 / TICK);
    if (this.sparTicks % ticksPerSecond === 0)
      this.float(cx(e), e.y - 34, String(sp.seconds - this.sparTicks / ticksPerSecond), '#ffffff', 20, 0.9);
    if (++this.sparTicks < sp.seconds * ticksPerSecond) return;
    e.dead = true; e.deadT = 0; e.leap = 'none';
    for (const p of this.players.values()) for (const q of newlyReady(p.data, () => { p.data.flags[sp.flag] = 1; })) this.questReady(p, q);
  }

  /** 날아다니는 몬스터: 보이면 플레이어 쪽으로 곧장, 아니면 좌우로 둥실둥실 */
  private flyerAi(e: Enemy, target: PlayerState | null, dt: number) {
    e.hoverY ??= e.spawnY;
    const dx = target ? cx(target) - cx(e) : 9999, dy = target ? cy(target) - cy(e) : 9999;
    const dist = Math.hypot(dx, dy), sp = e.speed * MONSTERS[e.mob].chase;
    if (dist < (MONSTERS[e.mob].sight ?? FLYER_AI.sight)) {
      if (dist > 4) { e.vx = (dx / dist) * sp; e.vy = (dy / dist) * sp; }
      if (Math.abs(dx) > 4) e.dir = dx > 0 ? 1 : -1;
      e.hoverY = e.y;
    } else {
      e.turnT -= dt;
      if (e.turnT < 0) { e.dir = e.dir > 0 ? -1 : 1; e.turnT = 1.5 + this.rng() * 2.5; }
      e.vx = e.dir * e.speed;
      const want = e.hoverY + Math.sin(this.time * FLYER_AI.bobSpeed + e.spawnX) * FLYER_AI.bob;
      e.vy = (want - e.y) * 2;
    }
  }

  /** 마법 골렘: 플레이어 쪽으로 천천히 → 가까우면 내려치기, 멀면 가끔 맵 끝까지 돌진. 기절 중엔 멈춤 */
  private golemAi(e: Enemy, target: PlayerState | null, dt: number) {
    if (e.groggy && e.groggy > 0) {
      e.groggy -= dt; e.vx = 0; e.leap = 'none'; e.pat = undefined;
      if (e.groggy <= 0) { e.groggy = 0; e.orbHits = 0; e.leapCd = this.range(GOLEM_AI.every); }
      return;
    }
    const dx = target ? cx(target) - cx(e) : 0;
    if (e.leap === 'crouch') {
      // 예고: 멈춰서 떨림
      e.vx = 0;
      e.leapT -= dt;
      if (e.leapT > 0) return;
      e.leap = 'leap';
      if (e.pat === 'slam') { this.golemSlam(e); e.leapT = GOLEM_AI.slamRecover; }
      if (e.pat === 'quake') { this.golemQuake(e); e.leapT = GOLEM_NORMAL.quakeRecover; }
      return;
    }
    if (e.leap === 'leap') {
      if (e.pat === 'slam' || e.pat === 'quake') {
        e.vx = 0;
        e.leapT -= dt;
        if (e.leapT <= 0) { e.leap = 'none'; e.pat = undefined; e.leapCd = this.range(GOLEM_AI.every); }
      } else {
        // 돌진: 정한 방향으로 벽에 닿을 때까지 (플레이어 위치와 상관없음)
        const d = e.chargeDir ?? e.dir;
        e.dir = d;
        e.vx = d * GOLEM_AI.chargeSpeed;
        const atWall = d > 0 ? e.x >= this.bounds.r - e.w - 1 : e.x <= this.bounds.l + 1;
        if (atWall) { e.vx = 0; e.leap = 'none'; e.pat = undefined; e.leapCd = this.range(GOLEM_AI.every); this.events.push({ type: 'shake', amount: 8 }); }
      }
      return;
    }
    // 걷기: 항상 플레이어 쪽으로 천천히
    if (target && Math.abs(dx) > MONSTER_AI.chaseDeadZone) e.dir = dx > 0 ? 1 : -1;
    e.vx = target && Math.abs(dx) > 40 ? e.dir * e.speed : 0;
    if (!target || e.leapCd > 0 || !e.onGround) return;
    // 노멀부터: HP 가 정해진 비율 아래로 처음 내려가면 대지 붕괴 (치명적)
    const qi = e.quakes ?? 0;
    if (this.diff.extra && qi < GOLEM_NORMAL.quakeAt.length && e.hp / e.maxHp < GOLEM_NORMAL.quakeAt[qi]) {
      e.quakes = qi + 1; e.pat = 'quake'; e.leap = 'crouch'; e.leapT = GOLEM_NORMAL.quakeWindup; e.vx = 0;
      this.warn2({ x: this.bounds.l, y: GROUND_Y - 40, w: this.bounds.r - this.bounds.l, h: 40 }, GOLEM_NORMAL.quakeWindup, '#ff3030');
      this.float(cx(e), e.y - 30, '!!', '#ff5050', 30, GOLEM_NORMAL.quakeWindup);
      return;
    }
    const near = Math.abs(dx) < GOLEM_AI.slamRange + e.w / 2;
    if (near && (e.slams ?? 0) < GOLEM_AI.slamsBeforeCharge) {
      e.pat = 'slam'; e.slams = (e.slams ?? 0) + 1; e.leap = 'crouch'; e.leapT = GOLEM_AI.slamWindup; e.vx = 0;
      this.warn2(this.slamArea(e), GOLEM_AI.slamWindup, '#ff7040');
    }
    else if (near || this.rng() < GOLEM_AI.chargeChance) { e.slams = 0; e.pat = 'charge'; e.chargeDir = e.dir; e.leap = 'crouch'; e.leapT = GOLEM_AI.chargeWindup; e.vx = 0; }
    else e.leapCd = this.range(GOLEM_AI.chargeSkipCd);
  }

  /** 코르버스 (CORVUS_AI): 걸어서 다가옴 → 칼 휘두르기 / 달려들기 / 칼날 부메랑 */
  private corvusAi(e: Enemy, target: PlayerState | null, dt: number) {
    const A = CORVUS_AI, T = TRUE_CORVUS, isTrue = e.mob === 'true_corvus';
    const dx = target ? cx(target) - cx(e) : 0;
    // (진) 코르버스: 2페이즈 전환 · 2페이즈 상시 패턴(마기 기둥) · 협력(경비대 화살)
    if (isTrue) {
      e.phase ??= 1;
      e.aura = this.corvusAura(e);
      if (e.pat === 'transform') { this.stepTransform(e, dt); return; }
      if (e.phase === 1 && e.hp < e.maxHp * T.p2At) { this.startTransform(e); return; }
      if (e.phase === 2) {
        this.stepPillarSpawn(e, dt);
        this.stepVolley(e, dt);
        if (this.bigLoop) this.stepHardTimers(e, dt);
        e.pullT = (e.pullT ?? 0) - dt;
        e.vortexT = (e.vortexT ?? 0) - dt;
        e.legendT = (e.legendT ?? 0) - dt;
      }
      if (e.rooted && e.rooted > 0) { e.rooted -= dt; e.vx = 0; return; }
      if (e.pat === 'hwave') { this.stepHardWave(e, dt); return; }
      if (e.pat === 'purge') { this.stepPurge(e, dt); return; }
      if (e.pat === 'legend' || e.pat === 'tired' || e.pat === 'pull' || e.pat === 'vortex') { this.trueCorvusSpecial(e, target, dt); return; }
    }
    e.boomT = (e.boomT ?? this.range(A.boomEvery) / 2) - dt;
    if (isTrue) e.dagT = (e.dagT ?? this.range(T.dagEvery) / 2) - dt;
    const dg = isTrue ? this.daggers.find(d => d.owner === e.id) : undefined;
    const p2 = isTrue && e.phase === 2;
    const dmg = (d: number) => (p2 ? Math.round(d * T.p2Dmg) : d);
    const wind = (t: number) => (p2 ? t * T.p2Windup : t);
    const done = (rec: number) => { e.leap = 'leap'; e.leapT = rec; };
    if (e.leap === 'crouch') {
      e.vx = 0;
      e.leapT -= dt;
      if (e.leapT > 0) return;
      if (e.pat === 'slash') { this.corvusHit(e, this.corvusArea(e, A.slashW, A.slashH), dmg(A.slashDmg)); done(A.slashRecover); }
      else if (e.pat === 'boom') {
        // 2페이즈: 양쪽으로
        for (const d of p2 ? [1, -1] as const : [e.dir]) this.blades.push({ id: `b${this.nextId++}`, owner: e.id, x: cx(e), dir: d, dist: 0, max: (this.bounds.r - this.bounds.l) * A.boomRange, back: false, hit: new Set() });
        done(A.boomRecover);
      } else if (e.pat === 'dagger') {
        this.daggers.push({ id: `d${this.nextId++}`, owner: e.id, x: cx(e), dir: e.dir, st: 'fly', t: 0, hit: new Set() });
        done(T.dagRecover);
      } else if (e.pat === 'recall') {
        // 손을 뻗은 채 떨던 단검이 직선으로 돌아옴
        if (dg) { dg.st = 'back'; dg.hit.clear(); }
        done(T.dagRecover);
      } else if (e.pat === 'lunge') {
        // 준비 시작 때 기억한 자리(붉은 예고)로 점프해서 뛰어듦
        const to = e.lungeX ?? cx(e);
        e.dir = to >= cx(e) ? 1 : -1;
        e.vx = (to - cx(e)) / A.lungeAir; e.vy = -GRAVITY * A.lungeAir / 2; e.onGround = false;
        e.leap = 'leap'; e.leapT = 99; e.stabs = isTrue && this.diff.extra ? T.lungeHits : 1; e.ph = 0; e.lungeT = A.lungeAir;
      }
      return;
    }
    if (e.leap === 'leap') {
      if (e.pat === 'lunge' && e.leapT > 50) {
        // 공중: 떨어져 땅에 닿을 때까지 그대로 날아감
        e.lungeT = (e.lungeT ?? 0) - dt;
        if (!(e.onGround && e.lungeT < A.lungeAir - 0.1)) return;
        e.vx = 0;
        e.leapT = 0;
        this.events.push({ type: 'shake', amount: 8 });
      }
      // 달려들기 연타 (진 코르버스 3연타): 남은 타수만큼 lungeGap 마다 찌름
      if (e.pat === 'lunge' && (e.stabs ?? 0) > 0) {
        // 노멀부터 3연 달려들기: 첫 번째는 점프, 두 번째·세 번째는 플레이어 자리를 다시 찍고 자세를 낮췄다가 잔상만 남기며 순식간에 달려듦 (텔레포트처럼)
        if (e.ph === 1) {
          e.vx = 0; e.leapT -= dt;
          if (e.leapT > 0) return;
          const to = e.lungeX ?? cx(e);
          e.dir = to >= cx(e) ? 1 : -1;
          e.ph = 2; e.leapT = T.lungeDashTime; e.vx = (to - cx(e)) / T.lungeDashTime;
          for (let i = 0; i < 5; i++) this.fx({ kind: 'ghost', x: cx(e) + (to - cx(e)) * i / 5 - e.w / 2, y: e.y, w: e.w, h: e.h, color: '#a050ff', life: 0.25 + i * 0.04 });
          return;
        }
        if (e.ph === 2) {
          e.leapT -= dt;
          if (e.leapT > 0) return;
          e.x += (e.lungeX ?? cx(e)) - cx(e); e.vx = 0; e.ph = 0; e.leapT = 0.0001;
          this.fx({ kind: 'ghost', x: cx(e) - e.w / 2, y: e.y, w: e.w, h: e.h, color: '#d8b0ff', life: 0.2 });
          return;
        }
        e.vx = 0;
        e.leapT -= dt;
        if (e.leapT > 0) return;
        this.corvusHit(e, this.lungeArea(e), dmg(A.lungeDmg));
        e.stabs = (e.stabs ?? 1) - 1;
        if (e.stabs > 0 && target) {
          // 다음 달려들기: 지금 플레이어 자리를 찍고 예고
          e.ph = 1; e.leapT = wind(T.lungeDashAim);
          const to = cx(e) + Math.max(-T.lungeDashMax, Math.min(T.lungeDashMax, cx(target) - cx(e)));
          e.lungeX = Math.max(this.bounds.l + e.w / 2, Math.min(this.bounds.r - e.w / 2, to));
          this.warn2(this.lungeArea(e), e.leapT + T.lungeDashTime, '#ff2020');
        } else {
          // 한 번만 내리찍는 쪽(스토리·이지)은 3연타였을 때와 같은 시간이 걸리도록 휘두른 뒤 딜레이가 김
          e.stabs = 0; e.leapT = A.lungeRecover + (this.diff.extra ? 0 : (T.lungeHits - 1) * T.lungeGap);
        }
        return;
      }
      e.vx = 0;
      e.leapT -= dt;
      if (e.leapT <= 0) { e.leap = 'none'; e.pat = undefined; e.leapCd = this.range(A.every); }
      return;
    }
    if (target && Math.abs(dx) > MONSTER_AI.chaseDeadZone) e.dir = dx > 0 ? 1 : -1;
    e.vx = target && Math.abs(dx) > A.slashRange * 0.6 ? e.dir * e.speed : 0;
    // 박힌 단검 회수가 다른 패턴보다 먼저 (진행 중인 동작이 끝난 뒤)
    if (dg && dg.st === 'stuck' && dg.t >= T.dagStay && e.onGround) {
      e.vx = 0; e.dir = dg.x >= cx(e) ? 1 : -1;
      e.pat = 'recall'; e.leap = 'crouch'; e.leapT = T.dagRecallWindup; dg.st = 'shake';
      this.float(cx(e), e.y - 20, '!', '#c080ff', 26, T.dagRecallWindup);
      return;
    }
    if (!target || e.leapCd > 0 || !e.onGround) return;
    const near = Math.abs(dx) < A.slashRange + e.w / 2;
    // 단검이 나가 있는 동안은 휘두르기만
    if (dg && !near) return;
    e.vx = 0;
    if (dg) {
      e.leap = 'crouch'; e.pat = 'slash'; e.leapT = wind(A.slashWindup);
      this.warn2(this.corvusArea(e, A.slashW, A.slashH), e.leapT, '#c040ff');
      return;
    }
    // 2페이즈: 전설행동 → 끌어당기기(멀 때, 드물게) → 기존 패턴
    // 하드 2페이즈: 큰 패턴 (마기 파도 ↔ 결계 즉사), 단검 던지기 없음
    if (p2 && this.bigLoop) {
      if ((e.bigT ?? 0) <= 0) { if (this.coopCut(e)) return; if (e.bigNext === 'purge') this.startPurge(e); else this.startHardWave(e); return; }
    } else if (p2 && (e.legendT ?? 0) <= 0) { this.startLegend(e); return; }
    if (isTrue && this.diff.extra && !this.normalCorvus && !(p2 && this.hardCorvus) && (e.dagT ?? 0) <= 0) {
      e.dagT = this.range(T.dagEvery);
      e.pat = 'dagger'; e.leap = 'crouch'; e.leapT = wind(T.dagWindup);
      const len = (this.bounds.r - this.bounds.l) * A.boomRange * 2;
      this.warn2({ x: e.dir > 0 ? cx(e) : cx(e) - len, y: GROUND_Y - A.boomTop, w: len, h: A.boomTop - A.boomBottom }, e.leapT, '#c040ff');
      return;
    }
    if (p2 && this.diff.extra && !this.normalCorvus && (e.vortexT ?? 0) <= 0) {
      e.pat = 'vortex'; e.ph = 0; e.phT = T.vortexWindup; e.leap = 'crouch'; e.vortexT = this.range(T.vortexEvery);
      this.float(cx(e), e.y - 20, '!!', '#c080ff', 28, T.vortexWindup);
      return;
    }
    if (p2 && !near && Math.abs(dx) > (this.hardCorvus ? CORVUS_HARD.pullFrom : T.pullFrom) && (e.pullT ?? 0) <= 0) {
      e.pat = 'pull'; e.ph = 0; e.phT = T.pullWindup; e.leap = 'crouch'; e.pullT = this.range(T.pullCd);
      this.float(cx(e), e.y - 20, '!', '#c080ff', 26, T.pullWindup);
      return;
    }
    e.leap = 'crouch';
    if (e.boomT <= 0 && !this.storyCorvus) { e.pat = 'boom'; e.boomT = this.range(A.boomEvery); }
    else if (near) e.pat = this.rng() < A.nearSlash ? 'slash' : 'lunge';
    else e.pat = 'lunge';
    if (e.pat === 'slash') { e.leapT = wind(A.slashWindup); this.warn2(this.corvusArea(e, A.slashW, A.slashH), e.leapT, '#c040ff'); }
    else if (e.pat === 'boom') {
      e.leapT = wind(A.boomWindup);
      const len = (this.bounds.r - this.bounds.l) * A.boomRange;
      for (const d of p2 ? [1, -1] : [e.dir]) this.warn2({ x: d > 0 ? cx(e) : cx(e) - len, y: GROUND_Y - A.boomTop, w: len, h: A.boomTop - A.boomBottom }, e.leapT, '#c040ff');
    } else {
      // 달려들기: 지금 플레이어 자리를 기억 → 붉은 예고 (준비 + 공중 시간 동안)
      e.leapT = wind(A.lungeWindup);
      const to = cx(e) + Math.max(-A.lungeMax, Math.min(A.lungeMax, cx(target) - cx(e)));
      e.lungeX = Math.max(this.bounds.l + e.w / 2, Math.min(this.bounds.r - e.w / 2, to));
      this.warn2(this.lungeArea(e), e.leapT + A.lungeAir, '#ff2020');
    }
  }

  /** (진) 코르버스 오라 단계 0~3: 탈진 중 꺼짐, 1페이즈 3, 2페이즈는 마기 실드 남은 양 (3분의 1씩) */
  private corvusAura(e: Enemy) {
    if (e.dead || e.pat === 'tired') return 0;
    if ((e.phase ?? 1) < 2) return 3;
    const s = e.shield ?? 1;
    return s <= 0 ? 0 : Math.min(3, Math.ceil(s * 3 - 1e-9));
  }

  /** 이 플레이어가 코르버스 오라 안에 있는지 (원형) */
  private inCorvusAura(e: Enemy, p: PlayerState) {
    return Math.hypot(cx(p) - cx(e), cy(p) - cy(e)) <= corvusAuraRadius(e.phase, e.aura ?? 0);
  }

  /** 대흡입 마지막 범위 공격: 코르버스 앞(1)·뒤(-1) 각각 */
  private vortexArea(e: Enemy, side: number) {
    const T = TRUE_CORVUS;
    return { x: side > 0 ? cx(e) : cx(e) - T.vortexW, y: GROUND_Y - T.vortexH, w: T.vortexW, h: T.vortexH };
  }

  /** 달려들기 맞는 자리: 기억한 자리(lungeX) 가운데 */
  private lungeArea(e: Enemy) {
    const A = CORVUS_AI, x = e.lungeX ?? cx(e);
    return { x: x - A.lungeW / 2, y: GROUND_Y - A.lungeH, w: A.lungeW, h: A.lungeH };
  }

  /** 이야기로 처음 깨는 중인지 (1장 Q16 하는 중): 녹스·경비대·브람 협력, 2페이즈 컷신 */
  private storyCoop() {
    const p = this.players.values().next().value as PlayerState | undefined;
    return !!p && checkCond(p.data, { quest: 'c1q16', state: 'active' });
  }

  /** 2페이즈 전환 연출 시작: 잠시 무적, 하던 패턴·예고는 멈춤 (마기가 일렁이며 오라가 붉게 변함 — 그림은 클라이언트) */
  private startTransform(e: Enemy) {
    const T = TRUE_CORVUS;
    e.pat = 'transform'; e.ph = 0; e.phT = T.p2Transform; e.leap = 'none'; e.vx = 0; e.stabs = 0;
    e.lockHp = e.hp;
    this.blades = []; this.daggers = [];
    this.warns = this.warns.filter(w => !w.boss);
    this.events.push({ type: 'shake', amount: 6 });
    this.float(cx(e), e.y - 30, '!!', '#ff3030', 32, 1.5);
  }

  private stepTransform(e: Enemy, dt: number) {
    const T = TRUE_CORVUS;
    e.vx = 0; e.hp = e.lockHp ?? e.hp;
    e.phT = (e.phT ?? 0) - dt;
    const k = 1 - Math.max(0, e.phT) / T.p2Transform;
    if (this.rng() < 0.5) this.events.push({ type: 'shake', amount: 2 + 4 * k });
    if (e.phT > 0) return;
    e.pat = undefined; e.lockHp = undefined;
    this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff2020', r0: 20, r1: T.auraR, life: 0.6 });
    this.events.push({ type: 'shake', amount: 16 });
    this.trueCorvusPhase2(e);
  }

  /** (진) 코르버스 2페이즈 시작: 느려짐, 타이머. 이야기로 처음 깨는 중이면 컷신 (녹스의 외침 → 경비대·브람 합류) */
  private trueCorvusPhase2(e: Enemy) {
    const T = TRUE_CORVUS;
    e.phase = 2; e.speed *= T.p2Speed; e.shield = 1;
    e.pat = undefined; e.leap = 'none'; e.vx = 0; e.stabs = 0;
    e.pillarT = this.range(T.pillarEvery); e.pullT = this.range(T.pullCd) / 2; e.vortexT = this.range(T.vortexEvery) / 2; e.legendT = T.legendFirst; e.volleyT = T.volleyEvery / 2; e.legends = 0;
    this.blades = []; this.daggers = [];
    if (this.bigLoop) { const H = CORVUS_HARD; e.bigT = H.bigFirst; e.bigNext = 'wave'; e.orbT = H.orb.every; e.crowT = H.crows.every / 2; e.legendT = 1e9; }
    this.warns = this.warns.filter(w => !w.boss);
    if (this.storyCoop()) this.events.push({ type: 'cutscene', id: 'c1_true_p2' });
    else { this.float(cx(e), e.y - 30, '!!', '#ff4050', 32, 1.2); this.events.push({ type: 'shake', amount: 12 }); }
  }

  /** 마기 기둥: 패턴과 따로 몇 초마다 1~2개, 예고 뒤 솟음 */
  private stepPillarSpawn(e: Enemy, dt: number) {
    const T = TRUE_CORVUS;
    if (e.held) return;
    e.pillarT = (e.pillarT ?? 0) - dt;
    if (e.pillarT > 0) return;
    // 하드: 맵에 평균 pillarAvg 개쯤 (적으면 금방 하나 더), 결계 즉사 시전 중·마기 파도 중엔 쉼
    if (this.bigLoop) {
      const H = CORVUS_HARD;
      e.pillarT = this.range(H.pillarEvery);
      if (this.crowStorm?.ph === 'attack' || e.pat === 'hwave' || !this.pillarRoom(this.storyCorvus ? CORVUS_STORY.pillarAvg : this.normalCorvus ? CORVUS_NORMAL.pillarAvg : H.pillarAvg)) return;
      const t2 = this.players.values().next().value as PlayerState | undefined;
      const x = t2 && this.rng() < 0.4 ? cx(t2) + (this.rng() * 2 - 1) * 160 : this.bounds.l + 40 + this.rng() * (this.bounds.r - this.bounds.l - 80);
      const px = Math.max(this.bounds.l + T.pillarW / 2, Math.min(this.bounds.r - T.pillarW / 2, x));
      this.pillars.push({ x: px, t: 0 });
      this.warn2({ x: px - T.pillarW / 2, y: (this.map.top ?? 0), w: T.pillarW, h: GROUND_Y - (this.map.top ?? 0) }, T.pillarWarn, '#ff2020', false);
      return;
    }
    e.pillarT = this.range(this.diff.extra ? T.pillarEveryExtra : T.pillarEvery);
    const n = Math.round(this.range(T.pillarN)), target = this.players.values().next().value as PlayerState | undefined;
    for (let i = 0; i < n; i++) {
      // 하나는 플레이어 근처, 나머지는 아무 데나
      const x = i === 0 && target ? cx(target) + (this.rng() * 2 - 1) * 120 : this.bounds.l + 40 + this.rng() * (this.bounds.r - this.bounds.l - 80);
      this.pillars.push({ x: Math.max(this.bounds.l + T.pillarW / 2, Math.min(this.bounds.r - T.pillarW / 2, x)), t: 0 });
      this.warn2({ x: x - T.pillarW / 2, y: (this.map.top ?? 0), w: T.pillarW, h: GROUND_Y - (this.map.top ?? 0) }, T.pillarWarn, '#ff2020', false);
    }
  }

  /** 마기 침식 (노멀부터): 오라 안에서 중첩이 쌓이고 밖에서 줄어듦. 중첩만큼 최대 HP 가 줄어 현재 HP 도 그 위로는 못 올라감 */
  private stepCorvusRot(dt: number) {
    const R = TRUE_CORVUS.hpRot, cutMax = R.maxCut[this.hardCorvus ? 'hard' : this.difficulty ?? ''] ?? 0;
    const boss = this.enemies.find(e => e.mob === 'true_corvus' && !e.dead);
    let healBoss = false;
    for (const p of this.players.values()) {
      const lv = boss?.aura ?? 0;
      const inside = !!boss && boss.phase === 2 && lv > 0 && (cutMax > 0 || this.storyCorvus) && p.downT <= 0 && this.inCorvusAura(boss, p);
      const hard = this.hardCorvus ? R.hard : undefined;
      if (this.hardCorvus) {
        // 하드: 오라 밖이어도 안 풀림. 마지막으로 쌓이고 decayDelay 초 뒤부터 decayEvery 초마다 1씩 (오라 안에 있으면 계속 처음부터)
        const H = CORVUS_HARD.rot;
        if (inside) this.addRot(p, R.gain[lv] * H.gainMul * dt);
        else if (p.rot > 0) {
          p.rotT = (p.rotT ?? H.decayDelay) - dt;
          if (p.rotT <= 0) { p.rot = Math.max(0, p.rot - 1); p.rotT = H.decayEvery; }
        }
      } else if (inside) p.rot = Math.min(R.stackMax, p.rot + R.gain[lv] * R.gainMul * dt);
      else p.rot = Math.max(0, p.rot - (boss?.pat === 'tired' ? R.decayTired : R.decay) * dt);
      if (hard && boss && Math.floor(p.rot) >= R.stackMax) healBoss = true;
      p.hpCut = cutMax * Math.floor(p.rot) / R.stackMax;
      if (p.hpCut > 0 && p.downT <= 0) p.hp = Math.min(p.hp, Math.max(1, Math.round(p.stats.maxHp * (1 - p.hpCut))));
    }
    // 하드: 누군가 20중첩이면 코르버스 자힐 (초당 최대 HP 의 healPct, 1초마다 표시)
    if (healBoss && boss && R.hard) {
      boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * R.hard.healPct * dt);
      boss.healT = (boss.healT ?? 0) - dt;
      if (boss.healT <= 0) {
        boss.healT = 1;
        const n = Math.round(boss.maxHp * R.hard.healPct);
        this.float(cx(boss), boss.y - 30, `+${n}`, '#5ee08a', 22, 0.9);
        this.fx({ kind: 'ring', x: cx(boss), y: cy(boss), color: '#5ee08a', r0: 10, r1: 70, life: 0.5 });
      }
    }
  }

  /** 마기 기둥 (일발형): 솟는 순간 그 자리에 있던 플레이어는 공중으로 날아감 + 최대 HP 비율 피해 (방어력 무시). 잠깐 남았다 사라짐 */
  private stepPillars(dt: number) {
    const T = TRUE_CORVUS;
    for (const pl of this.pillars) {
      const was = pl.t;
      pl.t += dt;
      if (pl.t < T.pillarWarn || was >= T.pillarWarn) continue;
      this.events.push({ type: 'shake', amount: 5 });
      pl.hit = new Set();
      const area = { x: pl.x - T.pillarW / 2, y: (this.map.top ?? 0) - 200, w: T.pillarW, h: GROUND_Y + 200 };
      for (const p of this.players.values()) {
        if (p.data.riding || p.downT > 0 || !overlaps(p, area) || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
        pl.hit.add(p.id);
        // 노멀부터 최대 HP 비율 피해, 스토리·이지는 일반 공격처럼 고정 피해 (방어력·난이도 배율 적용)
        if (this.diff.extra) this.hurtPlayer(p, Math.round(p.stats.maxHp * (this.hardCorvus ? CORVUS_HARD.pillarHpPct : this.normalCorvus ? CORVUS_NORMAL.pillarHpPct : T.pillarHpPct)), Math.sign(cx(p) - pl.x) || 1, true);
        else this.hurtPlayer(p, this.mobDmg(T.pillarDmg), Math.sign(cx(p) - pl.x) || 1);
        p.vy = T.pillarLift; p.gravMul = T.pillarGrav; p.onGround = false; p.vx *= 0.3;
      }
    }
    this.pillars = this.pillars.filter(pl => pl.t < T.pillarWarn + T.pillarStay);
  }

  /** 협력 (이야기로 처음 깰 때 2페이즈): 로스 경비대 화살 일제 사격 → 보스 잠깐 묶임 */
  private stepVolley(e: Enemy, dt: number) {
    const T = TRUE_CORVUS;
    if (e.held || !this.storyCoop()) return;
    e.volleyT = (e.volleyT ?? 0) - dt;
    if (e.volleyT > 0) return;
    e.volleyT = T.volleyEvery;
    this.events.push({ type: 'say', who: 'npc:pamal', text: '쏴라!', life: 1.4 });
    for (let i = 0; i < 6; i++) this.fx({ kind: 'line', x1: this.bounds.l + 20 + i * 14, y1: GROUND_Y - 160 - i * 12, x2: cx(e) + (i - 3) * 8, y2: cy(e) - 20 + i * 6, color: '#e8e0c0', w: 2, life: 0.25 });
    e.rooted = T.volleyRoot;
    if (!e.pat) { e.leap = 'none'; e.vx = 0; }
    const volley = Math.round(T.volleyDmg * atkScale(bossRefLevel(e.mob, this.difficulty) ?? 1));
    e.hp = Math.max(1, e.hp - volley);
    this.hitFloat(e, volley, '#e8e0c0', 18);
  }

  /** 전설행동 시작: 붉은 오라 → 맵 끝으로 달려감 (플레이어와 먼 쪽) */
  private startLegend(e: Enemy) {
    const T = TRUE_CORVUS;
    e.legendT = this.range(T.legendEvery);
    e.legends = (e.legends ?? 0) + 1;
    // 협력: 두 번째 전설행동은 브람 일행이 증폭 장치 전선을 끊어 한 번 막음
    if (e.legends === 2 && this.storyCoop()) {
      this.events.push({ type: 'say', who: 'npc:bram', text: '전선은 우리가 끊는다!', life: 2 });
      this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ffe080', r0: 10, r1: 90, life: 0.4 });
      e.pat = 'tired'; e.ph = 0; e.phT = T.cutStagger; e.leap = 'crouch'; e.vx = 0;
      return;
    }
    // 마기를 다시 모음: 실드 가득
    if ((e.shield ?? 1) < 1) { e.shield = 1; this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#b060ff', r0: 10, r1: 140, life: 0.5 }); }
    // 맵 양 끝 중 랜덤 한쪽 (먼저 허공에 떠올랐다가 텔레포트)
    const left = this.rng() < 0.5;
    e.pat = 'legend'; e.ph = 6; e.phT = T.legendFloat; e.leap = 'none'; e.vx = 0;
    e.diveX = left ? this.bounds.l + e.w / 2 + 10 : this.bounds.r - e.w / 2 - 10;
    this.float(cx(e), e.y - 30, '!!', '#ff3030', 32, 1.5);
  }

  /** 작은 파동 나갈 시각들 (최대 n 개, deadline 초 안, 간격은 smallGap) */
  private smallWaveTimes(n: number, deadline: number) {
    const T = TRUE_CORVUS, at: number[] = [];
    let t = this.range(T.smallFirst);
    for (let i = n; i > 0 && t <= deadline; i--) { at.push(t); t += this.range(T.smallGap); }
    return at;
  }

  /** 시각이 지난 작은 파동을 내보냄: 코르버스 쪽에서 나가거나 반대쪽 벽에서 옴 */
  private spawnSmallWaves(e: Enemy, clock: number) {
    while (e.smallAt?.length && e.smallAt[0] <= clock) {
      e.smallAt.shift();
      const fromMe = this.rng() < 0.5;
      this.shockwaves.push(fromMe ? { x: cx(e) + e.dir * 30, dir: e.dir, hit: new Set(), small: true }
        : { x: e.dir > 0 ? this.bounds.r : this.bounds.l, dir: (e.dir > 0 ? -1 : 1) as 1 | -1, hit: new Set(), small: true });
    }
  }

  /** 전설행동 · 지쳐 주저앉음 · 끌어당기기 */
  private trueCorvusSpecial(e: Enemy, target: PlayerState | null, dt: number) {
    const T = TRUE_CORVUS, mid = (this.bounds.l + this.bounds.r) / 2;
    e.phT = (e.phT ?? 0) - dt;
    if (e.pat === 'pull') {
      e.vx = 0;
      // 손을 뻗고 떠는 동안 (플레이어도 떨림 — 그림은 클라이언트)
      if (e.ph === 0) {
        if (e.phT > 0) return;
        e.ph = 1; e.phT = T.pullDrag;
      }
      // 끌려감: 점점 빨라짐. 걷는 방향과 상관없이 코르버스 쪽으로 (코앞 pullStop 까지)
      const prog = 1 - Math.max(0, e.phT) / T.pullDrag, v = T.pullV0 + (T.pullV1 - T.pullV0) * prog * prog;
      let any = false;
      for (const p of this.players.values()) {
        if (p.data.riding || p.downT > 0) continue;
        const dist = cx(e) - cx(p), gap = Math.abs(dist) - T.pullStop;
        if (gap <= 0) continue;
        any = true;
        p.x += Math.sign(dist) * Math.min(v * dt, gap);
        p.x = Math.max(this.bounds.l, Math.min(this.bounds.r - p.w, p.x));
        this.fx({ kind: 'line', x1: cx(p), y1: cy(p), x2: cx(e), y2: cy(e), color: '#b060ff', w: 3, life: 0.12 });
      }
      if (e.phT > 0 && any) return;
      e.pat = undefined; e.leap = 'none'; e.leapCd = this.range(CORVUS_AI.every);
      return;
    }
    if (e.pat === 'vortex') {
      e.vx = 0;
      if (e.ph === 0) {
        if (e.phT > 0) return;
        e.ph = 1; e.phT = T.vortexDrag;
      }
      if (e.ph === 1) {
        // 길게 점점 빨려듦 (걷는 방향과 상관없이)
        const prog = 1 - Math.max(0, e.phT) / T.vortexDrag, v = T.vortexV0 + (T.vortexV1 - T.vortexV0) * prog * prog;
        for (const p of this.players.values()) {
          if (p.data.riding || p.downT > 0) continue;
          const dist = cx(e) - cx(p), gap = Math.abs(dist) - T.pullStop;
          if (gap <= 0) continue;
          p.x += Math.sign(dist) * Math.min(v * dt, gap);
          p.x = Math.max(this.bounds.l, Math.min(this.bounds.r - p.w, p.x));
          this.fx({ kind: 'line', x1: cx(p), y1: cy(p), x2: cx(e), y2: cy(e), color: '#b060ff', w: 3, life: 0.12 });
        }
        if (e.phT > 0) return;
        // 빠져나갈 틈: 앞·뒤 예고
        e.ph = 2; e.phT = T.vortexGap;
        if (this.hardCorvus) this.warn2(this.hardVortexArea(e), T.vortexGap, '#ff2020');
        else for (const side of [-1, 1]) this.warn2(this.vortexArea(e, side), T.vortexGap, '#ff2020');
        return;
      }
      if (e.phT > 0) return;
      if (this.hardCorvus) this.hardVortexHit(e);
      else for (const side of [-1, 1]) this.corvusHit(e, this.vortexArea(e, side), Math.round(T.vortexDmg * T.p2Dmg));
      e.pat = undefined; e.leap = 'none'; e.leapCd = this.range(CORVUS_AI.every);
      return;
    }
    if (e.pat === 'tired') {
      e.vx = 0; e.leap = 'crouch';
      if (e.phT <= 0) { e.pat = undefined; e.leap = 'none'; e.leapCd = this.range(CORVUS_AI.every); }
      return;
    }
    // 전설행동 시작: 허공에 떠올랐다가 → 깜빡 사라지며 텔레포트 → 맵 끝에 나타남
    if (e.ph === 6) {
      e.vx = 0;
      const k = 1 - Math.max(0, e.phT) / T.legendFloat;
      e.lift = T.legendLift * Math.sin(Math.min(1, k) * Math.PI / 2);
      e.hidden = k > 0.88;
      if (e.phT > 0) return;
      this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff3030', r0: 10, r1: 90, life: 0.35 });
      e.x = (e.diveX ?? cx(e)) - e.w / 2; e.lift = 0; e.hidden = false;
      this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff3030', r0: 10, r1: 110, life: 0.4 });
      this.events.push({ type: 'shake', amount: 8 });
      e.ph = 0;
      return;
    }
    // 전설행동 단계: 0 맵 끝으로 → 1 예고 → 2 팔 들기 → (내려찍기) → 3 팔 들기 → (내려찍기) → 4 가운데로 달려옴 → 지침
    const to = e.diveX ?? cx(e);
    if (e.ph === 0) {
      const d = to - cx(e);
      if (Math.abs(d) > 10) { e.dir = d > 0 ? 1 : -1; e.vx = e.dir * T.legendRun; return; }
      e.vx = 0;
      e.dir = mid > cx(e) ? 1 : -1;
      const waves = this.diff.extra ? T.legendWavesExtra : T.legendWaves;
      this.warn2({ x: e.dir > 0 ? cx(e) : this.bounds.l, y: GROUND_Y - T.legendBand, w: e.dir > 0 ? this.bounds.r - cx(e) : cx(e) - this.bounds.l, h: T.legendBand }, T.legendWindup + T.legendRaise + (waves - 1) * T.legendGap + 0.2, '#ff2020');
      e.ph = 1; e.phT = T.legendWindup; e.leap = 'none'; e.hitN = 0;
      // 노멀부터: 대기 동안 예고 없는 작은 파동이 불규칙하게 (큰 파동이 나오기 전에 모두 지나감)
      if (this.diff.extra) {
        e.smallAt = this.smallWaveTimes(this.rng() < 0.5 ? 3 : 2, T.smallEnd);
      }
      return;
    }
    e.vx = 0;
    if (e.ph === 1 && e.smallAt?.length) {
      const clock = T.legendWindup - e.phT;
      this.spawnSmallWaves(e, clock);
    }
    if ((e.ph === 1 || e.ph === 3) && e.phT <= 0) { e.ph = 2; e.phT = T.legendRaise; e.leap = 'crouch'; return; }
    if (e.ph === 2 && e.phT <= 0) {
      // 내려찍기: 바닥 파동이 전방으로 퍼짐
      e.leap = 'leap';
      this.events.push({ type: 'shake', amount: 14 });
      this.fx({ kind: 'ring', x: cx(e) + e.dir * 40, y: GROUND_Y - 10, color: '#ff3030', r0: 10, r1: 260, life: 0.45 });
      this.shockwaves.push({ x: cx(e) + e.dir * 30, dir: e.dir, hit: new Set() });
      e.hitN = (e.hitN ?? 0) + 1;
      if (e.hitN < (this.diff.extra ? T.legendWavesExtra : T.legendWaves)) { e.ph = 3; e.phT = T.legendGap - T.legendRaise; }
      else { e.ph = 5; e.phT = 0.4; e.hitN = 0; }
      return;
    }
    if (e.ph === 5) {
      if (e.phT > 0) return;
      // 가운데로 달려오다 지쳐 주저앉음 (극딜 타이밍)
      const d = mid - cx(e);
      if (Math.abs(d) > 20) { e.dir = d > 0 ? 1 : -1; e.vx = e.dir * T.legendRun * 0.8; e.leap = 'none'; return; }
      // 스토리는 확정 탈진, 이지부터는 유예 동안 일정 피해를 줘야 탈진
      if (this.difficulty && !this.storyCorvus) { e.ph = 7; e.phT = T.tiredGrace; e.graceDmg = 0; e.leap = 'none'; e.vx = 0; this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff3030', r0: 10, r1: 90, life: 0.4 }); return; }
      e.pat = 'tired'; e.ph = 0; e.phT = T.legendTired; e.leap = 'crouch';
      this.float(cx(e), e.y - 20, '…', '#d0d0d0', 26, 1.2);
    }
    // 유예: 가운데에서 마기를 모으며 버팀. 일정 피해를 받으면 탈진, 시간이 지나면 탈진 없이 다시 패턴
    if (e.ph === 7) {
      e.vx = 0;
      if ((e.graceDmg ?? 0) >= e.maxHp * T.tiredHpPct) {
        e.pat = 'tired'; e.ph = 0; e.phT = T.legendTired; e.leap = 'crouch';
        this.events.push({ type: 'shake', amount: 8 });
        this.float(cx(e), e.y - 20, '…', '#d0d0d0', 26, 1.2);
      } else if (e.phT <= 0) {
        // 하드: 탈진을 못 시키면 마기 실드 회복
        if (this.bigLoop) { e.shield = Math.min(1, (e.shield ?? 0) + CORVUS_HARD.shield.failRegen); this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#b060ff', r0: 10, r1: 140, life: 0.5 }); }
        e.pat = undefined; e.ph = 0; e.leap = 'none'; e.leapCd = this.range(CORVUS_AI.every);
      }
    }
    void target;
  }

  // ===================== (진) 코르버스 하드 2페이즈 (CORVUS_HARD) =====================
  /** 하드·하드(열화판): 2페이즈가 리메이크 패턴 */
  private get hardCorvus() { return this.difficulty === 'hard' || this.difficulty === 'hard_lite'; }
  /** 스토리: 하드 구조를 덜어낸 판 (CORVUS_STORY) */
  private get storyCorvus() { return this.difficulty === 'story'; }
  /** 2페이즈가 큰 패턴 순환 구조 (스토리·하드·하드(열화판)) */
  private get bigLoop() { return this.hardCorvus || this.storyCorvus || this.normalCorvus; }
  /** 노멀: 하드 구조에서 즉사·자힐·대흡입·까마귀를 뺀 중간판 (CORVUS_NORMAL) */
  private get normalCorvus() { return this.difficulty === 'normal'; }
  /** 기둥을 하나 더 솟게 할지: 평균 avg 개 (소수 부분은 확률) */
  private pillarRoom(avg: number) {
    const n = Math.floor(avg), n0 = this.pillars.length;
    return n0 < n || (n0 === n && this.rng() < avg - n);
  }

  /** 협력(이야기로 처음 깰 때, 스토리): 두 번째 큰 패턴은 브람 일행이 전선을 끊어 막음. 막았으면 true */
  private coopCut(e: Enemy) {
    if (!this.storyCorvus || !this.storyCoop()) return false;
    e.legends = (e.legends ?? 0) + 1;
    if (e.legends !== 2) return false;
    const T = TRUE_CORVUS;
    this.events.push({ type: 'say', who: 'npc:bram', text: '전선은 우리가 끊는다!', life: 2 });
    this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ffe080', r0: 10, r1: 90, life: 0.4 });
    e.bigT = CORVUS_HARD.bigGap; e.bigNext = e.bigNext === 'purge' ? 'wave' : 'purge';
    e.pat = 'tired'; e.ph = 0; e.phT = T.cutStagger; e.leap = 'crouch'; e.vx = 0;
    return true;
  }

  /** 침식 중첩 더하기 (최대 stackMax). 쌓이면 줄어드는 타이머가 처음부터 */
  private addRot(p: PlayerState, n: number) {
    if (p.downT > 0) return;
    p.rot = Math.min(TRUE_CORVUS.hpRot.stackMax, p.rot + n);
    p.rotT = CORVUS_HARD.rot.decayDelay;
  }

  /** 큰 패턴(마기 파도·결계 즉사) 진행 중 (탈진은 아님): 다른 타이머가 멈춤 */
  private inBigPattern(e: Enemy) { return e.pat === 'hwave' || e.pat === 'purge' || e.pat === 'legend'; }

  /** 큰 패턴 · 정화 구슬 · 까마귀 날리기 타이머 */
  private stepHardTimers(e: Enemy, dt: number) {
    const H = CORVUS_HARD;
    if (e.held || this.inBigPattern(e)) {
      // 큰 패턴 중엔 대흡입·끌어당기기도 멈춤 (corvusAi 가 깎은 만큼 되돌림)
      e.vortexT = (e.vortexT ?? 0) + dt; e.pullT = (e.pullT ?? 0) + dt;
      return;
    }
    if (e.pat !== 'tired') e.bigT = (e.bigT ?? 0) - dt;
    e.orbT = (e.orbT ?? 0) - dt;
    if (e.orbT <= 0) {
      e.orbT = H.orb.every;
      // 큰 패턴 직전에는 안 나옴
      if ((e.bigT ?? 0) > H.orb.noBefore) {
        const x = this.bounds.l + 80 + this.rng() * (this.bounds.r - this.bounds.l - 160);
        this.cleanseOrbs.push({ id: `co${this.nextId++}`, x, y: GROUND_Y - 260, t: 0 });
        this.fx({ kind: 'ring', x, y: GROUND_Y - 260, color: '#6ec8ff', r0: 6, r1: 60, life: 0.5 });
      }
    }
    e.crowT = (e.crowT ?? 0) - dt;
    if (e.crowT <= 0 && !this.hardCorvus) e.crowT = 1e9;
    if (e.crowT <= 0) {
      e.crowT = H.crows.every;
      const alive = this.enemies.filter(o => !o.dead && o.mob === 'magi_crow').length;
      const n = Math.min(H.crows.n, H.crows.max - alive);
      for (let i = 0; i < n; i++) {
        const c = this.spawnEnemy('magi_crow', cx(e) + (i ? 30 : -70), null, e.y - 50);
        c.dir = i ? 1 : -1; c.once = true;
      }
      if (n > 0) { this.float(cx(e), e.y - 30, '!', '#c080ff', 24, 0.8); this.fx({ kind: 'ring', x: cx(e), y: e.y, color: '#8a2a2a', r0: 10, r1: 80, life: 0.4 }); }
    }
  }

  /** 대흡입 마지막 공격 (하드): 코르버스 둘레 바닥 넓게. 점프로 피함, 맞으면 기절 */
  private hardVortexArea(e: Enemy) {
    const H = CORVUS_HARD;
    return { x: cx(e) - H.vortexR, y: GROUND_Y - H.vortexH, w: H.vortexR * 2, h: H.vortexH };
  }
  private hardVortexHit(e: Enemy) {
    const H = CORVUS_HARD, T = TRUE_CORVUS, area = this.hardVortexArea(e);
    this.fx({ kind: 'flame', x: area.x, y: GROUND_Y, w: area.w, h: 60, color: '#8a40c8', life: 0.35 });
    this.fx({ kind: 'ring', x: cx(e), y: GROUND_Y - 10, color: '#c080ff', r0: 10, r1: H.vortexR, life: 0.35 });
    this.events.push({ type: 'shake', amount: 10 });
    for (const p of this.players.values()) {
      if (p.downT > 0 || !overlaps(p, area) || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
      this.hurtPlayer(p, this.mobDmg(Math.round(T.vortexDmg * T.p2Dmg)), Math.sign(cx(p) - cx(e)) || e.dir);
      p.action = null; p.stunT = Math.max(p.stunT, H.vortexStun);
      this.float(cx(p), p.y - 34, '기절', '#ffd84a', 18, H.vortexStun);
    }
  }

  /** 마기 파도 시작: 떠오르며 양옆 기둥 벽이 솟음 */
  private startHardWave(e: Enemy) {
    const H = CORVUS_HARD.wave, w = this.storyCorvus ? 0 : (this.bounds.r - this.bounds.l) * (this.normalCorvus ? CORVUS_NORMAL.wallPct : H.wallPct);
    e.bigT = CORVUS_HARD.bigGap; e.bigNext = 'purge';
    e.pat = 'hwave'; e.ph = 0; e.phT = CORVUS_HARD.wavePrep.close; e.leap = 'none'; e.vx = 0; e.stabs = 0;
    e.wavesLeft = this.storyCorvus ? CORVUS_STORY.waves : this.normalCorvus ? CORVUS_NORMAL.waves : H.waves; e.nextSide = this.rng() < 0.5 ? -1 : 1;
    // 벽은 맵 끝(폭 0)에서 시작해 좁혀 옴, 코르버스는 첫 자리(벽이 다 좁혀진 뒤의 안쪽)로 먼저 텔레포트
    this.magiWalls = this.storyCorvus ? null : { l: this.bounds.l, r: this.bounds.r, rise: 1 };
    e.diveX = w;
    this.blades = [];
    this.bossAlert = this.storyCorvus ? null : { text: CORVUS_HARD.alert.wave };
    this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff3030', r0: 10, r1: 90, life: 0.35 });
    const side = e.nextSide, l = this.bounds.l + w, r = this.bounds.r - w;
    e.x = (side < 0 ? l + e.w / 2 + 6 : r - e.w / 2 - 6) - e.w / 2;
    e.dir = side < 0 ? 1 : -1;
    this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff3030', r0: 10, r1: 110, life: 0.4 });
    this.events.push({ type: 'shake', amount: 10 });
  }

  /** 마기 파도: 0 벽이 좁혀 옴 → 8 발도 자세 → 9 붉은 예고 → (2 팔 들기 → 내려찍기 → 3 기다림 → 1 텔레포트) × waves → 전설행동 끝부분(가운데로 와서 탈진)과 같음 */
  private stepHardWave(e: Enemy, dt: number) {
    const H = CORVUS_HARD.wave, P = CORVUS_HARD.wavePrep, T = TRUE_CORVUS, W = this.magiWalls;
    e.vx = 0;
    e.phT = (e.phT ?? 0) - dt;
    if (e.ph === 0) {
      // 양옆 기둥 벽이 맵 끝에서 서서히 좁혀 옴
      const k = Math.min(1, 1 - Math.max(0, e.phT) / P.close), w = (e.diveX ?? 0) * (1 - (1 - k) * (1 - k));
      if (W) { W.l = this.bounds.l + w; W.r = this.bounds.r - w; }
      if (e.phT > 0) return;
      e.ph = 8; e.phT = P.draw; e.leap = 'crouch';
      return;
    }
    if (e.ph === 8) {
      // 자세를 낮추고 칼집에서 검을 뽑으려는 자세
      if (e.phT > 0) return;
      this.bossAlert = null;
      const l = W ? W.l : this.bounds.l, r = W ? W.r : this.bounds.r;
      this.warn2({ x: l, y: GROUND_Y - 120, w: r - l, h: 120 }, P.warnLead + H.raise, '#ff2020');
      e.ph = 9; e.phT = P.warnLead;
      return;
    }
    if (e.ph === 9) {
      if (e.phT > 0) return;
      e.ph = 2; e.phT = H.raise; e.leap = 'crouch';
      return;
    }
    if (e.ph === 1) {
      if (e.phT > 0) return;
      // 왼쪽 또는 오른쪽 벽 바로 안쪽에 나타남 (같은 쪽이 연달아 나올 수도 있음)
      const side = e.nextSide ?? 1, l = W ? W.l : this.bounds.l, r = W ? W.r : this.bounds.r;
      e.x = (side < 0 ? l + e.w / 2 + 6 : r - e.w / 2 - 6) - e.w / 2;
      e.dir = side < 0 ? 1 : -1; e.hidden = false; e.lift = 0;
      this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff3030', r0: 10, r1: 110, life: 0.4 });
      this.events.push({ type: 'shake', amount: 6 });
      this.warn2({ x: e.dir > 0 ? cx(e) : l, y: GROUND_Y - T.legendBand, w: e.dir > 0 ? r - cx(e) : cx(e) - l, h: T.legendBand }, H.raise + 0.15, '#ff2020');
      e.ph = 2; e.phT = H.raise; e.leap = 'crouch';
      return;
    }
    if (e.ph === 2) {
      if (e.phT > 0) return;
      e.leap = 'leap';
      this.events.push({ type: 'shake', amount: 14 });
      this.fx({ kind: 'ring', x: cx(e) + e.dir * 40, y: GROUND_Y - 10, color: '#ff3030', r0: 10, r1: 260, life: 0.45 });
      this.shockwaves.push({ x: cx(e) + e.dir * 30, dir: e.dir, hit: new Set() });
      e.wavesLeft = (e.wavesLeft ?? 1) - 1;
      if (e.wavesLeft <= 0) { e.ph = 4; e.phT = 0.4; return; }
      // 다음 파도: 점프로 넘을 여유(gap) + 반대쪽에서 쏘면 파도가 맵을 건너는 시간만큼 더
      if (this.storyCorvus) {
        // 스토리: 자리를 안 바꿈 (텔레포트 없이 같은 쪽에서 계속)
        e.ph = 3; e.phT = Math.max(0.05, this.range(H.gap) - H.raise);
        return;
      }
      const next: 1 | -1 = this.rng() < 0.5 ? -1 : 1, cur = e.dir > 0 ? -1 : 1;
      const cross = next !== cur && W ? (W.r - W.l) / T.legendWaveSpeed : 0;
      e.nextSide = next;
      e.ph = 3; e.phT = Math.max(0.05, this.range(H.gap) + cross - H.tpTime - H.raise);
      return;
    }
    if (e.ph === 3) {
      if (e.phT > 0) return;
      if (this.storyCorvus) {
        this.warn2({ x: e.dir > 0 ? cx(e) : this.bounds.l, y: GROUND_Y - T.legendBand, w: e.dir > 0 ? this.bounds.r - cx(e) : cx(e) - this.bounds.l, h: T.legendBand }, H.raise + 0.15, '#ff2020');
        e.ph = 2; e.phT = H.raise; e.leap = 'crouch';
        return;
      }
      e.leap = 'none'; e.hidden = true; e.ph = 1; e.phT = H.tpTime;
      this.fx({ kind: 'ring', x: cx(e), y: cy(e), color: '#ff3030', r0: 10, r1: 90, life: 0.3 });
      return;
    }
    // 마지막 파도가 다 지나가면 벽이 내려가고, 전설행동처럼 가운데로 와서 버팀 → 탈진
    if (e.phT > 0 || this.shockwaves.length) return;
    this.magiWalls = null;
    e.pat = 'legend'; e.ph = 5; e.phT = 0; e.leap = 'none';
  }

  /** 결계 즉사 준비 시간 (스토리는 더 김) */
  private get purgeCharge() { return this.storyCorvus ? CORVUS_STORY.purgeCharge : CORVUS_HARD.purge.charge; }

  /** 결계 즉사 시작: 중앙 위로 떠오름, 맵 랜덤 자리에 파란 구체 */
  private startPurge(e: Enemy) {
    const P = CORVUS_HARD.purge;
    e.bigT = CORVUS_HARD.bigGap; e.bigNext = 'wave';
    e.pat = 'purge'; e.ph = 0; e.phT = P.rise; e.leap = 'none'; e.vx = 0; e.stabs = 0; e.air = true;
    this.blades = [];
    const sx = this.bounds.l + 120 + this.rng() * (this.bounds.r - this.bounds.l - 240), sd = MONSTERS.magi_seal;
    const seal = this.spawnEnemy('magi_seal', sx - sd.w / 2, null, GROUND_Y - sd.h);
    seal.once = true; e.sealId = seal.id;
    this.fx({ kind: 'ring', x: sx, y: GROUND_Y - P.sealY - P.orbR, color: '#6ec8ff', r0: 6, r1: 80, life: 0.6 });
    e.purgeHit = [];
    this.crowStorm = { ph: 'charge', t: 0, len: P.rise + this.purgeCharge };
    this.bossAlert = { text: CORVUS_HARD.alert.purge, shout: CORVUS_HARD.alert.purgeShout };
    this.float(cx(e), e.y - 30, '!!', '#ff3030', 32, 1.5);
  }

  /** 결계 즉사: 0 떠오름 → 1 준비(까마귀떼 몰려옴) → 2 시전 (결계 밖 즉사, 실드 1단계 충전) → 3 착지 */
  private stepPurge(e: Enemy, dt: number) {
    const P = CORVUS_HARD.purge, mid = (this.bounds.l + this.bounds.r) / 2, top = GROUND_Y - e.h - P.liftY;
    e.vx = 0; e.vy = 0;
    e.phT = (e.phT ?? 0) - dt;
    if (this.crowStorm) this.crowStorm.t += dt;
    if (e.ph === 0) {
      const k = Math.min(1, 1 - Math.max(0, e.phT) / P.rise);
      e.x += (mid - cx(e)) * Math.min(1, dt * 6);
      e.y = (GROUND_Y - e.h) + (top - (GROUND_Y - e.h)) * Math.sin(k * Math.PI / 2);
      if (e.phT > 0) return;
      e.x = mid - e.w / 2; e.y = top; e.ph = 1; e.phT = this.purgeCharge;
      return;
    }
    if (e.ph === 1) {
      e.y = top + Math.sin(this.time * 2) * 6;
      if (e.phT > 0) return;
      e.ph = 2; e.phT = P.attack;
      this.crowStorm = { ph: 'attack', t: 0, len: P.attack };
      this.bossAlert = null;
      this.pillars = [];
      this.events.push({ type: 'shake', amount: 16 });
      return;
    }
    if (e.ph === 2) {
      e.y = top + Math.sin(this.time * 9) * 3;
      // 시전하는 동안 마기 실드 1단계 충전
      e.shield = Math.min(1, (e.shield ?? 0) + CORVUS_HARD.shield.charge * dt / P.attack);
      for (const p of this.players.values()) {
        if (p.downT > 0 || p.hp <= 0 || p.data.riding || this.inBarrier(p)) continue;
        if (this.storyCorvus) {
          // 스토리: 결계 밖에 있던 순간 현재 HP 의 90% 를 딱 한 번 (결계를 들락거려도 이번 패턴엔 1번)
          if (e.purgeHit?.includes(p.id)) continue;
          (e.purgeHit ??= []).push(p.id);
          const d = Math.min(p.hp - 1, Math.floor(p.hp * CORVUS_STORY.purgeHpPct));
          p.hp -= d; p.action = null;
          this.float(cx(p), p.y - 10, `-${d}`, '#ff3030', 26, 1.2);
          this.events.push({ type: 'shake', amount: 10 });
          continue;
        }
        this.float(cx(p), p.y - 10, `-${Math.ceil(p.hp)}`, '#ff3030', 26, 1.2);
        p.hp = 0; p.action = null;
      }
      if (Math.floor(this.time * 8) !== Math.floor((this.time - dt) * 8)) this.events.push({ type: 'shake', amount: 4 });
      if (e.phT > 0) return;
      e.ph = 3; e.phT = P.land;
      this.crowStorm = null;
      return;
    }
    // 착지: 결계·남은 구체 사라짐, 다시 행동
    const k = 1 - Math.max(0, e.phT) / P.land;
    e.y = top + ((GROUND_Y - e.h) - top) * k * k;
    if (e.phT > 0) return;
    e.y = GROUND_Y - e.h; e.air = false; e.onGround = true;
    this.events.push({ type: 'shake', amount: 10 });
    const seal = this.enemies.find(o => o.id === e.sealId);
    if (seal && !seal.dead) { seal.dead = true; seal.deadT = 0; }
    this.barrier = null;
    e.pat = undefined; e.ph = 0; e.leap = 'none'; e.leapCd = this.range(CORVUS_AI.every);
  }

  /** 구체를 깨면 그 자리에 결계 */
  private openBarrier(e: Enemy) {
    this.barrier = { x: cx(e), t: 0 };
    this.fx({ kind: 'ring', x: cx(e), y: GROUND_Y - 20, color: '#6ec8ff', r0: 10, r1: CORVUS_HARD.purge.barrierR * 1.3, life: 0.6 });
  }

  /** 결계 안 (땅을 중심으로 한 반구) */
  private inBarrier(p: PlayerState) {
    const b = this.barrier;
    return !!b && Math.hypot(cx(p) - b.x, GROUND_Y - (p.y + p.h)) <= CORVUS_HARD.purge.barrierR;
  }

  /** 보스가 죽으면 하드 패턴 정리 (까마귀·구체도 사라짐) */
  private clearCorvusHard() {
    for (const o of this.enemies) if (!o.dead && (o.mob === 'magi_crow' || o.mob === 'magi_seal')) { o.dead = true; o.deadT = 0; }
    this.magiWalls = null; this.cleanseOrbs = []; this.barrier = null; this.crowStorm = null; this.bossAlert = null;
  }

  /** 기둥 벽 · 정화 구슬 · 결계 */
  private stepCorvusHard(dt: number) {
    const H = CORVUS_HARD;
    const W = this.magiWalls;
    if (W) {
      for (const p of this.players.values()) {
        if (p.downT > 0 || p.data.riding) continue;
        const side = p.x < W.l ? -1 : p.x + p.w > W.r ? 1 : 0;
        if (!side) continue;
        // 벽에 닿으면 큰 피해 + 안쪽으로 튕김 (무적이면 튕기기만)
        p.x = side < 0 ? W.l : W.r - p.w;
        if (!((p.invT > 0 && !p.touchInv) || (p.action && p.action.inv))) {
          this.hurtPlayer(p, Math.round(p.stats.maxHp * (this.normalCorvus ? CORVUS_NORMAL.wallHpPct : H.wave.wallHpPct)), -side, true);
          this.fx({ kind: 'ring', x: cx(p), y: cy(p), color: '#ff3030', r0: 10, r1: 70, life: 0.35 });
        }
        p.vx = -side * H.wave.wallPush;
      }
    }
    if (this.cleanseOrbs.length) {
      for (const o of this.cleanseOrbs) {
        o.t += dt;
        let best: PlayerState | null = null, bd = 1e9;
        for (const p of this.players.values()) { if (p.downT > 0) continue; const d = Math.hypot(cx(p) - o.x, cy(p) - o.y); if (d < bd) { bd = d; best = p; } }
        if (!best) continue;
        if (bd > 1) { const step = Math.min(bd, H.orb.speed * dt); o.x += (cx(best) - o.x) / bd * step; o.y += (cy(best) - o.y) / bd * step; }
        if (bd <= H.orb.r + 26) {
          best.rot = Math.max(0, best.rot - H.orb.cleanse);
          this.float(cx(best), best.y - 30, '정화', '#6ec8ff', 20, 1);
          this.fx({ kind: 'ring', x: cx(best), y: cy(best), color: '#6ec8ff', r0: 10, r1: 80, life: 0.5 });
          o.t = 1e9;
        }
      }
      this.cleanseOrbs = this.cleanseOrbs.filter(o => o.t < H.orb.life);
    }
    if (this.barrier) {
      this.barrier.t += dt;
      // 결계 안: 무적 + 침식이 빠르게 정화
      for (const p of this.players.values()) {
        if (p.downT > 0 || !this.inBarrier(p)) continue;
        p.invT = Math.max(p.invT, 0.15); p.touchInv = false;
        if (p.rot > 0) p.rot = Math.max(0, p.rot - H.purge.cleanse * dt);
      }
    }
  }

  /** 전설행동 바닥 파동(shockwaves): 퍼지면서 땅에 있는 플레이어에게 큰 피해 + 기절 (슈퍼아머·캐스팅도 끊음, 점프로 피함) */
  private stepShockwaves(dt: number) {
    const T = TRUE_CORVUS;
    for (const w of this.shockwaves) {
      const prev = w.x;
      w.x += w.dir * (w.small ? T.smallSpeed : T.legendWaveSpeed) * dt;
      this.fx({ kind: 'flame', x: Math.min(prev, w.x) - 10, y: GROUND_Y, w: Math.abs(w.x - prev) + 20, h: w.small ? T.smallH + 10 : 100, color: w.small ? '#c060ff' : '#ff3030', life: 0.4 });
      for (const p of this.players.values()) {
        // 작은 파동은 땅에서 smallH 안만 (살짝만 떠도 피함), 큰 파동은 땅에 있으면
        const grounded = w.small ? p.y + p.h >= GROUND_Y - T.smallH : p.onGround && p.y + p.h >= GROUND_Y - 2;
        if (w.hit.has(p.id) || !grounded || p.data.riding || p.downT > 0 || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
        const px = cx(p);
        if ((px - prev) * w.dir < -p.w / 2 || (px - w.x) * w.dir > p.w / 2) continue;
        w.hit.add(p.id);
        if (w.small) { this.hurtPlayer(p, this.mobDmg(Math.round(T.smallDmg * T.p2Dmg)), w.dir); continue; }
        // 스토리 마기 파도: 최대 HP 비율 피해만 (방어력 무시, 기절 없음)
        if (this.storyCorvus) { this.hurtPlayer(p, Math.round(p.stats.maxHp * CORVUS_STORY.waveHpPct), w.dir, true); continue; }
        if (this.normalCorvus) { this.hurtPlayer(p, Math.round(p.stats.maxHp * CORVUS_NORMAL.waveHpPct), w.dir, true); continue; }
        // 하드 즉사 (받아내기·슈퍼아머로도 못 버팀, 점프로 피함)
        if (this.diff.extra) {
          this.float(cx(p), p.y - 10, `-${Math.ceil(p.hp)}`, '#ff3030', 26, 1.2);
          p.hp = 0; p.action = null;
          continue;
        }
        this.hurtPlayer(p, Math.round(p.stats.maxHp * T.legendHpPct), w.dir, true);
        // 기절한 채 두 번째 파동까지 맞지 않게 (한 번 맞으면 그 전설행동은 끝)
        p.action = null; p.stunT = Math.max(p.stunT, T.legendStun); p.invT = Math.max(p.invT, T.legendGap * 2 + 0.4);
        this.float(cx(p), p.y - 34, '기절', '#ffd84a', 18, T.legendStun);
      }
    }
    this.shockwaves = this.shockwaves.filter(w => w.x > this.bounds.l - 20 && w.x < this.bounds.r + 20);
  }

  /** 폭풍부리 그레이븐 (GRAVEN_AI): 걸어서 다가옴 → 쪼기 / 급강하 / 깃털 날리기 / 폭풍 날갯짓 */
  private gravenAi(e: Enemy, target: PlayerState | null, dt: number) {
    const A = GRAVEN_AI, dx = target ? cx(target) - cx(e) : 0;
    const end = () => { e.lastPat = e.pat; e.pat = undefined; e.ph = 0; e.leap = 'none'; e.air = false; e.hidden = false; e.leapCd = this.range(A.every); };
    const next = (ph: number, t: number) => { e.ph = ph; e.phT = t; };
    if (e.pat) {
      e.phT = (e.phT ?? 0) - dt;
      e.vx = 0;
      const ground = GROUND_Y - e.h;
      if (e.pat === 'peck') {
        if (e.ph === 0 && e.phT <= 0) { this.corvusHit(e, this.corvusArea(e, A.peckW, A.peckH), A.peckDmg); e.leap = 'leap'; next(1, A.peckRecover); }
        else if (e.ph === 1 && e.phT <= 0) end();
      } else if (e.pat === 'gust') {
        if (e.ph === 0 && e.phT <= 0) { next(1, A.gustTime); e.leap = 'leap'; }
        if (e.ph === 1) {
          this.gust = { x: cx(e), t: e.phT };
          for (const p of this.players.values()) {
            const d = Math.sign(cx(p) - cx(e)) || e.dir;
            p.x = Math.max(this.bounds.l, Math.min(this.bounds.r - p.w, p.x + d * A.gustPush * dt));
          }
          if (e.phT <= 0) { this.gust = null; end(); }
        }
      } else if (e.pat === 'dive') {
        if (e.ph === 0 && e.phT <= 0) { e.air = true; e.leap = 'leap'; next(1, 0); }
        else if (e.ph === 1) {
          // 날아올라 화면 밖으로 → 사라짐 (안 맞음)
          e.y -= A.riseSpeed * dt;
          if (e.y < (this.map.top ?? 0) - 400) { e.hidden = true; next(2, A.hideWait); }
        } else if (e.ph === 2 && e.phT <= 0) {
          e.diveX = target ? cx(target) : cx(e);
          this.warn2({ x: e.diveX - A.diveW / 2, y: this.map.top ?? 0, w: A.diveW, h: GROUND_Y - (this.map.top ?? 0) }, A.diveWarn, '#ff4040');
          next(3, A.diveWarn);
        } else if (e.ph === 3 && e.phT <= 0) {
          e.x = Math.max(this.bounds.l, Math.min(this.bounds.r - e.w, (e.diveX ?? cx(e)) - e.w / 2));
          e.y = (this.map.top ?? 0) - e.h - 40; e.hidden = false;
          next(4, 0);
        } else if (e.ph === 4) {
          e.y += A.diveSpeed * dt;
          if (e.y >= ground) {
            e.y = ground; e.air = false; e.onGround = true;
            const x = e.diveX ?? cx(e);
            this.corvusHit(e, { x: x - A.diveW / 2, y: GROUND_Y - e.h - 40, w: A.diveW, h: e.h + 40 }, A.diveDmg);
            this.events.push({ type: 'shake', amount: 14 });
            e.leap = 'crouch';
            next(5, A.diveRecover);
          }
        } else if (e.ph === 5 && e.phT <= 0) end();
      } else if (e.pat === 'feather') {
        const mid = (this.bounds.l + this.bounds.r) / 2, hy = GROUND_Y - A.featherY;
        if (e.ph === 0) {
          // 가운데 위로 날아감
          const tx = mid - e.w / 2, ty = hy - e.h / 2, ddx = tx - e.x, ddy = ty - e.y, d = Math.hypot(ddx, ddy), st = A.flySpeed * dt;
          e.air = true; e.leap = 'leap';
          if (ddx) e.dir = ddx > 0 ? 1 : -1;
          if (d <= st) { e.x = tx; e.y = ty; e.shots = 0; next(1, 0.3); } else { e.x += (ddx / d) * st; e.y += (ddy / d) * st; }
        } else if (e.ph === 1 && e.phT <= 0) {
          if (target) e.dir = cx(target) >= cx(e) ? 1 : -1;
          const ang0 = target ? Math.atan2(cy(target) - cy(e), cx(target) - cx(e)) : Math.PI / 2;
          const ang = ang0 + ((this.rng() * 2 - 1) * A.featherSpread * Math.PI) / 180;
          this.feathers.push({ id: `f${this.nextId++}`, x: cx(e), y: cy(e) + 10, vx: Math.cos(ang) * A.featherSpeed, vy: Math.sin(ang) * A.featherSpeed });
          e.shots = (e.shots ?? 0) + 1;
          if (e.shots >= A.featherN) next(2, 0); else e.phT = A.featherEvery;
        } else if (e.ph === 2) {
          e.y += A.flySpeed * dt;
          if (e.y >= ground) { e.y = ground; e.air = false; e.onGround = true; end(); }
        }
      }
      return;
    }
    if (target && Math.abs(dx) > MONSTER_AI.chaseDeadZone) e.dir = dx > 0 ? 1 : -1;
    e.vx = target && Math.abs(dx) > A.peckRange * 0.5 ? e.dir * e.speed : 0;
    if (!target || e.leapCd > 0 || !e.onGround) return;
    const near = Math.abs(dx) < A.peckRange + e.w / 2;
    const pats = ['peck', 'dive', 'feather', 'gust'] as const;
    const w: number[] = pats.map((pt, i) => (pt === e.lastPat ? 0 : (near ? A.near : A.far)[i]));
    let r = this.rng() * w.reduce((a, b) => a + b, 0), pick: (typeof pats)[number] = 'dive';
    for (let i = 0; i < pats.length; i++) { if ((r -= w[i]) < 0) { pick = pats[i]; break; } }
    e.pat = pick; e.ph = 0; e.vx = 0;
    if (pick === 'peck') { e.leap = 'crouch'; e.phT = A.peckWindup; this.warn2(this.corvusArea(e, A.peckW, A.peckH), A.peckWindup, '#ff7040'); }
    else if (pick === 'dive') { e.leap = 'crouch'; e.phT = A.diveCrouch; }
    else if (pick === 'gust') { e.leap = 'crouch'; e.phT = A.gustWindup; }
    else e.phT = 0;
  }

  /** 그레이븐 깃털: 날아가다 플레이어에게 맞거나 땅·맵 밖이면 사라짐 */
  private stepFeathers(dt: number) {
    const A = GRAVEN_AI, r = A.featherR;
    for (const f of this.feathers) {
      f.x += f.vx * dt; f.y += f.vy * dt;
      let gone = f.y > GROUND_Y || f.x < this.bounds.l - 40 || f.x > this.bounds.r + 40 || f.y < (this.map.top ?? 0) - 200;
      for (const p of this.players.values()) {
        if (gone || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
        if (!overlaps(p, { x: f.x - r, y: f.y - r, w: r * 2, h: r * 2 })) continue;
        gone = true;
        this.hurtPlayer(p, this.mobDmg(A.featherDmg), Math.sign(f.vx) || 1);
      }
      if (gone) f.vx = NaN;
    }
    this.feathers = this.feathers.filter(f => !Number.isNaN(f.vx));
    if (this.gust && !this.enemies.some(e => e.pat === 'gust' && !e.dead)) this.gust = null;
  }

  /** 코르버스 칼 범위: 몸 가운데(back 만큼 뒤)부터 앞쪽 w, 바닥에서 h */
  private corvusArea(e: Enemy, w: number, h: number, back = 0) {
    const x0 = cx(e) - e.dir * back;
    return { x: e.dir > 0 ? x0 : x0 - w, y: GROUND_Y - h, w, h };
  }

  private corvusHit(e: Enemy, area: Rect, dmg: number) {
    this.fx({ kind: 'flame', x: area.x, y: GROUND_Y, w: area.w, h: Math.min(area.h, 90), color: '#8a40c8', life: 0.25 });
    this.fx({ kind: 'ring', x: area.x + area.w / 2, y: GROUND_Y - 50, color: '#c080ff', r0: 10, r1: area.w * 0.6, life: 0.25 });
    this.events.push({ type: 'shake', amount: 6 });
    for (const p of this.players.values()) {
      if (!overlaps(p, area) || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
      this.hurtPlayer(p, this.mobDmg(dmg), Math.sign(cx(p) - cx(e)) || e.dir);
    }
  }

  /** 칼날 부메랑: 나갔다가 주인 쪽으로 되돌아옴. 앉은 플레이어는 몸 위쪽이 낮아서 안 맞음 */
  private stepBlades(dt: number) {
    const A = CORVUS_AI;
    // 패턴 예고 상자 시간 (보안장치가 있는 방은 stepRubble 이 셈)
    if (!this.orb) { for (const w of this.warns) w.t += dt; this.warns = this.warns.filter(w => w.t < w.life); }
    for (const b of this.blades) {
      const owner = this.enemies.find(o => o.id === b.owner && !o.dead);
      if (!owner) { b.dist = -1; continue; }
      const step = A.boomSpeed * dt;
      if (!b.back) {
        b.x += b.dir * step; b.dist += step;
        if (b.dist >= b.max || b.x <= this.bounds.l || b.x >= this.bounds.r) { b.back = true; b.hit.clear(); }
      } else {
        const d = cx(owner) - b.x;
        if (Math.abs(d) <= step + 10) { b.dist = -1; continue; }
        b.x += Math.sign(d) * step;
      }
      const box = { x: b.x - A.boomSize, y: GROUND_Y - A.boomTop, w: A.boomSize * 2, h: A.boomTop - A.boomBottom };
      for (const p of this.players.values()) {
        if (b.hit.has(p.id) || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
        const body = p.crouch ? { x: p.x, y: p.y + p.h * CROUCH_TOP, w: p.w, h: p.h * (1 - CROUCH_TOP) } : p;
        if (!overlaps(body, box)) continue;
        b.hit.add(p.id);
        this.hurtPlayer(p, this.mobDmg(A.boomDmg), b.back ? Math.sign(cx(owner) - b.x) || 1 : b.dir);
      }
    }
    this.blades = this.blades.filter(b => b.dist >= 0);
  }

  /** 코르버스 단검: 날아가 벽에 박힘(날아갈 때만 피해) → 회수 때 직선으로 돌아오며 피해. 높이는 부메랑과 같음 */
  private stepDaggers(dt: number) {
    const T = TRUE_CORVUS, A = CORVUS_AI;
    for (const d of this.daggers) {
      const owner = this.enemies.find(o => o.id === d.owner && !o.dead);
      if (!owner) { d.t = -1; continue; }
      if (d.st === 'stuck' || d.st === 'shake') { d.t += dt; continue; }
      const step = (d.st === 'fly' ? T.dagSpeed : T.dagBackSpeed) * dt;
      let dir: number = d.dir;
      if (d.st === 'fly') {
        d.x += d.dir * step;
        if (d.x <= this.bounds.l || d.x >= this.bounds.r) {
          d.x = Math.max(this.bounds.l, Math.min(this.bounds.r, d.x)); d.st = 'stuck'; d.t = 0;
          this.events.push({ type: 'shake', amount: 4 });
          this.fx({ kind: 'ring', x: d.x, y: GROUND_Y - (A.boomTop + A.boomBottom) / 2, color: '#d8d8e8', r0: 6, r1: 40, life: 0.25 });
        }
      } else {
        const diff = cx(owner) - d.x;
        dir = Math.sign(diff) || 1;
        if (Math.abs(diff) <= step + 10) { d.t = -1; continue; }
        d.x += dir * step;
      }
      const box = { x: d.x - T.dagSize, y: GROUND_Y - A.boomTop, w: T.dagSize * 2, h: A.boomTop - A.boomBottom };
      for (const p of this.players.values()) {
        if (d.hit.has(p.id) || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
        const body = p.crouch ? { x: p.x, y: p.y + p.h * CROUCH_TOP, w: p.w, h: p.h * (1 - CROUCH_TOP) } : p;
        if (!overlaps(body, box)) continue;
        d.hit.add(p.id);
        this.hurtPlayer(p, this.mobDmg(T.dagDmg), dir);
      }
    }
    this.daggers = this.daggers.filter(d => d.t >= 0);
  }

  /** 골렘 전방 내려치기: 앞쪽 범위 안 플레이어에게 피해 */
  /** 내려치기 범위: 골렘 가운데부터 앞쪽, 바닥에 붙은 낮은 띠 (점프로 피함) */
  private slamArea(e: Enemy) {
    return { x: e.dir > 0 ? cx(e) : cx(e) - GOLEM_AI.slamW, y: e.y + e.h - GOLEM_AI.slamH, w: GOLEM_AI.slamW, h: GOLEM_AI.slamH };
  }

  /** 패턴 예고 상자 (화면에 반투명으로) */
  private warn2(r: Rect, life: number, color: string, boss = true) { this.warns.push({ ...r, t: 0, life, color, boss }); }

  /** 대지 붕괴 (노멀부터): 땅에 서 있는 플레이어에게 최대 HP 비율 피해 */
  private golemQuake(e: Enemy) {
    this.events.push({ type: 'shake', amount: 18 });
    this.fx({ kind: 'ring', x: cx(e), y: GROUND_Y - 10, color: '#ff6040', r0: 30, r1: 600, life: 0.6 });
    for (let x = this.bounds.l; x < this.bounds.r; x += 70) this.fx({ kind: 'flame', x, y: GROUND_Y, w: 70, h: 46, color: '#c87050', life: 0.5 });
    for (const p of this.players.values()) {
      const grounded = p.onGround && p.y + p.h >= GROUND_Y - 2;
      if (p.data.riding || !grounded || p.downT > 0 || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
      // 하드: 즉사 (받아내기·슈퍼아머로도 못 버팀)
      if (this.difficulty === 'hard' && GOLEM_HARD.quakeKill) {
        this.float(cx(p), p.y - 10, `-${Math.ceil(p.hp)}`, '#ff3030', 26, 1.2);
        p.hp = 0; p.action = null;
        continue;
      }
      this.hurtPlayer(p, Math.round(p.stats.maxHp * GOLEM_NORMAL.quakeHpPct), Math.sign(cx(p) - cx(e)) || 1, true);
    }
  }

  /** 천장 잔해 (노멀부터): 주기적으로 몇 개, 하나는 플레이어 머리 위. 예고 띠 뒤에 떨어짐 */
  private stepRubble(dt: number, boss: Enemy | undefined) {
    const R = GOLEM_NORMAL;
    if (this.diff.extra && boss && !boss.held) {
      this.rubbleT -= dt;
      if (this.rubbleT <= 0) {
        this.rubbleT = this.range(R.rubbleEvery);
        const target = [...this.players.values()][0];
        for (let i = 0; i < R.rubbleN; i++) {
          const x = i === 0 && target ? cx(target) : this.bounds.l + R.rubbleW / 2 + this.rng() * (this.bounds.r - this.bounds.l - R.rubbleW);
          this.rubble.push({ x, t: 0 });
          this.warn2({ x: x - R.rubbleW / 2, y: this.map.top ?? 0, w: R.rubbleW, h: GROUND_Y - (this.map.top ?? 0) }, R.rubbleWarn, '#ffb060', false);
        }
      }
    }
    this.rubble = this.rubble.filter(r => {
      r.t += dt;
      if (r.t < R.rubbleWarn) return true;
      const area = { x: r.x - R.rubbleW / 2, y: 0, w: R.rubbleW, h: GROUND_Y };
      this.fx({ kind: 'ring', x: r.x, y: GROUND_Y - 10, color: '#b09070', r0: 8, r1: 46, life: 0.3 });
      this.events.push({ type: 'shake', amount: 4 });
      for (const p of this.players.values()) {
        if (p.data.riding || !overlaps(p, area) || p.downT > 0 || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
        this.hurtPlayer(p, this.mobDmg(R.rubbleDmg), Math.sign(cx(p) - r.x) || 1);
        // 하드: 잔해에 맞으면 잠깐 기절
        if (this.difficulty === 'hard' && p.hp > 0) {
          p.stunT = Math.max(p.stunT, GOLEM_HARD.rubbleStun);
          this.float(cx(p), p.y - 34, '기절', '#ffd84a', 18, GOLEM_HARD.rubbleStun);
        }
      }
      return false;
    });
    for (const w of this.warns) w.t += dt;
    this.warns = this.warns.filter(w => w.t < w.life);
  }

  private golemSlam(e: Enemy) {
    const area = this.slamArea(e);
    this.fx({ kind: 'ring', x: area.x + area.w / 2, y: e.y + e.h - 10, color: '#c8a070', r0: 20, r1: GOLEM_AI.slamW * 0.6, life: 0.35 });
    this.fx({ kind: 'flame', x: area.x, y: e.y + e.h, w: area.w, h: GOLEM_AI.slamH, color: '#c8a070', life: 0.35 });
    this.events.push({ type: 'shake', amount: 10 });
    for (const p of this.players.values()) {
      // 몸통 접촉으로 생긴 무적은 무시 (붙어 있으면 늘 접촉 무적이라 내려치기가 안 맞음)
      if (!overlaps(p, area) || (p.invT > 0 && !p.touchInv) || (p.action && p.action.inv)) continue;
      this.hurtPlayer(p, this.mobDmg(GOLEM_AI.slamDmg), Math.sign(cx(p) - cx(e)) || e.dir);
    }
  }

  /** 걷는 속도 (둔화 중이면 느림) */
  private walkSpeed(p: PlayerState) {
    const m = p.data.riding ? MOUNTS[p.data.riding] : undefined;
    return p.stats.speed * (m ? m.speed : p.slowT > 0 ? 1 - SLOW_DEBUFF.slow : 1);
  }

  /**
   * 탈것 타기 / 내리기 (V 키, 탈 것 창). id 를 주면 그 탈것 (타고 있는 것과 같으면 내림), 안 주면 마지막으로 탄 것.
   * 타거나 내린 뒤 MOUNT.cooldown 초 동안은 다시 못 함
   */
  toggleMount(p: PlayerState, id?: string) {
    if (this.map.noMount) { this.warn(p, '여기서는 탈것을 탈 수 없어'); return false; }
    const d = p.data;
    const want = id ?? (d.riding || d.mountPick || d.mounts[0]);
    if (!want || !d.mounts.includes(want)) { this.warn(p, '탈것이 없어'); return false; }
    if (p.mountCd > 0) { this.warn(p, `${Math.ceil(p.mountCd)}초 뒤에 할 수 있어`); return false; }
    if (p.downT > 0 || p.stunT > 0 || p.hurt > 0 || p.action) return false;
    if (d.riding && (!id || id === d.riding)) d.riding = null;
    else {
      d.riding = want;
      d.mountPick = want;
      p.buffer = null; p.crouch = false; p.slowT = 0;
    }
    p.mountCd = MOUNT.cooldown;
    return true;
  }

  /** 몬스터 공격(접촉 말고)에 맞음. pierce = 방어력 무시 (최대 HP 비율 피해) */
  /** 몬스터 말고 다른 이유로 맞음 (야바위 진 벌칙 등): 방어력 무시, 바라보는 반대쪽으로 튕김 */
  penalty(p: PlayerState, dmg: number) { this.hurtPlayer(p, Math.round(dmg * hpScale(p.data.level)), -p.face, true); }

  private hurtPlayer(p: PlayerState, dmg: number, dir: number, pierce = false) {
    if (this.cinematic) return;
    // 탈것을 타고 있으면 몬스터 공격을 전혀 안 받음
    if (p.data.riding) return;
    const grit = this.gritRoll(p);
    dmg = this.gritDmg(grit, this.guardDmg(p, pierce ? dmg : this.defDmg(p, dmg)));
    if (this.map.spar) dmg = Math.min(dmg, Math.max(0, p.hp - 1));
    p.hp -= dmg;
    p.touchInv = false;
    this.float(cx(p), p.y - 10, `-${dmg}`, '#ff6b6b', 18);
    if (grit || this.armorRoll(p)) { p.invT = 0.6; return; }
    p.invT = 1.0; p.hurt = 0.3; p.action = null;
    p.vx = dir * 300; p.vy = -340;
  }

  /** 방어력만큼 줄인 피해 (최소 1) */
  private defDmg(p: PlayerState, dmg: number) {
    const def = p.stats.def;
    if (def <= 0) return dmg;
    return Math.max(1, Math.round(dmg * (1 - Math.min(DEFENSE.cap, def / (def + DEFENSE.k)))));
  }

  /** 흘려베기 받아내기 중이면 받은 피해를 쌓고 줄인 피해를 돌려줌 */
  private guardDmg(p: PlayerState, dmg: number) {
    const g = p.action?.guard;
    if (!g) return dmg;
    g.taken += dmg;
    // 방패에서 알갱이가 뿜어짐 (흘려베기 원소 색)
    const el = p.data.learned.heullyeo;
    this.fx({ kind: 'anim', anim: 'guard_hit', x: p.x + p.w / 2, y: p.y + p.h / 2, face: p.face, owner: p.id, color: el ? ELEMENTS[el].color : '#dddddd', life: 0.55 });
    return Math.max(1, Math.round(dmg * HINT.heullyeo.taken));
  }

  /** 투지(부스탯): 확률로 슈퍼아머 + 받는 피해 감소 */
  private gritRoll(p: PlayerState) { return p.stats.grit > 0 && this.rng() < p.stats.grit; }
  private gritDmg(grit: boolean, dmg: number) { return grit ? Math.max(1, Math.round(dmg * (1 - SUB.gritCut))) : dmg; }

  /** 맞아도 안 밀림: 슈퍼아머 행동 중, 또는 슈퍼아머 확률 패시브 */
  private armorRoll(p: PlayerState) {
    if (p.action && p.action.superArmor) return true;
    const lv = passiveLv(p.data, 'armor');
    return lv > 0 && this.rng() < PASSIVE.armor.chance * lv;
  }

  /** 보안장치 오브: 주기적으로 조준(방향 고정) → 발사. 탄은 플레이어·골렘 모두 맞음. 골렘이 3번 맞으면 기절 */
  private stepOrb(dt: number) {
    const o = this.orb;
    if (o) {
      const boss = this.enemies.find(e => MONSTERS[e.mob].ai === 'golem' && !e.dead && !e.held);
      const target = [...this.players.values()][0];
      const aim = () => {
        if (!target) return;
        const dx = cx(target) - o.x, dy = cy(target) - o.y, d = Math.hypot(dx, dy) || 1;
        o.dir = { x: dx / d, y: dy / d };
      };
      if (!boss || boss.held) { o.dir = null; o.t = 0; o.locked = false; }
      else if (o.dir && !o.locked) {
        // 조준선이 플레이어를 따라감 → 시간이 다 되면 방향 고정
        aim();
        o.track -= dt;
        if (o.track <= 0) { o.locked = true; o.aimT = BOSS_ORB.aimTime; }
      } else if (o.dir) {
        o.aimT -= dt;
        if (o.aimT <= 0) {
          this.orbShots.push({ id: `o${this.nextId++}`, x: o.x, y: o.y, vx: o.dir.x * BOSS_ORB.speed, vy: o.dir.y * BOSS_ORB.speed });
          o.dir = null; o.t = 0; o.locked = false;
        }
      } else {
        o.t += dt;
        if (o.t >= BOSS_ORB.every && target) { aim(); o.track = BOSS_ORB.track; o.locked = false; }
      }
      this.stepRubble(dt, boss);
    }
    const r = BOSS_ORB.r;
    for (const s of this.orbShots) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      const box = { x: s.x - r, y: s.y - r, w: r * 2, h: r * 2 };
      let hit = s.y > GROUND_Y || s.x < -r || s.x > this.map.width + r;
      for (const e of this.enemies) {
        if (hit || e.dead || MONSTERS[e.mob].ai !== 'golem' || !overlaps(box, e)) continue;
        hit = true;
        if (e.groggy && e.groggy > 0) continue;
        e.orbHits = (e.orbHits ?? 0) + 1;
        this.fx({ kind: 'ring', x: s.x, y: s.y, color: '#6ec8ff', r0: 8, r1: 50, life: 0.3 });
        this.float(cx(e), e.y - 20, `${e.orbHits} / ${GOLEM_AI.groggyHits}`, '#6ec8ff', 20, 1.0);
        if (e.orbHits >= GOLEM_AI.groggyHits) {
          e.groggy = GOLEM_AI.groggyTime; e.leap = 'none'; e.pat = undefined; e.vx = 0;
          // 예고 중이던 골렘 패턴은 취소
          this.warns = this.warns.filter(w => !w.boss);
          this.float(cx(e), e.y - 44, '기절', '#ffd84a', 24, 1.4);
          this.events.push({ type: 'shake', amount: 8 });
        }
      }
      for (const p of this.players.values()) {
        if (hit || !overlaps(box, p) || p.invT > 0 || (p.action && p.action.inv)) continue;
        hit = true;
        this.hurtPlayer(p, this.mobDmg(BOSS_ORB.dmg), Math.sign(s.vx) || 1);
      }
      if (hit) s.vx = NaN;
    }
    this.orbShots = this.orbShots.filter(s => !Number.isNaN(s.vx));
  }

  private range([a, b]: readonly [number, number]) { return a + this.rng() * (b - a); }

  /** 몬스터가 주는 피해에 난이도 배수 */
  /** 몬스터 체력 배수: 보스는 보스별 표(BOSS_DIFF), 나머지는 난이도 공통 */
  private hpMul(mob: MonsterId) {
    const b = this.difficulty ? BOSS_DIFF[mob]?.[this.difficulty] : undefined;
    const ref = BOSS_SUMMONS.includes(mob) ? this.roomRef() : bossRefLevel(mob, this.difficulty);
    return (b ? b.hp : this.diff.hp) * (ref ? atkScale(ref) : 1);
  }
  /** 이 방 보스의 성장곡선 기준 레벨 */
  private roomRef() {
    for (const e of this.enemies) { const r = bossRefLevel(e.mob, this.difficulty); if (r) return r; }
    return undefined;
  }
  private isBossMob(mob: MonsterId) { return !!MONSTERS[mob].boss || BOSS_SUMMONS.includes(mob); }
  /** 나보다 레벨이 높은 일반 몬스터에게 주는 피해 배수 (보스·소환물·허수아비 제외) */
  private penaltyOn(p: PlayerState, e: Enemy) {
    const lv = MONSTERS[e.mob].level;
    return !lv || this.isBossMob(e.mob) ? 1 : levelPenalty(lv - p.data.level);
  }
  /** 받는 피해 배수: 방에 있는 보스의 표(BOSS_DIFF), 없으면 난이도 공통 */
  private dmgMul() {
    if (this.difficulty) for (const e of this.enemies) { const b = BOSS_DIFF[e.mob]?.[this.difficulty]; if (b) return b.dmg; }
    return this.diff.dmg;
  }
  /** 일반 몬스터의 피해 (몬스터 표가 이미 성장곡선 값) */
  private fieldDmg(d: number) { return Math.max(1, Math.round(d * this.dmgMul())); }
  /** 보스 패턴·보스 몸통 피해: 성장곡선 배수까지 */
  private mobDmg(d: number) {
    const ref = this.roomRef();
    return this.fieldDmg(d * (ref ? hpScale(ref) : 1));
  }

  // ===================== 골드 =====================
  /** 큰 금액은 동전 2개로 나눠 튀어나옴 */
  private dropGold(x: number, y: number, amt: number) {
    if (amt <= 0) return;
    const n = amt >= 12 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const a = i === n - 1 ? amt - Math.floor(amt / n) * (n - 1) : Math.floor(amt / n);
      this.coins.push({
        id: `c${this.nextId++}`, x: x - COIN.size / 2, y: y - COIN.size / 2, w: COIN.size, h: COIN.size,
        vx: (this.rng() - 0.5) * 160, vy: -380 - this.rng() * 120, onGround: false, drop: 0, plat: null, amt: a, t: 0,
      });
    }
  }

  private dropItem(x: number, y: number, item: string) {
    const sz = ITEM_DROP.size;
    this.coins.push({
      id: `c${this.nextId++}`, x: x - sz / 2, y: y - sz / 2, w: sz, h: sz,
      vx: (this.rng() - 0.5) * 120, vy: -420 - this.rng() * 80, onGround: false, drop: 0, plat: null, amt: 1, item, t: 0,
    });
  }

  /** 플레이어가 가방 칸을 바닥에 버림: 캐릭터 발밑에 그대로 떨어짐, ITEM_DROP.lock 초 동안 못 주움 */
  dropEntry(p: PlayerState, e: BagEntry) {
    const sz = ITEM_DROP.size;
    this.coins.push({
      id: `c${this.nextId++}`, x: cx(p) - sz / 2, y: p.y + p.h - sz, w: sz, h: sz,
      vx: 0, vy: 0, onGround: false, drop: 0, plat: null, amt: e.n, item: e.id, entry: e, lock: ITEM_DROP.lock, t: 0,
    });
  }

  private stepCoins(dt: number) {
    const players = [...this.players.values()];
    this.coins = this.coins.filter(c => {
      c.t += dt;
      stepBody(c, dt, this.solids, this.bounds);
      if (c.onGround) c.vx *= 1 - 8 * dt;
      // 캐릭터 몸이 닿아야 획득 (자동 줍기 없음)
      if (c.lock !== undefined) {
        c.lock -= dt;
        if (c.lock <= 0) c.lock = undefined;
      }
      const p = c.lock === undefined ? players.find(pl => overlaps(pl, c)) : undefined;
      if (p) {
        if (c.entry) {
          let added = false;
          const ready = newlyReady(p.data, () => { added = putBagEntry(p.data, c.entry!); });
          if (!added) { this.warn(p, BAG_FULL); return c.t < COIN.life; }
          for (const q of ready) this.questReady(p, q);
          this.logItem(p, c.item!);
        } else if (c.item) {
          // 가방이 가득 차면 줍지 않고 바닥에 남는다
          let added = false;
          const ready = newlyReady(p.data, () => { added = addItem(p.data, c.item!, c.amt); });
          if (!added) { this.warn(p, BAG_FULL); return c.t < COIN.life; }
          // 장비는 주울 때 부가효과를 굴림
          if (itemDef(c.item)?.kind === 'equip') {
            const e = p.data.bag.find(x => x?.uid === p.data.nextUid - 1);
            if (e) rollOptions(e, this.rng);
          }
          for (const q of ready) this.questReady(p, q);
          this.logItem(p, c.item, c.amt);
        } else {
          p.data.gold += c.amt;
          this.log(p, `골드 +${c.amt}`, '#ffd84a');
        }
        return false;
      }
      return c.t < COIN.life;
    });
  }

  private nearestPlayer(e: Enemy) {
    let best: PlayerState | null = null, bd = Infinity;
    for (const p of this.players.values()) {
      const d = Math.abs(cx(p) - cx(e)) + Math.abs(cy(p) - cy(e));
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // ===================== 그 밖 =====================
  /** 근처 NPC (발 높이가 맞아야: 다른 층 NPC·포탈 위에서 말이 걸리면 안 됨) */
  npcNear(p: PlayerState) {
    return mapNpcs(p.data, this.mapId).find(n => Math.abs(n.x - cx(p)) < 60 && Math.abs((n.y ?? GROUND_Y) - (p.y + p.h)) < 30) ?? null;
  }

  /** 근처 줍는 물건 (발 높이가 맞아야) */
  pickupNear(p: PlayerState) {
    return mapPickups(p.data, this.mapId).find(o => Math.abs(o.x - cx(p)) < 40 && Math.abs((o.y ?? GROUND_Y) - (p.y + p.h)) < 30) ?? null;
  }

  /** 줍기: 가방에 넣고(자리가 없으면 그대로) 영영 사라짐, 줍기 목표 숫자 */
  private takePickup(p: PlayerState, o: { id: string; x: number; y?: number; item: string; say?: string }) {
    if (!addItem(p.data, o.item)) return this.warn(p, BAG_FULL);
    p.data.flags[`got_${o.id}`] = 1;
    this.logItem(p, o.item);
    // 주울 때 혼잣말 (maps.ts pickups 의 say)
    if (o.say) this.events.push({ type: 'say', who: p.id, text: o.say, life: 3 });
    for (const q of questsOnGather(p.data, o.item)) this.questReady(p, q);
  }

  // ===================== 시스템 로그 =====================
  /** 화면 오른쪽 아래 로그 한 줄 (그 플레이어 화면에만) */
  private log(p: PlayerState, text: string, color?: string) { this.events.push({ type: 'log', playerId: p.id, text, color }); }
  /** 아이템 획득 로그 */
  private logItem(p: PlayerState, item: string, n = 1) { this.log(p, `${itemDef(item)?.name ?? item}${n > 1 ? ` ${n}개` : ''} 획득`); }

  // ===================== 채집 =====================
  /** 캘 수 있는 가까운 채집물 (발 높이가 맞아야, 다시 생기는 중이면 없음) */
  private gatherNear(p: PlayerState, withTool: boolean) {
    let best: (typeof this.gathers)[number] | null = null;
    for (const g of this.gathers) {
      const d = Math.abs(g.x - cx(p));
      if (g.t > 0 || d > GATHER.range || Math.abs(g.y - (p.y + p.h)) > 30 || withTool !== Boolean(GATHER_NODES[g.node].tool)) continue;
      if (!best || d < Math.abs(best.x - cx(p))) best = g;
    }
    return best;
  }

  treeNear(p: PlayerState) {
    return !p.data.riding && p.onGround ? this.gatherNear(p, false) : null;
  }

  /** Z [채집]: 도구에 맞는 채집물 앞에서 GATHER.time 초 → 1개, 내구도 −1 */
  private startGather(p: PlayerState, silent: boolean) {
    const tool = heldTool(p.data), g = this.gatherNear(p, true);
    if (!tool || !g || !p.onGround) return false;
    const node = GATHER_NODES[g.node];
    if (itemDef(tool.id)?.tool !== node.tool) {
      if (!silent) this.warn(p, `${node.tool === 'herb' ? '낫' : '곡괭이'}이 필요해`);
      return false;
    }
    p.vx = 0;
    p.action = {
      name: 'gather', t: 0, dur: GATHER.time,
      events: [{ at: GATHER.time - 0.02, fn: () => this.finishGather(p, g, tool) }],
      end: () => { p.lockT = 0.1; },
      update: () => { p.vx = 0; },
    };
    return true;
  }

  private finishGather(p: PlayerState, g: (typeof this.gathers)[number], tool?: BagEntry) {
    if (g.t > 0) return;
    const item = GATHER_NODES[g.node].item;
    let added = false;
    const ready = newlyReady(p.data, () => {
      added = addItem(p.data, item);
      if (added) questsOnGather(p.data, item);
    });
    if (!added) return this.warn(p, BAG_FULL);
    g.t = GATHER.respawn;
    this.logItem(p, item);
    for (const q of ready) this.questReady(p, q);
    // 같이 나오는 물건 (가방이 가득이면 그냥 없음)
    const ex = GATHER_NODES[g.node].extra;
    if (ex && this.rng() < ex.chance) {
      let gotExtra = false;
      const extraReady = newlyReady(p.data, () => { gotExtra = addItem(p.data, ex.item); });
      if (gotExtra) { this.logItem(p, ex.item); for (const q of extraReady) this.questReady(p, q); }
    }
    if (!tool) return;
    tool.dur = Math.max(0, (tool.dur ?? 1) - 1);
    if (tool.dur > 0) return;
    // 내구도 0: 파괴 (장비 칸에서 빠짐) → 대장장이 수리 또는 새로 사기
    tool.broken = true;
    if (p.data.equip.weapon === tool.uid) delete p.data.equip.weapon;
    this.log(p, `${itemDef(tool.id)?.name ?? tool.id} 파괴`, '#ff8a7a');
  }

  /** 근처 포탈 (화면에서 "↑ 이동" 말풍선용) */
  portalNear(p: PlayerState) {
    return mapPortals(p.data, this.mapId, this.cleared).find(o => Math.abs(o.x - cx(p)) < 40 && Math.abs((o.y ?? GROUND_Y) - (p.y + p.h)) < 30) ?? null;
  }

  /** 폭죽 쓰기: 서 있는 자리에 설치 (공중에서는 안 됨) */
  useFirework(p: PlayerState) {
    if (!p.onGround || p.hp <= 0 || !removeItem(p.data, 'firework')) return false;
    const y = p.y + p.h;
    this.fireworks.push({ id: `fw${this.nextId++}`, x: cx(p), y, burstY: Math.min(GROUND_Y - FIREWORK.burstH, y - FIREWORK.minRise), t: 0 });
    return true;
  }

  /** 포션 쓰기. kind 만 주면 (1·2번 키) 가진 것 중 가장 작은 것, item 을 주면 (가방에서) 그 포션 */
  usePotion(p: PlayerState, kind: PotionKind | string) {
    if (!POTIONS[kind]) return;
    const k = POTIONS[kind].kind;
    if (p.potionCd[k] > 0) return;
    const pick = kind === 'hp' || kind === 'mp' ? potionIds(k).find(id => countItem(p.data, id) > 0) : kind;
    if (!pick || countItem(p.data, pick) <= 0) return this.warn(p, `${k === 'hp' ? 'HP' : 'MP'} 포션이 없어`);
    if (k === 'hp' && p.hp >= p.stats.maxHp) return this.warn(p, 'HP가 가득 찼어');
    if (k === 'mp' && p.mp >= p.stats.maxMp) return this.warn(p, 'MP가 가득 찼어');
    removeItem(p.data, pick);
    p.potionCd[k] = POTION.cooldown;
    // 활력(부스탯): 포션 회복량 +
    const n = Math.round(POTIONS[pick].amount * (1 + p.stats.potion) * (k === 'hp' ? hpScale(p.data.level) : 1));
    if (k === 'hp') { p.hp = Math.min(p.stats.maxHp, p.hp + n); this.float(cx(p), p.y - 10, `+${n} HP`, '#ff8a8a', 16); }
    else { p.mp = Math.min(p.stats.maxMp, p.mp + n); this.float(cx(p), p.y - 10, `+${n} MP`, '#8ab0ff', 16); }
  }
}

export type { DerivedStats };
