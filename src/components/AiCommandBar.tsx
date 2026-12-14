import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  ImagePlus,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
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

interface DetectedOdu {
  model?: string;
  hp?: number;
  dischargeType?: string;
  count?: number;
  notes?: string;
}

interface DetectedIdu {
  category?: string;
  model?: string;
  tr?: number;
  qty?: number;
  notes?: string;
}

interface DetectedRefnet {
  count?: number;
  position?: string;
  notes?: string;
}

interface DetectedPipe {
  from?: string;
  to?: string;
  diameter?: string;
  lengthM?: number;
  notes?: string;
}

interface DetectedDetails {
  odus: DetectedOdu[];
  idus: DetectedIdu[];
  refnets: DetectedRefnet[];
  pipes: DetectedPipe[];
  labels: string[];
  dimensions: string[];
  autoConnectWithRefnets: boolean;
}

interface AiApiResponse {
  assistantMessage?: string;
  summary?: string;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
  uncertainties?: string[];
  unclearItems?: string[];
  warnings?: string[];
  actions?: AiAction[];
  detectedOdus?: DetectedOdu[];
  detectedIdus?: DetectedIdu[];
  detectedRefnets?: DetectedRefnet[];
  detectedPipes?: DetectedPipe[];
  detectedLabels?: string[];
  detectedDimensions?: string[];
  error?: string;
}

interface CommandHistoryEntry {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  imagePreview?: string;
  imageName?: string;
  actions?: AiAction[];
  warnings?: string[];
  errors?: string[];
  logs?: string[];
  uncertainties?: string[];
  confirmationPrompt?: string;
  isImageAnalysis?: boolean;
  detectedDetails?: DetectedDetails;
  pendingConfirm?: boolean;
  resolved?: boolean;
  cancelled?: boolean;
}

interface AttachedImage {
  base64: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  dataUrl: string;
  name: string;
  sizeBytes: number;
}

export interface AiCommandBarProps {
  drawingState: AiDrawingStateSnapshot;
  catalogSummary: string;
  standardsSummary: string;
  referenceOverlayUrl: string | null;
  showReferenceOverlay: boolean;
  onInsertReferenceImage: (dataUrl: string) => void;
  onHideReferenceOverlay: () => void;
  onRemoveReferenceOverlay: () => void;
  onExecuteActions: (actions: AiAction[]) => AiExecutionResult;
}

const ACCEPTED_EXTS = ['.png', '.jpg', '.jpeg', '.webp'];
const ACCEPTED_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MAX_FILE_BYTES = 4.5 * 1024 * 1024;

function normalizeImageMime(file: File): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  const rawType = (file.type || '').trim().toLowerCase();
  if (rawType === 'image/png') return 'image/png';
  if (rawType === 'image/jpeg' || rawType === 'image/jpg') return 'image/jpeg';
  if (rawType === 'image/webp') return 'image/webp';
  const lowerName = (file.name || '').toLowerCase();
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  return null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildActionsFromDetectedDetails(
  details: DetectedDetails,
  systemId: string
): AiAction[] {
  const actions: AiAction[] = [];
  let hasOduAction = false;

  details.odus.forEach((odu, idx) => {
    const count = Math.max(1, Math.min(4, Math.round(Number(odu.count) || 1)));
    const model = (odu.model || '').trim();
    if (!model && !odu.hp) return;
    hasOduAction = true;
    actions.push({
      type: 'addEquipment',
      category: 'OUTDOOR_UNIT',
      modelNumber: model || undefined,
      quantity: count,
      systemId,
      sldX: 160 + idx * 180,
      sldY: 110,
    });
  });

  details.idus.forEach((idu) => {
    const qty = Math.max(1, Math.min(64, Math.round(Number(idu.qty) || 1)));
    const model = (idu.model || '').trim();
    const tr = Number(idu.tr);
    const category = (idu.category || '4-Way Cassette').trim();
    actions.push({
      type: 'addEquipment',
      category: 'INDOOR_UNIT',
      equipmentType: category || '4-Way Cassette',
      modelNumber: model || undefined,
      requiredTr: Number.isFinite(tr) && tr > 0 ? tr : undefined,
      quantity: qty,
      systemId,
    });
  });

  if (details.autoConnectWithRefnets && (hasOduAction || details.idus.length > 0)) {
    actions.push({
      type: 'connectEquipment',
      systemId,
    });
    actions.push({
      type: 'calculateSystem',
      systemId,
    });
  }

  return actions;
}

