import type { BilingualQuote, CalendarEntry, SchoolDB } from '../types/school';
import { SCHOOL_MAPS_URL, addDays, parseISO, uid } from '../utils/date';

export const STANDARD_SUBJECTS: Record<string, string[]> = {
  Nursery: ['Hindi', 'English', 'Math'],
  LKG: ['Hindi', 'English', 'Math'],
  UKG: ['Hindi', 'English', 'Math'],
  '1': ['Hindi', 'English', 'Math', 'Computer'],
  '2': ['Hindi', 'English', 'Math', 'EVS', 'Computer', 'Sanskrit', 'GK'],
  '3': ['Hindi', 'English', 'Math', 'EVS', 'Computer', 'Sanskrit', 'GK'],
  '4': ['Hindi', 'English', 'Math', 'EVS', 'Computer', 'Sanskrit', 'GK'],
  '5': ['Hindi', 'English', 'Math', 'EVS', 'Computer', 'Sanskrit', 'GK'],
  '6': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
  '7': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
  '8': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
  '9': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
  '10': ['Hindi', 'English', 'Math', 'Science', 'SST', 'Computer', 'Sanskrit', 'GK'],
};

export const BLACKBOARD_THOUGHTS: BilingualQuote[] = [
  {
    en: 'Education is the most powerful weapon which you can use to change the world.',
    hi: 'शिक्षा सबसे शक्तिशाली हथियार है, जिससे आप दुनिया बदल सकते हैं।',
    author: 'Nelson Mandela',
  },
  {
    en: 'Arise, awake, and stop not till the goal is reached.',
    hi: 'उठो, जागो और लक्ष्य पाने तक रुको मत।',
    author: 'Swami Vivekananda',
  },
  {
    en: 'The roots of education are bitter, but the fruit is sweet.',
    hi: 'शिक्षा की जड़ें कड़वी होती हैं, पर उसका फल मीठा होता है।',
    author: 'Aristotle',
  },
  {
    en: 'Success is the sum of small efforts repeated day in and day out.',
    hi: 'सफलता रोज़ दोहराए छोटे प्रयासों का जोड़ है।',
    author: 'Robert Collier',
  },
  {
    en: 'Learn something new every day — small steps build bright futures.',
    hi: 'हर दिन कुछ नया सीखें — छोटे कदम उज्ज्वल भविष्य बनाते हैं।',
    author: 'H.K. Hind Public School',
  },
];

export const BILINGUAL_QUOTES: BilingualQuote[] = [
  ...BLACKBOARD_THOUGHTS,
  {
    en: 'The beautiful thing about learning is that no one can take it away from you.',
    hi: 'सीखने की सबसे अच्छी बात यह है कि उसे आपसे कोई छीन नहीं सकता।',
    author: 'B.B. King',
  },
  {
    en: 'An investment in knowledge pays the best interest.',
    hi: 'ज्ञान में लगाया निवेश सबसे अच्छा ब्याज देता है।',
    author: 'Benjamin Franklin',
  },
  {
    en: 'Education is not preparation for life; education is life itself.',
    hi: 'शिक्षा जीवन की तैयारी नहीं, शिक्षा ही जीवन है।',
    author: 'John Dewey',
  },
  {
    en: 'It does not matter how slowly you go as long as you do not stop.',
    hi: 'चलना कितना धीमा है यह मायने नहीं रखता, बस रुकना मत।',
    author: 'Confucius',
  },
  {
    en: 'Live as if you were to die tomorrow. Learn as if you were to live forever.',
    hi: 'ऐसे जियें जैसे कल मरना है; ऐसे सीखें जैसे सदा जीना है।',
    author: 'Mahatma Gandhi',
  },
];

export const DEFAULT_DASHBOARD_TILES = [
  'main',
  'attendance',
  'diary',
  'students',
  'teachers',
  'staff',
  'fees',
  'exams',
  'syllabus',
  'calendar',
  'leave',
  'notices',
];

export const ROLE_COLORS = [
  '#1d4ed8', // Royal Blue
  '#d97706', // Amber Gold
  '#0f766e', // Teal
  '#7c3aed', // Violet
  '#be123c', // Rose
  '#0369a1', // Sky Blue
  '#4d7c0f', // Olive Green
  '#9a3412', // Terracotta
];

