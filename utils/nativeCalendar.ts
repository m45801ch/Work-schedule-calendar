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

// Ionic 官方 @capacitor/calendar（先前社群插件在真機上權限流程卡住，改用官方）
const loadPlugin = async () => {
    const { Calendar } = await import('@capacitor/calendar');
    return Calendar;
};

// 原生呼叫加逾時，避免畫面無限卡在「讀取中」
const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
    Promise.race([
        promise,
        new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error(`${label}逾時。請到系統「設定 → 應用程式 → 四班三輪值班表 → 權限」，把「日曆」改成允許後再試一次。`)), ms)
        )
    ]);

const isGranted = (state: unknown): boolean => String(state).toLowerCase() === 'granted';

const ensureCalendarPermission = async (
    plugin: Awaited<ReturnType<typeof loadPlugin>>,
    onStatus?: (msg: string) => void
): Promise<void> => {
    onStatus?.('正在檢查日曆權限…');
    try {
        const status = await withTimeout(plugin.checkPermissions(), 5000, '檢查日曆權限');
        if (isGranted(status.readCalendar) && isGranted(status.writeCalendar)) return;
    } catch { /* 查不到就走請求流程 */ }
    onStatus?.('正在請求日曆權限，請在跳出的視窗按允許…');
    const status = await withTimeout(plugin.requestPermissions(), 20000, '請求日曆權限');
    if (!isGranted(status.readCalendar) || !isGranted(status.writeCalendar)) {
        throw new Error('未取得日曆權限。請到系統「設定 → 應用程式 → 四班三輪值班表 → 權限」，把「日曆」改成允許後再試一次。');
    }
};

// 列出可寫入的日曆（主要日曆排前面，通常是 Google 帳號的預設日曆）
export const loadNativeCalendars = async (onStatus?: (msg: string) => void): Promise<NativeCalendarOption[]> => {
    const plugin = await loadPlugin();
    await ensureCalendarPermission(plugin, onStatus);
    onStatus?.('正在讀取手機日曆清單…');
    const { calendars } = await withTimeout(plugin.listCalendars(), 10000, '讀取日曆清單');
    return calendars
        .map(cal => ({
            id: cal.id,
            title: cal.displayName || cal.name || '未命名日曆',
            accountName: cal.isPrimary ? '主要日曆' : null,
            isPrimary: !!cal.isPrimary
        }))
        .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
        .map(({ id, title, accountName }) => ({ id, title, accountName }));
};

const dateKey = (title: string, date: Date): string =>
    `${title}|${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

const utcDateKey = (title: string, time: number): string => {
    const d = new Date(time);
    return `${title}|${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
};

// 逐筆寫入手機日曆；寫入前先查區間內的既有事件，
// 標題＋日期相同就跳過，避免重複匯入越匯越多。
export const importEventsToNativeCalendar = async (
    calendarId: string,
    events: ShiftEvent[],
    reminderMinutes: number | null,
    onProgress?: (done: number, total: number) => void
): Promise<NativeImportResult> => {
    const plugin = await loadPlugin();
    await ensureCalendarPermission(plugin);
    if (events.length === 0) return { created: 0, skipped: 0, failed: 0 };

    const from = Math.min(...events.map(e => e.start.getTime())) - 86400000;
    const to = Math.max(...events.map(e => e.end.getTime())) + 86400000;
    const existingKeys = new Set<string>();
    try {
        const { events: existing } = await withTimeout(
            plugin.findEvents({ startDate: from, endDate: to }), 30000, '查詢既有事件');
        existing
            .filter(ev => !ev.calendarId || ev.calendarId === calendarId)
            .forEach(ev => {
                if (!ev.title) return;
                existingKeys.add(dateKey(ev.title, new Date(ev.startDate)));
                existingKeys.add(utcDateKey(ev.title, ev.startDate));
            });
    } catch { /* 查不到既有事件就直接寫入 */ }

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
                    notes: event.description,
                    startDate: event.start.getTime(),
                    endDate: event.end.getTime(),
                    isAllDay: event.isAllDay,
                    firstReminderMinutes: !event.isAllDay && reminderMinutes ? reminderMinutes : undefined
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
