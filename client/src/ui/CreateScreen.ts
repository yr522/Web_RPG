// 캐릭터 생성 화면: 직업을 '소개'하는 화면. 가운데 큰 일러스트 + 뒤에 영어 직업명.
// 왼쪽: 뒤로 · 직업 · 도트 미리보기 / 오른쪽: 닉네임 · 성별 · 능력치 · 소개 · 생성
import { CLASSES, CREATE_STAT_POINTS, NAME_MAX, START_STAT, type ClassId, type StatId } from '@shared/data/classes';
import { createSave, type Gender, type SaveData } from '@shared/sim/save';
import { ATTACK_SHEET, CELL, FOOT_Y, type SheetName } from '../scenes/PlayerAvatar';
import { el, esc } from './Dialog';
import { loadAvatar, type AvatarDraw } from './avatarCanvas';
import { BANNERS, BOXED_BANNERS, CLASS_EN, CREATE_BG } from './charArt';

const GENDER_LABEL: Record<Gender, string> = { M: '남성', F: '여성' };
const CLASS_ORDER: ClassId[] = ['warrior', 'mage', 'archer'];
const GENDERS: Gender[] = ['M', 'F'];
/** 직업 스토리 (임시 문구 — 세계관 문서에서 비밀이 아닌 부분만 옮김) */
const STORY: Record<ClassId, string> = {
  warrior: '진중하고 조용한 검술과 학생. 평범한 가정의 쌍둥이 남매로 태어나, 마을 이웃이던 스승에게 검을 배웠다. 검을 쥐고 있을 때 마음이 가장 고요해진다.',
  mage: '밝고 호기심 많은 마법학과 수석 입학생. 이곳저곳 떠도는 학자 부부의 하나뿐인 아이로 자랐다. 천재라는 말이 늘 따라다니지만, 그저 모르는 것이 궁금할 뿐이다.',
  archer: '무뚝뚝하고 차분한 궁술과 학생. 갓난아이 때 주워져, 조금 가난하지만 화목한 집에서 사랑받으며 자랐다. 몸에 새겨진 낯선 문신의 뜻은 아직 모른다.',
};
const STATS: { id: StatId; name: string }[] = [
  { id: 'str', name: '근력' },
  { id: 'dex', name: '민첩' },
  { id: 'int', name: '지능' },
];

/** 캐릭터 도트 미리보기: 기본 자세 → 직업 공격 동작을 반복 */
const PREVIEW: Record<SheetName, { frame: number; time: number }[]> = {
  walk: [{ frame: 0, time: 1 }],
  sword: [{ frame: 0, time: 0.35 }, { frame: 1, time: 0.5 }],
  staff: [{ frame: 0, time: 0.35 }, { frame: 1, time: 0.5 }],
  bow: [{ frame: 0, time: 0.25 }, { frame: 1, time: 0.6 }, { frame: 2, time: 0.35 }],
};

