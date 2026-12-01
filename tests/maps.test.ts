import { describe, it, expect } from 'vitest';
import { MAPS } from '../shared/data/maps';

describe('맵 연결 (마을이 길의 중심)', () => {
  const to = (a: string) => MAPS[a as keyof typeof MAPS].portals.map(p => p.to);
  it('마을 → 학교 · 영지 가도 · 채집 공간', () => {
    expect(to('town')).toEqual(expect.arrayContaining(['school', 'road', 'gather_test']));
  });
  it('학교에는 가도·채집 포탈이 없음', () => {
    expect(to('school')).not.toContain('road');
    expect(to('school')).not.toContain('gather_test');
  });
  it('가도·채집 공간은 마을로 돌아옴', () => {
    expect(to('road')).toContain('town');
    expect(to('gather_test')).toContain('town');
  });
  it('포탈 도착 높이에 발판이 있음 (채집 포탈 ↔ 마을 2층)', () => {
    const g = MAPS.town.portals.find(p => p.to === 'gather_test')!;
    const plat = MAPS.town.platforms.find(pl => g.x >= pl.x && g.x <= pl.x + pl.w);
    expect(plat?.y).toBe(g.y);
  });
});

describe('지도(M) 데이터', () => {
  it('모든 맵이 지도 어딘가에 있음', async () => {
    const { findMapNode } = await import('../shared/data/worldmap');
    const missing = Object.keys(MAPS).filter(id => !findMapNode(id as keyof typeof MAPS));
    expect(missing).toEqual([]);
  });
  it('영지 가도는 마을의 오른쪽 위 (오르막길)', async () => {
    const { MAP_REGIONS } = await import('../shared/data/worldmap');
    const ns = MAP_REGIONS.find(r => r.id === 'outside')!.nodes;
    const town = ns.find(n => n.id === 'town')!, road = ns.find(n => n.id === 'road')!;
    expect(road.x).toBeGreaterThan(town.x);
    expect(road.y).toBeLessThan(town.y);
  });
});