export const AiCommandBar: React.FC<AiCommandBarProps> = ({
  drawingState,
  catalogSummary,
  standardsSummary,
  referenceOverlayUrl,
  showReferenceOverlay,
  onInsertReferenceImage,
  onHideReferenceOverlay,
  onRemoveReferenceOverlay,
  onExecuteActions,
}) => {
  const [input, setInput] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<CommandHistoryEntry[]>([]);
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [draftDetails, setDraftDetails] = useState<DetectedDetails | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (expanded) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [history.length, expanded, editingEntryId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const normalizedMime = normalizeImageMime(file);
    const hasAcceptedExt = ACCEPTED_EXTS.some((ext) => file.name.toLowerCase().endsWith(ext));
    if (!normalizedMime || (!ACCEPTED_MIMES.has((file.type || '').toLowerCase()) && !hasAcceptedExt)) {
      setHistory((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text: 'Unsupported file type. Please attach a PNG, JPG, JPEG, or WEBP reference image.',
        },
      ]);
      setExpanded(true);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setHistory((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text: 'Image exceeds 4.5 MB limit. Please select a smaller PNG, JPG, JPEG, or WEBP image.',
        },
      ]);
      setExpanded(true);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      // Attach strictly inside the AI chat input area — DO NOT paste onto canvas or auto-analyze
      setAttachedImage({
        base64,
        mimeType: normalizedMime,
        dataUrl,
        name: file.name,
        sizeBytes: file.size,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleStartEditDetails = (entry: CommandHistoryEntry) => {
    if (!entry.detectedDetails) return;
    setEditingEntryId(entry.id);
    setDraftDetails({
      odus: entry.detectedDetails.odus.map((x) => ({ ...x })),
      idus: entry.detectedDetails.idus.map((x) => ({ ...x })),
      refnets: entry.detectedDetails.refnets.map((x) => ({ ...x })),
      pipes: entry.detectedDetails.pipes.map((x) => ({ ...x })),
      labels: [...entry.detectedDetails.labels],
      dimensions: [...entry.detectedDetails.dimensions],
      autoConnectWithRefnets: entry.detectedDetails.autoConnectWithRefnets,
    });
  };

  const handleCancelEditDetails = () => {
    setEditingEntryId(null);
    setDraftDetails(null);
  };

  const handleSaveEditedDetails = (entryId: string) => {
    if (!draftDetails) return;
    setHistory((prev) =>
      prev.map((item) =>
        item.id === entryId
          ? {
              ...item,
              detectedDetails: draftDetails,
              actions: buildActionsFromDetectedDetails(
                draftDetails,
                drawingState.activeSystemId || 'SYS-1'
              ),
              warnings: [
                ...(item.warnings || []).filter((w) => !w.startsWith('Edited details saved')),
                'Edited details saved — click "Generate Drawing" to place editable objects on canvas.',
              ],
            }
          : item
      )
    );
    setEditingEntryId(null);
    setDraftDetails(null);
  };

  const handleGenerateFromEntry = (entry: CommandHistoryEntry) => {
    const isEditingThis = editingEntryId === entry.id && draftDetails !== null;
    const activeDetails = isEditingThis ? draftDetails : entry.detectedDetails;
    const actionsToRun =
      isEditingThis && activeDetails
        ? buildActionsFromDetectedDetails(
            activeDetails,
            drawingState.activeSystemId || 'SYS-1'
          )
        : entry.actions && entry.actions.length > 0
        ? entry.actions
        : activeDetails
        ? buildActionsFromDetectedDetails(
            activeDetails,
            drawingState.activeSystemId || 'SYS-1'
          )
        : [];

    if (actionsToRun.length === 0) {
      setHistory((prev) =>
        prev.map((item) =>
          item.id === entry.id
            ? {
                ...item,
                errors: [
                  'No editable equipment actions are defined yet. Click "Edit Detected Details" to add ODU/IDU details before generating.',
                ],
              }
            : item
        )
      );
      return;
    }

    const result = onExecuteActions(actionsToRun);
    if (isEditingThis) {
      setEditingEntryId(null);
      setDraftDetails(null);
    }

    setHistory((prev) =>
      prev.map((item) =>
        item.id === entry.id
          ? {
              ...item,
              detectedDetails: activeDetails || item.detectedDetails,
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
    if (editingEntryId === entryId) {
      setEditingEntryId(null);
      setDraftDetails(null);
    }
    setHistory((prev) =>
      prev.map((item) =>
        item.id === entryId
          ? {
              ...item,
              pendingConfirm: false,
              resolved: true,
              cancelled: true,
              logs: ['Generation cancelled — drawing canvas unchanged. Reference image remains only in this conversation.'],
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
        text:
          promptText ||
          `Analyse this reference image (${currentImg?.name || 'image'}) and propose an editable VRF SLD drawing.`,
        imagePreview: currentImg?.dataUrl,
        imageName: currentImg?.name,
      },
    ]);

    try {
      if (currentImg) {
        // NEVER paste or overlay the uploaded image onto the canvas here!
        const res = await fetch('/api/ai/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt:
              promptText ||
              'Analyse this reference image and create an editable VRF SLD drawing.',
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
        const detectedDetails: DetectedDetails = {
          odus: Array.isArray(data.detectedOdus) ? data.detectedOdus : [],
          idus: Array.isArray(data.detectedIdus) ? data.detectedIdus : [],
          refnets: Array.isArray(data.detectedRefnets) ? data.detectedRefnets : [],
          pipes: Array.isArray(data.detectedPipes) ? data.detectedPipes : [],
          labels: Array.isArray(data.detectedLabels) ? data.detectedLabels : [],
          dimensions: Array.isArray(data.detectedDimensions) ? data.detectedDimensions : [],
          autoConnectWithRefnets: true,
        };
        setHistory((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            text:
              data.summary ||
              data.assistantMessage ||
              'Reference image analysed. Review the detected details below and confirm before generating the editable SLD drawing.',
            confirmationPrompt:
              data.confirmationPrompt ||
              'Review detected equipment, piping, and any unclear items before generating editable objects on the canvas.',
            isImageAnalysis: true,
            detectedDetails,
            actions,
            uncertainties: data.unclearItems || data.uncertainties || [],
            warnings: data.warnings || [],
            pendingConfirm: true,
            resolved: false,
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
    <div className="sticky bottom-0 z-30 bg-[#0F172A] border border-[#0052A5] rounded-[2px] text-slate-100 shadow-xl overflow-hidden">
      {/* Expandable Conversation / Image Analysis / Confirmation Drawer */}
      {expanded && (
        <div className="max-h-72 overflow-y-auto bg-[#0B1120] border-b border-[#334155] px-3 py-2 space-y-2 text-[11px] font-mono">
          <div className="flex items-center justify-between text-[10px] text-slate-400 border-b border-slate-800 pb-1">
            <span>AI ASSISTANT CONVERSATION · BLUE STAR VALIDATED</span>
            <div className="flex items-center gap-2">
              {showReferenceOverlay && referenceOverlayUrl && (
                <>
                  <button
                    type="button"
                    onClick={onHideReferenceOverlay}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300"
                    title="Hide reference image underlay from canvas"
                  >
                    <EyeOff className="w-3 h-3" />
                    Hide Reference Image
                  </button>
                  <button
                    type="button"
                    onClick={onRemoveReferenceOverlay}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-red-900/60 text-slate-300 hover:text-red-200"
                    title="Remove reference image from canvas"
                  >
                    <X className="w-3 h-3" />
                    Remove from Canvas
                  </button>
                </>
              )}
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setHistory([]);
                    setEditingEntryId(null);
                    setDraftDetails(null);
                  }}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200"
                  title="Clear conversation"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {history.length === 0 ? (
            <div className="text-slate-500 py-2 font-sans text-[11.5px]">
              Attach a PNG, JPG, JPEG, or WEBP reference image using the paperclip icon, then send a command like{' '}
              <span className="text-sky-300">
                &quot;Analyse this reference image and create an editable VRF SLD drawing.&quot;
              </span>{' '}
              Attached images stay in this chat and are never pasted into the canvas automatically.
            </div>
          ) : (
            history.map((entry) => {
              const isEditing = editingEntryId === entry.id && draftDetails !== null;
              const isInsertedOnCanvas =
                Boolean(entry.imagePreview) &&
                showReferenceOverlay &&
                referenceOverlayUrl === entry.imagePreview;

              return (
                <div
                  key={entry.id}
                  className={`rounded px-2.5 py-2 ${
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
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {/* User Chat Image Attachment (NEVER auto-pasted on canvas) */}
                      {entry.imagePreview && (
                        <div className="flex flex-wrap items-center gap-2 bg-slate-900/80 border border-slate-700 rounded p-1.5 w-fit">
                          <img
                            src={entry.imagePreview}
                            alt={entry.imageName || 'Reference attachment'}
                            className="h-14 w-auto max-w-[140px] object-contain rounded border border-slate-600 bg-white"
                          />
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] text-slate-300 max-w-[180px] truncate">
                              {entry.imageName || 'Attached reference image'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                isInsertedOnCanvas
                                  ? onHideReferenceOverlay()
                                  : onInsertReferenceImage(entry.imagePreview!)
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[10px] font-sans font-medium bg-slate-700 hover:bg-[#0052A5] text-sky-200 hover:text-white w-fit"
                              title="Explicitly insert or hide this reference image as a canvas underlay"
                            >
                              {isInsertedOnCanvas ? (
                                <>
                                  <EyeOff className="w-3 h-3" />
                                  Hide Reference Image
                                </>
                              ) : (
                                <>
                                  <ImagePlus className="w-3 h-3" />
                                  Insert Reference Image
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="whitespace-pre-wrap font-sans text-[11.5px]">{entry.text}</div>

                      {/* Structured Detected Drawing Summary for Image Analysis */}
                      {entry.isImageAnalysis && entry.detectedDetails && !isEditing && (
                        <div className="bg-slate-900/90 border border-sky-800/70 rounded p-2 space-y-1.5 font-sans text-[11px]">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/80 pb-1">
                            <span className="font-semibold text-sky-300 text-[10.5px] uppercase tracking-wide">
                              Detected Drawing Summary
                            </span>
                            <div className="flex flex-wrap gap-2 text-[10px] font-mono text-slate-300">
                              <span>
                                ODUs: {entry.detectedDetails.odus.reduce((s, x) => s + (x.count || 1), 0)}
                              </span>
                              <span>
                                IDUs: {entry.detectedDetails.idus.reduce((s, x) => s + (x.qty || 1), 0)}
                              </span>
                              <span>
                                Refnets: {entry.detectedDetails.refnets.reduce((s, x) => s + (x.count || 1), 0)}
                              </span>
                              <span>Pipes: {entry.detectedDetails.pipes.length}</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10.5px]">
                            <div>
                              <div className="text-slate-400 font-semibold mb-0.5">Outdoor Units (ODU)</div>
                              {entry.detectedDetails.odus.length === 0 ? (
                                <div className="text-slate-500 italic">None clearly detected</div>
                              ) : (
                                entry.detectedDetails.odus.map((o, i) => (
                                  <div key={i} className="text-slate-200">
                                    • {o.count || 1}× {o.model || 'Model unclear'}
                                    {o.hp ? ` (${o.hp} HP)` : ''}
                                    {o.dischargeType ? ` · ${o.dischargeType}` : ''}
                                    {o.notes ? ` — ${o.notes}` : ''}
                                  </div>
                                ))
                              )}
                            </div>

                            <div>
                              <div className="text-slate-400 font-semibold mb-0.5">Indoor Units (IDU)</div>
                              {entry.detectedDetails.idus.length === 0 ? (
                                <div className="text-slate-500 italic">None clearly detected</div>
                              ) : (
                                entry.detectedDetails.idus.map((u, i) => (
                                  <div key={i} className="text-slate-200">
                                    • {u.qty || 1}× {u.category || 'IDU'}
                                    {u.model ? ` [${u.model}]` : ''}
                                    {u.tr ? ` · ${u.tr} TR` : ' · TR unclear'}
                                    {u.notes ? ` — ${u.notes}` : ''}
                                  </div>
                                ))
                              )}
                            </div>

                            <div>
                              <div className="text-slate-400 font-semibold mb-0.5">Refnet Positions</div>
                              {entry.detectedDetails.refnets.length === 0 ? (
                                <div className="text-slate-500 italic">Auto-calculated upon generation</div>
                              ) : (
                                entry.detectedDetails.refnets.map((r, i) => (
                                  <div key={i} className="text-slate-200">
                                    • {r.count || 1}× Refnet
                                    {r.position ? ` @ ${r.position}` : ''}
                                    {r.notes ? ` — ${r.notes}` : ''}
                                  </div>
                                ))
                              )}
                            </div>

                            <div>
                              <div className="text-slate-400 font-semibold mb-0.5">Piping &amp; Connections</div>
                              {entry.detectedDetails.pipes.length === 0 ? (
                                <div className="text-slate-500 italic">Auto-routed orthogonal piping</div>
                              ) : (
                                entry.detectedDetails.pipes.map((p, i) => (
                                  <div key={i} className="text-slate-200">
                                    • {p.from || '?'} → {p.to || '?'}
                                    {p.diameter ? ` (${p.diameter})` : ''}
                                    {p.lengthM ? ` · ${p.lengthM}m` : ''}
                                    {p.notes ? ` — ${p.notes}` : ''}
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                          {(entry.detectedDetails.labels.length > 0 ||
                            entry.detectedDetails.dimensions.length > 0) && (
                            <div className="pt-1 border-t border-slate-800 text-[10.5px] space-y-0.5">
                              {entry.detectedDetails.labels.length > 0 && (
                                <div className="text-slate-300">
                                  <span className="text-slate-400 font-semibold">Labels: </span>
                                  {entry.detectedDetails.labels.join(', ')}
                                </div>
                              )}
                              {entry.detectedDetails.dimensions.length > 0 && (
                                <div className="text-slate-300">
                                  <span className="text-slate-400 font-semibold">Dimensions: </span>
                                  {entry.detectedDetails.dimensions.join(', ')}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Inline Editor for "Edit Detected Details" */}
                      {isEditing && draftDetails && (
                        <div className="bg-slate-900 border border-amber-500/60 rounded p-2.5 space-y-2 font-sans text-[11px]">
                          <div className="flex items-center justify-between border-b border-slate-700 pb-1">
                            <span className="font-semibold text-amber-300 text-[11px]">
                              Edit Detected Details (Verified Catalog Will Be Enforced)
                            </span>
                            <button
                              type="button"
                              onClick={handleCancelEditDetails}
                              className="text-slate-400 hover:text-white text-[10px]"
                            >
                              Close Editor
                            </button>
                          </div>

                          {/* ODUs editor */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10.5px] font-semibold text-slate-300">ODUs</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftDetails({
                                    ...draftDetails,
                                    odus: [...draftDetails.odus, { model: '', count: 1, hp: 0 }],
                                  })
                                }
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-slate-700 hover:bg-slate-600 rounded-[2px] text-[10px]"
                              >
                                <Plus className="w-2.5 h-2.5" /> Add ODU
                              </button>
                            </div>
                            {draftDetails.odus.map((o, idx) => (
                              <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                                <input
                                  type="text"
                                  value={o.model || ''}
                                  onChange={(e) => {
                                    const next = [...draftDetails.odus];
                                    next[idx] = { ...next[idx], model: e.target.value };
                                    setDraftDetails({ ...draftDetails, odus: next });
                                  }}
                                  placeholder="Model (e.g. VAM...)"
                                  className="col-span-6 bg-slate-800 border border-slate-600 rounded-[2px] px-1.5 py-0.5 text-[10.5px] text-white"
                                />
                                <input
                                  type="number"
                                  min={1}
                                  max={4}
                                  value={o.count ?? 1}
                                  onChange={(e) => {
                                    const next = [...draftDetails.odus];
                                    next[idx] = { ...next[idx], count: Number(e.target.value) || 1 };
                                    setDraftDetails({ ...draftDetails, odus: next });
                                  }}
                                  placeholder="Qty"
                                  className="col-span-2 bg-slate-800 border border-slate-600 rounded-[2px] px-1.5 py-0.5 text-[10.5px] text-white"
                                />
                                <input
                                  type="number"
                                  step="any"
                                  value={o.hp ?? ''}
                                  onChange={(e) => {
                                    const next = [...draftDetails.odus];
                                    next[idx] = { ...next[idx], hp: Number(e.target.value) || undefined };
                                    setDraftDetails({ ...draftDetails, odus: next });
                                  }}
                                  placeholder="HP"
                                  className="col-span-3 bg-slate-800 border border-slate-600 rounded-[2px] px-1.5 py-0.5 text-[10.5px] text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftDetails({
                                      ...draftDetails,
                                      odus: draftDetails.odus.filter((_, i) => i !== idx),
                                    })
                                  }
                                  className="col-span-1 text-slate-400 hover:text-red-400 flex justify-center"
                                  title="Remove ODU row"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>

                          {/* IDUs editor */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10.5px] font-semibold text-slate-300">IDUs</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftDetails({
                                    ...draftDetails,
                                    idus: [
                                      ...draftDetails.idus,
                                      { category: '4-Way Cassette', model: '', tr: 1.6, qty: 1 },
                                    ],
                                  })
                                }
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-slate-700 hover:bg-slate-600 rounded-[2px] text-[10px]"
                              >
                                <Plus className="w-2.5 h-2.5" /> Add IDU
                              </button>
                            </div>
                            {draftDetails.idus.map((u, idx) => (
                              <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                                <input
                                  type="text"
                                  value={u.category || ''}
                                  onChange={(e) => {
                                    const next = [...draftDetails.idus];
                                    next[idx] = { ...next[idx], category: e.target.value };
                                    setDraftDetails({ ...draftDetails, idus: next });
                                  }}
                                  placeholder="Type (e.g. 4-Way Cassette)"
                                  className="col-span-4 bg-slate-800 border border-slate-600 rounded-[2px] px-1.5 py-0.5 text-[10.5px] text-white"
                                />
                                <input
                                  type="text"
                                  value={u.model || ''}
                                  onChange={(e) => {
                                    const next = [...draftDetails.idus];
                                    next[idx] = { ...next[idx], model: e.target.value };
                                    setDraftDetails({ ...draftDetails, idus: next });
                                  }}
                                  placeholder="Model (optional)"
                                  className="col-span-3 bg-slate-800 border border-slate-600 rounded-[2px] px-1.5 py-0.5 text-[10.5px] text-white"
                                />
                                <input
                                  type="number"
                                  step="0.1"
                                  min={0}
                                  value={u.tr ?? ''}
                                  onChange={(e) => {
                                    const next = [...draftDetails.idus];
                                    next[idx] = { ...next[idx], tr: Number(e.target.value) || undefined };
                                    setDraftDetails({ ...draftDetails, idus: next });
                                  }}
                                  placeholder="TR"
                                  className="col-span-2 bg-slate-800 border border-slate-600 rounded-[2px] px-1.5 py-0.5 text-[10.5px] text-white"
                                />
                                <input
                                  type="number"
                                  min={1}
                                  max={64}
                                  value={u.qty ?? 1}
                                  onChange={(e) => {
                                    const next = [...draftDetails.idus];
                                    next[idx] = { ...next[idx], qty: Number(e.target.value) || 1 };
                                    setDraftDetails({ ...draftDetails, idus: next });
                                  }}
                                  placeholder="Qty"
                                  className="col-span-2 bg-slate-800 border border-slate-600 rounded-[2px] px-1.5 py-0.5 text-[10.5px] text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftDetails({
                                      ...draftDetails,
                                      idus: draftDetails.idus.filter((_, i) => i !== idx),
                                    })
                                  }
                                  className="col-span-1 text-slate-400 hover:text-red-400 flex justify-center"
                                  title="Remove IDU row"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>

                          <label className="flex items-center gap-1.5 text-[10.5px] text-slate-200 pt-1">
                            <input
                              type="checkbox"
                              checked={draftDetails.autoConnectWithRefnets}
                              onChange={(e) =>
                                setDraftDetails({
                                  ...draftDetails,
                                  autoConnectWithRefnets: e.target.checked,
                                })
                              }
                            />
                            Auto-connect equipment with orthogonal refrigerant piping &amp; auto-sized Refnets
                          </label>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleSaveEditedDetails(entry.id)}
                              className="px-2 py-0.5 bg-amber-600 hover:bg-amber-500 text-white rounded-[2px] text-[10.5px] font-semibold"
                            >
                              Save Details
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditDetails}
                              className="px-2 py-0.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-[2px] text-[10.5px]"
                            >
                              Discard Edits
                            </button>
                          </div>
                        </div>
                      )}

                      {entry.uncertainties && entry.uncertainties.length > 0 && (
                        <div className="bg-amber-950/40 border border-amber-700/50 rounded p-1.5 text-amber-200 text-[10.5px] space-y-0.5 font-sans">
                          <div className="font-semibold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-amber-400" />
                            Unclear Information — Please Confirm:
                          </div>
                          {entry.uncertainties.map((u, i) => (
                            <div key={i} className="pl-4">
                              • {u}
                            </div>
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

                      {/* Confirmation Controls */}
                      {entry.pendingConfirm && entry.isImageAnalysis && (
                        <div className="pt-1.5 space-y-1.5 border-t border-slate-700/70">
                          {entry.confirmationPrompt && (
                            <div className="text-[10.5px] text-sky-200 font-sans">
                              {entry.confirmationPrompt}
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleGenerateFromEntry(entry)}
                              className="px-2.5 py-1 bg-[#0052A5] hover:bg-sky-600 text-white rounded-[2px] text-[10.5px] font-sans font-semibold"
                            >
                              Generate Drawing
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                isEditing
                                  ? handleCancelEditDetails()
                                  : handleStartEditDetails(entry)
                              }
                              className="px-2.5 py-1 bg-amber-700 hover:bg-amber-600 text-white rounded-[2px] text-[10.5px] font-sans font-medium inline-flex items-center gap-1"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit Detected Details
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelEntry(entry.id)}
                              className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-[2px] text-[10.5px] font-sans"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Standard Command Confirmation */}
                      {entry.pendingConfirm && !entry.isImageAnalysis && entry.actions && entry.actions.length > 0 && (
                        <div className="pt-1.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleGenerateFromEntry(entry)}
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
              );
            })
          )}
          <div ref={logEndRef} />
        </div>
      )}

      {/* Quick Command Strip */}
      <div className="px-2.5 py-1 bg-[#1E293B] border-b border-slate-700/80 flex items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
          <span className="text-amber-300 font-semibold whitespace-nowrap shrink-0">
            AI Assistant:
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={() => setInput('Add 4 x 4-Way Cassette 1.6 TR on Floor 1')}
            className="px-1.5 py-0.5 bg-slate-700 hover:bg-[#0052A5] text-slate-100 rounded-[2px] whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            + Add 4 IDUs
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              setInput('Connect all unconnected IDUs with orthogonal piping and Refnets')
            }
            className="px-1.5 py-0.5 bg-slate-700 hover:bg-[#0052A5] text-slate-100 rounded-[2px] whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            Connect w/ Refnets
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => setInput('Validate drawing and recalculate pipe sizes')}
            className="px-1.5 py-0.5 bg-slate-700 hover:bg-[#0052A5] text-slate-100 rounded-[2px] whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            Validate
          </button>
        </div>
        <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0 hidden sm:inline">
          Attach PNG/JPG/JPEG/WEBP → Send command → Confirm to generate
        </span>
      </div>

      {/* Attachment Preview Chip Inside AI Chat Input Area */}
      {attachedImage && (
        <div className="px-2.5 pt-1.5 pb-0.5 bg-[#0F172A] flex items-center gap-2">
          <div className="flex items-center gap-2 bg-slate-800/95 border border-sky-500/60 rounded-[3px] p-1 pr-2 max-w-full">
            <img
              src={attachedImage.dataUrl}
              alt="Reference attachment preview"
              className="w-9 h-9 object-cover rounded-[2px] border border-slate-600 bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-sky-200 truncate max-w-[240px]">
                {attachedImage.name}
              </div>
              <div className="text-[9.5px] text-slate-400">
                {formatBytes(attachedImage.sizeBytes)} · Attached to chat only (not pasted to canvas)
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="ml-1 p-0.5 rounded hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
              title="Remove attachment"
              aria-label="Remove attachment"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Docked Chat Command Bar */}
      <form onSubmit={handleSend} className="px-2.5 py-1.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="px-1.5 py-1 bg-[#001B6B] hover:bg-[#0052A5] rounded-[2px] inline-flex items-center gap-1 text-[10.5px] font-semibold text-white shrink-0 border border-sky-400/30"
          title="Toggle AI Assistant conversation"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span className="font-mono">AI</span>
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder={
            attachedImage
              ? 'Type command (e.g. "Analyse this reference image and create an editable VRF SLD drawing.") and press Send...'
              : 'Ask AI Assistant (e.g. "Add 4 IDUs", "Validate drawing") or attach a reference image...'
          }
          className="flex-1 bg-[#1E293B] border border-[#334155] focus:border-sky-400 focus:outline-none rounded-[2px] px-2.5 py-1 text-xs font-mono text-white placeholder:text-slate-400 min-w-0"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Select reference image"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          title="Attach reference image (PNG, JPG, JPEG, WEBP)"
          aria-label="Attach reference image"
          className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-[2px] text-sky-300 shrink-0 disabled:opacity-50"
        >
          <Paperclip className="w-3.5 h-3.5" />
        </button>

        <button
          type="submit"
          disabled={loading || (!input.trim() && !attachedImage)}
          className="px-3 py-1 bg-[#0052A5] hover:bg-sky-600 disabled:bg-slate-700 disabled:text-slate-400 rounded-[2px] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};
