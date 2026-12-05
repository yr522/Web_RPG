// 마법사 캐스팅 공통 (마법사 기본 스킬·엘리멘탈리스트가 같이 씀)
import { EL_RESON } from '../../data/job';
import type { PlayerState } from '../entities';

/** 캐스팅 시간 배율: 마력 해방 중 절반, 아르카나(오원소 공명) 중첩당 감소 */
export const castMult = (p: PlayerState) => (p.buffT > 0 ? 0.5 : 1) * (1 - EL_RESON.cast * p.arcana.n);

/** 캐스팅(이동 불가·슈퍼아머)이 끝나면 onCast */
export function castAction(p: PlayerState, name: string, time: number, onCast: () => void) {
  p.action = { name: 'cast', skill: name, t: 0, dur: time * castMult(p), superArmor: true, cast: true, update: () => { p.vx = 0; }, end: onCast };
}
