// 지도 창(M) 데이터: 지역 6곳, 지역마다 맵 자리(도형 지도). 그림이 생기면 배경만 바꾸면 됨.
// 좌표는 지역 지도 1000 × 640 칸 기준 (왼쪽 위가 0, 0). 연결선은 포탈 정보(maps.ts)에서 자동으로 만든다.
import { MAPS, type MapId } from './maps';

export type MapKind = 'town' | 'field' | 'indoor' | 'dungeon' | 'boss';
export interface MapNode {
  id: MapId;
  /** 같은 자리로 치는 다른 맵 (이야기에 따라 바뀌는 맵, 임시 장면 맵) */
  also?: MapId[];
  x: number; y: number;
  kind: MapKind;
}
export interface MapRegion { id: string; name: string; nodes: MapNode[] }

export const MAP_W = 1000, MAP_H = 640;

export const MAP_REGIONS: MapRegion[] = [
  {
    // 4. 마법 학교 바깥 + 마을에서 난 길 (왼쪽 숲 · 오른쪽 위 가도) ~ 광산 입구
    id: 'outside', name: '학교 바깥',
    nodes: [
      { id: 'school', x: 440, y: 500, kind: 'town' },
      { id: 'town', x: 640, y: 500, kind: 'town', also: ['town_raid'] },
      { id: 'gather_test', x: 640, y: 600, kind: 'field' },
      // 마을 → 영지 가도: 오르막길이라 오른쪽 위로
      { id: 'road', x: 760, y: 390, kind: 'field' },
      { id: 'swamp', x: 880, y: 270, kind: 'field' },
      // 학교 뒷숲 쪽 길 (왼쪽)
      { id: 'field', x: 270, y: 500, kind: 'field' },
      { id: 'field2', x: 150, y: 420, kind: 'field' },
      { id: 'honey_field', x: 80, y: 540, kind: 'field' },
      { id: 'bee_farm', x: 190, y: 610, kind: 'field' },
      { id: 'crossroad', x: 150, y: 290, kind: 'field' },
      { id: 'guard_a', x: 310, y: 210, kind: 'field', also: ['guard_a_quiet'] },
      { id: 'guard_b', x: 470, y: 150, kind: 'field' },
      { id: 'workshop_gate', x: 630, y: 90, kind: 'field' },
    ],
  },
  {
    // 1. 마법 학교 안
    id: 'school_in', name: '마법 학교 안',
    nodes: [
      { id: 'school_hall', x: 330, y: 320, kind: 'indoor' },
      { id: 'dorm', x: 330, y: 130, kind: 'indoor' },
      { id: 'my_workshop', x: 130, y: 220, kind: 'indoor' },
      { id: 'auditorium', x: 130, y: 420, kind: 'indoor' },
      { id: 'school_hallway', x: 560, y: 320, kind: 'indoor' },
      { id: 'classroom_sword', x: 820, y: 150, kind: 'indoor' },
      { id: 'classroom_magic', x: 820, y: 320, kind: 'indoor' },
      { id: 'classroom_bow', x: 820, y: 490, kind: 'indoor' },
      // 훈련동 (학교 앞마당에서 들어감)
      { id: 'training_wing', x: 330, y: 540, kind: 'indoor', also: ['training_under', 'training_trial', 'void_space'] },
      { id: 'training', x: 150, y: 590, kind: 'indoor' },
      { id: 'training_room', x: 510, y: 590, kind: 'indoor', also: ['training_joint', 'training_joint2'] },
    ],
  },
  {
    // 2. 갱도 안 (공방 · 공방 지하 · 잊힌 공방)
    id: 'tunnel', name: '갱도 안',
    nodes: [
      { id: 'workshop', x: 150, y: 320, kind: 'indoor' },
      { id: 'under', x: 400, y: 320, kind: 'indoor', also: ['under_trial', 'under_cleared'] },
      { id: 'golem_room', x: 660, y: 170, kind: 'boss', also: ['golem_scene'] },
      { id: 'dungeon1', x: 540, y: 470, kind: 'dungeon' },
      { id: 'dungeon2', x: 720, y: 470, kind: 'dungeon' },
      { id: 'dungeon3', x: 900, y: 470, kind: 'boss' },
    ],
  },
  {
    // 3. 광산 안 (미완, 지금 있는 맵만 한 줄로)
    id: 'mine', name: '광산 안',
    nodes: [
      { id: 'mine_entry', x: 150, y: 320, kind: 'indoor' },
      { id: 'mine_mid', x: 450, y: 320, kind: 'indoor' },
      { id: 'refinery', x: 750, y: 320, kind: 'indoor' },
    ],
  },
  {
    // 5. 숲속 까마귀단 아지트 (1장 중부, 2026-12-01)
    id: 'hideout', name: '까마귀단 아지트',
    nodes: [
      { id: 'hideout_gate', x: 800, y: 320, kind: 'field' },
      { id: 'hideout', x: 500, y: 320, kind: 'town', also: ['hideout_empty'] },
      { id: 'hideout_back', x: 200, y: 320, kind: 'field' },
      { id: 'hideout_store', x: 200, y: 150, kind: 'boss' },
    ],
  },
  {
    // 6. 붉은 바람 협곡 ~ 버려진 옛 수문 관리소 (1장 하부)
    id: 'canyon', name: '붉은 바람 협곡',
    nodes: [
      { id: 'canyon', x: 320, y: 320, kind: 'field', also: ['canyon_trial', 'canyon_trial2', 'canyon_rest'] },
      { id: 'outpost', x: 600, y: 320, kind: 'boss', also: ['outpost_scene'] },
      // 협곡 5층에서 위로: 단풍 벼랑길 ~ 수련터 ~ 감나무 숲 ~ 단풍 안개숲 ~ 깊은 골짜기 (검사 1막)
      { id: 'maple_path', x: 260, y: 150, kind: 'field' },
      { id: 'maple_ridge', x: 420, y: 150, kind: 'field', also: ['maple_spar'] },
      { id: 'maple_grove', x: 580, y: 150, kind: 'field' },
      { id: 'maple_mist', x: 740, y: 150, kind: 'field' },
      { id: 'maple_deep', x: 900, y: 150, kind: 'field' },
      { id: 'sluice1', x: 350, y: 470, kind: 'dungeon' },
      { id: 'sluice2', x: 620, y: 470, kind: 'dungeon' },
      { id: 'reservoir', x: 820, y: 470, kind: 'boss', also: ['reservoir_scene'] },
    ],
  },
];

