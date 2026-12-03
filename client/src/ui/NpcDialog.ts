// NPC 대화창: 교수님(스킬 배우기 · 수업 · 퀘스트), 매점 모리(물약·주문서 구매), 대화 NPC(대사 + 선택지).
// 버튼은 session.act() 로 행동을 요청만 하고, 결과를 다시 그린다.
import { CLASSES, SKILLS, SLOT_KEYS, MAX_SKILL_LEVEL, classSkillIds, unlockLevel } from '@shared/data/classes';
import { ELEMENTS, type Element } from '@shared/data/elements';
import { COIN_SHOP, GRADES, ITEMS, NPC_SHOPS, SHOP_ITEMS, itemGrade, sellPrice } from '@shared/data/items';
import { GATHER } from '@shared/data/gather';
import { MOUNTS, MOUNT_SHOP } from '@shared/data/mounts';
import { countItem, isWorn } from '@shared/rules/inventory';
import { questTitle } from '@shared/data/quests';
import { settings, setSettings } from '../settings';
import { CRAFT, RECIPES, REPAIR_INGOT, SMITH_SHOP, enhanceIngot, recipeDef } from '@shared/data/craft';
import { craftStatus } from '@shared/rules/craft';
import { profQuests, questProgressText, questState } from '@shared/rules/quests';
import { CLASSMATE, TALK_NPCS, resolveWho, type DialogueStep } from '@shared/data/npcs';
import type { ClassId } from '@shared/data/classes';
import { checkCond, pickTalk } from '@shared/rules/story';
import { BOSSES, DIFFICULTIES, DIFFICULTY_ORDER, bossDef } from '@shared/data/bosses';
import { PHASES, PHASE_MS, timeInfo } from '@shared/sim/clock';
import { canAttend, learnable, learned, nextLocked, skillKeyOf, skillLevel, type ActionResult, type MenuAction } from '@shared/rules/progress';
import type { Session } from '../session/LocalSession';
import { growthOpen } from '@shared/rules/growth';
import type { Hud } from '../hud/Hud';
import { DialogHost, el, esc } from './Dialog';
import { decorateGear, itemIcon } from './icons';
import { ENHANCE, ENHANCE_MAX, ENHANCE_PROTECT, OPT_MAX_TIER, OPT_UP_COST, REROLL_COST, repairCost } from '@shared/data/gear';
import { baseBonus, optionValue } from '@shared/rules/gear';
import { bonusLine, itemDef, type BonusId } from '@shared/data/items';
import type { BagEntry } from '@shared/rules/inventory';
import teacherMagic from '../../../assets/img/portrait/teacher_magic.png';
import teacherBow from '../../../assets/img/portrait/teacher_bow.png';
import moriPortrait from '../../../assets/temp/mori_portrait.png';
import smithPortrait from '../../../assets/img/portrait/blacksmith_school.png';
import choirKidPortrait from '../../../assets/img/portrait/choir_kid.png';
import gathererPortrait from '../../../assets/img/portrait/rabbit_gatherer.png';
import mashaPortrait from '../../../assets/img/portrait/masha.png';
import sebastianPortrait from '../../../assets/img/portrait/sebastian_nautral.png';
import smithDaughterPortrait from '../../../assets/img/portrait/blacksmith_daughter.png';
import fumbletonPortrait from '../../../assets/img/portrait/fumbleton.png';
import pamalPortrait from '../../../assets/img/portrait/pamal.png';
import noxPortrait from '../../../assets/img/portrait/nox.png';
import liamPortrait from '../../../assets/img/portrait/liam.png';
import crowMalePortrait from '../../../assets/img/portrait/crow_male.png';
import crowFemalePortrait from '../../../assets/img/portrait/crow_female.png';
import selenaPortrait from '../../../assets/img/portrait/selena.png';
import sunaPortrait from '../../../assets/img/portrait/suna.png';
import veilPortrait from '../../../assets/img/portrait/veil.png';
import bramPortrait from '../../../assets/img/portrait/bram.png';
import corvusBeforePortrait from '../../../assets/img/portrait/corvus_before.png';
import corvusAfterPortrait from '../../../assets/img/portrait/corvus_after.png';
import racingGirlPortrait from '../../../assets/img/portrait/racingGirl.png';
import garonPortrait from '../../../assets/img/portrait/garon.png';
import surgeonPortrait from '../../../assets/img/portrait/surgeon.png';
import teacherSword from '../../../assets/img/portrait/teacher_sword.png';
import leonPortrait from '../../../assets/img/portrait/leon.png';
import kylaPortrait from '../../../assets/img/portrait/kyla.png';
import howellPortrait from '../../../assets/img/portrait/howell.png';
import lucianPortrait from '../../../assets/img/portrait/lucian.png';
import piperPortrait from '../../../assets/img/portrait/piper.png';
import beekeeperPortrait from '../../../assets/img/portrait/beekeeper.png';
import wandererPortrait from '../../../assets/img/portrait/wanderer.png';
import bookMerchantPortrait from '../../../assets/img/portrait/book_merchant.png';
import standSwordsman from '../../../assets/img/standing/swordsman/swordsman_male_neutral.png';
import standMagician from '../../../assets/img/standing/magician/magician_female_neutral.png';
import standArcher from '../../../assets/img/standing/archer/archer_male_neutral.png';

/** 교수님 포트레이트 (assets/img/portrait) */
const PROF_PORTRAIT: Record<string, string | null> = { warrior: teacherSword, mage: teacherMagic, archer: teacherBow };
const PROF_ICON: Record<string, string> = { warrior: '⚔️', mage: '🔮', archer: '🏹' };

