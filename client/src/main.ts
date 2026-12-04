import Phaser from 'phaser';
import './style.css';
import { LocalStore, migrateToSlots, slotKey } from '@shared/store/Store';
import { CHAR_SLOTS } from '@shared/data/account';
import { LocalSession } from './session/LocalSession';
import { Input } from './input/Input';
import { Hud, type UiMode } from './hud/Hud';
import { GameScene, VIEW_H } from './scenes/GameScene';
import { DialogHost } from './ui/Dialog';
import { playShellGame } from './ui/ShellGame';
import { showGameResult } from './ui/GameResult';
import { SHELL_LOSE_DMG } from '@shared/data/minigames';
import { NpcDialog } from './ui/NpcDialog';
import { CharWindow } from './ui/CharWindow';
import { InventoryWindow } from './ui/InventoryWindow';
import { EquipWindow } from './ui/EquipWindow';
import { CraftWindow } from './ui/CraftWindow';
import { QuestWindow } from './ui/QuestWindow';
import { BossWindow } from './ui/BossWindow';
import { SkillWindow } from './ui/SkillWindow';
import { showSelectScreen } from './ui/SelectScreen';
import { pickTalk } from '@shared/rules/story';
import { MAPS } from '@shared/data/maps';
import { setupMobileGate } from './ui/MobileGate';
import { showLoading } from './ui/Loading';
import { NoticeWindow } from './ui/NoticeWindow';
import { MapWindow } from './ui/MapWindow';
import { MountWindow } from './ui/MountWindow';
import { GrowthWindow } from './ui/GrowthWindow';
import { CodexWindow } from './ui/CodexWindow';
import { AchieveWindow } from './ui/AchieveWindow';
import { BeautyWindow } from './ui/BeautyWindow';
import { StorageWindow } from './ui/StorageWindow';
import { canvasRect, setFullWindowStage, stageRect, viewWidth } from './ui/stage';
import { ItemTip } from './ui/ItemTip';
import { wornIds } from '@shared/rules/inventory';

const params = new URLSearchParams(location.search);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
// ?ui=pc / ?ui=mobile 로 강제 가능 (PC에서 모바일 화면 확인용)
const uiMode: UiMode = params.get('ui') === 'mobile' ? 'mobile' : params.get('ui') === 'pc' ? 'pc' : isTouch ? 'mobile' : 'pc';

/** NPC 창(대화·상점·대장간 등) 배율: 게임 화면 높이 720 에서 1배, 더 크면 그만큼 키움 (작은 화면은 1배 그대로) */
const UI_BASE_H = 720;

/** 게임 화면(HUD·창) 자리를 CSS 변수로: --gx·--gy 왼쪽 위, --gw·--gh 크기, --ui NPC 창 배율 */
function stageVars() {
  const r = stageRect(), st = document.documentElement.style;
  // 모바일은 자리·크기를 CSS 가 직접 (창 전체, 전체화면·주소창 때문에 창 크기가 바뀌어도 바로 따라감). style.css 의 html.mobile
  if (uiMode !== 'mobile') {
    st.setProperty('--gw', `${r.w}px`);
    st.setProperty('--gh', `${r.h}px`);
    st.setProperty('--gx', `${r.x}px`);
    st.setProperty('--gy', `${r.y}px`);
  }
  st.setProperty('--ui', String(Math.max(1, r.h / UI_BASE_H)));
}
/**
 * 캔버스 픽셀 크기를 실제 화면 픽셀(CSS 크기 × devicePixelRatio)과 똑같이 맞춘다.
 * 브라우저가 캔버스를 늘리거나 줄이지 않으므로 게임 안 글자가 뭉개지지 않는다.
 * zoom = 월드 1px 이 화면 몇 픽셀인지 (예: 1366×768 노트북 ≈ 1.24)
 */
function canvasLayout() {
  const vw = viewWidth();
  const cssH = canvasRect().h;
  const zoom = (cssH * Math.min(devicePixelRatio || 1, 3)) / VIEW_H;
  return { width: Math.round(vw * zoom), height: Math.round(VIEW_H * zoom), zoom };
}

