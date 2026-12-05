// 게임 화면. Session 의 상태를 읽어서 그리기만 한다 (게임 규칙은 shared/ 에).
import Phaser from 'phaser';
import { GROUND_Y, JANG_SEAT, MAP_BGM } from '@shared/data/maps';
import { drawMapleBackdrop, drawMapleTree, drawRidgeShelter } from './mapleArt';
import { CLASSES, DOYAK, GIDUNG, HINT, SOYONG_VISUAL_R } from '@shared/data/classes';
import { EL_METEOR, EL_ORDER, EL_PENTA, EL_RESON, EMBER_WHEEL } from '@shared/data/job';
import type { Session } from '../session/LocalSession';
import type { Input } from '../input/Input';
import type { Hud } from '../hud/Hud';
import { palette, type Palette } from './palette';
import { professorMark } from '@shared/rules/progress';
import { playBgm } from '../audio/bgm';
import { achievementDef } from '@shared/data/achievements';
import { ELEMENTS, type Element } from '@shared/data/elements';
import type { Fx, GameEvent } from '@shared/sim/types';
import type { Enemy } from '@shared/sim/entities';

import { CART_PX, CART_TOP, WHEELS_X, WHEEL_D, WHEEL_Y, cartBody, cartWheel } from '../ui/mountArt';
/** 수레를 탈 때 캐릭터 발을 올리는 높이 (월드 px) */
const CART_SEAT = (CART_TOP - 6) * CART_PX;
const hex = (c: string) => parseInt(c.slice(1, 7), 16);
/** 바닥에 떨어진 물건 그림의 화면 크기 (원본이 16·32·64 여도 이 크기로 맞춤) */
const DROP_ICON_PX = 32;
/** 폭죽 터지는 색 (임시 그림) */
const FIREWORK_COLORS = [0xff5a5a, 0xffd23a, 0x5ad2ff, 0xa8ff5a, 0xff7ae0, 0xffa040];
/** 버린 지 얼마 안 돼 못 줍는 물건 틴트 (살짝 붉게) */
const DROP_LOCK_TINT = 0xff9a9a;

import { ICON_URLS } from '../ui/icons';
import { FIREWORK, itemDef } from '@shared/data/items';
import { GATHER_NODES } from '@shared/data/gather';
import { VFX, createVfxAnims, preloadVfx, vfxKey } from './vfx';
import { DAMAGE_STACK, damageNumber, preloadDamageDigits } from './damageDigits';
import { AVATAR_HEAD, AVATAR_SCALE, ClassAvatar, PlayerAvatar, addStaticHat, makeStaticAvatar, poseStaticAvatar, preloadAvatar } from './PlayerAvatar';
import { CutscenePlayer, type Stage } from '../story/CutscenePlayer';
import type { FxKind, Motion } from '@shared/data/cutscenes';
import { ALLY_AI } from '@shared/data/allies';
import type { EliteAffix } from '@shared/data/monsters';
import { QUESTS, QUEST_HUD_MAX } from '@shared/data/quests';
import { companionNpc, hudQuests, npcPlace, questTarget } from '@shared/rules/quests';
import { checkCond, mapNpcs, mapPickups, mapPortals, npcMark, offersQuest, selfMark, type QuestMark } from '@shared/rules/story';
import { nextPortal } from '@shared/rules/route';
import { SpeechBubble } from './SpeechBubble';
import { NPC_BUBBLE_RANGE, TALK_NPCS } from '@shared/data/npcs';
import slimeUrl from '../../../assets/img/sprites/enemies/01_slime/slime.png';
import honeySlimeUrl from '../../../assets/img/sprites/enemies/03_honeySlime/Honey_slime.png';
import { BOSS_ORB, CORVUS_AI, CORVUS_HARD, GRAVEN_AI, TRUE_CORVUS, corvusAuraRadius, ELITE, GOLEM_AI, GOLEM_NORMAL, COIN, COIN_ANIM, COIN_KINDS, MONSTERS, coinKind, type MonsterId } from '@shared/data/monsters';
import { CORVUS_ART_H, CORVUS_BLADE, CORVUS_PARTS, corvusPose, type CorvusState } from './corvusRig';
import { GOLEM_ART_H, GOLEM_DEATH_BOOM, GOLEM_DEATH_CRACK, GOLEM_DEATH_TIME, GOLEM_PARTS, golemPose, type GolemState } from './golemRig';
import coinBronze from '../../../assets/img/icon/coin/bronze_coin.png';
import coinIron from '../../../assets/img/icon/coin/iron_coin.png';
import coinSilver from '../../../assets/img/icon/coin/silver_coin.png';
import coinGold from '../../../assets/img/icon/coin/gold_coin.png';
import qmarkNew from '../../../assets/UI/speech_bubbles/exclamation_mark.png';
import qmarkDone from '../../../assets/UI/speech_bubbles/question_mark.png';
import qmarkTail from '../../../assets/UI/speech_bubbles/mark_tail.png';

/** 퀘스트 말풍선 (16×16 아이콘 + 16×20 꼬리, 같은 자리에 겹침) 화면 배율, NPC 머리 위 높이 */
const QMARK_SCALE = 2;
const QMARK_NPC_TOP = 108;

/** 마법 골렘 파츠 그림 (192×192 레이어별) */
const GOLEM_FILES = import.meta.glob('../../../assets/img/sprites/enemies/02_boss_Golem/golem_*.png', { eager: true, import: 'default' }) as Record<string, string>;
const CORVUS_FILES = import.meta.glob('../../../assets/img/sprites/enemies/boss_corvus/corvus_*.png', { eager: true, import: 'default' }) as Record<string, string>;
/** true 면 예전 임시 코르버스 그림(네모)을 씀 */
const CORVUS_OLD_LOOK = false;
/** true 면 예전 임시 골렘 그림(네모 블록)을 씀 */
const GOLEM_OLD_LOOK = false;

/** 골드 동전 그림 (16×16 칸, 가로로 프레임) */
const COIN_URLS = { bronze: coinBronze, iron: coinIron, silver: coinSilver, gold: coinGold };

/** 화면 높이 (월드 좌표). 땅(470)이 화면 76% 높이에 오도록 해서 아래쪽 HUD에 캐릭터가 가리지 않게 한다. 폭은 화면 비율에 따라 720~1280 */
/** 맵 밖으로 더 그리는 땅 폭 (화면이 맵보다 넓을 때용) */
const EDGE = 400;
import { VIEW_H, VIEW_MAX_W, canvasRect } from '../ui/stage';
import { Whispers } from '../ui/Whispers';
export { VIEW_H };
/** 세로로 긴 맵에서 카메라가 안 따라가는 범위: 발이 화면 위에서 이 비율 사이에 있으면 그대로 (벗어나면 따라감) */
const CAM_BAND = { top: 0.42, bottom: 0.8 };
const FONT = 'Pretendard, system-ui, sans-serif';
const ROBE: Record<string, number> = { warrior: 0x8a3a3a, mage: 0x4a3a8a, archer: 0x2f6a4a };
const STARS = Array.from({ length: 90 }, (_, i) => ({ x: (i * 977) % 2600, y: (i * 389) % 300, s: (i % 3) + 1 }));

export interface SceneDeps {
  loading?: import('../ui/Loading').Loading;
  session: Session; input: Input; hud: Hud; isTouch: boolean; openNpc: (id: string) => void;
  /** 예 / 아니오 묻기 */
  confirm: (text: string, yes: () => void) => void;
  /** 갈 곳 고르기 포탈 */
  choosePortal: (opts: { label: string; go: () => void }[]) => void;
  /** 보스 입장 포탈: 난이도 고르기 */
  chooseBoss: (boss: string, text?: string) => void;
  /** 대화 NPC 대화창 (닫힐 때까지 기다림) — 컷신의 talk 단계 */
  talk: (npc: string) => Promise<void>;
  /** 컷신 시작(true)·끝(false) */
  cinematic: (on: boolean) => void;
  /** 안내 팝업 (닫힐 때까지) — 컷신의 notice 단계 */
  notice: (text: string) => Promise<void>;
  /** 컷신의 미니게임 (이겼으면 true) */
  minigame: (kind: 'shell') => Promise<boolean>;
}

/**
 * 컷신에서 움직이는 그림: 대화 NPC('npc:id', 뼈대 그림) 와 연출용 몬스터('mob:이름', 슬라임 그림).
 * 화면에서만 움직이고 게임 규칙과는 상관없다.
 */
interface Actor {
  kind: 'npc' | 'mob';
  root: Phaser.GameObjects.Container | Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  elem: Element | null;
  home: number; x: number; face: 1 | -1; to: number | null; speed: number; pose: Motion | null; t: number;
  /** 점프 중 경과 시간 (null = 땅) */
  jumpT: number | null;
  /** 발이 닿는 높이 (발판 위 NPC, 없으면 땅) */
  ground?: number;
  /** 몬스터 그림을 쓰는 대화 NPC (TALK_NPCS 의 look) */
  mobLook?: boolean;
  /** 그림 크기 배율 (대화 NPC 의 scale, 없으면 1) */
  scale?: number;
  /** 동급생: 그 직업 플레이어 그림 (root 는 이 그림의 root) */
  av?: ClassAvatar;
  atkDone?: boolean;
  /** 연출용 몬스터 종류·정예 특성 (fight 때 같은 것으로) */
  mob?: MonsterId;
  elite?: EliteAffix[];
}
/** 컷신 임시 연출 (fx 단계): 종류, 자리, 지난 시간 */
interface CutFx { kind: FxKind; x: number; to: number | null; y: number | null; t: number; life: number }
/** 컷신 fx 길이 (초) */
const CUT_FX_LIFE: Record<FxKind, number> = { boom: 0.7, smoke: 2.2, pulse: 1.2, paper: 1.0, flag: 0.9, arrow: 0.35, rift: 6, wave: 0.6, shot: 3, firework: 1.6 };
/** 컷신 점프: 높이(px), 시간(초) / 연출용 몬스터 머리 높이 (말풍선 위치) */
const ACTOR_JUMP = { h: 50, time: 0.5 };
const MOB_HEAD = 46;
/** 변장을 벗으면 이 시간(초) 뒤 쫓겨남 (외치는 말풍선을 볼 틈) */
const DRESS_KICK = 1.2;
/** 길 안내 화살표: 플레이어 머리 위, 가야 할 쪽 */
const GUIDE = { hideWithin: 50, color: 0xffd84a };

/** 따라다니는 NPC: 플레이어 뒤 간격, 걷기·뛰기 속도, 이만큼 벌어지면 뜀 */
const COMPANION = { gap: 60, walk: 200, run: 420, runFrom: 220 };

