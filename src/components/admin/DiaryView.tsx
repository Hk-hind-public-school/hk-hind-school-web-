import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  ImagePlus,
  Share2,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  compressImageToDataUrl,
  shareCloudPhotosOrText,
} from '../../services/diaryPhotos';
import {
  deleteDiaryPhotoFromRTDB,
  uploadDiaryPhotoToRTDB,
} from '../../services/firebaseRTDB';
import type { DiaryPhotoCloud, SchoolDB } from '../../types/school';
import {
  CLASSES,
  addDays,
  clsLabel,
  fmtDate,
  todayISO,
  whatsappShareTextUrl,
} from '../../utils/date';
import { EmptyState } from '../ui';

interface DiaryViewProps {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
  primaryClass?: string;
  initialDate?: string;
  title?: string;
  uploadedBy?: string;
}

export function DiaryView({
  db,
  onUpdateDB,
  onToast,
  primaryClass,
  initialDate,
  title = 'Class Diary',
  uploadedBy = 'Staff',
}: DiaryViewProps) {
  const [date, setDate] = useState(initialDate || todayISO());
  const [selectedCls, setSelectedCls] = useState<string>(primaryClass || '5');
  const [uploading, setUploading] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const orderedClasses = primaryClass
    ? [primaryClass, ...CLASSES.filter((c) => c !== primaryClass)]
    : [...CLASSES];

  const getClassPhotos = (d: string, cls: string): DiaryPhotoCloud[] => {
    const map = db.diaryPhotos?.[d]?.[cls];
    if (!map) return [];
    return Object.values(map)
      .filter(Boolean)
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  };

  const photos = getClassPhotos(date, selectedCls);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const added: DiaryPhotoCloud[] = [];
      for (const file of Array.from(fileList)) {
        const dataUrl = await compressImageToDataUrl(file, 860, 0.62);
        const rec: DiaryPhotoCloud = {
          id: `dp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          date,
          cls: selectedCls,
          name: file.name || `diary-${selectedCls}-${date}.jpg`,
          dataUrl,
          createdAt: Date.now(),
          uploadedBy,
        };
        await uploadDiaryPhotoToRTDB(rec);
        added.push(rec);
      }

      onUpdateDB((draft) => {
        const prevDate = draft.diaryPhotos?.[date] || {};
        const prevCls = prevDate[selectedCls] || {};
        const nextCls = { ...prevCls };
        added.forEach((p) => {
          nextCls[p.id] = p;
        });
        return {
          ...draft,
          diaryPhotos: {
            ...(draft.diaryPhotos || {}),
            [date]: { ...prevDate, [selectedCls]: nextCls },
          },
          diaryMeta: {
            ...draft.diaryMeta,
            [`${date}|${selectedCls}`]: Object.keys(nextCls).length,
          },
        };
      });

      onToast(`Uploaded ${added.length} diary photo(s) live to Firebase!`);
    } catch {
      onToast('Could not upload photo. Please try a smaller image.');
    } finally {
      setUploading(false);
      if (cameraRef.current) cameraRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
    }
  };

  const handleDelete = async (id: string) => {
    await deleteDiaryPhotoFromRTDB(date, selectedCls, id);
    onUpdateDB((draft) => {
      const prevDate = draft.diaryPhotos?.[date] || {};
      const nextCls = { ...(prevDate[selectedCls] || {}) };
      delete nextCls[id];
      return {
        ...draft,
        diaryPhotos: {
          ...(draft.diaryPhotos || {}),
          [date]: { ...prevDate, [selectedCls]: nextCls },
        },
        diaryMeta: {
          ...draft.diaryMeta,
          [`${date}|${selectedCls}`]: Object.keys(nextCls).length,
        },
      };
    });
    onToast('Diary photo deleted everywhere');
  };

  const sentKey = `${date}|${selectedCls}`;
  const sentAt = db.diarySent[sentKey];

  const handleShareClass = async () => {
    const text = `H.K. Hind Public School\n${clsLabel(selectedCls)} Diary — ${fmtDate(date)}\n(${photos.length} photo${photos.length === 1 ? '' : 's'})`;
    const result = await shareCloudPhotosOrText(`${clsLabel(selectedCls)} Diary`, text, photos);
    if (result === 'fallback') {
      const a = document.createElement('a');
      a.href = whatsappShareTextUrl(text);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    onUpdateDB((draft) => ({
      ...draft,
      diarySent: { ...draft.diarySent, [sentKey]: stamp },
    }));
    onToast(`Marked ${clsLabel(selectedCls)} diary as sent`);
  };

  const handleUndoSent = () => {
    onUpdateDB((draft) => {
      const copy = { ...draft.diarySent };
      delete copy[sentKey];
      return { ...draft, diarySent: copy };
    });
    onToast('Sent mark removed');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754] flex items-center gap-2">
            {title}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              <Cloud className="w-3 h-3" /> Live Sync
            </span>
          </h2>
          <p className="text-xs text-slate-600">
            Photos upload straight to Firebase Realtime Database so every device sees them immediately.
          </p>
        </div>

        {/* Date stepper */}
        <div className="inline-flex items-center gap-1 rounded-xl glass-strong p-1 self-start">
          <button
            type="button"
            onClick={() => setDate((d) => addDays(d, -1))}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-amber-50 cursor-pointer"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4 text-[#072754]" />
          </button>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || todayISO())}
            className="text-xs font-semibold text-[#072754] bg-transparent px-1 tabular-nums focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setDate((d) => addDays(d, 1))}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-amber-50 cursor-pointer"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4 text-[#072754]" />
          </button>
        </div>
      </div>

      {/* Class grid */}
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-2">
        {orderedClasses.map((cls) => {
          const cnt = getClassPhotos(date, cls).length;
          const isSent = Boolean(db.diarySent[`${date}|${cls}`]);
          const isMine = primaryClass === cls;
          const active = selectedCls === cls;
          return (
            <button
              key={cls}
              type="button"
              onClick={() => setSelectedCls(cls)}
              className={`magnetic-card rounded-xl border p-2.5 text-center cursor-pointer ${
                active
                  ? 'ring-2 ring-[#072754] border-[#072754] bg-[#eef4ff] text-[#072754]'
                  : isSent
                  ? 'bg-emerald-50/90 border-emerald-300 text-emerald-800'
                  : cnt > 0
                  ? 'bg-amber-50/95 border-amber-400 text-amber-900'
                  : 'glass-strong border-white/70 text-slate-700 hover:bg-blue-50/70'
              }`}
            >
              <div className="text-xs font-bold flex items-center justify-center gap-1">
                {clsLabel(cls)}
                {isMine && <span className="text-[9px] text-amber-600 font-extrabold">★</span>}
              </div>
              <div className="mt-0.5 text-[10px] font-semibold tabular-nums">
                {isSent ? 'Sent' : cnt > 0 ? `${cnt} photo` : 'None'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Upload & Share bar */}
      <div className="rounded-3xl glass-strong p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#072754]">
              {clsLabel(selectedCls)} · {fmtDate(date)}
            </h3>
            <p className="text-xs text-slate-600">
              {photos.length} photo{photos.length === 1 ? '' : 's'} synced across all devices
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => cameraRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Camera className="w-4 h-4" /> {uploading ? 'Uploading…' : 'Camera'}
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => galleryRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-amber-50 text-[#072754] text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" /> Gallery
            </button>
            {photos.length > 0 &&
              (sentAt ? (
                <>
                  <span className="inline-flex items-center gap-1 h-10 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                    <Check className="w-3.5 h-3.5" /> Sent {sentAt}
                  </span>
                  <button
                    type="button"
                    onClick={handleUndoSent}
                    className="inline-flex items-center gap-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" /> Undo
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleShareClass}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Share2 className="w-4 h-4" /> Share
                </button>
              ))}
          </div>
        </div>

        {photos.length === 0 ? (
          <EmptyState
            title="No diary photos yet"
            description={`Upload homework or diary board photos for ${clsLabel(selectedCls)} on ${fmtDate(date)}.`}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {photos.map((p) => (
              <div
                key={p.id}
                className="relative group rounded-2xl overflow-hidden border border-white/80 bg-slate-100 aspect-[4/3] shadow-md"
              >
                <img
                  src={p.dataUrl}
                  alt={`Diary ${clsLabel(selectedCls)}`}
                  onClick={() => setLightboxUrl(p.dataUrl)}
                  className="w-full h-full object-cover cursor-zoom-in"
                />
                {p.uploadedBy && (
                  <span className="absolute bottom-2 left-2 rounded-full bg-[#072754]/80 text-white text-[10px] font-semibold px-2 py-0.5 backdrop-blur-sm">
                    {p.uploadedBy}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(p.id)}
                  aria-label="Delete photo"
                  className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-slate-900/75 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Simple full-screen photo preview modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setLightboxUrl(null)}
        >
          <img
            src={lightboxUrl}
            alt="Diary preview"
            className="max-h-[90vh] max-w-full rounded-2xl shadow-2xl border border-white/20"
          />
        </div>
      )}
    </div>
  );
}
