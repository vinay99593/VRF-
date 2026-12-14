import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Copy,
  FilePlus2,
  FolderOpen,
  History,
  LogIn,
  LogOut,
  Pencil,
  Power,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CatalogItem, SavedProjectMeta, VrfProject } from '../types/vrf';
import { SideDischargeOduIcon, TopDischargeOduIcon } from './CadSymbols';

function formatDateTimeDisplay(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/* 1. Plain Desktop Starting Page (BLUE STAR VRF ENGINEERING SOFTWARE) */
export const StartupScreen: React.FC<{
  recentProjects: SavedProjectMeta[];
  loadingProjects: boolean;
  isSignedIn: boolean;
  userLabel?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onNewProject: () => void;
  onOpenExistingProjects: () => void;
  onOpenProjectByKey: (projectKey: string) => void;
  onLoadTemplate: (kind: 'blank' | 'verified' | 'audit') => void;
  onOpenStandardsDb: () => void;
  onOpenUserManual: () => void;
  onImportProjectFile: (proj: VrfProject) => void;
}> = ({
  recentProjects,
  loadingProjects,
  isSignedIn,
  userLabel,
  onSignIn,
  onSignOut,
  onNewProject,
  onOpenExistingProjects,
  onOpenProjectByKey,
}) => {
  const [showRecentList, setShowRecentList] = useState(false);
  const [exitNotice, setExitNotice] = useState(false);

  const sortedRecent = useMemo(() => {
    return [...recentProjects].sort((a, b) => {
      const ta = new Date(a.lastOpenedAt || a.updatedAt).getTime() || 0;
      const tb = new Date(b.lastOpenedAt || b.updatedAt).getTime() || 0;
      return tb - ta;
    });
  }, [recentProjects]);

  return (
    <div className="min-h-screen bg-[#ECEEF2] text-slate-900 flex flex-col select-none">
      {/* Plain Blue Desktop Title Bar */}
      <header className="bg-[#001B6B] text-white border-b border-[#00124A] px-4 h-10 flex items-center justify-between gap-3">
        <div className="text-[13px] font-bold tracking-wide truncate">
          BLUE STAR VRF ENGINEERING SOFTWARE
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              title={userLabel || 'Signed in'}
              className="px-2.5 py-1 text-[11px] font-medium border border-white/25 bg-white/10 hover:bg-white/20 text-white rounded-[2px] inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3 h-3" />
              <span className="max-w-[140px] truncate">{userLabel || 'Sign Out'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-2.5 py-1 text-[11px] font-medium border border-white/30 bg-white/10 hover:bg-white/20 text-white rounded-[2px] inline-flex items-center gap-1.5"
            >
              <LogIn className="w-3 h-3" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Plain Centered Starting Window */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-xl bg-white border border-[#94A3B8] rounded-[2px] shadow-md overflow-hidden">
          <div className="bg-[#DDE2E9] border-b border-[#94A3B8] px-5 py-4 text-center">
            <h1 className="text-base font-bold tracking-wide text-[#001B6B]">
              BLUE STAR VRF ENGINEERING SOFTWARE
            </h1>
            <p className="text-[11px] text-slate-600 mt-0.5">VRF VS ver 1.2</p>
          </div>

          <div className="p-6 space-y-2.5">
            {exitNotice && (
              <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-[2px] text-xs text-slate-800 flex items-center justify-between gap-2">
                <span>
                  Application session closed. Select an option below to start again.
                </span>
                <button
                  type="button"
                  onClick={() => setExitNotice(false)}
                  className="px-2 py-0.5 border border-[#94A3B8] bg-white rounded-[2px] text-[11px]"
                >
                  OK
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onNewProject}
              className="w-full px-4 py-2.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white border border-[#00124A] rounded-[2px] text-xs font-semibold flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2.5">
                <FilePlus2 className="w-4 h-4" />
                New Project
              </span>
              <span className="font-mono text-[10.5px] opacity-80">Ctrl+P</span>
            </button>

            <button
              type="button"
              onClick={onOpenExistingProjects}
              className="w-full px-4 py-2.5 bg-[#F8FAFC] hover:bg-blue-50 text-[#001B6B] border border-[#94A3B8] rounded-[2px] text-xs font-semibold flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2.5">
                <FolderOpen className="w-4 h-4" />
                Open Existing Drawing
              </span>
              <span className="font-mono text-[10.5px] text-slate-500">Ctrl+O</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRecentList((v) => !v)}
              className={`w-full px-4 py-2.5 border rounded-[2px] text-xs font-semibold flex items-center justify-between ${
                showRecentList
                  ? 'bg-blue-50 border-[#001B6B] text-[#001B6B]'
                  : 'bg-[#F8FAFC] hover:bg-slate-100 border-[#94A3B8] text-slate-800'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <History className="w-4 h-4" />
                Recent Projects
              </span>
              <span className="text-[11px] font-normal text-slate-500">
                {sortedRecent.length}
              </span>
            </button>

            {showRecentList && (
              <div className="border border-[#B8C2CC] rounded-[2px] bg-[#F8FAFC] max-h-52 overflow-y-auto">
                {loadingProjects ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    Loading recent projects...
                  </div>
                ) : sortedRecent.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No saved drawings yet.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-[#E2E6EC] border-b border-[#CBD5E1] text-slate-700 font-semibold">
                        <th className="py-1.5 px-2.5">Project Name</th>
                        <th className="py-1.5 px-2.5">Customer</th>
                        <th className="py-1.5 px-2.5">ODU Type</th>
                        <th className="py-1.5 px-2.5 text-right">Modified</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {sortedRecent.slice(0, 8).map((p) => (
                        <tr
                          key={p.projectKey}
                          onClick={() => onOpenProjectByKey(p.projectKey)}
                          className="cursor-pointer hover:bg-blue-50"
                        >
                          <td className="py-1.5 px-2.5 font-semibold text-[#001B6B]">
                            {p.projectName}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700">
                            {p.customerName || '—'}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700">
                            {p.dischargeType}
                          </td>
                          <td className="py-1.5 px-2.5 text-right text-slate-500 whitespace-nowrap">
                            {formatDateTimeDisplay(p.updatedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setExitNotice(true)}
              className="w-full px-4 py-2.5 bg-white hover:bg-red-50 text-slate-700 hover:text-red-700 border border-[#CBD5E1] hover:border-red-300 rounded-[2px] text-xs font-semibold flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2.5">
                <Power className="w-4 h-4" />
                Exit
              </span>
              <span className="font-mono text-[10.5px] text-slate-400">Ctrl+L (Close Drawing)</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

/* 2. New Project Step 2 — Select ODU Discharge Type + Starting ODU Model & Capacity (NO Pre-Selected Default!) */
export const NewProjectOduSelectionModal: React.FC<{
  catalog: CatalogItem[];
  initialSelection?: 'Top Discharge' | 'Side Discharge' | null;
  onBack?: () => void;
  onNext: (
    dischargeType: 'Top Discharge' | 'Side Discharge',
    selectedOduModel: CatalogItem
  ) => void;
  onClose: () => void;
}> = ({ catalog, initialSelection = null, onBack, onNext, onClose }) => {
  const [selected, setSelected] = useState<'Top Discharge' | 'Side Discharge' | null>(
    initialSelection
  );
  const [selectedOduModelNumber, setSelectedOduModelNumber] = useState<string>('');

  const topModels = useMemo(
    () =>
      catalog
        .filter(
          (c) =>
            c.category === 'OUTDOOR_UNIT' &&
            (c.dischargeCompatibility || c.dischargeType) !== 'Side Discharge'
        )
        .sort((a, b) => a.capacityKw - b.capacityKw),
    [catalog]
  );

  const sideModels = useMemo(
    () =>
      catalog
        .filter(
          (c) =>
            c.category === 'OUTDOOR_UNIT' &&
            (c.dischargeCompatibility || c.dischargeType) === 'Side Discharge'
        )
        .sort((a, b) => a.capacityKw - b.capacityKw),
    [catalog]
  );

  const availableOduModels = selected === 'Top Discharge' ? topModels : selected === 'Side Discharge' ? sideModels : [];
  const chosenOdu = useMemo(
    () => availableOduModels.find((m) => m.modelNumber === selectedOduModelNumber) || null,
    [availableOduModels, selectedOduModelNumber]
  );

  const handleChooseDischarge = (nextType: 'Top Discharge' | 'Side Discharge') => {
    setSelected(nextType);
    const list = nextType === 'Top Discharge' ? topModels : sideModels;
    // Clear model if not compatible with newly selected discharge type
    if (!list.some((m) => m.modelNumber === selectedOduModelNumber)) {
      setSelectedOduModelNumber('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3">
      <div className="bg-[#ECEEF2] border border-[#64748B] rounded-[2px] shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden text-xs">
        <div className="px-3.5 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A] shrink-0">
          <div>
            <h3 className="text-[13px] font-bold tracking-tight">
              Select ODU Discharge Type &amp; Starting Outdoor Unit
            </h3>
            <p className="text-[11px] text-sky-100">
              Step 2 of 2 — Choose Top/Side Discharge, then select the ODU model &amp; capacity to auto-place on the drawing canvas.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          <div className="px-3 py-2 bg-white border border-[#B8C2CC] rounded-[2px] text-slate-700 font-medium">
            <strong>1.</strong> Choose <strong>TOP DISCHARGE</strong> or <strong>SIDE DISCHARGE</strong>, then{' '}
            <strong>2.</strong> pick the starting <strong>Blue Star ODU model &amp; capacity</strong> (it will appear automatically at the starting position of your SLD drawing).
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* OPTION 1: TOP DISCHARGE */}
            <button
              type="button"
              onClick={() => handleChooseDischarge('Top Discharge')}
              className={`p-3.5 rounded-[2px] border-2 text-left transition-all flex flex-col justify-between gap-2.5 ${
                selected === 'Top Discharge'
                  ? 'border-[#001B6B] bg-white ring-2 ring-[#001B6B]/20 shadow-md'
                  : 'border-[#B8C2CC] bg-white hover:border-[#0052A5]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between">
                  <span className="px-2 py-0.5 bg-[#DDE2E9] text-[#001B6B] font-bold text-[10.5px] rounded-[2px] border border-[#B8C2CC]">
                    OPTION 1
                  </span>
                  <input
                    type="radio"
                    name="odu-discharge-choice"
                    readOnly
                    checked={selected === 'Top Discharge'}
                    className="w-4 h-4 accent-[#001B6B]"
                  />
                </div>

                <div className="py-2.5 px-3 bg-[#F8FAFC] border border-slate-200 rounded-[2px] flex flex-col items-center justify-center gap-1.5">
                  <TopDischargeOduIcon size={64} />
                  <div className="text-sm font-bold tracking-wide text-[#001B6B]">
                    TOP DISCHARGE
                  </div>
                  <div className="text-[10.5px] text-slate-600 text-center">
                    Blue Star VRF V Plus / VRF IV Modular Top-Throw Series
                  </div>
                </div>
              </div>

              <div className="text-[10.5px] text-slate-600 border-t border-slate-200 pt-1.5">
                <strong>{topModels.length} Available Models:</strong>{' '}
                <span className="font-mono">
                  {topModels.slice(0, 4).map((m) => m.modelNumber).join(', ')}
                  {topModels.length > 4 ? ` +${topModels.length - 4} more` : ''}
                </span>
              </div>
            </button>

            {/* OPTION 2: SIDE DISCHARGE */}
            <button
              type="button"
              onClick={() => handleChooseDischarge('Side Discharge')}
              className={`p-3.5 rounded-[2px] border-2 text-left transition-all flex flex-col justify-between gap-2.5 ${
                selected === 'Side Discharge'
                  ? 'border-[#001B6B] bg-white ring-2 ring-[#001B6B]/20 shadow-md'
                  : 'border-[#B8C2CC] bg-white hover:border-[#0052A5]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between">
                  <span className="px-2 py-0.5 bg-[#DDE2E9] text-[#001B6B] font-bold text-[10.5px] rounded-[2px] border border-[#B8C2CC]">
                    OPTION 2
                  </span>
                  <input
                    type="radio"
                    name="odu-discharge-choice"
                    readOnly
                    checked={selected === 'Side Discharge'}
                    className="w-4 h-4 accent-[#001B6B]"
                  />
                </div>

                <div className="py-2.5 px-3 bg-[#F8FAFC] border border-slate-200 rounded-[2px] flex flex-col items-center justify-center gap-1.5">
                  <SideDischargeOduIcon size={64} />
                  <div className="text-sm font-bold tracking-wide text-[#001B6B]">
                    SIDE DISCHARGE
                  </div>
                  <div className="text-[10.5px] text-slate-600 text-center">
                    Blue Star VRF V S Compact Horizontal-Throw Series
                  </div>
                </div>
              </div>

              <div className="text-[10.5px] text-slate-600 border-t border-slate-200 pt-1.5">
                <strong>{sideModels.length} Available Models:</strong>{' '}
                <span className="font-mono">
                  {sideModels.slice(0, 4).map((m) => m.modelNumber).join(', ')}
                  {sideModels.length > 4 ? ` +${sideModels.length - 4} more` : ''}
                </span>
              </div>
            </button>
          </div>

          {/* Step 2b: Choose starting ODU Model & Capacity */}
          {selected && (
            <div className="bg-white border border-[#001B6B]/40 rounded-[2px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                <div className="font-bold text-[#001B6B] text-[12px]">
                  Select {selected} ODU Model &amp; Capacity (Auto-Placed on Canvas as ODU-101)
                </div>
                <span className="text-[10.5px] text-slate-500 font-mono">
                  {availableOduModels.length} verified catalog model(s)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {availableOduModels.map((model) => {
                  const isPicked = selectedOduModelNumber === model.modelNumber;
                  const trVal = (model.capacityKw / 3.517).toFixed(2);
                  return (
                    <button
                      key={model.modelNumber}
                      type="button"
                      onClick={() => setSelectedOduModelNumber(model.modelNumber)}
                      className={`p-2.5 rounded-[2px] border text-left transition-colors ${
                        isPicked
                          ? 'border-[#001B6B] bg-[#EFF6FF] ring-1 ring-[#001B6B]'
                          : 'border-[#B8C2CC] bg-[#F8FAFC] hover:border-[#0052A5] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono font-bold text-[#001B6B] text-[11px] truncate">
                          {model.modelNumber}
                        </span>
                        <input
                          type="radio"
                          name="odu-model-choice"
                          readOnly
                          checked={isPicked}
                          className="accent-[#001B6B] shrink-0"
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-slate-800">
                        <span className="font-bold">{model.hp ?? '?'} HP</span>
                        <span>
                          {trVal} TR · {model.capacityKw.toFixed(1)} kW
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9.5px] text-slate-500 truncate">
                        Pipe: Ø{model.nominalPipeGasMm ?? '—'}/{model.nominalPipeLiquidMm ?? '—'}mm ·{' '}
                        {model.electricalSpec}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#DDE2E9] border-t border-[#B8C2CC] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3 py-1 border border-[#94A3B8] rounded-[2px] bg-white text-slate-800 hover:bg-slate-100 font-medium shrink-0"
              >
                ← Back
              </button>
            )}
            <span className="text-[11px] text-slate-700 truncate">
              {selected && chosenOdu ? (
                <>
                  Ready to auto-place:{' '}
                  <strong className="text-[#001B6B] font-mono">
                    ODU-101 ({chosenOdu.modelNumber} · {chosenOdu.hp ?? '?'} HP ·{' '}
                    {(chosenOdu.capacityKw / 3.517).toFixed(2)} TR)
                  </strong>
                </>
              ) : selected ? (
                `Select a ${selected} ODU model above to continue.`
              ) : (
                'Choose Top Discharge or Side Discharge to continue.'
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1 border border-[#94A3B8] rounded-[2px] bg-white text-slate-800 hover:bg-slate-100 font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selected || !chosenOdu}
              onClick={() => {
                if (selected && chosenOdu) onNext(selected, chosenOdu);
              }}
              className={`px-4 py-1 rounded-[2px] font-semibold transition-colors ${
                selected && chosenOdu
                  ? 'bg-[#001B6B] hover:bg-[#0B2C52] text-white'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed border border-slate-400/50'
              }`}
            >
              Create &amp; Open Drawing →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 3. Open Existing Drawing Browser Modal (Search, Sort, Open, Edit, Rename, Duplicate, Delete, Import) */
type SortField =
  | 'updatedAt'
  | 'projectName'
  | 'customerName'
  | 'projectNumber'
  | 'dischargeType'
  | 'oduCount'
  | 'status';

export const OpenExistingProjectBrowserModal: React.FC<{
  isSignedIn: boolean;
  savedProjects: SavedProjectMeta[];
  loading: boolean;
  currentProjectId: string;
  onSignIn: () => void;
  onOpenProject: (projectKey: string) => void;
  onEditProjectDetails: (projectKey: string) => void;
  onRenameProject: (projectKey: string, newName: string) => Promise<void> | void;
  onDuplicateProject: (projectKey: string) => Promise<void> | void;
  onDeleteProject: (projectKey: string) => Promise<void> | void;
  onImportProject: (proj: VrfProject) => Promise<void> | void;
  onLoadTemplate: (kind: 'blank' | 'verified' | 'audit') => void;
  onClose: () => void;
}> = ({
  isSignedIn,
  savedProjects,
  loading,
  currentProjectId,
  onSignIn,
  onOpenProject,
  onEditProjectDetails,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProject,
  onLoadTemplate,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('updatedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'updatedAt' || field === 'oduCount' ? 'desc' : 'asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? savedProjects.filter(
          (p) =>
            p.projectName.toLowerCase().includes(q) ||
            (p.customerName || '').toLowerCase().includes(q) ||
            (p.projectNumber || '').toLowerCase().includes(q) ||
            p.projectKey.toLowerCase().includes(q)
        )
      : [...savedProjects];

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'updatedAt') {
        cmp = (new Date(a.updatedAt).getTime() || 0) - (new Date(b.updatedAt).getTime() || 0);
      } else if (sortField === 'oduCount') {
        cmp = (a.oduCount ?? 0) - (b.oduCount ?? 0);
      } else {
        const av = String(a[sortField] || '').toLowerCase();
        const bv = String(b[sortField] || '').toLowerCase();
        cmp = av.localeCompare(bv);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [savedProjects, searchQuery, sortField, sortDir]);

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as VrfProject;
      if (!parsed || !parsed.details || !Array.isArray(parsed.equipment) || !Array.isArray(parsed.systems)) {
        setImportError('Invalid VRF project JSON backup file.');
        return;
      }
      await onImportProject(parsed);
    } catch {
      setImportError('Failed to import selected project JSON file.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3">
      <div className="bg-[#ECEEF2] border border-[#64748B] rounded-[2px] shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden text-xs">
        {/* Title Bar */}
        <div className="px-3.5 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A]">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-amber-300" />
            <h3 className="text-[13px] font-bold">Open Existing Project</h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search, Sort & Import Toolbar */}
        <div className="px-4 py-2.5 bg-[#DDE2E9] border-b border-[#B8C2CC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Project Name, Customer Name, or Project Number..."
                className="w-full pl-8 pr-2.5 py-1 border border-[#94A3B8] rounded-[2px] bg-white text-slate-900"
              />
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-700">Sort:</span>
              <select
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SortField)}
                className="px-2 py-1 border border-[#94A3B8] rounded-[2px] bg-white text-slate-800"
              >
                <option value="updatedAt">Last Modified Date</option>
                <option value="projectName">Project Name</option>
                <option value="customerName">Customer Name</option>
                <option value="projectNumber">Project Number</option>
                <option value="dischargeType">ODU Discharge Type</option>
                <option value="oduCount">Number of ODUs</option>
                <option value="status">Project Status</option>
              </select>
              <button
                type="button"
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                className="px-2 py-1 border border-[#94A3B8] rounded-[2px] bg-white hover:bg-slate-50 inline-flex items-center gap-1"
                title="Toggle sort direction"
              >
                <ArrowUpDown className="w-3 h-3 text-[#001B6B]" />
                {sortDir.toUpperCase()}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1 bg-white hover:bg-slate-50 border border-[#94A3B8] rounded-[2px] font-semibold text-[#001B6B] inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Project (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleImportJson(e)}
              className="hidden"
            />

            {!isSignedIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-3 py-1 bg-[#001B6B] hover:bg-[#0B2C52] text-white rounded-[2px] font-semibold inline-flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-300" />
                Sign In for Cloud SQL
              </button>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {importError && (
            <div className="p-2.5 bg-red-50 border border-red-300 rounded-[2px] text-red-700 flex items-center justify-between">
              <span>{importError}</span>
              <button type="button" onClick={() => setImportError(null)}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Projects Table with All 7 Required Columns */}
          <div className="bg-white border border-[#B8C2CC] rounded-[2px] overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-slate-500">Loading saved projects...</div>
            ) : filteredAndSorted.length === 0 ? (
              <div className="p-8 text-center text-slate-600 space-y-2">
                <div className="font-semibold text-slate-800">
                  {searchQuery.trim()
                    ? 'No saved projects match your search query.'
                    : 'No saved projects found yet.'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Save an open drawing (`File → Save`), import a `.json` project file, or open a workspace template below.
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[11px] font-bold text-slate-700">
                      <th className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('projectName')}
                          className="inline-flex items-center gap-1 hover:text-[#001B6B]"
                        >
                          Project Name
                        </button>
                      </th>
                      <th className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('customerName')}
                          className="inline-flex items-center gap-1 hover:text-[#001B6B]"
                        >
                          Customer Name
                        </button>
                      </th>
                      <th className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('projectNumber')}
                          className="inline-flex items-center gap-1 hover:text-[#001B6B]"
                        >
                          Project Number
                        </button>
                      </th>
                      <th className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('dischargeType')}
                          className="inline-flex items-center gap-1 hover:text-[#001B6B]"
                        >
                          ODU Discharge Type
                        </button>
                      </th>
                      <th className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSort('oduCount')}
                          className="inline-flex items-center gap-1 hover:text-[#001B6B]"
                        >
                          Number of ODUs
                        </button>
                      </th>
                      <th className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('updatedAt')}
                          className="inline-flex items-center gap-1 hover:text-[#001B6B]"
                        >
                          Last Modified Date
                        </button>
                      </th>
                      <th className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('status')}
                          className="inline-flex items-center gap-1 hover:text-[#001B6B]"
                        >
                          Project Status
                        </button>
                      </th>
                      <th className="py-2 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAndSorted.map((p) => {
                      const isCurrent = p.projectKey === currentProjectId;
                      const isRenaming = renamingKey === p.projectKey;
                      const isDeleting = confirmDeleteKey === p.projectKey;
                      return (
                        <tr
                          key={p.projectKey}
                          onDoubleClick={() => {
                            if (!isRenaming) {
                              onOpenProject(p.projectKey);
                              onClose();
                            }
                          }}
                          className={`hover:bg-blue-50/40 ${
                            isCurrent ? 'bg-blue-50/60' : ''
                          }`}
                        >
                          <td className="py-2 px-3 min-w-[200px]">
                            {isRenaming ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  autoFocus
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && renameDraft.trim()) {
                                      void onRenameProject(p.projectKey, renameDraft.trim());
                                      setRenamingKey(null);
                                    } else if (e.key === 'Escape') {
                                      setRenamingKey(null);
                                    }
                                  }}
                                  className="px-2 py-0.5 border border-[#001B6B] rounded-[2px] bg-white w-full"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (renameDraft.trim()) {
                                      void onRenameProject(p.projectKey, renameDraft.trim());
                                    }
                                    setRenamingKey(null);
                                  }}
                                  className="p-1 bg-[#001B6B] text-white rounded-[2px]"
                                  title="Save Name"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingKey(null)}
                                  className="p-1 border border-slate-300 bg-white rounded-[2px]"
                                  title="Cancel"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <div>
                                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                  <span>{p.projectName}</span>
                                  {isCurrent && (
                                    <span className="px-1.5 py-0.2 bg-[#001B6B] text-white text-[9.5px] rounded-[2px]">
                                      ACTIVE
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10.5px] text-slate-500">
                                  {p.equipmentCount} equip · {p.pipeCount} pipes
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3 text-slate-700">
                            {p.customerName && p.customerName !== '—' ? p.customerName : '—'}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                            {p.projectNumber || '—'}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded-[2px] text-[10.5px] font-semibold border whitespace-nowrap ${
                                p.dischargeType === 'Side Discharge'
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : 'bg-blue-50 text-[#001B6B] border-blue-200'
                              }`}
                            >
                              {p.dischargeType}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center font-mono font-semibold text-slate-800">
                            {p.oduCount ?? 0}
                          </td>
                          <td className="py-2 px-3 text-slate-600 text-[11px] whitespace-nowrap">
                            {formatDateTimeDisplay(p.updatedAt)}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded-[2px] text-[10.5px] font-semibold border whitespace-nowrap ${
                                p.status === 'Verified (PASS)'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                  : p.status === 'Draft'
                                  ? 'bg-slate-100 text-slate-700 border-slate-300'
                                  : 'bg-amber-50 text-amber-800 border-amber-300'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenProject(p.projectKey);
                                  onClose();
                                }}
                                className="px-2.5 py-1 bg-[#001B6B] hover:bg-[#0B2C52] text-white rounded-[2px] text-[11px] font-semibold"
                              >
                                Open
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditProjectDetails(p.projectKey)}
                                className="px-2 py-1 border border-[#94A3B8] bg-white hover:bg-slate-50 text-slate-800 rounded-[2px] text-[11px] font-medium"
                                title="Edit Project & Customer Details"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingKey(p.projectKey);
                                  setRenameDraft(p.projectName);
                                }}
                                className="p-1 border border-[#94A3B8] bg-white hover:bg-slate-50 text-slate-700 rounded-[2px]"
                                title="Rename Project"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void onDuplicateProject(p.projectKey)}
                                className="p-1 border border-[#94A3B8] bg-white hover:bg-slate-50 text-slate-700 rounded-[2px]"
                                title="Duplicate Project"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              {isDeleting ? (
                                <div className="inline-flex items-center gap-1 bg-red-50 border border-red-300 px-1.5 py-0.5 rounded-[2px]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void onDeleteProject(p.projectKey);
                                      setConfirmDeleteKey(null);
                                    }}
                                    className="text-[10.5px] font-bold text-red-700 hover:underline"
                                  >
                                    Delete?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="text-[10.5px] text-slate-600 hover:underline"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(p.projectKey)}
                                  className="p-1 border border-red-200 bg-white hover:bg-red-50 text-red-700 rounded-[2px]"
                                  title="Delete Project"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Built-in Reference Templates */}
          <div className="bg-white border border-[#B8C2CC] rounded-[2px] p-3">
            <div className="font-bold text-[#001B6B] mb-2">Workspace Templates</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onLoadTemplate('blank');
                  onClose();
                }}
                className="p-2.5 border border-[#CBD5E1] rounded-[2px] hover:border-[#001B6B] hover:bg-blue-50/40 text-left bg-[#F8FAFC]"
              >
                <div className="font-semibold text-slate-900">Blank Manual SLD Project</div>
                <div className="text-[10.5px] text-slate-500 mt-0.5">
                  Empty CAD canvas for manual ODU, Refnet &amp; IDU placement
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadTemplate('verified');
                  onClose();
                }}
                className="p-2.5 border border-[#CBD5E1] rounded-[2px] hover:border-[#001B6B] hover:bg-blue-50/40 text-left bg-[#F8FAFC]"
              >
                <div className="font-semibold text-slate-900">100% Verified Reference</div>
                <div className="text-[10.5px] text-slate-500 mt-0.5">
                  40 HP Corporate Tower (13 IDUs, 13 Refnets, all 9 gates PASS)
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadTemplate('audit');
                  onClose();
                }}
                className="p-2.5 border border-[#CBD5E1] rounded-[2px] hover:border-[#001B6B] hover:bg-blue-50/40 text-left bg-[#F8FAFC]"
              >
                <div className="font-semibold text-slate-900">Audit Sample (Discrepancies)</div>
                <div className="text-[10.5px] text-slate-500 mt-0.5">
                  Includes Missing, Extra, Unconnected &amp; Duplicate ID test cases
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#DDE2E9] border-t border-[#B8C2CC] flex items-center justify-between">
          <span className="text-[11px] text-slate-600">
            Showing {filteredAndSorted.length} of {savedProjects.length} project(s) · Double-click row to restore editable drawing
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1 bg-white border border-[#94A3B8] hover:bg-slate-50 text-slate-800 rounded-[2px] font-medium"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

/* 4. Unsaved Changes Confirmation Modal for Close Current Drawing (Ctrl+L) */
export const CloseDrawingConfirmModal: React.FC<{
  projectName: string;
  onSaveAndClose: () => void;
  onDiscardAndClose: () => void;
  onCancel: () => void;
}> = ({ projectName, onSaveAndClose, onDiscardAndClose, onCancel }) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3">
      <div className="bg-[#ECEEF2] border border-[#64748B] rounded-[2px] shadow-2xl w-full max-w-md overflow-hidden text-xs">
        <div className="px-3.5 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A]">
          <h3 className="text-[13px] font-bold">Close Current Drawing</h3>
          <button type="button" onClick={onCancel} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-2 bg-white text-slate-800">
          <p className="font-semibold text-[#001B6B]">
            Save changes to &ldquo;{projectName || 'Untitled VRF Project'}&rdquo; before closing?
          </p>
          <p className="text-[11px] text-slate-600">
            There are unsaved edits in the current drawing. Closing returns you to the Blue Star VRF starting page.
          </p>
        </div>
        <div className="px-4 py-2.5 bg-[#DDE2E9] border-t border-[#B8C2CC] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1 bg-white border border-[#94A3B8] hover:bg-slate-50 text-slate-800 rounded-[2px] font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onDiscardAndClose}
            className="px-3.5 py-1 bg-white border border-red-300 hover:bg-red-50 text-red-700 rounded-[2px] font-medium"
          >
            Discard Changes
          </button>
          <button
            type="button"
            onClick={onSaveAndClose}
            className="px-3.5 py-1 bg-[#001B6B] hover:bg-[#0B2C52] text-white rounded-[2px] font-semibold"
          >
            Save &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};
