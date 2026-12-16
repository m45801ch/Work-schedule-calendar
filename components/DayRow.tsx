import React, { useRef, useEffect } from 'react';
import { DailyRoster, ShiftType, Team } from '../types';
import { WEEKDAY_NAMES } from '../constants';
import TeamBadge from './TeamBadge';

// 列表頁各時段欄位的底圖（透明度 50%）：早班藍天、中班夕陽、夜班星空
const BASE = import.meta.env.BASE_URL;
const SHIFT_BG_IMAGES: Partial<Record<ShiftType, string>> = {
    M: `${BASE}shift-bg/morning.png`,
    P: `${BASE}shift-bg/afternoon.png`,
    N: `${BASE}shift-bg/night.png`,
    R: `${BASE}shift-bg/rest.png`
};

interface DayRowProps {
    date: Date;
    dayOfMonth: number;
    dayOfWeek: number;
    holidayName: string | null;
    makeupWorkday?: string | null;
    roster: DailyRoster;
    isToday: boolean;
    filterTeam: Team | 'all';
    filterShift: ShiftType | 'all';
    heartbeatKey?: number;
}

const DayRow: React.FC<DayRowProps> = ({ 
    date, dayOfMonth, dayOfWeek, holidayName, makeupWorkday = null, roster, isToday,
    filterTeam, filterShift, heartbeatKey = 0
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

    let dateColorClassFinal = dateColorClass;
    if (!holidayName && makeupWorkday) dateColorClassFinal = 'text-amber-600';

    const subLabel = holidayName
        ? <span className="text-[10px] block leading-tight text-provence-terra font-medium">{holidayName}</span>
        : makeupWorkday
            ? <span className="text-[10px] block leading-tight text-amber-600 font-medium">{makeupWorkday}</span>
            : <span className="text-xs opacity-70">({WEEKDAY_NAMES[dayOfWeek]})</span>;

    const renderBadges = (teams: Team[], shift: ShiftType) => {
        const bgImage = SHIFT_BG_IMAGES[shift];
        return (
            <div className="relative overflow-hidden rounded-lg mx-1 min-h-[44px]">
                {bgImage && (
                    <img
                        src={bgImage}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none select-none"
                    />
                )}
                <div className="relative z-10 flex justify-center flex-wrap gap-2 py-1.5 px-0.5">
                    {teams.map(t => (
                        <TeamBadge
                            key={t}
                            team={t}
                            shift={shift}
                            filterTeam={filterTeam}
                            filterShift={filterShift}
                        />
                    ))}
                </div>
            </div>
        );
    };

    return (
        <div 
            ref={rowRef}
            data-day={dayOfMonth}
            data-today={isToday ? 'true' : undefined}
            className={`grid grid-cols-5 py-3 items-center text-center transition-colors duration-200 border-b border-gray-100 ${todayClasses} ${isToday && heartbeatKey > 0 ? 'heartbeat-once' : ''}`}
        >
            {/* Date Column */}
            <div className="flex flex-col justify-center items-center border-r border-gray-100 pl-2">
                <span className={`text-xl font-bold leading-none ${dateColorClassFinal}`}>
                    {dayOfMonth}
                </span>
                <div className={`mt-1 ${dateColorClassFinal}`}>
                    {subLabel}
                </div>
            </div>

            {/* Shifts */}
            {renderBadges(roster.N, 'N')}
            {renderBadges(roster.M, 'M')}
            {renderBadges(roster.P, 'P')}
            {renderBadges(roster.R, 'R')}
        </div>
    );
};

export default DayRow;