/** 맵 배경 그림 (assets/img/bg/*.png) */
const BG_FILES = import.meta.glob('../../../assets/img/bg/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** 슬라임 그림 배율: 몸 높이 1 당 (높이 30 일 때 1.45배). 몸이 커지면 그림도 같이 커짐 */
const SLIME_DRAW = 1.45 / 30;

/** 몬스터 그림: 원소 슬라임은 회색 슬라임(원소 색을 입힘), 나머지는 몬스터 id 그대로 */
function mobTexture(mob: MonsterId, elem: unknown) {
  if (mob === 'slime' || mob === 'slime_elem') return elem ? 'slime_gray' : 'slime';
  return MONSTERS[mob].look ?? mob;
}

export class GameScene extends Phaser.Scene implements Stage {
  private deps!: SceneDeps;
  private actors = new Map<string, Actor>();
  private cut!: CutscenePlayer;
  private guideG!: Phaser.GameObjects.Graphics;
  /** 카메라 확대 배율 (컷신), 컷신 카메라 이동 */
  private camZoom = 1;
  private camMove: { fromX: number; toX: number | null; fromZ: number; toZ: number; t: number; dur: number } | null = null;
  /** 컷신 카메라가 잡고 있는 화면 가운데 (null = 플레이어 따라가기) */
  private camHold: number | null = null;
  private uiOn = true;
  private bg!: Phaser.GameObjects.Graphics;
  /** 시간대별 배경 그림 [아침, 낮, 밤], 그 위 건물 그림 (시간대에 따라 바꿈) */
  private timeBgs: Phaser.GameObjects.Image[] = [];
  private timeProps: Phaser.GameObjects.Image[] = [];
  private fx!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private mapLayer!: Phaser.GameObjects.Container;
  /** 바닥에서 도는 마법진 (maps.ts 의 circle) */
  private floorCircle: Phaser.GameObjects.Image | null = null;
  /** 배경 그림 없는 맵의 맵 밖 검정 */
  private edgeMask: Phaser.GameObjects.Graphics | null = null;
  private player!: PlayerAvatar;
  /** 탈것 (낡은 수레, 임시 그림): 몸통 + 바퀴 2개 */
  private cart!: { root: Phaser.GameObjects.Container; wheels: Phaser.GameObjects.Image[] };
  private nameTag!: Phaser.GameObjects.Text;
  /** 칭호 (이름 위, 달고 있을 때만) */
  private titleTag!: Phaser.GameObjects.Text;
  private bubble!: Phaser.GameObjects.Text;
  private floats: { t: Phaser.GameObjects.Text | Phaser.GameObjects.Container; age: number; life: number; stack?: string | number; jx?: number; vy: number; pop: number }[] = [];
  /** 내 머리 위 [?]·[✔] 말풍선 (혼자 하는 퀘스트, 누르면 혼잣말 대화) */
  private selfMark!: Phaser.GameObjects.Container;
  /** NPC id → 머리 위 퀘스트 말풍선 */
  private npcMarks = new Map<string, Phaser.GameObjects.Container>();
  /** 머리 위 말풍선: 'player' 또는 'npc:<id>' */
  private bubbles = new Map<string, SpeechBubble>();
  /** 다가오면 말풍선을 띄우는 NPC: 범위 안에 들어와 있는지 (나갔다 다시 와야 또 뜸) */
  private npcNear = new Map<string, boolean>();
  private camX = 0;
  private hitstop = 0;
  private shake = 0;
  private flash = new Map<string, number>();
  private fxList: { f: Fx; t: number }[] = [];
  /** 재생 중인 그림 이펙트 */
  private vfxSprites: { sp: Phaser.GameObjects.Sprite; follow: () => void }[] = [];
  /** 흘려베기 받아내는 중인 플레이어의 방패 그림 (색 층 + 흰 심) */
  private guardShields = new Map<string, Phaser.GameObjects.Sprite[]>();
  /** 마력 해방 중인 플레이어 뒤 마법진 */
  private haebangCircles = new Map<string, Phaser.GameObjects.Image>();
  /** 날아가는 화살 그림 (화살 id → 색 입힌 몸 + 흰 심) */
  private arrowSprites = new Map<string, Phaser.GameObjects.Sprite[]>();
  /** 사슬 화살로 끌려가는 동안 박혀 있는 작살 */
  private ropeHarpoon: Phaser.GameObjects.Sprite | null = null;
  /** 소용돌이 그림 (소용돌이 → 색 입힌 층 + 흰 심) */
  private vortexSprites = new Map<object, Phaser.GameObjects.Sprite[]>();
  /** 원소 기둥 토네이도 그림 (색 층 + 흰 심) */
  private tornadoSprites = new Map<object, Phaser.GameObjects.Sprite[]>();
  /** 정예몹 특성 오버레이 (몬스터 id + 특성 → 계속 도는 그림) */
  private eliteFx = new Map<string, Phaser.GameObjects.Sprite>();
  private combat!: Phaser.GameObjects.Graphics;
  private fxG!: Phaser.GameObjects.Graphics;
  /** 캐릭터 뒤에 그리는 것 (마법진) */
  private underG!: Phaser.GameObjects.Graphics;
  /** 투사체·소용돌이·충전 바·조준 */
  private projG!: Phaser.GameObjects.Graphics;
  private enemyLabels = new Map<string, Phaser.GameObjects.Text>();
  /** 허수아비 머리 위 초당 피해 */
  private dpsLabels = new Map<string, Phaser.GameObjects.Text>();
  private enemySprites = new Map<string, Phaser.GameObjects.Sprite>();
  /** 파츠로 움직이는 골렘 */
  private corvusRigs = new Map<string, { c: Phaser.GameObjects.Container; parts: Phaser.GameObjects.Image[] }>();
  private golemRigs = new Map<string, { c: Phaser.GameObjects.Container; parts: Phaser.GameObjects.Image[]; boomed: boolean }>();
  /** 떨어진 골드 동전 그림 (id → 그림) */
  private coinSprites = new Map<string, Phaser.GameObjects.Sprite>();
  /** 땅에 떨어진 물건 그림 (id → 아이콘) */
  private dropSprites = new Map<string, { item: string; obj: Phaser.GameObjects.Image | Phaser.GameObjects.Text }>();
  private fade = 1;
  /** 컷신 화면 어둡기 (fade 단계): 지금 값, 목표, 초당 변화 */
  private cutFade = { v: 0, to: 0, speed: 1 };
  private cutTint: 'sunset' | 'night' | 'gloom' | null = null;
  private whispers = new Whispers();
  private cutFxs: CutFx[] = [];
  private cutG!: Phaser.GameObjects.Graphics;
  private skyG!: Phaser.GameObjects.Graphics;
  /** 같이 싸우는 동급생 그림 (ally id → 그림·이름표) */
  private allyViews = new Map<string, { av: ClassAvatar | null; root: Phaser.GameObjects.Container; label: Phaser.GameObjects.Text; swung: boolean; walkT: number }>();
  /** 세로로 긴 맵의 카메라 위쪽 y (맵에 들어오면 다시 맞춤) */
  private camYNow: number | null = null;
  private mapSig = '';
  private companion: { id: string; root: Phaser.GameObjects.Container; label: Phaser.GameObjects.Text; x: number; walkT: number | null } | null = null;
  private viewW = 960;
  private zoom = 1;

  constructor() { super('game'); }

  init(deps: SceneDeps) { this.deps = deps; }

  preload() {
    this.load.on('progress', (p: number) => this.deps.loading?.set(p));
    this.load.image('qmark:!', qmarkNew); this.load.image('qmark:?', qmarkDone); this.load.image('qmark:tail', qmarkTail);
    preloadAvatar(this);
    preloadVfx(this);
    preloadDamageDigits(this);
    // 슬라임: 32×32 칸 3개 (1 기본 · 2 이동 · 3 점프 준비)
    this.load.spritesheet('slime', slimeUrl, { frameWidth: 32, frameHeight: 32 });
    // 꿀 슬라임: 32×32 칸 5개 (1·2 이동 · 3·4 공격 · 5 죽음), 오른쪽을 봄
    this.load.spritesheet('honey_slime', honeySlimeUrl, { frameWidth: 32, frameHeight: 32 });
    for (const [path, url] of Object.entries(ICON_URLS)) this.load.image(`ico:${path}`, url);
    for (const k of COIN_KINDS) this.load.spritesheet(`coin:${k.img}`, COIN_URLS[k.img], { frameWidth: 16, frameHeight: 16 });
    for (const [path, url] of Object.entries(CORVUS_FILES)) this.load.image(path.split('/').pop()!.replace(/\.png$/, ''), url);
    for (const [path, url] of Object.entries(GOLEM_FILES)) this.load.image(path.split('/').pop()!.replace(/\.png$/, ''), url);
    for (const [path, url] of Object.entries(BG_FILES)) this.load.image(`bg:${path.split('/').pop()!.replace(/\.png$/, '')}`, url);
  }

  create() {
    createVfxAnims(this);
    this.makeGraySlime();
    this.makeTempMobs();
    this.makeTempMobs2();
    this.makeTempMobs3();
    this.zoom = this.scale.height / VIEW_H;
    this.bg = this.add.graphics().setScrollFactor(0).setDepth(0);
    this.mapLayer = this.add.container(0, 0).setDepth(1);
    this.fx = this.add.graphics().setDepth(2);
    this.combat = this.add.graphics().setDepth(4);
    this.fxG = this.add.graphics().setDepth(6);
    this.underG = this.add.graphics().setDepth(4.8);
    this.projG = this.add.graphics().setDepth(6.5);
    this.player = new PlayerAvatar(this).setDepth(5);
    this.cart = this.makeCart();
    this.guideG = this.add.graphics().setDepth(7.2);
    this.cutG = this.add.graphics().setDepth(6.8);
    // 하늘 불꽃은 밤 화면(오버레이)보다 위에
    this.skyG = this.add.graphics().setDepth(10.5);
    this.cut = new CutscenePlayer(this, this.deps.session, this.deps.input, this.deps.talk, this.deps.cinematic);
    this.nameTag = this.text('', 11, '#fff').setOrigin(0.5, 0).setDepth(6);
    this.titleTag = this.text('', 10, '#ffe066').setOrigin(0.5, 0).setDepth(6).setVisible(false);
    this.bubble = this.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '13px', color: '#222', backgroundColor: 'rgba(255,255,255,0.92)', padding: { x: 8, y: 4 },
    }).setOrigin(0.5, 1).setDepth(7).setVisible(false).setResolution(this.zoom);
    this.overlay = this.add.graphics().setScrollFactor(0).setDepth(10);
    this.selfMark = this.makeQuestMark().setDepth(7.5).setVisible(false);
    this.selfMark.getAt<Phaser.GameObjects.Image>(0).setInteractive({ useHandCursor: true });
    // 잠든 보스를 누르면 깨움 (↑ 와 같음)
    this.input.on('pointerdown', (pt: Phaser.Input.Pointer) => {
      if (!this.onCanvas(pt) || this.deps.input.blocked || this.cut.running) return;
      const e = this.deps.session.world.enemies.find(o => !o.dead && o.dormant);
      if (!e) return;
      const wp = this.cameras.main.getWorldPoint(pt.x, pt.y);
      if (wp.x < e.x - 30 || wp.x > e.x + e.w + 30 || wp.y < e.y - 30 || wp.y > e.y + e.h + 30) return;
      if (this.deps.session.wakeBoss() === 'far') this.deps.hud.toast('더 가까이 가자');
    });
    this.selfMark.getAt<Phaser.GameObjects.Image>(0).on('pointerdown', (pt: Phaser.Input.Pointer) => { if (this.onCanvas(pt) && !this.deps.input.blocked && !this.cut.running) void this.deps.talk('self'); });

    this.scale.on('resize', () => this.applyView());
    this.applyView();
    this.buildMap();
    this.deps.hud.showBanner(this.deps.session.world.map.name);
    // 컷신 도중에 껐던 캐릭터: 처음부터 다시
    const resume = this.deps.session.save.cutscene;
    if (resume) this.playCutscene(resume.id);
  }

  private text(s: string, size: number, color: string) {
    return this.add.text(0, 0, s, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#000', strokeThickness: 3 })
      .setResolution(this.zoom);
  }

  /** 렌더 배율에 맞춰 카메라 확대. 월드 좌표는 항상 높이 540 기준. */
  private applyView() {
    const cam = this.cameras.main;
    this.zoom = this.scale.height / VIEW_H;
    cam.setOrigin(0, 0);
    cam.setZoom(this.zoom);
    cam.setRoundPixels(true);
    this.viewW = this.scale.width / this.zoom;
    // 글자는 화면 배율만큼 크게 그려야 선명하다
    const fix = (list: Phaser.GameObjects.GameObject[]) => {
      for (const o of list) {
        if (o instanceof Phaser.GameObjects.Text) o.setResolution(this.zoom);
        else if (o instanceof Phaser.GameObjects.Container) fix(o.list);
      }
    };
    fix(this.children.list);
  }

  /** 맵이 바뀔 때마다 맵의 고정된 부분을 새로 만든다 */
  private buildMap(soft = false) {
    this.mapLayer.removeAll(true);
    for (const b of this.bubbles.values()) b.destroy();
    this.bubbles.clear();
    this.npcNear.clear();
    for (const t of this.enemyLabels.values()) t.destroy();
    this.enemyLabels.clear();
    for (const t of this.dpsLabels.values()) t.destroy();
    this.dpsLabels.clear();
    for (const sp of this.enemySprites.values()) sp.destroy();
    this.enemySprites.clear();
    for (const r of this.corvusRigs.values()) r.c.destroy();
    this.corvusRigs.clear();
    for (const r of this.golemRigs.values()) r.c.destroy();
    this.golemRigs.clear();
    for (const sp of this.eliteFx.values()) sp.destroy();
    this.eliteFx.clear();
    this.flash.clear();
    this.fxList = [];
    for (const o of this.vfxSprites) o.sp.destroy();
    this.vfxSprites = [];
    for (const l of this.guardShields.values()) l.forEach(sp => sp.destroy());
    this.guardShields.clear();
    for (const im of this.haebangCircles.values()) im.destroy();
    this.haebangCircles.clear();
    for (const l of this.arrowSprites.values()) l.forEach(sp => sp.destroy());
    this.arrowSprites.clear();
    this.ropeHarpoon?.destroy(); this.ropeHarpoon = null;
    for (const l of this.vortexSprites.values()) l.forEach(sp => sp.destroy());
    this.vortexSprites.clear();
    for (const l of this.tornadoSprites.values()) l.forEach(sp => sp.destroy());
    this.tornadoSprites.clear();
    const { world, save } = this.deps.session, map = world.map;
    // 배경 음악 (같은 곡이면 이어서)
    playBgm(MAP_BGM[world.mapId]);
    // 배경 그림이 없는 맵, 시간대 배경이 있어도 화면보다 짧은 맵: 맵 밖(양옆)은 검정
    if (!map.bg && (!map.bgTime || map.width < VIEW_MAX_W)) {
      const top = (map.top ?? 0) - 3000;
      const mask = this.add.graphics().fillStyle(0x000000).fillRect(-4000, top, 4000, 8000).fillRect(map.width, top, 4000, 8000);
      mask.setDepth(8);
      this.edgeMask?.destroy();
      this.edgeMask = mask;
    } else { this.edgeMask?.destroy(); this.edgeMask = null; }
    this.timeBgs = []; this.timeProps = [];
    // 시간대별 배경 그림 (맨 뒤, NPC·간판보다 먼저): 맵 폭에 맞춰 늘리고, 그림 속 땅 줄이 땅 높이에 오게. 그 위에 건물 등
    if (map.bgTime && map.bgTime.imgs.every(i => this.textures.exists(`bg:${i}`))) {
      for (const img of map.bgTime.imgs) {
        const im = this.add.image(0, 0, `bg:${img}`).setOrigin(0, 0);
        // 그림 맨 아래 = 화면 맨 아래, 바닥 타일 윗면 = 땅 높이. 맵 가운데에
        const sc = (VIEW_H - GROUND_Y) / (im.height - map.bgTime.groundY);
        im.setScale(sc).setPosition((map.width - im.width * sc) / 2, GROUND_Y - map.bgTime.groundY * sc).setVisible(false);
        this.mapLayer.add(im);
        this.timeBgs.push(im);
      }
      for (const pr of map.props ?? []) {
        if (!this.textures.exists(`bg:${pr.img}`)) continue;
        const im = this.add.image(pr.x, GROUND_Y, `bg:${pr.img}`);
        im.setOrigin(0.5, pr.groundY / im.height).setScale(pr.scale);
        this.mapLayer.add(im);
        this.timeProps.push(im);
      }
    }
    // 배경 그림 (맨 뒤, NPC·간판보다 먼저): 그림 속 땅 줄이 땅 높이에 오게
    if (map.bg && this.textures.exists(`bg:${map.bg.img}`)) {
      // 화면이 그림보다 넓을 때 양옆이 하늘색으로 비지 않게 어둡게 채움
      // 세로로 긴 맵은 그림 맨 위가 맵 맨 위에 오게
      const top = map.top ?? 0;
      const eg = this.add.graphics();
      this.mapLayer.add(eg);
      eg.fillStyle(0x0c1420).fillRect(-EDGE, top - EDGE, EDGE, GROUND_Y - top + EDGE).fillRect(map.width, top - EDGE, EDGE, GROUND_Y - top + EDGE);
      // 땅도 그림 뒤에 (그림이 땅 아래까지 그려져 있으면 그림이 보이고, 그림이 끝난 아래는 땅 색)
      for (const p of world.solids) if (p.ground) eg.fillStyle(0x2b2a3f).fillRect(-EDGE, p.y, map.width + EDGE * 2, p.h);
      // 맵 가운데에 놓고, 그림이 맵보다 좁으면 좌우로 뒤집어 이어 붙임 (긴 맵)
      const key = `bg:${map.bg.img}`, sc = (GROUND_Y - top) / map.bg.groundY;
      const w = this.textures.get(key).getSourceImage().width * sc, mid = (map.width - w) / 2;
      const side = Math.max(0, Math.ceil((mid - 1) / w));
      for (let i = -side; i <= side; i++)
        this.mapLayer.add(this.add.image(mid + i * w, top, key).setOrigin(0, 0).setScale(sc).setFlipX(i % 2 !== 0));
    }
    // 바닥에서 도는 마법진 (옆에서 본 것처럼 납작하게 누른 틀 안에서 돌림)
    this.floorCircle = null;
    if (map.circle) {
      const c = map.circle;
      this.floorCircle = this.add.image(0, 0, vfxKey('magic_circle'), 0).setTint(c.color).setDisplaySize(c.size, c.size);
      this.mapLayer.add(this.add.container(c.x, GROUND_Y, [this.floorCircle]).setScale(1, c.squash));
    }
    const g = this.add.graphics();
    this.mapLayer.add(g);
    if (map.deco === 'maple') drawMapleBackdrop(g, map.width);

    for (const p of world.solids) {
      // 배경 그림 맵은 땅이 그림에 있음 (그림 밖은 위에서 그림 뒤에 칠함)
      if (p.ground && (map.bgTime || map.bg)) continue;
      if (p.ground) {
        // 화면이 맵보다 넓을 때(아주 넓은 화면) 양옆이 비지 않게 땅을 맵 밖까지 그린다
        const [body, edge] = map.deco === 'maple' ? [0x5a3a2a, 0xbd6640] : [0x2b2a3f, 0x4a7a4a];
        g.fillStyle(body).fillRect(-EDGE, p.y, map.width + EDGE * 2, p.h);
        g.fillStyle(edge).fillRect(-EDGE, p.y, map.width + EDGE * 2, 6);
      }
    }
    // 발판은 배경 그림 위에 그림
    const plat = this.add.graphics();
    for (const p of world.solids) {
      if (p.ground) continue;
      const [body, edge] = map.platColor ?? [0x6b5640, 0x8fae6a];
      plat.fillStyle(body).fillRect(p.x, p.y, p.w, p.h);
      plat.fillStyle(edge).fillRect(p.x, p.y, p.w, 4);
      if (map.deco === 'maple') {
        for (let x = p.x + 12; x < p.x + p.w - 18; x += 28)
          plat.fillStyle(0x81543e).fillRect(x, p.y + 8, 15, 3);
      }
    }
    if (world.mapId === 'maple_ridge') drawRidgeShelter(plat, JANG_SEAT.x, JANG_SEAT.y);
    this.mapLayer.add(plat);
    for (const s of map.signs) {
      g.fillStyle(0x5a4630).fillRect(s.x - 3, GROUND_Y - 50, 6, 50);
      g.fillStyle(0x7a6040).fillRect(s.x - 75, GROUND_Y - 74, 150, 28);
      this.mapLayer.add(this.text(s.text, 14, '#fff3d0').setStroke('#000', 0).setOrigin(0.5).setPosition(s.x, GROUND_Y - 60));
    }
    this.mapSig = this.visibleSig();
    for (const pt of mapPortals(save, world.mapId, world.cleared)) {
      this.mapLayer.add(this.text(pt.label, 12, '#e8dcff').setOrigin(0.5, 1).setPosition(pt.x, (pt.y ?? GROUND_Y) - 98));
    }
    this.npcMarks.clear();
    // 컷신 중에 NPC 가 나타나거나 사라져서 다시 그릴 때: 남는 NPC 의 자리·방향·자세를 그대로 (컷신이 옮겨 둔 것 유지)
    const keep = soft && this.cut?.running ? new Map([...this.actors].filter(([, a]) => a.kind === 'npc').map(([k, a]) => [k, { x: a.x, face: a.face, pose: a.pose, to: a.to, speed: a.speed, t: a.t }])) : null;
    for (const a of this.actors.values()) if (a.kind === 'mob') { a.root.destroy(); a.label.destroy(); }
    this.actors.clear();
    for (const n of mapNpcs(save, world.mapId)) {
      // y = 발 높이 (발판 위 NPC 는 maps.ts 의 y)
      const x = n.x, y = n.y ?? GROUND_Y;
      // 터치·클릭으로 대화
      const zone = this.add.zone(x, y - 55, n.id === 'shop' ? 132 : n.id === 'bed' ? 190 : 80, n.id === 'bed' ? 110 : 125).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', (pt: Phaser.Input.Pointer) => {
        // 위에 떠 있는 창(캐릭터 창 등)을 누른 건 무시
        if (this.deps.input.blocked || !this.onCanvas(pt)) return;
        const me = this.deps.session.me();
        // 높은 곳의 명상 자리는 올라가야 함
        if (Math.abs(me.x + me.w / 2 - x) < 280 && (n.y === undefined || Math.abs(me.y + me.h - y) < 40)) this.deps.openNpc(n.id);
        else this.deps.hud.toast('더 가까이 가자');
      });
      this.mapLayer.add(zone);
      if (n.id === 'prof') {
      }
      if (n.id === 'prof' || (TALK_NPCS[n.id] && TALK_NPCS[n.id].prop !== 'bed')) {
        const qm = this.makeQuestMark().setPosition(x, y - QMARK_NPC_TOP).setVisible(false).setData('y', y);
        this.mapLayer.add(qm);
        this.npcMarks.set(n.id, qm);
      }
      // 교수님은 이야기 대사가 있어도 그림은 교수님 그대로
      const talk = n.id === 'prof' || n.id === 'smith' || n.id === 'shop' ? undefined : TALK_NPCS[n.id];
      if (talk?.look) {
        // 몬스터 그림을 쓰는 대화 NPC (마나폰 등)
        const m = talk.look, root = this.add.sprite(x, y + 1, mobTexture(m, null), 0).setOrigin(0.5, 1).setDepth(4);
        root.setScale(MONSTERS[m].h * (talk.scale ?? 1) / root.frame.height);
        const label = this.text(talk.name, 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6);
        this.mapLayer.add(root);
        this.mapLayer.add(label);
        this.actors.set(`npc:${n.id}`, { kind: 'npc', root, label, elem: null, home: x, x, face: -1, to: null, speed: 0, pose: null, t: 0, jumpT: null, ground: y, mobLook: true });
        continue;
      }
      if (talk?.prop === 'lever') {
        // 레버 (임시 그림): 받침 + 손잡이. 당긴 뒤(c1_lever)에는 손잡이가 반대로
        const pulled = (save.flags.c1_lever ?? 0) > 0, k = pulled ? 1 : -1;
        g.fillStyle(0x2a2420).fillRect(x - 22, y - 16, 44, 16);
        g.fillStyle(0x6a5a48).fillRect(x - 20, y - 14, 40, 12);
        g.lineStyle(5, 0x8a8a92).lineBetween(x, y - 12, x + k * 18, y - 52);
        g.fillStyle(0xc0503a).fillCircle(x + k * 18, y - 54, 7);
        this.mapLayer.add(this.text(talk.name, 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6));
        continue;
      }
      if (talk?.prop === 'rock') {
        // 너럭바위 (임시 그림): 앉는 자리
        g.fillStyle(0x3a2a28).fillEllipse(x, y - 5, 84, 18);
        g.fillStyle(0x8a6a60).fillEllipse(x, y - 8, 74, 12);
        this.mapLayer.add(this.text(talk.name, 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6));
        continue;
      }
      if (talk?.prop === 'bed') {
        // 침대: 그림은 배경에 있음. 눈에 안 보이는 NPC (클릭·↑ 자리만)
        continue;
      }
      if (talk?.prop === 'gem') {
        // 역광의 작은 보석 (임시 그림, 미지의 공간): 뒤에서 퍼지는 흰 빛(맵 haze 자리) + 공중에 둥둥 뜬 까만 보석
        const hy = map.haze?.y ?? y - 150;
        for (let i = 5; i >= 1; i--) g.fillStyle(0xffffff, 0.1 * (6 - i) / 5).fillCircle(x, hy, 40 + i * 70);
        const gem = this.add.graphics().setPosition(x, hy);
        gem.fillStyle(0xffffff, 0.95).fillTriangle(-14, 0, 14, 0, 0, -24).fillTriangle(-14, 0, 14, 0, 0, 28);
        gem.fillStyle(0x0b0b12).fillTriangle(-11, 0, 11, 0, 0, -20).fillTriangle(-11, 0, 11, 0, 0, 24);
        this.tweens.add({ targets: gem, y: hy - 12, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        this.mapLayer.add(gem);
        continue;
      }
      if (talk?.avatar) {
        // 동급생: 그 직업 플레이어 그림
        const av = new ClassAvatar(this, talk.avatar), label = this.text(talk.name, 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6);
        av.update(0, x, y, -1, 'idle');
        this.mapLayer.add(av.root);
        this.mapLayer.add(label);
        this.actors.set(`npc:${n.id}`, { kind: 'npc', root: av.root, label, elem: null, home: x, x, face: -1, to: null, speed: 0, pose: null, t: 0, jumpT: null, av, ground: y });
        continue;
      }
      if (talk) {
        // 대화 NPC: 임시로 뼈대 그림, 플레이어 쪽(왼쪽)을 봄
        const root = makeStaticAvatar(this, x, y, -1), label = this.text(talk.name, 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6);
        if (talk.tint !== undefined) for (const sp of root.list as Phaser.GameObjects.Sprite[]) sp.setTint(talk.tint);
        if (talk.hat) addStaticHat(this, root, talk.hat);
        if (talk.scale) root.setScale(AVATAR_SCALE * -1 * talk.scale, AVATAR_SCALE * talk.scale);
        this.mapLayer.add(root);
        this.mapLayer.add(label);
        this.actors.set(`npc:${n.id}`, { kind: 'npc', root, label, elem: null, home: x, x, face: -1, to: null, speed: 0, pose: null, t: 0, jumpT: null, scale: talk.scale, ground: y });
        continue;
      }
      if (n.id === 'storage') {
        // 창고지기 (임시): 상자 + 뼈대 그림
        g.fillStyle(0x6b4a2a).fillRect(x - 78, y - 34, 40, 34).fillRect(x + 40, y - 26, 30, 26);
        g.fillStyle(0x8a6438).fillRect(x - 80, y - 38, 44, 6);
        const root = makeStaticAvatar(this, x, y, -1), label = this.text('창고지기', 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6);
        for (const sp of root.list as Phaser.GameObjects.Sprite[]) sp.setTint(0xa0b0c8);
        this.mapLayer.add(root);
        this.mapLayer.add(label);
        this.actors.set(`npc:${n.id}`, { kind: 'npc', root, label, elem: null, home: x, x, face: -1, to: null, speed: 0, pose: null, t: 0, jumpT: null });
        continue;
      }
      if (n.id === 'smith') {
        // 대장장이 (임시): 모루 + 뼈대 그림
        g.fillStyle(0x3d3d44).fillRect(x - 70, y - 26, 44, 10).fillRect(x - 60, y - 16, 24, 16);
        g.fillStyle(0x55555e).fillRect(x - 78, y - 30, 20, 6);
        const root = makeStaticAvatar(this, x, y, -1), label = this.text('대 장장이', 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6);
        for (const sp of root.list as Phaser.GameObjects.Sprite[]) sp.setTint(0xc89a7a);
        this.mapLayer.add(root);
        this.mapLayer.add(label);
        this.actors.set(`npc:${n.id}`, { kind: 'npc', root, label, elem: null, home: x, x, face: -1, to: null, speed: 0, pose: null, t: 0, jumpT: null });
        continue;
      }
      if (n.id === 'shop') {
        g.fillStyle(0x6b4a2a).fillRect(x - 60, y - 46, 120, 46);
        g.fillStyle(0x8a6438).fillRect(x - 64, y - 50, 128, 8);
        g.fillStyle(0x5a3f22).fillRect(x - 58, y - 110, 6, 64).fillRect(x + 52, y - 110, 6, 64);
        for (let i = 0; i < 6; i++) {
          g.fillStyle(i % 2 ? 0xf4efe0 : 0xd9534f);
          g.fillRect(x - 66 + i * 22, y - 112, 22, 12);
          g.fillCircle(x - 55 + i * 22, y - 100, 11);
        }
        g.fillStyle(0xf1dcc0).fillCircle(x, y - 62, 11);
        g.fillStyle(0x7a4a8a).slice(x, y - 66, 12, Math.PI, 0).fillPath();
        g.fillStyle(0x111111).fillRect(x - 5, y - 64, 3, 3).fillRect(x + 3, y - 64, 3, 3);
        g.fillStyle(0xe0484f).fillRect(x - 40, y - 62, 8, 12);
        g.fillStyle(0x4a7cf0).fillRect(x + 30, y - 62, 8, 12);
        this.mapLayer.add(this.text('매점 모리', 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6));
      } else {
        const robe = ROBE[save.cls];
        g.fillStyle(robe).fillTriangle(x - 20, y, x + 20, y, x + 13, y - 50).fillTriangle(x - 20, y, x + 13, y - 50, x - 13, y - 50);
        g.fillStyle(0xf1dcc0).fillCircle(x, y - 60, 12);
        g.fillStyle(0xdddddd).fillTriangle(x - 9, y - 56, x + 9, y - 56, x, y - 36);
        g.fillStyle(robe).fillTriangle(x - 18, y - 68, x + 18, y - 68, x + 3, y - 102);
        g.fillStyle(0x111111).fillRect(x - 5, y - 63, 3, 3).fillRect(x + 3, y - 63, 3, 3);
        this.mapLayer.add(this.text(CLASSES[save.cls].professor, 12, '#fff').setOrigin(0.5, 0).setPosition(x, y + 6));
      }
    }

    if (keep) for (const [k, v] of keep) { const a = this.actors.get(k); if (a) Object.assign(a, v); }
    this.nameTag.setText(save.name);
    if (soft) return;
    const me = this.deps.session.me();
    this.camX = this.cameraTarget(me.x + me.w / 2, me.face);
    this.camYNow = null;
    this.fade = 1;
    this.placeCompanion();
    for (const v of this.allyViews.values()) { v.root.destroy(); v.label.destroy(); }
    this.allyViews.clear();
    // 들어오면 나오는 컷신 (맵 enterScene)
    const sc = (map.enterScene ?? []).find(e => checkCond(save, e.when));
    // 잠깐 뒤에 틀 때 다시 확인 (그 사이 다른 맵으로 갔거나 다른 컷신이 시작됐으면 안 틂)
    const here = this.deps.session.world;
    if (sc && !this.cut.running) this.time.delayedCall(50, () => { if (!this.cut.running && this.deps.session.world === here) this.playCutscene(sc.cutscene); });
  }

  /** 지금 보이는 NPC·포탈 목록 (퀘스트 진행으로 바뀌면 맵을 다시 그림) */
  private visibleSig() {
    const { save, world } = this.deps.session;
    // 레버 그림(당겼는지)도 바뀌면 다시 그림
    return mapNpcs(save, world.mapId).map(n => n.id + n.x).join() + '|' + mapPortals(save, world.mapId, world.cleared).map(p => p.to + p.x).join() + '|' + (save.flags.c1_lever ?? 0);
  }

  /** 따라다니는 NPC (연출, 무적): 맵에 들어오면 플레이어 옆에 나타남 */
  private placeCompanion() {
    this.companion?.root.destroy();
    this.companion?.label.destroy();
    this.companion = null;
    const id = companionNpc(this.deps.session.save, this.deps.session.world.mapId);
    if (!id) return;
    const me = this.deps.session.me(), x = me.x + me.w / 2 - me.face * COMPANION.gap;
    const root = makeStaticAvatar(this, x, GROUND_Y, me.face).setDepth(4.9);
    const tint = TALK_NPCS[id]?.tint;
    if (tint !== undefined) for (const sp of root.list as Phaser.GameObjects.Sprite[]) sp.setTint(tint);
    const hat = TALK_NPCS[id]?.hat;
    if (hat) addStaticHat(this, root, hat);
    const label = this.text(TALK_NPCS[id]?.name ?? id, 12, '#fff').setOrigin(0.5, 0).setDepth(4.9);
    this.companion = { id, root, label, x, walkT: null };
  }

  /** 따라다니는 NPC: 멀어지면 후다닥 따라옴 */
  private updateCompanion(dt: number, meX: number) {
    const want = companionNpc(this.deps.session.save, this.deps.session.world.mapId);
    if ((want ?? null) !== (this.companion?.id ?? null)) this.placeCompanion();
    const c = this.companion;
    if (!c) return;
    const me = this.deps.session.me();
    const target = meX - me.face * COMPANION.gap, d = target - c.x;
    if (Math.abs(d) > COMPANION.gap * 0.5) {
      const speed = Math.abs(d) > COMPANION.runFrom ? COMPANION.run : COMPANION.walk;
      c.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
      c.root.setScale(AVATAR_SCALE * (Math.sign(d) || 1), AVATAR_SCALE);
      c.walkT = (c.walkT ?? 0) + dt;
      poseStaticAvatar(c.root, c.walkT, speed === COMPANION.run);
    } else if (c.walkT !== null) { c.walkT = null; poseStaticAvatar(c.root, null); }
    c.root.setPosition(c.x, GROUND_Y);
    c.label.setPosition(c.x, GROUND_Y + 6);
  }

  /**
   * 시간대별 배경 그림 섞기 + 건물·땅 색. 아래쪽 그림은 다 보이게 두고 위쪽 그림의 투명도로 섞는다
   * (둘 다 반투명이면 뒤의 하늘이 비쳐서)
   */
  private applyTimeOfDay(pal: Palette) {
    if (this.timeBgs.length === 3) {
      const cur = pal.phase, next = pal.next, f = pal.f;
      this.timeBgs.forEach((im, i) => {
        let a = 0;
        if (next > cur) a = i === cur ? 1 : i === next ? f : 0;
        else a = i === next ? 1 : i === cur ? 1 - f : 0;
        if (i === cur && f === 0) a = 1;
        im.setVisible(a > 0).setAlpha(a);
      });
    }
    for (const im of this.timeProps) im.setTint(pal.imgTint);
  }

  private cameraTarget(cx: number, face: number) {
    const w = this.deps.session.world.map.width;
    // 맵이 화면보다 좁으면 가운데에 고정
    if (w <= this.viewW) return (w - this.viewW) / 2;
    return Math.max(0, Math.min(w - this.viewW, cx - this.viewW / 2 + face * 60));
  }

  private lastFrame = performance.now();

  update() {
    const { session, input, hud } = this.deps;
    if (this.deps.loading) { this.deps.loading.done(); this.deps.loading = undefined; } // 첫 화면이 그려졌으니 로딩 화면을 지움
    // Phaser 의 delta 는 튀는 값을 깎아서 느린 기기에서 게임이 느려진다 → 실제 경과 시간을 직접 잰다
    const nowMs = performance.now();
    const dt = Math.min(0.25, (nowMs - this.lastFrame) / 1000);
    this.lastFrame = nowMs;
    hud.minimap.draw(session.world, session.save, session.nowMs(), dt);
    // 촉매 시험 맵: C = 촉매 전환
    input.swapKey = !!session.world.map.catalyst;
    // 타격감: 맞는 순간 아주 잠깐 멈칫(hitstop)
    this.cut.update(dt);
    const events = this.hitstop > 0 ? [] : session.update(dt, () => this.cut.command() ?? input.readCommand());
    this.hitstop = Math.max(0, this.hitstop - dt);
    for (const ev of events) {
      if (ev.type === 'mapEnter') { this.buildMap(); hud.showBanner(session.world.map.name); }
      if (ev.type === 'notice') hud.toast(ev.text);
      if (ev.type === 'interact') this.deps.openNpc(ev.npc);
      if (ev.type === 'portal' && ev.choose) this.deps.choosePortal(ev.choose.map(c => ({ label: c.label, go: () => session.takePortal(c.to, c.toX) })));
      else if (ev.type === 'portal' && ev.boss) this.deps.chooseBoss(ev.boss, ev.confirm);
      else if (ev.type === 'portal' && ev.confirm) {
        const { to, toX, toY } = ev;
        this.deps.confirm(ev.confirm, () => session.takePortal(to, toX, toY));
      }
      if (ev.type === 'float') this.addFloat(ev);
      if (ev.type === 'banner') hud.showBanner(ev.text, ev.color);
      if (ev.type === 'log' && ev.playerId === session.playerId) hud.log(ev.text, ev.color);
      if (ev.type === 'fx') {
        if (ev.fx.kind === 'anim') this.playVfx(ev.fx);
        // 내 캐릭터 잔상: 지금 모습을 본뜬 그림
        else if (ev.fx.kind === 'droparrow') this.dropArrow(ev.fx);
        else if (ev.fx.kind === 'ghost' && ev.fx.owner && ev.fx.owner === this.deps.session.me().id) this.player.ghost(hex(ev.fx.color), ev.fx.life);
        else this.fxList.push({ f: ev.fx, t: 0 });
      }
      if (ev.type === 'hit') {
        this.flash.set(ev.enemyId, 0.1);
        this.hitstop = Math.max(this.hitstop, ev.reaction ? 0.08 : ev.heavy ? 0.045 : 0.02);
        if (ev.reaction) this.shake = Math.max(this.shake, 7);
      }
      if (ev.type === 'died') this.shake = 0;
      if (ev.type === 'shake') this.shake = Math.max(this.shake, ev.amount);
      if (ev.type === 'cutscene') this.playCutscene(ev.id);
      if (ev.type === 'say') this.say(ev.who === session.playerId ? 'player' : ev.who, ev.text, ev.life);
    }

    const me = session.me(), prev = session.prevPos(), a = session.alpha;
    const px = prev.x + (me.x - prev.x) * a, py = prev.y + (me.y - prev.y) * a;
    const camY = this.updateCamera(dt, px + me.w / 2, me.face, py + me.h);
    this.shake = Math.max(0, this.shake - 30 * dt);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    const z = this.zoom * this.camZoom;
    if (this.cameras.main.zoom !== z) this.cameras.main.setZoom(z);
    this.cameras.main.setScroll(Math.round((this.camX + sx) * z) / z, Math.round((camY + sy) * z) / z);
    this.updateActors(dt);

    const pal = palette(session.nowMs());
    this.drawBackground(pal);
    this.applyTimeOfDay(pal);
    this.drawPortals();
    this.drawEnemies(dt);
    this.drawAllies(dt);
    this.drawCutFx(dt);
    this.drawFx(dt);
    this.drawCombat(px, py);

    // 내 캐릭터: 휘두를 때 살짝 앞으로, 맞은 뒤 무적 동안 깜빡임
    const act = me.action?.name;
    const lunge = act === 'ilseom' || act === 'wolcham' || act === 'basic' ? 3 * me.face : 0;
    // 탈것: 수레 위에 앉은 모습 (발을 수레 안으로 올림), 바퀴는 움직인 만큼 굴러감
    const riding = !!me.data.riding;
    this.cart.root.setVisible(riding);
    if (riding) {
      this.cart.root.setPosition(px + me.w / 2, py + me.h).setScale(me.face < 0 ? -1 : 1, 1);
      for (const w of this.cart.wheels) w.setRotation((px + me.w / 2) / (WHEEL_D * CART_PX / 2) * (me.face < 0 ? -1 : 1));
    }
    // 코르버스에게 끌려가는 중: 떨림 (손 뻗는 동안 크게, 끌려가는 동안 작게)
    const puller = session.world.enemies.find(o => o.mob === 'true_corvus' && (o.pat === 'pull' || (o.pat === 'vortex' && (o.ph ?? 0) < 2)));
    const tremble = puller && !riding ? (puller.ph === 0 ? 3 : 1.6) * Math.sin(this.time.now / 17) : 0;
    this.player.update(dt, me, px + me.w / 2 + lunge + tremble, py + me.h - (riding ? CART_SEAT : 0));
    // 텔레포트로 사라진 동안은 안 보임
    this.player.setVisible(me.action?.name !== 'blink' && (me.downT > 0 || !(me.invT > 0 && Math.floor(this.time.now / 50) % 2 === 0)));
    // 칭호: 이름 위에 「칭호」, 이름은 한 줄 아래로
    const title = achievementDef(this.deps.session.save.title);
    if (title) {
      const t = `「${title.name}」`;
      if (this.titleTag.text !== t) this.titleTag.setText(t);
      this.titleTag.setColor(title.color ?? '#ffe066').setPosition(px + me.w / 2, py + me.h + 6).setVisible(true);
      this.nameTag.setPosition(px + me.w / 2, py + me.h + 20);
    } else {
      this.titleTag.setVisible(false);
      this.nameTag.setPosition(px + me.w / 2, py + me.h + 6);
    }

    this.checkDress(dt, px + me.w / 2);
    // 퀘스트 진행으로 NPC 자리·포탈이 바뀌면 다시 그림
    if (this.visibleSig() !== this.mapSig) this.buildMap(true);
    this.updateCompanion(dt, px + me.w / 2);
    this.updateSpeech(dt, px + me.w / 2, py + me.h);
    this.drawGuide(px + me.w / 2, py + me.h);
    this.drawPickups();
    this.drawFireworks();
    const portal = session.world.portalNear(me);
    // 발판 위 NPC (y) 는 같은 높이에 있을 때만
    const npc = mapNpcs(session.save, session.world.mapId).find(n => Math.abs(n.x - (me.x + me.w / 2)) < 60 && (n.y === undefined || Math.abs(n.y - (me.y + me.h)) < 60));
    const pick = session.world.pickupNear(me);
    const bee = pick || npc ? null : session.world.workerNear(me);
    const tree = pick || npc || bee ? null : session.world.treeNear(me);
    if (pick && !npc) this.showBubble(pick.x, (pick.y ?? GROUND_Y) - 70, '↑');
    else if (bee) this.showBubble(bee.x + bee.w / 2, bee.y - 30, '↑');
    else if (tree) this.showBubble(tree.x, tree.y - 112, '↑ 채집');
    else if (portal) this.showBubble(portal.x, (portal.y ?? GROUND_Y) - 118, '↑ 이동');
    // 대화 NPC 는 머리 위 말풍선이 떠 있는 동안 안내 말풍선을 겹쳐 띄우지 않음
    else if (npc && this.bubbles.get(`npc:${npc.id}`)?.visible) this.bubble.setVisible(false);
    else if (npc && TALK_NPCS[npc.id]?.prop === 'rock') this.showBubble(npc.x, (npc.y ?? GROUND_Y) - 80, '↑');
    else if (npc) this.showBubble(npc.x, (npc.y ?? GROUND_Y) - 126, `↑ / ${this.deps.isTouch ? '터치' : '클릭'}: ${npc.id === 'shop' ? '상점' : npc.id === 'smith' ? '대장간' : '대화'}`);
    else this.bubble.setVisible(false);
    if (this.bubble.visible && (input.blocked || this.cut.running)) this.bubble.setVisible(false);

    // 혼자 하는 퀘스트: 내 머리 위 [?] (받기) · [✔] (보고)
    const mark = selfMark(session.save, session.nowMs());
    if (mark && !input.blocked && !this.cut.running) {
      this.setQuestMark(this.selfMark, mark);
      this.selfMark.setPosition(me.x + me.w / 2, me.y - 16 + Math.sin(this.time.now / 200) * 3).setVisible(true);
    } else this.selfMark.setVisible(false);
    // NPC 머리 위: ! 받을 퀘스트 · ? 보고할 퀘스트
    const bob = Math.sin(this.time.now / 200) * 3;
    for (const [id, c] of this.npcMarks) {
      const m: QuestMark = id === 'prof' ? professorMark(session.save, session.nowMs()) : npcMark(session.save, id, session.nowMs());
      if (m && !this.cut.running) { this.setQuestMark(c, m); c.setVisible(true).setY((c.getData('y') ?? GROUND_Y) - QMARK_NPC_TOP + bob); } else c.setVisible(false);
    }
    this.updateFloats(dt);

    this.fade = Math.max(0, this.fade - dt * 2.5);
    this.overlay.clear();
    if (pal.phase === 2 && !session.world.map.indoor) this.overlay.fillStyle(0x0a0a32, 0.18).fillRect(0, 0, this.viewW, VIEW_H);
    if (this.cutTint === 'sunset') this.overlay.fillStyle(0xff8a3a, 0.2).fillRect(0, 0, this.viewW, VIEW_H);
    if (this.cutTint === 'night') this.overlay.fillStyle(0x0a1030, 0.5).fillRect(0, 0, this.viewW, VIEW_H);
    if (this.cutTint === 'gloom' || session.world.map.gloom) this.drawGloom();
    const cf = this.cutFade;
    if (cf.v !== cf.to) cf.v = cf.to > cf.v ? Math.min(cf.to, cf.v + cf.speed * dt) : Math.max(cf.to, cf.v - cf.speed * dt);
    const dark = Math.max(this.fade, cf.v);
    if (dark > 0) this.overlay.fillStyle(0x000000, dark).fillRect(0, 0, this.viewW, VIEW_H);

    hud.update(session);
  }

  // ===================== 컷신 =====================
  playCutscene(id: string) { void this.cut.play(id); }

  /** 카메라: 평소엔 플레이어를 따라가고, 컷신이 잡으면 그 자리·배율로 부드럽게. 화면 위쪽 y 를 돌려준다 */
  private updateCamera(dt: number, meX: number, face: number, meFeet = GROUND_Y) {
    const followLeft = this.cameraTarget(meX, face);
    if (this.camMove) {
      const m = this.camMove;
      m.t = Math.min(m.dur, m.t + dt);
      const k = m.dur > 0 ? m.t / m.dur : 1, e = k * k * (3 - 2 * k);
      const toX = m.toX ?? followLeft + this.viewW / 2;
      const center = m.fromX + (toX - m.fromX) * e;
      this.camZoom = m.fromZ + (m.toZ - m.fromZ) * e;
      this.camX = this.clampCam(center);
      if (m.t >= m.dur) { this.camHold = m.toX; this.camMove = null; }
    } else if (this.camHold !== null) {
      this.camX = this.clampCam(this.camHold);
    } else {
      this.camX += (followLeft - this.camX) * Math.min(1, dt * 6);
    }
    // 확대하면 보이는 높이가 줄어듦: 땅이 화면 아래쪽에 오도록
    const vh = VIEW_H / this.camZoom;
    const top = this.deps.session.world.map.top;
    if (top === undefined) return Math.max(0, Math.min(VIEW_H - vh, GROUND_Y - vh * 0.7));
    // 세로로 긴 맵: 맵에 들어오면 발이 화면 아래쪽 70% 쯤에 오게.
    // 그 뒤로는 발이 화면 위아래 CAM_BAND 안에 있는 동안 카메라를 안 움직이고, 벗어날 때만 따라감 (점프마다 흔들리지 않게)
    // 맨 아래 땅에 서 있으면 다시 그 자리로
    let want = meFeet - vh * 0.7;
    const onFloor = this.deps.session.me().onGround && meFeet >= GROUND_Y - 1;
    if (this.camYNow !== null && !onFloor) {
      want = this.camYNow;
      if (meFeet - want < vh * CAM_BAND.top) want = meFeet - vh * CAM_BAND.top;
      if (meFeet - want > vh * CAM_BAND.bottom) want = meFeet - vh * CAM_BAND.bottom;
    }
    want = Math.max(top, Math.min(VIEW_H - vh, want));
    if (this.camYNow === null) this.camYNow = want;
    this.camYNow += (want - this.camYNow) * Math.min(1, dt * 6);
    return this.camYNow;
  }

  /** 화면 가운데 x → 화면 왼쪽 x (맵 밖으로 안 나가게) */
  private clampCam(center: number) {
    const vw = this.viewW / this.camZoom, w = this.deps.session.world.map.width;
    if (w <= vw) return (w - vw) / 2;
    return Math.max(0, Math.min(w - vw, center - vw / 2));
  }

  camTo(x: number | null, zoom: number, time: number) {
    const vw = this.viewW / this.camZoom;
    this.camMove = { fromX: this.camX + vw / 2, toX: x, fromZ: this.camZoom, toZ: zoom, t: 0, dur: time };
    this.camHold = null;
  }

  actorX(who: string) { return this.actors.get(who)?.x ?? null; }
  actorWalk(who: string, to: number, speed: number) {
    const a = this.actors.get(who);
    if (!a) return;
    a.to = to; a.speed = speed; a.face = to > a.x ? 1 : -1;
  }
  actorMoving(who: string) { const a = this.actors.get(who); return !!a && (a.to !== null || a.jumpT !== null); }
  actorPose(who: string, motion: Motion | null) {
    const a = this.actors.get(who);
    if (!a) return;
    a.pose = motion;
    if (motion === 'jump') a.jumpT = 0;
  }
  actorFace(who: string, dir: 1 | -1) { const a = this.actors.get(who); if (a) a.face = dir; }
  actorElem(who: string) { return this.actors.get(who)?.elem ?? null; }

  mobSpawn(id: string, elem: Element | null, x: number, face: 1 | -1, mob?: MonsterId, elite?: EliteAffix[]) {
    this.mobRemove(id);
    const m: MonsterId = mob ?? (elem ? 'slime_elem' : 'slime');
    const slime = m === 'slime' || m === 'slime_elem';
    const h = MONSTERS[m].h * (elite?.length ? ELITE.size : 1);
    const root = this.add.sprite(x, GROUND_Y + 1, mobTexture(m, elem), 0).setOrigin(0.5, 1).setDepth(4);
    root.setScale(slime ? SLIME_DRAW * h : h / root.frame.height);
    if (elem) root.setTint(hex(ELEMENTS[elem].color));
    const base = elem ? `${ELEMENTS[elem].name} 슬라임` : MONSTERS[m].name;
    const name = elite?.length ? `정예 ${elite.map(a => ELITE.affixes[a].name).join('·')} ${base}` : base;
    const label = this.text(name, 11, elite?.length ? ELITE.color : '#ffffff').setStroke('#000', 2).setOrigin(0.5, 0).setDepth(4);
    this.actors.set(`mob:${id}`, { kind: 'mob', root, label, elem, home: x, x, face, to: null, speed: 0, pose: null, t: 0, jumpT: null, mob, elite });
  }
  actorMob(who: string) { const a = this.actors.get(who); return a ? { mob: a.mob, elite: a.elite } : null; }
  actorPlace(who: string, x: number, face?: 1 | -1) {
    const a = this.actors.get(who);
    if (!a) return;
    a.x = x; a.to = null;
    if (face) a.face = face;
  }
  fadeTo(v: number, time: number) { this.cutFade.to = v; this.cutFade.speed = time > 0 ? Math.abs(v - this.cutFade.v) / time : 99; }
  notice(text: string) { return this.deps.notice(text); }
  minigame(kind: 'shell') { return this.deps.minigame(kind); }
  setTint(t: 'sunset' | 'night' | 'gloom' | null) { this.cutTint = t; }
  whisper(on: boolean) { if (on) this.whispers.start(this.deps.session.save.name); else this.whispers.stop(); }
  /** 하늘 불꽃 색 차례 (불 → 물 → 바람) */
  private skyN = 0;
  cutFx(kind: FxKind, x: number, toX: number | null, y: number | null) {
    // 하늘 불꽃: to 자리에 색 번호
    if (kind === 'firework') toX = this.skyN++ % 3;
    this.cutFxs.push({ kind, x, to: toX, y, t: 0, life: CUT_FX_LIFE[kind] });
    if (kind === 'boom') this.shake = Math.max(this.shake, 9);
  }

  /** 컷신 임시 연출 (코드로 그린 그림, 나중에 그림이 오면 바꿈) */
  private drawCutFx(dt: number) {
    const g = this.cutG;
    g.clear();
    this.skyG.clear();
    this.cutFxs = this.cutFxs.filter(f => (f.t += dt) < f.life);
    for (const f of this.cutFxs) {
      const k = f.t / f.life, y = f.y ?? GROUND_Y - 40;
      if (f.kind === 'boom') {
        const r = 20 + 90 * Math.sqrt(k);
        g.fillStyle(0xffe08a, 0.8 * (1 - k)).fillCircle(f.x, y, r * 0.6);
        g.fillStyle(0xff7a2a, 0.6 * (1 - k)).fillCircle(f.x, y, r);
        g.lineStyle(4, 0xfff4c0, 1 - k).strokeCircle(f.x, y, r * 1.1);
      } else if (f.kind === 'smoke') {
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + f.x * 0.01, d = 20 + 60 * k;
          g.fillStyle(0x2a2630, 0.55 * (1 - k)).fillCircle(f.x + Math.cos(a) * d, y - 30 * k - Math.abs(Math.sin(a)) * d * 0.6, 22 + 26 * k);
        }
      } else if (f.kind === 'pulse') {
        for (let i = 0; i < 3; i++) {
          const kk = (k * 1.5 + i / 3) % 1;
          g.lineStyle(3, 0xc0182a, 0.8 * (1 - kk)).strokeCircle(f.x, y, 10 + 70 * kk);
        }
        g.fillStyle(0x5a0a18, 0.25 * (1 - k)).fillCircle(f.x, y, 46);
      } else if (f.kind === 'paper') {
        // 종이 몇 장이 위로 흩날림 (to 가 있으면 한 장은 그쪽으로)
        for (let i = 0; i < 5; i++) {
          const px = f.x + (i - 2) * 26 * k + Math.sin(f.t * 9 + i) * 6, py = y - 70 * Math.sin(Math.PI * Math.min(1, k + i * 0.05));
          g.fillStyle(0xf4efe0, 1 - k * 0.6).fillRect(px - 6, py - 4, 12, 9);
        }
        if (f.to !== null) {
          const px = f.x + (f.to - f.x) * k, py = y - 60 * Math.sin(Math.PI * k) - 10;
          g.fillStyle(0xffffff).fillRect(px - 7, py - 5, 14, 10);
        }
      } else if (f.kind === 'flag') {
        // 불붙은 깃발이 천장에서 떨어짐
        const py = 40 + (y - 40) * k * k;
        g.fillStyle(0x7a2a3a).fillRect(f.x - 14, py - 34, 28, 34);
        g.fillStyle(0xffb030, 0.9).fillTriangle(f.x - 12, py - 34, f.x + 12, py - 34, f.x + Math.sin(f.t * 30) * 4, py - 52);
      } else if (f.kind === 'rift') {
        // 차원 균열: 세로로 찢어진 보랏빛 틈이 벌어졌다가 닫힘
        const open = Math.min(1, k * 4) * Math.min(1, (1 - k) * 5), h = 150, w = 46 * open, cy = y - 40;
        g.fillStyle(0x7a3ad8, 0.35 * open).fillEllipse(f.x, cy, w * 2.6, h * 1.2);
        const pts: { x: number; y: number }[] = [];
        for (let i = 0; i <= 10; i++) pts.push({ x: f.x + (i % 2 ? 1 : -1) * 6 * open + Math.sin(f.t * 20 + i) * 3 * open + w * Math.sin(Math.PI * i / 10), y: cy - h / 2 + h * i / 10 });
        for (let i = 10; i >= 0; i--) pts.push({ x: f.x - w * Math.sin(Math.PI * i / 10) + Math.sin(f.t * 17 + i) * 3 * open, y: cy - h / 2 + h * i / 10 });
        g.fillStyle(0x12061e, 0.95 * open).fillPoints(pts, true);
        g.lineStyle(3, 0xd8a8ff, open).strokePoints(pts, true);
      } else if (f.kind === 'wave') {
        // 검은 파동: to 쪽으로 퍼지는 검보라 반원
        const dir = Math.sign((f.to ?? f.x + 1) - f.x) || 1, r = 20 + 140 * k;
        g.lineStyle(10 * (1 - k) + 2, 0x2a0a3a, 0.9 * (1 - k)).beginPath().arc(f.x, y, r, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI * 1.5).strokePath();
        g.lineStyle(3, 0x9a5ad8, 0.7 * (1 - k)).beginPath().arc(f.x, y, r * 0.85, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI * 1.5).strokePath();
      } else if (f.kind === 'firework') {
        // 하늘의 원소 불꽃: 올라간 뒤 사방으로 퍼지는 불똥 (자리마다 불·물·바람 색)
        const fg = this.skyG, col = [0xff6a3a, 0x4aa8ff, 0x6ae08a][(f.to ?? 0) % 3], top = f.y ?? 120, up = 0.3;
        if (f.t < up) { const yy = GROUND_Y - (GROUND_Y - top) * (f.t / up); fg.fillStyle(0xfff0c0).fillCircle(f.x, yy, 3); }
        else {
          const kk = (f.t - up) / (f.life - up), r = 20 + 110 * Math.sqrt(kk);
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2, px = f.x + Math.cos(a) * r, py = top + Math.sin(a) * r + 30 * kk * kk;
            fg.fillStyle(col, 0.35 * (1 - kk)).fillCircle(px, py, 8);
            fg.fillStyle(col, 1 - kk).fillCircle(px, py, 4);
            fg.fillStyle(0xffffff, 0.9 * (1 - kk)).fillCircle(px, py, 1.8);
          }
        }
      } else if (f.kind === 'shot') {
        // 위에서 날아와 땅(to)에 꽂힌 화살: 처음 0.25초 동안 날아오고 그 뒤로는 꽂힌 채 (덤불 앞 개구멍 표시)
        const fly = Math.min(1, f.t / 0.25), to = f.to ?? f.x + 300;
        const sx = f.x, sy = GROUND_Y - 260, ex = to, ey = GROUND_Y - 4;
        const px = sx + (ex - sx) * fly, py = sy + (ey - sy) * fly, ang = Math.atan2(ey - sy, ex - sx);
        const tx = px - Math.cos(ang) * 34, ty = py - Math.sin(ang) * 34;
        const fade = f.t > f.life - 0.4 ? (f.life - f.t) / 0.4 : 1;
        g.lineStyle(3, 0xe8e0c0, fade).lineBetween(tx, ty, px, py);
        g.fillStyle(0x5aa860, fade).fillTriangle(tx, ty, tx - Math.cos(ang - 0.5) * 9, ty - Math.sin(ang - 0.5) * 9, tx - Math.cos(ang + 0.5) * 9, ty - Math.sin(ang + 0.5) * 9);
        if (fly >= 1) g.lineStyle(2, 0xffffff, 0.5 * fade).strokeCircle(ex + 40, GROUND_Y - 22, 22 + Math.sin(f.t * 6) * 2);
      } else if (f.kind === 'arrow') {
        const to = f.to ?? f.x + 300, px = f.x + (to - f.x) * k, py = y - 50 * k;
        g.lineStyle(3, 0xe8e0c0).lineBetween(px - 18 * Math.sign(to - f.x || 1), py + 4, px, py);
        g.fillStyle(0xd0d0e0).fillCircle(px, py, 3);
      }
    }
  }

  /** 같이 싸우는 동급생 (World.allies): 그 직업 플레이어 그림 + 이름표 */
  private drawAllies(dt: number) {
    const { world } = this.deps.session;
    const live = new Set<string>();
    for (const a of world.allies) {
      live.add(a.id);
      let v = this.allyViews.get(a.id);
      if (!v) {
        const talk = TALK_NPCS[a.npc];
        // 동급생 = 그 직업 플레이어 그림, 이야기 NPC(녹스 등) = 그 NPC 의 임시 뼈대 그림
        const av = a.cls ? new ClassAvatar(this, a.cls) : null;
        const root = av ? av.root : makeStaticAvatar(this, a.x, GROUND_Y, 1);
        if (!av && talk?.tint !== undefined) for (const sp of root.list as Phaser.GameObjects.Sprite[]) sp.setTint(talk.tint);
        v = { av, root, label: this.text(talk?.name ?? a.npc, 12, '#fff').setOrigin(0.5, 0).setDepth(4.9), swung: false, walkT: 0 };
        root.setDepth(4.9);
        this.allyViews.set(a.id, v);
      }
      if (v.av) {
        if (a.swing > 0 && !v.swung) v.av.attack();
        v.av.update(dt, a.x, GROUND_Y, a.face, a.walking ? 'walk' : 'idle');
      } else {
        // 공격: 앞으로 살짝 찌르기
        v.walkT = a.walking ? v.walkT + dt : 0;
        poseStaticAvatar(v.root, a.walking ? v.walkT : null, true);
        const lunge = a.swing > 0 ? Math.sin((a.swing / ALLY_AI.swing) * Math.PI) * 10 * a.face : 0;
        v.root.setPosition(a.x + lunge, GROUND_Y).setScale(AVATAR_SCALE * a.face, AVATAR_SCALE);
      }
      v.swung = a.swing > 0;
      v.label.setPosition(a.x, GROUND_Y + 6);
    }
    for (const [id, v] of this.allyViews) if (!live.has(id)) { v.root.destroy(); v.label.destroy(); this.allyViews.delete(id); }
  }
  mobRemove(id: string) {
    const a = this.actors.get(`mob:${id}`);
    if (!a) return;
    a.root.destroy(); a.label.destroy();
    this.actors.delete(`mob:${id}`);
    this.bubbles.get(`mob:${id}`)?.hide();
  }

  /** 컷신 끝: NPC 는 제자리로, 연출용 몬스터는 없앰 */
  resetActors() {
    for (const [who, a] of this.actors) {
      if (a.kind === 'mob') this.mobRemove(who.slice(4));
      else { a.x = a.home; a.to = null; a.pose = null; a.face = -1; a.jumpT = null; }
    }
  }
  setUi(v: boolean) {
    this.uiOn = v;
    document.body.classList.toggle('ui-off', !v);
  }

  /**
   * 컷신 그림 움직이기.
   * NPC 뼈대 그림: 0 서기 · 1·2 걷기 · 3 공중 · 4 앉기 / 슬라임: 0 기본 · 1 이동(0과 번갈아) · 2 웅크림
   */
  /** 이 누름이 게임 화면(캔버스)에 직접 닿았는지 (위에 떠 있는 창을 누른 게 아닌지) */
  private onCanvas(pt: Phaser.Input.Pointer) { return !pt.event || pt.event.target === this.game.canvas; }

  /** 낡은 수레 (임시 그림): (0,0) = 땅에 닿는 바퀴 아래, 상자 가운데. 몸통·바퀴는 캐릭터 앞 */
  private makeCart() {
    if (!this.textures.exists('cart_body')) {
      this.textures.addCanvas('cart_body', cartBody());
      this.textures.addCanvas('cart_wheel', cartWheel());
      for (const k of ['cart_body', 'cart_wheel']) this.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    const left = -16 * CART_PX, top = -CART_TOP * CART_PX;
    const body = this.add.image(left, top, 'cart_body').setOrigin(0, 0).setScale(CART_PX);
    const wheels = WHEELS_X.map(x => this.add.image(left + x * CART_PX, top + WHEEL_Y * CART_PX, 'cart_wheel').setScale(CART_PX));
    const root = this.add.container(0, 0, [body, ...wheels]).setDepth(5.1).setVisible(false);
    return { root, wheels };
  }

  private updateActors(dt: number) {
    for (const a of this.actors.values()) {
      const mob = a.kind === 'mob' || !!a.mobLook;
      let frame = 0;
      if (a.to !== null) {
        const d = a.to - a.x, step = a.speed * dt;
        if (Math.abs(d) <= step) { a.x = a.to; a.to = null; } else a.x += Math.sign(d) * step;
        a.t += dt;
        if (a.to !== null) frame = mob ? Math.floor(a.t * 6) % 2 : 1 + (Math.floor(a.t / 0.22) % 2);
      } else if (a.pose === 'crouch') frame = mob ? 2 : 4;
      let y = a.ground ?? GROUND_Y;
      if (a.jumpT !== null) {
        a.jumpT += dt;
        const k = Math.min(1, a.jumpT / ACTOR_JUMP.time);
        y -= Math.sin(Math.PI * k) * ACTOR_JUMP.h;
        if (!mob) frame = 3;
        if (k >= 1) { a.jumpT = null; if (a.pose === 'jump') a.pose = null; }
      }
      if (mob) {
        (a.root as Phaser.GameObjects.Sprite).setFrame(frame).setPosition(a.x, y + 1).setFlipX(a.face > 0);
      } else if (a.av) {
        if (a.pose === 'attack' && !a.atkDone) { a.av.attack(); a.atkDone = true; }
        if (a.pose !== 'attack') a.atkDone = false;
        a.av.update(dt, a.x, y, a.face, a.jumpT !== null ? 'jump' : a.to !== null ? 'walk' : a.pose === 'crouch' ? 'crouch' : 'idle');
      } else {
        const root = a.root as Phaser.GameObjects.Container;
        root.setPosition(a.x, y).setScale(AVATAR_SCALE * a.face * (a.scale ?? 1), AVATAR_SCALE * (a.scale ?? 1));
        for (const sp of root.list as Phaser.GameObjects.Sprite[]) sp.setFrame(frame);
      }
      a.label.setPosition(a.x, (a.ground ?? GROUND_Y) + 6);
    }
  }

  /** 길 안내: 하는 중인 퀘스트의 목적지(다른 맵이면 그쪽 포탈) 방향으로 머리 위 화살표 */
  private drawGuide(meX: number, meFeet: number) {
    const g = this.guideG;
    g.clear();
    // 결계 안에서는 갈 곳이 없음
    if (this.cut.running || !this.uiOn || this.deps.session.me().downT > 0 || this.deps.session.world.map.sealed) return;
    const { session } = this.deps, save = session.save, here = session.world.mapId;
    const top = hudQuests(save, QUEST_HUD_MAX)[0];
    let tx: number | null = null;
    if (top) {
      const t = questTarget(save, top);
      if (t) tx = t.map !== here ? nextPortal(save, here, t.map)?.x ?? null : (t.x ?? null);
    } else if (!QUESTS.some(q => save.quests[q.id]?.active && !q.repeat && !q.daily)) {
      for (const id of Object.keys(TALK_NPCS)) {
        if (!TALK_NPCS[id].guide || !offersQuest(save, id, session.nowMs())) continue;
        const t = npcPlace(id, save);
        if (!t) continue;
        tx = t.map !== here ? nextPortal(save, here, t.map)?.x ?? null : t.x;
        if (tx !== null) break;
      }
    }
    if (tx === null || Math.abs(tx - meX) < GUIDE.hideWithin) return;
    const dir = tx > meX ? 1 : -1, bob = Math.sin(this.time.now / 150) * 3 * dir;
    const x = meX + dir * 26 + bob, y = meFeet - AVATAR_HEAD - 2;
    g.fillStyle(GUIDE.color).lineStyle(2, 0x3a2a00).beginPath()
      .moveTo(x + dir * 9, y).lineTo(x - dir * 5, y - 8).lineTo(x - dir * 5, y + 8).closePath().fillPath().strokePath();
  }

  /** 음침한 필드: 어두운 보랏빛 + 아래쪽을 천천히 흐르는 안개 (임시 연출) */
  private drawGloom() {
    this.overlay.fillStyle(0x140a24, 0.42).fillRect(0, 0, this.viewW, VIEW_H);
    const t = this.time.now / 1000, span = this.viewW + 400;
    for (let i = 0; i < 9; i++) {
      const x = ((i * 217 + t * (14 + (i % 3) * 9)) % span) - 200;
      const y = VIEW_H * (0.55 + (i % 4) * 0.11) + Math.sin(t * 0.6 + i) * 10;
      this.overlay.fillStyle(0x8a7aa8, 0.07).fillEllipse(x, y, 360 + (i % 3) * 80, 70 + (i % 2) * 30);
    }
  }

  /** 변장 검사 (맵 dress): 벗고 있으면 kickT 초 뒤 가장 가까운 NPC 가 외치고 쫓아냄 */
  private kickT: number | null = null;
  private checkDress(dt: number, meX: number) {
    const { session } = this.deps, dress = session.world.map.dress;
    if (!dress || this.cut.running || checkCond(session.save, dress.when)) { this.kickT = null; return; }
    if (this.kickT === null) {
      this.kickT = 0;
      const near = mapNpcs(session.save, session.world.mapId).filter(n => !dress.by || dress.by.includes(n.id)).sort((a, b) => Math.abs(a.x - meX) - Math.abs(b.x - meX))[0];
      if (near) this.say(`npc:${near.id}`, dress.say, 1.6);
      else this.say('player', dress.say, 1.6);
    }
    this.kickT += dt;
    if (this.kickT >= DRESS_KICK) { this.kickT = null; session.takePortal(dress.to, dress.toX); }
  }

  /** 머리 위 말풍선 띄우기. who = 'player' 또는 'npc:<NPC id>' */
  say(who: string, text: string, life = 3) {
    let b = this.bubbles.get(who);
    if (!b) { b = new SpeechBubble(this, this.zoom); this.bubbles.set(who, b); }
    b.show(text, life);
  }

  /** 말풍선 위치 갱신 + 대화 NPC 에 다가가면 말풍선 */
  private updateSpeech(dt: number, meX: number, meFeet: number) {
    const { save: sv, world: wd } = this.deps.session;
    for (const n of mapNpcs(sv, wd.mapId)) {
      const talk = TALK_NPCS[n.id];
      if (!talk?.bubble) continue;
      const near = Math.abs((this.actorX(`npc:${n.id}`) ?? n.x) - meX) < NPC_BUBBLE_RANGE;
      if (near && !this.npcNear.get(n.id)) this.say(`npc:${n.id}`, talk.bubble.text, talk.bubble.life);
      this.npcNear.set(n.id, near);
    }
    for (const [who, b] of this.bubbles) {
      if (who === 'player') { b.update(dt, meX, meFeet - AVATAR_HEAD - 4); continue; }
      const a = this.actors.get(who);
      if (a) {
        const lift = a.jumpT !== null ? Math.sin(Math.PI * Math.min(1, a.jumpT / ACTOR_JUMP.time)) * ACTOR_JUMP.h : 0;
        b.update(dt, a.x, (a.ground ?? GROUND_Y) - lift - (a.kind === 'mob' || a.mobLook ? MOB_HEAD : AVATAR_HEAD) - 4);
        continue;
      }
      const n = mapNpcs(sv, wd.mapId).find(o => `npc:${o.id}` === who);
      if (n) b.update(dt, n.x, GROUND_Y - AVATAR_HEAD - 4);
      else b.hide();
    }
  }

  private addFloat({ x, y, text, color, size = 18, life = 0.9, stack, crit, react }: Extract<GameEvent, { type: 'float' }>) {
    // 데미지는 숫자 그림, 나머지 안내는 글자
    const dmg = damageNumber(this, text, color, size, (s, sz = size, col = color) => this.text(s, sz, col), { crit, react });
    const t = dmg ?? this.text(text, size, color).setOrigin(0.5, 1);
    const scatter = (range: number) => (Math.random() * 2 - 1) * range;
    let jx = scatter(stack === undefined ? 7 : DAMAGE_STACK.jx);
    let jy = stack === undefined ? 0 : scatter(DAMAGE_STACK.jy);
    if (stack !== undefined) {
      // 연타 시 이전 숫자를 억지로 밀어 올리지 않고, 제자리 주변으로 자연스럽게 흩뿌림
      const column = this.floats.filter(f => f.stack === stack && f.age < f.life);
      const prev = column[column.length - 1];
      if (prev && prev.jx !== undefined && Math.abs(jx - prev.jx) < 14) {
        jx = prev.jx + (prev.jx >= 0 ? -1 : 1) * (16 + Math.random() * 14);
      }
      for (const f of column.slice(0, Math.max(0, column.length - DAMAGE_STACK.max + 1))) {
        f.age = Math.max(f.age, f.life * 0.72);
      }
    }
    const pop = dmg ? (react ? 1.32 : crit ? 1.24 : 1.16) : 1;
    t.setPosition(x + jx, y + jy).setScale(pop).setDepth(9);
    const vy = dmg ? -(75 + Math.random() * 25) : -40;
    this.floats.push({ t, age: 0, life, stack, jx, vy, pop });
  }

  /** 몬스터 (3단계에서 스프라이트로 교체) */
  private drawEnemies(dt: number) {
    const g = this.combat, world = this.deps.session.world;
    g.clear();
    const alive = new Set<string>(), liveFx = new Set<string>();
    let vigTarget = 0;
    for (const e of world.enemies) {
      const fl = Math.max(0, (this.flash.get(e.id) ?? 0) - dt);
      this.flash.set(e.id, fl);
      let label = this.enemyLabels.get(e.id);
      const corvusRig = MONSTERS[e.mob].ai === 'corvus' && !CORVUS_OLD_LOOK;
      const rigged = (MONSTERS[e.mob].ai === 'golem' && !GOLEM_OLD_LOOK) || corvusRig;
      if (rigged && !corvusRig && e.dead && e.deadT <= GOLEM_DEATH_TIME) { alive.add(e.id); this.drawGolem(e, fl); }
      // 죽음 그림이 있는 몬스터(꿀 슬라임)는 조금 더 오래 보여 줌
      const fadeT = e.mob === 'honey_slime' ? 0.7 : 0.35;
      if (e.dead && e.deadT > fadeT) { label?.setVisible(false); continue; }
      alive.add(e.id);
      const alpha = !e.dead ? 1 : e.mob === 'honey_slime' ? Math.min(1, 2 - 2 * e.deadT / fadeT) : 1 - e.deadT / fadeT;
      if (rigged && !e.dead) { if (corvusRig) this.drawCorvus(e, fl); else this.drawGolem(e, fl); }
      let sp = this.enemySprites.get(e.id);
      if (!sp) {
        // 원소 슬라임은 회색 슬라임에 원소 색을 입힌다
        sp = this.add.sprite(0, 0, mobTexture(e.mob, e.elem), 0).setOrigin(0.5, 1).setDepth(4);

        if (e.elem) sp.setTint(hex(ELEMENTS[e.elem].color));
        this.enemySprites.set(e.id, sp);
      }
      // 몬스터 종류가 바뀜 (성실한 꿀벌 ↔ 열받은 꿀벌)
      const tex = mobTexture(e.mob, e.elem);
      if (sp.texture.key !== tex) sp.setTexture(tex, 0);
      // 프레임 (유저 지정): 0 = 기본, 1 = 이동(0과 번갈아), 2 = 점프 준비 자세
      // 꿀 슬라임: 0·1 이동, 2 휘두르기 준비, 3 휘두름, 4 죽음
      const honey = e.mob === 'honey_slime';
      let frame = 0;
      if (honey && e.dead) frame = 4;
      else if (honey && e.leap === 'leap') frame = 3;
      else if (e.leap === 'crouch') frame = 2;
      else if (e.mob === 'angry_bee' || e.mob === 'worker_bee') frame = e.dead ? 0 : Math.floor(this.time.now / 70 + e.spawnX) % 2;
      else if (e.onGround && e.stun <= 0 && Math.abs(e.vx) > 1) frame = Math.floor(this.time.now / 1000 * (honey ? 4 : 6) + e.spawnX) % 2;
      // 웅크릴 때 부들부들 떨림 (점프 예고)
      const shiver = e.leap === 'crouch' ? Math.sin(this.time.now / 25) * 1.5 : 0;
      // 슬라임은 1.45배, 임시 그림 몬스터는 몸 높이에 맞춤 (정예는 몸이 커진 만큼)
      const slime = e.mob === 'slime' || e.mob === 'slime_elem' || honey;
      sp.setScale(slime ? SLIME_DRAW * e.h : e.h / sp.frame.height);
      // 그레이븐: 하늘에 떠 있으면 날개 편 그림(2), 사라졌으면 안 보임
      if (e.air) frame = 2;
      sp.setFrame(frame).setVisible(!rigged && !e.hidden && e.mob !== 'magi_seal').setAlpha(alpha)
        .setPosition(e.x + e.w / 2 + (honey ? 0 : shiver), e.y + e.h + 1)
        .setFlipX(honey ? e.dir < 0 : e.dir > 0);
      // (진) 코르버스: 몸에 마기 빛, 전설행동 중엔 붉은 오라
      if (e.mob === 'true_corvus' && !e.dead) {
        // 마기 오라: 원형, 단계가 낮을수록 옅음 (탈진 중엔 꺼짐). 안에 있으면 시야가 어두워짐 (비네팅)
        const lv = e.aura ?? 0, Rt = corvusAuraRadius(e.phase, lv), ox = e.x + e.w / 2, oy = e.y + e.h / 2;
        // 반경은 부드럽게 변함 (2페이즈 전환 때 펼쳐지고, 마기 실드가 줄면 좁아짐)
        this.auraRad = this.auraRad > 0 ? this.auraRad + (Rt - this.auraRad) * Math.min(1, dt * 3) : Rt;
        const R = this.auraRad;
        this.auraK += (lv - this.auraK) * Math.min(1, dt * 4);
        // 2페이즈 전환: 오라가 짙은 붉은색으로 변하며 일렁임 (전환 중 0 → 1, 2페이즈는 계속 붉음)
        const trans = e.pat === 'transform', tk = trans ? 1 - Math.max(0, e.phT ?? 0) / TRUE_CORVUS.p2Transform : 0;
        const redTo = e.phase === 2 ? 1 : tk;
        this.auraRed += (redTo - this.auraRed) * Math.min(1, dt * (trans ? 8 : 3));
        const mixC = (a: number, b: number) => {
          const r = this.auraRed, ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - r) + ((b >> sh) & 255) * r);
          return (ch(16) << 16) | (ch(8) << 8) | ch(0);
        };
        if (this.auraK > 0.02) {
          const k = this.auraK / 3, now = this.time.now, amp = trans ? 0.02 + 0.05 * tk : e.phase === 2 ? 0.02 : 0.01;
          const wob = 1 + (trans ? 0.04 * tk : 0.015) * Math.sin(now / (trans ? 90 : 260));
          g.fillStyle(mixC(0x4a1a78, 0x6e0606), 0.07 + 0.17 * k + 0.12 * this.auraRed).fillCircle(ox, oy, R * wob);
          g.lineStyle(3, mixC(0xb060ff, 0xff2a1a), 0.18 + 0.42 * k).strokeCircle(ox, oy, R * wob);
          // 일렁이는 마기: 물결치는 테두리 3겹
          for (let n = 0; n < 3; n++) {
            g.lineStyle(2, mixC(0xc080ff, 0xff4030), (0.12 + 0.2 * k) * (1 - n * 0.25));
            g.beginPath();
            for (let i = 0; i <= 48; i++) {
              const a = (i / 48) * Math.PI * 2, rr = R * (1 - 0.035 * n + amp * Math.sin(a * (5 + n) + now / (240 - n * 50) * (n % 2 ? -1 : 1)));
              const x = ox + Math.cos(a) * rr, y = oy + Math.sin(a) * rr;
              if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.strokePath();
          }
          // 전환 중엔 마기가 위로 피어오름
          if (trans && Math.random() < 0.6) this.fxList.push({ f: { kind: 'flame', x: ox + (Math.random() - 0.5) * R * 1.4, y: GROUND_Y, w: 26, h: 50 + Math.random() * 80, color: tk > 0.5 ? '#c01818' : '#8a40c8', life: 0.5 }, t: 0 });
          const me = this.deps.session.me();
          // 전환 연출 중엔 비네팅을 끔 (변하는 모습이 보이게)
          if (lv > 0 && !trans && Math.hypot(me.x + me.w / 2 - ox, me.y + me.h / 2 - oy) <= Rt) vigTarget = lv;
        }
        const pulse = 0.25 + 0.15 * Math.sin(this.time.now / 90);
        g.fillStyle(e.pat === 'legend' ? 0xff2020 : 0x7a2ab0, e.pat === 'legend' ? pulse + 0.2 : pulse).fillEllipse(e.x + e.w / 2, e.y + e.h / 2, e.w + 40, e.h + 30);
      }
      if (fl > 0) sp.setTintFill(0xffffff);
      else if (e.mob === 'true_corvus') sp.setTint(this.auraRed > 0.5 ? 0xffb0b0 : e.phase === 2 ? 0xd0a0ff : 0xe0c8ff);
      else if (e.mob === 'magi_crow') sp.setTint(0xff6a6a);
      else if (e.elem) sp.setTint(hex(ELEMENTS[e.elem].color));
      else if (e.groggy && e.groggy > 0) sp.setTint(0x8090b0);
      else sp.clearTint();
      // 정예: 이름 앞에 [정예 특성] + 금색, 발밑에 금색 빛
      const base = e.elem ? `${ELEMENTS[e.elem].name} 슬라임` : MONSTERS[e.mob].name;
      const name = e.elite ? `정예 ${e.elite.map(a => ELITE.affixes[a].name).join('·')} ${base}` : base;
      if (!label) {
        label = this.text(name, 11, '#ffffff').setStroke('#000', 2).setOrigin(0.5, 0).setDepth(4);
        this.enemyLabels.set(e.id, label);
      }
      if (label.text !== name) label.setText(name);
      label.setColor(e.elite ? ELITE.color : '#ffffff');
      // 특성 오버레이: 몸 위에 계속 도는 그림 (몸 높이에 맞춤, 특성이 여러 개면 겹쳐서)
      for (const a of e.elite ?? []) {
        const key = `${e.id}:${a}`, name = ELITE.affixes[a].overlay, d = VFX[name];
        if (!d) continue;
        let fx = this.eliteFx.get(key);
        if (!fx) { fx = this.add.sprite(0, 0, vfxKey(name), 0).setOrigin(0.5, 1).setDepth(4.2).play(vfxKey(name)); this.eliteFx.set(key, fx); }
        const sc = (e.h * 1.35) / (d.frameH ?? d.frame);
        fx.setScale(sc).setPosition(e.x + e.w / 2, e.y + e.h + 2).setAlpha(alpha).setVisible(!e.dead || e.deadT < 0.35);
        liveFx.add(key);
      }
      if (e.elite && !e.dead) {
        const pulse = 0.35 + 0.2 * Math.sin(this.time.now / 160);
        g.fillStyle(hex(ELITE.color), pulse).fillEllipse(e.x + e.w / 2, e.y + e.h, e.w + 22, 14);
        g.lineStyle(2, hex(ELITE.color), 0.5 + pulse).strokeEllipse(e.x + e.w / 2, e.y + e.h, e.w + 22, 14);
        if (e.raged) g.fillStyle(0xff3020, 0.15 + 0.1 * Math.sin(this.time.now / 60)).fillEllipse(e.x + e.w / 2, e.y + e.h / 2, e.w + 26, e.h + 20);
      }
      label.setVisible(!e.hidden).setAlpha(alpha * 0.85).setPosition(e.x + e.w / 2, e.y + e.h + 3);
      // 허수아비: HP 바 대신 머리 위에 초당 피해 (측정 중이면 노랑, 끝나면 흰색으로 남음)
      if (e.meter) {
        let t = this.dpsLabels.get(e.id);
        if (!t) { t = this.text('', 22, '#ffe066').setOrigin(0.5, 1).setDepth(10); this.dpsLabels.set(e.id, t); }
        const s = `DPS ${Math.round(e.meter.dps).toLocaleString('ko-KR')}`;
        if (t.text !== s) t.setText(s);
        t.setColor(e.meter.on ? '#ffe066' : '#ffffff').setPosition(e.x + e.w / 2, e.y - 64).setVisible(true);
      }
      if (e.hp < e.maxHp && !e.dead && MONSTERS[e.mob].ai !== 'dummy') {
        g.fillStyle(0x000000, 0.6).fillRect(e.x, e.y - 10, e.w, 5);
        g.fillStyle(0xff5050).fillRect(e.x, e.y - 10, e.w * Math.max(0, e.hp / e.maxHp), 5);
      }
      // 마지막으로 맞은 원소 (원소 반응 힌트)
      if (e.record && !e.dead) {
        g.fillStyle(hex(ELEMENTS[e.record].color)).fillCircle(e.x + e.w / 2, e.y - 20, 6);
        g.lineStyle(1.5, 0xffffff).strokeCircle(e.x + e.w / 2, e.y - 20, 6);
      }
      // 마력 씨앗: 원소 색 마름모 (반짝임)
      if (e.seed && !e.dead) {
        const sx = e.x + e.w / 2 + 16, sy = e.y - 20, r = 5 + Math.sin(this.time.now / 120);
        g.fillStyle(e.seed.elem ? hex(ELEMENTS[e.seed.elem].color) : 0xc8b8ff).fillTriangle(sx, sy - r - 2, sx - r, sy, sx + r, sy).fillTriangle(sx - r, sy, sx + r, sy, sx, sy + r + 2);
        g.lineStyle(1.2, 0xffffff).strokeTriangle(sx, sy - r - 2, sx - r, sy, sx + r, sy).strokeTriangle(sx - r, sy, sx + r, sy, sx, sy + r + 2);
      }
      // 출혈: 붉은 방울
      if (e.bleed && !e.dead) {
        const bx = e.x + e.w / 2 - 16, by = e.y - 22;
        g.fillStyle(0xd04050).fillCircle(bx, by + 2, 4).fillTriangle(bx - 4, by + 1, bx + 4, by + 1, bx, by - 6);
      }
      // 화상: 작은 불꽃
      if (e.burns?.length && !e.dead) {
        const bx = e.x + e.w / 2 - 28, by = e.y - 20, h = 7 + Math.sin(this.time.now / 70) * 2;
        g.fillStyle(hex(ELEMENTS.fire.color)).fillCircle(bx, by + 2, 4).fillTriangle(bx - 4, by + 1, bx + 4, by + 1, bx, by - h);
        g.fillStyle(0xffd84a).fillCircle(bx, by + 3, 2);
      }
      // 묶임: 발밑 고리
      if (e.root && e.root > 0 && !e.dead) {
        g.lineStyle(3, hex(ELEMENTS.earth.color), 0.9).strokeEllipse(e.x + e.w / 2, e.y + e.h - 3, e.w + 14, 12);
      }
      // 엘린봇 2.0 원소 실드: 몸을 감싸는 원소 색 막 (바뀌기 1초 전부터 깜빡임)
      if (e.elShield && !e.dead) {
        const c = hex(ELEMENTS[e.elShield].color), blink = (e.elShieldT ?? 9) < 1 ? 0.5 + 0.5 * Math.abs(Math.sin(this.time.now / 80)) : 1;
        g.fillStyle(c, 0.16 * blink).fillEllipse(e.x + e.w / 2, e.y + e.h / 2, e.w + 50, e.h + 40);
        g.lineStyle(4, c, 0.85 * blink).strokeEllipse(e.x + e.w / 2, e.y + e.h / 2, e.w + 50, e.h + 40);
      }
      // 빙결: 몸을 덮는 옅은 얼음 + 머리 위 얼음 조각
      if (e.freeze && e.freeze > 0 && !e.dead) {
        g.fillStyle(0xa8e0ff, 0.28).fillRect(e.x, e.y, e.w, e.h);
        const fx = e.x + e.w / 2 + 2, fy = e.y - 20;
        g.fillStyle(0xbfeaff).fillTriangle(fx, fy - 7, fx - 5, fy, fx + 5, fy).fillTriangle(fx - 5, fy, fx + 5, fy, fx, fy + 7);
      }
    }
    // 보스 방 보안장치 (푸른 오브): 조준 중이면 고정된 방향으로 조준선, 탄
    // 보스 패턴 예고: 반투명 상자 (끝날수록 진해짐, 테두리 깜빡임)
    for (const w of world.warns) {
      const p = Math.min(1, w.t / w.life), c = hex(w.color);
      g.fillStyle(c, 0.12 + 0.22 * p).fillRect(w.x, w.y, w.w, w.h);
      g.lineStyle(2, c, 0.5 + 0.5 * Math.abs(Math.sin(this.time.now / (p > 0.7 ? 40 : 90)))).strokeRect(w.x, w.y, w.w, w.h);
    }
    // 천장 잔해: 떨어지기 직전에 위에서 내려옴
    for (const r of world.rubble) {
      const fall = 0.25, left = GOLEM_NORMAL.rubbleWarn - r.t;
      if (left > fall) continue;
      const top = world.map.top ?? 0, y = top + (GROUND_Y - top) * (1 - left / fall), s2 = GOLEM_NORMAL.rubbleW * 0.6;
      g.fillStyle(0x4a4450).fillRect(r.x - s2 / 2, y - s2, s2, s2);
      g.fillStyle(0x6b6470).fillRect(r.x - s2 / 2 + 3, y - s2 + 3, s2 - 6, s2 / 3);
    }
    if (world.orb) {
      const o = world.orb;
      if (o.dir && !o.locked) {
        // 따라가는 중: 흐린 조준선
        g.lineStyle(2, 0x6ec8ff, 0.35).lineBetween(o.x, o.y, o.x + o.dir.x * 1600, o.y + o.dir.y * 1600);
      } else if (o.dir) {
        // 방향 고정: 굵고 빠르게 깜빡임
        const a = 0.45 + 0.45 * Math.abs(Math.sin(this.time.now / 40));
        g.lineStyle(4, 0x6ec8ff, a).lineBetween(o.x, o.y, o.x + o.dir.x * 1600, o.y + o.dir.y * 1600);
      }
      g.fillStyle(0x2a3a5a).fillRect(o.x - 26, o.y - 40, 52, 14);
      g.fillStyle(0x6ec8ff, o.dir ? 1 : 0.75).fillCircle(o.x, o.y, 16);
      g.lineStyle(2, 0xe0f6ff).strokeCircle(o.x, o.y, 16);
    }
    // 코르버스 칼날 부메랑: 도는 칼날 (임시 그림)
    for (const b of world.blades) {
      const r = CORVUS_AI.boomSize, y = GROUND_Y - (CORVUS_AI.boomTop + CORVUS_AI.boomBottom) / 2, a = this.time.now / 45;
      g.fillStyle(0x8a40c8, 0.35).fillCircle(b.x, y, r + 4);
      for (let i = 0; i < 4; i++) {
        const t = a + (i * Math.PI) / 2, t2 = t + 0.5;
        g.fillStyle(0xd8d8e8).fillTriangle(b.x, y, b.x + Math.cos(t) * r, y + Math.sin(t) * r, b.x + Math.cos(t2) * r * 0.5, y + Math.sin(t2) * r * 0.5);
      }
      g.fillStyle(0x2a0a3a).fillCircle(b.x, y, 4);
    }
    // 코르버스 단검: 날아감·박힘·떨림·돌아옴 (임시 그림)
    for (const d of world.daggers) {
      const y = GROUND_Y - (CORVUS_AI.boomTop + CORVUS_AI.boomBottom) / 2, shake = d.st === 'shake' ? Math.sin(this.time.now / 25) * 4 : 0;
      const owner = world.enemies.find(o => o.id === d.owner);
      const dir = d.st === 'back' && owner ? ((owner.x + owner.w / 2) >= d.x ? 1 : -1) : d.dir, x = d.x + shake * 0.5, yy = y + shake;
      const L = 34, tipX = x + dir * L * 0.5;
      if (d.st === 'shake' || d.st === 'back') { g.fillStyle(0xb060ff, 0.3).fillCircle(x, yy, 22); }
      g.fillStyle(0xd8d8e8).fillTriangle(tipX, yy, x - dir * L * 0.2, yy - 6, x - dir * L * 0.2, yy + 6);
      g.fillStyle(0x3a2a4a).fillRect(Math.min(x - dir * L * 0.2, x - dir * L * 0.5), yy - 4, L * 0.3, 8);
      g.lineStyle(2, 0xf0f0ff).lineBetween(tipX, yy, x - dir * L * 0.2, yy);
    }
    // (진) 코르버스 마기 기둥: 솟은 뒤 잠깐 남는 검보라 기둥
    for (const pl of world.pillars) {
      const k = pl.t - TRUE_CORVUS.pillarWarn, w = TRUE_CORVUS.pillarW, tt = this.time.now / 1000;
      // 예고 중엔 붉은 반투명 예고 상자만 (기둥 그림은 솟은 뒤에만, 2026-12-02 유저)
      if (k < 0) continue;
      // 토네이도처럼 기둥을 따라 사선으로 말려 올라가는 선 (예고 중엔 옅게 점점 진하게, 솟은 뒤엔 선명하게)
      const H = 380, up = k < 0 ? 0.3 + 0.5 * (pl.t / TRUE_CORVUS.pillarWarn) : 1;
      const hh = k < 0 ? H : Math.min(1, k / 0.08) * H, fade = k < 0 ? 1 : 1 - k / TRUE_CORVUS.pillarStay;
      if (k >= 0) {
        g.fillStyle(0x2a0a3a, 0.85 * fade).fillRect(pl.x - w / 2, GROUND_Y - hh, w, hh);
        g.fillStyle(0x9040ff, 0.5 * fade).fillRect(pl.x - w / 4, GROUND_Y - hh, w / 2, hh);
      }
      for (let s2 = 0; s2 < 3; s2++) {
        g.lineStyle(k < 0 ? 2 : 3, k < 0 ? 0xb070ff : 0xe0b8ff, up * fade);
        g.beginPath();
        for (let y = 0; y <= hh; y += 10) {
          const ph = tt * 7 - y * 0.045 + s2 * 2.094, x = pl.x + Math.sin(ph) * (w / 2) * (0.9 - 0.25 * (y / H));
          if (y === 0) g.moveTo(x, GROUND_Y - y); else g.lineTo(x, GROUND_Y - y);
        }
        g.strokePath();
      }
    }
    // 전설행동 바닥 파동: 붉은 땅 파도
    for (const w of world.shockwaves) {
      if (w.small) {
        const h = TRUE_CORVUS.smallH;
        g.fillStyle(0x8a30c8, 0.6).fillTriangle(w.x, GROUND_Y - h, w.x - w.dir * 120, GROUND_Y, w.x + w.dir * 22, GROUND_Y);
        g.fillStyle(0xd890ff, 0.9).fillTriangle(w.x, GROUND_Y - h * 0.65, w.x - w.dir * 60, GROUND_Y, w.x + w.dir * 14, GROUND_Y);
        continue;
      }
      g.fillStyle(0xc01818, 0.55).fillTriangle(w.x, GROUND_Y - 150, w.x - w.dir * 190, GROUND_Y, w.x + w.dir * 36, GROUND_Y);
      g.fillStyle(0xff3030, 0.85).fillTriangle(w.x, GROUND_Y - 118, w.x - w.dir * 110, GROUND_Y, w.x + w.dir * 26, GROUND_Y);
      g.fillStyle(0xffa060, 0.9).fillTriangle(w.x, GROUND_Y - 70, w.x - w.dir * 50, GROUND_Y, w.x + w.dir * 14, GROUND_Y);
      g.lineStyle(4, 0xffd0a0).lineBetween(w.x, GROUND_Y - 118, w.x + w.dir * 26, GROUND_Y);
    }
    // 그레이븐 깃털: 작은 검보라 깃털 (날아가는 방향으로 길쭉)
    for (const f of world.feathers) {
      const a = Math.atan2(f.vy, f.vx), r = GRAVEN_AI.featherR, ux = Math.cos(a), uy = Math.sin(a);
      g.fillStyle(0x3a1a4a).fillTriangle(f.x + ux * r * 1.6, f.y + uy * r * 1.6, f.x - ux * r * 1.4 - uy * r * 0.6, f.y - uy * r * 1.4 + ux * r * 0.6, f.x - ux * r * 1.4 + uy * r * 0.6, f.y - uy * r * 1.4 - ux * r * 0.6);
      g.lineStyle(1, 0xb070e0).lineBetween(f.x - ux * r * 1.4, f.y - uy * r * 1.4, f.x + ux * r * 1.6, f.y + uy * r * 1.6);
    }
    // 그레이븐 폭풍 날갯짓: 그레이븐에게서 양옆으로 흐르는 바람 줄
    if (world.gust) {
      const gx = world.gust.x, t = this.time.now / 1000;
      for (let i = 0; i < 14; i++) {
        const side = i % 2 ? 1 : -1, k = (t * 1.6 + i * 0.13) % 1, x = gx + side * (60 + k * 520), y = GROUND_Y - 20 - ((i * 37) % 110);
        g.lineStyle(2, 0xd8f0ff, 0.55 * (1 - k)).lineBetween(x, y, x + side * 46, y);
      }
    }
    for (const s of world.orbShots) {
      g.fillStyle(0x6ec8ff).fillCircle(s.x, s.y, BOSS_ORB.r);
      g.fillStyle(0xe0f6ff).fillCircle(s.x, s.y, BOSS_ORB.r * 0.5);
    }
    for (const [id, t] of this.enemyLabels) if (!alive.has(id)) t.setVisible(false);
    for (const [id, t] of this.dpsLabels) if (!alive.has(id)) t.setVisible(false);
    for (const [id, sp] of this.enemySprites) if (!alive.has(id)) sp.setVisible(false);
    this.drawCorvusHard(g);
    // 하드 코르버스: 침식이 쌓일수록 시야가 어두워짐 (20중첩 = 3단계)
    if (world.difficulty === 'story' || world.difficulty === 'normal' || world.difficulty === 'hard' || world.difficulty === 'hard_lite') vigTarget = Math.max(vigTarget, 3 * Math.floor(this.deps.session.me().rot) / TRUE_CORVUS.hpRot.stackMax);
    this.updateVignette(dt, vigTarget);
    this.updateBossAlert(world.bossAlert);
    for (const [id, r] of this.corvusRigs) if (!alive.has(id) || !world.enemies.some(e => e.id === id && !e.dead)) r.c.setVisible(false);
    for (const [id, r] of this.golemRigs) if (!alive.has(id) || !world.enemies.some(e => e.id === id)) r.c.setVisible(false);
    for (const [k, sp] of this.eliteFx) if (!liveFx.has(k)) { sp.destroy(); this.eliteFx.delete(k); }

    // 골드: 금액에 따라 동전·철전·은전·금전 그림이 계속 돎, 사라지기 5초 전부터 깜빡임
    const drops = new Set<string>(), coins = new Set<string>();
    const frame = Math.floor(this.time.now / 1000 * COIN_ANIM.fps) % COIN_ANIM.frames;
    for (const c of world.coins) {
      const blink = c.t > COIN.life - COIN.blinkLast && Math.floor(c.t * 8) % 2 === 1;
      if (c.item) { drops.add(c.id); this.drawDrop(c.id, c.item, c.x + c.w / 2, c.y + c.h, c.t, blink, c.lock !== undefined); continue; }
      coins.add(c.id);
      const key = `coin:${coinKind(c.amt)}`;
      let sp = this.coinSprites.get(c.id);
      if (!sp) {
        sp = this.add.sprite(0, 0, key, 0).setOrigin(0.5, 1).setDepth(4.5).setScale(COIN_ANIM.scale);
        this.coinSprites.set(c.id, sp);
      } else if (sp.texture.key !== key) sp.setTexture(key, 0);
      sp.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
      sp.setPosition(c.x + c.w / 2, c.y + c.h).setFrame(frame).setVisible(!blink);
    }

    for (const [id, sp] of this.coinSprites) if (!coins.has(id)) { sp.destroy(); this.coinSprites.delete(id); }
    for (const [id, d] of this.dropSprites) if (!drops.has(id)) { d.obj.destroy(); this.dropSprites.delete(id); }

    const me = this.deps.session.me();
    // 천붕 준비: 몸 주위 원
    if (me.cbWindow > 0 && me.data.learned.cheonbung !== undefined) {
      const el = me.data.learned.cheonbung;
      g.fillStyle(el ? hex(ELEMENTS[el].color) : 0xffffff, 0.3).fillCircle(me.x + me.w / 2, me.y + me.h / 2, 34);
    }
  }

  /** 퀘스트 말풍선: 아래 가운데가 꼬리 끝. [아이콘, 꼬리] 순서 (꼬리가 앞) */
  private makeQuestMark() {
    const tail = this.add.image(0, 0, 'qmark:tail').setOrigin(0.5, 1).setScale(QMARK_SCALE);
    const icon = this.add.image(0, -4 * QMARK_SCALE, 'qmark:!').setOrigin(0.5, 1).setScale(QMARK_SCALE);
    for (const im of [tail, icon]) im.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return this.add.container(0, 0, [icon, tail]).setDepth(7.5);
  }
  private setQuestMark(c: Phaser.GameObjects.Container, mark: '!' | '?') {
    const key = `qmark:${mark}`, icon = c.getAt<Phaser.GameObjects.Image>(0);
    if (icon.texture.key !== key) icon.setTexture(key);
  }

  /** 떨어진 물건: 아이콘 그림(없으면 이모지)이 바닥 위에서 살짝 위아래로 흔들림. (x, y) = 아래 가운데 */
  private drawDrop(id: string, item: string, x: number, y: number, t: number, blink: boolean, locked = false) {
    let d = this.dropSprites.get(id);
    if (!d || d.item !== item) {
      d?.obj.destroy();
      const img = itemDef(item)?.img, key = `ico:${img}`;
      const obj = img && this.textures.exists(key)
        ? this.add.image(0, 0, key).setOrigin(0.5, 1)
        : this.add.text(0, 0, itemDef(item)?.icon ?? '?', { fontSize: '22px' }).setOrigin(0.5, 1).setResolution(this.zoom);
      if (obj instanceof Phaser.GameObjects.Image) {
        obj.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
        obj.setScale(DROP_ICON_PX / Math.max(obj.width, obj.height)); // 16·32·64 어느 크기든 같은 크기로
      }
      d = { item, obj: obj.setDepth(4.6) };
      this.dropSprites.set(id, d);
    }
    d.obj.setPosition(x, y - 2 - 3 * (1 + Math.sin(t * 4))).setVisible(!blink);
    // 버린 지 얼마 안 돼 못 줍는 물건: 살짝 붉게
    if (locked) d.obj.setTint(DROP_LOCK_TINT); else d.obj.clearTint();
  }

  /** 투사체·소용돌이 + 내 캐릭터 주변 표시 (마법진, 충전 바, 조준, 사슬) */
  private drawCombat(px: number, py: number) {
    const g = this.projG, u = this.underG, world = this.deps.session.world, me = this.deps.session.me();
    const t = this.time.now / 1000;
    g.clear(); u.clear();
    const elCol = (e: import('@shared/data/elements').Element | null | undefined) => (e ? hex(ELEMENTS[e].color) : 0xdddddd);

    // 소용돌이 그림 (색 입힌 층 + 흰 심). 소용돌이가 끝나면 지움 (터짐은 따로 재생)
    for (const v of world.vortices) {
      if (!this.vortexSprites.has(v)) {
        const d = VFX.soyong_vortex;
        this.vortexSprites.set(v, ['soyong_vortex', d.core!].map((n, i) => {
          const sp = this.add.sprite(v.x, v.y, vfxKey(n), 0).setDepth(5.5).setScale(d.scale * SOYONG_VISUAL_R / 300);
          if (i === 0) sp.setTint(hex(v.color));
          return sp.play(vfxKey(n));
        }));
        // 뒷배경 (유저 그림): 커지고 → 도는 동안 반복
        const b = VFX.soyong_bg;
        const back = ['soyong_bg', b.core!].map((n, i) => {
          const sp = this.add.sprite(v.x, v.y, vfxKey(n), 0).setDepth(i === 0 ? 5.4 : 5.45).setScale(b.scale * SOYONG_VISUAL_R / 300).setData('bg', true);
          if (i === 0) sp.setTint(hex(v.color));
          sp.play(vfxKey(n) + ':in').chain(vfxKey(n) + ':loop');
          return sp;
        });
        this.vortexSprites.get(v)!.push(...back);
      }
    }
    // 소용돌이가 끝나면: 앞 그림은 바로 지우고, 뒷배경은 줄어드는 칸을 재생하고 지움
    for (const [v, l] of this.vortexSprites) if (!world.vortices.includes(v as never)) {
      for (const sp of l) {
        if (!sp.getData('bg')) { sp.destroy(); continue; }
        sp.chain(); // 이어 붙인 반복 칸 취소
        sp.play(sp.anims.currentAnim!.key.replace(/:(in|loop)$/, ':out'));
        sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
      }
      this.vortexSprites.delete(v);
    }

    // 원소 기둥 토네이도: 생김 → 돎(반복)을 붙여 두고 토네이도를 따라 움직임. 끝나면 사라지는 칸 재생 후 지움
    for (const o of world.tornadoes) {
      let l = this.tornadoSprites.get(o);
      if (!l) {
        const d = VFX.gidung_tornado;
        l = ['gidung_tornado', d.core!].map((n, i) => {
          const sp = this.add.sprite(o.x, o.by, vfxKey(n), 0).setDepth(5.5).setScale(d.scale * GIDUNG.scale).setOrigin(d.origin![0] / d.frame, d.origin![1] / (d.frameH ?? d.frame));
          if (i === 0) sp.setTint(hex(o.color));
          sp.play(vfxKey(n) + ':in').chain(vfxKey(n) + ':loop');
          return sp;
        });
        this.tornadoSprites.set(o, l);
      }
      l.forEach(sp => sp.setPosition(o.x, o.by));
    }
    for (const [o, l] of this.tornadoSprites) if (!world.tornadoes.includes(o as never)) {
      for (const sp of l) {
        sp.chain();
        sp.play(sp.anims.currentAnim!.key.replace(/:(in|loop)$/, ':out'));
        sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
      }
      this.tornadoSprites.delete(o);
    }

    // 궁수 덫: 바닥 위 톱니 모양 (작동 전엔 흐리게)
    for (const tr of world.traps) {
      const c = elCol(tr.elem), on = tr.t >= HINT.deot.arm, al = on ? 1 : 0.45, hw = tr.w / 2;
      u.fillStyle(0x1a1a22, 0.8 * al).fillRect(tr.x - hw, tr.y - 5, tr.w, 5);
      u.fillStyle(c, al);
      for (let i = 0; i < 4; i++) { const x0 = tr.x - hw + i * (tr.w / 4); u.fillTriangle(x0, tr.y - 5, x0 + tr.w / 8, tr.y - 13, x0 + tr.w / 4, tr.y - 5); }
    }

    // 화륜: 설치한 자리에 도는 불 고리 (임시). 끝나기 직전에 옅어짐
    for (const o of world.wheels) {
      const al = Math.min(1, (EMBER_WHEEL.life - o.t) / 0.3), r = EMBER_WHEEL.r * Math.min(1, 0.4 + o.t * 5), rot = o.t * 7;
      const col = hex(ELEMENTS.fire.color);
      u.fillStyle(col, 0.1 * al).fillCircle(o.x, o.y, r);
      u.lineStyle(3, col, 0.5 * al).strokeCircle(o.x, o.y, r);
      for (let i = 0; i < 4; i++) {
        const a = rot + i * Math.PI / 2;
        g.lineStyle(7, col, 0.85 * al).beginPath().arc(o.x, o.y, r - 6, a, a + 0.8).strokePath();
        g.lineStyle(2, 0xffe0a0, al).beginPath().arc(o.x, o.y, r - 6, a + 0.3, a + 0.8).strokePath();
      }
    }
    // 펜타 서클: 도는 오각형 마법진, 꼭짓점마다 원소 색. 다음에 때릴 원소 꼭짓점이 크게 (임시)
    for (const o of world.pentas) {
      const S = EL_PENTA, al = Math.min(1, (S.life - o.t) / 0.4, o.t / 0.2), rot = o.t * 1.6, next = o.n % EL_ORDER.length;
      u.fillStyle(0xe8c8ff, 0.08 * al).fillCircle(o.x, o.y, S.r);
      u.lineStyle(2, 0xe8c8ff, 0.6 * al).strokeCircle(o.x, o.y, S.r).strokeCircle(o.x, o.y, S.r * 0.82);
      const pt = (i: number) => { const a = rot + i * Math.PI * 2 / 5 - Math.PI / 2; return { x: o.x + Math.cos(a) * S.r * 0.82, y: o.y + Math.sin(a) * S.r * 0.82 }; };
      for (let i = 0; i < 5; i++) {
        const a = pt(i), b = pt((i + 2) % 5);
        u.lineStyle(2, 0xe8c8ff, 0.45 * al).lineBetween(a.x, a.y, b.x, b.y);
      }
      for (let i = 0; i < 5; i++) {
        const a = pt(i);
        g.fillStyle(hex(ELEMENTS[EL_ORDER[i]].color), al).fillCircle(a.x, a.y, i === next ? 9 : 5);
      }
    }
    // 메테오: 떨어지는 화염구와 꼬리 (임시)
    for (const o of world.meteors) {
      const k = Math.min(1, o.t / EL_METEOR.fall), x = o.x0 + (o.x1 - o.x0) * k, y = o.y0 + (o.y1 - o.y0) * k;
      const dx = (o.x1 - o.x0), dy = (o.y1 - o.y0), len = Math.hypot(dx, dy) || 1;
      for (let i = 6; i >= 1; i--) g.fillStyle(i % 2 ? 0xffd84a : hex(ELEMENTS.fire.color), 0.12 * (7 - i)).fillCircle(x - dx / len * i * 16, y - dy / len * i * 16, 30 - i * 3);
      g.fillStyle(hex(ELEMENTS.fire.color), 0.95).fillCircle(x, y, 34);
      g.fillStyle(0xffd84a, 0.9).fillCircle(x + 6, y - 6, 16);
      // 떨어질 자리 표시
      u.lineStyle(2, hex(ELEMENTS.fire.color), 0.3 + 0.4 * k).strokeEllipse(o.x1, o.y1 - 3, EL_METEOR.r * 2 * (0.4 + 0.6 * k), 18);
    }
    // 아르카나: 몸 둘레를 도는 원소 구슬 5개 (구슬 하나 = 3중첩, 차는 만큼 커지고 진해짐. 정확한 수는 버프 칸 숫자) (임시)
    for (const p of world.players.values()) {
      if (p.arcana.n <= 0 || p.downT > 0) continue;
      const bx = p.x + p.w / 2, by = p.y + p.h / 2, t = this.time.now / 600, per = EL_RESON.max / EL_ORDER.length;
      for (let i = 0; i < EL_ORDER.length; i++) {
        const f = Math.max(0, Math.min(1, (p.arcana.n - i * per) / per));
        if (f <= 0) break;
        const a = t + i * Math.PI * 2 / EL_ORDER.length;
        g.fillStyle(hex(ELEMENTS[EL_ORDER[i]].color), 0.35 + 0.6 * f).fillCircle(bx + Math.cos(a) * 30, by + Math.sin(a) * 12, 2 + 3 * f);
      }
    }
    // 불의 검: 몸 앞에 일렁이는 불씨 (임시)
    for (const p of world.players.values()) {
      if (p.fireSwordT <= 0 || p.downT > 0) continue;
      const bx = p.x + p.w / 2 + p.face * 20, by = p.y + p.h / 2;
      for (let i = 0; i < 3; i++) {
        const k = (this.time.now / 420 + i / 3) % 1;
        g.fillStyle(i % 2 ? 0xffd84a : hex(ELEMENTS.fire.color), 1 - k).fillCircle(bx + p.face * i * 6, by - k * 22, 3.5 - k * 2);
      }
    }

    // 흘려베기 받아내기 자세: 몸 앞 방패 그림 (guard_shield, 받아내는 동안 반복)
    this.syncGuardShields();
    this.syncHaebangCircles();

    const seenArrows = new Set<string>();
    for (const o of world.projectiles) {
      const c = elCol(o.elem);
      // 화살 그림 (기본 화살·사슬 화살 = arrow, 큰 화살 = arrow_big)
      if (o.kind === 'arrow' || o.kind === 'chain' || o.kind === 'big') {
        this.drawArrow(o, o.elem ? hex(ELEMENTS[o.elem].color) : null);
        seenArrows.add(o.id);
        continue;
      }
      // 마력탄·마법사 기본 공격: 파직거리는 마력 덩어리 그림 (mana_orb)
      if (o.kind === 'orb' && (o.skill === 'madan' || o.skill === 'basic')) {
        this.drawManaOrb(o, o.elem ? hex(ELEMENTS[o.elem].color) : null);
        seenArrows.add(o.id);
        continue;
      }
      // 화염검기: 앞으로 볼록한 초승달 (임시)
      if (o.kind === 'wave') {
        const half = (o.tall ?? o.size) / 2, d = o.face < 0 ? -1 : 1;
        const arc = (bulge: number) => Array.from({ length: 11 }, (_, i) => {
          const a = -Math.PI / 2 + Math.PI * i / 10;
          return { x: o.x + d * (Math.cos(a) * bulge - 12), y: o.y + Math.sin(a) * half };
        });
        g.fillStyle(c, 0.85).fillPoints([...arc(34), ...arc(12).reverse()], true);
        g.lineStyle(3, 0xffe0a0, 0.95).strokePoints(arc(32), false);
        continue;
      }
      if (o.kind === 'orb') {
        g.fillStyle(c, 0.33).fillCircle(o.x, o.y, 13);
        g.fillStyle(c).fillCircle(o.x, o.y, 8);
        g.fillStyle(0xffffff).fillCircle(o.x, o.y, 3);
        continue;
      }
      // 화살: 진행 방향으로 회전한 막대 + 화살촉
      const L = o.len ?? 26, th = o.kind === 'big' ? 10 : 4;
      const cos = Math.cos(o.ang), sin = Math.sin(o.ang);
      const pt = (lx: number, ly: number) => ({ x: o.x + lx * cos - ly * sin, y: o.y + lx * sin + ly * cos });
      const quad = (x0: number, y0: number, x1: number, y1: number, col: number, al: number) => {
        g.fillStyle(col, al).fillPoints([pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)], true);
      };
      if (o.kind === 'big') quad(-L, -th * 1.6, L * 0.4, th * 1.6, c, 0.27);
      quad(-L, -th / 2, 0, th / 2, c, 1);
      g.fillStyle(c).fillPoints([pt(4, 0), pt(-6, -th - 3), pt(-6, th + 3)], true);
    }
    for (const [id, l] of this.arrowSprites) if (!seenArrows.has(id)) { l.forEach(sp => sp.destroy()); this.arrowSprites.delete(id); }

    const x = px, y = py, a = me.action;
    // 사슬 화살: 날아가는 화살 / 끌려가는 지점까지 밧줄
    const to = me.ropeTo ?? (me.chainArrow && !me.chainArrow.dead ? me.chainArrow : null);
    if (to) g.lineStyle(2, 0xe8dcb0).lineBetween(x + me.w / 2, y + me.h / 2, to.x, to.y);
    // 끌려가는 동안: 작살이 그 자리에 박혀 있음
    if (me.ropeTo) {
      const h = VFX.harpoon, el = me.data.learned.sasl;
      if (!this.ropeHarpoon) {
        this.ropeHarpoon = this.add.sprite(0, 0, vfxKey('harpoon'), 0).setDepth(6.6).setOrigin(h.origin![0] / h.frame, h.origin![1] / h.frameH!).setScale(h.scale);
        if (el) this.ropeHarpoon.setTint(hex(ELEMENTS[el].color));
      }
      const ang = Math.atan2(me.ropeTo.y - (y + me.h / 2), me.ropeTo.x - (x + me.w / 2));
      if (this.ropeHarpoon.getData('ang') === undefined) this.ropeHarpoon.setData('ang', ang).setRotation(ang).setFlipY(Math.cos(ang) < 0);
      this.ropeHarpoon.setPosition(me.ropeTo.x, me.ropeTo.y);
    } else if (this.ropeHarpoon) { this.ropeHarpoon.destroy(); this.ropeHarpoon = null; }
    // 마력 해방 중: 몸 뒤 마법진은 syncHaebangCircles
    if (!a) return;

    if (a.cast) {
      // 캐스팅: 발밑에서 도는 마법진 + 캐스팅 바
      const col = elCol(a.skill ? me.data.learned[a.skill] : null), mx = x + me.w / 2, my = y + me.h;
      const ring = (ang: number) => ({ x: mx + Math.cos(ang) * 40, y: my + Math.sin(ang) * 40 * 0.3 });
      u.lineStyle(3, col).strokeEllipse(mx, my, 80, 24);
      const rot = t * 3, star = [];
      for (let i = 0; i < 6; i++) star.push(ring(rot + (i * Math.PI * 2 / 6) * 2));
      u.strokePoints(star, true);
      const f = Math.min(1, a.t / (a.castEnd ?? a.dur));
      if (f < 1) {
        g.fillStyle(0x000000, 0.67).fillRect(x - 8, y - 14, me.w + 16, 5);
        g.fillStyle(col).fillRect(x - 8, y - 14, (me.w + 16) * f, 5);
      }
    }
    if (a.name === 'charge') {
      // 충전 바 (가득 차면 깜빡임)
      const col = elCol(a.elem), gv = a.g ?? 0;
      g.fillStyle(0x000000, 0.67).fillRect(x - 10, y - 14, me.w + 20, 6);
      g.fillStyle(gv >= 1 && Math.floor(t * 12) % 2 ? 0xffffff : col).fillRect(x - 10, y - 14, (me.w + 20) * gv, 6);
    }
    if (a.name === 'aim') {
      // 조준: 부채꼴 + 점선
      const col = elCol(a.elem), ox = x + me.w / 2, oy = y + me.h / 2, R = 300, m = a.maxAng ?? 1;
      const base = me.face > 0 ? 0 : Math.PI;
      g.fillStyle(col, 0.13).slice(ox, oy, R, base - m, base + m).fillPath();
      const ang = me.face > 0 ? a.ang ?? 0 : Math.PI - (a.ang ?? 0);
      g.lineStyle(4, col, 0.9);
      for (let d = 0; d < R; d += 16) {
        const e = Math.min(R, d + 10);
        g.lineBetween(ox + Math.cos(ang) * d, oy + Math.sin(ang) * d, ox + Math.cos(ang) * e, oy + Math.sin(ang) * e);
      }
    }
  }

  /** (진) 코르버스 하드 (임시 그림): 마기 파도 기둥 벽 · 정화 구슬 · 결계 구체 · 결계 · 까마귀떼 환상 */
  private drawCorvusHard(g: Phaser.GameObjects.Graphics) {
    const world = this.deps.session.world, now = this.time.now / 1000, top = world.map.top ?? 0, H = GROUND_Y - top;
    const W = world.magiWalls;
    if (W) {
      const hh = H * W.rise;
      for (const [x0, x1] of [[world.bounds.l - 400, W.l], [W.r, world.bounds.r + 400]] as const) {
        g.fillStyle(0x2a0a1a, 0.88).fillRect(x0, GROUND_Y - hh, x1 - x0, hh);
        g.fillStyle(0x9a1030, 0.45).fillRect(x0 === world.bounds.l - 400 ? x1 - 24 : x0, GROUND_Y - hh, 24, hh);
        const edge = x0 === world.bounds.l - 400 ? x1 - 12 : x0 + 12;
        for (let k = 0; k < 3; k++) {
          g.lineStyle(3, 0xff4060, 0.6);
          g.beginPath();
          for (let y = 0; y <= hh; y += 12) {
            const x = edge + Math.sin(now * 7 - y * 0.05 + k * 2.1) * 14;
            if (y === 0) g.moveTo(x, GROUND_Y - y); else g.lineTo(x, GROUND_Y - y);
          }
          g.strokePath();
        }
      }
    }
    for (const o of world.cleanseOrbs) {
      const r = CORVUS_HARD.orb.r, pul = 1 + 0.12 * Math.sin(now * 6);
      g.fillStyle(0x6ec8ff, 0.25).fillCircle(o.x, o.y, r * 2 * pul);
      g.fillStyle(0x6ec8ff, 0.95).fillCircle(o.x, o.y, r);
      g.fillStyle(0xe8f8ff).fillCircle(o.x - r * 0.3, o.y - r * 0.3, r * 0.35);
    }
    for (const e of world.enemies) {
      if (e.mob !== 'magi_seal' || e.dead) continue;
      const x = e.x + e.w / 2, r = CORVUS_HARD.purge.orbR, y = GROUND_Y - CORVUS_HARD.purge.sealY - r - 8 * Math.sin(now * 2.2 + e.x * 0.01), pul = 1 + 0.08 * Math.sin(now * 5);
      g.fillStyle(0x3a8aff, 0.2).fillCircle(x, y, r * 1.8 * pul);
      g.fillStyle(0x4aa8ff, 0.9).fillCircle(x, y, r);
      g.lineStyle(2, 0xe0f6ff).strokeCircle(x, y, r);
      g.lineStyle(2, 0xbfe8ff, 0.7).strokeCircle(x, y, r * 0.6 + 4 * Math.sin(now * 4));
    }
    if (world.barrier) {
      const b = world.barrier, R = CORVUS_HARD.purge.barrierR, k = Math.min(1, b.t / 0.3);
      g.fillStyle(0x6ec8ff, 0.22).beginPath();
      g.arc(b.x, GROUND_Y, R * k, Math.PI, 0, false); g.closePath(); g.fillPath();
      g.lineStyle(3, 0xbfe8ff, 0.8).beginPath(); g.arc(b.x, GROUND_Y, R * k, Math.PI, 0, false); g.strokePath();
    }
    const st = world.crowStorm;
    if (st?.ph === 'attack') {
      // 즉사 공격이 시작되면 좌우 바깥에서 검붉은 까마귀떼가 엇갈리며 날아들어 화면을 덮음 (준비 중엔 코르버스 혼자 떠 있음, 2026-12-02 유저)
      const L = world.bounds.l, Wd = world.bounds.r - L, atk = true;
      g.fillStyle(0x5a0010, Math.min(1, st.t / 0.6) * (0.35 + 0.08 * Math.sin(now * 12))).fillRect(L - 400, top - 200, Wd + 800, H + 400);
      const n = 150;
      for (let i = 0; i < n; i++) {
        const dir = i % 2 ? 1 : -1, sp = 0.18 + ((i * 37) % 17) / 100, k0 = st.t * sp * 1.6 - ((i * 0.137) % 1) * 0.5;
        if (k0 < 0) continue;
        const k = k0 % 1;
        const x = dir > 0 ? L - 300 + k * (Wd + 600) : L + Wd + 300 - k * (Wd + 600);
        const y = top + 40 + ((i * 53) % 100) / 100 * (H - 120) + Math.sin(now * 3 + i) * 12;
        const s = (7 + (i % 3) * 3) * 4, flap = Math.sin(now * 14 + i) * s * 0.5;
        g.fillStyle(atk ? 0x0a0004 : 0x1a0a10, atk ? 0.95 : 0.85).fillTriangle(x + dir * s, y, x - dir * s, y - s * 0.6 - flap, x - dir * s * 0.4, y + 2);
        g.fillTriangle(x + dir * s, y, x - dir * s, y + s * 0.3 + flap * 0.4, x - dir * s * 0.4, y - 2);
        g.fillStyle(0xff2a2a, 0.9).fillCircle(x + dir * s * 0.7, y - 1, 4);
      }
    }
  }

  /** 큰 패턴 준비 경고: 화면 위 가운데(보스 체력 바 아래) 문구 · 왼쪽 가운데 대사 칸(파란 글씨) */
  private alertEl: HTMLDivElement | null = null;
  private shoutEl: HTMLDivElement | null = null;
  private updateBossAlert(a: { text: string; shout?: string } | null) {
    const mk = (css: string) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;pointer-events:none;z-index:6;display:none;${css}`; document.body.appendChild(d); return d; };
    this.alertEl ??= mk('text-align:center;font-weight:700;font-family:Pretendard,sans-serif;color:#fff2f0;text-shadow:0 0 6px #c01818,0 0 3px #000,0 2px 2px #000;transform:translateX(-50%);white-space:pre;');
    this.shoutEl ??= mk('background:rgba(16,22,40,.82);border:2px solid #6ec8ff;border-radius:6px;padding:10px 18px;font-weight:700;font-family:Pretendard,sans-serif;color:#6ec8ff;text-shadow:0 1px 2px #000;');
    this.alertEl.style.display = a ? 'block' : 'none';
    this.shoutEl.style.display = a?.shout ? 'block' : 'none';
    if (!a) return;
    const rc = canvasRect(), sc = rc.h / 900;
    if (this.alertEl.textContent !== a.text) this.alertEl.textContent = a.text;
    Object.assign(this.alertEl.style, { left: `${rc.x + rc.w / 2}px`, top: `${rc.y + rc.h * 0.16}px`, fontSize: `${Math.round(22 * sc)}px`, opacity: `${0.75 + 0.25 * Math.abs(Math.sin(this.time.now / 300))}` });
    if (a.shout) {
      if (this.shoutEl.textContent !== a.shout) this.shoutEl.textContent = a.shout;
      Object.assign(this.shoutEl.style, { left: `${rc.x + rc.w * 0.02}px`, top: `${rc.y + rc.h * 0.42}px`, width: `${rc.w * 0.3}px`, fontSize: `${Math.round(19 * sc)}px` });
    }
  }

  /** 마기 오라 안 시야 디버프: 플레이어 둘레만 보이는 어두운 보라 비네팅 (단계 0~3, 낮을수록 약함) */
  private auraK = 0;
  private auraRad = 0;
  /** 오라 붉은 정도 (0 보라 → 1 짙은 붉은색) */
  private auraRed = 0;
  private vigLv = 0;
  private vigEl: HTMLDivElement | null = null;
  private updateVignette(dt: number, target: number) {
    this.vigLv += (target - this.vigLv) * Math.min(1, dt * 5);
    if (this.vigLv < 0.02) { if (this.vigEl) this.vigEl.style.display = 'none'; return; }
    if (!this.vigEl) {
      this.vigEl = document.createElement('div');
      this.vigEl.style.cssText = 'position:fixed;pointer-events:none;z-index:4;';
      document.body.appendChild(this.vigEl);
    }
    const lerp = (t: readonly number[]) => { const i = Math.min(2, Math.floor(this.vigLv)), f = this.vigLv - i; return t[i] + (t[i + 1] - t[i]) * f; };
    const alpha = lerp([0, 0.6, 0.8, 0.95]), clear = lerp([640, 210, 150, 100]), edge = lerp([900, 440, 340, 260]);
    // 월드 → 화면(CSS px): 카메라 스크롤·확대(카메라 기준점 왼쪽 위) → 캔버스 px → 화면에 보이는 크기.
    // (2026-12-02 고침: 예전엔 확대 배율을 두 번 곱해서, 화면이 클수록·오른쪽 구석으로 갈수록 중심이 캐릭터에서 벗어났음)
    const cam = this.cameras.main, rc = canvasRect(), me = this.deps.session.me(), prev = this.deps.session.prevPos(), a = this.deps.session.alpha;
    const kx = rc.w / cam.width, ky = rc.h / cam.height, sc = cam.zoom * ky;
    const wx = prev.x + (me.x - prev.x) * a + me.w / 2, wy = prev.y + (me.y - prev.y) * a + me.h / 2;
    const x = (wx - cam.scrollX) * cam.zoom * kx, y = (wy - cam.scrollY) * cam.zoom * ky;
    const st = this.vigEl.style;
    st.display = 'block'; st.left = `${rc.x}px`; st.top = `${rc.y}px`; st.width = `${rc.w}px`; st.height = `${rc.h}px`;
    st.background = `radial-gradient(circle at ${x.toFixed(0)}px ${y.toFixed(0)}px, rgba(20,4,36,0) ${(clear * sc).toFixed(0)}px, rgba(${Math.round(14 + 34 * this.auraRed)},2,${Math.round(28 - 22 * this.auraRed)},${alpha.toFixed(2)}) ${(edge * sc).toFixed(0)}px)`;
  }

  /** 코르버스: 파츠 그림을 상태에 맞춰 움직임 (corvusRig.ts, 프로토타입) */
  private drawCorvus(e: Enemy, flash: number) {
    let rig = this.corvusRigs.get(e.id);
    if (!rig) {
      if (!this.textures.exists('corvus_blade')) {
        const bg = this.add.graphics();
        const { w, h } = CORVUS_BLADE;
        bg.fillStyle(0x2a1a10).fillRect(1, 0, w - 2, 6);
        bg.fillStyle(0x100a14).fillRect(0, 6, w, 2).fillRect(0, 8, w, h - 8);
        bg.fillStyle(0xc8c8d8).fillRect(1, 8, w - 2, h - 10);
        bg.fillStyle(0xffffff).fillRect(1, 8, 1, h - 12);
        bg.generateTexture('corvus_blade', w, h).destroy();
      }
      const parts = CORVUS_PARTS.map(p => {
        const key = `corvus_${p}`;
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
        return this.add.image(0, 0, key);
      });
      rig = { c: this.add.container(0, 0, parts).setDepth(4), parts };
      this.corvusRigs.set(e.id, rig);
    }
    const isTrue = e.mob === 'true_corvus';
    const A = CORVUS_AI, T = TRUE_CORVUS, slow = isTrue && e.phase === 2 ? T.p2Windup : 1;
    const st: CorvusState = { mode: 'idle', p: 0, t: this.time.now / 1000 + e.spawnX * 0.01 };
    const left = (total: number) => Math.max(0, Math.min(1, 1 - e.leapT / total));
    let blade = true;
    if (e.pat === 'tired') st.mode = 'tired';
    else if (e.pat === 'transform') st.mode = 'cast';
    else if (e.pat === 'pull') { st.mode = 'pull'; st.p = e.ph ?? 0; }
    else if (e.pat === 'vortex') { st.mode = (e.ph ?? 0) < 2 ? 'pull' : 'cast'; st.p = (e.ph ?? 0) === 0 ? 0 : 1; }
    else if (e.pat === 'legend') st.mode = Math.abs(e.vx) > 1 ? 'walk' : 'cast';
    else if (e.pat === 'purge') st.mode = 'cast';
    // 하드 마기 파도: 벽이 다 좁혀진 뒤 발도 자세로 기다렸다가 파도마다 내려찍음
    else if (e.pat === 'hwave') { const ph = e.ph ?? 0; if (ph === 8 || ph === 9) { st.mode = 'draw'; st.p = ph === 9 ? 1 : 1 - Math.max(0, e.phT ?? 0) / CORVUS_HARD.wavePrep.draw; } else if (ph === 2) { st.mode = 'slashWind'; st.p = 1 - Math.max(0, e.phT ?? 0) / CORVUS_HARD.wave.raise; } else if (ph === 3) { st.mode = 'slashHit'; st.p = 0.3; } }
    else if (e.pat === 'slash') { st.mode = e.leap === 'crouch' ? 'slashWind' : 'slashHit'; st.p = left(e.leap === 'crouch' ? A.slashWindup * slow : A.slashRecover); }
    else if (e.pat === 'recall') { st.mode = 'pull'; st.p = 0; }
    else if (e.pat === 'boom' || e.pat === 'dagger') { st.mode = e.leap === 'crouch' ? 'boomWind' : 'boomThrow'; st.p = left(e.leap === 'crouch' ? (e.pat === 'dagger' ? T.dagWindup : A.boomWindup) * slow : A.boomRecover); blade = e.leap === 'crouch'; }
    else if (e.pat === 'lunge') {
      if (e.leap === 'crouch') { st.mode = 'lungeWind'; st.p = left(A.lungeWindup * slow); }
      else if (e.ph === 1) { st.mode = 'lungeWind'; st.p = 1; }
      else if (Math.abs(e.vx) > 1) st.mode = 'lunge';
      else if ((e.stabs ?? 0) > 0) { st.mode = 'stab'; st.p = 0.5; }
      else { st.mode = 'slashHit'; st.p = 0.6 + 0.4 * left(A.lungeRecover); }
    } else if (e.onGround && Math.abs(e.vx) > 1) st.mode = 'walk';
    const sc = e.h / CORVUS_ART_H;
    rig.c.setAlpha(e.ph === 2 && e.pat === 'lunge' ? 0.25 : 1).setVisible(!e.hidden).setPosition(e.x + e.w / 2, e.y + e.h + 1 - (e.lift ?? 0)).setScale(sc * (e.dir > 0 ? -1 : 1), sc);
    const draws = corvusPose(st, blade);
    // 전설행동 뒤 버티는 중: 몸 둘레에 탈진까지 받은 피해만큼 호가 차오름
    if (isTrue && e.pat === 'legend' && e.ph === 7) {
      const k = Math.min(1, (e.graceDmg ?? 0) / (e.maxHp * T.tiredHpPct)), ox = e.x + e.w / 2, oy = e.y + e.h / 2, pul = 0.5 + 0.5 * Math.sin(this.time.now / 90);
      this.combat.lineStyle(3, 0x5a1a1a, 0.6).strokeCircle(ox, oy, 74);
      if (k > 0) { this.combat.lineStyle(5, 0xff4a30, 0.7 + 0.3 * pul).beginPath().arc(ox, oy, 74, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2, false).strokePath(); }
    }
    // 끌어당기기: 뻗은 손끝에 마기가 모임
    if (st.mode === 'pull') {
      const a = draws.find(d => d.part === 'arm_l');
      if (a) {
        const L = 38, hx = a.x - Math.sin(a.rot) * L, hy = a.y + Math.cos(a.rot) * L, sx = sc * (e.dir > 0 ? -1 : 1);
        const wx = e.x + e.w / 2 + hx * sx, wy = e.y + e.h + 1 + hy * sc, pul = 0.5 + 0.5 * Math.sin(this.time.now / 70);
        this.combat.fillStyle(0xb060ff, 0.3 + 0.2 * pul).fillCircle(wx, wy, (10 + 6 * pul) * sc * 1.2);
        this.combat.lineStyle(2, 0xe0b0ff, 0.6).strokeCircle(wx, wy, (16 + 8 * st.p + 6 * pul) * sc);
      }
    }
    draws.forEach((d, i) => {
      const im = rig!.parts[i];
      im.setOrigin(d.ox, d.oy).setPosition(d.x, d.y).setRotation(d.rot).setVisible(d.visible);
      if (flash > 0) im.setTintFill(0xffffff);
      else if (isTrue) im.setTint(this.auraRed > 0.5 ? 0xffb0b0 : e.phase === 2 ? 0xd0a0ff : 0xe0c8ff);
      else im.clearTint();
    });
  }

  /** 마법 골렘: 파츠 그림을 상태에 맞춰 움직임 (golemRig.ts) */
  private drawGolem(e: Enemy, flash: number) {
    let rig = this.golemRigs.get(e.id);
    if (!rig) {
      const parts = GOLEM_PARTS.map(p => {
        const key = `golem_${p}`;
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
        return this.add.image(0, 0, key);
      });
      rig = { c: this.add.container(0, 0, parts).setDepth(4), parts, boomed: false };
      this.golemRigs.set(e.id, rig);
    }
    const st: GolemState = { mode: 'idle', p: 0, t: this.time.now / 1000 + e.spawnX * 0.01 };
    const left = (total: number) => Math.max(0, Math.min(1, 1 - e.leapT / total));
    if (e.dead) { st.mode = 'dead'; st.p = e.deadT; }
    else if (e.groggy && e.groggy > 0) st.mode = 'groggy';
    else if (e.pat === 'slam') { st.mode = e.leap === 'crouch' ? 'slamWind' : 'slamHit'; st.p = left(e.leap === 'crouch' ? GOLEM_AI.slamWindup : GOLEM_AI.slamRecover); }
    else if (e.pat === 'quake') { st.mode = e.leap === 'crouch' ? 'quakeWind' : 'quakeHit'; st.p = left(e.leap === 'crouch' ? GOLEM_NORMAL.quakeWindup : GOLEM_NORMAL.quakeRecover); }
    else if (e.pat === 'charge') { st.mode = e.leap === 'crouch' ? 'chargeWind' : 'charge'; st.p = e.leap === 'crouch' ? left(GOLEM_AI.chargeWindup) : 0; }
    else if (e.onGround && Math.abs(e.vx) > 1) st.mode = 'walk';
    if (!e.dead) rig.boomed = false;
    const mx = e.x + e.w / 2, my = e.y + e.h * 0.55;
    // 죽음: 부들부들 떨 때 화면도 조금 흔들림 → 폭발 (화면 크게 흔들림, 빛, 고리)
    if (e.dead && e.deadT > GOLEM_DEATH_CRACK && e.deadT < GOLEM_DEATH_BOOM) this.shake = Math.max(this.shake, 3);
    if (e.dead && e.deadT >= GOLEM_DEATH_BOOM && !rig.boomed) {
      rig.boomed = true;
      this.shake = Math.max(this.shake, 22);
      this.fxList.push({ f: { kind: 'ring', x: mx, y: my, color: '#ffffff', r0: 20, r1: 260, life: 0.45 }, t: 0 });
      this.fxList.push({ f: { kind: 'ring', x: mx, y: my, color: '#6ec8ff', r0: 40, r1: 420, life: 0.7 }, t: 0 });
    }
    if (e.dead && e.deadT >= GOLEM_DEATH_BOOM && e.deadT < GOLEM_DEATH_BOOM + 0.35) {
      const k = 1 - (e.deadT - GOLEM_DEATH_BOOM) / 0.35;
      this.combat.fillStyle(0xe0f6ff, 0.8 * k).fillCircle(mx, my, 60 + 120 * (1 - k));
      this.combat.fillStyle(0xffffff, k).fillCircle(mx, my, 40 + 40 * (1 - k));
    }
    // 돌진 예고: 돌진할 쪽 앞에 <<< (먼 쪽일수록 진하고 주황, 가까울수록 흐리고 노랑), 깜빡임
    if (!e.dead && e.pat === 'charge' && e.leap === 'crouch') {
      const d = e.chargeDir ?? e.dir, blink = 0.35 + 0.65 * Math.abs(Math.sin(this.time.now / 160));
      const front = d > 0 ? e.x + e.w + 30 : e.x - 30, cy = e.y + e.h * 0.6, hh = 30, ww = 22;
      const cols = [0xffd23a, 0xffaa2a, 0xff7a1a], alphas = [0.3, 0.6, 1];
      for (let i = 0; i < 3; i++) {
        const x = front + d * i * 36, tip = x + d * ww;
        this.combat.lineStyle(9, cols[i], alphas[i] * blink);
        this.combat.beginPath().moveTo(x, cy - hh).lineTo(tip, cy).lineTo(x, cy + hh).strokePath();
      }
    }
    const sc = e.h / GOLEM_ART_H;
    rig.c.setVisible(true).setPosition(e.x + e.w / 2, e.y + e.h + 1).setScale(sc * (e.dir > 0 ? -1 : 1), sc);
    golemPose(st).forEach((d, i) => {
      const im = rig!.parts[i];
      im.setOrigin(d.ox, d.oy).setPosition(d.x, d.y).setRotation(d.rot).setAlpha(d.alpha);
      if (flash > 0 && !e.dead) im.setTintFill(0xffffff);
      else if (st.mode === 'groggy') im.setTint(0x8090b0);
      else im.clearTint();
    });
  }

  /** 한 번만 줍는 물건 (그림이 없어서 흰 상자, 둥실둥실) */
  private pickG: Phaser.GameObjects.Graphics | null = null;
  private drawPickups() {
    if (!this.pickG || !this.pickG.active) this.pickG = this.add.graphics().setDepth(4.5);
    const g = this.pickG.clear(), s = this.deps.session;
    for (const o of mapPickups(s.save, s.world.mapId)) {
      const y = (o.y ?? GROUND_Y) - 6 - 3 * (1 + Math.sin(this.time.now / 250 + o.x));
      g.fillStyle(0xffffff, 0.95).fillRect(o.x - 10, y - 24, 20, 24);
      g.lineStyle(2, 0x3a3a3a, 1).strokeRect(o.x - 10, y - 24, 20, 24);
    }
    // 채집물 (임시 그림): 풀 = 푸른 덤불, 광석 = 회색 바위. 캔 뒤 다시 생기기 전엔 안 보임
    for (const o of s.world.gathers) {
      const n = GATHER_NODES[o.node];
      if (!n) continue;
      if (o.node === 'persimmon') {
        drawMapleTree(g, o.x, o.y, 0.78, { ripe: o.t === 0 });
        continue;
      }
      if (o.t > 0) continue;
      if (n.tool === 'herb') {
        g.fillStyle(0x2f6a3a).fillRect(o.x - 3, o.y - 18, 6, 18);
        g.fillStyle(n.color).fillCircle(o.x - 9, o.y - 20, 7).fillCircle(o.x + 9, o.y - 20, 7).fillCircle(o.x, o.y - 28, 7);
      } else {
        g.fillStyle(0x55595f).fillRect(o.x - 20, o.y - 22, 40, 22);
        g.fillStyle(n.color).fillRect(o.x - 15, o.y - 30, 30, 10).fillRect(o.x - 8, o.y - 16, 10, 8);
      }
    }
  }

  /**
   * 폭죽 (임시 그림): 설치 → 통이 부들부들 떨며 불똥 튐 → 발사(꼬리 불꽃) → 늘 같은 높이에서 터짐 (빛 알갱이가 퍼졌다가 떨어지며 사라짐)
   */
  private fwG: Phaser.GameObjects.Graphics | null = null;
  private drawFireworks() {
    if (!this.fwG || !this.fwG.active) this.fwG = this.add.graphics().setDepth(6);
    const g = this.fwG.clear(), F = FIREWORK, now = this.time.now / 1000;
    for (const f of this.deps.session.world.fireworks) {
      const seed = [...f.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
      const rnd = (i: number) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
      const cols = FIREWORK_COLORS, c1 = cols[seed % cols.length], c2 = cols[(seed >> 3) % cols.length];
      if (f.t < F.fuse) {
        // 통: 갈수록 더 세게 떨림
        const k = f.t / F.fuse, sx = Math.sin(now * 60) * (0.6 + 2.2 * k), x = f.x + sx;
        g.fillStyle(0x2a1a10).fillRect(x - 6, f.y - 22, 12, 22);
        g.fillStyle(0xd84a3a).fillRect(x - 5, f.y - 21, 10, 20);
        g.fillStyle(0xf0e0c0).fillRect(x - 5, f.y - 14, 10, 3);
        g.fillStyle(0x3a2a1a).fillRect(x - 1, f.y - 27, 2, 5);
        // 불똥: 심지 끝에서 튀어 오름
        for (let i = 0; i < 10; i++) {
          const ph = (now * 2.4 + rnd(i)) % 1, a = (rnd(i + 20) - 0.5) * 2.4;
          const px = x + Math.sin(a) * 26 * ph, py = f.y - 27 - Math.cos(a) * 22 * ph + 30 * ph * ph;
          g.fillStyle(ph < 0.5 ? 0xffe27a : 0xff8a2a, 1 - ph).fillRect(px - 1, py - 1, 2.5, 2.5);
        }
      } else if (f.t < F.fuse + F.rise) {
        // 발사: 위로 갈수록 느려짐, 꼬리 불꽃
        const k = (f.t - F.fuse) / F.rise, e = 1 - (1 - k) * (1 - k), y = f.y - 20 + (f.burstY - f.y + 20) * e;
        g.fillStyle(0xfff2b0).fillCircle(f.x, y, 3);
        for (let i = 1; i <= 8; i++) g.fillStyle(0xffb040, 0.7 - i * 0.08).fillCircle(f.x + Math.sin(now * 40 + i) * 1.5, y + i * 7, 2.6 - i * 0.22);
      } else {
        // 터짐: 두 겹 고리로 퍼지며 빛줄기를 남기고, 끝으로 갈수록 떨어지며 사라짐
        const k = (f.t - F.fuse - F.rise) / F.burst, e = 1 - Math.pow(1 - Math.min(1, k * 1.5), 3), fall = 50 * k * k, a = Math.max(0, 1 - k * k);
        if (k < 0.15) g.fillStyle(0xffffff, 0.9 * (1 - k / 0.15)).fillCircle(f.x, f.burstY, 40);
        for (let ring = 0; ring < 2; ring++) {
          const n = ring ? 20 : 32, r = (ring ? 85 : 150) * e, col = ring ? c2 : c1;
          for (let i = 0; i < n; i++) {
            const ang = (i / n) * Math.PI * 2 + rnd(ring * 50 + i) * 0.25;
            const cx2 = Math.cos(ang), sy2 = Math.sin(ang);
            const px = f.x + cx2 * r, py = f.burstY + sy2 * r + fall;
            const tw = 0.7 + 0.3 * Math.sin(now * 30 + i);
            // 빛줄기 (안쪽에서 바깥으로)
            g.lineStyle(2.5, col, a * 0.55).lineBetween(f.x + cx2 * r * 0.55, f.burstY + sy2 * r * 0.55 + fall * 0.6, px, py);
            g.fillStyle(col, a * tw).fillCircle(px, py, 4.5 * (1 - k * 0.4));
            g.fillStyle(0xffffff, a * tw * 0.9).fillCircle(px, py, 2);
          }
        }
      }
    }
  }

  /** 그림이 아직 없는 몬스터의 임시 그림 (왼쪽을 봄, 프레임 0 기본 · 1 이동 · 2 패턴 예고) */
  private makeTempMobs() {
    const make = (key: string, fw: number, fh: number, draw: (r: (x: number, y: number, w: number, h: number, c: string) => void, f: number) => void) => {
      const c = document.createElement('canvas');
      c.width = fw * 3; c.height = fh;
      const ctx = c.getContext('2d')!;
      for (let f = 0; f < 3; f++) draw((x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(f * fw + x, y, w, h); }, f);
      const tex = this.textures.addCanvas(key, c)!;
      for (let f = 0; f < 3; f++) tex.add(f, 0, f * fw, 0, fw, fh);
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    };
    // 경비기계A: 홀쭉한 몸 + 외눈 + 두 다리
    make('guard_a', 32, 36, (r, f) => {
      r(15, 0, 2, 5, '#9aa3ad'); r(14, 0, 4, 2, '#e0484a');
      r(7, 5, 18, 14, '#1d2128'); r(8, 6, 16, 12, '#6f7c8a'); r(8, 6, 16, 3, '#8d9aa8');
      r(9, 10, 8, 4, '#1d2128'); r(10, 11, 4, 2, f === 2 ? '#ffd0d0' : '#ff4a4a');
      r(9, 19, 14, 9, '#1d2128'); r(10, 20, 12, 7, '#56616e');
      const k = f === 1 ? 2 : 0;
      r(10 - k, 28, 4, 8, '#1d2128'); r(18 + k, 28, 4, 8, '#1d2128');
      r(11 - k, 28, 2, 7, '#8d9aa8'); r(19 + k, 28, 2, 7, '#8d9aa8');
    });
    // 들짐승 (영지 가도): 황소 머리·뿔 + 하이에나 몸(앞이 높고 뒤가 처진 등, 점무늬, 갈기). 2 = 돌진 예고 (머리 숙임, 붉은 눈)
    make('beast', 46, 30, (r, f) => {
      const ol = '#2a1c12', fur = '#9a7444', dark = '#6a4a28', spot = '#4a3218', horn = '#efe6cc';
      const hd = f === 2 ? 3 : 0;
      // 꼬리 (오른쪽 끝)
      r(41, 8, 4, 2, ol); r(43, 10, 2, 5, ol); r(42, 14, 3, 3, spot);
      // 몸: 앞(왼쪽)이 높고 뒤로 갈수록 낮아짐
      r(12, 5, 18, 15, ol); r(28, 8, 14, 12, ol);
      r(13, 6, 17, 13, fur); r(28, 9, 13, 10, fur);
      r(13, 6, 17, 3, dark);
      // 갈기
      r(14, 3, 10, 4, ol); r(15, 4, 8, 3, spot);
      // 점무늬
      r(18, 11, 3, 2, spot); r(24, 9, 2, 2, spot); r(31, 12, 3, 2, spot); r(36, 10, 2, 2, spot); r(27, 15, 2, 2, spot);
      // 머리 (황소): 넓은 얼굴 + 뿔 + 코
      r(2, 6 + hd, 13, 11, ol); r(3, 7 + hd, 11, 9, fur); r(3, 12 + hd, 5, 4, dark);
      r(1, 13 + hd, 3, 3, ol); r(2, 14 + hd, 1, 1, '#d08a7a');
      r(5, 9 + hd, 2, 2, f === 2 ? '#ff3a2a' : '#1a1008');
      r(1, 3 + hd, 4, 2, ol); r(0, 1 + hd, 2, 3, ol); r(1, 4 + hd, 3, 1, horn); r(0, 2 + hd, 1, 2, horn);
      r(10, 3 + hd, 4, 2, ol); r(12, 1 + hd, 2, 3, ol); r(10, 4 + hd, 3, 1, horn); r(12, 2 + hd, 1, 2, horn);
      // 다리 (앞다리 길고 뒷다리 짧음)
      const k = f === 1 ? 2 : 0;
      r(14 - k, 19, 4, 11, ol); r(15 - k, 19, 2, 10, dark);
      r(22 + k, 19, 4, 11, ol); r(23 + k, 19, 2, 10, dark);
      r(30 - k, 19, 4, 11, ol); r(31 - k, 19, 2, 10, dark);
      r(37 + k, 19, 4, 11, ol); r(38 + k, 19, 2, 10, dark);
    });
    // 경비기계B: 넓적한 몸 + 쌍눈 + 앞으로 내민 충각, 바퀴
    make('guard_b', 40, 40, (r, f) => {
      r(6, 6, 30, 22, '#1d1a14'); r(7, 7, 28, 20, '#a07a3a'); r(7, 7, 28, 4, '#c49a52');
      r(10, 12, 12, 5, '#1d1a14');
      const eye = f === 2 ? '#fff2a0' : '#ffb020';
      r(11, 13, 4, 3, eye); r(17, 13, 4, 3, eye);
      r(0, 18, 8, 5, '#1d1a14'); r(1, 19, 7, 3, '#c9ccd2');
      r(6, 28, 30, 6, '#1d1a14');
      const off = f === 1 ? 1 : 0;
      for (let i = 0; i < 3; i++) { r(8 + i * 10, 32, 8, 8, '#1d1a14'); r(10 + i * 10 - off, 34, 4, 4, '#6b6f78'); }
    });
  }

  /** 메인스토리 1장 상부 몬스터 임시 그림 (왼쪽을 봄, 2026-11-30): 독개구리·늪지 덩굴·광산 두더지·돌게·마나폰 */
  private makeTempMobs3() {
    const make = (key: string, fw: number, fh: number, draw: (r: (x: number, y: number, w: number, h: number, c: string) => void, f: number) => void) => {
      const c = document.createElement('canvas');
      c.width = fw * 3; c.height = fh;
      const ctx = c.getContext('2d')!;
      for (let f = 0; f < 3; f++) draw((x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(f * fw + x, y, w, h); }, f);
      const tex = this.textures.addCanvas(key, c)!;
      for (let f = 0; f < 3; f++) tex.add(f, 0, f * fw, 0, fw, fh);
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    };
    // 독개구리: 납작한 몸 + 큰 눈 + 독 반점
    make('swamp_frog', 32, 22, (r, f) => {
      const ol = '#142016', skin = '#5f9a3a', belly = '#c9d86a', spot = '#8a3ab0';
      const up = f === 1 ? 2 : 0;
      r(4, 8 - up, 24, 12, ol); r(5, 9 - up, 22, 10, skin); r(6, 15 - up, 14, 4, belly);
      r(6, 4 - up, 7, 6, ol); r(7, 5 - up, 5, 4, '#e8f0c0'); r(8, 6 - up, 2, 2, f === 2 ? '#ff3a2a' : '#111');
      r(16, 4 - up, 7, 6, ol); r(17, 5 - up, 5, 4, '#e8f0c0'); r(18, 6 - up, 2, 2, f === 2 ? '#ff3a2a' : '#111');
      r(14, 11 - up, 3, 2, spot); r(21, 13 - up, 3, 2, spot); r(9, 12 - up, 2, 2, spot);
      r(2, 18, 7, 4, ol); r(23, 18, 7, 4, ol); r(3, 19, 5, 2, skin); r(24, 19, 5, 2, skin);
    });
    // 늪지 덩굴: 땅에서 솟은 덩굴 줄기 + 꽃봉오리 입
    make('swamp_vine', 26, 40, (r, f) => {
      const ol = '#102010', stem = '#3e6e32', leaf = '#5a9a3e', mouth = '#b03a5a';
      const sw = f === 1 ? 1 : 0;
      r(10 + sw, 14, 6, 26, ol); r(11 + sw, 15, 4, 25, stem);
      r(3, 26, 9, 5, ol); r(4, 27, 7, 3, leaf); r(15, 20, 9, 5, ol); r(16, 21, 7, 3, leaf);
      r(5 + sw * 2, 2, 16, 14, ol); r(6 + sw * 2, 3, 14, 12, mouth);
      r(8 + sw * 2, 7, 10, f === 2 ? 6 : 3, '#2a0a14');
      r(9 + sw * 2, 7, 2, 2, '#f0e8d0'); r(15 + sw * 2, 7, 2, 2, '#f0e8d0');
    });
    // 코르버스 (1장, 2026-12-01): 검은 코트의 도적 두목, 어깨에 검은 기운, 오른손에 칼. 2 = 준비 자세 (낮추고 칼을 뒤로)
    // 몬스터 그림은 왼쪽을 봄 → 오른쪽 보고 그린 좌표를 뒤집어서
    make('corvus_x', 30, 50, (r0, f) => {
      const r = (x: number, y: number, w: number, h: number, c: string) => r0(30 - x - w, y, w, h, c);
      const ol = '#100a14', coat = '#3a2a3e', coat2 = '#2a1e2e', skin = '#d8b090', hair = '#5a4a4a', aura = '#7a3ab0', blade = '#c8c8d8';
      const d = f === 2 ? 4 : 0, st = f === 1 ? 1 : 0;
      // 검은 기운 (어깨 위)
      r(3, 10 + d, 6, 4, aura); r(20, 9 + d, 6, 5, aura); r(5, 7 + d, 3, 3, aura); r(22, 6 + d, 3, 3, aura);
      // 머리
      r(10, 2 + d, 11, 11, ol); r(11, 3 + d, 9, 9, skin); r(11, 3 + d, 9, 3, hair); r(11, 9 + d, 9, 3, hair);
      r(17, 6 + d, 2, 2, f === 2 ? '#ff3a6a' : '#2a0a2a');
      // 몸 (코트)
      r(8, 13 + d, 15, 20 - d, ol); r(9, 14 + d, 13, 18 - d, coat); r(9, 14 + d, 4, 18 - d, coat2);
      // 다리
      r(9 + st, 33, 5, 17, ol); r(17 - st, 33, 5, 17, ol); r(10 + st, 33, 3, 16, coat2); r(18 - st, 33, 3, 16, coat2);
      // 칼 (오른쪽 = 앞)
      if (f === 2) { r(1, 14, 10, 3, ol); r(1, 15, 9, 1, blade); }
      else { r(21, 20, 3, 5, ol); r(23, 8, 3, 16, ol); r(24, 9, 1, 14, blade); }
    });
    // 협곡 까마귀 (1장 하부): 검은 까마귀, 붉은 눈, 날갯짓 (몬스터 그림은 왼쪽을 봄)
    // 아래 18칸은 빈 자리: 땅에서 떠 있는 걷는 몹 (날지 않음)
    make('canyon_crow', 30, 40, (r, f) => {
      const ol = '#0a0810', body = '#2a2230', wing = '#3a2e44', beak = '#c8a040';
      r(9, 8, 14, 10, ol); r(10, 9, 12, 8, body);
      r(3, 5, 8, 7, ol); r(4, 6, 6, 5, body); r(0, 8, 4, 2, beak); r(5, 7, 2, 2, '#ff4040');
      if (f === 1) { r(12, 1, 10, 8, ol); r(13, 2, 8, 6, wing); } else { r(12, 14, 12, 6, ol); r(13, 15, 10, 4, wing); }
      r(22, 10, 7, 4, ol); r(23, 11, 5, 2, body);
      r(13, 18, 2, 4, beak); r(18, 18, 2, 4, beak);
    });
    // [???] (검사 1막): 검은 망령. 윤곽이 흐릿한 몸 + 흰 눈, 아래는 흩어짐
    make('shade', 28, 40, (r, f) => {
      const edge = '#3a2250', body = '#120a1c', eye = f === 2 ? '#ff4050' : '#e8e0ff';
      const w = f === 1 ? 1 : 0;
      r(8, 2, 12, 4, edge); r(5, 6, 18, 20, edge); r(9, 4, 10, 3, body); r(7, 7, 14, 18, body);
      r(8, 11, 4, 3, eye); r(16, 11, 4, 3, eye); r(11, 18, 6, 2, edge);
      r(2 - w, 16, 4, 8, edge); r(22 + w, 14, 4, 8, edge);
      for (let i = 0; i < 4; i++) r(6 + i * 5 + (i % 2 ? w : -w), 25, 3, 7 + ((i + f) % 3) * 3, i % 2 ? edge : body);
    });
    make('maple_boar', 44, 32, (r, f) => {
      const low = f === 2 ? 3 : 0, stride = f === 1 ? 3 : 0;
      r(10, 9 + low, 30, 16, '#4a2927'); r(13, 10 + low, 24, 11, '#98593e');
      r(5, 11 + low, 14, 15, '#71402f'); r(8, 6 + low, 6, 8, '#4a2927');
      r(1, 19 + low, 9, 6, '#ad705b'); r(4, 23 + low, 3, 4, '#ffe1ad'); r(10, 15 + low, 2, 2, '#ffc667');
      r(11 + stride, 24, 5, 8, '#4a2927'); r(31 - stride, 24, 5, 8, '#4a2927'); r(39, 10 + low, 4, 4, '#71402f');
    });
    make('maple_wisp', 28, 32, (r, f) => {
      const tip = f === 1 ? 3 : 0;
      r(4, 17, 20, 10, '#a53738'); r(7, 11, 16, 18, '#df5933'); r(11 + tip, 4, 7, 18, '#df5933');
      r(10, 15, 11, 12, '#ffab44'); r(12, 18, 3, 4, '#fff4ad'); r(17, 18, 2, 4, '#fff4ad');
      r(2, 12 + tip, 4, 5, '#ff963c'); r(22, 6 + tip, 3, 4, '#ff963c');
    });
    make('maple_wolf', 42, 28, (r, f) => {
      const low = f === 2 ? 2 : 0, stride = f === 1 ? 3 : 0;
      r(10, 8 + low, 24, 12, '#4a5568'); r(13, 10 + low, 18, 8, '#718096');
      r(3, 6 + low, 11, 10, '#4a5568'); r(4, 2 + low, 4, 5, '#2d3748'); r(0, 11 + low, 6, 4, '#a0aec0');
      r(5, 9 + low, 2, 2, '#90cdf4');
      r(11 + stride, 20, 4, 8, '#2d3748'); r(28 - stride, 20, 4, 8, '#2d3748');
      r(33, 9 + low, 7, 4, '#718096');
    });
    make('maple_jangseung', 26, 48, (r, f) => {
      const stride = f === 1 ? 3 : 0;
      r(4, 2, 18, 44, '#583833'); r(6, 6, 14, 35, '#a9724a'); r(8, 24, 3, 13, '#855739');
      r(2, 4, 22, 5, '#714634'); r(6, 12, 5, 3, '#ffcf7d'); r(15, 12, 5, 3, '#ffcf7d');
      r(11, 13, 4, 7, '#754b36'); r(7, 21, 12, 4, '#4e302f'); r(9, 21, 8, 2, '#eac79b');
      r(4 + stride, 43, 7, 5, '#583833'); r(15 - stride, 43, 7, 5, '#583833');
    });
    make('maple_tiger', 53, 34, (r, f) => {
      const low = f === 2 ? 3 : 0, stride = f === 1 ? 4 : 0;
      r(10, 9 + low, 33, 17, '#ce7438'); r(15, 22 + low, 24, 5, '#f5c478');
      r(2, 9 + low, 15, 15, '#e29140'); r(4, 5 + low, 5, 5, '#4a292e');
      r(1, 17 + low, 8, 6, '#f3c38a'); r(5, 13 + low, 3, 2, '#342328');
      for (const x of [13, 23, 33]) r(x, 9 + low, 4, 9, '#4a292e');
      r(11 + stride, 24, 5, 10, '#a15031'); r(34 - stride, 24, 5, 10, '#a15031');
      r(40, 15, 9, 5, '#d38140'); r(47, 8, 5, 10, '#4a292e');
    });
    make('maple_yacha', 32, 48, (r, f) => {
      const stride = f === 1 ? 2 : 0;
      r(5, 15, 24, 20, '#43313d'); r(9, 5, 14, 14, '#885668'); r(8, 1, 4, 8, '#ecbb7f');
      r(20, 0, 4, 8, '#ecbb7f'); r(11, 10, 4, 3, '#ffe26a'); r(16, 14, 6, 3, '#563046');
      r(7, 24, 20, 7, '#aa694b'); r(0, 20, 8, 5, '#a16c6f'); r(1, 6, 4, 15, '#ccb79b');
      r(7 + stride, 34, 7, 14, '#43313d'); r(18 - stride, 34, 7, 14, '#43313d');
    });
    make('jang_spar', 32, 48, (r, f) => {
      const low = f === 2 ? 4 : 0, stride = f === 1 ? 2 : 0;
      r(8, 6 + low, 20, 4, '#1b1b24'); r(14, 1 + low, 8, 7, '#1b1b24');
      r(13, 10 + low, 10, 8, '#c9987d'); r(8, 18 + low, 19, 18 - low, '#62606c');
      r(9, 28, 17, 4, '#30252a'); r(10 + stride, 36, 6, 12, '#292735'); r(20 - stride, 36, 6, 12, '#292735');
      r(5, 23 + low, 9, 5, '#44404a');
      if (f === 2) r(1, 27, 18, 2, '#d2c9bc');
      else r(3, 9, 2, 25, '#d2c9bc');
    });
    // 폭풍부리 그레이븐 (1장 중간 보스): 큰 변이 까마귀, 검은 기운. 2 = 날개 편 자세 (예고·하늘)
    make('graven', 60, 50, (r, f) => {
      const ol = '#08060c', body = '#241c2c', wing = '#34283e', aura = '#6a2a9a', beak = '#d8b048';
      if (f === 2) { r(16, 2, 40, 18, ol); r(17, 3, 38, 16, wing); r(20, 5, 30, 3, aura); }
      r(18, 16, 30, 24, ol); r(19, 17, 28, 22, body); r(24, 20, 18, 4, aura);
      r(6, 10, 18, 16, ol); r(7, 11, 16, 14, body); r(0, 16, 8, 4, ol); r(1, 17, 6, 2, beak); r(9, 14, 4, 3, '#ff3050');
      if (f !== 2) { r(30, 14, 22, 12, ol); r(31, 15, 20, 10, wing); }
      r(46, 22, 14, 8, ol); r(47, 23, 12, 6, body);
      const k = f === 1 ? 2 : 0;
      r(24 + k, 40, 3, 10, beak); r(36 - k, 40, 3, 10, beak); r(21 + k, 48, 8, 2, beak); r(33 - k, 48, 8, 2, beak);
    });
    // 광산 두더지: 둥근 몸 + 큰 앞발톱 + 헬멧 램프
    make('mine_mole', 34, 26, (r, f) => {
      const ol = '#1a120c', fur = '#6a4e3a', dark = '#4a3424', nose = '#e08a8a';
      r(6, 6, 24, 18, ol); r(7, 7, 22, 16, fur); r(7, 7, 22, 4, dark);
      r(2, 13, 7, 7, ol); r(3, 14, 5, 5, fur); r(1, 15, 2, 2, nose);
      r(8, 11, 2, 2, '#111');
      r(9, 2, 12, 6, ol); r(10, 3, 10, 4, '#c9a640'); r(8, 3, 3, 3, f === 2 ? '#fff6a0' : '#ffd84a');
      const k = f === 1 ? 2 : 0;
      r(2 - k, 21, 8, 4, ol); r(1 - k, 22, 3, 3, '#e8e0d0'); r(5 - k, 22, 2, 3, '#e8e0d0');
      r(22 + k, 22, 7, 4, ol);
    });
    // 돌게: 바위 등껍질 + 집게
    make('stone_crab', 40, 28, (r, f) => {
      const ol = '#1a1a1e', rock = '#7a7470', rock2 = '#9a948e', red = '#b0503a';
      r(8, 2, 26, 16, ol); r(9, 3, 24, 14, rock); r(11, 4, 8, 4, rock2); r(22, 7, 7, 4, rock2);
      r(10, 16, 22, 6, ol); r(11, 17, 20, 4, red);
      r(12, 14, 2, 3, ol); r(17, 14, 2, 3, ol); r(12, 13, 2, 2, f === 2 ? '#ff3a2a' : '#111'); r(17, 13, 2, 2, f === 2 ? '#ff3a2a' : '#111');
      const k = f === 1 ? 2 : 0;
      r(0, 12 - k, 9, 7, ol); r(1, 13 - k, 7, 5, red); r(0, 11 - k, 4, 2, ol);
      for (let i = 0; i < 3; i++) { r(13 + i * 6 + (i % 2 ? k : -k), 22, 2, 6, ol); }
    });
    // 마나폰: 통신 마도구 (네모난 기계 + 안테나 + 화면)
    make('manaphone', 30, 40, (r, f) => {
      const ol = '#141820', body = '#4a5a7a', body2 = '#6a7ea0', scr = f === 2 ? '#ff6a6a' : '#7ae0ff';
      r(14, 0, 2, 8, ol); r(13, 0, 4, 2, f === 1 ? '#ffe070' : '#7ae0ff');
      r(4, 7, 22, 26, ol); r(5, 8, 20, 24, body); r(5, 8, 20, 3, body2);
      r(8, 12, 14, 9, ol); r(9, 13, 12, 7, scr);
      for (let i = 0; i < 3; i++) r(8 + i * 5, 24, 3, 3, '#c9d0e0');
      const k = f === 1 ? 2 : 0;
      r(8 - k, 33, 4, 7, ol); r(18 + k, 33, 4, 7, ol);
    });
  }

  /** 공방 지하·골렘 임시 그림 (왼쪽을 봄) */
  private makeTempMobs2() {
    const make = (key: string, fw: number, fh: number, draw: (r: (x: number, y: number, w: number, h: number, c: string) => void, f: number) => void) => {
      const c = document.createElement('canvas');
      c.width = fw * 3; c.height = fh;
      const ctx = c.getContext('2d')!;
      for (let f = 0; f < 3; f++) draw((x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(f * fw + x, y, w, h); }, f);
      const tex = this.textures.addCanvas(key, c)!;
      for (let f = 0; f < 3; f++) tex.add(f, 0, f * fw, 0, fw, fh);
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    };
    // 경비기계C: 뚜벅이, 두꺼운 몸 + 큰 다리
    make('guard_c', 36, 42, (r, f) => {
      r(6, 2, 24, 20, '#15181d'); r(7, 3, 22, 18, '#4f6a5c'); r(7, 3, 22, 4, '#6f8f7c');
      r(8, 9, 10, 5, '#15181d'); r(9, 10, 8, 3, f === 2 ? '#d0ffd8' : '#5dff8a');
      r(9, 22, 18, 8, '#15181d'); r(10, 23, 16, 6, '#3b5046');
      const k = f === 1 ? 2 : 0;
      r(8 - k, 30, 8, 12, '#15181d'); r(20 + k, 30, 8, 12, '#15181d');
      r(9 - k, 31, 6, 10, '#6f8f7c'); r(21 + k, 31, 6, 10, '#6f8f7c');
    });
    // 엘린봇 2.0 (마법사 1막 보스, 2026-12-06 임시): 보라 훈련용 골렘, 가슴 마력 구슬
    make('elinbot', 40, 60, (r, f) => {
      const ol = '#17131f', body = '#6a5a9a', hi = '#9a88d0', k = f === 1 ? 2 : 0;
      r(10, 2, 20, 14, ol); r(11, 3, 18, 12, body); r(11, 3, 18, 3, hi);
      r(13, 8, 14, 4, ol); r(14, 9, 12, 2, f === 2 ? '#ffffff' : '#ffe066');
      r(4, 16, 32, 22, ol); r(5, 17, 30, 20, body); r(5, 17, 30, 4, hi);
      r(16, 23, 8, 8, ol); r(17, 24, 6, 6, '#c8b8ff');
      r(0, 18, 6, 18, ol); r(1, 19, 4, 16, hi); r(34, 18, 6, 18, ol); r(35, 19, 4, 16, hi);
      r(8, 38, 24, 6, ol); r(9, 39, 22, 4, '#4a3f6e');
      r(8 - k, 44, 9, 16, ol); r(23 + k, 44, 9, 16, ol);
      r(9 - k, 45, 7, 14, body); r(24 + k, 45, 7, 14, body);
    });
    // 꿀벌 (들꽃 양봉장, 2026-12-01 임시): 노랑·검정 줄무늬 몸 + 날개 + 침. 0·1 날갯짓. 몬스터 그림은 왼쪽을 봄
    // 열받은 꿀벌: 빨간 머리띠·찡그린 눈 / 성실한 꿀벌: 작은 밀짚모자
    const bee = (key: string, angry: boolean) => make(key, 24, 20, (r, f) => {
      const ol = '#1a1208', y = '#f0c030', k = '#2a1a08', wing = f === 1 ? 2 : 0;
      r(9, 1 + wing, 8, 6 - wing, ol); r(10, 2 + wing, 6, 4 - wing, '#e8f4ff');
      r(4, 7, 16, 10, ol); r(5, 8, 14, 8, y); r(10, 8, 2, 8, k); r(14, 8, 2, 8, k);
      r(19, 11, 4, 2, ol);
      r(1, 8, 7, 8, ol); r(2, 9, 5, 6, y); r(3, 11, 1, 1, k);
      if (angry) { r(1, 7, 7, 2, '#d02020'); r(2, 10, 2, 1, k); r(7, 8, 2, 1, '#d02020'); }
      else { r(0, 6, 9, 2, '#c8a050'); r(2, 3, 5, 3, '#e0c070'); }
      r(7, 17, 2, 2, ol); r(13, 17, 2, 2, ol);
    });
    bee('angry_bee', true);
    bee('worker_bee', false);
    // 경비기계D: 작은 비행 기계, 프로펠러
    make('guard_d', 24, 18, (r, f) => {
      const p = f === 1 ? 2 : 0;
      r(2 + p, 0, 20 - p * 2, 2, '#9aa3ad'); r(11, 2, 2, 3, '#15181d');
      r(4, 5, 16, 10, '#15181d'); r(5, 6, 14, 8, '#7a6aa8'); r(5, 6, 14, 2, '#9a8ac8');
      r(6, 9, 5, 3, f === 2 ? '#ffd0ff' : '#ff6ad8');
      r(8, 15, 2, 3, '#15181d'); r(14, 15, 2, 3, '#15181d');
    });
    // 허수아비 (훈련장): 짚 머리 + 모자, 가로 막대 팔, 나무 기둥. 안 움직임 (세 프레임 같음)
    make('dummy', 17, 32, r => {
      r(4, 0, 9, 2, '#3a2a1a'); r(2, 2, 13, 2, '#3a2a1a'); r(5, 1, 7, 1, '#6a4a2a');
      r(4, 4, 9, 7, '#2a1e10'); r(5, 4, 7, 6, '#e0c070'); r(6, 6, 1, 1, '#2a1e10'); r(10, 6, 1, 1, '#2a1e10'); r(7, 8, 3, 1, '#a07838');
      r(0, 12, 17, 3, '#2a1e10'); r(1, 13, 15, 1, '#8a6038');
      r(4, 11, 9, 9, '#2a1e10'); r(5, 12, 7, 7, '#b04838'); r(5, 15, 7, 1, '#e0c070');
      r(0, 15, 2, 2, '#e0c070'); r(15, 15, 2, 2, '#e0c070');
      r(7, 20, 3, 12, '#2a1e10'); r(8, 20, 1, 12, '#8a6038');
    });
    // 훈련 인형 (튜토리얼 · 훈련실, 2026-11-25 임시): 나무 마네킹 + 가슴의 마력 룬, 받침대 없이 두 다리로 걸음. 왼쪽을 봄
    make('training_doll', 20, 32, (r, f) => {
      const ol = '#2a1c10', wood = '#b88a52', dark = '#8a6234', rune = f === 2 ? '#e0f0ff' : '#6ab8ff';
      // 머리 (둥근 나무 + 외눈 룬)
      r(6, 0, 8, 7, ol); r(7, 1, 6, 5, wood); r(7, 1, 6, 1, '#d0a46a'); r(7, 3, 2, 2, rune);
      r(9, 7, 2, 2, ol);
      // 몸통 (가슴 룬, 묶은 띠)
      r(4, 9, 12, 11, ol); r(5, 10, 10, 9, wood); r(5, 15, 10, 1, dark); r(8, 11, 4, 3, rune);
      // 팔 (공격 준비면 앞으로)
      const arm = f === 2 ? -3 : 0;
      r(1 + arm, 10, 3, 8, ol); r(2 + arm, 11, 1, 6, dark); r(16, 10, 3, 8, ol); r(17, 11, 1, 6, dark);
      // 다리
      const k = f === 1 ? 2 : 0;
      r(6 - k, 20, 3, 12, ol); r(11 + k, 20, 3, 12, ol); r(7 - k, 20, 1, 11, dark); r(12 + k, 20, 1, 11, dark);
    });
    // 마법 골렘: 큰 돌 몸 + 가운데 마력 결정
    make('golem', 58, 88, (r, f) => {
      r(10, 0, 34, 24, '#1b1a20'); r(11, 1, 32, 22, '#6b6470'); r(11, 1, 32, 5, '#857d8a');
      r(13, 10, 9, 5, '#1b1a20'); r(14, 11, 7, 3, f === 2 ? '#e0f6ff' : '#6ec8ff');
      r(2, 24, 54, 38, '#1b1a20'); r(3, 25, 52, 36, '#5c5662'); r(3, 25, 52, 6, '#766f7c');
      r(22, 34, 14, 16, '#1b1a20'); r(24, 36, 10, 12, f === 2 ? '#c8f0ff' : '#4aa8ff');
      const arm = f === 2 ? -8 : 0;
      r(0, 28 + arm, 10, 30, '#1b1a20'); r(1, 29 + arm, 8, 28, '#6b6470');
      r(48, 28, 10, 30, '#1b1a20'); r(49, 29, 8, 28, '#6b6470');
      const k = f === 1 ? 3 : 0;
      r(8 - k, 62, 16, 26, '#1b1a20'); r(34 + k, 62, 16, 26, '#1b1a20');
      r(9 - k, 63, 14, 24, '#5c5662'); r(35 + k, 63, 14, 24, '#5c5662');
    });
  }

  /** 원소 슬라임용: 초록 슬라임을 밝은 회색으로 바꾼 텍스처 (색을 입히면 원소 색이 됨) */
  private makeGraySlime() {
    const src = this.textures.get('slime').getSourceImage() as HTMLImageElement;
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      const v = Math.min(255, l * 1.9);
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
    const tex = this.textures.addCanvas('slime_gray', c)!;
    for (let f = 0; f < 3; f++) tex.add(f, 0, f * 32, 0, 32, 32);
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get('slime').setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.textures.get('honey_slime').setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  /**
   * 마력 해방: 캐릭터 뒤에 마법진. 처음엔 반투명·조금 아래·작게 → 0.6초 동안 진해지며 살짝 위로 올라옴.
   * 해방 중에는 몸을 따라다니며 천천히 돌고 은은하게 숨 쉼, 끝나면 0.4초 동안 투명해지며 사라짐
   */
  private syncHaebangCircles() {
    const world = this.deps.session.world, d = VFX.magic_circle, now = this.time.now / 1000;
    for (const [id, im] of this.haebangCircles) {
      const p = world.players.get(id);
      if (p && p.buffT > 0) continue;
      this.haebangCircles.delete(id);
      this.tweens.killTweensOf(im);
      this.tweens.add({ targets: im, alpha: 0, duration: 400, onComplete: () => im.destroy() });
    }
    for (const p of world.players.values()) {
      if (p.buffT <= 0) continue;
      let im = this.haebangCircles.get(p.id);
      if (!im) {
        im = this.add.image(0, 0, vfxKey('magic_circle'), 0).setDepth(d.depth!).setTint(0xc8b8ff).setAlpha(0.2).setScale(d.scale * 0.85)
          .setData('rise', 18).setData('born', now);
        this.tweens.add({ targets: im, alpha: 0.95, duration: 600, ease: 'Quad.easeIn' });
        this.tweens.add({ targets: im, scale: d.scale, duration: 600, ease: 'Cubic.easeOut' });
        this.tweens.addCounter({ from: 18, to: 0, duration: 700, ease: 'Cubic.easeOut', onUpdate: tw => im!.setData('rise', tw.getValue()) });
        this.haebangCircles.set(p.id, im);
      }
      const age = now - (im.getData('born') as number);
      // 머리 위 (마법진 가운데가 머리 끝보다 60px 위), 천천히 돎 + 위아래로 살짝 떠다님
      im.setPosition(p.x + p.w / 2 - p.face * 4, p.y - 60 + (im.getData('rise') as number) + Math.sin(age * 2) * 2).setRotation(age * 0.35);
    }
  }

  /** 받아내는 중인 플레이어마다 방패 그림을 붙여 두고, 끝나면 뗌 */
  private syncGuardShields() {
    const world = this.deps.session.world;
    for (const [id, sps] of this.guardShields) {
      const p = world.players.get(id);
      if (p?.action?.guard) continue;
      for (const sp of sps) sp.destroy();
      this.guardShields.delete(id);
    }
    for (const p of world.players.values()) {
      if (!p.action?.guard) continue;
      let sps = this.guardShields.get(p.id);
      if (!sps) {
        const el = p.data.learned.heullyeo, tint = hex(el ? ELEMENTS[el].color : '#dddddd');
        sps = ['guard_shield', 'guard_shield_core'].map((name, i) => {
          const d = VFX[name];
          const sp = this.add.sprite(0, 0, vfxKey(name), 0).setDepth(d.depth ?? 5.5).setOrigin(d.origin![0] / d.frame, d.origin![1] / (d.frameH ?? d.frame));
          if (i === 0) sp.setTint(tint);
          sp.play(vfxKey(name));
          return sp;
        });
        this.guardShields.set(p.id, sps);
      }
      const s = VFX.guard_shield.scale;
      for (const sp of sps) sp.setPosition(p.x + p.w / 2, p.y + p.h / 2).setScale(s * (p.face < 0 ? -1 : 1), s);
    }
  }

  /** 그림 이펙트 재생 (끝나면 사라짐). owner 가 있으면 그 플레이어를 따라감 */
  private playVfx(f: Extract<Fx, { kind: 'anim' }>) {
    const d = VFX[f.anim];
    if (!d) return;
    const sc = d.scale * (f.scale ?? 1);
    const sp = this.add.sprite(f.x, f.y, vfxKey(f.anim), 0).setDepth(d.depth ?? 5.5).setScale(sc * (f.face < 0 ? -1 : 1), sc);
    // 위아래 뒤집으면 기준점도 같이 뒤집음 (그림 속 같은 점이 기준점에 오게)
    if (d.origin) { const fh = d.frameH ?? d.frame; sp.setOrigin(d.origin[0] / d.frame, (f.flipY ? fh - d.origin[1] : d.origin[1]) / fh); }
    if (f.color) sp.setTint(hex(f.color));
    if (f.flipY) sp.setFlipY(true);
    const follow = () => {
      const p = f.owner ? this.deps.session.world.players.get(f.owner) : undefined;
      if (p) sp.setPosition(p.x + p.w / 2 + (f.dx ?? 0) * f.face, p.y + p.h / 2 + (f.dy ?? 0));
      else if (!f.owner) sp.setPosition(f.x + (f.dx ?? 0) * f.face, f.y + (f.dy ?? 0));
    };
    follow();
    this.vfxSprites.push({ sp, follow });
    const remove = () => { sp.destroy(); this.vfxSprites = this.vfxSprites.filter(o => o.sp !== sp); };
    const key = vfxKey(f.anim);
    if (f.hold && d.parts?.in && d.parts.loop) {
      // 오래 있는 그림 (설치기): 생기는 칸 → hold 초 동안 반복 칸 → 사라지는 칸 재생 후 지움.
      // 사라지는 칸(out)이 없으면 남은 시간(life − hold) 동안 투명해지며 사라짐
      const out = d.parts.out;
      sp.play(key + ':in').chain(key + ':loop');
      this.time.delayedCall(f.hold * 1000, () => {
        if (!sp.active) return;
        if (out) {
          sp.chain();
          sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, remove);
          sp.play(key + ':out');
        } else {
          this.tweens.add({ targets: sp, alpha: 0, duration: Math.max(0.05, f.life - f.hold!) * 1000, onComplete: remove });
        }
      });
    } else {
      sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, remove);
      sp.play(key);
    }
    // 위층 (색 안 입힘): 같은 자리·같은 박자로 위에 겹침
    if (d.core) this.playVfx({ ...f, anim: d.core, color: undefined });
  }

  /** 후방 도약 화살: 플레이어 몸에서 서서히 나타남 → 잠깐 멈춤 → 점점 빨라지며 박힐 자리(발판·바닥)로 날아가 박힘 → 박힌 채 남았다가 서서히 사라짐 */
  private dropArrow(f: Extract<Fx, { kind: 'droparrow' }>) {
    const A = DOYAK.arrow, tint = f.color ? hex(f.color) : null, ang = Math.atan2(f.y - f.sy, f.x - f.sx), left = Math.cos(ang) < 0;
    const make = (name: string) => {
      const d = VFX[name], sc = A.len / d.len!;
      return [name, d.core!].map((n, i) => {
        const sp = this.add.sprite(f.x, f.y, vfxKey(n), 0).setDepth(5.5).setOrigin(d.origin![0] / d.frame, d.origin![1] / (d.frameH ?? d.frame))
          .setScale(sc * d.scale).setRotation(ang).setFlipY(left);
        if (i === 0 && tint !== null) sp.setTint(tint);
        return sp;
      });
    };
    const fly = make('arrow_big');
    fly.forEach(sp => sp.play(sp.texture.key).setPosition(f.sx, f.sy).setAlpha(0));
    this.tweens.add({ targets: fly, alpha: 1, duration: A.appear * 1000 });
    this.tweens.add({
      targets: fly, x: f.x, y: f.y, delay: (A.appear + A.hold) * 1000, duration: f.fly * 1000, ease: 'Quad.easeIn',
      onComplete: () => {
        fly.forEach(sp => sp.destroy());
        const stuck = make('arrow_still');
        this.tweens.add({ targets: stuck, alpha: 0, delay: A.stay * 1000, duration: A.fade * 1000, onComplete: () => stuck.forEach(sp => sp.destroy()) });
      },
    });
  }

  /** 날아가는 화살 하나: 촉 끝이 화살 위치, 날아가는 방향으로 돌림. 길이(len)에 맞춰 크기 조절. 원소 없으면 색 안 입힘 */
  /** 마력탄 그림 (색 층 + 흰 심). 화살 그림과 같은 목록(arrowSprites)으로 관리해서 사라지면 같이 지움. 기본 공격은 작게 */
  private drawManaOrb(o: { id: string; x: number; y: number; face: number; skill: string }, tint: number | null) {
    const d = VFX.mana_orb;
    let l = this.arrowSprites.get(o.id);
    if (!l) {
      l = ['mana_orb', d.core!].map((n, i) => {
        const sp = this.add.sprite(o.x, o.y, vfxKey(n), 0).setDepth(5.5);
        if (i === 0 && tint !== null) sp.setTint(tint);
        sp.play(vfxKey(n));
        return sp;
      });
      this.arrowSprites.set(o.id, l);
    }
    const sc = d.scale * (o.skill === 'basic' ? 0.8 : 1);
    l.forEach(sp => sp.setPosition(o.x, o.y).setScale(sc * (o.face < 0 ? -1 : 1), sc));
  }

  private drawArrow(o: { id: string; kind: string; x: number; y: number; ang: number; len?: number }, tint: number | null) {
    const name = o.kind === 'big' ? 'arrow_big' : 'arrow', d = VFX[name], chain = o.kind === 'chain', hd = VFX.harpoon;
    let l = this.arrowSprites.get(o.id);
    if (!l) {
      l = [name, d.core].filter((n): n is string => !!n).map((n, i) => {
        const sp = this.add.sprite(o.x, o.y, vfxKey(n), 0).setDepth(5.5).setOrigin(d.origin![0] / d.frame, d.origin![1] / (d.frameH ?? d.frame));
        if (i === 0 && tint !== null) sp.setTint(tint);
        sp.play(vfxKey(n));
        return sp;
      });
      // 사슬 화살: 끝에 작살 그림 (화살은 작살 뒤에 꽂힌 자루처럼)
      if (chain) {
        const hs = this.add.sprite(o.x, o.y, vfxKey('harpoon'), 0).setDepth(6.6).setOrigin(hd.origin![0] / hd.frame, hd.origin![1] / hd.frameH!);
        if (tint !== null) hs.setTint(tint);
        l.push(hs);
      }
      this.arrowSprites.set(o.id, l);
    }
    const sc = (o.len ?? d.len!) / d.len!, left = Math.cos(o.ang) < 0;
    // 작살이 있으면 화살 촉은 작살 뒤쪽 (작살 길이의 대략 4/5 뒤)
    const back = chain ? 15 * hd.scale : 0, ax = o.x - Math.cos(o.ang) * back, ay = o.y - Math.sin(o.ang) * back;
    l.forEach((sp, i) => {
      if (chain && i === l!.length - 1) sp.setPosition(o.x, o.y).setRotation(o.ang).setScale(hd.scale).setFlipY(left);
      else sp.setPosition(ax, ay).setRotation(o.ang).setScale(sc * d.scale).setFlipY(left);
    });
  }

  /** 검기·원 퍼짐·잔상 */
  private drawFx(dt: number) {
    for (const o of this.vfxSprites) o.follow();
    const g = this.fxG;
    g.clear();
    for (const o of this.fxList) {
      o.t += dt;
      const f = o.f, p = Math.min(1, o.t / f.life), al = 1 - p;
      if (f.kind === 'arc') {
        const lo = Math.min(f.a0, f.a1), hi = Math.max(f.a0, f.a1);
        // 왼쪽을 볼 때는 좌우 반전
        const s0 = f.face > 0 ? lo : Math.PI - hi, s1 = f.face > 0 ? hi : Math.PI - lo;
        g.lineStyle(f.w * (1 - p * 0.5), hex(f.color), al).beginPath().arc(f.x, f.y, f.r, s0, s1).strokePath();
        g.lineStyle(2, 0xffffff, al).beginPath().arc(f.x, f.y, f.r - 3, s0, s1).strokePath();
      } else if (f.kind === 'line') {
        g.lineStyle(f.w, hex(f.color), al).lineBetween(f.x1, f.y1, f.x2, f.y2);
      } else if (f.kind === 'streak') {
        // 화살이 날아가는 동안은 깃 끝까지 선을 늘림 (사라지기 시작 안 함). 맞히거나 화살이 없어지면 멈추고 서서히 사라짐
        if (f.proj) {
          const a = this.deps.session.world.projectiles.find(q => q.id === f.proj);
          if (a && !a.dead && a.hit.size === 0) {
            const tail = a.len ?? 40;
            const tx = a.x - Math.cos(a.ang) * tail, ty = a.y - Math.sin(a.ang) * tail;
            // 깃 끝이 아직 쏜 자리 뒤에 있으면 선 없음
            if ((tx - f.x1) * Math.cos(a.ang) + (ty - f.y1) * Math.sin(a.ang) > 0) { f.x2 = tx; f.y2 = ty; }
            o.t = 0;
          } else f.proj = undefined;
        }
        const q = Math.min(1, o.t / f.life), qa = 1 - q, a2 = qa * qa;
        if (f.x2 !== f.x1 || f.y2 !== f.y1) {
          g.lineStyle(f.w * (1 - q * 0.8), hex(f.color), a2 * 0.8).lineBetween(f.x1, f.y1, f.x2, f.y2);
          g.lineStyle(Math.max(1, f.w * 0.35 * (1 - q)), 0xffffff, a2 * qa).lineBetween(f.x1, f.y1, f.x2, f.y2);
        }
      } else if (f.kind === 'charge') {
        // 큰 원이 가운데로 줄어듦 (점점 또렷해짐), 끝나면 사라짐
        const r = f.r0 + (f.r1 - f.r0) * p, a = 0.35 + 0.55 * p;
        g.lineStyle(5, hex(f.color), a).strokeCircle(f.x, f.y, r);
        g.lineStyle(2, 0xffffff, a * 0.8).strokeCircle(f.x, f.y, Math.max(1, r - 4));
      } else if (f.kind === 'ring') {
        g.lineStyle(5, hex(f.color), al).strokeCircle(f.x, f.y, f.r0 + (f.r1 - f.r0) * p);
      } else if (f.kind === 'ghost') {
        g.fillStyle(hex(f.color), 0.45 * al).fillRect(f.x, f.y + 8, f.w, f.h - 8);
      } else if (f.kind === 'cross') {
        // 일륜십자섬: 가로·세로 두 줄기 잔상 (가늘어지며 사라짐)
        const thin = 1 - p * 0.6;
        for (const s of [f.wide, f.tall]) {
          const flat = s.w >= s.h, w = flat ? s.w : s.w * thin, h = flat ? s.h * thin : s.h;
          g.fillStyle(hex(f.color), 0.35 * al).fillEllipse(f.x, f.y, w, h);
          g.fillStyle(0xffffff, 0.85 * al).fillEllipse(f.x, f.y, flat ? w : w * 0.25, flat ? h * 0.2 : h);
        }
      } else if (f.kind === 'pillar') {
        // 원소 기둥: 아래에서 솟아오름
        const hh = f.h * Math.min(1, o.t / 0.1), pa = p < 0.6 ? 0.9 : (1 - p) / 0.4 * 0.9;
        g.fillStyle(hex(f.color), pa).fillRect(f.x - f.w / 2, f.by - hh, f.w, hh);
        g.fillStyle(0xffffff, pa * 0.53).fillRect(f.x - f.w / 6, f.by - hh, f.w / 3, hh);
      } else if (f.kind === 'flame') {
        // 원소 파도 한 칸: 뾰족한 불길 4개
        const grow = Math.min(1, o.t / 0.08);
        g.fillStyle(hex(f.color), al);
        for (let i = 0; i < 4; i++) {
          const bx = f.x + i * f.w / 4, hh = f.h * grow * (0.6 + 0.4 * Math.abs(Math.sin(i * 1.7 + o.t * 20)));
          g.fillTriangle(bx, f.y, bx + f.w / 8, f.y - hh, bx + f.w / 4, f.y);
        }
      } else if (f.kind === 'zone') {
        g.fillStyle(hex(f.color), 0.18 * al).fillRect(f.x, 0, f.w, GROUND_Y);
      }
    }
    this.fxList = this.fxList.filter(o => o.t < o.f.life);
  }

  private updateFloats(dt: number) {
    for (const f of this.floats) {
      f.age += dt;
      f.t.y += f.vy * dt;
      if (f.pop > 1) {
        f.vy *= Math.pow(0.08, dt);
        const k = Math.min(1, f.age / 0.09);
        f.t.setScale(f.pop + (1 - f.pop) * k);
      }
      f.t.setAlpha(f.age > f.life * 0.6 ? 1 - (f.age - f.life * 0.6) / (f.life * 0.4) : 1);
    }
    this.floats = this.floats.filter(f => { if (f.age < f.life) return true; f.t.destroy(); return false; });
  }

  private showBubble(x: number, y: number, s: string) {
    if (this.bubble.text !== s) this.bubble.setText(s);
    this.bubble.setPosition(x, y).setVisible(true);
  }

  private drawBackground(pal: ReturnType<typeof palette>) {
    const g = this.bg, W = this.viewW, H = VIEW_H, camX = this.camX;
    g.clear();
    // 배경 색만 쓰는 맵 (공방 지하 · 미지의 공간 등)
    const m = this.deps.session.world.map;
    const solid = m.bgColor;
    if (solid !== undefined) {
      g.fillStyle(solid).fillRect(0, 0, W, H);
      if (m.haze) {
        // 미지의 공간: 희뿌연 안개 (보석 뒤 역광은 맵 그림 쪽, buildMap 의 gem)
        const t = this.time.now * 0.001;
        for (let i = 0; i < 6; i++) {
          const fx = ((i * 340 + t * (12 + i * 3) - camX * 0.4) % (W + 400) + (W + 400)) % (W + 400) - 200;
          g.fillStyle(0xf2f4f8, 0.16).fillEllipse(fx, H - 70 - (i % 3) * 45, 360, 110);
        }
      }
      return;
    }
    g.fillGradientStyle(pal.top, pal.top, pal.mid, pal.mid, 1).fillRect(0, 0, W, H * 0.6);
    g.fillGradientStyle(pal.mid, pal.mid, pal.bot, pal.bot, 1).fillRect(0, H * 0.6, W, H * 0.4);
    if (pal.stars > 0.02) {
      g.fillStyle(0xffffff, pal.stars);
      for (const s of STARS) {
        const x = (((s.x - camX * 0.05) % 2600) + 2600) % 2600;
        if (x < W) g.fillRect(x, s.y, s.s, s.s);
      }
    }
    g.fillStyle(pal.orb).fillCircle(W - 140, pal.orbY, pal.phase === 2 ? 30 : 38);
    const px = camX * 0.25;
    for (let i = -1; i < 8; i++) {
      const bx = i * 520 - (px % 520);
      if (bx > W + 40) break;
      g.fillStyle(pal.castle)
        .fillRect(bx + 40, 250, 200, 220).fillRect(bx + 80, 170, 50, 300).fillRect(bx + 180, 200, 40, 270)
        .fillTriangle(bx + 70, 170, bx + 105, 110, bx + 140, 170)
        .fillTriangle(bx + 172, 200, bx + 200, 150, bx + 228, 200);
      if (pal.win > 0.02) {
        g.fillStyle(0xffdc78, pal.win);
        for (let wy = 0; wy < 4; wy++) for (let wx = 0; wx < 4; wx++) if ((wx + wy + i) % 3) g.fillRect(bx + 60 + wx * 40, 280 + wy * 38, 8, 12);
      }
    }
    const hx = camX * 0.5;
    g.fillStyle(pal.hill).beginPath().moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, 400 + Math.sin((x + hx) / 140) * 25);
    g.lineTo(W + 20, H).closePath().fillPath();
  }

  private drawPortals() {
    const g = this.fx, t = this.time.now / 1000;
    this.floorCircle?.setRotation(t * 0.35);
    g.clear();
    for (const p of mapPortals(this.deps.session.save, this.deps.session.world.mapId, this.deps.session.world.cleared)) {
      const py = (p.y ?? GROUND_Y) - 48;
      // 닫힌 포탈은 흐린 회색
      const [fill, line, a] = p.closed ? [0x9a9aa8, 0xb8b8c4, 0.45] : [0xa078ff, 0xbea0ff, 1];
      g.fillStyle(fill, 0.25 * a).fillEllipse(p.x, py, 48, 88);
      for (let i = 0; i < 3; i++) {
        g.lineStyle(4, line, (0.8 - i * 0.2) * a);
        g.strokeEllipse(p.x, py, (26 - i * 6 + Math.sin(t * 4 + i) * 2) * 2, (46 - i * 8) * 2);
      }
    }
  }
}
