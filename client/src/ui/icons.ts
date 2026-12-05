// 아이템 아이콘 그림. assets/img/icon/ 아래 png 를 전부 불러 두고, 아이템의 img 경로로 찾는다.
// 받아 둔 원본 묶음(fantasy-potion-icons-main)은 빼고 읽는다.
// 그림 파일이 아직 없으면 아이템의 글자 아이콘(이모지)을 대신 보여 준다.
import { itemDef } from '@shared/data/items';

const files = import.meta.glob(['../../../assets/img/icon/**/*.png', '!**/fantasy-potion-icons-main/**'], { eager: true, import: 'default' }) as Record<string, string>;
const PREFIX = '../../../assets/img/icon/';

/** 'equipment/armor/test_armor_icon' → 그림 주소 */
export const ICON_URLS: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) ICON_URLS[path.slice(PREFIX.length, -4)] = url;

export function iconUrl(id: string): string | null {
  const img = itemDef(id)?.img;
  return (img && ICON_URLS[img]) || null;
}

/** 스킬 아이콘 (assets/img/icon/skill/<id>.png) */
export function skillIconUrl(id: string): string | null {
  return ICON_URLS[`skill/${id}`] ?? null;
}

/** 아이콘 하나 (그림 또는 이모지) */
export function itemIcon(id: string): HTMLElement {
  const url = iconUrl(id);
  if (url) {
    const img = document.createElement('img');
    img.className = 'item-ico';
    img.src = url;
    img.alt = itemDef(id)?.name ?? id;
    img.draggable = false;
    return img;
  }
  const span = document.createElement('span');
  span.className = 'item-ico emoji';
  span.textContent = itemDef(id)?.icon ?? '?';
  return span;
}

/** 장비 칸 꾸미기: 강화 수치(+n), 파괴된 장비 표시 */
export function decorateGear(cell: HTMLElement, e: { enh?: number; broken?: true }) {
  if (e.enh) {
    const s = document.createElement('span');
    s.className = 'inv-enh';
    s.textContent = `+${e.enh}`;
    cell.appendChild(s);
  }
  if (e.broken) cell.classList.add('broken');
}
