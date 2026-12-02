import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CloudUpload,
  Copy,
  Database,
  ExternalLink,
  FolderOpen,
  LogOut,
  Pin,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  deleteDriveFile,
  DriveFileSummary,
  listValleyDriveFiles,
  uploadJsonToDrive,
} from '../lib/drive';
import {
  createValleyJournalEntry,
  deleteValleyJournalEntry,
  FirestoreValleyJournal,
  getFirebaseIdToken,
  subscribeValleyJournals,
  togglePinValleyJournalEntry,
} from '../lib/firebase';
import { WorldState } from '../sim/types';
import { ConfirmModal } from './ConfirmModal';

interface SnapshotSummary {
  id: number;
  name: string;
  day: number;
  seasonIndex: number;
  weather: string;
  foodStock: number;
  knowledgePoints: number;
  harmony: number;
  updatedAt: string;
}

interface ValleyNoteItem {
  id: number;
  title: string;
  content: string;
  category: string;
  pinned: boolean;
  updatedAt?: string;
}

interface CloudNotesTabProps {
  user: User | null;
  hasDriveToken: boolean;
  world: WorldState;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRestoreWorld: (restored: WorldState) => void;
}

export const CloudNotesTab: React.FC<CloudNotesTabProps> = ({
  user,
  hasDriveToken,
  world,
  onSignIn,
  onSignOut,
  onRestoreWorld,
}) => {
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [notes, setNotes] = useState<ValleyNoteItem[]>([
    {
      id: -1,
      title: 'Nguyên tắc Hiến chương Thung Lũng',
      content:
        'Cư dân tự do lựa chọn nghề nghiệp, lối sống và lá phiếu của mình; khi đa số đã thông qua dự luật, cả cộng đồng tôn trọng và thực thi công bằng.',
      category: 'Hiến chương',
      pinned: true,
    },
  ]);
  const [driveFiles, setDriveFiles] = useState<DriveFileSummary[]>([]);
  const [firestoreJournals, setFirestoreJournals] = useState<FirestoreValleyJournal[]>([]);

  const [snapshotName, setSnapshotName] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    onConfirm: () => {},
  });

  const authFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    const idToken = await getFirebaseIdToken();
    if (!idToken) throw new Error('Vui lòng đăng nhập Google trước.');
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Yêu cầu thất bại (${res.status})`);
    }
    return data;
  }, []);

  const loadCloudData = useCallback(async () => {
    if (!user) return;
    setErrorMsg(null);
    try {
      const [snapRes, noteRes] = await Promise.all([
        authFetch('/api/snapshots'),
        authFetch('/api/notes'),
      ]);
      setSnapshots(snapRes.snapshots || []);
      if (Array.isArray(noteRes.notes)) {
        setNotes(noteRes.notes);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể tải dữ liệu đã lưu.');
    }
  }, [user, authFetch]);

  const loadDriveList = useCallback(async () => {
    if (!user || !hasDriveToken) return;
    try {
      const files = await listValleyDriveFiles();
      setDriveFiles(files);
    } catch {
      // Quietly ignore if Drive token expired; user can click Refresh/Sign-In
    }
  }, [user, hasDriveToken]);

  useEffect(() => {
    if (user) {
      void loadCloudData();
      void loadDriveList();
      const unsub = subscribeValleyJournals(
        user.uid,
        (entries) => setFirestoreJournals(entries),
        () => {
          // Error already logged cleanly by handleFirestoreError
        }
      );
      return () => unsub();
    } else {
      setSnapshots([]);
      setDriveFiles([]);
      setFirestoreJournals([]);
    }
  }, [user, loadCloudData, loadDriveList]);

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const label =
        snapshotName.trim() ||
        `Ngày ${world.day} · ${world.citizens.length} cư dân`;
      await authFetch('/api/snapshots', {
        method: 'POST',
        body: JSON.stringify({
          name: label,
          day: world.day,
          seasonIndex: world.seasonIndex,
          minuteOfDay: Math.floor(world.minuteOfDay),
          weather: world.weather,
          foodStock: Math.floor(world.foodStock),
          knowledgePoints: Math.floor(world.knowledgePoints),
          harmony: world.harmony,
          stateJson: JSON.stringify(world),
        }),
      });
      setSnapshotName('');
      setFeedback('Đã lưu trạng thái thung lũng an toàn.');
      await loadCloudData();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreSnapshot = async (id: number) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const data = await authFetch(`/api/snapshots/${id}`);
      if (data.snapshot?.stateJson) {
        const parsed = JSON.parse(data.snapshot.stateJson) as WorldState;
        onRestoreWorld(parsed);
        setFeedback(`Đã khôi phục bản lưu "${data.snapshot.name}".`);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requestDeleteSnapshot = (snap: SnapshotSummary) => {
    setConfirmState({
      open: true,
      title: 'Xóa bản lưu thung lũng?',
      description: `Bạn có chắc muốn xóa bản lưu "${snap.name}" (Ngày ${snap.day})? Hành động này không thể hoàn tác.`,
      onConfirm: async () => {
        setConfirmState((s) => ({ ...s, open: false }));
        try {
          await authFetch(`/api/snapshots/${snap.id}`, { method: 'DELETE' });
          setSnapshots((prev) => prev.filter((item) => item.id !== snap.id));
          setFeedback('Đã xóa bản lưu.');
        } catch (err: any) {
          setErrorMsg(err.message);
        }
      },
    });
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    setErrorMsg(null);

    if (!user) {
      setNotes((prev) => [
        {
          id: -Date.now(),
          title: noteTitle.trim(),
          content: noteContent.trim(),
          category: 'Ghi chú',
          pinned: false,
        },
        ...prev,
      ]);
      setNoteTitle('');
      setNoteContent('');
      setFeedback('Đã thêm ghi chú cục bộ (đăng nhập Google để đồng bộ lâu dài).');
      return;
    }

    setBusy(true);
    try {
      await createValleyJournalEntry({
        title: noteTitle.trim(),
        content: noteContent.trim(),
        valleyDay: world.day,
      });
      setNoteTitle('');
      setNoteContent('');
      setFeedback('Đã lưu ghi chú đồng bộ thời gian thực trên Firebase Firestore.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể lưu ghi chú lên Firestore.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePin = async (note: ValleyNoteItem) => {
    if (!user || note.id < 0) {
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? { ...n, pinned: !n.pinned } : n))
      );
      return;
    }
    try {
      const res = await authFetch(`/api/notes/${note.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ pinned: !note.pinned }),
      });
      if (res.note) {
        setNotes((prev) => prev.map((n) => (n.id === note.id ? res.note : n)));
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const requestDeleteNote = (note: ValleyNoteItem) => {
    setConfirmState({
      open: true,
      title: 'Xóa ghi chú này?',
      description: `Bạn có chắc muốn xóa ghi chú "${note.title}"?`,
      onConfirm: async () => {
        setConfirmState((s) => ({ ...s, open: false }));
        if (!user || note.id < 0) {
          setNotes((prev) => prev.filter((n) => n.id !== note.id));
          return;
        }
        try {
          await authFetch(`/api/notes/${note.id}`, { method: 'DELETE' });
          setNotes((prev) => prev.filter((n) => n.id !== note.id));
        } catch (err: any) {
          setErrorMsg(err.message);
        }
      },
    });
  };

  const handleCopyForKeep = async (note: ValleyNoteItem) => {
    try {
      await navigator.clipboard.writeText(`${note.title}\n\n${note.content}`);
      setFeedback('Đã sao chép nội dung — bạn có thể dán nhanh vào Google Keep.');
    } catch {
      setErrorMsg('Trình duyệt không cho phép sao chép tự động.');
    }
  };

  const handleBackupToDrive = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const fileName = `ThungLungNangXanh_Ngay${world.day}_${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      const uploaded = await uploadJsonToDrive(fileName, {
        exportedAt: new Date().toISOString(),
        valley: {
          day: world.day,
          harmony: world.harmony,
          lawOrderIndex: world.lawOrderIndex,
          freeWillIndex: world.freeWillIndex,
          activeLaws: world.activeLaws,
          currentElection: world.currentElection,
          citizens: world.citizens,
        },
        notes,
      });
      setDriveFiles((prev) => [uploaded, ...prev]);
      setFeedback(`Đã sao lưu "${uploaded.name}" lên Google Drive.`);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requestDeleteDriveFile = (file: DriveFileSummary) => {
    setConfirmState({
      open: true,
      title: 'Xóa tệp trên Google Drive?',
      description: `Bạn có chắc muốn xóa vĩnh viễn tệp "${file.name}" khỏi Google Drive của bạn?`,
      onConfirm: async () => {
        setConfirmState((s) => ({ ...s, open: false }));
        try {
          await deleteDriveFile(file.id);
          setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
          setFeedback(`Đã xóa "${file.name}" khỏi Google Drive.`);
        } catch (err: any) {
          setErrorMsg(err.message);
        }
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Account & Google Drive Sign-In Card */}
      <section className="rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
        <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#eef5f0]">
          Tài khoản & Đồng bộ Đám mây
        </h3>

        {!user ? (
          <div className="mt-2.5 space-y-3">
            <p className="text-xs leading-relaxed text-[#55695e] dark:text-[#9eb4a8]">
              Đăng nhập Google để lưu lâu dài trạng thái thung lũng, ghi chú Hội đồng và sao lưu trực tiếp lên Google Drive của bạn.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="gsi-material-button w-full"
            >
              <div className="gsi-material-button-icon">
                <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              </div>
              <span>Sign in with Google</span>
            </button>
          </div>
        ) : (
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[#17231d] dark:text-[#eef5f0]">
                {user.displayName || user.email}
              </div>
              <div className="truncate text-[11px] text-[#5c7065] dark:text-[#96ada0]">
                {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 rounded-lg border border-[#cfd8ce] px-2.5 py-1.5 text-[11px] font-medium text-[#394b41] hover:bg-[#eef2ed] dark:border-[#2e4338] dark:text-[#cfe0d6] dark:hover:bg-[#1c2b23]"
            >
              <LogOut className="h-3 w-3" />
              Đăng xuất
            </button>
          </div>
        )}

        {feedback && (
          <p className="mt-2.5 text-xs font-medium text-[#1f6e46] dark:text-[#6fd39e]">
            {feedback}
          </p>
        )}
        {errorMsg && (
          <p className="mt-2.5 text-xs font-medium text-[#b83b35] dark:text-[#f08b86]">
            {errorMsg}
          </p>
        )}
      </section>

      {/* Valley Snapshots (Persisted per User) */}
      {user && (
        <section className="rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
          <div className="mb-2.5 flex items-center gap-2">
            <Database className="h-4 w-4 text-[#26734d] dark:text-[#6fd39e]" />
            <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#eef5f0]">
              Bản lưu thế giới ({snapshots.length})
            </h3>
          </div>

          <form onSubmit={handleSaveSnapshot} className="flex gap-2">
            <input
              type="text"
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              placeholder={`Tên bản lưu (VD: Ngày ${world.day} Mùa Xuân)`}
              className="flex-1 rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-1.5 text-xs text-[#17231d] outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713] dark:text-[#e6efe9]"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#26734d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e5c3d] disabled:opacity-50 whitespace-nowrap"
            >
              Lưu ngay
            </button>
          </form>

          {snapshots.length > 0 && (
            <div className="mt-3 divide-y divide-[#e6ece5] dark:divide-[#22332a]">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#17231d] dark:text-[#eef5f0]">
                      {snap.name}
                    </div>
                    <div className="font-mono-tabular text-[10.5px] text-[#5f7267] dark:text-[#90a79a]">
                      Ngày {snap.day} · Kho {snap.foodStock} · Hòa điệu {snap.harmony}%
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleRestoreSnapshot(snap.id)}
                      className="rounded-md border border-[#cfd8ce] px-2 py-1 text-[11px] font-medium text-[#17231d] hover:bg-[#eef2ed] dark:border-[#2e4338] dark:text-[#dceae2] dark:hover:bg-[#1c2b23]"
                    >
                      Tải lại
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteSnapshot(snap)}
                      aria-label="Xóa bản lưu"
                      className="rounded-md p-1 text-[#7b8f84] hover:text-[#c2413a] dark:hover:text-[#f08b86]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Valley Notes Board (Keep-style Notes) */}
      <section className="rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-[#c28222] dark:text-[#ebc06a]" />
            <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#eef5f0]">
              Sổ Ghi Chú & Nguyện Vọng
            </h3>
          </div>
          <span className="text-[10.5px] text-[#6a7e72] dark:text-[#869f91]">
            Sao chép nhanh sang Keep
          </span>
        </div>

        <form onSubmit={handleCreateNote} className="space-y-2">
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder="Tiêu đề ghi chú (VD: Ý tưởng luật mùa đông)"
            className="w-full rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-1.5 text-xs text-[#17231d] outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713] dark:text-[#e6efe9]"
          />
          <textarea
            rows={2}
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            placeholder="Ghi lại điều cư dân mong muốn hoặc kế hoạch phát triển thung lũng..."
            className="w-full rounded-lg border border-[#cfd8ce] bg-[#fbfaf6] px-3 py-1.5 text-xs text-[#17231d] outline-none focus:border-[#26734d] dark:border-[#2e4338] dark:bg-[#0e1713] dark:text-[#e6efe9]"
          />
          <button
            type="submit"
            disabled={busy || !noteTitle.trim() || !noteContent.trim()}
            className="inline-flex items-center gap-1 rounded-lg bg-[#26734d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e5c3d] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm ghi chú
          </button>
        </form>

        <div className="mt-3 space-y-2">
          {user &&
            firestoreJournals.map((fj) => (
              <div
                key={fj.id}
                className="rounded-lg border border-[#cfe0d4] bg-[#f4faf6] p-2.5 dark:border-[#2a4a3a] dark:bg-[#10221a]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#17231d] dark:text-[#eef5f0]">
                      {fj.title}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#247a50] dark:text-[#78e0aa]">
                      Firestore · Ngày {fj.valleyDay}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void togglePinValleyJournalEntry(fj.id, !fj.pinned)}
                      title={fj.pinned ? 'Bỏ ghim' : 'Ghim ghi chú'}
                      className={`rounded p-1 ${
                        fj.pinned
                          ? 'text-[#c28222] dark:text-[#ebc06a]'
                          : 'text-[#7b8f84] hover:text-[#17231d] dark:hover:text-[#eef5f0]'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyForKeep({
                          id: 0,
                          title: fj.title,
                          content: fj.content,
                          category: 'Firestore',
                          pinned: fj.pinned,
                        })
                      }
                      title="Sao chép để dán sang Google Keep"
                      className="rounded p-1 text-[#7b8f84] hover:text-[#17231d] dark:hover:text-[#eef5f0]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: 'Xóa ghi chú Firestore?',
                          description: `Bạn có chắc muốn xóa ghi chú "${fj.title}"?`,
                          onConfirm: async () => {
                            setConfirmState((s) => ({ ...s, open: false }));
                            try {
                              await deleteValleyJournalEntry(fj.id);
                            } catch (err: any) {
                              setErrorMsg(err.message);
                            }
                          },
                        })
                      }
                      title="Xóa ghi chú"
                      className="rounded p-1 text-[#7b8f84] hover:text-[#c2413a] dark:hover:text-[#f08b86]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#4b5f54] dark:text-[#adc2b6]">
                  {fj.content}
                </p>
              </div>
            ))}
          {notes.map((n) => (
            <div
              key={n.id}
              className="rounded-lg border border-[#e6ece5] bg-[#fafbf9] p-2.5 dark:border-[#23332b] dark:bg-[#101a15]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-semibold text-[#17231d] dark:text-[#eef5f0]">
                  {n.title}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleTogglePin(n)}
                    title={n.pinned ? 'Bỏ ghim' : 'Ghim ghi chú'}
                    className={`rounded p-1 ${
                      n.pinned
                        ? 'text-[#c28222] dark:text-[#ebc06a]'
                        : 'text-[#7b8f84] hover:text-[#17231d] dark:hover:text-[#eef5f0]'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyForKeep(n)}
                    title="Sao chép để dán sang Google Keep"
                    className="rounded p-1 text-[#7b8f84] hover:text-[#17231d] dark:hover:text-[#eef5f0]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => requestDeleteNote(n)}
                    title="Xóa ghi chú"
                    className="rounded p-1 text-[#7b8f84] hover:text-[#c2413a] dark:hover:text-[#f08b86]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#4b5f54] dark:text-[#adc2b6]">
                {n.content}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Google Drive Backup */}
      {user && (
        <section className="rounded-xl border border-[#dce3db] bg-[#ffffff] p-4 dark:border-[#24362d] dark:bg-[#15211b]">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-[#2b7a9b] dark:text-[#7ac4e0]" />
              <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#eef5f0]">
                Sao lưu Google Drive
              </h3>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleBackupToDrive}
              className="inline-flex items-center gap-1 rounded-lg bg-[#2b7a9b] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#22627d] disabled:opacity-50"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              Xuất sang Drive
            </button>
          </div>

          {!hasDriveToken && (
            <p className="text-[11px] text-[#62756a] dark:text-[#90a79a]">
              Nếu phiên Drive hết hạn, bấm Đăng xuất và Sign in with Google lại để làm mới quyền tải tệp.
            </p>
          )}

          {driveFiles.length > 0 && (
            <div className="mt-2.5 divide-y divide-[#e6ece5] dark:divide-[#22332a]">
              {driveFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-xs"
                >
                  <span className="truncate text-[#233329] dark:text-[#d5e4db]">
                    {file.name}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2b7a9b] hover:underline dark:text-[#7ac4e0]"
                        aria-label="Mở trên Google Drive"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => requestDeleteDriveFile(file)}
                      aria-label="Xóa tệp Drive"
                      className="text-[#7b8f84] hover:text-[#c2413a] dark:hover:text-[#f08b86]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel="Xóa"
        danger
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />
    </div>
  );
};