/** NPC 포트레이트 (교수님 빼고, 대화 NPC id → 그림) */
/** 직업별 스탠딩 (assets/img/standing, 기본 성별): 동급생·플레이어 대사 */
const STANDING: Record<ClassId, string> = { warrior: standSwordsman, mage: standMagician, archer: standArcher };
const NPC_PORTRAIT: Record<string, string> = {
  // 동급생 = 그 직업 스탠딩, 강당의 교수님들
  [CLASSMATE.warrior]: standSwordsman, [CLASSMATE.mage]: standMagician, [CLASSMATE.archer]: standArcher,
  prof_sword: teacherSword, prof_magic: teacherMagic, prof_bow: teacherBow,
  leon: leonPortrait, kyla: kylaPortrait, howell: howellPortrait, lucian: lucianPortrait, firework_master: piperPortrait,
  beekeeper: beekeeperPortrait, wanderer: wandererPortrait, surgeon: surgeonPortrait, book_merchant: bookMerchantPortrait,
  shop: moriPortrait, smith: smithPortrait, smith_daughter: smithDaughterPortrait, masha: mashaPortrait, choir_kid: choirKidPortrait, gatherer: gathererPortrait, sebastian: sebastianPortrait,
  // 메인스토리 1장 (2026-11-30). 모리(습격 컷신용)는 매점 모리 그림
  lord: fumbletonPortrait, pamal: pamalPortrait, nox: noxPortrait, liam: liamPortrait, mori: moriPortrait,
  crow1: crowMalePortrait, crow2: crowFemalePortrait, crow3: crowMalePortrait, crow4: crowFemalePortrait, selena: selenaPortrait, garon: garonPortrait, suna: sunaPortrait,
  // 1장 중부 아지트 (2026-12-01): 단원들은 까마귀단 공용 그림
  crow_guard: crowMalePortrait, crow_folded: crowFemalePortrait, crow_grumble: crowMalePortrait, crow_old: crowMalePortrait, crow_young: crowMalePortrait, crow_supplier: crowMalePortrait, veil: veilPortrait,
  bram: bramPortrait, bram_game: bramPortrait, corvus: corvusBeforePortrait, corvus_dark: corvusAfterPortrait, true_corvus_v: corvusAfterPortrait, racing_girl: racingGirlPortrait };

/** 교수님 메뉴에 나오는 퀘스트 */


const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

type ProfView = 'main' | 'learn' | 'class' | 'quest';
type SmithView = 'enhance' | 'repair' | 'option' | 'craft';
const SMITH_TABS: { id: SmithView; label: string }[] = [{ id: 'enhance', label: '강화' }, { id: 'repair', label: '수리' }, { id: 'option', label: '옵션' }, { id: 'craft', label: '제작' }];
const pct = (v: number) => `${Math.round(v * 100)}%`;

export class NpcDialog {
  private body: HTMLElement | null = null;
  private refresh: (() => void) | null = null;
  private pickElem: Element | null = null;
  /** 배울 수 있는 스킬이 여럿일 때 고른 것 */
  private pickSkill: string | null = null;

  constructor(private host: DialogHost, private session: Session, private hud: Hud) {}

  private act(a: MenuAction): ActionResult {
    const r = this.session.act(a);
    if (r.banner) this.hud.showBanner(r.banner);
    else if (r.msg) this.hud.toast(r.msg);
    this.refresh?.();
    return r;
  }

  /** 대화창 틀: 왼쪽 포트레이트, 오른쪽 이름·대사·선택지 */
  private frame(name: string, portrait: string | null, icon: string) {
    // 포트레이트가 들어가는 대화창: 왼쪽에 포트레이트 자리를 비우고, 대사창은 그 오른쪽 (대사창 폭은 그대로)
    const box = el('div', 'npc-dlg pic');
    const pic = el('div', 'npc-portrait');
    if (portrait) { const img = el('img'); img.src = portrait; img.alt = name; pic.appendChild(img); }
    else pic.appendChild(el('div', 'npc-portrait-ph', `<span>${icon}</span><small>그림 준비 중</small>`));
    box.appendChild(pic);
    const panel = el('div', 'npc-panel');
    panel.appendChild(el('div', 'npc-name', esc(name)));
    const body = el('div', 'npc-body');
    panel.appendChild(body);
    panel.appendChild(el('button', 'npc-x', '✕', () => this.host.dismiss()));
    box.appendChild(panel);
    this.body = body;
    return box;
  }

  openProfessor() {
    const cls = CLASSES[this.session.save.cls];
    const box = this.frame(cls.professor, PROF_PORTRAIT[this.session.save.cls], PROF_ICON[this.session.save.cls]);
    let view: ProfView = 'main';
    const go = (v: ProfView) => { view = v; this.refresh!(); };
    this.refresh = () => this.renderProf(view, go);
    this.refresh();
    this.host.open(box, () => { this.refresh = null; this.pickElem = null; this.pickSkill = null; });
  }

  /** 예 / 아니오 묻기 (포탈 들어가기 전 등) */
  confirm(text: string, onYes: () => void) {
    const box = el('div', 'npc-dlg');
    const panel = el('div', 'npc-panel'), body = el('div', 'npc-body');
    body.appendChild(el('p', 'line', esc(text)));
    const opts = el('div', 'opts');
    opts.appendChild(el('button', 'opt', '예', () => { this.host.close(); onYes(); }));
    opts.appendChild(el('button', 'opt', '아니오', () => this.host.close()));
    body.appendChild(opts);
    panel.appendChild(body);
    panel.appendChild(el('button', 'npc-x', '✕', () => this.host.dismiss()));
    box.appendChild(panel);
    this.host.open(box);
  }

  /** 안내 팝업 (컷신 notice): 글 + 확인. 닫히면 끝 */
  notice(text: string): Promise<void> {
    const box = el('div', 'npc-dlg notice');
    const panel = el('div', 'npc-panel'), body = el('div', 'npc-body');
    body.appendChild(el('p', 'line', esc(text)));
    const opts = el('div', 'opts');
    opts.appendChild(el('button', 'opt', '확인', () => this.host.close()));
    body.appendChild(opts);
    panel.appendChild(body);
    box.appendChild(panel);
    return new Promise(resolve => this.host.open(box, () => resolve()));
  }

  /** 선택지만 있는 창 (갈 곳 고르는 포탈 등) */
  choose(opts: { label: string; go: () => void }[]) {
    const box = el('div', 'npc-dlg');
    const panel = el('div', 'npc-panel'), body = el('div', 'npc-body');
    const list = el('div', 'opts');
    for (const o of opts) list.appendChild(el('button', 'opt', esc(o.label), () => { this.host.close(); o.go(); }));
    body.appendChild(list);
    panel.appendChild(body);
    panel.appendChild(el('button', 'npc-x', '✕', () => this.host.dismiss()));
    box.appendChild(panel);
    this.host.open(box);
  }

