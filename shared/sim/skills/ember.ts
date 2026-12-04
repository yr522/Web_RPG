// 검사 1차 전직 「불씨지기」 스킬 (수치 data/job.ts). 이펙트는 도형 임시
import { ELEMENTS } from '../../data/elements';
import { EMBER_CROSS, EMBER_DRAW, EMBER_FLASH, EMBER_SLASH, EMBER_WAVE, EMBER_WHEEL, FIRE_SWORD } from '../../data/job';
import type { PlayerState } from '../entities';
import type { SkillWorld } from './types';

const FIRE = ELEMENTS.fire.color, LIGHT = ELEMENTS.light.color;
const cx = (p: PlayerState) => p.x + p.w / 2;
const cy = (p: PlayerState) => p.y + p.h / 2;
const stand = (p: PlayerState) => () => { if (p.onGround) p.vx = 0; };

export const EMBER_START: Record<string, (w: SkillWorld, p: PlayerState, chain: boolean) => void> = {
  /** 1식 불씨베기: 기본 공격 대체 */
  ember_slash(w, p) {
    const S = EMBER_SLASH;
    p.action = {
      name: 'ember_slash', t: 0, dur: S.dur,
      events: [{
        at: S.hitAt, fn: () => {
          w.addHB(p, { dx: -6, dy: -30, w: S.w, h: S.h, max: S.max, coef: S.coef, elem: 'fire', order: 0, kb: 120, life: 0.06, skill: 'ember_slash' });
          w.fx({ kind: 'arc', x: cx(p), y: cy(p) - 4, face: p.face, r: 50, a0: -1.2, a1: 1.1, color: FIRE, w: 7, life: 0.16 });
        },
      }],
      end: () => { p.lockT = S.lock; },
    };
  },

  /** 2식 화염검기: 관통 검기 + 불의 검 */
  ember_wave(w, p, chain) {
    const S = EMBER_WAVE, seq = p.emberCast?.seq;
    // 불의 검은 시전할 때 바로 (이 검기가 맞은 적도 화상)
    p.fireSwordT = FIRE_SWORD.time;
    p.action = {
      name: 'ember_wave', t: 0, dur: S.dur,
      events: [{
        at: S.shot, fn: () => {
          // 판정 앞끝이 몸 가운데에서 range 까지
          w.addProj(p, {
            kind: 'wave', x: cx(p) + p.face * S.w / 2, y: p.y + p.h - S.h / 2, vx: p.face * S.speed, vy: 0, range: S.range - S.w, size: S.w, tall: S.h, max: S.max,
            coef: S.coef, elem: 'fire', kb: 160, pierce: true, order: 1, chain, seq, skill: 'ember_wave',
          });
        },
      }],
      update: stand(p),
    };
  },

  /** 3식 섬광참: 짧게 나아가 둘레를 베고 밀어냄 */
  ember_flash(w, p, chain) {
    const S = EMBER_FLASH, seq = p.emberCast?.seq, face = p.face;
    w.chainText(p, 'ember_flash', chain);
    p.action = {
      name: 'ember_flash', t: 0, dur: S.dur,
      events: [{
        at: S.hitAt, fn: () => {
          const x = cx(p), y = cy(p);
          w.addHB(p, { abs: { x: x - S.r, y: y - S.r, w: S.r * 2, h: S.r * 2 }, r: S.r, radial: true, max: S.max, coef: S.coef, elem: 'light', order: 2, chain, seq, kb: S.kb, launch: 0, life: 0.05, skill: 'ember_flash' });
          w.fx({ kind: 'ring', x, y, color: LIGHT, r0: 30, r1: S.r, life: 0.22 });
          w.fx({ kind: 'line', x1: x - face * S.forward, y1: y, x2: x + face * 60, y2: y, color: LIGHT, w: 6, life: 0.2 });
        },
      }],
      update: () => {
        const a = p.action!;
        p.face = face;
        // forward 만큼만: 판정 시점까지 나아가고 멈춤
        p.vx = a.t <= S.hitAt ? face * S.forward / S.hitAt : 0;
        if (p.vx) w.fx({ kind: 'ghost', x: p.x, y: p.y, w: p.w, h: p.h, color: LIGHT, life: 0.14 });
      },
      end: () => { p.vx = 0; },
    };
  },

  /** 4식 화륜: 설치기 */
  ember_wheel(w, p, chain) {
    const S = EMBER_WHEEL, seq = p.emberCast?.seq;
    w.chainText(p, 'ember_wheel', chain);
    p.action = {
      name: 'ember_wheel', t: 0, dur: S.dur,
      events: [{ at: S.place, fn: () => w.addWheel(p, chain, seq) }],
      update: stand(p),
    };
  },

  /** 광휘발도: 단독 알파 */
  ember_draw(w, p) {
    const S = EMBER_DRAW;
    p.action = {
      name: 'ember_draw', t: 0, dur: S.dur,
      events: [{
        at: S.hitAt, fn: () => {
          w.addHB(p, { dx: 0, dy: -60, w: S.w, h: S.h, max: S.max, coef: S.coef, elem: 'light', kb: 180, life: 0.06, skill: 'ember_draw' });
          w.fx({ kind: 'line', x1: cx(p), y1: cy(p) - 8, x2: cx(p) + p.face * S.w, y2: cy(p) - 22, color: LIGHT, w: 7, life: 0.2 });
          w.fx({ kind: 'arc', x: cx(p) + p.face * 60, y: cy(p) - 14, face: p.face, r: 62, a0: -0.7, a1: 0.7, color: LIGHT, w: 5, life: 0.2 });
        },
      }],
      update: stand(p),
    };
  },

  /** 오의 일륜십자섬: 시전 자리에 십자 4타 */
  ember_cross(w, p, chain) {
    const S = EMBER_CROSS, seq = p.emberCast?.seq, face = p.face, x = cx(p), y = cy(p);
    const wide = { x: x - S.wide.w / 2, y: y - S.wide.h / 2, w: S.wide.w, h: S.wide.h };
    const tall = { x: x - S.tall.w / 2, y: y - S.tall.h / 2, w: S.tall.w, h: S.tall.h };
    const hit = (i: number) => w.addHB(p, {
      abs: { x: wide.x, y: tall.y, w: wide.w, h: tall.h }, parts: [wide, tall], max: S.max, coef: S.coef, elem: 'light', noAttach: i > 0,
      face, order: 4, chain, seq, kb: 0, launch: -60, life: 0.05, skill: 'ember_cross',
    });
    w.float(x, p.y - 30, '오의 · 일륜십자섬', LIGHT, 20, 0.9);
    p.action = {
      name: 'ember_cross', t: 0, dur: S.dur,
      events: [{
        at: S.first, fn: () => {
          w.fx({ kind: 'cross', x, y, wide: S.wide, tall: S.tall, color: LIGHT, life: S.fade - S.first });
          hit(0);
          // 남은 타격은 동작이 끝나거나 끊겨도 나감
          for (let i = 1; i < S.hits; i++) w.later(p, S.every * i, () => hit(i));
        },
      }],
      update: stand(p),
    };
  },
};
