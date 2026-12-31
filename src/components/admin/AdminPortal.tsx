import { useState } from 'react';
import {
  BarChart3,
  BookImage,
  BookOpen,
  Bus,
  Calendar,
  CalendarDays,
  CalendarOff,
  ClipboardCheck,
  DatabaseBackup,
  FileSpreadsheet,
  GraduationCap,
  Home,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Package,
  Receipt,
  Settings,
  Table2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type { LiveClockState } from '../../hooks/useLiveClock';
import type { SyncStatus } from '../../services/firebaseRTDB';
import type { SchoolDB } from '../../types/school';
import {
  ExamsView,
  SyllabusView,
  TimetableView,
} from './AcademicsViews';
import { AdminMain } from './AdminMain';
import { AttendanceView, LeaveView } from './AttendanceAndLeave';
import {
  BackupView,
  CalendarView,
  HolidaysView,
  NoticesView,
  SettingsView,
  StockView,
  TransportView,
} from './CampusViews';
import { DiaryView } from './DiaryView';
import { ExpensesView, FeesView, SummaryView } from './FinanceViews';
import { StaffView, StudentsView, TeachersView } from './StudentsAndStaff';

// Salary module intentionally excluded per school requirement.
const NAV_ITEMS = [
  { id: 'main', label: 'Main Overview', icon: LayoutDashboard },
  { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  { id: 'diary', label: 'Class Diary', icon: BookImage },
  { id: 'students', label: 'Students', icon: GraduationCap },
  { id: 'teachers', label: 'Teachers', icon: Users },
  { id: 'staff', label: 'All Staff & Roles', icon: UserCog },
  { id: 'leave', label: 'Staff Leave', icon: CalendarOff },
  { id: 'fees', label: 'Fees', icon: IndianRupee },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'summary', label: 'Monthly Summary', icon: BarChart3 },
  { id: 'exams', label: 'Exams', icon: FileSpreadsheet },
  { id: 'timetable', label: 'Time Table', icon: Table2 },
  { id: 'syllabus', label: 'Syllabus & Plan', icon: BookOpen },
  { id: 'holidays', label: 'Holidays', icon: CalendarDays },
  { id: 'calendar', label: 'Yearly Calendar', icon: Calendar },
  { id: 'stock', label: 'Stock & Uniform', icon: Package },
  { id: 'transport', label: 'Transport', icon: Bus },
  { id: 'notices', label: 'Notices', icon: Megaphone },
  { id: 'backup', label: 'Backup & Cloud', icon: DatabaseBackup },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface AdminPortalProps {
  db: SchoolDB;
  clock: LiveClockState;
  syncStatus: SyncStatus;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  onHome: () => void;
  onLogout: () => void;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onReplaceDB: (next: SchoolDB) => void;
  onToast: (msg: string) => void;
  onPrint: (title: string, rows: Array<{ label: string; value: string }>) => void;
}

export function AdminPortal({
  db,
  clock,
  syncStatus,
  drawerOpen,
  onCloseDrawer,
  onHome,
  onLogout,
  onUpdateDB,
  onReplaceDB,
  onToast,
  onPrint,
}: AdminPortalProps) {
  const [section, setSection] = useState('main');

  const navigate = (id: string) => {
    setSection(id);
    onCloseDrawer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sidebarContent = (
    <nav className="flex flex-col h-full glass-strong border-r border-white/80 p-3 w-64 text-[#072754]">
      <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-[#072754]/10">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-600 block">
            Principal Office
          </span>
          <span className="text-xs font-bold text-[#072754]">Admin Console</span>
        </div>
        <button
          type="button"
          onClick={onCloseDrawer}
          className="lg:hidden p-1.5 rounded-xl text-[#072754] hover:bg-amber-50 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto space-y-0.5 pr-1">
        {NAV_ITEMS.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#072754] to-[#1d4ed8] text-white shadow-md shadow-blue-900/20'
                  : 'text-[#072754]/85 hover:bg-amber-50/90 hover:text-[#072754]'
              }`}
            >
              <item.icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-300' : 'text-[#072754]/70'}`} />
              {item.label}
            </button>
          );
        })}
      </div>
      <div className="pt-3 mt-2 border-t border-[#072754]/10 space-y-1">
        <button
          type="button"
          onClick={onHome}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#072754]/80 hover:bg-blue-50/80 cursor-pointer"
        >
          <Home className="w-4 h-4 shrink-0" /> Campus Home
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" /> Sign Out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="max-w-7xl mx-auto flex min-h-[calc(100vh-4.5rem)]">
      {/* Desktop glass sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-[76px] h-[calc(100vh-5rem)] py-3 pl-3">
        <div className="h-full rounded-3xl overflow-hidden shadow-lg">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#041938]/55 backdrop-blur-sm" onClick={onCloseDrawer} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main glass content area */}
      <main className="flex-1 min-w-0 p-3.5 sm:p-6 pb-20">
        {section === 'main' && (
          <AdminMain
            db={db}
            clock={clock}
            onNavigate={navigate}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
          />
        )}
        {section === 'attendance' && (
          <AttendanceView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'diary' && (
          <DiaryView
            db={db}
            onUpdateDB={onUpdateDB}
            onToast={onToast}
            initialDate={clock.isoDate}
            uploadedBy="Principal"
          />
        )}
        {section === 'students' && (
          <StudentsView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'teachers' && (
          <TeachersView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'staff' && (
          <StaffView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'leave' && (
          <LeaveView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'fees' && (
          <FeesView db={db} onUpdateDB={onUpdateDB} onToast={onToast} onPrint={onPrint} />
        )}
        {section === 'expenses' && (
          <ExpensesView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'summary' && <SummaryView db={db} />}
        {section === 'exams' && (
          <ExamsView db={db} onUpdateDB={onUpdateDB} onToast={onToast} onPrint={onPrint} />
        )}
        {section === 'timetable' && (
          <TimetableView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'syllabus' && (
          <SyllabusView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'holidays' && (
          <HolidaysView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'calendar' && (
          <CalendarView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'stock' && (
          <StockView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'transport' && (
          <TransportView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'notices' && (
          <NoticesView db={db} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
        {section === 'backup' && (
          <BackupView db={db} syncStatus={syncStatus} onReplaceDB={onReplaceDB} onToast={onToast} />
        )}
        {section === 'settings' && (
          <SettingsView db={db} syncStatus={syncStatus} onUpdateDB={onUpdateDB} onToast={onToast} />
        )}
      </main>
    </div>
  );
}
