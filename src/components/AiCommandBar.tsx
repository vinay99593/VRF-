import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AiAction,
  AiDrawingStateSnapshot,
  AiExecutionResult,
} from '../utils/aiDrawingExecutor';

interface AiApiResponse {
  assistantMessage?: string;
  summary?: string;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
  uncertainties?: string[];
  unclearItems?: string[];
  warnings?: string[];
  actions?: AiAction[];
  detectedOdus?: { model?: string; hp?: number; count?: number; notes?: string }[];
  detectedIdus?: { category?: string; model?: string; tr?: number; qty?: number; notes?: string }[];
  detectedRefnets?: { count?: number; notes?: string }[];
  detectedPipes?: { from?: string; to?: string; notes?: string }[];
  error?: string;
}

interface CommandHistoryEntry {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  imagePreview?: string;
  actions?: AiAction[];
  warnings?: string[];
  errors?: string[];
  logs?: string[];
  uncertainties?: string[];
  detectedSummary?: {
    odus: number;
    idus: number;
    refnets: number;
    pipes: number;
  };
  pendingConfirm?: boolean;
  resolved?: boolean;
}

export interface AiCommandBarProps {
  drawingState: AiDrawingStateSnapshot;
  catalogSummary: string;
  standardsSummary: string;
  referenceOverlayUrl: string | null;
  showReferenceOverlay: boolean;
  onSetReferenceOverlay: (dataUrl: string | null) => void;
  onToggleReferenceOverlay: () => void;
  onExecuteActions: (actions: AiAction[]) => AiExecutionResult;
}

