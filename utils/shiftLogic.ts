import { BASE_DATE, CYCLE_PATTERN, TEAM_INDICES_AT_BASE, TEAMS, FIXED_HOLIDAYS, HOLIDAYS_BY_YEAR } from '../constants';
import { DailyRoster, ShiftType, Team } from '../types';

export function getShiftForTeam(team: Team, targetDate: Date): ShiftType {
    // Calculate difference in days. 
    // We use Math.floor on the difference in timestamps to ensure we get full days.
    // We must handle the timezone offset if we were working with UTC, but here we assume local time consistency.
    // To be safe, we can strip time components.
    const start = new Date(BASE_DATE.getFullYear(), BASE_DATE.getMonth(), BASE_DATE.getDate());
    const target = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    
    const diffTime = target.getTime() - start.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    const baseIndex = TEAM_INDICES_AT_BASE[team];
    let targetIndex = (baseIndex + diffDays) % 20;
    
    // Handle negative modulo for dates before base date
    if (targetIndex < 0) {
        targetIndex += 20;
    }

    return CYCLE_PATTERN[targetIndex];
}

export function getDailyRoster(date: Date): DailyRoster {
    const roster: DailyRoster = { N: [], M: [], P: [], R: [] };
    TEAMS.forEach(team => {
        const shift = getShiftForTeam(team, date);
        roster[shift].push(team);
    });
    return roster;
}

export function isTaiwanHoliday(date: Date): string | null {
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const d = date.getDate().toString().padStart(2, '0');
    const key = `${m}-${d}`;
    // 優先使用行政院人事行政總處公告的當年度放假日表（含農曆節日與補假）
    const yearTable = HOLIDAYS_BY_YEAR[date.getFullYear()];
    if (yearTable && yearTable[key]) {
        return yearTable[key];
    }
    return FIXED_HOLIDAYS[key] || null;
}

export function getDaysInMonth(year: number, month: number): Date[] {
    const date = new Date(year, month, 1);
    const days: Date[] = [];
    while (date.getMonth() === month) {
        days.push(new Date(date));
        date.setDate(date.getDate() + 1);
    }
    return days;
}
