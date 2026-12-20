import { FIXED_HOLIDAYS, HOLIDAYS_BY_YEAR } from '../constants';

// 自動抓取開源 TaiwanCalendar（ruyut/TaiwanCalendar）的年度行事曆 JSON
// 資料來源：政府資料開放平臺（行政院人事行政總處辦公日曆表）
export interface TaiwanCalendarDay {
    date: string;
    week: string;
    isHoliday: boolean;
    description: string;
}

const CDN_BASE = 'https://cdn.jsdelivr.net/gh/ruyut/TaiwanCalendar/data';
const CACHE_PREFIX = 'taiwan-calendar-v1:';

// 記憶體快取：年份 -> (YYYYMMDD -> 該日資料)
const memoryCache = new Map<number, Map<string, TaiwanCalendarDay>>();
const inflight = new Map<number, Promise<Map<string, TaiwanCalendarDay>>>();

const toKey = (date: Date): string => {
    const y = date.getFullYear();
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const d = date.getDate().toString().padStart(2, '0');
    return `${y}${m}${d}`;
};

const toMap = (list: TaiwanCalendarDay[]): Map<string, TaiwanCalendarDay> => {
    const map = new Map<string, TaiwanCalendarDay>();
    for (const item of list) {
        if (item && typeof item.date === 'string') {
            map.set(item.date, item);
        }
    }
    return map;
};

const readLocalCache = (year: number): TaiwanCalendarDay[] | null => {
    try {
        const raw = window.localStorage.getItem(`${CACHE_PREFIX}${year}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch {
        return null;
    }
};

const writeLocalCache = (year: number, list: TaiwanCalendarDay[]) => {
    try {
        window.localStorage.setItem(`${CACHE_PREFIX}${year}`, JSON.stringify(list));
    } catch {
        // localStorage 可能已滿或被停用，忽略
    }
};

// 取得單一年度資料（優先記憶體 -> localStorage -> CDN），失敗時退回 localStorage 或內建資料
export function ensureHolidayYear(year: number): Promise<Map<string, TaiwanCalendarDay>> {
    const cached = memoryCache.get(year);
    if (cached) return Promise.resolve(cached);

    const pending = inflight.get(year);
    if (pending) return pending;

    const task = (async () => {
        let list: TaiwanCalendarDay[] | null = null;
        try {
            // 加上逾時：CDN 慢或斷網時不要卡住匯出，直接退回快取或內建假日表
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);
            let res: Response;
            try {
                res = await fetch(`${CDN_BASE}/${year}.json`, { cache: 'no-cache', signal: controller.signal });
            } finally {
                clearTimeout(timer);
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            if (Array.isArray(json) && json.length > 0) {
                list = json as TaiwanCalendarDay[];
                writeLocalCache(year, list);
            }
        } catch {
            // 網路失敗時使用 localStorage 或內建資料
        }
        if (!list) {
            list = readLocalCache(year);
        }
        const map = toMap(list ?? []);
        memoryCache.set(year, map);
        return map;
    })();

    inflight.set(year, task);
    task.finally(() => inflight.delete(year));
    return task;
}

export function ensureHolidayYears(years: number[]): Promise<void> {
    const unique = Array.from(new Set(years.filter(y => Number.isFinite(y))));
    return Promise.all(unique.map(y => ensureHolidayYear(y).catch(() => new Map()))).then(() => undefined);
}

// 是否已載入該年度遠端資料
export function hasRemoteYear(year: number): boolean {
    const map = memoryCache.get(year);
    return !!map && map.size > 0;
}

const getItem = (date: Date): TaiwanCalendarDay | undefined => {
    const map = memoryCache.get(date.getFullYear());
    if (!map) return undefined;
    return map.get(toKey(date));
};

// 找出「補假」對應的節日名稱（往前後找最近的已命名假日，略過其他補假日）
const resolveMakeupName = (date: Date): string => {
    for (let delta = 1; delta <= 6; delta++) {
        for (const sign of [1, -1]) {
            const probe = new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta * sign);
            const item = getItem(probe);
            if (item && item.isHoliday && item.description && item.description !== '補假') {
                return `${item.description}補假`;
            }
        }
    }
    return '補假';
};

// 國定假日／農曆節日／補假名稱；遠端資料已載入時以遠端資料為準，否則用內建資料
export function getTaiwanHolidayName(date: Date): string | null {
    const item = getItem(date);
    if (item) {
        if (item.isHoliday && item.description) {
            return item.description === '補假' ? resolveMakeupName(date) : item.description;
        }
        // 遠端資料已載入但這天不是國定假日（一般週末或平日）
        return null;
    }
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const d = date.getDate().toString().padStart(2, '0');
    const key = `${m}-${d}`;
    const yearTable = HOLIDAYS_BY_YEAR[date.getFullYear()];
    if (yearTable && yearTable[key]) return yearTable[key];
    return FIXED_HOLIDAYS[key] || null;
}

// 補班日（補行上班／調整上班）
export function getMakeupWorkdayName(date: Date): string | null {
    const item = getItem(date);
    if (item && !item.isHoliday && item.description) {
        return item.description;
    }
    return null;
}
