import { Capacitor } from '@capacitor/core';
import { ShiftEvent } from './exportSchedule';

export interface NativeCalendarOption {
    id: string;
    title: string;
    accountName: string | null;
}

export interface NativeImportResult {
    created: number;
    skipped: number;
    failed: number;
}

// 只有 Android／iOS App 內才有原生日曆可寫；網站與 PWA 回傳 false
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

const loadPlugin = async () => {
    const { CapacitorCalendar } = await import('@ebarooni/capacitor-calendar');
    return CapacitorCalendar;
};

// 取得日曆權限並列出可寫入的日曆（Google 帳號的日曆排前面，方便選對同步目標）
export const loadNativeCalendars = async (): Promise<NativeCalendarOption[]> => {
    const plugin = await loadPlugin();
    const { result } = await plugin.requestFullCalendarAccess();
    if (result !== 'granted') {
        throw new Error('未取得日曆權限，請在系統設定允許本 App 存取日曆後再試');
    }
    const { calendars } = await plugin.listCalendars();
    return calendars
        .filter(cal => cal.allowsContentModifications !== false)
        .map(cal => ({
            id: cal.id,
            title: cal.title || cal.internalTitle || '未命名日曆',
            accountName: cal.accountName
        }))
        .sort((a, b) => {
            const score = (cal: NativeCalendarOption) => (cal.accountName?.includes('@') ? 0 : 1);
            return score(a) - score(b);
        });
};

const dateKey = (title: string, date: Date): string =>
    `${title}|${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

const utcDateKey = (title: string, time: number): string => {
    const d = new Date(time);
    return `${title}|${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
};

// 逐筆寫入手機日曆；寫入前先查目標日曆在區間內的既有事件，
// 標題＋日期相同就跳過，避免重複匯入越匯越多。
export const importEventsToNativeCalendar = async (
    calendarId: string,
    events: ShiftEvent[],
    reminderMinutes: number | null,
    onProgress?: (done: number, total: number) => void
): Promise<NativeImportResult> => {
    const plugin = await loadPlugin();
    const { result } = await plugin.requestFullCalendarAccess();
    if (result !== 'granted') {
        throw new Error('未取得日曆權限，請在系統設定允許本 App 存取日曆後再試');
    }
    if (events.length === 0) return { created: 0, skipped: 0, failed: 0 };

    const from = Math.min(...events.map(e => e.start.getTime())) - 86400000;
    const to = Math.max(...events.map(e => e.end.getTime())) + 86400000;
    const { result: existing } = await plugin.listEventsInRange({ from, to, calendarIds: [calendarId] });
    const existingKeys = new Set<string>();
    existing.forEach(ev => {
        existingKeys.add(dateKey(ev.title, new Date(ev.startDate)));
        existingKeys.add(utcDateKey(ev.title, ev.startDate));
    });

    let created = 0;
    let skipped = 0;
    let failed = 0;
    for (let i = 0; i < events.length; i++) {
        const event = events[i];
        if (existingKeys.has(dateKey(event.title, event.start))) {
            skipped++;
        } else {
            try {
                await plugin.createEvent({
                    calendarId,
                    title: event.title,
                    description: event.description,
                    startDate: event.start.getTime(),
                    endDate: event.end.getTime(),
                    isAllDay: event.isAllDay,
                    uid: event.uid,
                    alerts: !event.isAllDay && reminderMinutes ? [reminderMinutes] : undefined
                });
                created++;
                existingKeys.add(dateKey(event.title, event.start));
            } catch {
                failed++;
            }
        }
        if (onProgress && (i % 10 === 0 || i === events.length - 1)) {
            onProgress(i + 1, events.length);
        }
    }
    return { created, skipped, failed };
};
