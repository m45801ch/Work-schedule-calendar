import React, { useState, useMemo, useRef, useEffect } from 'react';
import Header from './components/Header';
import FilterPanel from './components/FilterPanel';
import DayRow from './components/DayRow';
import MonthGrid from './components/MonthGrid';
import { getDaysInMonth, getDailyRoster, isTaiwanHoliday, getMakeupWorkday, ensureHolidayYears } from './utils/shiftLogic';
import { exportSchedule, ExportFormat, IcsExportOptions, ExportDateRange } from './utils/exportSchedule';
import { ShiftType, Team } from './types';
import { SHIFT_COLORS } from './components/shiftStyles';

const toMonthKey = (year: number, month: number): string =>
    `${year}-${(month + 1).toString().padStart(2, '0')}`;

const parseMonthKey = (key: string): { year: number; month: number } => {
    const [y, m] = key.split('-').map(Number);
    return { year: y, month: m - 1 };
};

function App() {
    const today = new Date();

    // State
    const [viewYear, setViewYear] = useState(today.getFullYear());
    const [viewMonth, setViewMonth] = useState(today.getMonth());

    const [filterTeam, setFilterTeam] = useState<Team | 'all'>('all');
    const [filterShift, setFilterShift] = useState<ShiftType | 'all'>('all');
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [isFullPage, setIsFullPage] = useState(false);
    const [heartbeatKey, setHeartbeatKey] = useState(0);
    const [slideDir, setSlideDir] = useState<'next' | 'prev' | null>(null);
    // 遠端假日資料載入後遞增，觸發畫面重新渲染
    const [, setHolidayVersion] = useState(0);

    // Date range filter (start month - end month), applied immediately on change
    const [startMonth, setStartMonth] = useState(toMonthKey(today.getFullYear(), today.getMonth()));
    const [endMonth, setEndMonth] = useState(toMonthKey(today.getFullYear(), today.getMonth()));

    // Derived Data
    const daysInView = useMemo(() => {
        return getDaysInMonth(viewYear, viewMonth);
    }, [viewYear, viewMonth]);

    // Months to render in full-page layout (startMonth .. endMonth)
    const rangeMonths = useMemo(() => {
        const start = parseMonthKey(startMonth);
        const end = parseMonthKey(endMonth);
        const result: { year: number; month: number }[] = [];
        let y = start.year;
        let m = start.month;
        // Guard against excessively wide ranges
        let guard = 0;
        while ((y < end.year || (y === end.year && m <= end.month)) && guard < 120) {
            result.push({ year: y, month: m });
            m++;
            if (m > 11) {
                m = 0;
                y++;
            }
            guard++;
        }
        return result;
    }, [startMonth, endMonth]);

    const syncViewMonth = (year: number, month: number) => {
        setViewYear(year);
        setViewMonth(month);
        setStartMonth(toMonthKey(year, month));
        setEndMonth(toMonthKey(year, month));
    };

    // 自動抓取目前檢視年份與日期範圍年份的假日資料（含跨年度的前後一年）
    useEffect(() => {
        const years = new Set<number>([viewYear - 1, viewYear, viewYear + 1]);
        rangeMonths.forEach(({ year }) => {
            years.add(year - 1);
            years.add(year);
            years.add(year + 1);
        });
        let cancelled = false;
        ensureHolidayYears(Array.from(years)).then(() => {
            if (!cancelled) setHolidayVersion(v => v + 1);
        });
        return () => { cancelled = true; };
    }, [viewYear, rangeMonths]);

    // List view: after month changes, scroll to today (if current month) or day 1
    useEffect(() => {
        if (isFullPage) return;
        const now = new Date();
        const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth();
        const timer = window.setTimeout(() => {
            const selector = isCurrentMonth ? '[data-today="true"]' : '[data-day="1"]';
            const target = document.querySelector(selector) as HTMLElement | null;
            const header = document.querySelector('header') as HTMLElement | null;
            const offset = (header?.offsetHeight ?? 0) + 8;
            if (target) {
                const top = target.getBoundingClientRect().top + window.scrollY - offset;
                window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
            } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }, 80);
        return () => window.clearTimeout(timer);
    }, [viewYear, viewMonth, isFullPage]);

    const handleYearChange = (y: number) => syncViewMonth(y, viewMonth);
    const handleMonthChange = (m: number) => syncViewMonth(viewYear, m);

    // Prev / Next month with year rollover (also triggers slide animation)
    const goPrevMonth = () => {
        setSlideDir('prev');
        if (viewMonth === 0) syncViewMonth(viewYear - 1, 11);
        else syncViewMonth(viewYear, viewMonth - 1);
    };
    const goNextMonth = () => {
        setSlideDir('next');
        if (viewMonth === 11) syncViewMonth(viewYear + 1, 0);
        else syncViewMonth(viewYear, viewMonth + 1);
    };

    // Mobile swipe: left -> next month, right -> prev month
    const touchStartRef = useRef<{ x: number; y: number } | null>(null);
    const handleTouchStart = (e: React.TouchEvent) => {
        const t = e.touches[0];
        touchStartRef.current = { x: t.clientX, y: t.clientY };
    };
    const handleTouchEnd = (e: React.TouchEvent) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (dx < 0) goNextMonth();
        else goPrevMonth();
    };

    const handleJumpToToday = () => {
        const now = new Date();
        syncViewMonth(now.getFullYear(), now.getMonth());
    };

    // Immediate auto-query when date range changes
    const handleStartMonthChange = (val: string) => {
        setStartMonth(val);
        let nextEnd = endMonth;
        if (val > endMonth) {
            nextEnd = val;
            setEndMonth(val);
        }
        const start = parseMonthKey(val);
        setViewYear(start.year);
        setViewMonth(start.month);
        void nextEnd;
    };

    const handleEndMonthChange = (val: string) => {
        setEndMonth(val);
        if (val < startMonth) {
            setStartMonth(val);
            const start = parseMonthKey(val);
            setViewYear(start.year);
            setViewMonth(start.month);
        }
    };

    // Legend: click a shift to filter (high contrast vs transparent), click again to clear
    const handleLegendShiftClick = (shift: ShiftType) => {
        setFilterShift(prev => (prev === shift ? 'all' : shift));
    };

    // Legend: click "今日" to jump to today and play heartbeat animation
    const handleLegendTodayClick = () => {
        const now = new Date();
        syncViewMonth(now.getFullYear(), now.getMonth());
        setHeartbeatKey(prev => prev + 1);
    };

    const handleResetFilters = () => {
        setFilterTeam('all');
        setFilterShift('all');
    };

    const handleExportMonth = async (format: ExportFormat, icsOptions?: IcsExportOptions) => {
        await exportSchedule(format, 'month', viewYear, viewMonth, icsOptions);
    };

    const handleExportYear = async (format: ExportFormat, icsOptions?: IcsExportOptions) => {
        await exportSchedule(format, 'year', viewYear, viewMonth, icsOptions);
    };

    const handleExportRange = async (icsOptions: IcsExportOptions, dateRange: ExportDateRange) => {
        await exportSchedule('ics', 'range', viewYear, viewMonth, icsOptions, dateRange);
    };

    return (
        <div className="min-h-screen bg-provence-cream text-gray-700 font-sans pb-20">

            <Header
                year={viewYear}
                month={viewMonth}
                onYearChange={handleYearChange}
                onMonthChange={handleMonthChange}
                onJumpToToday={handleJumpToToday}
                onPrevMonth={goPrevMonth}
                onNextMonth={goNextMonth}
                isFilterOpen={isFilterOpen}
                onToggleFilter={() => setIsFilterOpen(!isFilterOpen)}
                isFullPage={isFullPage}
                onToggleView={() => setIsFullPage(prev => !prev)}
                onExportMonth={handleExportMonth}
                onExportYear={handleExportYear}
                onExportRange={handleExportRange}
            >
                <FilterPanel
                    isOpen={isFilterOpen}
                    filterTeam={filterTeam}
                    filterShift={filterShift}
                    onFilterTeamChange={setFilterTeam}
                    onFilterShiftChange={setFilterShift}
                    startMonth={startMonth}
                    endMonth={endMonth}
                    onStartMonthChange={handleStartMonthChange}
                    onEndMonthChange={handleEndMonthChange}
                    onReset={handleResetFilters}
                />
            </Header>

            <main
                className={`${isFullPage ? 'max-w-7xl' : 'max-w-4xl'} mx-auto px-2 sm:px-4 py-6 transition-all`}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
            >
                <div
                    key={`${viewYear}-${viewMonth}`}
                    className={slideDir === 'next' ? 'month-slide-next' : slideDir === 'prev' ? 'month-slide-prev' : ''}
                >

                {/* Legend (clickable: shift items filter, today item jumps + heartbeat) */}
                <div className="flex justify-center flex-wrap gap-2 sm:gap-3 mb-6 text-xs sm:text-sm text-gray-500">
                    {(['M', 'P', 'N', 'R'] as ShiftType[]).map(shift => {
                        const label = shift === 'M' ? '早班' : shift === 'P' ? '中班' : shift === 'N' ? '夜班' : '休假';
                        const isActive = filterShift === shift;
                        return (
                            <button
                                key={shift}
                                type="button"
                                onClick={() => handleLegendShiftClick(shift)}
                                aria-pressed={isActive}
                                className={`flex items-center gap-1 px-2 py-1 rounded-full border transition active:scale-95 cursor-pointer ${
                                    isActive
                                        ? 'border-provence-purple bg-provence-lavender text-provence-darkPurple font-bold ring-2 ring-provence-purple'
                                        : 'border-transparent hover:bg-provence-lavender/60'
                                }`}
                            >
                                <span className={`w-3 h-3 rounded-sm ${SHIFT_COLORS[shift]}`}></span>
                                {label}
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={handleLegendTodayClick}
                        className="flex items-center gap-1 px-2 py-1 rounded-full border border-transparent hover:bg-provence-lavender/60 transition active:scale-95 cursor-pointer"
                    >
                        <span className="w-3 h-3 rounded-full bg-provence-sunflower"></span>
                        今日
                    </button>
                </div>

                {isFullPage ? (
                    <div className="flex flex-col gap-6">
                        {rangeMonths.map(({ year, month }) => (
                            <MonthGrid
                                key={`${year}-${month}`}
                                year={year}
                                month={month}
                                filterTeam={filterTeam}
                                filterShift={filterShift}
                                heartbeatKey={heartbeatKey}
                            />
                        ))}
                    </div>
                ) : (
                    /* Calendar List Container */
                    <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-provence-lavender">

                        {/* Sticky Table Header */}
                        <div className="grid grid-cols-5 bg-provence-lavender/50 text-provence-darkPurple font-bold py-3 text-center border-b border-provence-purple/20 text-sm sm:text-base sticky top-0 z-40 backdrop-blur-sm">
                            <div className="pl-2">日期</div>
                            <div className="leading-tight">
                                大夜<br/>
                                <span className="text-[10px] opacity-70 font-normal">00-08</span>
                            </div>
                            <div className="leading-tight">
                                早班<br/>
                                <span className="text-[10px] opacity-70 font-normal">08-16</span>
                            </div>
                            <div className="leading-tight">
                                中班<br/>
                                <span className="text-[10px] opacity-70 font-normal">16-00</span>
                            </div>
                            <div className="leading-tight">
                                休假
                            </div>
                        </div>

                        {/* Rows */}
                        <div className="divide-y divide-gray-100">
                            {daysInView.map((dateObj) => {
                                const roster = getDailyRoster(dateObj);
                                const dayOfWeek = dateObj.getDay();
                                const holidayName = isTaiwanHoliday(dateObj);
                                const makeupWorkday = getMakeupWorkday(dateObj);

                                // Check if this row represents today
                                const isToday =
                                    dateObj.getDate() === today.getDate() &&
                                    dateObj.getMonth() === today.getMonth() &&
                                    dateObj.getFullYear() === today.getFullYear();

                                return (
                                    <DayRow
                                        key={`${dateObj.toISOString()}-${isToday ? heartbeatKey : 0}`}
                                        date={dateObj}
                                        dayOfMonth={dateObj.getDate()}
                                        dayOfWeek={dayOfWeek}
                                        holidayName={holidayName}
                                        makeupWorkday={makeupWorkday}
                                        roster={roster}
                                        isToday={isToday}
                                        filterTeam={filterTeam}
                                        filterShift={filterShift}
                                        heartbeatKey={heartbeatKey}
                                    />
                                );
                            })}
                        </div>
                    </div>
                )}
                </div>
                <footer className="mt-8 text-center text-[10px] sm:text-xs text-gray-400 leading-relaxed">
                    假日資料來源：政府資料開放平臺（行政院人事行政總處辦公日曆表）
                </footer>
            </main>
        </div>
    );
}

export default App;
