// 마법사 1차 전직 「엘리멘탈리스트」 스킬 (수치 data/job.ts, 임시). 이펙트는 도형 임시
import { ELEMENTS, type Element } from '../../data/elements';
import { MAGE_SHOT } from '../../data/classes';
import { EL_BOLT, EL_FROST, EL_FULGUR, EL_METEOR, EL_ORDER, EL_PENTA, EL_RADIX, EL_SHARD, EL_SHIFT, FREEZE } from '../../data/job';
import type { PlayerState } from '../entities';
import type { SkillWorld } from './types';
import { castAction, castMult } from './cast';

const cx = (p: { x: number; w: number }) => p.x + p.w / 2;
const cy = (p: { y: number; h: number }) => p.y + p.h / 2;

/** 지금 평타(프리마 볼트) 원소 */
export const boltElem = (p: PlayerState): Element => EL_ORDER[p.elemIdx % EL_ORDER.length];

export const ELEMENTALIST_START: Record<string, (w: SkillWorld, p: PlayerState, chain: boolean) => void> = {
  /** 프리마 볼트: 마력탄 대체. 지금 평타 원소로 */
  el_bolt(w, p) {
    const el = boltElem(p), cm = castMult(p), T = MAGE_SHOT.madan, S = EL_BOLT;
    p.action = {
      name: 'cast', skill: 'el_bolt', t: 0, dur: T.dur * cm, superArmor: true, cast: true, castEnd: T.shot * cm,
      events: [{ at: T.shot * cm, fn: () => { w.addProj(p, { kind: 'orb', x: cx(p) + p.face * 20, y: cy(p) - 4, vx: p.face * S.speed, vy: 0, range: S.range, size: S.size, coef: S.coef, elem: el, kb: 160, skill: 'el_bolt' }); } }],
      update: () => { p.vx = 0; },
      end: () => { p.lockT = T.lock * cm; },
    };
  },

  /** 엘리멘탈 시프트: 평타 원소를 다음 순서로 */
  el_shift(w, p) {
    castAction(p, 'el_shift', EL_SHIFT.cast, () => {
      p.elemIdx = (p.elemIdx + 1) % EL_ORDER.length;
      // 맵을 옮겨도 그대로
      p.data.elemIdx = p.elemIdx;
      const c = ELEMENTS[boltElem(p)].color;
      w.fx({ kind: 'ring', x: cx(p), y: cy(p), color: c, r0: 40, r1: 8, life: 0.25 });
      w.fx({ kind: 'charge', x: cx(p), y: cy(p), color: c, r0: 10, r1: 34, life: 0.3 });
    });
  },

  /** 펜타 서클: 앞에 다섯 원소 마법진 (World.stepPentas 가 때림) */
  el_penta(w, p) {
    castAction(p, 'el_penta', EL_PENTA.cast, () => { w.addPenta(p); p.lockT = 0.15; });
  },

  /** 프로스트 트라이어드: 앞을 냉기 방울로 여러 번, 맞은 일반 몬스터는 빙결 */
  el_frost(w, p) {
    const S = EL_FROST, c = ELEMENTS.water.color;
    castAction(p, 'el_frost', S.cast, () => {
      const face = p.face, feet = p.y + p.h, x = face > 0 ? cx(p) + S.dx : cx(p) - S.dx - S.w;
      const rect = { x, y: feet - S.h, w: S.w, h: S.h };
      p.lockT = 0.15;
      for (let i = 0; i < S.hits; i++) {
        w.later(p, i * S.every, () => {
          w.addHB(p, { abs: rect, max: S.max, coef: S.coef, elem: 'water', freeze: FREEZE.time, kb: 40, launch: -60, life: 0.05, light: i < S.hits - 1, face, skill: 'el_frost' });
          for (let k = 0; k < 4; k++) {
            const bx = rect.x + w.rng() * rect.w, by = rect.y + w.rng() * rect.h;
            w.fx({ kind: 'ring', x: bx, y: by, color: c, r0: 6, r1: 18 + w.rng() * 14, life: 0.3 });
          }
        });
      }
    });
  },

  /** 실바 라딕스: 내 둘레 가까운 몇 마리를 뿌리로 묶음 (보스 제외) */
  el_radix(w, p) {
    const S = EL_RADIX, c = ELEMENTS.earth.color;
    castAction(p, 'el_radix', S.cast, () => {
      const feet = p.y + p.h;
      w.addHB(p, { abs: { x: cx(p) - S.w / 2, y: feet - S.h, w: S.w, h: S.h }, max: S.max, coef: S.coef, elem: 'earth', root: S.root, kb: 0, launch: 0, life: 0.05, light: true, skill: 'el_radix' });
      w.fx({ kind: 'flame', x: cx(p) - S.w / 2, y: feet, w: S.w, h: 24, color: c, life: 0.4 });
      p.lockT = 0.15;
    });
  },

  /** 풀구르: 시전 뒤 벼락이 차례로. 그때 내 둘레 적 하나를 무작위로 (한 번에 1명) */
  el_fulgur(w, p) {
    const S = EL_FULGUR, c = ELEMENTS.light.color;
    castAction(p, 'el_fulgur', S.cast, () => {
      p.lockT = 0.15;
      for (let i = 0; i < S.n; i++) {
        w.later(p, S.first + i * S.every, () => {
          if (p.downT > 0) return;
          const list = w.enemies.filter(e => !e.dead && !e.hidden && !e.dormant && Math.hypot(cx(e) - cx(p), cy(e) - cy(p)) <= S.range);
          if (!list.length) return;
          const e = list[Math.floor(w.rng() * list.length)];
          w.addHB(p, { abs: { x: e.x, y: e.y, w: e.w, h: e.h }, only: e.id, max: 1, coef: S.coef, elem: 'light', kb: 0, launch: -60, life: 0.01, face: 1, skill: 'el_fulgur' });
          w.fx({ kind: 'line', x1: cx(e) + (w.rng() - 0.5) * 30, y1: e.y - 420, x2: cx(e), y2: cy(e), color: c, w: 6, life: 0.16 });
          w.fx({ kind: 'ring', x: cx(e), y: cy(e), color: c, r0: 8, r1: 46, life: 0.25 });
        });
      }
    });
  },

  /** 다크니스 샤드: 가까운 앞쪽에 어둠 파편 */
  el_shard(w, p) {
    const S = EL_SHARD, c = ELEMENTS.dark.color;
    castAction(p, 'el_shard', S.cast, () => {
      w.addHB(p, { dx: S.dx, dy: -S.h / 2, w: S.w, h: S.h, max: S.max, coef: S.coef, elem: 'dark', kb: S.kb, life: 0.06, skill: 'el_shard' });
      for (let k = 0; k < 6; k++) {
        const a = (w.rng() - 0.5) * 0.9, len = S.w * (0.6 + w.rng() * 0.4);
        w.fx({ kind: 'streak', x1: cx(p) + p.face * 14, y1: cy(p), x2: cx(p) + p.face * Math.cos(a) * len, y2: cy(p) + Math.sin(a) * len, color: c, w: 4, life: 0.2 });
      }
      p.lockT = 0.15;
    });
  },

  /** 메테오: 앞쪽 정해진 땅으로 떨어짐 (적을 찾지 않음, World.stepMeteors) */
  el_meteor(w, p) {
    const S = EL_METEOR;
    castAction(p, 'el_meteor', S.cast, () => {
      const x = Math.max(w.bounds.l + 20, Math.min(w.bounds.r - 20, cx(p) + p.face * S.dist));
      w.addMeteor(p, x, w.surfaceBelow(x, p.y));
      p.lockT = 0.2;
    });
  },
};