  /** 보스 입장 포탈: 난이도 고르기 (열리지 않은 난이도는 못 누름) */
  openDifficulty(bossId: string, text?: string) {
    const b = bossDef(bossId);
    if (!b) return;
    const box = el('div', 'npc-dlg');
    const panel = el('div', 'npc-panel'), body = el('div', 'npc-body');
    if (text) body.appendChild(el('p', 'line', esc(text)));
    const opts = el('div', 'opts');
    for (const d of DIFFICULTY_ORDER) {
      if (DIFFICULTIES[d].only && !DIFFICULTIES[d].only!.includes(bossId)) continue;
      const btn = el('button', 'opt', DIFFICULTIES[d].name, () => { this.host.close(); this.session.enterBoss(bossId, d); }) as HTMLButtonElement;
      const need = b.open[d];
      btn.disabled = !!need && !checkCond(this.session.save, need);
      opts.appendChild(btn);
    }
    body.appendChild(opts);
    panel.appendChild(body);
    panel.appendChild(el('button', 'npc-x', '✕', () => this.host.dismiss()));
    box.appendChild(panel);
    this.host.open(box);
  }

  /** 메뉴의 [제작] → 제작 창 */
  onCraft = () => {};
  /** 메뉴의 [도감]·[업적] → 각 창 */
  onCodex = () => {};
  onAchieve = () => {};
  onMount = () => {};
  onGrowth = () => {};
  /** 대사의 { open: 'shellGame' } → 야바위 (학교 앞 브람) */
  onShellGame = () => {};
  /** 성형사 [성형하기]: 성형 창은 main 이 들고 있음 */
  onBeauty = () => {};

  /** Esc 메뉴 */
  openMenu(onCharSelect: () => void) {
    const box = el('div', 'npc-dlg');
    const panel = el('div', 'npc-panel'), body = el('div', 'npc-body');
    panel.appendChild(el('div', 'npc-name', '메뉴'));
    const opts = el('div', 'opts');
    opts.appendChild(el('button', 'opt', '설정', () => { this.host.close(); this.openSettings(); }));
    opts.appendChild(el('button', 'opt', '제작', () => { this.host.close(); this.onCraft(); }));
    opts.appendChild(el('button', 'opt', '도감', () => { this.host.close(); this.onCodex(); }));
    opts.appendChild(el('button', 'opt', '업적', () => { this.host.close(); this.onAchieve(); }));
    opts.appendChild(el('button', 'opt', '탈 것', () => { this.host.close(); this.onMount(); }));
    // 전직 뒤 노력형 스펙업 (전직해야 보임)
    if (growthOpen(this.session.save)) opts.appendChild(el('button', 'opt', '성장', () => { this.host.close(); this.onGrowth(); }));
    opts.appendChild(el('button', 'opt', '🧪 테스트용 기능', () => { this.host.close(); this.openTest(); }));
    opts.appendChild(el('button', 'opt', '캐릭터 선택', () => { this.host.close(); onCharSelect(); }));
    body.appendChild(opts);
    panel.appendChild(body);
    panel.appendChild(el('button', 'npc-x', '✕', () => this.host.dismiss()));
    box.appendChild(panel);
    this.host.open(box);
  }

  /** 테스트용 기능 (메뉴에서, 예전엔 교수님 메뉴에 있었음) */
  openTest() {
    const box = el('div', 'npc-dlg');
    const panel = el('div', 'npc-panel'), body = el('div', 'npc-body');
    panel.appendChild(el('div', 'npc-name', '테스트용 기능'));
    body.appendChild(el('p', 'note', '개발 확인용 버튼이야. 실제 게임에는 없어.'));
    const opts = el('div', 'opts');
    opts.appendChild(el('button', 'opt', '⏩ 다음 시간대로', () => this.act({ type: 'debug', what: 'nextPhase' })));
    opts.appendChild(el('button', 'opt', '⬆️ 레벨 +1', () => this.act({ type: 'debug', what: 'levelUp' })));
    opts.appendChild(el('button', 'opt', '💰 골드 +1000', () => this.act({ type: 'debug', what: 'gold' })));
    opts.appendChild(el('button', 'opt', '💍 개발자의 반지', () => this.act({ type: 'debug', what: 'devRing' })));
    opts.appendChild(el('button', 'opt', '🎓 전직 갈래 바꾸기 (1→2→3)', () => this.act({ type: 'debug', what: 'advLine' })));
    opts.appendChild(el('button', 'opt', '🔥 노력치 +1000', () => this.act({ type: 'debug', what: 'growthPts' })));
    opts.appendChild(el('button', 'opt', '⏭️ 생일 준비 시작까지 건너뛰기', () => this.act({ type: 'debug', what: 'skipBirthdayStart' })));
    opts.appendChild(el('button', 'opt', '⏭️ 생일 준비 완료까지 건너뛰기', () => this.act({ type: 'debug', what: 'skipBirthdayDone' })));
    opts.appendChild(el('button', 'opt', '⏭️ 메인스토리 1장 끝까지 건너뛰기', () => this.act({ type: 'debug', what: 'skipChapter1' })));
    opts.appendChild(el('button', 'opt', '📖 이야기 테스트 초기화', () => this.act({ type: 'debug', what: 'resetStory' })));
    body.appendChild(opts);
    panel.appendChild(body);
    panel.appendChild(el('button', 'npc-x', '✕', () => this.host.dismiss()));
    box.appendChild(panel);
    this.host.open(box);
  }

  /** 설정: 배경 음악 음량 · 음소거 (이 브라우저에 저장) */
  openSettings() {
    const box = el('div', 'npc-dlg');
    const panel = el('div', 'npc-panel'), body = el('div', 'npc-body');
    panel.appendChild(el('div', 'npc-name', '설정'));
    const vol = el('div', 'set-row', `<span class="set-label">배경 음악</span><input type="range" min="0" max="100" step="5"><b class="set-val"></b>`);
    const range = vol.querySelector('input') as HTMLInputElement, val = vol.querySelector('.set-val') as HTMLElement;
    const show = () => { range.value = String(Math.round(settings.bgm * 100)); val.textContent = `${range.value}%`; range.disabled = settings.mute; };
    range.addEventListener('input', () => { setSettings({ bgm: Number(range.value) / 100 }); show(); });
    body.appendChild(vol);
    const mute = el('label', 'set-row', `<span class="set-label">음소거</span><input type="checkbox">`);
    const cb = mute.querySelector('input') as HTMLInputElement;
    cb.checked = settings.mute;
    cb.addEventListener('change', () => { setSettings({ mute: cb.checked }); show(); });
    body.appendChild(mute);
    show();
    panel.appendChild(body);
    panel.appendChild(el('button', 'npc-x', '✕', () => this.host.dismiss()));
    box.appendChild(panel);
    this.host.open(box);
  }

