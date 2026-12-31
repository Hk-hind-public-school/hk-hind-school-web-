import { useEffect, useMemo, useState } from 'react';
import type { PreviewMode, SchoolSettings, SchoolStatus, TimePhase } from '../types/school';
import { DOW, MONS, pad, timeToMinutes } from '../utils/date';

export interface LiveClockState {
  now: Date;
  hour: number;
  minute: number;
  second: number;
  hour12: string;
  minuteStr: string;
  secondStr: string;
  ampm: 'AM' | 'PM';
  hhmm24: string;
  isoDate: string;
  dateLabel: string;
  dayName: string;
  isSunday: boolean;
  timePhase: TimePhase;
  phase: TimePhase;
  schoolStatus: SchoolStatus;
  status: SchoolStatus;
  schoolStatusLabel: string;
}

function getPreviewDate(mode: PreviewMode, realNow: Date): Date {
  const d = new Date(realNow.getTime());
  if (mode === 'live') return d;
  if (mode === 'morning') {
    d.setHours(7, 45, realNow.getSeconds());
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d;
  }
  if (mode === 'day') {
    d.setHours(11, 30, realNow.getSeconds());
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d;
  }
  if (mode === 'closed') {
    d.setHours(16, 10, realNow.getSeconds());
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d;
  }
  if (mode === 'night') {
    d.setHours(20, 40, realNow.getSeconds());
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d;
  }
  // Sunday mode
  const diff = d.getDay();
  d.setDate(d.getDate() - diff);
  d.setHours(10, 15, realNow.getSeconds());
  return d;
}

export function useLiveClock(settings: SchoolSettings, previewMode: PreviewMode): LiveClockState {
  const [tick, setTick] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setTick(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return useMemo(() => {
    const now = getPreviewDate(previewMode, tick);
    const hour = now.getHours();
    const minute = now.getMinutes();
    const second = now.getSeconds();
    const isSunday = previewMode === 'sunday' || now.getDay() === 0;
    const ampm: 'AM' | 'PM' = hour >= 12 ? 'PM' : 'AM';
    const hr12 = hour % 12 === 0 ? 12 : hour % 12;
    const hhmm24 = `${pad(hour)}:${pad(minute)}`;
    const mins = hour * 60 + minute;

    let timePhase: TimePhase = 'day';
    if (hour >= 5 && hour < 10) timePhase = 'morning';
    else if (hour >= 10 && hour < 16) timePhase = 'day';
    else if (hour >= 16 && hour < 19) timePhase = 'evening';
    else timePhase = 'night';

    const cutMins = timeToMinutes(settings.cutoff || '09:15');
    const lockMins = timeToMinutes(settings.lock || '15:00');
    const startMins = timeToMinutes(settings.startTime || '08:00');

    let schoolStatus: SchoolStatus = 'open';
    let schoolStatusLabel = 'School Open';

    if (isSunday) {
      schoolStatus = 'holiday';
      schoolStatusLabel = 'Sunday Holiday';
    } else if (mins >= lockMins || mins < Math.max(0, startMins - 90)) {
      schoolStatus = 'closed';
      schoolStatusLabel = 'School Closed';
    } else if (mins > cutMins) {
      schoolStatus = 'half';
      schoolStatusLabel = 'Open · Half-Day Mark';
    } else {
      schoolStatus = 'open';
      schoolStatusLabel = 'School Open';
    }

    const isoDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const dayName = DOW[now.getDay()];
    const dateLabel = `${dayName.slice(0, 3)}, ${now.getDate()} ${MONS[now.getMonth()]} ${now.getFullYear()}`;

    return {
      now,
      hour,
      minute,
      second,
      hour12: pad(hr12),
      minuteStr: pad(minute),
      secondStr: pad(second),
      ampm,
      hhmm24,
      isoDate,
      dateLabel,
      dayName,
      isSunday,
      timePhase,
      phase: timePhase,
      schoolStatus,
      status: schoolStatus,
      schoolStatusLabel,
    };
  }, [tick, previewMode, settings.cutoff, settings.lock, settings.startTime]);
}
