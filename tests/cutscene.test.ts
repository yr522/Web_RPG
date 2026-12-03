// 컷신 틀: 재생 중 막기(맵 이동·피해), 도중에 끄면 처음부터, 끝나면 풀림
import { describe, expect, it } from 'vitest';
import { LocalSession } from '../client/src/session/LocalSession';
import { emptyCommand } from '../shared/sim/types';
import { newSave, type SaveData } from '../shared/sim/save';
import type { Store } from '../shared/store/Store';

const store = { load: async () => null, save: async () => {}, clear: async () => {} } as unknown as Store;
const start = (s: SaveData) => new LocalSession(s, store);

describe('컷신 재생 중', () => {
  it('귀환·포탈·보스 이동·버리기를 막고, 컷신의 장면 전환만 됨', () => {
    const s = newSave('t', 'warrior', 'M');
    s.map = 'town';
    const ses = start(s);
    ses.beginCutscene('c1_raid');
    expect(ses.returnHome()).toBe(false);
    ses.takePortal('road', 100);
    expect(ses.world.mapId).toBe('town');
    expect(ses.dropBag(0)).toBe(false);
    ses.cutGo('town_raid', 840);
    expect(ses.world.mapId).toBe('town_raid');
    expect(ses.world.cinematic).toBe(true);
    ses.endCutscene();
    expect(s.cutscene).toBeUndefined();
    ses.takePortal('town', 100);
    expect(ses.world.mapId).toBe('town');
  });
  it('몬스터에 겹쳐 있어도 안 다침', () => {
    const s = newSave('t', 'warrior', 'M');
    s.map = 'field';
    const ses = start(s);
    ses.beginCutscene('test');
    const p = ses.me(), hp = p.hp, e = ses.world.enemies[0];
    for (let i = 0; i < 60; i++) { p.x = e.x; p.y = e.y; ses.world.step(new Map([['p1', emptyCommand()]])); }
    expect(p.hp).toBe(hp);
  });
  it('도중에 끄면 시작한 자리로 돌아가고, 다시 틀 컷신이 남음', () => {
    const s = newSave('t', 'warrior', 'M');
    s.map = 'town';
    const ses = start(s);
    ses.beginCutscene('c1_raid');
    ses.cutGo('town_raid', 840);
    s.flags.c1_raid = 1;
    s.gold += 500;
    const again = start(s);
    expect(again.world.mapId).toBe('town');
    expect(s.cutscene?.id).toBe('c1_raid');
    // 중간에 바뀐 것은 시작할 때로
    expect(s.flags.c1_raid).toBeUndefined();
    expect(s.gold).toBe(newSave('t', 'warrior', 'M').gold);
  });
});