  /** 보스 메뉴: 열린 보스만 누를 수 있음 */
  openBoss() {
    const box = el('div', 'npc-dlg');
    const panel = el('div', 'npc-panel'), body = el('div', 'npc-body');
    panel.appendChild(el('div', 'npc-name', '보스'));
    const opts = el('div', 'opts');
    for (const b of BOSSES) {
      const btn = el('button', 'opt', esc(b.name), () => { this.host.close(); this.session.warpBoss(b.id); }) as HTMLButtonElement;
      btn.disabled = !checkCond(this.session.save, b.unlock);
      opts.appendChild(btn);
    }
    body.appendChild(opts);
    panel.appendChild(body);
    panel.appendChild(el('button', 'npc-x', '✕', () => this.host.dismiss()));
    box.appendChild(panel);
    this.host.open(box);
  }

  openShop() {
    const box = this.frame('매점 모리', moriPortrait, '🛒');
    let tab: 'buy' | 'sell' = 'buy';
    this.refresh = () => this.renderShop(tab, t => { tab = t; this.refresh!(); });
    this.refresh();
    this.host.open(box, () => { this.refresh = null; });
  }

  /** 떠돌이 상인 (특별 상인): 주화로 사기 */
  openCoinShop() {
    const npc = TALK_NPCS.wanderer;
    const box = this.frame(npc.name, null, npc.icon);
    this.refresh = () => this.renderCoinShop();
    this.refresh();
    this.host.open(box, () => { this.refresh = null; });
  }

  private renderCoinShop() {
    const b = this.body!, s = this.session.save;
    b.innerHTML = '';
    // 가진 주화 (상점에 나오는 주화 종류마다)
    const coins = [...new Set(COIN_SHOP.map(c => c.coin))];
    b.appendChild(el('p', 'line', coins.map(c => `<span class="gold">${esc(itemDef(c)?.name ?? c)} ${countItem(s, c)}</span>`).join(' ')));
    for (const c of COIN_SHOP) {
      const it = ITEMS[c.item], card = el('div', 'card shop'), g = itemGrade(it);
      card.appendChild(itemIcon(c.item));
      card.appendChild(el('div', 'grow', `<b${g ? ` style="color:${GRADES[g].color}"` : ''}>${esc(it.name)}</b> <span class="gold">${esc(itemDef(c.coin)?.name ?? c.coin)} ${c.price}</span><br><span class="note">${esc(it.desc)} · 가진 개수 ${countItem(s, c.item)}</span>`));
      const btn = el('button', 'sm go', '1개', () => this.act({ type: 'coinBuy', item: c.item })) as HTMLButtonElement;
      btn.disabled = countItem(s, c.coin) < c.price;
      card.appendChild(btn);
      b.appendChild(card);
    }
  }

  /** 대화 NPC 골드 상점 (NPC_SHOPS, 세발토끼 채집가 등) */
  openNpcShop(id: string) {
    const npc = TALK_NPCS[id];
    const box = this.frame(npc.name, NPC_PORTRAIT[id] ?? null, npc.icon);
    this.refresh = () => {
      const b = this.body!, s = this.session.save;
      b.innerHTML = '';
      b.appendChild(el('p', 'line', `<span class="gold">💰 ${s.gold} G</span>`));
      for (const item of NPC_SHOPS[id] ?? []) {
        const it = ITEMS[item], card = el('div', 'card shop'), price = it.price ?? 0;
        card.appendChild(itemIcon(item));
        card.appendChild(el('div', 'grow', `<b>${esc(it.name)}</b> <span class="gold">${price} G</span><br><span class="note">${esc(it.desc)}${it.dur ? ` · 내구도 ${it.dur}` : ''} · 가진 개수 ${countItem(s, item)}</span>`));
        const btn = el('button', 'sm go', '1개', () => this.act({ type: 'npcBuy', npc: id, item })) as HTMLButtonElement;
        btn.disabled = s.gold < price;
        card.appendChild(btn);
        b.appendChild(card);
      }
    };
    this.refresh();
    this.host.open(box, () => { this.refresh = null; });
  }

  /** 레이싱 걸: 탈것 사기 (한 번만) */
  openMountShop(id: string) {
    const npc = TALK_NPCS[id];
    const box = this.frame(npc.name, NPC_PORTRAIT[id] ?? null, npc.icon);
    this.refresh = () => {
      const b = this.body!, s = this.session.save;
      b.innerHTML = '';
      b.appendChild(el('p', 'line', `<span class="gold">💰 ${s.gold} G</span>`));
      for (const mid of MOUNT_SHOP) {
        const m = MOUNTS[mid], owned = s.mounts.includes(mid), card = el('div', 'card shop');
        card.appendChild(el('div', 'grow', `<b>${esc(m.name)}</b> <span class="gold">${m.price} G</span><br><span class="note">이동속도 ×${m.speed}</span>`));
        const btn = el('button', 'sm go', owned ? '보유 중' : '구매', () => this.act({ type: 'mountBuy', mount: mid })) as HTMLButtonElement;
        btn.disabled = owned || s.gold < m.price;
        card.appendChild(btn);
        b.appendChild(card);
      }
    };
    this.refresh();
    this.host.open(box, () => { this.refresh = null; });
  }

  /** 대장장이: 강화 · 수리 · 옵션(칸 강화·재설정) */
  openSmith() {
    const box = this.frame('대 장장이', smithPortrait, '🔨');
    let view: SmithView = 'enhance', pick: number | null = null;
    this.refresh = () => this.renderSmith(view, pick, v => { view = v; pick = null; this.refresh!(); }, uid => { pick = uid; this.refresh!(); });
    this.refresh();
    // 제작 탭: 남은 시간이 흐르니 1초마다 다시 그림
    const timer = window.setInterval(() => { if (view === 'craft') this.tickCraft(); }, 500);
    this.host.open(box, () => { this.refresh = null; clearInterval(timer); });
  }

