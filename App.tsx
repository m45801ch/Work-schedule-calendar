import React, { useState, useMemo } from 'react';
import Header from './components/Header';
import FilterPanel from './components/FilterPanel';
import DayRow from './components/DayRow';
import { getDaysInMonth, getDailyRoster, isTaiwanHoliday } from './utils/shiftLogic';
import { ShiftType, Team } from './types';

function App() {
    const today = new Date();
    
    // State
    const [viewYear, setViewYear] = useState(today.getFullYear());
    const [viewMonth, setViewMonth] = useState(today.getMonth());
    
    const [filterTeam, setFilterTeam] = useState<Team | 'all'>('all');
    const [filterShift, setFilterShift] = useState<ShiftType | 'all'>('all');
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    // Derived Data
    const daysInView = useMemo(() => {
        return getDaysInMonth(viewYear, viewMonth);
    }, [viewYear, viewMonth]);

    const handleJumpToToday = () => {
        const now = new Date();
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
    };

    const handleResetFilters = () => {
        setFilterTeam('all');
        setFilterShift('all');
    };

    return (
        <div className="min-h-screen bg-provence-cream text-gray-700 font-sans pb-20">
            
            <Header
                year={viewYear}
                month={viewMonth}
                onYearChange={setViewYear}
                onMonthChange={setViewMonth}
                onJumpToToday={handleJumpToToday}
                isFilterOpen={isFilterOpen}
                onToggleFilter={() => setIsFilterOpen(!isFilterOpen)}
            >
                <FilterPanel 
                    isOpen={isFilterOpen}
                    filterTeam={filterTeam}
                    filterShift={filterShift}
                    onFilterTeamChange={setFilterTeam}
                    onFilterShiftChange={setFilterShift}
                    onReset={handleResetFilters}
                />
            </Header>

            <main className="max-w-4xl mx-auto px-4 py-6">
                
                {/* Legend */}
                <div className="flex justify-center gap-4 mb-6 text-xs sm:text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full bg-provence-sage"></span>週六
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full bg-provence-terra"></span>週日/假日
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full bg-provence-sunflower"></span>今日
                    </div>
                </div>

                {/* Calendar List Container */}
                <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-provence-lavender">
                    
                    {/* Sticky Table Header */}
                    <div className="grid grid-cols-5 bg-provence-lavender/50 text-provence-darkPurple font-bold py-3 text-center border-b border-provence-purple/20 text-sm sm:text-base sticky top-0 z-40 backdrop-blur-sm">
                        <div className="pl-2">日期</div>
                        <div className="text-blue-900 leading-tight">
                            大夜<br/>
                            <span className="text-[10px] opacity-70 font-normal">00-08</span>
                        </div>
                        <div className="text-sky-600 leading-tight">
                            早班<br/>
                            <span className="text-[10px] opacity-70 font-normal">08-16</span>
                        </div>
                        <div className="text-purple-900 leading-tight">
                            中班<br/>
                            <span className="text-[10px] opacity-70 font-normal">16-00</span>
                        </div>
                        <div className="text-gray-600 leading-tight">
                            休假
                        </div>
                    </div>

                    {/* Rows */}
                    <div className="divide-y divide-gray-100">
                        {daysInView.map((dateObj) => {
                            const roster = getDailyRoster(dateObj);
                            const dayOfWeek = dateObj.getDay();
                            const holidayName = isTaiwanHoliday(dateObj);
                            
                            // Check if this row represents today
                            const isToday = 
                                dateObj.getDate() === today.getDate() &&
                                dateObj.getMonth() === today.getMonth() &&
                                dateObj.getFullYear() === today.getFullYear();

                            return (
                                <DayRow 
                                    key={dateObj.toISOString()}
                                    date={dateObj}
                                    dayOfMonth={dateObj.getDate()}
                                    dayOfWeek={dayOfWeek}
                                    holidayName={holidayName}
                                    roster={roster}
                                    isToday={isToday}
                                    filterTeam={filterTeam}
                                    filterShift={filterShift}
                                />
                            );
                        })}
                    </div>
                </div>
            </main>
        </div>
    );
}

export default App;
