import { Capacitor, registerPlugin } from '@capacitor/core';
import { ShiftEvent } from './exportSchedule';

export interface NativeImportResult {
    created: number;
    skipped: number;
    failed: number;
}

// 只有 Android／iOS App 內才有原生日曆可寫；網站與 PWA 回傳 false
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

interface ShiftCalendarPlugin {
    writeEvents(options: {
        events: {
            title: string;
            description: string;
            start: number;
            end: number;
            allDay: boolean;
            reminderMinutes: number;
        }[];
    }): Promise<NativeImportResult>;
}

// App 內自製原生插件（ShiftCalendarPlugin.java），直接寫入預設日曆並去重
const ShiftCalendar = registerPlugin<ShiftCalendarPlugin>('ShiftCalendar');

export const importEventsToNativeCalendar = async (
    _calendarId: string,
    events: ShiftEvent[],
    reminderMinutes: number | null,
    onProgress?: (done: number, total: number) => void
): Promise<NativeImportResult> => {
    if (events.length === 0) return { created: 0, skipped: 0, failed: 0 };
    onProgress?.(0, events.length);
    const result = await ShiftCalendar.writeEvents({
        events: events.map(e => ({
            title: e.title,
            description: e.description,
            start: e.start.getTime(),
            end: e.end.getTime(),
            allDay: e.isAllDay,
            reminderMinutes: !e.isAllDay && reminderMinutes ? reminderMinutes : 0
        }))
    });
    onProgress?.(events.length, events.length);
    return result;
};
