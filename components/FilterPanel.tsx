import React from 'react';
import { ShiftType, Team } from '../types';
import { SlidersHorizontal, XCircle, CalendarRange } from 'lucide-react';

interface FilterPanelProps {
    isOpen: boolean;
    filterTeam: Team | 'all';
    filterShift: ShiftType | 'all';
    onFilterTeamChange: (val: Team | 'all') => void;
    onFilterShiftChange: (val: ShiftType | 'all') => void;
    startMonth: string; // YYYY-MM
    endMonth: string;   // YYYY-MM
    onStartMonthChange: (val: string) => void;
    onEndMonthChange: (val: string) => void;
    onReset: () => void;
}

const FilterPanel: React.FC<FilterPanelProps> = ({
    isOpen, filterTeam, filterShift, onFilterTeamChange, onFilterShiftChange,
    startMonth, endMonth, onStartMonthChange, onEndMonthChange, onReset
}) => {
    if (!isOpen) return null;

    return (
        <div className="mt-3 transition-all duration-300 ease-in-out animate-in fade-in slide-in-from-top-2">
            <div className="bg-white/60 p-3 rounded-xl border border-provence-lavender flex flex-col sm:flex-row flex-wrap gap-3 items-center justify-center md:justify-start shadow-inner backdrop-blur-sm">

                <span className="text-provence-darkPurple font-bold flex items-center text-sm">
                    <SlidersHorizontal className="w-4 h-4 mr-1" />
                    條件設定：
                </span>

                {/* Team Filter */}
                <div className="flex items-center gap-2">
                    <label className="text-xs text-gray-500 font-bold">班別</label>
                    <select
                        value={filterTeam}
                        onChange={(e) => onFilterTeamChange(e.target.value as Team | 'all')}
                        className="text-sm bg-white border border-gray-300 rounded-md px-2 py-1 focus:border-provence-purple outline-none cursor-pointer hover:border-provence-purple text-gray-700"
                    >
                        <option value="all">所有班別 (A/B/C/D)</option>
                        <option value="A">A 班</option>
                        <option value="B">B 班</option>
                        <option value="C">C 班</option>
                        <option value="D">D 班</option>
                    </select>
                </div>

                {/* Shift Filter */}
                <div className="flex items-center gap-2">
                    <label className="text-xs text-gray-500 font-bold">時段</label>
                    <select
                        value={filterShift}
                        onChange={(e) => onFilterShiftChange(e.target.value as ShiftType | 'all')}
                        className="text-sm bg-white border border-gray-300 rounded-md px-2 py-1 focus:border-provence-purple outline-none cursor-pointer hover:border-provence-purple text-gray-700"
                    >
                        <option value="all">所有時段</option>
                        <option value="M">早班 (08-16)</option>
                        <option value="P">中班 (16-00)</option>
                        <option value="N">大夜 (00-08)</option>
                        <option value="R">休假</option>
                    </select>
                </div>

                {/* Date Range: start month - end month (auto applies on change) */}
                <div className="flex items-center gap-2">
                    <label className="text-xs text-gray-500 font-bold flex items-center">
                        <CalendarRange className="w-4 h-4 mr-1" />
                        日期區間
                    </label>
                    <input
                        type="month"
                        value={startMonth}
                        onChange={(e) => e.target.value && onStartMonthChange(e.target.value)}
                        aria-label="開始月份"
                        className="text-sm bg-white border border-gray-300 rounded-md px-2 py-1 focus:border-provence-purple outline-none cursor-pointer hover:border-provence-purple text-gray-700"
                    />
                    <span className="text-gray-400 text-xs">-</span>
                    <input
                        type="month"
                        value={endMonth}
                        onChange={(e) => e.target.value && onEndMonthChange(e.target.value)}
                        aria-label="結束月份"
                        className="text-sm bg-white border border-gray-300 rounded-md px-2 py-1 focus:border-provence-purple outline-none cursor-pointer hover:border-provence-purple text-gray-700"
                    />
                </div>

                <button
                    onClick={onReset}
                    className="text-xs text-provence-terra underline hover:text-red-600 ml-auto sm:ml-2 flex items-center"
                >
                    <XCircle className="w-3 h-3 mr-1" />
                    清除條件
                </button>
            </div>
        </div>
    );
};

export default FilterPanel;
