import { getDaysInMonth, getDailyRoster, getShiftForTeam, isTaiwanHoliday, getMakeupWorkday, ensureHolidayYears } from './shiftLogic';
import { TEAMS, WEEKDAY_NAMES } from '../constants';
import { ShiftType, Team } from '../types';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export type ExportFormat = 'csv' | 'pdf' | 'jpg' | 'ics';

export type WorkShiftType = Exclude<ShiftType, 'R'>;

export interface IcsExportOptions {
    teams: Team[];
    // 要匯出的班次時段（早班 M／中班 P／大夜 N），未指定時三種全匯出；休假由 includeRestDays 控制
    shifts?: WorkShiftType[];
    includeRestDays?: boolean;
    reminderMinutes?: number | null;
}
export type ExportScope = 'month' | 'year' | 'range';

export interface ExportDateRange {
    startDate: string; // YYYY-MM-DD（含）
    endDate: string;   // YYYY-MM-DD（含）
}

// 自訂區間上限：避免一次產生過多事件讓 Google 日曆匯入失敗
export const MAX_RANGE_DAYS = 366 * 5;

const parseLocalDate = (value: string): Date | null => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    // 擋掉 2027-02-31 這類會被 Date 自動進位的無效日期
    if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) {
        return null;
    }
    return date;
};