  /**
   * 대화 NPC: 대사를 한 줄씩 보여 주고(클릭 · ↑ · Space · Enter · Z 로 넘김),
   * 선택지가 나오면 바로 앞 대사 아래에 교수님 메뉴와 같은 모양의 버튼으로 띄운다.
   */
  openTalk(id: string): Promise<void> {
    const npc = TALK_NPCS[id];
    const pick = npc && pickTalk(this.session.save, id, this.session.nowMs());
    if (!npc || !pick) return Promise.resolve();
    // 교수님: 이름·초상화는 직업별 교수님
    const cls = this.session.save.cls, profName = CLASSES[cls].professor;
    // 'self' = 내 혼잣말 (이름 자리에 내 이름), 'cls:<직업>' = 내 직업이면 나, 아니면 그 직업 동급생
    const nameOf = (raw: string) => {
      const who = resolveWho(raw, cls);
      return who === 'prof' ? profName : who === 'self' || who === 'player' ? this.session.save.name : TALK_NPCS[who]?.name;
    };
    // 화자별 그림: 나(혼잣말 포함) = 내 직업 스탠딩, 교수님 = 내 학과 교수님, 나머지 = NPC 그림
    const picOf = (raw: string): string | null => {
      const who = resolveWho(raw, cls);
      if (who === 'player' || who === 'self') return STANDING[cls];
      if (who === 'prof') return PROF_PORTRAIT[cls];
      return NPC_PORTRAIT[who] ?? null;
    };
    const iconOf = (raw: string) => { const who = resolveWho(raw, cls); return who === 'prof' ? PROF_ICON[cls] : TALK_NPCS[who]?.icon ?? npc.icon; };
    const box = this.frame(nameOf(id) ?? npc.name, picOf(id), iconOf(id));
    const body = this.body!, nameEl = box.querySelector<HTMLElement>('.npc-name')!;
    const picEl = box.querySelector<HTMLElement>('.npc-portrait')!;
    let shownPic = picOf(id), shownIcon = iconOf(id);
    // 말하는 사람이 바뀌면 그림도 바꿈
    const setPic = (who: string) => {
      const p = picOf(who), ic = iconOf(who);
      if (p === shownPic && (p || ic === shownIcon)) return;
      shownPic = p; shownIcon = ic;
      picEl.innerHTML = '';
      if (p) { const img = el('img'); img.src = p; picEl.appendChild(img); }
      else picEl.appendChild(el('div', 'npc-portrait-ph', `<span>${ic}</span><small>그림 준비 중</small>`));
    };
    // 대사 하나 + 데이터 안 위치 (효과를 보낼 때 씀)
    type Item = { step: DialogueStep; path: number[]; /** 다 묻기 선택지에서 이미 고른 것 */ hide?: number[] };
    let queue: Item[] = pick.steps.map((step, i) => ({ step, path: [i] }));
    let line: string | null = null;
    let waitingChoice = false;
    let cutscene: string | null = null;

    const render = () => {
      body.innerHTML = '';
      const next = queue[0];
      if (line !== null) body.appendChild(el('p', 'line', `"${esc(line)}"`));
      if (next && 'choices' in next.step) {
        waitingChoice = true;
        const opts = el('div', 'opts');
        const ch = next.step;
        ch.choices.forEach((c, ci) => {
          if (next.hide?.includes(ci)) return;
          opts.appendChild(el('button', 'opt', esc(c.label), () => {
            const again: Item[] = ch.loop && !c.end ? [{ ...next, hide: [...(next.hide ?? []), ci] }] : [];
            queue = [...c.reply.map((step, j) => ({ step, path: [...next.path, ci, j] })), ...again, ...queue.slice(1)];
            waitingChoice = false;
            advance();
          }));
        });
        body.appendChild(opts);
      } else {
        waitingChoice = false;
        body.appendChild(el('div', 'talk-next', '▼'));
      }
    };
    const advance = () => {
      for (;;) {
        const it = queue[0];
        if (!it) { this.host.close(); return; }
        const step = it.step;
        if ('choices' in step) {
          // 다 묻기: 끝내기 말고 남은 게 없으면 넘어감
          if (step.loop && step.choices.every((c, ci) => c.end || it.hide?.includes(ci))) { queue.shift(); continue; }
          render(); return;
        }
        queue.shift();
        // 효과: 화면에 안 보이고 바로 처리 (퀘스트 받기·보고 알림은 뜸). 실패하면(가방 가득 등) 대화를 거기서 끝냄
        if ('do' in step) {
          if (!this.act({ type: 'storyDo', npc: id, talk: pick.talk, path: it.path }).ok) { this.host.close(); return; }
          continue;
        }
        // 컷신: 대화창을 닫고 재생
        if ('cutscene' in step) { cutscene = step.cutscene; this.host.close(); return; }
        // 다른 창 열기 (주화 상점 등)
        if ('open' in step) { this.host.close(); if (step.open === 'coinShop') this.openCoinShop(); else if (step.open === 'npcShop') this.openNpcShop(id); else if (step.open === 'mountShop') this.openMountShop(id); else if (step.open === 'shellGame') this.onShellGame(); else if (step.open === 'moriShop') this.openShop(); else if (step.open === 'beauty') this.onBeauty(); return; }
        // 그 직업으로 할 때만 나오는 대사
        if (step.cls && !step.cls.includes(cls)) continue;
        if (step.gender && step.gender !== this.session.save.gender) continue;
        line = step.line.replaceAll('{이름}', this.session.save.name);
        nameEl.textContent = (step.who && nameOf(step.who)) || nameOf(id) || npc.name;
        setPic(step.who ?? id);
        render();
        return;
      }
    };
    // 대사 넘기기: 창 아무 곳이나 클릭 (선택지·닫기 버튼 제외) 또는 키
    box.addEventListener('click', e => {
      if (waitingChoice || (e.target as HTMLElement).closest('button')) return;
      advance();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || waitingChoice) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp' || e.code === 'KeyZ') { e.preventDefault(); advance(); }
    };
    addEventListener('keydown', onKey);
    box.classList.add('talk');
    return new Promise(resolve => {
      this.host.open(box, () => {
        removeEventListener('keydown', onKey);
        if (cutscene) this.onCutscene(cutscene);
        resolve();
      });
      advance();
    });
  }

  /** 대사 안의 { cutscene } → 재생 (main 에서 연결) */
  onCutscene: (id: string) => void = () => {};

