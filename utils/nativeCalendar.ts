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


// 原生呼叫加逾時，避免權限視窗沒跳出時畫面無限卡在「讀取中」
const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
    Promise.race([
        promise,
        new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error(`${label}逾時。請到系統「設定 → 應用程式 → 四班三輪值班表 → 權限」，把「日曆」改成允許後再試一次。`)), ms)
        )
    ]);

const isGranted = (state: unknown): boolean => String(state).toLowerCase() === 'granted';

// 先查現有權限，已允許就不再跳請求；未允許才請求（大小寫都接受）
const ensureCalendarPermission = async (plugin: Awaited<ReturnType<typeof loadPlugin>>, onStatus?: (msg: string) => void): Promise<void> => {
    onStatus?.('正在檢查日曆權限…');
    try {
        const states = await withTimeout(plugin.checkAllPermissions(), 5000, '檢查日曆權限');
        const record = states as unknown as Record<string, unknown>;
        const read = record['readCalendar'];
        const write = record['writeCalendar'];
        if (isGranted(read) && isGranted(write)) return;
    } catch { /* 查不到就走請求流程 */ }
    onStatus?.('正在請求日曆權限，請在跳出的視窗按允許…');
    const { result } = await withTimeout(plugin.requestFullCalendarAccess(), 20000, '請求日曆權限');
    if (!isGranted(result)) {
        throw new Error('未取得日曆權限。請到系統「設定 → 應用程式 → 四班三輪值班表 → 權限」，把「日曆」改成允許後再試一次。');
    }
};

// 取得日曆權限並列出可寫入的日曆（Google 帳號的日曆排前面，方便選對同步目標）
export const loadNativeCalendars = async (onStatus?: (msg: string) => void): Promise<NativeCalendarOption[]> => {
    const plugin = await loadPlugin();
    let calendars;
    try {
        // 已手動允許權限時直接讀清單，跳過可能卡住的權限請求流程
        onStatus?.('正在讀取手機日曆清單…');
        ({ calendars } = await withTimeout(plugin.listCalendars(), 10000, '讀取日曆清單'));
        if (!calendars || calendars.length === 0) throw new Error('empty');
    } catch {
        await ensureCalendarPermission(plugin, onStatus);
        onStatus?.('正在讀取手機日曆清單…');
        ({ calendars } = await withTimeout(plugin.listCalendars(), 10000, '讀取日曆清單'));
    }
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
    await ensureCalendarPermission(plugin);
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