export const getDatesInRange = (range: ExportDateRange): Date[] => {
    const start = parseLocalDate(range.startDate);
    const end = parseLocalDate(range.endDate);
    if (!start || !end) throw new Error('請選擇有效的開始與結束日期');
    if (end < start) throw new Error('結束日期不能早於開始日期');
    const dayCount = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    if (dayCount > MAX_RANGE_DAYS) throw new Error('自訂區間最多 5 年，請縮小範圍再匯出');
    return Array.from({ length: dayCount }, (_, i) =>
        new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
};

const SHIFT_LABELS: Record<ShiftType, string> = {
    M: '早班',
    P: '中班',
    N: '夜班',
    R: '休假'
};

const SHIFT_SHORT_LABELS: Record<ShiftType, string> = {
    M: '早',
    P: '中',
    N: '夜',
    R: '休'
};

// 四班配色：底色 + 同色系深色文字，確保高對比
// 早班淡藍底 / 中班橘底 / 夜班灰底 / 休假淡紅底
const SHIFT_BG: Record<ShiftType, string> = {
    M: '#dbeafe',
    P: '#fb923c',
    N: '#9ca3af',
    R: '#fecaca'
};

// 各班別（A/B/C/D）固定文字色，不隨早/中/夜/休變動。
// 針對四種底色（淡藍 #dbeafe、橘 #fb923c、灰 #9ca3af、淡紅 #fecaca）挑選高對比深色：
// 橘底最亮（相對亮度 0.413），故四色亮度皆壓到 0.02 左右，最低對比 5.8:1（灰底）。
// A 深藍、B 深紫、C 深綠、D 深栗紅
const TEAM_TEXT: Record<string, string> = {
    A: '#172554',
    B: '#3b0764',
    C: '#052e16',
    D: '#450a0a'
};

// 班別欄位統一用深灰框線，讓表格格線清楚可見
const SHIFT_BORDER = '1px solid #6b7280';

/* ----------------------------- CSV ----------------------------- */

const csvCell = (value: string): string => {
    if (/[",\r\n]/.test(value)) {
        return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
};

const formatDate = (date: Date): string => {
    const y = date.getFullYear();
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const d = date.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const buildCsvRows = (dates: Date[]): string[][] => {
    const rows: string[][] = [
        ['日期', '星期', '假日', '早班(08-16)', '中班(16-00)', '夜班(00-08)', '休假', 'A班', 'B班', 'C班', 'D班']
    ];
    dates.forEach(date => {
        const roster = getDailyRoster(date);
        rows.push([
            formatDate(date),
            WEEKDAY_NAMES[date.getDay()],
            isTaiwanHoliday(date) || getMakeupWorkday(date) || '',
            roster.M.join('/'),
            roster.P.join('/'),
            roster.N.join('/'),
            roster.R.join('/'),
            ...TEAMS.map(team => SHIFT_LABELS[getShiftForTeam(team, date)])
        ]);
    });
    return rows;
};

const blobToBase64 = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = reject;
    reader.readAsDataURL(blob);
});

// 網站用瀏覽器下載；Android App 的 WebView 不支援 a[download]，
// 改寫入 App 快取後跳系統分享選單（可存到下載、傳 LINE、存雲端硬碟等）
const downloadBlob = async (blob: Blob, filename: string): Promise<void> => {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
        const [{ Filesystem, Directory }, { Share }] = await Promise.all([
            import('@capacitor/filesystem'),
            import('@capacitor/share')
        ]);
        const data = await blobToBase64(blob);
        const written = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache });
        await Share.share({ title: filename, files: [written.uri] });
        return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

const exportCsv = async (dates: Date[], filename: string): Promise<void> => {
    const content = '\uFEFF' + buildCsvRows(dates).map(row => row.map(csvCell).join(',')).join('\r\n');
    await downloadBlob(new Blob([content], { type: 'text/csv;charset=utf-8;' }), filename);
};

/* ----------------------------- ICS（Google 日曆等） ----------------------------- */

const SHIFT_TIMES: Record<Exclude<ShiftType, 'R'>, { startHour: number; endHour: number; endDayOffset: number }> = {
    M: { startHour: 8, endHour: 16, endDayOffset: 0 },   // 早班 08:00–16:00
    P: { startHour: 16, endHour: 0, endDayOffset: 1 },   // 中班 16:00–隔日 00:00
    N: { startHour: 0, endHour: 8, endDayOffset: 0 }     // 夜班 00:00–08:00
};

const pad2 = (n: number): string => n.toString().padStart(2, '0');

const addDays = (date: Date, days: number): Date =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

const formatIcsDate = (date: Date): string =>
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;

const formatIcsDateTime = (date: Date, hour: number): string =>
    `${formatIcsDate(date)}T${pad2(hour)}0000`;

const formatIcsUtcStamp = (date: Date): string =>
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;

const escapeIcsText = (value: string): string => value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');

// RFC 5545：每行不超過 75 octets，續行以一個空格開頭（依 UTF-8 位元組計算，避免切壞中文）
const foldIcsLine = (line: string): string => {
    const encoder = new TextEncoder();
    if (encoder.encode(line).length <= 75) return line;
    const parts: string[] = [];
    let current = '';
    let currentBytes = 0;
    for (const ch of line) {
        const chBytes = encoder.encode(ch).length;
        const limit = parts.length === 0 ? 75 : 74; // 續行開頭空格佔 1 octet
        if (currentBytes + chBytes > limit) {
            parts.push(current);
            current = ch;
            currentBytes = chBytes;
        } else {
            current += ch;
            currentBytes += chBytes;
        }
    }
    if (current) parts.push(current);
    return parts.join('\r\n ');
};


export interface ShiftEvent {
    team: Team;
    shift: ShiftType;
    title: string;
    start: Date;
    end: Date;
    isAllDay: boolean;
    description: string;
    uid: string;
}

// ICS 匯出與 App 一鍵寫入共用：把日期＋班別選項展開成事件清單
export const buildShiftEvents = (dates: Date[], options: IcsExportOptions): ShiftEvent[] => {
    const { teams, shifts, includeRestDays = false } = options;
    const selectedTeams = TEAMS.filter(team => teams.includes(team));
    if (selectedTeams.length === 0) throw new Error('請至少選擇一個班別');
    const selectedShifts = shifts ?? (['M', 'P', 'N'] as WorkShiftType[]);
    if (selectedShifts.length === 0) throw new Error('請至少選擇一個班次時段');
    const events: ShiftEvent[] = [];
    dates.forEach(date => {
        selectedTeams.forEach(team => {
            const shift = getShiftForTeam(team, date);
            if (shift === 'R' && !includeRestDays) return;
            if (shift !== 'R' && !selectedShifts.includes(shift)) return;
            const holiday = isTaiwanHoliday(date) || getMakeupWorkday(date);
            const description = [
                `四班三輪值班表（${team}班）`,
                holiday ? `當日：${holiday}` : ''
            ].filter(Boolean).join('\n');
            if (shift === 'R') {
                events.push({
                    team, shift,
                    title: `${team}班 休假`,
                    start: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
                    end: addDays(date, 1),
                    isAllDay: true,
                    description,
                    uid: `${team}-${formatIcsDate(date)}-${shift}@work-schedule-calendar`
                });
            } else {
                const time = SHIFT_TIMES[shift];
                events.push({
                    team, shift,
                    title: `${team}班 ${SHIFT_LABELS[shift]}`,
                    start: new Date(date.getFullYear(), date.getMonth(), date.getDate(), time.startHour),
                    end: new Date(date.getFullYear(), date.getMonth(), date.getDate() + time.endDayOffset, time.endHour),
                    isAllDay: false,
                    description,
                    uid: `${team}-${formatIcsDate(date)}-${shift}@work-schedule-calendar`
                });
            }
        });
    });
    return events;
};

export const buildScheduleIcs = (dates: Date[], options: IcsExportOptions): string => {
    const { teams, reminderMinutes = null } = options;
    const selectedTeams = TEAMS.filter(team => teams.includes(team));
    if (selectedTeams.length === 0) throw new Error('匯出 ICS 前請至少選擇一個班別');
    const calendarName = selectedTeams.length === TEAMS.length
        ? '四班三輪排班表'
        : `${selectedTeams.join('、')}班排班表`;
    const stamp = formatIcsUtcStamp(new Date());
    const lines: string[] = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Work Schedule Calendar//Shift Export//ZH-TW',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
        'X-WR-TIMEZONE:Asia/Taipei',
        'BEGIN:VTIMEZONE',
        'TZID:Asia/Taipei',
        'BEGIN:STANDARD',
        'DTSTART:19700101T000000',
        'TZOFFSETFROM:+0800',
        'TZOFFSETTO:+0800',
        'TZNAME:CST',
        'END:STANDARD',
        'END:VTIMEZONE'
    ];

    buildShiftEvents(dates, options).forEach(event => {
        lines.push(
            'BEGIN:VEVENT',
            `UID:${event.uid}`,
            `DTSTAMP:${stamp}`
        );
        if (event.isAllDay) {
            lines.push(
                `DTSTART;VALUE=DATE:${formatIcsDate(event.start)}`,
                `DTEND;VALUE=DATE:${formatIcsDate(event.end)}`,
                `SUMMARY:${escapeIcsText(event.title)}`
            );
        } else {
            lines.push(
                `DTSTART;TZID=Asia/Taipei:${formatIcsDateTime(event.start, event.start.getHours())}`,
                `DTEND;TZID=Asia/Taipei:${formatIcsDateTime(event.end, event.end.getHours())}`,
                `SUMMARY:${escapeIcsText(event.title)}`
            );
            if (reminderMinutes !== null && reminderMinutes > 0) {
                lines.push(
                    'BEGIN:VALARM',
                    'ACTION:DISPLAY',
                    `TRIGGER:-PT${reminderMinutes}M`,
                    `DESCRIPTION:${escapeIcsText(`${event.title}即將開始`)}`,
                    'END:VALARM'
                );
            }
        }
        lines.push(
            `DESCRIPTION:${escapeIcsText(event.description)}`,
            'END:VEVENT'
        );
    });

    lines.push('END:VCALENDAR');
    return lines.map(foldIcsLine).join('\r\n') + '\r\n';
};