  // ---------- 교수님 ----------
  private renderProf(view: ProfView, go: (v: ProfView) => void) {
    const b = this.body!, s = this.session.save, now = this.session.nowMs();
    b.innerHTML = '';
    const back = () => b.appendChild(el('button', 'opt back', '← 돌아가기', () => go('main')));

    if (view === 'main') {
      b.appendChild(el('p', 'line', `"어서 와, ${esc(s.name)}. 오늘도 열심히 해보자."`));
      const learnNew = learnable(s).length > 0;
      const classOk = canAttend(s, now) === null;
      const questNew = profQuests(this.session.save).some(q => { const st = questState(s, q.id); return st === 'none' || st === 'ready'; });
      const opts = el('div', 'opts');
      const opt = (label: string, news: boolean, v: ProfView) =>
        opts.appendChild(el('button', 'opt' + (news ? ' news' : ''), `${label}${news ? '<i>!</i>' : ''}`, () => go(v)));
      opt('📚 스킬 배우기', learnNew, 'learn');
      opt('🕘 수업 듣기', classOk, 'class');
      opt('📋 퀘스트', questNew, 'quest');
      opts.appendChild(el('button', 'opt', '👋 안녕히 계세요', () => this.host.close()));
      b.appendChild(opts);
      return;
    }

    if (view === 'learn') {
      const list = learnable(s);
      if (!list.length) {
        const nx = nextLocked(s);
        if (!nx) b.appendChild(el('p', 'line', '"모든 스킬을 배웠구나! 이제 수업으로 마스터를 노려보자."'));
        else b.appendChild(el('p', 'line', `"다음은 <b>${SKILLS[nx].name}</b>이야. <b>Lv ${unlockLevel(s.cls, nx)}</b>이 되면 다시 오렴." <span class="note">(지금 Lv ${s.level})</span>`));
      } else {
        if (!this.pickSkill || !list.includes(this.pickSkill)) { this.pickSkill = list[0]; this.pickElem = null; }
        const id = this.pickSkill, sk = SKILLS[id];
        // 배울 수 있는 스킬이 여럿이면 고르기
        if (list.length > 1) {
          const row = el('div', 'chips');
          for (const o of list) {
            const c = el('button', 'chip' + (o === id ? ' sel' : ''), SKILLS[o].name, () => { this.pickSkill = o; this.pickElem = null; this.refresh!(); });
            c.style.setProperty('--c', '#c8b8ff');
            row.appendChild(c);
          }
          b.appendChild(row);
        }
        // 등록될 키: 기본 스킬은 지금 키, 힌트 스킬은 비어 있는 첫 키
        const key = sk.passive ? null : skillKeyOf(s, id) ?? SLOT_KEYS.find(k => !s.skillKeys[k]) ?? null;
        b.appendChild(el('p', 'line', `"이번에 배울 건 <b>${sk.name}</b>이야.${key ? ` <span class="note">(${key} 키)</span>` : ''}`));
        if (sk.elements.length) {
          if (this.pickElem && !sk.elements.includes(this.pickElem)) this.pickElem = null;
          b.appendChild(el('p', 'note', '어떤 원소로 배울지 골라줘. 한 번 고르면 스킬트리 초기화 주문서로만 바꿀 수 있어."'));
          const row = el('div', 'chips');
          for (const e of sk.elements) {
            const c = el('button', 'chip' + (this.pickElem === e ? ' sel' : ''), `${ELEMENTS[e].icon} ${ELEMENTS[e].name}`, () => { this.pickElem = e; this.refresh!(); });
            c.style.setProperty('--c', ELEMENTS[e].color);
            row.appendChild(c);
          }
          b.appendChild(row);
        } else if (!sk.passive) b.appendChild(el('p', 'note', '원소가 없는 버프 스킬이야."'));
        const btn = el('button', 'big', '배우기', () => {
          const r = this.act({ type: 'learn', skill: id, element: sk.elements.length ? this.pickElem : null });
          if (r.ok) { this.pickElem = null; this.pickSkill = null; go('main'); }
        }) as HTMLButtonElement;
        btn.disabled = !!sk.elements.length && !this.pickElem;
        b.appendChild(btn);
      }
      back();
      return;
    }

    if (view === 'class') {
      const ti = timeInfo(now), why = canAttend(s, now);
      const toMorning = ti.phase === 0 ? 0 : ti.remain + (2 - ti.phase) * PHASE_MS;
      if (why === 'notMorning') b.appendChild(el('p', 'line', `"지금은 ${PHASES[ti.phase].icon} ${PHASES[ti.phase].name}이라 수업이 없어." <span class="note">다음 아침까지 ${mmss(toMorning)}</span>`));
      else if (why === 'done') b.appendChild(el('p', 'line', '"오늘 아침 수업은 이미 들었어. 내일 아침에 다시 와!"'));
      else if (why === 'noSkill') b.appendChild(el('p', 'line', '"배운 스킬이 없구나. 먼저 스킬을 배워보자."'));
      else if (why === 'allMaster') b.appendChild(el('p', 'line', '"모든 스킬을 마스터했구나! 🎓"'));
      else {
        b.appendChild(el('p', 'line', `"🌅 아침 수업 시간이야! 어떤 스킬을 연습할래?" <span class="note">남은 시간 ${mmss(ti.remain)} · +1 레벨, 레벨당 데미지 +10%</span>`));
        const opts = el('div', 'opts');
        for (const id of classSkillIds(s.cls).filter(x => learned(s, x))) {
          const lv = skillLevel(s, id);
          const btn = el('button', 'opt', lv >= MAX_SKILL_LEVEL ? `${SKILLS[id].name} 마스터` : `${SKILLS[id].name} Lv${lv} → ${lv + 1}`, () => this.act({ type: 'attend', skill: id })) as HTMLButtonElement;
          btn.disabled = lv >= MAX_SKILL_LEVEL;
          opts.appendChild(btn);
        }
        b.appendChild(opts);
      }
      back();
      return;
    }

    if (view === 'quest') {
      b.appendChild(el('p', 'line', '"부탁할 일이 있어. 하루에 한 번씩 받을 수 있단다."'));
      for (const q of profQuests(this.session.save)) {
        const st = questState(s, q.id), pr = questProgressText(s, q), card = el('div', 'card');
        // 한 번만 하는 퀘스트(전직 등)는 끝나면 안 보임
        if (st === 'done' && !q.daily) continue;
        const exp = typeof q.reward.exp === 'function' ? q.reward.exp(s.level) : q.reward.exp ?? 0;
        card.appendChild(el('div', '', `<b>${questTitle(q)}</b> <span class="note">보상 EXP ${exp}${q.reward.gold ? ` · ${q.reward.gold} G` : ''}${(q.reward.items ?? []).map(it => ` · ${itemDef(it.id)?.name ?? it.id} ×${it.n}`).join('')}</span><br><span class="note">${q.desc}</span>`));
        if (st === 'none') card.appendChild(el('button', 'sm', '퀘스트 받기', () => this.act({ type: 'questAccept', id: q.id })));
        else if (st === 'ready') card.appendChild(el('button', 'sm go', '보고하기', () => this.act({ type: 'questReport', id: q.id })));
        else if (st === 'done') card.appendChild(el('div', 'note', '오늘은 끝 (내일 다시)'));
        else card.appendChild(el('div', 'note', `진행 중 ${pr}`));
        b.appendChild(card);
      }
      back();
      return;
    }

  }

