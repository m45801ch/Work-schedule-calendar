export type Team = 'A' | 'B' | 'C' | 'D';
export type ShiftType = 'M' | 'P' | 'N' | 'R';

export interface DailyRoster {
  M: Team[];
  P: Team[];
  N: Team[];
  R: Team[];
}

export interface DayInfo {
  date: Date;
  dayOfMonth: number;
  dayOfWeek: number;
  holidayName: string | null;
  roster: DailyRoster;
  isToday: boolean;
}
