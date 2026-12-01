// 미니게임 수치 (2026-12-01)

/**
 * 야바위 (1장 Q12-2 브람): 컵 3개 중 돌멩이 든 컵 맞히기. 시나리오 "매우 빠르게, 아주 어렵게".
 * show = 처음에 돌멩이를 보여 주는 시간(ms), swaps = 섞는 횟수, swapMs = 한 번 섞는 시간(ms, 점점 빨라져서 마지막엔 fastMs)
 */
export const SHELL_GAME = { cups: 3, show: 1200, swaps: 16, swapMs: 260, fastMs: 130 };

/** 학교 앞 브람(테스트 체험용, 2026-12-02 유저): 야바위에 지면 HP 를 이만큼 깎고 살짝 튕겨 나감 */
export const SHELL_LOSE_DMG = 10;