  // ---------- 대장장이 ----------
  private renderSmith(view: SmithView, pick: number | null, go: (v: SmithView) => void, choose: (uid: number) => void) {
    const b = this.body!, s = this.session.save;
    b.innerHTML = '';
    b.appendChild(el('p', 'line', `<span class="gold">💰 ${s.gold} G</span>`));
    const tabs = el('div', 'chips');
    for (const t of SMITH_TABS) {
      const c = el('button', 'chip' + (t.id === view ? ' sel' : ''), t.label, () => go(t.id));
      c.style.setProperty('--c', 'var(--c-mint)');
      tabs.appendChild(c);
    }
    b.appendChild(tabs);
    if (view === 'craft') return this.renderCraft(b);
    // 고를 수 있는 장비
    const fits = (e: BagEntry) => view === 'repair' ? !!e.broken : view === 'option' ? !!e.opts?.length : !e.broken;
    // 도구는 수리 탭에만
    const kindOk = (e: BagEntry) => itemDef(e.id)?.kind === 'equip' || (view === 'repair' && itemDef(e.id)?.kind === 'tool');
    const list = s.bag.filter((e): e is BagEntry => !!e && e.uid !== undefined && kindOk(e) && fits(e));
    const grid = el('div', 'smith-items');
    for (const e of list) {
      const cell = el('div', 'inv-cell has smith-cell' + (e.uid === pick ? ' sel' : ''), '', () => choose(e.uid!));
      const g = itemGrade(itemDef(e.id));
      if (g) { cell.classList.add('graded', `g-${g}`); cell.style.setProperty('--gc', GRADES[g].color); }
      cell.appendChild(itemIcon(e.id));
      decorateGear(cell, e);
      grid.appendChild(cell);
    }
    if (!list.length) grid.appendChild(el('span', 'note', '-'));
    b.appendChild(grid);
    const e = list.find(x => x.uid === pick);
    if (!e) return;
    const d = itemDef(e.id)!, g = itemGrade(d), lv = e.enh ?? 0, uid = e.uid!;
    const card = el('div', 'card smith');
    card.appendChild(el('b', '', `<span${g ? ` style="color:${GRADES[g].color}"` : ''}>${lv ? `+${lv} ` : ''}${esc(d.name)}</span>`));
    const base = baseBonus(e);
    card.appendChild(el('div', 'note', (Object.keys(base) as BonusId[]).map(k => esc(bonusLine(k, base[k] ?? 0))).join(' · ')));
    const btn = (label: string, cost: number, a: MenuAction, cls = 'sm go', ingot?: { item: string; n: number }) => {
      const have = ingot ? countItem(s, ingot.item) : 0;
      const mat = ingot ? ` · ${esc(itemDef(ingot.item)?.name ?? ingot.item)} ${have}/${ingot.n}` : '';
      const x = el('button', cls, `${label} <span class="cost">${cost} G${mat}</span>`, () => this.act(a)) as HTMLButtonElement;
      x.disabled = s.gold < cost || (!!ingot && have < ingot.n);
      return x;
    };
    const row = el('div', 'smith-row');
    if (view === 'enhance') {
      if (lv >= ENHANCE_MAX) card.appendChild(el('div', 'line', `+${ENHANCE_MAX}`));
      else {
        const t = ENHANCE[lv];
        card.appendChild(el('div', 'line', `+${lv} → +${lv + 1}`));
        card.appendChild(el('div', 'note', `성공 ${pct(t.ok)} · 실패 ${pct(1 - t.ok - t.boom)} · 파괴 ${pct(t.boom)}`));
        row.appendChild(btn('강화', t.cost, { type: 'smithEnhance', uid, protect: false }, 'sm go', enhanceIngot(lv)));
        if (t.boom > 0) row.appendChild(btn('파괴 방지 강화', t.cost * ENHANCE_PROTECT, { type: 'smithEnhance', uid, protect: true }, 'sm', enhanceIngot(lv)));
      }
    } else if (view === 'repair') {
      // 도구: 골드만 (GATHER.repair)
      if (d.kind === 'tool') row.appendChild(btn('수리', GATHER.repair, { type: 'smithRepair', uid }));
      else row.appendChild(btn('수리', repairCost(lv), { type: 'smithRepair', uid }, 'sm go', REPAIR_INGOT));
    } else {
      (e.opts ?? []).forEach((o, i) => {
        const r = el('div', 'smith-opt');
        r.appendChild(el('span', 'grow', `${esc(bonusLine(o.id, optionValue(o)))} <small>${o.tier}단계</small>`));
        if (o.tier < OPT_MAX_TIER) r.appendChild(btn('칸 강화', OPT_UP_COST[o.tier], { type: 'smithOptUp', uid, slot: i }));
        card.appendChild(r);
      });
      row.appendChild(btn('옵션 재설정', REROLL_COST, { type: 'smithReroll', uid }, 'sm'));
    }
    card.appendChild(row);
    b.appendChild(card);
  }

  /** 제작 탭이 열려 있는 동안: 남은 시간만 그 자리에서 바꾸고, 하나가 완성되면 다시 그림 (다시 그리면 스크롤이 튀어서) */
  private craftDone = -1;
  private tickCraft() {
    const s = this.session.save, st = craftStatus(s, Date.now());
    if (st.done !== this.craftDone) { this.refresh?.(); return; }
    const bar = this.body?.querySelector<HTMLElement>('.craft-prog');
    if (!bar) return;
    (bar.querySelector('i') as HTMLElement).style.width = `${Math.max(0, Math.min(1, 1 - st.left / CRAFT.time)) * 100}%`;
    (bar.querySelector('span') as HTMLElement).textContent = `${st.left}초 남음`;
  }

