import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  FolderKanban,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { validateLevel, type LevelDefinition } from '../../engine';

interface LevelManagerModalProps {
  open: boolean;
  currentLevelId: string;
  sampleLevels: LevelDefinition[];
  savedLevels: LevelDefinition[];
  isLevelPublished: (levelId: string) => boolean;
  onTogglePublished: (level: LevelDefinition) => void;
  exportJsonText: () => string;
  onImportJson: (raw: string) => { ok: boolean; error?: string };
  onSelectLevel: (level: LevelDefinition, message?: string) => void;
  onCreateNew: () => void;
  onSaveCurrent: () => void;
  onDeleteSaved: (levelId: string) => void;
  onClose: () => void;
}

export function LevelManagerModal({
  open,
  currentLevelId,
  sampleLevels,
  savedLevels,
  isLevelPublished,
  onTogglePublished,
  exportJsonText,
  onImportJson,
  onSelectLevel,
  onCreateNew,
  onSaveCurrent,
  onDeleteSaved,
  onClose,
}: LevelManagerModalProps) {
  const [tab, setTab] = useState<'levels' | 'json'>('levels');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Only reset tab when modal transitions from closed -> open (never on unrelated re-renders!)
  useEffect(() => {
    if (!open) return;
    setTab('levels');
    setImportError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!open) return null;

  const safeSummary = (lvl: LevelDefinition) => {
    try {
      const rep = validateLevel(lvl);
      return { totalCars: rep.totalCars, isValid: rep.isValid };
    } catch {
      return { totalCars: 0, isValid: false };
    }
  };

  const jsonContent = exportJsonText();

  const handleDownloadJson = () => {
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentLevelId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const res = onImportJson(text);
      if (res.ok) {
        setImportError(null);
        onClose();
      } else {
        setImportError(res.error ?? 'Không thể đọc file JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quản lý màn chơi và JSON"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-lg font-bold text-white">
              Quản lý màn chơi &amp; Export/Import JSON
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border text-slate-300 hover:bg-studio-elevated"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-studio-border bg-studio-bg/50 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('levels')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              tab === 'levels'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-studio-elevated text-slate-300 hover:text-white'
            }`}
          >
            Màn mẫu &amp; Đã lưu ({sampleLevels.length + savedLevels.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('json')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              tab === 'json'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-studio-elevated text-slate-300 hover:text-white'
            }`}
          >
            Export / Import JSON
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {tab === 'levels' && (
            <>
              {/* Saved Custom Levels FIRST so user designs are front-and-center */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Màn chơi bạn đã lưu ({savedLevels.length})
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onSaveCurrent}
                      className="flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-200 ring-1 ring-sky-400/50 hover:bg-sky-500/30"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Lưu màn hiện tại</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCreateNew();
                        onClose();
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40 hover:bg-emerald-500/30"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      <span>Tạo màn trống mới</span>
                    </button>
                  </div>
                </div>

                {savedLevels.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-studio-border p-4 text-center text-xs text-slate-400">
                    Chưa có màn chơi tùy chỉnh nào được lưu. Bấm <strong>Lưu (Ctrl+S)</strong> hoặc{' '}
                    <strong>Lưu màn hiện tại</strong> để lưu thiết kế của bạn vào trình duyệt.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {savedLevels.map((lvl) => {
                      const rep = safeSummary(lvl);
                      const active = lvl.id === currentLevelId;
                      return (
                        <div
                          key={lvl.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                            active
                              ? 'border-sky-400 bg-sky-500/15'
                              : 'border-studio-border bg-studio-elevated'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectLevel(lvl, `Đã mở "${lvl.name}"`);
                              onClose();
                            }}
                            className="flex-1 text-left"
                          >
                            <div className="font-display text-sm font-bold text-white">
                              {lvl.name}
                            </div>
                            <div className="text-[11px] text-slate-300 tabular-nums">
                              {lvl.rows}×{lvl.cols} · {rep.totalCars} xe ·{' '}
                              {rep.isValid ? 'Hợp lệ' : 'Chưa hợp lệ'}
                            </div>
                          </button>
                          <button
                            type="button"
                            title={
                              isLevelPublished(lvl.id)
                                ? 'Đang HIỆN với người chơi — bấm để ẩn'
                                : 'Đang ẨN với người chơi — bấm để hiện'
                            }
                            onClick={() => onTogglePublished(lvl)}
                            className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition ${
                              isLevelPublished(lvl.id)
                                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                : 'border-studio-border bg-studio-bg text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {isLevelPublished(lvl.id) ? (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                <span>Hiện</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                <span>Ẩn</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            title="Xóa màn chơi này"
                            onClick={() => onDeleteSaved(lvl.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="border-t border-studio-border pt-4">
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                  4 Màn mẫu từ Example Map
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {sampleLevels.map((lvl) => {
                    const rep = safeSummary(lvl);
                    const active = lvl.id === currentLevelId;
                    const pub = isLevelPublished(lvl.id);
                    return (
                      <div
                        key={lvl.id}
                        className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition ${
                          active
                            ? 'border-sky-400 bg-sky-500/15'
                            : 'border-studio-border bg-studio-elevated hover:border-slate-500'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectLevel(lvl, `Đã mở "${lvl.name}"`);
                            onClose();
                          }}
                          className="flex flex-1 flex-col items-start gap-1 text-left"
                        >
                          <div className="font-display text-sm font-bold text-white">
                            {lvl.name}
                          </div>
                          <div className="text-xs text-slate-300 tabular-nums">
                            {lvl.rows}×{lvl.cols} · {rep.totalCars} xe ·{' '}
                            {lvl.lockedTunnels.length > 0
                              ? `${lvl.lockedTunnels.length} hầm dài khóa`
                              : 'Sẵn sàng chơi'}
                          </div>
                        </button>
                        <button
                          type="button"
                          title={
                            pub
                              ? 'Đang HIỆN với người chơi — bấm để ẩn'
                              : 'Đang ẨN với người chơi — bấm để hiện'
                          }
                          onClick={() => onTogglePublished(lvl)}
                          className={`flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold transition ${
                            pub
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-studio-border bg-studio-bg text-slate-400'
                          }`}
                        >
                          {pub ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          <span>{pub ? 'Hiện' : 'Ẩn'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'json' && (
            <div className="space-y-4">
              {/* Export */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Export màn chơi hiện tại
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="flex items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-sky-400"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copied ? 'Đã copy!' : 'Copy JSON'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-sky-400"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Tải file .json</span>
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  rows={6}
                  value={jsonContent}
                  className="w-full rounded-xl border border-studio-border bg-studio-bg p-3 font-mono text-[11px] text-slate-300"
                />
              </div>

              {/* Import */}
              <div className="space-y-2 border-t border-studio-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Import màn chơi từ JSON
                  </span>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Chọn file .json</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Hoặc dán trực tiếp nội dung JSON màn chơi vào đây..."
                  className="w-full rounded-xl border border-studio-border bg-studio-bg p-3 font-mono text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                />
                {importError && (
                  <p className="text-xs font-semibold text-rose-400">{importError}</p>
                )}
                <button
                  type="button"
                  disabled={!importText.trim()}
                  onClick={() => {
                    const res = onImportJson(importText);
                    if (res.ok) {
                      setImportError(null);
                      setImportText('');
                      onClose();
                    } else {
                      setImportError(res.error ?? 'JSON không hợp lệ.');
                    }
                  }}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Nạp JSON vào Editor
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
