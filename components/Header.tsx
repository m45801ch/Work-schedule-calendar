import React from 'react';
import { Calendar, Filter, ChevronLeft, ChevronRight } from 'lucide-react';

interface HeaderProps {
    year: number;
    month: number;
    onYearChange: (y: number) => void;
    onMonthChange: (m: number) => void;
    onJumpToToday: () => void;
    isFilterOpen: boolean;
    onToggleFilter: () => void;
    children?: React.ReactNode;
}

const Header: React.FC<HeaderProps> = ({ 
    year, month, onYearChange, onMonthChange, onJumpToToday, 
    isFilterOpen, onToggleFilter, children 
}) => {
    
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
            <div className="max-w-4xl mx-auto px-4 py-3 md:py-4">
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
                    <div className="flex flex-nowrap gap-2 items-center justify-center w-full md:w-auto">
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
                            className="bg-white border border-provence-purple text-provence-darkPurple rounded-lg px-2 py-1.5 text-xs md:text-sm outline-none focus:ring-2 focus:ring-provence-purple cursor-pointer flex-grow md:flex-grow-0"
                        >
                            {years.map(y => <option key={y} value={y}>{y}年</option>)}
                        </select>

                        <select 
                            value={month}
                            onChange={(e) => onMonthChange(parseInt(e.target.value))}
                            className="bg-white border border-provence-purple text-provence-darkPurple rounded-lg px-2 py-1.5 text-xs md:text-sm outline-none focus:ring-2 focus:ring-provence-purple cursor-pointer flex-grow md:flex-grow-0"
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
                    </div>
                </div>

                {/* Injected Filter Panel content */}
                {children}
            </div>
        </header>
    );
};

export default Header;