  /** 대장장이 제작: 형판 사기 · 맡기기 · 대기열 · 받기 */
  private renderCraft(b: HTMLElement) {
    const s = this.session.save, now = Date.now(), st = craftStatus(s, now);
    this.craftDone = st.done;
    // 대기열
    const q = el('div', 'card');
    q.appendChild(el('b', '', `제작 대기열 ${s.craft.queue.length} / ${CRAFT.queueMax}`));
    if (!s.craft.queue.length) q.appendChild(el('div', 'note', '맡긴 게 없어'));
    else {
      const names = s.craft.queue.map((id, i) => `${i < st.done ? '✔' : i === st.done ? '⏳' : '·'} ${esc(itemDef(recipeDef(id)?.out ?? id)?.name ?? id)}`);
      q.appendChild(el('div', 'note', names.join('  ')));
      if (st.done < s.craft.queue.length) {
        const k = 1 - st.left / CRAFT.time;
        q.appendChild(el('div', 'ac-prog craft-prog', `<i style="width:${Math.max(0, Math.min(1, k)) * 100}%"></i><span>${st.left}초 남음</span>`));
      }
      const get = el('button', 'sm go', `받기 (${st.done})`, () => this.act({ type: 'craftCollect' })) as HTMLButtonElement;
      get.disabled = st.done === 0;
      q.appendChild(get);
    }
    b.appendChild(q);
    // 레시피
    for (const r of RECIPES) {
      const card = el('div', 'card');
      const mats = r.mats.map(m => `${esc(itemDef(m.item)?.name ?? m.item)} ${countItem(s, m.item)}/${m.n}`).join(' · ');
      card.appendChild(el('div', '', `<b>${esc(itemDef(r.out)?.name ?? r.out)}</b> <span class="note">${CRAFT.time}초</span><br><span class="note">${mats} · ${r.gold} G</span>`));
      const ok = r.mats.every(m => countItem(s, m.item) >= m.n) && s.gold >= r.gold && s.craft.queue.length < CRAFT.queueMax;
      const x = el('button', 'sm go', '맡기기', () => this.act({ type: 'craftOrder', recipe: r.id })) as HTMLButtonElement;
      x.disabled = !ok;
      card.appendChild(x);
      b.appendChild(card);
    }
    // 형판 사기
    const shop = el('div', 'card');
    shop.appendChild(el('b', '', '형판'));
    const row = el('div', 'smith-row');
    for (const id of SMITH_SHOP) {
      const d = itemDef(id)!;
      for (const n of [1, 10]) {
        const x = el('button', 'sm', `${esc(d.name)} ×${n} <span class="cost">${d.price! * n} G</span>`, () => this.act({ type: 'buyMold', item: id, n })) as HTMLButtonElement;
        x.disabled = s.gold < d.price! * n;
        row.appendChild(x);
      }
    }
    shop.appendChild(row);
    shop.appendChild(el('div', 'note', `가진 형판: ${SMITH_SHOP.map(id => `${esc(itemDef(id)!.name)} ${countItem(s, id)}`).join(' · ')}`));
    b.appendChild(shop);
  }

  // ---------- 매점 ----------
  private renderShop(tab: 'buy' | 'sell', go: (t: 'buy' | 'sell') => void) {
    const b = this.body!, s = this.session.save;
    b.innerHTML = '';
    const tabs = el('div', 'chips');
    for (const t of [{ id: 'buy', label: '사기' }, { id: 'sell', label: '팔기' }] as const) {
      const c = el('button', 'chip' + (t.id === tab ? ' sel' : ''), t.label, () => go(t.id));
      c.style.setProperty('--c', 'var(--c-mint)');
      tabs.appendChild(c);
    }
    if (tab === 'sell') return this.renderSell(tabs);
    b.appendChild(el('p', 'line', `"어서 와~ 필요한 거 있으면 골라봐!" <span class="gold">💰 ${s.gold} G</span>`));
    b.appendChild(tabs);
    for (const id of SHOP_ITEMS) {
      const it = ITEMS[id], card = el('div', 'card shop'), price = it.price ?? 0;
      card.appendChild(itemIcon(id));
      const g = itemGrade(it);
      card.appendChild(el('div', 'grow', `<b${g ? ` style="color:${GRADES[g].color}"` : ''}>${it.name}</b> <span class="gold">${price} G</span><br><span class="note">${it.desc} · 가진 개수 ${countItem(s, id)}</span>`));
      for (const n of it.bulk ?? [1]) {
        const btn = el('button', 'sm go', `${n}개`, () => this.act({ type: 'buy', item: id, n })) as HTMLButtonElement;
        btn.disabled = s.gold < price * n;
        card.appendChild(btn);
      }
      b.appendChild(card);
    }
    b.appendChild(el('p', 'note', '초기화 주문서는 캐릭터 창(C)에서 쓸 수 있어.'));
  }

  /** 매점 팔기: 가방에서 팔 수 있는 것 (끼고 있는 장비·퀘스트 물건은 빠짐), 가방 칸 순서 */
  private renderSell(tabs: HTMLElement) {
    const b = this.body!, s = this.session.save;
    b.appendChild(el('p', 'line', `<span class="gold">💰 ${s.gold} G</span>`));
    b.appendChild(tabs);
    let any = false;
    s.bag.forEach((e, index) => {
      const price = e ? sellPrice(e.id) : 0;
      if (!e || price <= 0 || isWorn(s, e.uid)) return;
      any = true;
      const d = itemDef(e.id)!, g = itemGrade(d), card = el('div', 'card shop');
      const icon = el('div', 'inv-cell has sell-ico');
      icon.appendChild(itemIcon(e.id));
      if (e.uid !== undefined) decorateGear(icon, e);
      card.appendChild(icon);
      card.appendChild(el('div', 'grow', `<b${g ? ` style="color:${GRADES[g].color}"` : ''}>${e.enh ? `+${e.enh} ` : ''}${esc(d.name)}</b> <span class="gold">${price} G</span><br><span class="note">${e.n}개</span>`));
      card.appendChild(el('button', 'sm go', '1개', () => this.act({ type: 'sell', index, n: 1 })));
      if (e.n > 1) card.appendChild(el('button', 'sm go', `${e.n}개`, () => this.act({ type: 'sell', index, n: e.n })));
      b.appendChild(card);
    });
    if (!any) b.appendChild(el('span', 'note', '-'));
  }
}
