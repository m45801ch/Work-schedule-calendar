import { BASE_DATE, CYCLE_PATTERN, TEAM_INDICES_AT_BASE, TEAMS } from '../constants';
import { DailyRoster, ShiftType, Team } from '../types';
import { getTaiwanHolidayName, getMakeupWorkdayName } from './taiwanCalendar';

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
    return getTaiwanHolidayName(date);
}

// 補班日（補行上班／調整上班）名稱
export function getMakeupWorkday(date: Date): string | null {
    return getMakeupWorkdayName(date);
}

export { ensureHolidayYears } from './taiwanCalendar';

export function getDaysInMonth(year: number, month: number): Date[] {
    const date = new Date(year, month, 1);
    const days: Date[] = [];
    while (date.getMonth() === month) {
        days.push(new Date(date));
        date.setDate(date.getDate() + 1);
    }
    return days;
}
