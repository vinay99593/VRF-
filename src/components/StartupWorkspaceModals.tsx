import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  Check,
  Copy,
  Database,
  FileCode2,
  FilePlus2,
  FolderOpen,
  History,
  Layers,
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

/* 1. Application Startup Screen (BLUE STAR VRF ENGINEERING SOFTWARE) */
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
  onLoadTemplate,
  onOpenStandardsDb,
  onOpenUserManual,
  onImportProjectFile,
}) => {
  const [selectedRecentKey, setSelectedRecentKey] = useState<string | null>(
    recentProjects[0]?.projectKey ?? null
  );
  const [focusSection, setFocusSection] = useState<'recent' | 'templates'>('recent');
  const [exitNotice, setExitNotice] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sortedRecent = useMemo(() => {
    return [...recentProjects].sort((a, b) => {
      const ta = new Date(a.lastOpenedAt || a.updatedAt).getTime() || 0;
      const tb = new Date(b.lastOpenedAt || b.updatedAt).getTime() || 0;
      return tb - ta;
    });
  }, [recentProjects]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      onImportProjectFile(parsed);
    } catch {
      setImportError('Could not read or parse the selected project file.');
    }
  };

  return (
    <div className="min-h-screen bg-[#CFD6DF] text-slate-900 flex flex-col select-none">
      {/* Top Desktop Engineering Software Title Bar */}
      <header className="bg-[#001B6B] text-white border-b border-[#00124A] px-3 h-10 flex items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-[2px] bg-white/15 border border-white/25 flex items-center justify-center font-bold text-[11px] text-amber-300 shrink-0">
            BS
          </div>
          <div className="truncate">
            <span className="text-[13px] font-bold tracking-wide text-white">
              BLUE STAR VRF ENGINEERING SOFTWARE
            </span>
            <span className="ml-2 text-[11px] text-amber-300 font-semibold">
              VRF VS ver 1.2
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenStandardsDb}
            className="px-2.5 py-1 text-[11px] font-medium border border-white/25 bg-white/10 hover:bg-white/20 text-white rounded-[2px] inline-flex items-center gap-1"
          >
            <Database className="w-3 h-3 text-sky-200" />
            <span className="hidden sm:inline">Technical Standards</span>
          </button>
          <button
            type="button"
            onClick={onOpenUserManual}
            className="px-2.5 py-1 text-[11px] font-medium border border-white/25 bg-white/10 hover:bg-white/20 text-white rounded-[2px] inline-flex items-center gap-1"
          >
            <BookOpen className="w-3 h-3 text-sky-200" />
            <span className="hidden sm:inline">User Manual</span>
          </button>
          {isSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              title={userLabel || 'Signed in'}
              className="px-2.5 py-1 text-[11px] font-medium border border-white/25 bg-white/10 hover:bg-white/20 text-white rounded-[2px] inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3 h-3 text-sky-200" />
              <span className="max-w-[130px] truncate">{userLabel || 'Sign Out'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-2.5 py-1 text-[11px] font-medium border border-amber-400/60 bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 rounded-[2px] inline-flex items-center gap-1.5"
            >
              <LogIn className="w-3 h-3 text-amber-300" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Secondary Classic Engineering Strip */}
      <div className="bg-[#DDE2E9] border-b border-[#94A3B8] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onNewProject}
            className="px-2.5 py-1 bg-[#001B6B] hover:bg-[#0B2C52] text-white font-semibold rounded-[2px] border border-[#00124A] inline-flex items-center gap-1.5"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New Project
          </button>
          <button
            type="button"
            onClick={onOpenExistingProjects}
            className="px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-900 font-medium rounded-[2px] border border-[#94A3B8] inline-flex items-center gap-1.5"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#001B6B]" />
            Open Existing Project
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-900 font-medium rounded-[2px] border border-[#94A3B8] inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5 text-[#001B6B]" />
            Import Project (.json)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
        </div>
        <div className="text-[11px] text-slate-700">
          Manual VRF Piping &amp; Equipment Design Workstation ·{' '}
          <span className="font-semibold text-[#001B6B]">
            {isSignedIn ? 'Cloud SQL Sync Active' : 'Local Repository Active'}
          </span>
        </div>
      </div>

      {/* Main Centered Desktop Application Window */}
      <main className="flex-1 flex items-center justify-center p-3 sm:p-5">
        <div className="w-full max-w-6xl bg-[#ECEEF2] border border-[#64748B] rounded-[2px] shadow-xl overflow-hidden flex flex-col">
          {/* Inner Window Caption */}
          <div className="bg-[#E2E6EC] border-b border-[#B8C2CC] px-3.5 py-2 flex items-center justify-between">
            <div className="text-xs font-bold text-[#001B6B] uppercase tracking-wider">
              Project Startup &amp; Drawing Selection Center
            </div>
            <div className="text-[11px] text-slate-600">
              {sortedRecent.length} saved project{sortedRecent.length === 1 ? '' : 's'}
            </div>
          </div>

          {exitNotice && (
            <div className="mx-4 mt-3 p-3 bg-amber-50 border border-amber-400 rounded-[2px] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-800">
              <span>
                Session workspace closed. Browser security keeps this window open — select{' '}
                <strong>New Project</strong> or <strong>Open Existing Project</strong> to continue working.
              </span>
              <button
                type="button"
                onClick={() => setExitNotice(false)}
                className="px-2.5 py-1 bg-white border border-[#94A3B8] rounded-[2px] font-medium hover:bg-slate-50"
              >
                Dismiss
              </button>
            </div>
          )}

          {importError && (
            <div className="mx-4 mt-3 p-2.5 bg-red-50 border border-red-300 rounded-[2px] flex items-center justify-between text-xs text-red-700">
              <span>{importError}</span>
              <button type="button" onClick={() => setImportError(null)}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Compact Desktop Action Column (5 Main Startup Options) */}
            <div className="lg:col-span-4 space-y-2">
              <div className="bg-white border border-[#B8C2CC] rounded-[2px] p-3 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1.5">
                  Start Options
                </div>

                <button
                  type="button"
                  onClick={onNewProject}
                  className="w-full px-3 py-2.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white border border-[#00124A] rounded-[2px] text-left flex items-center gap-3 transition-colors"
                >
                  <FilePlus2 className="w-5 h-5 text-amber-300 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">1. New Project</div>
                    <div className="text-[11px] text-sky-100">
                      Select Top / Side Discharge ODU &amp; enter Project Details
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenExistingProjects}
                  className="w-full px-3 py-2.5 bg-[#F8FAFC] hover:bg-blue-50 text-slate-900 border border-[#94A3B8] hover:border-[#001B6B] rounded-[2px] text-left flex items-center gap-3 transition-colors"
                >
                  <FolderOpen className="w-5 h-5 text-[#001B6B] shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-[#001B6B]">
                      2. Open Existing Project
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Browse, search, sort, edit, rename, duplicate or restore
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFocusSection('recent')}
                  className={`w-full px-3 py-2 rounded-[2px] text-left flex items-center gap-3 border transition-colors ${
                    focusSection === 'recent'
                      ? 'bg-blue-50 border-[#001B6B] text-[#001B6B]'
                      : 'bg-[#F8FAFC] border-[#CBD5E1] text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <History className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">3. Recent Projects</div>
                    <div className="text-[11px] text-slate-600">
                      Double-click a recent project on the right to resume
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFocusSection('templates')}
                  className={`w-full px-3 py-2 rounded-[2px] text-left flex items-center gap-3 border transition-colors ${
                    focusSection === 'templates'
                      ? 'bg-blue-50 border-[#001B6B] text-[#001B6B]'
                      : 'bg-[#F8FAFC] border-[#CBD5E1] text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">4. Project Templates</div>
                    <div className="text-[11px] text-slate-600">
                      Blank SLD sheet, 40 HP Verified Reference &amp; Audit Sample
                    </div>
                  </div>
                </button>

                <div className="pt-1 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setExitNotice(true)}
                    className="w-full px-3 py-2 bg-white hover:bg-red-50 text-slate-700 hover:text-red-700 border border-[#CBD5E1] hover:border-red-300 rounded-[2px] text-left flex items-center gap-3 transition-colors"
                  >
                    <Power className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold">5. Exit</div>
                      <div className="text-[10.5px] text-slate-500">
                        Close active drawing session
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Standards & Engineering Info Card */}
              <div className="bg-white border border-[#B8C2CC] rounded-[2px] p-3 text-[11px] text-slate-600 space-y-1">
                <div className="font-bold text-[#001B6B]">Manual CAD Engineering Workflow</div>
                <p>
                  All piping layouts, equipment tags, branch directions, elbow counts, refnets, and
                  annotations remain fully editable whenever reopened.
                </p>
              </div>
            </div>

            {/* Right Main Panels: Recent Projects & Project Templates */}
            <div className="lg:col-span-8 space-y-3 flex flex-col">
              {/* Recent Projects Table */}
              <div
                className={`bg-white border rounded-[2px] overflow-hidden flex flex-col ${
                  focusSection === 'recent'
                    ? 'border-[#001B6B] ring-1 ring-[#001B6B]/20'
                    : 'border-[#B8C2CC]'
                }`}
              >
                <div className="bg-[#DDE2E9] border-b border-[#B8C2CC] px-3 py-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#001B6B]">
                    <History className="w-3.5 h-3.5" />
                    Recent Projects
                    <span className="font-normal text-[11px] text-slate-600">
                      (Double-click a row to open editable drawing)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {selectedRecentKey && (
                      <button
                        type="button"
                        onClick={() => onOpenProjectByKey(selectedRecentKey)}
                        className="px-2.5 py-0.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white text-[11px] font-semibold rounded-[2px]"
                      >
                        Open Selected
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenExistingProjects}
                      className="px-2 py-0.5 bg-white hover:bg-slate-50 border border-[#94A3B8] text-[11px] font-medium rounded-[2px] text-slate-800"
                    >
                      View All...
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-[250px] overflow-y-auto">
                  {loadingProjects ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Loading saved projects...
                    </div>
                  ) : sortedRecent.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-600 space-y-2">
                      <div className="font-semibold text-slate-800">
                        No recent saved projects yet.
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Click <strong>1. New Project</strong> to configure ODU Discharge &amp; Customer
                        Details, or open a template below to start designing.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[11px] text-slate-700 font-semibold sticky top-0">
                          <th className="py-1.5 px-3">Project Name</th>
                          <th className="py-1.5 px-3">Customer Name</th>
                          <th className="py-1.5 px-3">Last Opened</th>
                          <th className="py-1.5 px-3">ODU Type</th>
                          <th className="py-1.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sortedRecent.slice(0, 8).map((p) => {
                          const isSelected = selectedRecentKey === p.projectKey;
                          return (
                            <tr
                              key={p.projectKey}
                              onClick={() => setSelectedRecentKey(p.projectKey)}
                              onDoubleClick={() => onOpenProjectByKey(p.projectKey)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#001B6B]/10 font-medium'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2 px-3">
                                <div className="font-semibold text-slate-900">{p.projectName}</div>
                                <div className="text-[10.5px] text-slate-500 font-mono">
                                  {p.projectNumber || p.projectKey}
                                </div>
                              </td>
                              <td className="py-2 px-3 text-slate-700">
                                {p.customerName && p.customerName !== '—' ? p.customerName : '—'}
                              </td>
                              <td className="py-2 px-3 text-slate-600 text-[11px] whitespace-nowrap">
                                {formatDateTimeDisplay(p.lastOpenedAt || p.updatedAt)}
                              </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`px-1.5 py-0.5 rounded-[2px] text-[10.5px] font-semibold border ${
                                    p.dischargeType === 'Side Discharge'
                                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                                      : 'bg-blue-50 text-[#001B6B] border-blue-200'
                                  }`}
                                >
                                  {p.dischargeType}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenProjectByKey(p.projectKey);
                                  }}
                                  className="px-2.5 py-1 bg-[#001B6B] hover:bg-[#0B2C52] text-white rounded-[2px] text-[11px] font-semibold"
                                >
                                  Open
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Project Templates Strip */}
              <div
                className={`bg-white border rounded-[2px] overflow-hidden ${
                  focusSection === 'templates'
                    ? 'border-[#001B6B] ring-1 ring-[#001B6B]/20'
                    : 'border-[#B8C2CC]'
                }`}
              >
                <div className="bg-[#DDE2E9] border-b border-[#B8C2CC] px-3 py-1.5 flex items-center justify-between text-xs font-bold text-[#001B6B]">
                  <span className="flex items-center gap-2">
                    <FileCode2 className="w-3.5 h-3.5" />
                    Project Templates
                  </span>
                  <span className="font-normal text-[11px] text-slate-600">
                    Quick-start engineering drawings
                  </span>
                </div>
                <div className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onLoadTemplate('blank')}
                    className="p-3 border border-[#CBD5E1] hover:border-[#001B6B] hover:bg-blue-50/40 rounded-[2px] text-left bg-[#F8FAFC]"
                  >
                    <div className="font-bold text-[#001B6B]">Blank Manual SLD</div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      Empty CAD workspace for manual equipment &amp; pipe placement
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadTemplate('verified')}
                    className="p-3 border border-[#CBD5E1] hover:border-[#001B6B] hover:bg-blue-50/40 rounded-[2px] text-left bg-[#F8FAFC]"
                  >
                    <div className="font-bold text-[#001B6B]">Verified 40 HP Reference</div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      Corporate Tower 13 IDUs + 13 Refnets (All 9 engineering checks PASS)
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadTemplate('audit')}
                    className="p-3 border border-[#CBD5E1] hover:border-[#001B6B] hover:bg-blue-50/40 rounded-[2px] text-left bg-[#F8FAFC]"
                  >
                    <div className="font-bold text-[#001B6B]">Multi-System Audit Sample</div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      2 VRF systems with missing, unconnected &amp; duplicate audit scenarios
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Window Status Bar */}
          <div className="bg-[#DDE2E9] border-t border-[#B8C2CC] px-3.5 py-1.5 flex flex-wrap items-center justify-between text-[11px] text-slate-700">
            <span>Blue Star VRF VS ver 1.2 · Manual CAD Engineering Edition</span>
            <span>
              Storage:{' '}
              <strong>
                {isSignedIn
                  ? 'PostgreSQL Cloud SQL + Local Sync'
                  : 'Browser Project Store (Sign In for Cloud Sync)'}
              </strong>
            </span>
          </div>
        </div>
      </main>
    </div>
  );
};