async function boot() {
  setFullWindowStage(uiMode === 'mobile');
  document.documentElement.classList.toggle('mobile', uiMode === 'mobile');
  stageVars();
  // 모바일: 가로 + 전체화면 안내 (가로 안내와 같은 기준 = 손가락 터치 기기)
  setupMobileGate(matchMedia('(pointer: coarse)').matches);
  // 폰트가 늦게 뜨면 Phaser 글자가 기본 폰트로 그려지므로 먼저 불러온다
  await Promise.race([
    Promise.all([
      document.fonts.load('500 16px Pretendard'),
      document.fonts.load('300 16px Pretendard'),
      document.fonts.load('700 16px Esamanru'),
    ]),
    new Promise(r => setTimeout(r, 2500)),
  ]).catch(() => {});

  // 예전 저장(캐릭터 하나)은 1번 슬롯으로. ?reset 이면 모든 슬롯을 지움
  await migrateToSlots();
  if (params.has('reset')) for (let i = 0; i < CHAR_SLOTS; i++) await new LocalStore(slotKey(i)).clear();
  // 캐릭터 선택 화면 → 고른 캐릭터로 시작 (진행 상황은 슬롯마다 따로 저장)
  const { store, save } = await showSelectScreen();
  await store.save(save);
  const loading = showLoading();

  const session = new LocalSession(save, store);
  if (import.meta.env.DEV) Object.assign(window, { __session: session });
  const input = new Input();
  const hud = new Hud(input, uiMode);
  const dialogs = new DialogHost();
  dialogs.onChange(open => { input.blocked = open; });
  const npcDialog = new NpcDialog(dialogs, session, hud);
  ItemTip.worn = () => wornIds(session.save); ItemTip.level = () => session.save.level;
  const equipWindow = new EquipWindow(session, hud);
  const invWindow = new InventoryWindow(session, hud, equipWindow, dialogs);
  hud.onUpdate.push(() => { invWindow.update(); equipWindow.update(); });
  const craftWindow = new CraftWindow(session, hud);
  hud.onUpdate.push(() => craftWindow.update());
  npcDialog.onCraft = () => craftWindow.open();
  const questWindow = new QuestWindow(session, hud);
  const skillWindow = new SkillWindow(session, hud);
  hud.onUpdate.push(() => skillWindow.update());
  hud.onUpdate.push(() => questWindow.update());
  const bossWindow = new BossWindow(session);
  hud.onUpdate.push(() => bossWindow.update());
  const charWindow = new CharWindow(session, hud);
  const codexWindow = new CodexWindow(session);
  const achieveWindow = new AchieveWindow(session, hud);
  const storageWindow = new StorageWindow(session, hud);
  const beautyWindow = new BeautyWindow(session, hud);
  const noticeWindow = new NoticeWindow();
  const mountWindow = new MountWindow(session);
  const mapWindow = new MapWindow(session);
  const growthWindow = new GrowthWindow(session, hud);
  // 학교 앞 브람 야바위: 이기면 VICTORY, 지면 LOSE + HP 깎이고 튕겨 나감
  npcDialog.onBeauty = () => beautyWindow.open();
  npcDialog.onShellGame = () => void playShellGame(dialogs).then(win => {
    showGameResult(win);
    if (!win) session.world.penalty(session.me(), SHELL_LOSE_DMG);
  });
  hud.onUpdate.push(() => growthWindow.update());
  hud.onUpdate.push(() => codexWindow.update(), () => achieveWindow.update(), () => storageWindow.update(), () => beautyWindow.update());
  hud.onUpdate.push(() => charWindow.update(), () => mountWindow.update(), () => mapWindow.update());
  // 메뉴가 아닌 NPC 창(대화·상점·대장장이·창고)은 맵이 바뀌면 자동으로 닫힘
  let lastMap = session.world.mapId;
  // 맵을 옮기면 NPC 창을 닫음. 같은 자리의 다른 맵으로 바뀐 것(becomes, 예: 공방 지하 시험 → 끝난 지하)은 그대로 둠
  // (2026-11-30: 지하 동급생 대사 중 mg10 보고로 맵이 바뀌어 대화가 닫혀서 mg11 을 못 받던 버그)
  hud.onUpdate.push(() => {
    const m = session.world.mapId;
    if (m === lastMap) return;
    const swapped = MAPS[lastMap]?.becomes?.to === m;
    lastMap = m;
    // 컷신의 장면 전환은 창을 닫지 않음 (이어지는 컷신 대화가 닫히면 효과가 빠짐)
    if (swapped || session.cinematic) return;
    dialogs.close(); storageWindow.close(); beautyWindow.close();
  });
  hud.onRevive = () => session.revive();
  hud.onQuestPin = id => { const r = session.act({ type: 'questPin', id }); if (!r.ok && r.msg) hud.toast(r.msg); };
  // 교수님: 이야기 대사(보고 등)가 있으면 그 대화, 아니면 교수님 메뉴
  const profTalk = () => (pickTalk(session.save, 'prof', session.nowMs())?.talk ?? -1) >= 0;
  const openNpc = (id: string) => (id === 'storage' ? storageWindow.open() : id === 'shop' ? ((pickTalk(session.save, 'shop', session.nowMs())?.talk ?? -1) >= 0 ? npcDialog.openTalk('shop') : npcDialog.openShop()) : id === 'smith' ? ((pickTalk(session.save, 'smith', session.nowMs())?.talk ?? -1) >= 0 ? npcDialog.openTalk('smith') : npcDialog.openSmith()) : id === 'prof' ? (profTalk() ? npcDialog.openTalk('prof') : npcDialog.openProfessor()) : npcDialog.openTalk(id));
  if (import.meta.env.DEV) Object.assign(window, { __npc: openNpc });

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };
  // 컷신 시작: 열려 있는 창을 다 닫고, 대화창은 끝까지 넘겨야만 닫히게
  const cinematic = (on: boolean) => {
    if (on) {
      dialogs.close();
      for (const w of [charWindow, equipWindow, invWindow, craftWindow, questWindow, skillWindow, storageWindow, beautyWindow, codexWindow, achieveWindow, noticeWindow, mountWindow, mapWindow, growthWindow]) w.close();
    }
    dialogs.sticky = on;
    document.body.classList.toggle('in-cut', on);
  };
  hud.onMenu = id => {
    if (id === 'full') toggleFullscreen();
    else if (session.cinematic) return;
    else if (id === 'char') charWindow.toggle();
    else if (id === 'inv') invWindow.toggle();
    else if (id === 'equip') equipWindow.toggle();
    else if (id === 'quest') questWindow.toggle();
    else if (id === 'skill') skillWindow.toggle();
    else if (id === 'boss') bossWindow.toggle();
    else if (id === 'map') mapWindow.toggle();
    else if (id === 'notice') noticeWindow.toggle();
    else if (id === 'home') { if (!session.returnHome()) hud.toast(session.world.map.sealed ?? '이미 학교에 있어'); }
    // 메뉴(Esc): 오른쪽으로 버튼을 펼침 / 접음
    else hud.toggleMore();
  };
  hud.onMore = id => {
    if (session.cinematic) return;
    if (id === 'settings') npcDialog.openSettings();
    else if (id === 'craft') craftWindow.open();
    else if (id === 'codex') codexWindow.toggle();
    else if (id === 'achieve') achieveWindow.toggle();
    else if (id === 'mount') mountWindow.toggle();
    else if (id === 'growth') growthWindow.toggle();
    else if (id === 'test') npcDialog.openTest();
    // 캐릭터 선택: 저장하고 처음 화면으로
    else void store.save(session.save).then(() => location.reload());
  };
  input.onHotkey = code => {
    if (session.cinematic) return;
    if (code === 'KeyC') hud.onMenu('char');
    if (code === 'KeyI') hud.onMenu('inv');
    if (code === 'KeyU') hud.onMenu('equip');
    if (code === 'KeyJ') craftWindow.toggle();
    if (code === 'KeyK') hud.onMenu('skill');
    if (code === 'KeyM') hud.onMenu('map');
    if (code === 'Escape') { if (hud.moreOpen) hud.toggleMore(false); else if (charWindow.isOpen) charWindow.close(); else if (equipWindow.isOpen) equipWindow.close(); else if (invWindow.isOpen) invWindow.close(); else if (craftWindow.isOpen) craftWindow.close(); else if (questWindow.isOpen) questWindow.close(); else if (skillWindow.isOpen) skillWindow.close(); else if (bossWindow.isOpen) bossWindow.close(); else if (storageWindow.isOpen) storageWindow.close(); else if (beautyWindow.isOpen) beautyWindow.close(); else if (codexWindow.isOpen) codexWindow.close(); else if (achieveWindow.isOpen) achieveWindow.close(); else if (noticeWindow.isOpen) noticeWindow.close(); else if (mountWindow.isOpen) mountWindow.close(); else if (mapWindow.isOpen) mapWindow.close(); else if (growthWindow.isOpen) growthWindow.close(); else hud.onMenu('menu'); }
  };

  const layout = canvasLayout();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#000000',
    width: layout.width,
    height: layout.height,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, roundPixels: false },
    input: { keyboard: false, mouse: true, touch: true },
    banner: false,
  });
  if (import.meta.env.DEV) Object.assign(window, { __game: game, __session: session, __openNpc: openNpc });
  game.scene.add('game', GameScene, true, { loading, session, input, hud, isTouch, openNpc, talk: (npc: string) => npcDialog.openTalk(npc), cinematic, notice: (text: string) => npcDialog.notice(text), minigame: () => playShellGame(dialogs), confirm: (text: string, yes: () => void) => npcDialog.confirm(text, yes), choosePortal: (opts: { label: string; go: () => void }[]) => npcDialog.choose(opts), chooseBoss: (boss: string, text?: string) => npcDialog.openDifficulty(boss, text) });
  // 대사 안의 컷신 → 게임 화면에서 재생
  npcDialog.onCutscene = id => (game.scene.getScene('game') as GameScene).playCutscene(id);
  if (import.meta.env.DEV) Object.assign(window, { __cutscene: (id: string) => (game.scene.getScene('game') as GameScene).playCutscene(id) });

  // 창 크기·전체화면·화면 회전이 바뀌면 캔버스를 새 크기에 다시 맞춘다.
  // 브라우저마다 새 크기가 늦게 잡히는 경우가 있어서 조금 뒤에 한 번 더 맞춘다.
  const fit = () => {
    stageVars();
    const l = canvasLayout();
    if (game.scale.width !== l.width || game.scale.height !== l.height) game.scale.setGameSize(l.width, l.height);
    game.scale.getParentBounds();
    game.scale.refresh();
  };
  let refitTimer = 0;
  const refit = () => {
    fit();
    requestAnimationFrame(fit);
    clearTimeout(refitTimer);
    refitTimer = window.setTimeout(fit, 300);
  };
  addEventListener('resize', refit);
  document.addEventListener('fullscreenchange', refit);
  visualViewport?.addEventListener('resize', refit);
}

void boot();
