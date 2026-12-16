import { ShiftType, Team } from '../types';

export const SHIFT_LABELS: Record<ShiftType, string> = {
    M: '早班',
    P: '中班',
    N: '夜班',
    R: '休假'
};

export const SHIFT_SHORT_LABELS: Record<ShiftType, string> = {
    M: '早',
    P: '中',
    N: '夜',
    R: '休'
};

// 四班配色：底色 + 同色系深色文字，確保高對比
// 早班: 淡藍底 + 深藍字, 中班: 橘底 + 深棕字, 夜班: 灰底 + 深灰黑字, 休假: 淡紅底 + 深紅字
export const SHIFT_COLORS: Record<ShiftType, string> = {
    M: 'bg-blue-100 border border-blue-300 text-blue-900',
    P: 'bg-orange-400 text-orange-950',
    N: 'bg-gray-400 text-gray-900',
    R: 'bg-red-200 text-red-800'
};

export const SHIFT_SWATCHES: Record<ShiftType, string> = {
    M: 'bg-blue-100 border border-blue-300',
    P: 'bg-orange-400',
    N: 'bg-gray-400',
    R: 'bg-red-200'
};

// 只含底色的 class，文字顏色改用 TEAM_TEXT_COLORS
export const SHIFT_BG_CLASSES: Record<ShiftType, string> = {
    M: 'bg-blue-100 border border-blue-300',
    P: 'bg-orange-400',
    N: 'bg-gray-400',
    R: 'bg-red-200'
};

// 各斑別（A/B/C/D）固定文字色，不隨早/中/夜/休變動。
// 為確保在四種底色（淡藍、橘、灰、淡紅）皆高對比，
// 最亮的背景是橘色 #fb923c（相對亮度 0.413），
// 因此文字顏色亮度需壓到 0.02 左右，才能達到 ≥ 5:1。
// 對比（橘底/灰底/淡藍底/淡紅底）：A 6.5/5.8/12.1/10.2、B 6.6/5.9/12.3/10.4、C 6.6/5.9、D 7.1/6.3
export const TEAM_TEXT_COLORS: Record<Team, string> = {
    A: 'text-[#172554]', // 深藍 blue-950
    B: 'text-[#3b0764]', // 深紫 purple-950
    C: 'text-[#052e16]', // 深綠 green-950
    D: 'text-[#450a0a]'  // 深栗紅 red-950
};
