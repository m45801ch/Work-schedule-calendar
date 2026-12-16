import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { TEAMS, WEEKDAY_NAMES } from '../constants';
import { getDaysInMonth, getShiftForTeam, isTaiwanHoliday, getMakeupWorkday } from '../utils/shiftLogic';
import { ShiftType, Team } from '../types';
import { SHIFT_BG_CLASSES, SHIFT_LABELS, SHIFT_SHORT_LABELS, TEAM_TEXT_COLORS } from './shiftStyles';

const BASE = import.meta.env.BASE_URL;
const SHIFT_BG_IMAGES: Partial<Record<ShiftType, string>> = {
    M: `${BASE}shift-bg/morning.png`,
    P: `${BASE}shift-bg/afternoon.png`,
    N: `${BASE}shift-bg/night.png`,
    R: `${BASE}shift-bg/rest.png`
};

interface MonthGridProps {
    year: number;
    month: number;
    filterTeam: Team | 'all';
    filterShift: ShiftType | 'all';
    heartbeatKey?: number;
}

const MonthGrid: React.FC<MonthGridProps> = ({ year, month, filterTeam, filterShift, heartbeatKey = 0 }) => {
    const now = new Date();
    const days = getDaysInMonth(year, month);
    const firstWeekday = new Date(year, month, 1).getDay();
    const hasActiveFilters = filterTeam !== 'all' || filterShift !== 'all';
    const todayRef = useRef<HTMLDivElement>(null);
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);

    useEffect(() => {
        if (heartbeatKey > 0 && todayRef.current) {
            todayRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [heartbeatKey]);

    const cells: (Date | null)[] = [
        ...Array.from({ length: firstWeekday }, () => null),
        ...days
    ];

    return (
        <section className="bg-white rounded-2xl shadow-xl overflow-hidden border border-provence-lavender">
            <div className="bg-provence-lavender/50 text-provence-darkPurple font-bold text-center py-2.5 border-b border-provence-purple/20 text-sm sm:text-base">
                {year}年 {month + 1}月
            </div>

            <div className="grid grid-cols-7 bg-provence-lavender/30 text-xs sm:text-sm font-bold text-center border-b border-gray-200">
                {WEEKDAY_NAMES.map((name, idx) => (
                    <div
                        key={name}
                        className={`py-1.5 ${idx === 0 ? 'text-provence-terra' : idx === 6 ? 'text-provence-sage' : 'text-gray-600'}`}
                    >
                        {name}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7">
                {cells.map((date, idx) => {
                    if (!date) {
                        return (
                            <div
                                key={`empty-${idx}`}
                                className="border-r border-b border-gray-100 bg-gray-50/60 min-h-[88px] sm:min-h-[104px]"
                            />
                        );
                    }

                    const dayOfWeek = date.getDay();
                    const holidayName = isTaiwanHoliday(date);
                    const makeupWorkday = getMakeupWorkday(date);
                    const isToday =
                        date.getDate() === now.getDate() &&
                        date.getMonth() === now.getMonth() &&
                        date.getFullYear() === now.getFullYear();

                    let dateColorClass = 'text-gray-700';
                    if (dayOfWeek === 6) dateColorClass = 'text-provence-sage';
                    if (dayOfWeek === 0 || holidayName) dateColorClass = 'text-provence-terra';
                    if (!holidayName && makeupWorkday) dateColorClass = 'text-amber-600';

                    return (
                        <div
                            key={`${date.toISOString()}-${isToday ? heartbeatKey : 0}`}
                            ref={isToday ? todayRef : undefined}
                            onClick={() => setSelectedDate(date)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedDate(date); }}
                            className={`cursor-pointer active:bg-provence-lavender/40 border-r border-b border-gray-100 p-1 sm:p-1.5 flex flex-col gap-0.5 sm:gap-1 min-h-[88px] sm:min-h-[104px] ${
                                isToday ? 'bg-provence-sunflower/20 ring-1 ring-inset ring-provence-sunflower' : ''
                            } ${isToday && heartbeatKey > 0 ? 'heartbeat-once' : ''}`}
                        >
                            <div className="flex items-baseline justify-between leading-none px-0.5">
                                <span className={`text-sm sm:text-base font-bold ${dateColorClass}`}>
                                    {date.getDate()}
                                </span>
                                {holidayName && (
                                    <span className="text-[8px] sm:text-[10px] text-provence-terra font-medium truncate max-w-[70%]">
                                        {holidayName}
                                    </span>
                                )}
                                {!holidayName && makeupWorkday && (
                                    <span className="text-[8px] sm:text-[10px] text-amber-600 font-medium truncate max-w-[70%]">
                                        {makeupWorkday}
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-col gap-0.5">
                                {TEAMS.map(team => {
                                    const shift = getShiftForTeam(team, date);
                                    const matchesTeam = filterTeam === 'all' || filterTeam === team;
                                    const matchesShift = filterShift === 'all' || filterShift === shift;
                                    const isMatch = matchesTeam && matchesShift;
                                    const dimmed = hasActiveFilters && !isMatch;

                                    const bgImage = SHIFT_BG_IMAGES[shift];

                                    return (
                                        <div
                                            key={team}
                                            title={`${team}班 ${SHIFT_SHORT_LABELS[shift]}`}
                                            className={`relative overflow-hidden flex items-center justify-between rounded px-1 py-0.5 text-[10px] sm:text-xs font-bold leading-tight transition-opacity duration-200 ${bgImage ? 'bg-white' : SHIFT_BG_CLASSES[shift]} ${TEAM_TEXT_COLORS[team]} ${dimmed ? 'opacity-15' : 'opacity-100'}`}
                                        >
                                            {bgImage && (
                                                <img
                                                    src={bgImage}
                                                    alt=""
                                                    aria-hidden="true"
                                                    className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none select-none"
                                                />
                                            )}
                                            <span
                                                className="relative z-10 font-black text-xs sm:text-sm leading-none tracking-tighter italic"
                                                style={{
                                                    textShadow:
                                                        '0 0 2px rgba(255,255,255,0.95), 1px 1px 0 rgba(255,255,255,0.9), -1px -1px 0 rgba(255,255,255,0.9), 0 2px 4px rgba(0,0,0,0.3)'
                                                }}
                                            >
                                                {team}
                                            </span>
                                            <span className="relative z-10 leading-none" style={{ textShadow: '0 0 2px rgba(255,255,255,0.9), 0 1px 1px rgba(255,255,255,0.85)' }}>
                                                {SHIFT_SHORT_LABELS[shift]}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>

            {selectedDate && (() => {
                const dayOfWeek = selectedDate.getDay();
                const holidayName = isTaiwanHoliday(selectedDate);
                const makeupWorkday = getMakeupWorkday(selectedDate);
                const isToday =
                    selectedDate.getDate() === now.getDate() &&
                    selectedDate.getMonth() === now.getMonth() &&
                    selectedDate.getFullYear() === now.getFullYear();
                const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                return (
                    <div
                        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
                        onClick={() => setSelectedDate(null)}
                    >
                        <div
                            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-provence-lavender"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="bg-provence-lavender/60 px-4 py-3 flex items-start justify-between gap-2">
                                <div>
                                    <div className="text-lg font-bold text-provence-darkPurple">
                                        {selectedDate.getFullYear()}年{selectedDate.getMonth() + 1}月{selectedDate.getDate()}日
                                        {isToday && (
                                            <span className="ml-2 text-xs bg-provence-sunflower text-white rounded-full px-2 py-0.5 align-middle">今日</span>
                                        )}
                                    </div>
                                    <div className={`text-sm mt-0.5 ${dayOfWeek === 0 || holidayName ? 'text-provence-terra' : makeupWorkday ? 'text-amber-600' : dayOfWeek === 6 ? 'text-provence-sage' : 'text-gray-600'}`}>
                                        星期{WEEKDAY_NAMES[dayOfWeek]}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedDate(null)}
                                    className="p-1 rounded-full hover:bg-white/70 text-provence-darkPurple flex-shrink-0"
                                    aria-label="關閉"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {(holidayName || isWeekend) && (
                                <div className="px-4 py-3 border-b border-gray-100 bg-red-50/60">
                                    <div className="text-xs text-gray-500 mb-0.5">假日</div>
                                    <div className="text-base font-bold text-provence-terra break-words">
                                        {holidayName || (dayOfWeek === 6 ? '星期六' : '星期日')}
                                    </div>
                                </div>
                            )}

                            {!holidayName && makeupWorkday && (
                                <div className="px-4 py-3 border-b border-gray-100 bg-amber-50">
                                    <div className="text-xs text-gray-500 mb-0.5">補班日</div>
                                    <div className="text-base font-bold text-amber-600 break-words">
                                        {makeupWorkday}
                                    </div>
                                </div>
                            )}

                            <div className="p-4 flex flex-col gap-2">
                                {TEAMS.map(team => {
                                    const shift = getShiftForTeam(team, selectedDate);
                                    const bgImage = SHIFT_BG_IMAGES[shift];
                                    return (
                                        <div
                                            key={team}
                                            className={`relative overflow-hidden flex items-center justify-between rounded-lg px-4 py-2.5 ${bgImage ? 'bg-white' : SHIFT_BG_CLASSES[shift]}`}
                                        >
                                            {bgImage && (
                                                <img
                                                    src={bgImage}
                                                    alt=""
                                                    aria-hidden="true"
                                                    className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none select-none"
                                                />
                                            )}
                                            <span
                                                className={`relative z-10 font-black text-2xl leading-none tracking-tighter italic ${TEAM_TEXT_COLORS[team]}`}
                                                style={{
                                                    textShadow:
                                                        '0 0 2px rgba(255,255,255,0.95), 1px 1px 0 rgba(255,255,255,0.9), -1px -1px 0 rgba(255,255,255,0.9), 0 2px 4px rgba(0,0,0,0.3)'
                                                }}
                                            >
                                                {team}
                                            </span>
                                            <span
                                                className={`relative z-10 text-base font-bold leading-none ${TEAM_TEXT_COLORS[team]}`}
                                                style={{ textShadow: '0 0 2px rgba(255,255,255,0.9), 0 1px 1px rgba(255,255,255,0.85)' }}
                                            >
                                                {SHIFT_LABELS[shift]}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                );
            })()}
        </section>
    );
};

export default MonthGrid;
