import React from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import type { SchoolStatus, TimePhase } from '../types/school';
import { SchoolBuildingModel } from './SchoolBuildingModel';
import { ClassroomDoor } from './ClassroomDoor';
import { Blackboard } from './Blackboard';

interface HomePortalProps {
  phase: TimePhase;
  status: SchoolStatus;
  startTime: string;
  lockTime: string;
  cutoffTime: string;
  schoolName: string;
  address: string;
  isSunday: boolean;
  onEnterAdmin: () => void;
  onEnterUser: () => void;
  totalStaffRoles: number;
}

export const HomePortal: React.FC<HomePortalProps> = ({
  phase,
  status,
  startTime,
  lockTime,
  schoolName,
  address,
  isSunday,
  onEnterAdmin,
  onEnterUser,
  totalStaffRoles,
}) => {
  const onDark = phase === 'night';

  const statusHeadline =
    status === 'holiday'
      ? 'Sunday Holiday · Campus Resting'
      : status === 'closed'
      ? `School Closed for Today · Opens ${startTime}`
      : status === 'half'
      ? 'Late Arrival Window · Half Day Active'
      : 'School Campus is Open · Classes Running';

  return (
    <main className="mx-auto max-w-5xl px-3.5 pt-4 pb-16 sm:px-6 sm:pt-6 space-y-6 sm:space-y-8 animate-fade-up">
      {/* Hero School Building Model wrapped in frosted glass */}
      <section
        className={`relative overflow-hidden rounded-[30px] p-4 sm:p-6 ${
          onDark ? 'night-glass text-white' : 'glass text-[#072754]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {schoolName}
            </h1>
            <p className={`text-xs sm:text-sm ${onDark ? 'text-blue-200/85' : 'text-slate-600'}`}>
              {address}
            </p>
          </div>
          <span
            className={`self-start sm:self-auto inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold border ${
              status === 'holiday'
                ? 'bg-amber-400/20 text-amber-800 border-amber-400/50'
                : status === 'closed'
                ? onDark
                  ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
                : status === 'half'
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : onDark
                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                status === 'open'
                  ? 'bg-emerald-500 animate-pulse'
                  : status === 'half'
                  ? 'bg-amber-500 animate-pulse'
                  : status === 'holiday'
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
            />
            {statusHeadline}
          </span>
        </div>

        <SchoolBuildingModel
          status={status}
          phase={phase}
          startTime={startTime}
          lockTime={lockTime}
        />
      </section>

      {/* Two Magnetic 3D Classroom Doors: ADMIN & USER */}
      <section aria-label="Enter School Portals">
        <div className="mb-3 flex items-center justify-between px-1">
          <h2
            className={`font-display text-lg sm:text-xl font-bold tracking-tight ${
              onDark ? 'text-white' : 'text-[#072754]'
            }`}
          >
            Walk Into Your Classroom
          </h2>
          <span
            className={`text-xs font-medium ${
              onDark ? 'text-amber-200/85' : 'text-[#072754]/70'
            }`}
          >
            Hover to open door · Tap to enter
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          <ClassroomDoor
            roomCode="Room 01 · Office"
            label="Admin"
            subtitle="Principal Office · Full School Control"
            badgeText="Principal"
            accentColor="#072754"
            icon={<ShieldCheck className="h-5 w-5 text-[#072754]" />}
            onEnter={onEnterAdmin}
            night={onDark}
          />
          <ClassroomDoor
            roomCode="Room 02 · Staff"
            label="User"
            subtitle={`Teachers, Drivers & ${totalStaffRoles > 0 ? `${totalStaffRoles} More Role${totalStaffRoles > 1 ? 's' : ''}` : 'All Staff'}`}
            badgeText="Staff Portal"
            accentColor="#1d4ed8"
            icon={<Users className="h-5 w-5 text-[#1d4ed8]" />}
            onEnter={onEnterUser}
            night={onDark}
          />
        </div>
      </section>

      {/* Interactive Wooden Blackboard with Walking Student Easter Egg */}
      <section aria-label="School Blackboard">
        <Blackboard isSunday={isSunday} />
      </section>
    </main>
  );
};
