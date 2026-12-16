import React from 'react';
import { ShiftType, Team } from '../types';
import { TEAM_TEXT_COLORS } from './shiftStyles';

interface TeamBadgeProps {
    team: Team;
    shift: ShiftType;
    filterTeam: Team | 'all';
    filterShift: ShiftType | 'all';
}

// 列表頁：不顯示班別底色，只保留底圖 + 藝術感文字
// 深色班別字 + 白色描邊與柔和陰影，讓文字在底圖上清楚又有層次
const TeamBadge: React.FC<TeamBadgeProps> = ({ team, shift, filterTeam, filterShift }) => {
    // Filter Logic
    const matchesTeam = filterTeam === 'all' || filterTeam === team;
    const matchesShift = filterShift === 'all' || filterShift === shift;
    const isMatch = matchesTeam && matchesShift;

    const hasActiveFilters = filterTeam !== 'all' || filterShift !== 'all';

    const opacityClass = isMatch ? 'opacity-100' : 'opacity-10';
    const scaleClass = (isMatch && hasActiveFilters) ? 'scale-125 z-10' : 'scale-100';

    return (
        <div
            className={`
                flex items-center justify-center select-none
                transition-all duration-300 ease-in-out
                ${opacityClass} ${scaleClass}
            `}
        >
            <span
                className={`
                    font-black text-xl md:text-2xl leading-none tracking-tighter
                    italic
                    ${TEAM_TEXT_COLORS[team]}
                `}
                style={{
                    textShadow:
                        '0 0 2px rgba(255,255,255,0.95), 1px 1px 0 rgba(255,255,255,0.9), -1px -1px 0 rgba(255,255,255,0.9), 0 3px 6px rgba(0,0,0,0.35)'
                }}
            >
                {team}
            </span>
        </div>
    );
};

export default TeamBadge;
