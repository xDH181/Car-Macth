import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  FolderKanban,
  Save,
  Star,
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
  isLevelOfficial: (levelId: string) => boolean;
  onTogglePublished: (level: LevelDefinition) => void;
  onToggleOfficial: (level: LevelDefinition) => void;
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
  isLevelOfficial,
  onTogglePublished,
  onToggleOfficial,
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
  const [showRawExport, setShowRawExport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setTab('levels');
    setImportError(null);
    setShowRawExport(false);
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quản lý màn chơi và JSON"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-studio-border bg-studio-panel shadow-2xl sm:max-h-[84vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-base font-bold text-white sm:text-lg">
              Màn chơi &amp; JSON
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-studio-border text-slate-300 hover:bg-studio-elevated"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean 2-Tab Segmented Switch */}
        <div className="border-b border-studio-border bg-studio-bg/50 px-4 py-2 sm:px-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-studio-bg p-1 sm:inline-flex">
            <button
              type="button"
              onClick={() => setTab('levels')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === 'levels'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Danh sách màn ({sampleLevels.length + savedLevels.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('json')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === 'json'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Export / Import JSON
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {tab === 'levels' && (
            <>
              {/* Quick Action Bar */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onSaveCurrent}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-sky-500/20 px-3 text-xs font-bold text-sky-200 ring-1 ring-sky-400/50 hover:bg-sky-500/30"
                >
                  <Save className="h-4 w-4" />
                  <span>Lưu màn hiện tại</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCreateNew();
                    onClose();
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40 hover:bg-emerald-500/30"
                >
                  <FilePlus2 className="h-4 w-4" />
                  <span>Tạo màn trống mới</span>
                </button>
              </div>

              {/* Saved Custom Levels */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Màn của bạn ({savedLevels.length})
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Hiện/Ẩn: /#/play · ★ Official: /#/official
                  </span>
                </div>

                {savedLevels.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-studio-border p-4 text-center text-xs text-slate-400">
                    Chưa có màn tự tạo nào. Bấm <strong>Lưu màn hiện tại</strong> để lưu bản thiết kế của bạn.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {savedLevels.map((lvl) => {
                      const rep = safeSummary(lvl);
                      const active = lvl.id === currentLevelId;
                      const pub = isLevelPublished(lvl.id);
                      const off = isLevelOfficial(lvl.id);
                      return (
                        <div
                          key={lvl.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 sm:flex-nowrap ${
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
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-display text-sm font-bold text-white">
                                {lvl.name}
                              </span>
                              {off && (
                                <span className="shrink-0 rounded-full border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                                  Official
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-300 tabular-nums">
                              {lvl.rows}×{lvl.cols} · {rep.totalCars} xe ·{' '}
                              <span className={rep.isValid ? 'text-emerald-300' : 'text-amber-300'}>
                                {rep.isValid ? 'Hợp lệ' : 'Cần chỉnh'}
                              </span>
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              title={
                                off
                                  ? 'Đang gắn nhãn Official (hiện tại /#/official) — bấm để gỡ'
                                  : 'Đánh dấu màn Official để hiển thị trên trang /#/official'
                              }
                              onClick={() => onToggleOfficial(lvl)}
                              className={`flex h-9 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition ${
                                off
                                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                                  : 'border-studio-border bg-studio-bg text-slate-400 hover:text-amber-200'
                              }`}
                            >
                              <Star className={`h-3.5 w-3.5 ${off ? 'fill-amber-300 text-amber-300' : ''}`} />
                              <span>Official</span>
                            </button>

                            <button
                              type="button"
                              title={
                                pub
                                  ? 'Đang HIỆN với người chơi — bấm để ẩn'
                                  : 'Đang ẨN với người chơi — bấm để hiện'
                              }
                              onClick={() => onTogglePublished(lvl)}
                              className={`flex h-9 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition ${
                                pub
                                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                  : 'border-studio-border bg-studio-bg text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {pub ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                              <span>{pub ? 'Hiện' : 'Ẩn'}</span>
                            </button>

                            <button
                              type="button"
                              title="Xóa màn chơi này"
                              aria-label={`Xóa ${lvl.name}`}
                              onClick={() => onDeleteSaved(lvl.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Built-in Sample Levels */}
              <div className="border-t border-studio-border pt-4">
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                  Màn mẫu có sẵn ({sampleLevels.length})
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {sampleLevels.map((lvl) => {
                    const rep = safeSummary(lvl);
                    const active = lvl.id === currentLevelId;
                    const pub = isLevelPublished(lvl.id);
                    const off = isLevelOfficial(lvl.id);
                    return (
                      <div
                        key={lvl.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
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
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate font-display text-sm font-bold text-white">
                            {lvl.name}
                          </div>
                          <div className="text-[11px] text-slate-300 tabular-nums">
                            {lvl.rows}×{lvl.cols} · {rep.totalCars} xe
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            title={
                              off
                                ? 'Đang gắn nhãn Official — bấm để gỡ'
                                : 'Gắn nhãn Official cho màn mẫu này'
                            }
                            onClick={() => onToggleOfficial(lvl)}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                              off
                                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                                : 'border-studio-border bg-studio-bg text-slate-400 hover:text-amber-200'
                            }`}
                          >
                            <Star className={`h-3.5 w-3.5 ${off ? 'fill-amber-300 text-amber-300' : ''}`} />
                          </button>
                          <button
                            type="button"
                            title={
                              pub
                                ? 'Đang HIỆN với người chơi — bấm để ẩn'
                                : 'Đang ẨN với người chơi — bấm để hiện'
                            }
                            onClick={() => onTogglePublished(lvl)}
                            className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition ${
                              pub
                                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                : 'border-studio-border bg-studio-bg text-slate-400'
                            }`}
                          >
                            {pub ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            <span>{pub ? 'Hiện' : 'Ẩn'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'json' && (
            <div className="space-y-4">
              {/* Export Card */}
              <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-bg/60 p-4">
                <div>
                  <div className="font-display text-sm font-bold text-white">
                    Xuất màn chơi hiện tại
                  </div>
                  <p className="text-xs text-slate-400">
                    Tải file .json về máy để lưu trữ hoặc chia sẻ cho người khác nhập vào Editor.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 text-xs font-bold text-slate-950 hover:bg-sky-400"
                  >
                    <Download className="h-4 w-4" />
                    <span>Tải file .json</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-slate-100 hover:border-sky-400"
                  >
                    <Copy className="h-4 w-4" />
                    <span>{copied ? 'Đã copy!' : 'Copy JSON'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowRawExport((v) => !v)}
                  className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${showRawExport ? 'rotate-180' : ''}`}
                  />
                  <span>{showRawExport ? 'Ẩn mã JSON' : 'Xem nhanh mã JSON'}</span>
                </button>

                {showRawExport && (
                  <textarea
                    readOnly
                    rows={6}
                    value={jsonContent}
                    className="w-full rounded-xl border border-studio-border bg-studio-bg p-3 font-mono text-[11px] text-slate-300"
                  />
                )}
              </div>

              {/* Import Card */}
              <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-bg/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-white">
                      Nhập màn chơi từ JSON
                    </div>
                    <p className="text-xs text-slate-400">
                      Chọn file .json từ thiết bị hoặc dán nội dung vào ô bên dưới.
                    </p>
                  </div>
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
                    className="flex h-10 items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Chọn file .json</span>
                  </button>
                </div>

                <textarea
                  rows={4}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Hoặc dán trực tiếp nội dung JSON vào đây..."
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
                  className="h-10 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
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
