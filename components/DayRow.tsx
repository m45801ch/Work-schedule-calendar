import React, { useRef, useEffect } from 'react';
import { DailyRoster, ShiftType, Team } from '../types';
import { WEEKDAY_NAMES } from '../constants';
import TeamBadge from './TeamBadge';

interface DayRowProps {
    date: Date;
    dayOfMonth: number;
    dayOfWeek: number;
    holidayName: string | null;
    roster: DailyRoster;
    isToday: boolean;
    filterTeam: Team | 'all';
    filterShift: ShiftType | 'all';
}

const DayRow: React.FC<DayRowProps> = ({ 
    date, dayOfMonth, dayOfWeek, holidayName, roster, isToday,
    filterTeam, filterShift 
}) => {
    const rowRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isToday && rowRef.current) {
            // Smooth scroll to today on mount or update
            rowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [isToday]);

    // Styling logic
    let dateColorClass = 'text-gray-600'; // Normal
    if (dayOfWeek === 6) dateColorClass = 'text-provence-sage'; // Sat
    if (dayOfWeek === 0 || holidayName) dateColorClass = 'text-provence-terra'; // Sun or Holiday

    const todayClasses = isToday 
        ? 'bg-provence-sunflower/20 border-l-4 border-provence-sunflower' 
        : 'hover:bg-gray-50 border-l-4 border-transparent';

    const subLabel = holidayName 
        ? <span className="text-[10px] block leading-tight text-provence-terra font-medium">{holidayName}</span>
        : <span className="text-xs opacity-70">({WEEKDAY_NAMES[dayOfWeek]})</span>;

    const renderBadges = (teams: Team[], shift: ShiftType, bgClass: string) => (
        <div className="flex justify-center flex-wrap gap-1">
            {teams.map(t => (
                <TeamBadge 
                    key={t} 
                    team={t} 
                    shift={shift} 
                    baseBgClass={bgClass}
                    filterTeam={filterTeam}
                    filterShift={filterShift}
                />
            ))}
        </div>
    );

    return (
        <div 
            ref={rowRef}
            className={`grid grid-cols-5 py-3 items-center text-center transition-colors duration-200 border-b border-gray-100 ${todayClasses}`}
        >
            {/* Date Column */}
            <div className="flex flex-col justify-center items-center border-r border-gray-100 pl-2">
                <span className={`text-xl font-bold leading-none ${dateColorClass}`}>
                    {dayOfMonth}
                </span>
                <div className={`mt-1 ${dateColorClass}`}>
                    {subLabel}
                </div>
            </div>

            {/* Shifts */}
            {renderBadges(roster.N, 'N', 'bg-blue-900')}
            {renderBadges(roster.M, 'M', 'bg-sky-400')}
            {renderBadges(roster.P, 'P', 'bg-provence-purple')}
            {renderBadges(roster.R, 'R', 'bg-gray-200 text-gray-500')}
        </div>
    );
};

export default DayRow;
