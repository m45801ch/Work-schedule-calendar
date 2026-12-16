import { getDaysInMonth, getDailyRoster, getShiftForTeam, isTaiwanHoliday, getMakeupWorkday, ensureHolidayYears } from './shiftLogic';
import { TEAMS, WEEKDAY_NAMES } from '../constants';
import { ShiftType } from '../types';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export type ExportFormat = 'csv' | 'pdf' | 'jpg';
export type ExportScope = 'month' | 'year';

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

const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

const exportCsv = (dates: Date[], filename: string) => {
    const content = '\uFEFF' + buildCsvRows(dates).map(row => row.map(csvCell).join(',')).join('\r\n');
    downloadBlob(new Blob([content], { type: 'text/csv;charset=utf-8;' }), filename);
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
    if (blob) downloadBlob(blob, filename);
    void singleImage;
};

/* --------------------------- Public API --------------------------- */

export async function exportSchedule(format: ExportFormat, scope: ExportScope, year: number, month: number) {
    // 匯出前先確保該年度（含跨年度）假日資料已抓取
    await ensureHolidayYears([year - 1, year, year + 1]);
    if (scope === 'month') {
        const label = `${year}-${(month + 1).toString().padStart(2, '0')}`;
        if (format === 'csv') {
            exportCsv(getDaysInMonth(year, month), `四班三輪班表_${label}.csv`);
            return;
        }
        const months = [{ year, month }];
        if (format === 'pdf') {
            await exportPdf(months, `四班三輪班表_${label}.pdf`);
        } else {
            await exportJpg(months, `四班三輪班表_${label}.jpg`, true);
        }
    } else {
        if (format === 'csv') {
            const dates: Date[] = [];
            for (let m = 0; m < 12; m++) dates.push(...getDaysInMonth(year, m));
            exportCsv(dates, `四班三輪班表_${year}年度.csv`);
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