const icsShiftLabel = (options: IcsExportOptions): string => {
    const labels: Record<WorkShiftType, string> = { M: '早', P: '中', N: '夜' };
    const shifts = options.shifts ?? (['M', 'P', 'N'] as WorkShiftType[]);
    return (['M', 'P', 'N'] as WorkShiftType[]).filter(shift => shifts.includes(shift)).map(shift => labels[shift]).join('');
};

const exportIcs = async (dates: Date[], filename: string, options: IcsExportOptions): Promise<void> => {
    const content = buildScheduleIcs(dates, options);
    await downloadBlob(new Blob([content], { type: 'text/calendar;charset=utf-8;' }), filename);
};

/* --------------------------- Image DOM --------------------------- */

const buildMonthElement = (year: number, month: number): HTMLElement => {
    const now = new Date();
    const root = document.createElement('div');
    root.style.width = '1000px';
    root.style.boxSizing = 'border-box';
    root.style.padding = '24px';
    root.style.background = '#ffffff';
    root.style.color = '#111827';
    root.style.fontFamily = '"Noto Sans TC", "Microsoft JhengHei", sans-serif';

    const title = document.createElement('div');
    title.textContent = '四班三輪值班表';
    title.style.fontSize = '26px';
    title.style.fontWeight = '700';
    title.style.marginBottom = '4px';
    root.appendChild(title);

    const subtitle = document.createElement('div');
    subtitle.textContent = `${year}年 ${month + 1}月`;
    subtitle.style.fontSize = '16px';
    subtitle.style.color = '#4b5563';
    subtitle.style.marginBottom = '12px';
    root.appendChild(subtitle);

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.borderCollapse = 'collapse';
    table.style.tableLayout = 'fixed';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['日期', '星期', '假日', '早班 08-16', '中班 16-00', '夜班 00-08', '休假', 'A班', 'B班', 'C班', 'D班'].forEach((text, idx) => {
        const th = document.createElement('th');
        th.textContent = text;
        th.style.padding = '6px 4px';
        th.style.fontSize = '13px';
        th.style.fontWeight = '700';
        th.style.background = '#ede9fe';
        th.style.border = '1px solid #c4b5fd';
        th.style.width = idx === 2 ? '14%' : idx === 0 ? '11%' : idx === 1 ? '7%' : idx < 7 ? '10%' : '7%';
        headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    const days = getDaysInMonth(year, month);
    days.forEach(date => {
        const roster = getDailyRoster(date);
        const dow = date.getDay();
        const holiday = isTaiwanHoliday(date) || getMakeupWorkday(date);
        const isToday =
            date.getDate() === now.getDate() &&
            date.getMonth() === now.getMonth() &&
            date.getFullYear() === now.getFullYear();

        const tr = document.createElement('tr');
        if (isToday) tr.style.background = '#fef9c3';

        // 日期
        const dateTd = document.createElement('td');
        dateTd.textContent = `${month + 1}/${date.getDate()}`;
        dateTd.style.padding = '5px 4px';
        dateTd.style.fontSize = '13px';
        dateTd.style.textAlign = 'center';
        dateTd.style.border = '1px solid #e5e7eb';
        dateTd.style.fontWeight = '700';
        dateTd.style.color = holiday || dow === 0 ? '#b91c1c' : dow === 6 ? '#15803d' : '#111827';
        tr.appendChild(dateTd);

        // 星期
        const weekTd = document.createElement('td');
        weekTd.textContent = WEEKDAY_NAMES[dow];
        weekTd.style.padding = '5px 4px';
        weekTd.style.fontSize = '13px';
        weekTd.style.textAlign = 'center';
        weekTd.style.border = '1px solid #e5e7eb';
        weekTd.style.color = '#374151';
        tr.appendChild(weekTd);

        // 假日
        const holidayTd = document.createElement('td');
        holidayTd.textContent = holiday || '';
        holidayTd.style.padding = '5px 4px';
        holidayTd.style.fontSize = '11px';
        holidayTd.style.textAlign = 'center';
        holidayTd.style.border = '1px solid #e5e7eb';
        holidayTd.style.color = '#b91c1c';
        tr.appendChild(holidayTd);

        // 早班 / 中班 / 夜班 / 休假（人員班別，文字固定用該班別顏色）
        (['M', 'P', 'N', 'R'] as ShiftType[]).forEach(shift => {
            const td = document.createElement('td');
            const teams = roster[shift];
            td.textContent = teams.join(' ') || '-';
            td.style.padding = '5px 4px';
            td.style.fontSize = '13px';
            td.style.textAlign = 'center';
            td.style.fontWeight = '700';
            td.style.color = teams.length > 0 ? TEAM_TEXT[teams[0]] : '#000000';
            td.style.background = SHIFT_BG[shift];
            td.style.border = SHIFT_BORDER;
            tr.appendChild(td);
        });

        // A / B / C / D 班狀態（文字固定用該班別顏色）
        TEAMS.forEach(team => {
            const shift = getShiftForTeam(team, date);
            const td = document.createElement('td');
            td.textContent = SHIFT_SHORT_LABELS[shift];
            td.style.padding = '5px 4px';
            td.style.fontSize = '13px';
            td.style.textAlign = 'center';
            td.style.fontWeight = '700';
            td.style.color = TEAM_TEXT[team];
            td.style.background = SHIFT_BG[shift];
            td.style.border = SHIFT_BORDER;
            tr.appendChild(td);
        });

        tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    root.appendChild(table);

    return root;
};

const renderElementCanvas = async (el: HTMLElement, scale: number): Promise<HTMLCanvasElement> => {
    const holder = document.createElement('div');
    holder.style.position = 'fixed';
    holder.style.left = '-10000px';
    holder.style.top = '0';
    holder.style.background = '#ffffff';
    holder.appendChild(el);
    document.body.appendChild(holder);
    try {
        return await html2canvas(el, { scale, backgroundColor: '#ffffff', logging: false, useCORS: true });
    } finally {
        document.body.removeChild(holder);
    }
};

const renderMonthCanvas = async (year: number, month: number, scale: number) => {
    const el = buildMonthElement(year, month);
    return renderElementCanvas(el, scale);
};

const waitFonts = async () => {
    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch {
            // ignore
        }
    }
};

/* ----------------------------- PDF ----------------------------- */

const exportPdf = async (months: { year: number; month: number }[], filename: string) => {
    await waitFonts();
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 10;
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;

    for (let i = 0; i < months.length; i++) {
        const { year, month } = months[i];
        const canvas = await renderMonthCanvas(year, month, 2);
        let w = maxW;
        let h = canvas.height * (w / canvas.width);
        if (h > maxH) {
            h = maxH;
            w = canvas.width * (h / canvas.height);
        }
        const x = margin + (maxW - w) / 2;
        const data = canvas.toDataURL('image/jpeg', 0.92);
        if (i > 0) pdf.addPage();
        pdf.addImage(data, 'JPEG', x, margin, w, h);
    }

    pdf.save(filename);
};

/* ----------------------------- JPG ----------------------------- */

const exportJpg = async (months: { year: number; month: number }[], filename: string, singleImage: boolean) => {
    await waitFonts();
    const scale = months.length > 1 ? 1.5 : 2;
    const canvases: HTMLCanvasElement[] = [];
    for (const { year, month } of months) {
        canvases.push(await renderMonthCanvas(year, month, scale));
    }

    const gap = 12;
    const width = Math.max(...canvases.map(c => c.width));
    const height = canvases.reduce((sum, c) => sum + c.height, 0) + gap * (canvases.length - 1);

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = width;
    finalCanvas.height = height;
    const ctx = finalCanvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    let y = 0;
    canvases.forEach(c => {
        ctx.drawImage(c, 0, y);
        y += c.height + gap;
    });

    const blob = await new Promise<Blob | null>(resolve => finalCanvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (blob) await downloadBlob(blob, filename);
    void singleImage;
};

/* --------------------------- Public API --------------------------- */

export async function exportSchedule(format: ExportFormat, scope: ExportScope, year: number, month: number, icsOptions?: IcsExportOptions, dateRange?: ExportDateRange) {
    if (scope === 'range') {
        if (format !== 'ics') throw new Error('自訂日期區間目前只支援 ICS 匯出');
        if (!icsOptions) throw new Error('匯出 ICS 前請先選擇班別');
        if (!dateRange) throw new Error('請選擇開始與結束日期');
        const dates = getDatesInRange(dateRange);
        const years = new Set<number>();
        dates.forEach(d => { years.add(d.getFullYear() - 1); years.add(d.getFullYear()); years.add(d.getFullYear() + 1); });
        await ensureHolidayYears(Array.from(years));
        await exportIcs(dates, `四班三輪班表_${icsOptions.teams.join('')}班_${icsShiftLabel(icsOptions)}_${dateRange.startDate}_${dateRange.endDate}.ics`, icsOptions);
        return;
    }
    // 匯出前先確保該年度（含跨年度）假日資料已抓取
    await ensureHolidayYears([year - 1, year, year + 1]);
    if (scope === 'month') {
        const label = `${year}-${(month + 1).toString().padStart(2, '0')}`;
        if (format === 'csv') {
            await exportCsv(getDaysInMonth(year, month), `四班三輪班表_${label}.csv`);
            return;
        }
        if (format === 'ics') {
            if (!icsOptions) throw new Error('匯出 ICS 前請先選擇班別');
            await exportIcs(getDaysInMonth(year, month), `四班三輪班表_${icsOptions.teams.join('')}班_${icsShiftLabel(icsOptions)}_${label}.ics`, icsOptions);
            return;
        }
        const months = [{ year, month }];
        if (format === 'pdf') {
            await exportPdf(months, `四班三輪班表_${label}.pdf`);
        } else {
            await exportJpg(months, `四班三輪班表_${label}.jpg`, true);
        }
    } else {
        if (format === 'csv' || format === 'ics') {
            const dates: Date[] = [];
            for (let m = 0; m < 12; m++) dates.push(...getDaysInMonth(year, m));
            if (format === 'csv') {
                await exportCsv(dates, `四班三輪班表_${year}年度.csv`);
            } else {
                if (!icsOptions) throw new Error('匯出 ICS 前請先選擇班別');
                await exportIcs(dates, `四班三輪班表_${icsOptions.teams.join('')}班_${icsShiftLabel(icsOptions)}_${year}年度.ics`, icsOptions);
            }
            return;
        }
        const months = Array.from({ length: 12 }, (_, m) => ({ year, month: m }));
        if (format === 'pdf') {
            await exportPdf(months, `四班三輪班表_${year}年度.pdf`);
        } else {
            await exportJpg(months, `四班三輪班表_${year}年度.jpg`, false);
        }
    }
}