/** 맵 → 그 맵이 있는 지역과 자리 (이야기 따라 바뀌는 맵도 같은 자리) */
export function findMapNode(map: MapId): { region: MapRegion; node: MapNode } | null {
  for (const region of MAP_REGIONS) {
    const node = region.nodes.find(n => n.id === map || n.also?.includes(map));
    if (node) return { region, node };
  }
  return null;
}

/** 한 지역의 연결선: 지역 안 맵끼리 (포탈 방향 상관없이 한 줄) + 지역 밖으로 나가는 문 */
export function regionLinks(region: MapRegion) {
  const inside = new Set<string>();
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const edges = new Map<string, [string, string]>();
  const exits = new Map<string, { from: string; to: MapId }>();
  for (const n of region.nodes) { inside.add(n.id); for (const a of n.also ?? []) inside.add(a); }
  const canon = (m: MapId) => region.nodes.find(n => n.id === m || n.also?.includes(m))?.id;
  for (const n of region.nodes) {
    for (const m of [n.id, ...(n.also ?? [])]) {
      const def = MAPS[m];
      if (!def) continue;
      // '나가기'(던전 방에서 공방 지하로 빠지는 문)는 선으로 안 그림: 방끼리 이어지는 선만
      const ps = def.portals.filter(p => p.label !== '나가기');
      const targets = [...ps.map(p => p.to), ...ps.flatMap(p => p.choose?.map(c => c.to) ?? [])];
      for (const t of targets) {
        const tc = canon(t);
        if (tc === n.id) continue;
        if (tc) edges.set(key(n.id, tc), [n.id, tc]);
        else if (findMapNode(t) && t !== 'golem_scene') exits.set(`${n.id}>${t}`, { from: n.id, to: findMapNode(t)!.node.id });
      }
    }
  }
  // 같은 목적지로 가는 문은 한 번만
  const seen = new Set<string>();
  const outs = [...exits.values()].filter(e => { const k = `${e.from}>${e.to}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return { edges: [...edges.values()], exits: outs };
}