/** 캐릭터를 만들 때까지 화면을 띄우고, 만든 저장 데이터를 돌려준다 (뒤로 가기 = null) */
export function showCreateScreen(): Promise<SaveData | null> {
  return new Promise(resolve => {
    let cls: ClassId = 'warrior', gender: Gender = 'M';
    const add: Record<StatId, number> = { str: 0, dex: 0, int: 0 };
    const used = () => add.str + add.dex + add.int;
    let stop = false;
    const done = (v: SaveData | null) => { stop = true; root.remove(); resolve(v); };

    const root = el('div', 'cc');
    const bg = el('div', 'cc-bg');
    const word = el('div', 'cc-word');
    const banner = el('img', 'cc-banner') as HTMLImageElement;
    banner.alt = '';

    // ---- 왼쪽: 뒤로 · 직업 · 도트 ----
    const back = el('button', 'cc-back', '←', () => done(null));
    back.setAttribute('aria-label', '뒤로');
    const left = el('div', 'cc-left');
    const classBtns = CLASS_ORDER.map(id => {
      const b = el('button', 'cc-class', CLASSES[id].name, () => { cls = id; render(); });
      left.appendChild(b);
      return b;
    });
    const box = el('div', 'cc-dotbox');
    const canvas = el('canvas', 'cc-sprite') as HTMLCanvasElement;
    canvas.width = CELL; canvas.height = CELL;
    canvas.style.setProperty('--fy', String(FOOT_Y / CELL));
    box.appendChild(canvas);
    left.appendChild(box);

    // ---- 오른쪽: 입력 · 소개 · 생성 ----
    const right = el('div', 'cc-right');
    const name = el('input', 'cc-name') as HTMLInputElement;
    name.maxLength = NAME_MAX;
    name.placeholder = '닉네임';
    name.autocomplete = 'off';
    name.spellcheck = false;
    const genderRow = el('div', 'cc-genders');
    const genderBtns = GENDERS.map(g => {
      const b = el('button', 'cc-gender', `${g === 'M' ? '♂' : '♀'} ${GENDER_LABEL[g]}`, () => { gender = g; render(); });
      genderRow.appendChild(b);
      return b;
    });
    const form = el('div', 'cc-form');
    const statVals = new Map<StatId, HTMLElement>();
    for (const st of STATS) {
      const row = el('div', 'cc-row', `<span class="cc-k">${st.name}</span>`);
      const minus = el('button', 'cc-pm', '−', () => { if (add[st.id] > 0) { add[st.id]--; render(); } });
      const val = el('span', 'cc-v');
      const plus = el('button', 'cc-pm', '+', () => { if (used() < CREATE_STAT_POINTS) { add[st.id]++; render(); } });
      minus.setAttribute('aria-label', `${st.name} 내리기`);
      plus.setAttribute('aria-label', `${st.name} 올리기`);
      row.append(minus, val, plus);
      statVals.set(st.id, val);
      form.appendChild(row);
    }
    const ptsRow = el('div', 'cc-row cc-pts', '<span class="cc-k">남은 포인트</span>');
    const ptsVal = el('span', 'cc-v');
    ptsRow.appendChild(ptsVal);
    form.appendChild(ptsRow);
    const story = el('p', 'cc-story');
    const create = el('button', 'cc-create', '생성', () => done(createSave(name.value, cls, gender, add)));
    right.append(name, genderRow, form, story, create);

    root.append(bg, word, banner, back, left, right);
    document.body.appendChild(root);

    // ---- 도트 미리보기 (그 직업을 새로 만들었을 때 모습) ----
    let draw: AvatarDraw | null = null, drawing = '';
    function loadDot() {
      const want = `${cls}/${gender}`;
      if (drawing === want) return;
      drawing = want;
      draw = null;
      void loadAvatar(canvas, createSave('', cls, gender, { str: 0, dex: 0, int: 0 })).then(d => { if (drawing === want) draw = d; });
    }
    let t = 0, last = performance.now();
    const drawPreview = (now: number) => {
      if (stop) return;
      t += Math.min(0.1, (now - last) / 1000);
      last = now;
      const atk = ATTACK_SHEET[cls];
      const steps = [...PREVIEW.walk.map(s => ({ ...s, sheet: 'walk' as SheetName })), ...PREVIEW[atk].map(s => ({ ...s, sheet: atk }))];
      const total = steps.reduce((a, s) => a + s.time, 0);
      let k = t % total, step = steps[0];
      for (const s of steps) { if (k < s.time) { step = s; break; } k -= s.time; }
      draw?.(step.sheet, step.frame);
      requestAnimationFrame(drawPreview);
    };

    function render() {
      root.dataset.cls = cls;
      bg.style.backgroundImage = `url("${CREATE_BG[cls]}")`;
      word.textContent = CLASS_EN[cls];
      const src = BANNERS[cls][gender];
      if (banner.getAttribute('src') !== src) banner.src = src;
      banner.classList.toggle('boxed', BOXED_BANNERS.includes(src));
      story.innerHTML = esc(STORY[cls]);
      classBtns.forEach((b, i) => b.classList.toggle('sel', CLASS_ORDER[i] === cls));
      genderBtns.forEach((b, i) => b.classList.toggle('sel', GENDERS[i] === gender));
      for (const st of STATS) statVals.get(st.id)!.textContent = String(START_STAT + add[st.id]);
      ptsVal.textContent = String(CREATE_STAT_POINTS - used());
      ptsRow.classList.toggle('zero', used() >= CREATE_STAT_POINTS);
      loadDot();
    }
    render();
    requestAnimationFrame(drawPreview);
  });
}
