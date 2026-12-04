// 왼쪽 위 메뉴의 선 아이콘 (UI 「신입생 등록부」). 색은 글자색을 따라감
const svg = (d: string) => `<svg class="line-ico" viewBox="0 0 24 24">${d}</svg>`;

export const LINE_ICONS = {
  char: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'),
  inv: svg('<path d="M6 9h12l1 11H5z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/>'),
  equip: svg('<path d="M8 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4-3c-1 2-7 2-8 0z"/>'),
  skill: svg('<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/>'),
  quest: svg('<path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6"/>'),
  boss: svg('<path d="M5 11a7 7 0 0 1 14 0v4l-3 2v3H8v-3l-3-2z"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/>'),
  map: svg('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  notice: svg('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 1H4z"/><path d="M10 21h4"/>'),
  home: svg('<path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/>'),
  full: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
};