export const AiCommandBar: React.FC<AiCommandBarProps> = ({
  drawingState,
  catalogSummary,
  standardsSummary,
  referenceOverlayUrl,
  showReferenceOverlay,
  onSetReferenceOverlay,
  onToggleReferenceOverlay,
  onExecuteActions,
}) => {
  const [input, setInput] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<CommandHistoryEntry[]>([]);
  const [attachedImage, setAttachedImage] = useState<{
    base64: string;
    mimeType: string;
    dataUrl: string;
    name: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setHistory((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text: 'Unsupported file type. Please attach a PNG, JPEG, WEBP, or GIF drawing image.',
        },
      ]);
      setExpanded(true);
      e.target.value = '';
      return;
    }
    if (file.size > 4.5 * 1024 * 1024) {
      setHistory((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text: 'Image exceeds 4.5 MB limit. Please upload a smaller scan or screenshot.',
        },
      ]);
      setExpanded(true);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setAttachedImage({
        base64,
        mimeType: file.type,
        dataUrl,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConfirmEntry = (entryId: string, actions: AiAction[]) => {
    const result = onExecuteActions(actions);
    setHistory((prev) =>
      prev.map((item) =>
        item.id === entryId
          ? {
              ...item,
              pendingConfirm: false,
              resolved: true,
              logs: result.logs,
              warnings: [...(item.warnings || []), ...result.warnings],
              errors: result.errors,
            }
          : item
      )
    );
  };

  const handleCancelEntry = (entryId: string) => {
    setHistory((prev) =>
      prev.map((item) =>
        item.id === entryId
          ? {
              ...item,
              pendingConfirm: false,
              resolved: true,
              logs: ['Cancelled by engineer — drawing unchanged.'],
            }
          : item
      )
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const promptText = input.trim();
    if (!promptText && !attachedImage) return;
    if (loading) return;

    const currentImg = attachedImage;
    setInput('');
    setAttachedImage(null);
    setExpanded(true);
    setLoading(true);

    const userEntryId = `usr-${Date.now()}`;
    setHistory((prev) => [
      ...prev.slice(-30),
      {
        id: userEntryId,
        role: 'user',
        text: promptText || `Analyze attached drawing: ${currentImg?.name || 'image'}`,
        imagePreview: currentImg?.dataUrl,
      },
    ]);

    try {
      if (currentImg) {
        // Save reference image so user can toggle it as a faint underlay if desired
        onSetReferenceOverlay(currentImg.dataUrl);
        const res = await fetch('/api/ai/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt:
              promptText ||
              'Analyze this VRF SLD / HVAC drawing and propose editable Blue Star CAD objects.',
            imageBase64: currentImg.base64,
            mimeType: currentImg.mimeType,
            drawingState,
            catalogSummary,
          }),
        });
        const data = (await res.json()) as AiApiResponse;
        if (!res.ok || data.error) {
          throw new Error(data.error || `Server error (${res.status})`);
        }
        const actions = Array.isArray(data.actions) ? data.actions : [];
        const odus = data.detectedOdus?.reduce((s, x) => s + (x.count || 1), 0) || 0;
        const idus = data.detectedIdus?.reduce((s, x) => s + (x.qty || 1), 0) || 0;
        const refnets = data.detectedRefnets?.reduce((s, x) => s + (x.count || 1), 0) || 0;
        const pipes = data.detectedPipes?.length || 0;
        setHistory((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            text:
              data.summary ||
              data.assistantMessage ||
              'Image analyzed. Review detected items and confirm before generating CAD objects.',
            actions,
            uncertainties: data.unclearItems || data.uncertainties || [],
            warnings: data.warnings || [],
            detectedSummary: { odus, idus, refnets, pipes },
            pendingConfirm: actions.length > 0,
            resolved: actions.length === 0,
          },
        ]);
      } else {
        const res = await fetch('/api/ai/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptText,
            drawingState,
            catalogSummary,
            standardsSummary,
            history: history.slice(-6).map((h) => ({ role: h.role, text: h.text })),
          }),
        });
        const data = (await res.json()) as AiApiResponse;
        if (!res.ok || data.error) {
          throw new Error(data.error || `Server error (${res.status})`);
        }
        const actions = Array.isArray(data.actions) ? data.actions : [];
        const hasDestructive = actions.some((a) => a.type === 'deleteEquipment');
        const needsConfirm = Boolean(data.requiresConfirmation || hasDestructive);

        if (actions.length > 0 && !needsConfirm) {
          const result = onExecuteActions(actions);
          setHistory((prev) => [
            ...prev,
            {
              id: `ai-${Date.now()}`,
              role: 'assistant',
              text: data.assistantMessage || 'Executed drawing command.',
              actions,
              uncertainties: data.uncertainties || [],
              logs: result.logs,
              warnings: [...(data.warnings || []), ...result.warnings],
              errors: result.errors,
              resolved: true,
            },
          ]);
        } else {
          setHistory((prev) => [
            ...prev,
            {
              id: `ai-${Date.now()}`,
              role: 'assistant',
              text:
                data.confirmationPrompt ||
                data.assistantMessage ||
                'Review the proposed command plan below.',
              actions,
              uncertainties: data.uncertainties || [],
              warnings: data.warnings || [],
              pendingConfirm: needsConfirm && actions.length > 0,
              resolved: !needsConfirm || actions.length === 0,
            },
          ]);
        }
      }
    } catch (err) {
      setHistory((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Failed to contact AI Drawing Assistant service.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#0F172A] border border-[#334155] rounded-[2px] text-slate-100 shadow-lg overflow-hidden">
      {/* Expandable Conversation / Output Log Drawer */}
      {expanded && (
        <div className="max-h-56 overflow-y-auto bg-[#0B1120] border-b border-[#334155] px-3 py-2 space-y-2 text-[11px] font-mono">
          <div className="flex items-center justify-between text-[10px] text-slate-400 border-b border-slate-800 pb-1">
            <span>AI DRAWING COMMAND HISTORY · BLUE STAR VALIDATED</span>
            <div className="flex items-center gap-2">
              {referenceOverlayUrl && (
                <button
                  type="button"
                  onClick={onToggleReferenceOverlay}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300"
                >
                  {showReferenceOverlay ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  {showReferenceOverlay ? 'Hide Ref Image' : 'Show Ref Image'}
                </button>
              )}
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200"
                  title="Clear log"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {history.length === 0 ? (
            <div className="text-slate-500 py-2">
              Try: &quot;Add 3 four-way cassettes of 1.6 TR on Floor 1 and connect them&quot;, &quot;Validate drawing&quot;, or attach a hand-drawn VRF SLD image.
            </div>
          ) : (
            history.map((entry) => (
              <div
                key={entry.id}
                className={`rounded px-2.5 py-1.5 ${
                  entry.role === 'user'
                    ? 'bg-slate-800/80 text-sky-200'
                    : entry.role === 'error'
                    ? 'bg-red-950/70 border border-red-700/60 text-red-200'
                    : 'bg-[#1E293B] border border-slate-700 text-slate-100'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span className="font-bold shrink-0 text-[10px] mt-0.5">
                    {entry.role === 'user' ? 'USER >' : entry.role === 'error' ? 'ERR >' : 'AI >'}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    {entry.imagePreview && (
                      <img
                        src={entry.imagePreview}
                        alt="Uploaded VRF reference"
                        className="max-h-16 rounded border border-slate-600 mb-1"
                      />
                    )}
                    <div className="whitespace-pre-wrap font-sans text-[11.5px]">{entry.text}</div>

                    {entry.detectedSummary && (
                      <div className="flex flex-wrap gap-2 text-[10px] font-mono text-sky-300 pt-0.5">
                        <span>ODUs: {entry.detectedSummary.odus}</span>
                        <span>IDUs: {entry.detectedSummary.idus}</span>
                        <span>Refnets: {entry.detectedSummary.refnets}</span>
                        <span>Pipes: {entry.detectedSummary.pipes}</span>
                      </div>
                    )}

                    {entry.uncertainties && entry.uncertainties.length > 0 && (
                      <div className="text-amber-300 text-[10.5px] space-y-0.5 pt-0.5">
                        <div className="font-semibold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Unclear / Missing Info:
                        </div>
                        {entry.uncertainties.map((u, i) => (
                          <div key={i} className="pl-4">• {u}</div>
                        ))}
                      </div>
                    )}

                    {entry.logs && entry.logs.length > 0 && (
                      <div className="text-emerald-300 text-[10.5px] space-y-0.5 pt-0.5">
                        {entry.logs.map((l, i) => (
                          <div key={i} className="inline-flex items-start gap-1 w-full">
                            <CheckCircle2 className="w-3 h-3 shrink-0 mt-0.5" />
                            <span>{l}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {entry.warnings && entry.warnings.length > 0 && (
                      <div className="text-amber-300 text-[10.5px] space-y-0.5 pt-0.5">
                        {entry.warnings.map((w, i) => (
                          <div key={i}>⚠ {w}</div>
                        ))}
                      </div>
                    )}

                    {entry.errors && entry.errors.length > 0 && (
                      <div className="text-red-300 text-[10.5px] space-y-0.5 pt-0.5">
                        {entry.errors.map((er, i) => (
                          <div key={i}>✕ {er}</div>
                        ))}
                      </div>
                    )}

                    {entry.pendingConfirm && entry.actions && entry.actions.length > 0 && (
                      <div className="pt-1.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleConfirmEntry(entry.id, entry.actions!)}
                          className="px-2.5 py-1 bg-[#0052A5] hover:bg-sky-600 text-white rounded-[2px] text-[10.5px] font-sans font-semibold"
                        >
                          Confirm &amp; Execute ({entry.actions.length} action{entry.actions.length === 1 ? '' : 's'})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelEntry(entry.id)}
                          className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-[2px] text-[10.5px] font-sans"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Docked AutoCAD-Style Command Line */}
      <form onSubmit={handleSend} className="px-2.5 py-1.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="px-1.5 py-1 bg-[#001B6B] hover:bg-[#0052A5] rounded-[2px] inline-flex items-center gap-1 text-[10.5px] font-semibold text-white shrink-0 border border-sky-400/30"
          title="Toggle AI command log"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span className="font-mono">AI &gt;</span>
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
        </button>

        {attachedImage && (
          <div className="flex items-center gap-1.5 bg-slate-800 border border-sky-500/50 rounded-[2px] pl-1 pr-1.5 py-0.5 shrink-0">
            <img
              src={attachedImage.dataUrl}
              alt="Attached"
              className="w-5 h-5 object-cover rounded-[1px]"
            />
            <span className="text-[10px] text-sky-200 max-w-[100px] truncate">
              {attachedImage.name}
            </span>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="text-slate-400 hover:text-white"
              title="Remove image"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder={
            attachedImage
              ? 'Optional instructions for this drawing image (e.g. "Convert to editable SLD with Top Discharge")...'
              : 'Type a drawing command (e.g. "Add 3 x 4-Way Cassette 1.6 TR on Floor 1 and connect with Refnets", "Validate drawing")...'
          }
          className="flex-1 bg-[#1E293B] border border-[#334155] focus:border-sky-400 focus:outline-none rounded-[2px] px-2.5 py-1 text-xs font-mono text-white placeholder:text-slate-400 min-w-0"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          title="Attach hand-drawn VRF SLD or reference image for AI Image-to-SLD"
          className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-[2px] text-sky-300 shrink-0 disabled:opacity-50"
        >
          <ImagePlus className="w-3.5 h-3.5" />
        </button>

        <button
          type="submit"
          disabled={loading || (!input.trim() && !attachedImage)}
          className="px-3 py-1 bg-[#0052A5] hover:bg-sky-600 disabled:bg-slate-700 disabled:text-slate-400 rounded-[2px] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};
