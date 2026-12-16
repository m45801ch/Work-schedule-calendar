import React, { useState } from 'react';
import { Calendar, Filter, ChevronLeft, ChevronRight, LayoutGrid, List, Download, FileText, CalendarDays } from 'lucide-react';
import { ExportFormat } from '../utils/exportSchedule';

interface HeaderProps {
    year: number;
    month: number;
    onYearChange: (y: number) => void;
    onMonthChange: (m: number) => void;
    onJumpToToday: () => void;
    isFilterOpen: boolean;
    onToggleFilter: () => void;
    isFullPage: boolean;
    onToggleView: () => void;
    onExportMonth: (format: ExportFormat) => void;
    onExportYear: (format: ExportFormat) => void;
    children?: React.ReactNode;
}

const Header: React.FC<HeaderProps> = ({
    year, month, onYearChange, onMonthChange, onJumpToToday,
    isFilterOpen, onToggleFilter, isFullPage, onToggleView,
    onExportMonth, onExportYear, children
}) => {
    const [isExportOpen, setIsExportOpen] = useState(false);
    const [exportFormat, setExportFormat] = useState<ExportFormat>('jpg');
    const [isExporting, setIsExporting] = useState(false);

    const runExport = async (handler: (format: ExportFormat) => void | Promise<void>) => {
        if (isExporting) return;
        setIsExporting(true);
        try {
            await handler(exportFormat);
        } finally {
            setIsExporting(false);
            setIsExportOpen(false);
        }
    };

    // Generate options
    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);
    const months = Array.from({ length: 12 }, (_, i) => i);

    // Navigate to previous month
    const handlePrevMonth = () => {
        if (month === 0) {
            onYearChange(year - 1);
            onMonthChange(11);
        } else {
            onMonthChange(month - 1);
        }
    };

    // Navigate to next month
    const handleNextMonth = () => {
        if (month === 11) {
            onYearChange(year + 1);
            onMonthChange(0);
        } else {
            onMonthChange(month + 1);
        }
    };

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
                                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-provence-lavender p-2 z-50">
                                        <div className="text-xs font-bold text-provence-darkPurple px-2 py-1 flex items-center">
                                            <Download className="w-3.5 h-3.5 mr-1" />
                                            匯出班表
                                        </div>

                                        {/* Export format selector */}
                                        <div className="px-2 py-1">
                                            <div className="text-[11px] text-gray-500 mb-1">檔案格式</div>
                                            <div className="grid grid-cols-3 gap-1">
                                                {(['jpg', 'pdf', 'csv'] as ExportFormat[]).map(fmt => (
                                                    <button
                                                        key={fmt}
                                                        type="button"
                                                        onClick={() => setExportFormat(fmt)}
                                                        className={`text-xs font-bold py-1.5 rounded-lg border transition ${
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

                                        <button
                                            disabled={isExporting}
                                            onClick={() => runExport(onExportMonth)}
                                            className="w-full text-left text-sm px-2 py-2 rounded-lg hover:bg-provence-lavender flex items-center text-gray-700 disabled:opacity-50 disabled:cursor-wait"
                                        >
                                            <FileText className="w-4 h-4 mr-2 text-provence-purple" />
                                            匯出選擇月份班表
                                        </button>
                                        <button
                                            disabled={isExporting}
                                            onClick={() => runExport(onExportYear)}
                                            className="w-full text-left text-sm px-2 py-2 rounded-lg hover:bg-provence-lavender flex items-center text-gray-700 disabled:opacity-50 disabled:cursor-wait"
                                        >
                                            <CalendarDays className="w-4 h-4 mr-2 text-provence-purple" />
                                            匯出年度班表
                                        </button>
                                        {isExporting && (
                                            <div className="text-[11px] text-provence-purple px-2 py-1">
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
