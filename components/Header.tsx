import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Filter, ChevronLeft, ChevronRight, LayoutGrid, List, Download, FileText, CalendarDays, CalendarRange } from 'lucide-react';
import { ExportFormat, IcsExportOptions, ExportDateRange, WorkShiftType, getDatesInRange, buildShiftEvents } from '../utils/exportSchedule';
import { isNativeApp, importEventsToNativeCalendar, deleteNativeShiftEvents, loadNativeCalendars, NativeCalendarOption } from '../utils/nativeCalendar';
import { Team } from '../types';

interface HeaderProps {
    year: number;
    month: number;
    onYearChange: (y: number) => void;
    onMonthChange: (m: number) => void;
    onJumpToToday: () => void;
    onPrevMonth: () => void;
    onNextMonth: () => void;
    isFilterOpen: boolean;
    onToggleFilter: () => void;
    isFullPage: boolean;
    onToggleView: () => void;
    onExportMonth: (format: ExportFormat, icsOptions?: IcsExportOptions) => void;
    onExportYear: (format: ExportFormat, icsOptions?: IcsExportOptions) => void;
    onExportRange: (icsOptions: IcsExportOptions, dateRange: ExportDateRange) => void;
    children?: React.ReactNode;
}

const Header: React.FC<HeaderProps> = ({
    year, month, onYearChange, onMonthChange, onJumpToToday,
    onPrevMonth, onNextMonth,
    isFilterOpen, onToggleFilter, isFullPage, onToggleView,
    onExportMonth, onExportYear, onExportRange, children
}) => {
    const [isExportOpen, setIsExportOpen] = useState(false);
    const [exportFormat, setExportFormat] = useState<ExportFormat>('jpg');
    const [icsTeams, setIcsTeams] = useState<Team[]>(['A']);
    const [icsShifts, setIcsShifts] = useState<WorkShiftType[]>(['M', 'P', 'N']);
    const [icsIncludeRestDays, setIcsIncludeRestDays] = useState(false);
    const [icsReminder, setIcsReminder] = useState(false);
    const [isExporting, setIsExporting] = useState(false);

    // ICS 自訂日期區間：預設為目前檢視月份，使用者改過後就不再跟著月份跳動
    const monthRange = useMemo<ExportDateRange>(() => {
        const pad = (n: number) => n.toString().padStart(2, '0');
        const lastDay = new Date(year, month + 1, 0).getDate();
        return {
            startDate: `${year}-${pad(month + 1)}-01`,
            endDate: `${year}-${pad(month + 1)}-${pad(lastDay)}`
        };
    }, [year, month]);
    const [nativeStatus, setNativeStatus] = useState('');
    const [nativeBusy, setNativeBusy] = useState(false);
    const [nativeScope, setNativeScope] = useState<'range' | 'month' | 'year'>('range');
    const [nativeCalendars, setNativeCalendars] = useState<NativeCalendarOption[]>([]);
    const [nativeCalendarId, setNativeCalendarId] = useState<number>(() => Number(localStorage.getItem('nativeCalendarId') ?? 0));
    useEffect(() => {
        if (!isExportOpen || !isNativeApp()) return;
        loadNativeCalendars().then(cals => {
            setNativeCalendars(cals);
            setNativeCalendarId(prev => (cals.some(c => c.id === prev) ? prev : (cals[0]?.id ?? 0)));
        }).catch(err => {
            setNativeStatus(err instanceof Error ? `讀取日曆清單失敗：${err.message}` : '讀取日曆清單失敗，將使用預設日曆');
        });
    }, [isExportOpen]);
    const nativeCalendarLabel = nativeCalendars.find(c => c.id === nativeCalendarId)?.account ?? '預設日曆';
    const [icsRange, setIcsRange] = useState<ExportDateRange>(monthRange);
    const [icsRangeTouched, setIcsRangeTouched] = useState(false);
    useEffect(() => {
        if (!icsRangeTouched) setIcsRange(monthRange);
    }, [monthRange, icsRangeTouched]);

    const icsOptions: IcsExportOptions = {
        teams: icsTeams,
        shifts: icsShifts,
        includeRestDays: icsIncludeRestDays,
        reminderMinutes: icsReminder ? 60 : null
    };

    // 自訂區間預計筆數（日期無效時為 null，匯出按鈕會停用）
    const icsRangeEventCount = useMemo<number | null>(() => {
        try {
            return buildShiftEvents(getDatesInRange(icsRange), icsOptions).length;
        } catch {
            return null;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [icsRange, icsTeams, icsShifts, icsIncludeRestDays]);

    // 一鍵寫入／移除的範圍：自訂區間、選擇月份、整年（下拉選單省版面）
    const nativeScopeLabel = nativeScope === 'month'
        ? `${year}年${month + 1}月整月`
        : nativeScope === 'year'
            ? `${year}年整年`
            : `${icsRange.startDate} 至 ${icsRange.endDate}`;
    const getNativeDates = (): Date[] => {
        if (nativeScope === 'month') return getDatesInRange(monthRange);
        if (nativeScope === 'year') return getDatesInRange({ startDate: `${year}-01-01`, endDate: `${year}-12-31` });
        return getDatesInRange(icsRange);
    };
    const nativeEventCount = useMemo<number | null>(() => {
        try {
            return buildShiftEvents(getNativeDates(), icsOptions).length;
        } catch {
            return null;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nativeScope, icsRange, monthRange, year, icsTeams, icsShifts, icsIncludeRestDays]);

    const handleNativeImport = async () => {
        if (nativeEventCount === null) return;
        if (!window.confirm(`將把${nativeScopeLabel}共 ${nativeEventCount} 筆班表寫入「${nativeCalendarLabel}」日曆，已存在的相同班次會自動跳過。確定寫入？`)) return;
        setNativeBusy(true);
        setNativeStatus('正在寫入，請不要關閉 App…');
        try {
            const events = buildShiftEvents(getNativeDates(), icsOptions);
            const result = await importEventsToNativeCalendar(
                nativeCalendarId,
                events,
                icsReminder ? 60 : null,
                (done, total) => setNativeStatus(`正在寫入 ${done}/${total}，請不要關閉 App…`)
            );
            setNativeStatus(`寫入完成（${result.calendarAccount ?? nativeCalendarLabel}）：新增 ${result.created} 筆、跳過 ${result.skipped} 筆、回查 ${result.verified ?? '?'} 筆${result.failed > 0 ? `、失敗 ${result.failed} 筆` : ''}。`);
        } catch (err) {
            setNativeStatus(err instanceof Error ? err.message : '寫入失敗，請再試一次');
        } finally {
            setNativeBusy(false);
        }
    };

    const handleNativeDelete = async () => {
        if (nativeEventCount === null) return;
        if (!window.confirm(`將移除${nativeScopeLabel}內、由本 App 寫入的班表行程（A/B/C/D班 早/中/夜/休假），其他行程不會動。確定移除？`)) return;
        setNativeBusy(true);
        setNativeStatus('正在移除班表行程…');
        try {
            const dates = getNativeDates();
            const from = dates[0];
            const to = new Date(dates[dates.length - 1].getFullYear(), dates[dates.length - 1].getMonth(), dates[dates.length - 1].getDate() + 1);
            const result = await deleteNativeShiftEvents(from, to, nativeCalendarId);
            setNativeStatus(`移除完成（${result.calendarAccount ?? nativeCalendarLabel}）：找到 ${result.found ?? result.deleted} 筆、刪除 ${result.deleted} 筆，同步後消失。`);
        } catch (err) {
            setNativeStatus(err instanceof Error ? err.message : '移除失敗，請再試一次');
        } finally {
            setNativeBusy(false);
        }
    };

    const runExport = async (handler: (format: ExportFormat, icsOptions?: IcsExportOptions) => void | Promise<void>) => {
        if (isExporting) return;
        setIsExporting(true);
        try {
            await handler(exportFormat, exportFormat === 'ics' ? icsOptions : undefined);
        } catch (err) {
            window.alert(err instanceof Error ? err.message : '匯出失敗，請再試一次');
        } finally {
            setIsExporting(false);
            setIsExportOpen(false);
        }
    };

    // Generate options
    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);
    const months = Array.from({ length: 12 }, (_, i) => i);

    // Navigate to previous / next month (year rollover handled in App)
    const handlePrevMonth = onPrevMonth;
    const handleNextMonth = onNextMonth;

    return (
        <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md shadow-sm border-b border-provence-lavender">
            <div className={`${isFullPage ? 'max-w-7xl' : 'max-w-4xl'} mx-auto px-4 py-3 md:py-4 transition-all`}>
                <div className="flex flex-col md:flex-row justify-between items-center gap-3 md:gap-4">

                    {/* Title */}
                    <div className="flex items-center gap-2 md:gap-3">
                        <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-provence-purple flex items-center justify-center text-white shadow-lg">
                            <Calendar className="w-5 h-5 md:w-6 md:h-6" />
                        </div>
                        <h1 className="text-xl md:text-2xl font-bold text-provence-darkPurple tracking-wide">
                            四班三輪值班表
                        </h1>
                    </div>

                    {/* Controls */}
                    <div className="flex flex-wrap gap-2 items-center justify-center w-full md:w-auto">
                        <button
                            onClick={onJumpToToday}
                            className="px-3 py-1.5 bg-provence-sunflower text-white rounded-full font-bold shadow hover:bg-yellow-400 transition text-xs md:text-sm whitespace-nowrap active:scale-95"
                        >
                            今日
                        </button>

                        {/* Previous Month Arrow */}
                        <button
                            onClick={handlePrevMonth}
                            className="p-1.5 rounded-lg border border-provence-purple text-provence-purple bg-white hover:bg-provence-lavender transition active:scale-95 flex-shrink-0"
                            aria-label="上個月"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>

                        <select
                            value={year}
                            onChange={(e) => onYearChange(parseInt(e.target.value))}
                            className="bg-white border border-provence-purple text-provence-darkPurple rounded-lg px-2 py-1.5 text-xs md:text-sm outline-none focus:ring-2 focus:ring-provence-purple cursor-pointer"
                        >
                            {years.map(y => <option key={y} value={y}>{y}年</option>)}
                        </select>

                        <select
                            value={month}
                            onChange={(e) => onMonthChange(parseInt(e.target.value))}
                            className="bg-white border border-provence-purple text-provence-darkPurple rounded-lg px-2 py-1.5 text-xs md:text-sm outline-none focus:ring-2 focus:ring-provence-purple cursor-pointer"
                        >
                            {months.map(m => <option key={m} value={m}>{m + 1}月</option>)}
                        </select>

                        {/* Next Month Arrow */}
                        <button
                            onClick={handleNextMonth}
                            className="p-1.5 rounded-lg border border-provence-purple text-provence-purple bg-white hover:bg-provence-lavender transition active:scale-95 flex-shrink-0"
                            aria-label="下個月"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>

                        {/* Layout Toggle: list <-> full page month grid */}
                        <button
                            onClick={onToggleView}
                            className={`px-2 md:px-3 py-1.5 rounded-lg border transition flex items-center gap-1 text-xs md:text-sm font-bold whitespace-nowrap flex-shrink-0 ${
                                isFullPage
                                    ? 'bg-provence-purple text-white border-provence-purple'
                                    : 'bg-white text-provence-purple border-provence-purple hover:bg-provence-lavender'
                            }`}
                            aria-label="切換版面"
                        >
                            {isFullPage ? <List className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
                            {isFullPage ? '顯示列表' : '顯示整頁'}
                        </button>

                        {/* Filter Icon */}
                        <button
                            onClick={onToggleFilter}
                            className={`
                                p-1.5 md:px-3 md:py-2 rounded-lg border transition flex items-center justify-center group flex-shrink-0
                                ${isFilterOpen
                                    ? 'bg-provence-purple text-white border-provence-purple ring-2 ring-provence-terra ring-offset-1'
                                    : 'bg-white text-provence-purple border-provence-purple hover:bg-provence-lavender'}
                            `}
                            aria-label="搜尋篩選"
                        >
                            <Filter className="w-5 h-5" />
                        </button>

                        {/* Export Icon + popup menu */}
                        <div className="relative flex-shrink-0">
                            <button
                                onClick={() => setIsExportOpen(prev => !prev)}
                                className={`
                                    p-1.5 md:px-3 md:py-2 rounded-lg border transition flex items-center justify-center flex-shrink-0
                                    ${isExportOpen
                                        ? 'bg-provence-purple text-white border-provence-purple ring-2 ring-provence-terra ring-offset-1'
                                        : 'bg-white text-provence-purple border-provence-purple hover:bg-provence-lavender'}
                                `}
                                aria-label="匯出班表"
                                aria-expanded={isExportOpen}
                            >
                                <Download className="w-5 h-5" />
                            </button>

                            {isExportOpen && (
                                <>
                                    <div
                                        className="fixed inset-0 z-40"
                                        onClick={() => setIsExportOpen(false)}
                                    />
                                    <div className="fixed left-1/2 top-[10rem] sm:top-[9rem] -translate-x-1/2 w-[min(21rem,calc(100vw-1rem))] max-h-[calc(100dvh-10.5rem)] overflow-y-auto overscroll-contain touch-pan-y bg-white rounded-xl shadow-xl border border-provence-lavender p-2 z-50">
                                        <div className="text-xs font-bold text-provence-darkPurple px-2 py-0.5 flex items-center">
                                            <Download className="w-3.5 h-3.5 mr-1" />
                                            匯出班表
                                            <span className="ml-auto text-[10px] font-normal text-gray-400">v2.2.8</span>
                                        </div>

                                        {/* Export format selector */}
                                        <div className="px-2 py-0.5">
                                            <div className="text-[9px] leading-tight text-gray-500 mb-0.5">檔案格式</div>
                                            <div className="grid grid-cols-4 gap-1">
                                                {(['jpg', 'pdf', 'csv', 'ics'] as ExportFormat[]).map(fmt => (
                                                    <button
                                                        key={fmt}
                                                        type="button"
                                                        onClick={() => setExportFormat(fmt)}
                                                        className={`text-xs font-bold py-1 rounded-lg border transition ${
                                                            exportFormat === fmt
                                                                ? 'bg-provence-purple text-white border-provence-purple'
                                                                : 'bg-white text-provence-purple border-provence-lavender hover:bg-provence-lavender'
                                                        }`}
                                                    >
                                                        {fmt.toUpperCase()}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {exportFormat === 'ics' && (
                                            <div className="px-2 py-0.5">
                                                <div className="text-[9px] leading-tight text-gray-500 mb-0.5">班別（可多選，至少選一班）</div>
                                                <div className="grid grid-cols-4 gap-1">
                                                    {(['A', 'B', 'C', 'D'] as Team[]).map(team => (
                                                        <button
                                                            key={team}
                                                            type="button"
                                                            aria-pressed={icsTeams.includes(team)}
                                                            onClick={() => setIcsTeams(prev =>
                                                                prev.includes(team)
                                                                    ? (prev.length > 1 ? prev.filter(t => t !== team) : prev)
                                                                    : [...prev, team]
                                                            )}
                                                            className={`text-xs font-bold py-1 rounded-lg border transition ${
                                                                icsTeams.includes(team)
                                                                    ? 'bg-provence-purple text-white border-provence-purple'
                                                                    : 'bg-white text-provence-purple border-provence-lavender hover:bg-provence-lavender'
                                                            }`}
                                                        >
                                                            {team}班
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="text-[9px] leading-tight text-gray-500 mt-2 mb-0.5">班次時段（可多選，至少一種）</div>
                                                <div className="grid grid-cols-3 gap-1">
                                                    {([['M', '早班'], ['P', '中班'], ['N', '大夜']] as [WorkShiftType, string][]).map(([shift, label]) => (
                                                        <button
                                                            key={shift}
                                                            type="button"
                                                            aria-pressed={icsShifts.includes(shift)}
                                                            onClick={() => setIcsShifts(prev =>
                                                                prev.includes(shift)
                                                                    ? (prev.length > 1 ? prev.filter(t => t !== shift) : prev)
                                                                    : [...prev, shift]
                                                            )}
                                                            className={`text-xs font-bold py-1 rounded-lg border transition ${
                                                                icsShifts.includes(shift)
                                                                    ? 'bg-provence-purple text-white border-provence-purple'
                                                                    : 'bg-white text-provence-purple border-provence-lavender hover:bg-provence-lavender'
                                                            }`}
                                                        >
                                                            {label}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="flex gap-3 mt-2 text-[9px] leading-tight text-gray-600">
                                                    <label className="flex items-center gap-1 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={icsIncludeRestDays}
                                                            onChange={(e) => setIcsIncludeRestDays(e.target.checked)}
                                                        />
                                                        含休假
                                                    </label>
                                                    <label className="flex items-center gap-1 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={icsReminder}
                                                            onChange={(e) => setIcsReminder(e.target.checked)}
                                                        />
                                                        上班前 1 小時提醒
                                                    </label>
                                                </div>
                                                <div className="mt-2">
                                                    <div className="text-[9px] leading-tight text-gray-500 mb-0.5">自訂日期區間（含起訖日，最多 5 年）</div>
                                                    <div className="grid grid-cols-2 gap-1">
                                                        <label className="text-[9px] leading-tight text-gray-500">
                                                            開始
                                                            <input
                                                                type="date"
                                                                value={icsRange.startDate}
                                                                onChange={(e) => { setIcsRangeTouched(true); setIcsRange(prev => ({ ...prev, startDate: e.target.value })); }}
                                                                className="mt-0.5 w-full border border-provence-lavender rounded-lg px-1.5 py-1 text-xs text-gray-700 outline-none focus:ring-2 focus:ring-provence-purple"
                                                            />
                                                        </label>
                                                        <label className="text-[9px] leading-tight text-gray-500">
                                                            結束
                                                            <input
                                                                type="date"
                                                                value={icsRange.endDate}
                                                                onChange={(e) => { setIcsRangeTouched(true); setIcsRange(prev => ({ ...prev, endDate: e.target.value })); }}
                                                                className="mt-0.5 w-full border border-provence-lavender rounded-lg px-1.5 py-1 text-xs text-gray-700 outline-none focus:ring-2 focus:ring-provence-purple"
                                                            />
                                                        </label>
                                                    </div>
                                                    {!isNativeApp() && (
                                                    <div className="text-[9px] leading-tight mt-1 leading-snug text-gray-500">
                                                        手機匯入：Google 日曆 App 不能匯入檔案，請用手機瀏覽器開 calendar.google.com 並切換「電腦版網站」，到「設定 → 匯入與匯出」選剛下載的 .ics；匯入後手機 App 會同步顯示。
                                                    </div>
                                                    )}
                                                    <div className="text-[9px] leading-tight mt-1 text-gray-500">
                                                        {icsRangeEventCount === null
                                                            ? '日期區間無效，請檢查起訖日（最多 5 年）'
                                                            : `自訂區間預計匯出 ${icsRangeEventCount} 筆`}
                                                    </div>
                                                    {isNativeApp() && (
                                                        <div className="mt-1.5 border-t border-provence-lavender pt-1.5">
                                                            <div className="flex items-center justify-between mb-0.5">
                                                                <span className="text-[9px] leading-tight text-gray-500">匯出至Google日曆</span>
                                                                <select
                                                                    value={nativeScope}
                                                                    onChange={(e) => setNativeScope(e.target.value as 'range' | 'month' | 'year')}
                                                                    className="border border-provence-lavender rounded-lg px-1 py-0.5 text-[11px] text-gray-700 outline-none focus:ring-2 focus:ring-provence-purple"
                                                                >
                                                                    <option value="range">自訂區間</option>
                                                                    <option value="month">選擇月份</option>
                                                                    <option value="year">整年</option>
                                                                </select>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                disabled={nativeBusy || nativeEventCount === null}
                                                                onClick={handleNativeImport}
                                                                className="w-full text-xs font-bold py-1 rounded-lg border bg-provence-purple text-white border-provence-purple disabled:opacity-50"
                                                            >
                                                                一鍵寫入{nativeEventCount !== null ? `（${nativeEventCount} 筆）` : ''}
                                                            </button>
                                                            <div className="mt-1 flex gap-1">
                                                                <select
                                                                    value={nativeCalendarId}
                                                                    onChange={(e) => { const id = Number(e.target.value); setNativeCalendarId(id); localStorage.setItem('nativeCalendarId', String(id)); }}
                                                                    className="flex-1 min-w-0 border border-provence-lavender rounded-lg px-1 py-1 text-[11px] text-gray-700 outline-none focus:ring-2 focus:ring-provence-purple"
                                                                >
                                                                    {nativeCalendars.length === 0 && <option value={0}>預設日曆</option>}
                                                                    {nativeCalendars.map(cal => (
                                                                        <option key={cal.id} value={cal.id}>{cal.account}（{cal.title}）{cal.primary ? '★' : ''}</option>
                                                                    ))}
                                                                </select>
                                                            <button
                                                                type="button"
                                                                disabled={nativeBusy || nativeEventCount === null}
                                                                onClick={handleNativeDelete}
                                                                className="shrink-0 text-xs font-bold px-2 py-1 rounded-lg border bg-white text-red-600 border-red-200 hover:bg-red-50 disabled:opacity-50"
                                                            >
                                                                移除{nativeScope === 'range' ? '區間' : nativeScope === 'month' ? '整月' : '整年'}班表行程
                                                            </button>
                                                            </div>
                                                            {nativeStatus && (
                                                                <div className="text-[9px] leading-tight mt-1 leading-snug text-gray-500">{nativeStatus}</div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        <button
                                            disabled={isExporting}
                                            onClick={() => runExport(onExportMonth)}
                                            className="mt-1 w-full text-left text-xs font-bold px-2 py-1.5 rounded-lg border border-provence-purple/50 bg-provence-lavender/40 hover:bg-provence-lavender flex items-center text-gray-700 disabled:opacity-50 disabled:cursor-wait"
                                        >
                                            <FileText className="w-3.5 h-3.5 mr-1.5 text-provence-purple" />
                                            匯出選擇月份班表
                                        </button>
                                        <button
                                            disabled={isExporting}
                                            onClick={() => runExport(onExportYear)}
                                            className="mt-1 w-full text-left text-xs font-bold px-2 py-1.5 rounded-lg border border-provence-purple/50 bg-provence-lavender/40 hover:bg-provence-lavender flex items-center text-gray-700 disabled:opacity-50 disabled:cursor-wait"
                                        >
                                            <CalendarDays className="w-3.5 h-3.5 mr-1.5 text-provence-purple" />
                                            匯出年度班表
                                        </button>
                                        {exportFormat === 'ics' && (
                                            <button
                                                disabled={isExporting || icsRangeEventCount === null}
                                                onClick={async () => {
                                                    if (isExporting || icsRangeEventCount === null) return;
                                                    setIsExporting(true);
                                                    try {
                                                        await onExportRange(icsOptions, icsRange);
                                                    } catch (err) {
                                                        window.alert(err instanceof Error ? err.message : '匯出失敗，請再試一次');
                                                    } finally {
                                                        setIsExporting(false);
                                                        setIsExportOpen(false);
                                                    }
                                                }}
                                                className="mt-1 w-full text-left text-xs font-bold px-2 py-1.5 rounded-lg border border-provence-purple/50 bg-provence-lavender/40 hover:bg-provence-lavender flex items-center text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                <CalendarRange className="w-3.5 h-3.5 mr-1.5 text-provence-purple" />
                                                匯出自訂區間班表
                                            </button>
                                        )}
                                        {isExporting && (
                                            <div className="text-[9px] leading-tight text-provence-purple px-2 py-0.5">
                                                正在產生檔案，請稍候…
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Injected Filter Panel content */}
                {children}
            </div>
        </header>
    );
};

export default Header;