/* 2. New Project Window 1 — ODU Discharge Selection (NO Pre-Selected Default!) */
export const NewProjectOduSelectionModal: React.FC<{
  catalog: CatalogItem[];
  initialSelection?: 'Top Discharge' | 'Side Discharge' | null;
  onNext: (dischargeType: 'Top Discharge' | 'Side Discharge') => void;
  onClose: () => void;
}> = ({ catalog, initialSelection = null, onNext, onClose }) => {
  const [selected, setSelected] = useState<'Top Discharge' | 'Side Discharge' | null>(
    initialSelection
  );

  const topModels = useMemo(
    () =>
      catalog.filter(
        (c) =>
          c.category === 'OUTDOOR_UNIT' &&
          (c.dischargeCompatibility || c.dischargeType) !== 'Side Discharge'
      ),
    [catalog]
  );

  const sideModels = useMemo(
    () =>
      catalog.filter(
        (c) =>
          c.category === 'OUTDOOR_UNIT' &&
          (c.dischargeCompatibility || c.dischargeType) === 'Side Discharge'
      ),
    [catalog]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3">
      <div className="bg-[#ECEEF2] border border-[#64748B] rounded-[2px] shadow-2xl w-full max-w-3xl overflow-hidden text-xs">
        <div className="px-3.5 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A]">
          <div>
            <h3 className="text-[13px] font-bold tracking-tight">
              New Project — Outdoor Unit Discharge Selection
            </h3>
            <p className="text-[11px] text-sky-100">
              Select the Outdoor Unit discharge configuration before entering Project and Customer Details.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="px-3 py-2 bg-white border border-[#B8C2CC] rounded-[2px] text-slate-700 font-medium">
            Choose <strong>TOP DISCHARGE</strong> or <strong>SIDE DISCHARGE</strong> to load the
            compatible Blue Star VRF outdoor models and piping parameters:
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* OPTION 1: TOP DISCHARGE */}
            <button
              type="button"
              onClick={() => setSelected('Top Discharge')}
              className={`p-4 rounded-[2px] border-2 text-left transition-all flex flex-col justify-between gap-3 ${
                selected === 'Top Discharge'
                  ? 'border-[#001B6B] bg-white ring-2 ring-[#001B6B]/20 shadow-md'
                  : 'border-[#B8C2CC] bg-white hover:border-[#0052A5]'
              }`}
            >
              <div className="space-y-3">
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

                <div className="py-3 px-4 bg-[#F8FAFC] border border-slate-200 rounded-[2px] flex flex-col items-center justify-center gap-2">
                  <TopDischargeOduIcon size={76} />
                  <div className="text-sm font-bold tracking-wide text-[#001B6B]">
                    TOP DISCHARGE
                  </div>
                  <div className="text-[11px] text-slate-600 text-center">
                    Blue Star VRF V Plus / VRF IV Modular Top-Throw Series
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
                <strong>{topModels.length} Available Models:</strong>{' '}
                <span className="font-mono">
                  {topModels.slice(0, 5).map((m) => m.modelNumber).join(', ')}
                  {topModels.length > 5 ? ` +${topModels.length - 5} more` : ''}
                </span>
              </div>
            </button>

            {/* OPTION 2: SIDE DISCHARGE */}
            <button
              type="button"
              onClick={() => setSelected('Side Discharge')}
              className={`p-4 rounded-[2px] border-2 text-left transition-all flex flex-col justify-between gap-3 ${
                selected === 'Side Discharge'
                  ? 'border-[#001B6B] bg-white ring-2 ring-[#001B6B]/20 shadow-md'
                  : 'border-[#B8C2CC] bg-white hover:border-[#0052A5]'
              }`}
            >
              <div className="space-y-3">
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

                <div className="py-3 px-4 bg-[#F8FAFC] border border-slate-200 rounded-[2px] flex flex-col items-center justify-center gap-2">
                  <SideDischargeOduIcon size={76} />
                  <div className="text-sm font-bold tracking-wide text-[#001B6B]">
                    SIDE DISCHARGE
                  </div>
                  <div className="text-[11px] text-slate-600 text-center">
                    Blue Star VRF V S Compact Horizontal-Throw Series
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
                <strong>{sideModels.length} Available Models:</strong>{' '}
                <span className="font-mono">
                  {sideModels.slice(0, 5).map((m) => m.modelNumber).join(', ')}
                  {sideModels.length > 5 ? ` +${sideModels.length - 5} more` : ''}
                </span>
              </div>
            </button>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-[#DDE2E9] border-t border-[#B8C2CC] flex items-center justify-between gap-2">
          <div className="text-[11px] text-slate-600">
            {selected ? (
              <>
                Selected: <strong className="text-[#001B6B]">{selected}</strong>
              </>
            ) : (
              'Select an Outdoor Unit option above to enable Next.'
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1 border border-[#94A3B8] rounded-[2px] bg-white text-slate-800 hover:bg-slate-100 font-medium"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!selected}
              onClick={() => {
                if (selected) onNext(selected);
              }}
              className={`px-4 py-1 rounded-[2px] font-semibold transition-colors ${
                selected
                  ? 'bg-[#001B6B] hover:bg-[#0B2C52] text-white'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed border border-slate-400/50'
              }`}
            >
              Next →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 3. Open Existing Project Browser Modal (Search, Sort, Open, Edit, Rename, Duplicate, Delete, Import) */
type SortField =
  | 'updatedAt'
  | 'projectName'
  | 'customerName'
  | 'projectNumber'
  | 'dischargeType'
  | 'systemCount'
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
      setSortDir(field === 'updatedAt' || field === 'systemCount' ? 'desc' : 'asc');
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
      } else if (sortField === 'systemCount') {
        cmp = a.systemCount - b.systemCount;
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
                <option value="systemCount">VRF Systems</option>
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
                          onClick={() => toggleSort('systemCount')}
                          className="inline-flex items-center gap-1 hover:text-[#001B6B]"
                        >
                          VRF Systems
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
                            {p.systemCount}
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
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