export function createEmptyDB(): SchoolDB {
  return {
    v: 3,
    session: '2027-28',
    updated: new Date().toISOString(),
    students: [],
    teachers: [],
    drivers: [],
    staffRoles: [],
    customStaff: [],
    att: {},
    stamps: {},
    exams: { fa1: [], fa2: [], fa3: [], fa4: [], half: [], yearly: [] },
    tt: [],
    holidays: [],
    cal: [],
    syl: {},
    marks: [],
    plan: [],
    rpub: {},
    vehicles: [],
    leaves: [],
    items: [],
    issues: [],
    fees: [],
    expenses: [],
    notices: [],
    diaryMeta: {},
    diarySent: {},
    diaryPhotos: {},
    auth: {
      admin: { id: 'HKADMIN', password: '', setupDone: false },
      staff: {},
    },
    settings: {
      startTime: '08:00',
      cutoff: '09:15',
      lock: '15:00',
      schoolName: 'H.K. Hind Public School',
      address: 'Vidhipur, Bisawar, Sadabad, Hathras, Uttar Pradesh',
      session: '2027-28',
      mapsUrl: SCHOOL_MAPS_URL,
      soundEnabled: true,
      dashboardTiles: [...DEFAULT_DASHBOARD_TILES],
    },
  };
}

// Kept as alias for compatibility
export const createBlankDB = createEmptyDB;

/**
 * Optional 1-click helper for Yearly Calendar (NOT loaded automatically — DB starts completely empty).
 */
export function buildOptional2027Calendar(): CalendarEntry[] {
  const base: Array<[string, string, CalendarEntry['type']]> = [
    ['2027-04-15', 'Ram Navami', 'holiday'],
    ['2027-04-19', 'Mahavir Jayanti', 'holiday'],
    ['2027-05-17', 'Id-ul-Zuha (Bakrid)', 'holiday'],
    ['2027-05-20', 'Buddha Purnima', 'holiday'],
    ['2027-05-24', 'Summer vacation begins', 'holiday'],
    ['2027-06-16', 'Muharram', 'holiday'],
    ['2027-06-30', 'School reopens after summer vacation', 'holiday'],
    ['2027-07-24', 'School trip', 'event'],
    ['2027-08-15', 'Independence Day', 'function'],
    ['2027-08-17', 'Raksha Bandhan', 'holiday'],
    ['2027-08-25', 'Janmashtami', 'holiday'],
    ['2027-09-04', 'Ganesh Chaturthi', 'holiday'],
    ['2027-10-02', 'Gandhi Jayanti', 'holiday'],
    ['2027-10-09', 'Dussehra', 'holiday'],
    ['2027-10-29', 'Diwali', 'holiday'],
    ['2027-11-04', 'Chhath Puja', 'holiday'],
    ['2027-11-14', 'Guru Nanak Jayanti', 'holiday'],
    ['2027-11-20', 'Sports day', 'event'],
    ['2027-12-24', 'Winter vacation begins', 'holiday'],
    ['2027-12-25', 'Christmas Day', 'holiday'],
    ['2028-01-01', 'New Year', 'holiday'],
    ['2028-01-03', 'School reopens after winter vacation', 'holiday'],
    ['2028-01-15', 'Makar Sankranti', 'holiday'],
    ['2028-01-22', 'Science exhibition', 'event'],
    ['2028-01-26', 'Republic Day', 'function'],
    ['2028-01-31', 'Saraswati Puja', 'function'],
    ['2028-02-19', 'Annual day', 'function'],
    ['2028-02-23', 'Maha Shivaratri', 'holiday'],
    ['2028-02-27', 'Eid-ul-Fitr', 'holiday'],
    ['2028-03-11', 'Holi', 'holiday'],
  ];

  const entries: CalendarEntry[] = base.map(([date, name, type], idx) => ({
    id: `cd_${idx + 1}`,
    date,
    name,
    type,
  }));

  const holidayDates = new Set(entries.filter((e) => e.type === 'holiday').map((e) => e.date));

  const addExamSpan = (start: string, days: number, name: string) => {
    let cur = start;
    let n = 0;
    let guard = 0;
    while (n < days && guard < 40) {
      guard++;
      const dt = parseISO(cur);
      if (dt && dt.getDay() !== 0 && !holidayDates.has(cur)) {
        entries.push({ id: uid('cd'), date: cur, name, type: 'exam' });
        n++;
      }
      cur = addDays(cur, 1);
    }
  };

  addExamSpan('2027-07-12', 5, 'FA1 Exam');
  addExamSpan('2027-09-06', 5, 'FA2 Exam');
  addExamSpan('2027-12-06', 6, 'Half Yearly Exam');
  addExamSpan('2028-01-10', 5, 'FA3 Exam');
  addExamSpan('2028-02-07', 5, 'FA4 Exam');
  addExamSpan('2028-03-06', 10, 'Yearly Exam');

  return entries;
}
