import React from 'react';
import { ShiftType, Team } from '../types';

interface TeamBadgeProps {
    team: Team;
    shift: ShiftType;
    baseBgClass: string;
    filterTeam: Team | 'all';
    filterShift: ShiftType | 'all';
}

const TeamBadge: React.FC<TeamBadgeProps> = ({ team, shift, baseBgClass, filterTeam, filterShift }) => {
    
    // Determine Text Color based on Team
    let textColor = 'text-white';
    if (!baseBgClass.includes('text-')) {
        switch(team) {
            case 'A': textColor = 'text-white'; break;
            case 'B': textColor = 'text-yellow-200'; break;
            case 'C': textColor = 'text-pink-200'; break;
            case 'D': textColor = 'text-green-300'; break;
        }
    }

    // Filter Logic
    const matchesTeam = filterTeam === 'all' || filterTeam === team;
    const matchesShift = filterShift === 'all' || filterShift === shift;
    const isMatch = matchesTeam && matchesShift;
    
    const hasActiveFilters = filterTeam !== 'all' || filterShift !== 'all';
    
    const opacityClass = isMatch ? 'opacity-100' : 'opacity-10';
    const scaleClass = (isMatch && hasActiveFilters) ? 'scale-115 shadow-md z-10' : 'scale-100';
    
    return (
        <div 
            className={`
                w-8 h-8 md:w-10 md:h-10 
                rounded-full flex items-center justify-center font-bold shadow-sm 
                transition-all duration-300 ease-in-out
                ${baseBgClass} ${textColor}
                ${opacityClass} ${scaleClass}
            `}
        >
            {team}
        </div>
    );
};

export default TeamBadge;
