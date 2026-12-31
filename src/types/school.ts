export type ClassName =
  | 'Nursery'
  | 'LKG'
  | 'UKG'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10';

export type AttendanceStatus = 'P' | 'H' | 'A';
export type ExamKey = 'fa1' | 'fa2' | 'fa3' | 'fa4' | 'half' | 'yearly';
export type ChapterStatus = 'pending' | 'ongoing' | 'done';
export type NoticeKind = 'general' | 'holiday' | 'exam' | 'event' | 'function';
export type CalendarKind = 'holiday' | 'exam' | 'event' | 'function';
export type TimePhase = 'morning' | 'day' | 'evening' | 'night';
export type SchoolStatus = 'open' | 'half' | 'closed' | 'holiday';
export type PreviewMode = 'live' | 'morning' | 'day' | 'closed' | 'night' | 'sunday';

export interface Student {
  id: string;
  name: string;
  cls: string;
  guardian: string;
  phone: string;
  address: string;
}

export interface Teacher {
  id: string;
  name: string;
  subject: string;
  classes: string;
  phone: string;
  qualification: string;
  active?: boolean;
  isNew?: boolean;
  signatureDataUrl?: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  route: string;
  vehicle: string;
  active?: boolean;
  isNew?: boolean;
}

export interface StaffRole {
  id: string;
  name: string;
  color: string;
  canMarkStudents?: boolean;
  canUploadDiary?: boolean;
  createdAt?: string;
}

export interface CustomStaffMember {
  id: string;
  roleId: string;
  name: string;
  phone: string;
  shift?: string;
  duty?: string;
  active?: boolean;
  isNew?: boolean;
}

export interface DayAttendance {
  students: Record<string, AttendanceStatus>;
  teachers: Record<string, AttendanceStatus>;
  drivers: Record<string, AttendanceStatus>;
  custom?: Record<string, Record<string, AttendanceStatus>>;
}

export interface AttendanceStamp {
  at: string;
  late?: boolean;
  by?: 'self' | 'admin';
}

export interface ExamPaper {
  id: string;
  cls: string;
  subject: string;
  date: string;
  time: string;
}

export interface MarkRecord {
  id: string;
  exam: ExamKey;
  studentId: string;
  subject: string;
  obtained: number;
  total: number;
}

export interface TimetableEntry {
  id: string;
  cls: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  period: number;
  subject: string;
  teacher: string;
}

export interface HolidayEntry {
  id: string;
  date: string;
  type: 'holiday' | 'function';
  title: string;
}

export interface CalendarEntry {
  id: string;
  date: string;
  name: string;
  type: CalendarKind;
}

export interface SyllabusChapter {
  id: string;
  name: string;
  done: boolean;
  status?: ChapterStatus;
  examTag?: ExamKey | '';
}

export interface SyllabusSubject {
  id: string;
  name: string;
  chapters: SyllabusChapter[];
  updatedBy?: string;
}

export interface PlanEntry {
  id: string;
  cls: string;
  subject: string;
  week: number;
  topic: string;
  covered: boolean;
}

export interface Vehicle {
  id: string;
  bus: string;
  driverId: string;
  route: string;
  children: number;
}

export interface LeaveRecord {
  id: string;
  teacherId: string;
  roleKey?: string;
  from: string;
  to: string;
  reason: string;
  approved: boolean;
  appliedAt?: string;
}

export interface StockItem {
  id: string;
  name: string;
  size: string;
  received: number;
  price: number;
}

export interface IssueRecord {
  id: string;
  itemId: string;
  qty: number;
  to: string;
  cls: string;
  date: string;
  note: string;
}

export interface FeePayment {
  id: string;
  date: string;
  amount: number;
  note: string;
}

export interface FeeRecord {
  id: string;
  student: string;
  cls: string;
  total: number;
  pay: FeePayment[];
}

export interface ExpenseRecord {
  id: string;
  date: string;
  head: string;
  amount: number;
  paidTo: string;
  note: string;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  date: string;
  pinned: boolean;
  kind?: NoticeKind;
}

export interface DiaryPhotoCloud {
  id: string;
  date: string;
  cls: string;
  name: string;
  dataUrl: string;
  createdAt: number;
  uploadedBy?: string;
}

export interface StaffCredential {
  id: string;
  pin: string;
  primaryClass?: string;
  roleKey?: string;
}

export interface AuthConfig {
  admin: {
    id: string;
    password: string;
    setupDone: boolean;
  };
  staff: Record<string, StaffCredential>;
}

export interface SchoolSettings {
  startTime: string;
  cutoff: string;
  lock: string;
  schoolName: string;
  address: string;
  session: string;
  mapsUrl: string;
  soundEnabled: boolean;
  dashboardTiles: string[];
}

export interface DiarySentMap {
  [dateClsKey: string]: string;
}

export interface SchoolDB {
  v: number;
  session: string;
  updated: string;
  students: Student[];
  teachers: Teacher[];
  drivers: Driver[];
  staffRoles: StaffRole[];
  customStaff: CustomStaffMember[];
  att: Record<string, DayAttendance>;
  stamps: Record<string, Record<string, AttendanceStamp>>;
  exams: Record<ExamKey, ExamPaper[]>;
  tt: TimetableEntry[];
  holidays: HolidayEntry[];
  cal: CalendarEntry[];
  syl: Record<string, SyllabusSubject[]>;
  marks: MarkRecord[];
  plan: PlanEntry[];
  rpub: Record<string, boolean>;
  vehicles: Vehicle[];
  leaves: LeaveRecord[];
  items: StockItem[];
  issues: IssueRecord[];
  fees: FeeRecord[];
  expenses: ExpenseRecord[];
  notices: Notice[];
  diaryMeta: Record<string, number>;
  diarySent: DiarySentMap;
  diaryPhotos: Record<string, Record<string, Record<string, DiaryPhotoCloud>>>;
  auth: AuthConfig;
  settings: SchoolSettings;
}

export type ActiveSession =
  | { role: 'admin'; id: string; name: string }
  | { role: 'teacher'; id: string; staffId: string; name: string }
  | { role: 'driver'; id: string; staffId: string; name: string }
  | { role: 'custom'; roleId: string; roleName: string; id: string; staffId: string; name: string };

export interface BilingualQuote {
  en: string;
  hi: string;
  author?: string;
}
