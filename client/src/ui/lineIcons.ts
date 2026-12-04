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
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>'),
  craft: svg('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M8 15h8"/>'),
  codex: svg('<path d="M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1z"/><path d="M12 6v14"/>'),
  achieve: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4c0 3 2 5 4 5M16 6h4c0 3-2 5-4 5M12 13v4M8 20h8"/>'),
  mount: svg('<path d="M3 8h13l-2 7H5z"/><path d="M16 8l2-3h3"/><circle cx="7" cy="19" r="2"/><circle cx="13" cy="19" r="2"/>'),
  growth: svg('<path d="M4 20h16"/><path d="m5 15 5-5 3 3 6-7"/><path d="M14 6h5v5"/>'),
  test: svg('<path d="M14 4a5 5 0 0 0-5 6l-6 6 3 3 6-6a5 5 0 0 0 6-6l-3 3-3-3 3-3z"/>'),
  chars: svg('<circle cx="9" cy="9" r="3"/><path d="M3 20c1-4 3-6 6-6s5 2 6 6"/><path d="M16 6a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6"/>'),
};
