import { Capacitor, registerPlugin } from '@capacitor/core';
import { ShiftEvent } from './exportSchedule';

export interface NativeImportResult {
    created: number;
    skipped: number;
    failed: number;
    calendarAccount?: string;
    verified?: number;
}

// 只有 Android／iOS App 內才有原生日曆可寫；網站與 PWA 回傳 false
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

export interface NativeCalendarOption {
    id: number;
    title: string;
    account: string;
    primary: boolean;
    sync?: boolean;
    visible?: boolean;
}

interface ShiftCalendarPlugin {
    listCalendars(): Promise<{ calendars: NativeCalendarOption[] }>;
    writeEvents(options: {
        calendarId: number;
        events: {
            title: string;
            description: string;
            start: number;
            end: number;
            allDay: boolean;
            reminderMinutes: number;
        }[];
    }): Promise<NativeImportResult>;
    deleteEvents(options: { from: number; to: number; calendarId: number; teams: string }): Promise<{ deleted: number; calendarAccount?: string }>;
}

// App 內自製原生插件（ShiftCalendarPlugin.java），直接寫入預設日曆並去重
const ShiftCalendar = registerPlugin<ShiftCalendarPlugin>('ShiftCalendar');

export const importEventsToNativeCalendar = async (
    calendarId: number,
    events: ShiftEvent[],
    reminderMinutes: number | null,
    onProgress?: (done: number, total: number) => void
): Promise<NativeImportResult> => {
    if (events.length === 0) return { created: 0, skipped: 0, failed: 0 };
    onProgress?.(0, events.length);
    const result = await ShiftCalendar.writeEvents({
        calendarId,
        events: events.map(e => ({
            title: e.title,
            description: e.description,
            // Android 全天事件的 DTSTART/DTEND 必須是 UTC 午夜，
            // 直接用本地午夜（台北 = 前一天 16:00 UTC）會讓休假顯示到前一天
            start: e.isAllDay
                ? Date.UTC(e.start.getFullYear(), e.start.getMonth(), e.start.getDate())
                : e.start.getTime(),
            end: e.isAllDay
                ? Date.UTC(e.end.getFullYear(), e.end.getMonth(), e.end.getDate())
                : e.end.getTime(),
            allDay: e.isAllDay,
            reminderMinutes: !e.isAllDay && reminderMinutes ? reminderMinutes : 0
        }))
    });
    onProgress?.(events.length, events.length);
    return result;
};

// 移除區間內本 App 寫入的班表行程（只刪所選班別的早/中/夜/休假標題）
export const deleteNativeShiftEvents = async (from: Date, to: Date, calendarId: number, teams: string[]): Promise<{ deleted: number; calendarAccount?: string }> =>
    ShiftCalendar.deleteEvents({ from: from.getTime(), to: to.getTime(), calendarId, teams: teams.join('') });

export const loadNativeCalendars = async (): Promise<NativeCalendarOption[]> => {
    const { calendars } = await ShiftCalendar.listCalendars();
    return calendars.sort((a, b) => Number(b.primary) - Number(a.primary));
};
