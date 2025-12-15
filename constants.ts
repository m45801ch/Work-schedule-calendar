import { ShiftType, Team } from './types';

// Base Date: Dec 15, 2025
export const BASE_DATE = new Date(2025, 11, 15);

// Cycle Definition (20 Days)
export const CYCLE_PATTERN: ShiftType[] = [
    'M','M','M','M','M', // 0-4
    'R','R',             // 5-6
    'N','N','N','N','N', // 7-11
    'R',                 // 12
    'P','P','P','P','P', // 13-17
    'R','R'              // 18-19
];

// Team offsets relative to the Cycle at Base Date
export const TEAM_INDICES_AT_BASE: Record<Team, number> = {
    'A': 8,
    'B': 3,
    'C': 18,
    'D': 13
};

export const TEAMS: Team[] = ['A', 'B', 'C', 'D'];

export const FIXED_HOLIDAYS: Record<string, string> = {
    '01-01': '元旦',
    '02-28': '和平紀念日',
    '04-04': '兒童節',
    '04-05': '清明節',
    '05-01': '勞動節',
    '10-10': '國慶日',
    '12-25': '行憲紀念日'
};

export const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];
