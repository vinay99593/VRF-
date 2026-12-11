import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  ChevronDown,
  FileDown,
  FolderOpen,
  Layers,
  LogIn,
  LogOut,
  Package,
  Printer,
  RefreshCw,
  Save,
  Settings,
  Wrench,
} from 'lucide-react';
import { AccuracyDashboard } from './components/AccuracyDashboard';
import { CapacityAndPipingView } from './components/CapacityAndPipingView';
import {
  CapacitySelectionModal,
  type CapacitySelectionApplyPayload,
} from './components/CapacitySelectionModal';
import { EngineeringReportView } from './components/EngineeringReportView';
import { EquipmentDesigner } from './components/EquipmentDesigner';
import { EquipmentScheduleTable } from './components/EquipmentScheduleTable';
import {
  BackupRestoreModal,
  CloudProjectsModal,
  DischargeSelectionModal,
  DrawingExportSettingsModal,
  EquipmentLibraryModal,
  FinalQuantitySummaryModal,
  NewProjectWizardModal,
  OutputReportModal,
  type OutputReportType,
  PrintDrawingModal,
  ProjectDetailsModal,
  type SavedProjectMeta,
  SymbolLibraryModal,
  UomSettingsModal,
  UserManualModal,
} from './components/Modals';
import { TechnicalStandardsModal } from './components/TechnicalStandardsModal';
import {
  DEFAULT_TECHNICAL_STANDARDS,
  VRF_CATALOG,
  findCatalogModel,
  isCatalogItemCompatibleWithDischarge,
} from './data/catalog';
import {
  createAuditSampleProject,
  createBlankProject,
  createVerifiedReferenceProject,
} from './data/sampleProjects';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import {
  CatalogItem,
  DetectedIssue,
  DrawingAnnotation,
  EquipmentItem,
  EquipmentScheduleRow,
  PipingActuals,
  ProjectDetails,
  RefrigerantPipe,
  TechnicalStandardTableKey,
  TechnicalStandardsBundle,
  VrfProject,
} from './types/vrf';
import {
  recalculateProjectEngineering,
  runProjectVerification,
} from './utils/verificationEngine';

const STORAGE_KEY = 'vrf_vs_manual_cad_v3';

type ActiveTab = 'designer' | 'dashboard' | 'schedule' | 'capacity' | 'report';

function generateUniqueEquipmentId(
  prefix: string,
  existingItems: EquipmentItem[]
): string {
  const existingTags = new Set(
    existingItems.map((i) => i.equipmentId.trim().toUpperCase())
  );
  let num = existingItems.length + 101;
  while (existingTags.has(`${prefix}-${num}`)) {
    num += 1;
  }
  return `${prefix}-${num}`;
}

export default function App() {
  const [project, setProject] = useState<VrfProject>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as VrfProject;
        if (parsed && Array.isArray(parsed.equipment) && Array.isArray(parsed.systems)) {
          return {
            ...parsed,
            pipes: Array.isArray(parsed.pipes) ? parsed.pipes : [],
            annotations: Array.isArray(parsed.annotations) ? parsed.annotations : [],
            drawingSettings: parsed.drawingSettings || createBlankProject().drawingSettings,
          };
        }
      }
    } catch {
      // Fallback to clean blank manual CAD project
    }
    return createBlankProject();
  });

  // Undo / Redo history stacks
  const [pastHistory, setPastHistory] = useState<VrfProject[]>([]);
  const [futureHistory, setFutureHistory] = useState<VrfProject[]>([]);

  // Auth & Cloud SQL states
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [catalog, setCatalog] = useState<CatalogItem[]>(VRF_CATALOG);
  const [standards, setStandards] = useState<TechnicalStandardsBundle>(
    DEFAULT_TECHNICAL_STANDARDS
  );
  const [savedProjects, setSavedProjects] = useState<SavedProjectMeta[]>([]);
  const [loadingCloudProjects, setLoadingCloudProjects] = useState(false);

  // Navigation & UI states
  const [activeTab, setActiveTab] = useState<ActiveTab>('designer');
  const [designerSubView, setDesignerSubView] = useState<'sld' | 'floor'>('sld');
  const [selectedSystemId, setSelectedSystemId] = useState<string>('SYS-1');
  const [highlightedRecordId, setHighlightedRecordId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Menus & Modals
  const [openMenu, setOpenMenu] = useState<
    'file' | 'project' | 'drawing' | 'products' | 'settings' | 'utilities' | 'output' | null
  >(null);
  const [showUomModal, setShowUomModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showNewProjectWizard, setShowNewProjectWizard] = useState(false);
  const [showDischargeModal, setShowDischargeModal] = useState(false);
  const [showCapacitySelectionModal, setShowCapacitySelectionModal] = useState(false);
  const [showTechnicalStandardsModal, setShowTechnicalStandardsModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showFinalExportModal, setShowFinalExportModal] = useState(false);
  const [showOpenProjectsModal, setShowOpenProjectsModal] = useState(false);
  const [showEquipmentLibraryModal, setShowEquipmentLibraryModal] = useState(false);
  const [showSymbolLibraryModal, setShowSymbolLibraryModal] = useState(false);
  const [showDrawingSettingsModal, setShowDrawingSettingsModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showUserManualModal, setShowUserManualModal] = useState(false);
  const [outputReportType, setOutputReportType] = useState<OutputReportType | null>(null);

  const menuContainerRef = useRef<HTMLDivElement>(null);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Derived real-time verification & counts
  const summary = useMemo(() => runProjectVerification(project), [project]);

  // Persist local cache
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore quota exceeded
    }
  }, [project]);

  const refreshCloudProjects = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingCloudProjects(true);
    try {
      const res = await authFetch('/api/projects');
      if (res.ok) {
        const data = (await res.json()) as { projects: SavedProjectMeta[] };
        setSavedProjects(data.projects || []);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoadingCloudProjects(false);
    }
  }, []);

  const refreshStandards = useCallback(async () => {
    try {
      const res = await fetch('/api/standards');
      if (res.ok) {
        const data = (await res.json()) as { standards?: TechnicalStandardsBundle };
        if (data.standards) {
          setStandards(data.standards);
        }
      }
    } catch {
      // Keep bundled verified Blue Star defaults if offline
    }
  }, []);

  // Load Blue Star Technical Standards Database on mount (public read-only for all users)
  useEffect(() => {
    void refreshStandards();
  }, [refreshStandards]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const meRes = await authFetch('/api/me');
          if (meRes.ok) {
            const meData = (await meRes.json()) as { isAdmin?: boolean };
            setIsAdmin(Boolean(meData?.isAdmin));
          } else {
            setIsAdmin(false);
          }
          const catRes = await authFetch('/api/catalog');
          if (catRes.ok) {
            const catData = (await catRes.json()) as { items: CatalogItem[] };
            if (Array.isArray(catData.items) && catData.items.length > 0) {
              setCatalog(catData.items);
            }
          }
          await refreshStandards();
          await refreshCloudProjects();
        } catch {
          // Keep local workspace available
        }
      } else {
        setIsAdmin(false);
        setSavedProjects([]);
      }
    });
    return () => unsub();
  }, [refreshCloudProjects, refreshStandards]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Project mutation with Undo/Redo snapshot
  const updateProject = useCallback(
    (updater: (prev: VrfProject) => VrfProject, recordHistory = true) => {
      setProject((prev) => {
        const nextCore = updater(prev);
        if (nextCore === prev) return prev;
        if (recordHistory) {
          setPastHistory((h) => [...h.slice(-24), prev]);
          setFutureHistory([]);
        }
        return {
          ...nextCore,
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPastHistory((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setProject((current) => {
        setFutureHistory((f) => [current, ...f.slice(0, 24)]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFutureHistory((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setProject((current) => {
        setPastHistory((p) => [...p.slice(-24), current]);
        return next;
      });
      return future.slice(1);
    });
  }, []);

  const saveProjectToCloud = useCallback(
    async (targetProject: VrfProject = project, silent = false) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(targetProject));
      } catch {
        // Ignore
      }
      if (!auth.currentUser) {
        if (!silent) {
          notify('Saved locally. Sign in with Google to sync to Cloud workspace.');
        }
        return;
      }
      try {
        const res = await authFetch('/api/projects', {
          method: 'POST',
          body: JSON.stringify({
            project: targetProject,
            summary: runProjectVerification(targetProject),
          }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          if (!silent) notify(err.error || 'Could not save project to Cloud.');
          return;
        }
        await refreshCloudProjects();
        if (!silent) notify(`Saved "${targetProject.details.projectName}" to Cloud workspace.`);
      } catch {
        if (!silent) notify('Network error while saving project.');
      }
    },
    [notify, project, refreshCloudProjects]
  );

  // Debounced auto-save to Cloud SQL when signed in
  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      void saveProjectToCloud(project, true);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [project, user, saveProjectToCloud]);

  // Global Save / Open shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveProjectToCloud(project, false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setShowOpenProjectsModal(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, saveProjectToCloud]);

  const handleRecordExport = useCallback(
    async (fileName: string, fileType: string, byteSize: number) => {
      notify(`Exported ${fileName}`);
      if (!auth.currentUser) return;
      try {
        await authFetch(`/api/projects/${encodeURIComponent(project.id)}/files`, {
          method: 'POST',
          body: JSON.stringify({ fileName, fileType, byteSize }),
        });
      } catch {
        // Non-blocking audit log
      }
    },
    [notify, project.id]
  );

  // Place or Add Equipment on CAD Canvas or Inventory (with TR, Location & Meters)
  const handlePlaceEquipmentAt = (
    modelNumber: string,
    typeName: string,
    systemId: string,
    floor: string,
    room: string,
    x: number,
    y: number,
    view: 'sld' | 'floor',
    options?: {
      capacityKwOverride?: number;
      roomNumber?: string;
      pipeLengthM?: number;
      elevationM?: number;
      connectFromEquipmentId?: string;
    }
  ) => {
    const cat =
      findCatalogModel(modelNumber, catalog) ||
      catalog.find((c) => c.type === typeName) ||
      catalog[0];
    if (!cat) return;

    const prefix =
      cat.category === 'OUTDOOR_UNIT'
        ? 'ODU'
        : cat.category === 'REFRIGERANT_ACCESSORY'
        ? 'REF'
        : cat.category === 'OTHER_EQUIPMENT'
        ? 'OTH'
        : 'IDU';

    const effectiveCapacityKw =
      options?.capacityKwOverride !== undefined && Number.isFinite(options.capacityKwOverride)
        ? Number(options.capacityKwOverride.toFixed(2))
        : cat.capacityKw;
    const effectivePipeLengthM =
      options?.pipeLengthM !== undefined && Number.isFinite(options.pipeLengthM)
        ? Math.max(0, Number(options.pipeLengthM))
        : undefined;
    const effectiveElevationM =
      options?.elevationM !== undefined && Number.isFinite(options.elevationM)
        ? Number(options.elevationM)
        : 0;

    updateProject((prev) => {
      const newEqId = generateUniqueEquipmentId(prefix, prev.equipment);
      const upstreamExists =
        options?.connectFromEquipmentId &&
        prev.equipment.some(
          (eq) => eq.systemId === systemId && eq.equipmentId === options.connectFromEquipmentId
        );

      const newItem: EquipmentItem = {
        recordId: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        equipmentId: newEqId,
        category: cat.category,
        type: cat.type,
        modelNumber: cat.modelNumber,
        manufacturer: cat.manufacturer,
        capacityKw: effectiveCapacityKw,
        heatingCapacityKw: cat.heatingCapacityKw,
        hp: cat.hp,
        floor: floor.trim() || 'Floor 1',
        room: room.trim() || 'Zone A',
        roomNumber: options?.roomNumber?.trim() || undefined,
        systemId,
        rotationDeg: 0,
        inDesign: true,
        inSld: true,
        inFloorLayout: true,
        connected: cat.category === 'OUTDOOR_UNIT' || Boolean(upstreamExists),
        parentId: upstreamExists ? options?.connectFromEquipmentId : undefined,
        sldX: view === 'sld' ? x : Math.max(80, x),
        sldY: view === 'sld' ? y : Math.max(80, y),
        floorX: view === 'floor' ? x : Math.max(80, x),
        floorY: view === 'floor' ? y : Math.max(80, y),
        pipeLengthM: effectivePipeLengthM,
        elevationM: effectiveElevationM,
      };

      setHighlightedRecordId(newItem.recordId);

      // Update matching requirement so newly placed manual equipment stays synchronized in Schedule
      const existingReqIdx = prev.requirements.findIndex(
        (r) =>
          r.systemId === systemId &&
          r.preferredModel === cat.modelNumber &&
          r.floor === newItem.floor &&
          r.room === newItem.room
      );
      const nextReqs =
        existingReqIdx >= 0
          ? prev.requirements.map((r, idx) =>
              idx === existingReqIdx ? { ...r, requiredQty: r.requiredQty + 1 } : r
            )
          : [
              ...prev.requirements,
              {
                id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                category: cat.category,
                type: cat.type,
                preferredModel: cat.modelNumber,
                requiredCapacityKw: effectiveCapacityKw,
                floor: newItem.floor,
                room: newItem.room,
                systemId,
                requiredQty: 1,
              },
            ];

      let nextPipes = prev.pipes;
      if (upstreamExists && options?.connectFromEquipmentId) {
        const pipeLen = effectivePipeLengthM !== undefined && effectivePipeLengthM > 0 ? effectivePipeLengthM : 12.0;
        nextPipes = [
          ...prev.pipes,
          {
            pipeId: `PIPE-${String(prev.pipes.length + 1).padStart(3, '0')}`,
            systemId,
            pipeType: cat.category === 'OUTDOOR_UNIT' ? 'Oil Equalising' : 'Liquid',
            fromEquipmentId: options.connectFromEquipmentId,
            toEquipmentId: newEqId,
            diameterMm: cat.nominalPipeLiquidMm ?? (effectiveCapacityKw <= 5.6 ? 6.4 : 9.5),
            gasDiameterMm: cat.nominalPipeGasMm ?? (effectiveCapacityKw <= 5.6 ? 12.7 : 15.9),
            lengthM: pipeLen,
            lengthSource: 'manual',
            elevationM: effectiveElevationM,
            insulationSpec: '19mm Nitrile Rubber',
            waypoints: [],
          },
        ];
      }

      const nextProj: VrfProject = {
        ...prev,
        equipment: [...prev.equipment, newItem],
        pipes: nextPipes,
        requirements: nextReqs,
      };
      return recalculateProjectEngineering(
        nextProj,
        systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });

    const trDisp = effectiveCapacityKw > 0 ? ` · ${(effectiveCapacityKw / 3.517).toFixed(2)} TR` : '';
    const mDisp = effectivePipeLengthM !== undefined ? ` · ${effectivePipeLengthM}m` : '';
    notify(`Placed ${cat.modelNumber}${trDisp} at ${floor.trim() || 'Floor 1'} / ${room.trim() || 'Zone A'}${mDisp}.`);
  };

  const handleUpdateEquipment = (recordId: string, patch: Partial<EquipmentItem>) => {
    updateProject((prev) => {
      const target = prev.equipment.find((e) => e.recordId === recordId);
      if (!target) return prev;
      const nextEq = prev.equipment.map((e) =>
        e.recordId === recordId ? { ...e, ...patch } : e
      );
      // If modelNumber changed, sync requirement preferredModel if matched
      const nextReqs =
        patch.modelNumber && patch.modelNumber !== target.modelNumber
          ? prev.requirements.map((r) =>
              r.systemId === target.systemId &&
              r.preferredModel === target.modelNumber &&
              r.floor === target.floor &&
              r.room === target.room
                ? {
                    ...r,
                    preferredModel: patch.modelNumber!,
                    requiredCapacityKw: patch.capacityKw ?? r.requiredCapacityKw,
                  }
                : r
            )
          : prev.requirements;

      return recalculateProjectEngineering(
        { ...prev, equipment: nextEq, requirements: nextReqs },
        target.systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
  };

  const handleCopyEquipment = (recordId: string) => {
    updateProject((prev) => {
      const source = prev.equipment.find((e) => e.recordId === recordId);
      if (!source) return prev;
      const prefix = source.equipmentId.split('-')[0] || 'EQ';
      const newEqId = generateUniqueEquipmentId(prefix, prev.equipment);
      const clone: EquipmentItem = {
        ...source,
        recordId: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        equipmentId: newEqId,
        connected: source.category === 'OUTDOOR_UNIT',
        parentId: undefined,
        sldX: source.sldX + 45,
        sldY: source.sldY + 40,
        floorX: source.floorX + 45,
        floorY: source.floorY + 35,
      };

      const nextReqs = prev.requirements.map((r) =>
        r.systemId === source.systemId &&
        r.preferredModel === source.modelNumber &&
        r.floor === source.floor &&
        r.room === source.room
          ? { ...r, requiredQty: r.requiredQty + 1 }
          : r
      );

      setHighlightedRecordId(clone.recordId);
      notify(`Copied ${source.equipmentId} as new unique ID ${newEqId}.`);
      return recalculateProjectEngineering(
        {
          ...prev,
          equipment: [...prev.equipment, clone],
          requirements: nextReqs,
        },
        source.systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
  };

  const handleMoveEquipmentSystem = (recordId: string, targetSystemId: string) => {
    updateProject((prev) => {
      const source = prev.equipment.find((e) => e.recordId === recordId);
      if (!source || source.systemId === targetSystemId) return prev;

      const targetParent = prev.equipment.find(
        (e) =>
          e.systemId === targetSystemId &&
          (e.category === 'REFRIGERANT_ACCESSORY' || e.category === 'OUTDOOR_UNIT')
      );

      const nextEquipment = prev.equipment.map((e) =>
        e.recordId === recordId
          ? {
              ...e,
              systemId: targetSystemId,
              parentId: targetParent?.equipmentId,
            }
          : e
      );

      const nextPipes = prev.pipes.filter(
        (p) =>
          !(
            p.systemId === source.systemId &&
            (p.fromEquipmentId === source.equipmentId || p.toEquipmentId === source.equipmentId)
          )
      );

      let movedReq = false;
      const nextReqs = prev.requirements.map((r) => {
        if (
          !movedReq &&
          r.systemId === source.systemId &&
          r.preferredModel === source.modelNumber &&
          r.floor === source.floor &&
          r.room === source.room &&
          r.requiredQty > 0
        ) {
          movedReq = true;
          return { ...r, systemId: targetSystemId };
        }
        return r;
      });

      const sysNum = prev.systems.find((s) => s.id === targetSystemId)?.systemNumber;
      notify(`Moved ${source.equipmentId} to System ${sysNum} (total count unchanged).`);

      return recalculateProjectEngineering(
        {
          ...prev,
          equipment: nextEquipment,
          pipes: nextPipes,
          requirements: nextReqs,
        },
        'ALL',
        catalog,
        standards.firstBranchIduPiping
      );
    });
  };

  const handleDeleteEquipment = (recordId: string) => {
    updateProject((prev) => {
      const target = prev.equipment.find((e) => e.recordId === recordId);
      if (!target) return prev;
      notify(`Deleted equipment record ${target.equipmentId}.`);
      const nextEq = prev.equipment.filter((e) => e.recordId !== recordId);
      const nextPipes = prev.pipes.filter(
        (p) =>
          !(
            p.systemId === target.systemId &&
            (p.fromEquipmentId === target.equipmentId || p.toEquipmentId === target.equipmentId)
          )
      );
      let nextReqs = prev.requirements;
      if (prev.id !== 'proj-verified-ref' && prev.id !== 'proj-audit-demo') {
        let decremented = false;
        nextReqs = prev.requirements
          .map((r) => {
            if (
              !decremented &&
              r.systemId === target.systemId &&
              r.preferredModel === target.modelNumber &&
              r.floor === target.floor &&
              r.room === target.room
            ) {
              decremented = true;
              return { ...r, requiredQty: r.requiredQty - 1 };
            }
            return r;
          })
          .filter((r) => r.requiredQty > 0);
      }
      return recalculateProjectEngineering(
        { ...prev, equipment: nextEq, pipes: nextPipes, requirements: nextReqs },
        target.systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
    if (highlightedRecordId === recordId) {
      setHighlightedRecordId(null);
    }
  };

  const handleCopyMultipleEquipment = (recordIds: string[]) => {
    if (recordIds.length === 0) return;
    updateProject((prev) => {
      const running = [...prev.equipment];
      const clones: EquipmentItem[] = [];
      let nextReqs = [...prev.requirements];

      for (const id of recordIds) {
        const source = running.find((e) => e.recordId === id);
        if (!source) continue;
        const prefix = source.equipmentId.split('-')[0] || 'EQ';
        const newEqId = generateUniqueEquipmentId(prefix, running);
        const clone: EquipmentItem = {
          ...source,
          recordId: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          equipmentId: newEqId,
          connected: source.category === 'OUTDOOR_UNIT',
          parentId: undefined,
          sldX: source.sldX + 40,
          sldY: source.sldY + 35,
          floorX: source.floorX + 40,
          floorY: source.floorY + 35,
        };
        running.push(clone);
        clones.push(clone);
        nextReqs = nextReqs.map((r) =>
          r.systemId === source.systemId &&
          r.preferredModel === source.modelNumber &&
          r.floor === source.floor &&
          r.room === source.room
            ? { ...r, requiredQty: r.requiredQty + 1 }
            : r
        );
      }
      if (clones.length > 0) {
        setHighlightedRecordId(clones[0].recordId);
        notify(`Copied ${clones.length} equipment item(s) with unique IDs.`);
      }
      return recalculateProjectEngineering(
        { ...prev, equipment: running, requirements: nextReqs },
        'ALL',
        catalog,
        standards.firstBranchIduPiping
      );
    });
  };

  const handleDeleteMultipleEquipment = (recordIds: string[]) => {
    if (recordIds.length === 0) return;
    const idSet = new Set(recordIds);
    updateProject((prev) => {
      const targets = prev.equipment.filter((e) => idSet.has(e.recordId));
      if (targets.length === 0) return prev;
      const removedPairs = new Set(targets.map((t) => `${t.systemId}::${t.equipmentId}`));
      const nextEq = prev.equipment.filter((e) => !idSet.has(e.recordId));
      const nextPipes = prev.pipes.filter(
        (p) =>
          !removedPairs.has(`${p.systemId}::${p.fromEquipmentId}`) &&
          !removedPairs.has(`${p.systemId}::${p.toEquipmentId}`)
      );
      let nextReqs = [...prev.requirements];
      if (prev.id !== 'proj-verified-ref' && prev.id !== 'proj-audit-demo') {
        for (const t of targets) {
          let decremented = false;
          nextReqs = nextReqs
            .map((r) => {
              if (
                !decremented &&
                r.systemId === t.systemId &&
                r.preferredModel === t.modelNumber &&
                r.floor === t.floor &&
                r.room === t.room
              ) {
                decremented = true;
                return { ...r, requiredQty: r.requiredQty - 1 };
              }
              return r;
            })
            .filter((r) => r.requiredQty > 0);
        }
      }
      notify(`Deleted ${targets.length} selected equipment item(s).`);
      return recalculateProjectEngineering(
        { ...prev, equipment: nextEq, pipes: nextPipes, requirements: nextReqs },
        'ALL',
        catalog,
        standards.firstBranchIduPiping
      );
    });
    if (highlightedRecordId && idSet.has(highlightedRecordId)) {
      setHighlightedRecordId(null);
    }
  };

  const handleAddPipe = (pipe: RefrigerantPipe) => {
    updateProject((prev) => {
      const nextEq = prev.equipment.map((e) =>
        e.systemId === pipe.systemId && e.equipmentId === pipe.toEquipmentId
          ? { ...e, connected: true, parentId: pipe.fromEquipmentId, pipeLengthM: pipe.lengthM }
          : e
      );
      const nextProj: VrfProject = {
        ...prev,
        equipment: nextEq,
        pipes: [...prev.pipes, pipe],
      };
      return recalculateProjectEngineering(
        nextProj,
        pipe.systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
    notify(`Connected ${pipe.fromEquipmentId} → ${pipe.toEquipmentId} (${pipe.lengthM.toFixed(1)} m).`);
  };

  const handleUpdatePipe = (pipeId: string, patch: Partial<RefrigerantPipe>) => {
    updateProject((prev) => {
      const target = prev.pipes.find((p) => p.pipeId === pipeId);
      if (!target) return prev;
      const nextPipes = prev.pipes.map((p) =>
        p.pipeId === pipeId ? { ...p, ...patch } : p
      );
      const nextEq =
        patch.lengthM !== undefined
          ? prev.equipment.map((e) =>
              e.systemId === target.systemId && e.equipmentId === target.toEquipmentId
                ? { ...e, pipeLengthM: patch.lengthM }
                : e
            )
          : prev.equipment;
      return recalculateProjectEngineering(
        { ...prev, equipment: nextEq, pipes: nextPipes },
        target.systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
  };

  const handleDeletePipe = (pipeId: string) => {
    updateProject((prev) => {
      const target = prev.pipes.find((p) => p.pipeId === pipeId);
      if (!target) return prev;
      const nextPipes = prev.pipes.filter((p) => p.pipeId !== pipeId);
      const stillHasIncoming = nextPipes.some(
        (p) => p.systemId === target.systemId && p.toEquipmentId === target.toEquipmentId
      );
      const nextEq = prev.equipment.map((e) =>
        e.systemId === target.systemId &&
        e.equipmentId === target.toEquipmentId &&
        e.category !== 'OUTDOOR_UNIT' &&
        !stillHasIncoming
          ? { ...e, connected: false, parentId: undefined }
          : e
      );
      return recalculateProjectEngineering(
        { ...prev, equipment: nextEq, pipes: nextPipes },
        target.systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
    notify('Removed refrigerant pipe segment.');
  };

  const handleAddAnnotation = (ann: DrawingAnnotation) => {
    updateProject((prev) => ({
      ...prev,
      annotations: [...prev.annotations, ann],
    }));
  };

  const handleDeleteAnnotation = (id: string) => {
    updateProject((prev) => ({
      ...prev,
      annotations: prev.annotations.filter((a) => a.id !== id),
    }));
  };

  const handleToggleConnection = (recordId: string) => {
    updateProject((prev) => {
      const target = prev.equipment.find((e) => e.recordId === recordId);
      if (!target) return prev;
      const parent = prev.equipment.find(
        (e) =>
          e.systemId === target.systemId &&
          e.recordId !== target.recordId &&
          (e.category === 'REFRIGERANT_ACCESSORY' || e.category === 'OUTDOOR_UNIT')
      );
      const connecting = !target.connected;
      const parentEqId = connecting ? target.parentId || parent?.equipmentId : undefined;
      let nextPipes = prev.pipes;
      if (connecting && parentEqId && !prev.pipes.some((p) => p.systemId === target.systemId && p.toEquipmentId === target.equipmentId)) {
        nextPipes = [
          ...prev.pipes,
          {
            pipeId: `PIPE-${Date.now().toString().slice(-5)}`,
            systemId: target.systemId,
            pipeType: target.category === 'OUTDOOR_UNIT' ? 'Oil Equalising' : 'Liquid',
            fromEquipmentId: parentEqId,
            toEquipmentId: target.equipmentId,
            diameterMm: 6.4,
            gasDiameterMm: 12.7,
            lengthM: target.pipeLengthM ?? 12.0,
            lengthSource: 'manual',
            elevationM: target.elevationM ?? 0,
            insulationSpec: '19mm Nitrile Rubber',
            waypoints: [],
          },
        ];
      } else if (!connecting) {
        nextPipes = prev.pipes.filter(
          (p) => !(p.systemId === target.systemId && p.toEquipmentId === target.equipmentId)
        );
      }

      return recalculateProjectEngineering(
        {
          ...prev,
          pipes: nextPipes,
          equipment: prev.equipment.map((e) =>
            e.recordId === recordId
              ? { ...e, connected: connecting, parentId: parentEqId }
              : e
          ),
        },
        target.systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
  };

  const handleToggleDrawingPresence = (recordId: string, view: 'sld' | 'floor') => {
    updateProject((prev) => ({
      ...prev,
      equipment: prev.equipment.map((e) =>
        e.recordId === recordId
          ? {
              ...e,
              inSld: view === 'sld' ? true : e.inSld,
              inFloorLayout: view === 'floor' ? true : e.inFloorLayout,
            }
          : e
      ),
    }));
    notify(`Synchronized unit placement in ${view === 'sld' ? 'SLD' : 'Floor Layout'}.`);
  };

  const handleUpdatePosition = (
    recordId: string,
    view: 'sld' | 'floor',
    x: number,
    y: number
  ) => {
    setProject((prev) => ({
      ...prev,
      equipment: prev.equipment.map((e) =>
        e.recordId === recordId
          ? view === 'sld'
            ? { ...e, sldX: x, sldY: y }
            : { ...e, floorX: x, floorY: y }
          : e
      ),
    }));
  };

  const handleBatchUpdatePositions = (
    updates: { recordId: string; x: number; y: number }[],
    view: 'sld' | 'floor'
  ) => {
    if (updates.length === 0) return;
    const map = new Map(updates.map((u) => [u.recordId, u]));
    setProject((prev) => ({
      ...prev,
      equipment: prev.equipment.map((e) => {
        const u = map.get(e.recordId);
        if (!u) return e;
        return view === 'sld'
          ? { ...e, sldX: u.x, sldY: u.y }
          : { ...e, floorX: u.x, floorY: u.y };
      }),
    }));
  };

  const handleFixDuplicateId = (recordId: string) => {
    updateProject((prev) => {
      const target = prev.equipment.find((e) => e.recordId === recordId);
      if (!target) return prev;
      const prefix = target.equipmentId.split('-')[0] || 'IDU';
      const freshId = generateUniqueEquipmentId(prefix, prev.equipment);
      notify(`Assigned unique Equipment ID ${freshId}.`);
      return {
        ...prev,
        equipment: prev.equipment.map((e) =>
          e.recordId === recordId ? { ...e, equipmentId: freshId } : e
        ),
      };
    });
  };

  const handleChangeSystemOduModel = (systemId: string, newOduModel: string) => {
    const cat = findCatalogModel(newOduModel, catalog);
    if (!cat) return;
    updateProject((prev) => {
      const existingOdu = prev.equipment.find(
        (e) => e.systemId === systemId && e.category === 'OUTDOOR_UNIT'
      );
      if (!existingOdu) return prev;
      return recalculateProjectEngineering(
        {
          ...prev,
          equipment: prev.equipment.map((e) =>
            e.recordId === existingOdu.recordId
              ? {
                  ...e,
                  type: cat.type,
                  modelNumber: cat.modelNumber,
                  capacityKw: cat.capacityKw,
                  heatingCapacityKw: cat.heatingCapacityKw,
                  hp: cat.hp,
                }
              : e
          ),
          requirements: prev.requirements.map((r) =>
            r.systemId === systemId && r.category === 'OUTDOOR_UNIT'
              ? {
                  ...r,
                  type: cat.type,
                  preferredModel: cat.modelNumber,
                  requiredCapacityKw: cat.capacityKw,
                }
              : r
          ),
        },
        systemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
    notify(`Updated System ODU selection to ${newOduModel}.`);
  };

  const handleUpdatePipingActuals = (systemId: string, patch: Partial<PipingActuals>) => {
    updateProject((prev) => ({
      ...prev,
      systems: prev.systems.map((s) =>
        s.id === systemId ? { ...s, pipingActuals: { ...s.pipingActuals, ...patch } } : s
      ),
    }));
  };

  const handleLocateIssue = (issue: DetectedIssue) => {
    if (issue.systemId) setSelectedSystemId(issue.systemId);
    if (issue.recordId) setHighlightedRecordId(issue.recordId);
    if (issue.targetView === 'floor') {
      setDesignerSubView('floor');
      setActiveTab('designer');
    } else if (issue.targetView === 'sld') {
      setDesignerSubView('sld');
      setActiveTab('designer');
    } else if (issue.targetView === 'capacity') {
      setActiveTab('capacity');
    } else {
      setActiveTab('schedule');
    }
  };

  const handleAutoFixIssue = (issue: DetectedIssue) => {
    if (issue.issueType === 'DUPLICATE' && issue.recordId) {
      const item = project.equipment.find((e) => e.recordId === issue.recordId);
      if (item) {
        const reqCount = project.requirements
          .filter(
            (r) =>
              r.systemId === item.systemId &&
              r.preferredModel === item.modelNumber &&
              r.room === item.room
          )
          .reduce((s, r) => s + r.requiredQty, 0);
        const sameGroupCount = project.equipment.filter(
          (e) =>
            e.systemId === item.systemId &&
            e.modelNumber === item.modelNumber &&
            e.room === item.room
        ).length;
        if (sameGroupCount > reqCount) {
          handleDeleteEquipment(item.recordId);
        } else {
          handleFixDuplicateId(item.recordId);
        }
      }
      return;
    }

    if (issue.issueType === 'UNCONNECTED' && issue.recordId) {
      handleToggleConnection(issue.recordId);
      notify(`Connected ${issue.equipmentId} to active refrigerant branch.`);
      return;
    }

    if (issue.issueType === 'DRAWING_SYNC' && issue.recordId) {
      updateProject((prev) => ({
        ...prev,
        equipment: prev.equipment.map((e) =>
          e.recordId === issue.recordId
            ? { ...e, inSld: true, inFloorLayout: true }
            : e
        ),
      }));
      notify(`Synchronized ${issue.equipmentId} across SLD and Floor Layout.`);
      return;
    }

    if (issue.issueType === 'MISSING' && issue.modelNumber) {
      const req = project.requirements.find(
        (r) => r.systemId === issue.systemId && r.preferredModel === issue.modelNumber
      );
      if (req) {
        handlePlaceEquipmentAt(
          req.preferredModel,
          req.type,
          req.systemId,
          req.floor,
          req.room,
          360,
          240,
          'sld'
        );
      }
      return;
    }

    if (issue.issueType === 'EXTRA' && issue.recordId) {
      handleDeleteEquipment(issue.recordId);
      return;
    }

    if (issue.issueType === 'NOT VERIFIED' && issue.recordId) {
      updateProject((prev) => ({
        ...prev,
        equipment: prev.equipment.map((e) =>
          e.recordId === issue.recordId
            ? {
                ...e,
                floor: e.floor.trim() || 'Floor 3',
                room: e.room.trim() || 'Training Hall',
              }
            : e
        ),
      }));
      notify(`Assigned Floor & Room metadata for ${issue.equipmentId}.`);
      return;
    }

    if (issue.issueType === 'CAPACITY_MISMATCH') {
      const sysCap = summary.systemCapacities.find((s) => s.systemId === issue.systemId);
      if (sysCap) {
        const targetModel =
          sysCap.totalIndoorCapacityKw <= 40
            ? 'IVRFB-12 TCN'
            : sysCap.totalIndoorCapacityKw <= 55
            ? 'IVRFB-16 TCN'
            : sysCap.totalIndoorCapacityKw <= 70
            ? 'IVRFB-20 TCN'
            : 'IVRFB-40 TCN (20+20)';
        handleChangeSystemOduModel(issue.systemId, targetModel);
      }
    }
  };

  const handleFixScheduleRow = (row: EquipmentScheduleRow) => {
    if (row.status === 'MISSING') {
      const delta = Math.max(1, row.requiredQty - row.selectedQty);
      for (let i = 0; i < delta; i += 1) {
        handlePlaceEquipmentAt(
          row.modelNumber,
          row.type,
          row.systemId,
          row.floor,
          row.room,
          320 + i * 50,
          240,
          'sld'
        );
      }
    } else if (row.status === 'EXTRA' && row.linkedRecordIds.length > 0) {
      handleDeleteEquipment(row.linkedRecordIds[row.linkedRecordIds.length - 1]);
    } else if (row.status === 'UNCONNECTED') {
      row.linkedRecordIds.forEach((id) => {
        const item = project.equipment.find((e) => e.recordId === id);
        if (item && !item.connected) handleToggleConnection(id);
      });
    } else if (row.status === 'DUPLICATE' && row.linkedRecordIds.length > 1) {
      handleDeleteEquipment(row.linkedRecordIds[row.linkedRecordIds.length - 1]);
    } else if (row.status === 'NOT VERIFIED') {
      updateProject((prev) => ({
        ...prev,
        equipment: prev.equipment.map((e) =>
          row.linkedRecordIds.includes(e.recordId)
            ? {
                ...e,
                floor: e.floor.trim() || 'Floor 3',
                room: e.room.trim() || 'Training Hall',
                inSld: true,
                inFloorLayout: true,
              }
            : e
        ),
      }));
    }
  };

  // System Management (New / Copy / Delete / Rename / Switch Mode)
  const handleNewSystem = () => {
    updateProject((prev) => {
      const nextNum =
        prev.systems.reduce((max, s) => Math.max(max, s.systemNumber), 0) + 1;
      const newId = `SYS-${nextNum}`;
      const baseSys = prev.systems[0] || createBlankProject().systems[0];
      return {
        ...prev,
        systems: [
          ...prev.systems,
          {
            ...structuredClone(baseSys),
            id: newId,
            systemNumber: nextNum,
            name: `Zone System ${nextNum}`,
            refrigerantChargeKg: 0,
            pipingActuals: {
              elevationOduToIduM: 0,
              elevationBetweenIdusM: 0,
              eachOduPipingM: 0,
              oduPathM: 0,
              mostLargestPipingM: 0,
              farthestOduToIduM: 0,
              deltaLM: 0,
              eachIduPipingM: 0,
              totalPipingM: 0,
            },
          },
        ],
      };
    });
    setOpenMenu(null);
    notify('Created new VRF system.');
  };

  const handleCopyCurrentSystem = () => {
    const sourceId =
      selectedSystemId === 'ALL' ? project.systems[0]?.id : selectedSystemId;
    const sourceSys = project.systems.find((s) => s.id === sourceId);
    if (!sourceSys) return;

    updateProject((prev) => {
      const nextNum =
        prev.systems.reduce((max, s) => Math.max(max, s.systemNumber), 0) + 1;
      const newSysId = `SYS-${nextNum}`;
      const sourceEq = prev.equipment.filter((e) => e.systemId === sourceSys.id);
      const runningItems = [...prev.equipment];
      const clonedEq: EquipmentItem[] = [];
      const tagMap = new Map<string, string>();

      for (const item of sourceEq) {
        const prefix = item.equipmentId.split('-')[0] || 'EQ';
        const freshEqId = generateUniqueEquipmentId(prefix, runningItems);
        tagMap.set(item.equipmentId, freshEqId);
        const clone: EquipmentItem = {
          ...item,
          recordId: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          equipmentId: freshEqId,
          systemId: newSysId,
        };
        runningItems.push(clone);
        clonedEq.push(clone);
      }

      // Remap parentIds and cloned pipes
      const remappedEq = clonedEq.map((e) => ({
        ...e,
        parentId: e.parentId ? tagMap.get(e.parentId) || e.parentId : undefined,
      }));
      const clonedPipes: RefrigerantPipe[] = prev.pipes
        .filter((p) => p.systemId === sourceSys.id)
        .map((p, idx) => ({
          ...p,
          pipeId: `PIPE-${Date.now().toString().slice(-4)}-${idx}`,
          systemId: newSysId,
          fromEquipmentId: tagMap.get(p.fromEquipmentId) || p.fromEquipmentId,
          toEquipmentId: tagMap.get(p.toEquipmentId) || p.toEquipmentId,
        }));

      const clonedReqs = prev.requirements
        .filter((r) => r.systemId === sourceSys.id)
        .map((r) => ({
          ...r,
          id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          systemId: newSysId,
        }));

      return recalculateProjectEngineering(
        {
          ...prev,
          systems: [
            ...prev.systems,
            {
              ...structuredClone(sourceSys),
              id: newSysId,
              systemNumber: nextNum,
              name: `${sourceSys.name} (Copy)`,
            },
          ],
          equipment: [...prev.equipment, ...remappedEq],
          pipes: [...prev.pipes, ...clonedPipes],
          requirements: [...prev.requirements, ...clonedReqs],
        },
        newSysId,
        catalog,
        standards.firstBranchIduPiping
      );
    });
    setOpenMenu(null);
    notify('Copied system with unique equipment IDs and piping.');
  };

  const handleDeleteCurrentSystem = () => {
    if (project.systems.length <= 1) {
      notify('Cannot delete the only VRF system in the project.');
      return;
    }
    const targetId =
      selectedSystemId === 'ALL'
        ? project.systems[project.systems.length - 1].id
        : selectedSystemId;
    updateProject((prev) => ({
      ...prev,
      systems: prev.systems.filter((s) => s.id !== targetId),
      equipment: prev.equipment.filter((e) => e.systemId !== targetId),
      pipes: prev.pipes.filter((p) => p.systemId !== targetId),
      annotations: prev.annotations.filter((a) => a.systemId !== targetId),
      requirements: prev.requirements.filter((r) => r.systemId !== targetId),
    }));
    setSelectedSystemId('ALL');
    setOpenMenu(null);
    notify('Deleted selected VRF system and its equipment records.');
  };

  const handleRecalculate = (scope: 'current' | 'all', label: string) => {
    const targetId =
      scope === 'current' && selectedSystemId !== 'ALL' ? selectedSystemId : 'ALL';
    updateProject((prev) =>
      recalculateProjectEngineering(prev, targetId, catalog, standards.firstBranchIduPiping)
    );
    setOpenMenu(null);
    notify(label);
  };

  const handleCreateProjectFromWizard = (details: ProjectDetails) => {
    const blank = createBlankProject();
    const nextProject: VrfProject = {
      ...blank,
      details,
      systems: blank.systems.map((s) => ({
        ...s,
        dischargeType: details.dischargeType,
        systemMode: details.designCondition.systemType,
      })),
    };
    setProject(nextProject);
    setSelectedSystemId('SYS-1');
    setHighlightedRecordId(null);
    setPastHistory([]);
    setFutureHistory([]);
    setDesignerSubView('sld');
    setActiveTab('designer');
    notify(`Created "${details.projectName}" (${details.dischargeType}).`);
  };

  const handleSwitchDischargeType = (nextDischarge: 'Top Discharge' | 'Side Discharge') => {
    updateProject((prev) => {
      const compatibleOdus = catalog.filter(
        (c) =>
          c.category === 'OUTDOOR_UNIT' &&
          isCatalogItemCompatibleWithDischarge(c, nextDischarge)
      );

      const nextEq = prev.equipment.map((eq) => {
        if (eq.category !== 'OUTDOOR_UNIT') return eq;
        const currentCat = findCatalogModel(eq.modelNumber, catalog);
        if (
          currentCat &&
          isCatalogItemCompatibleWithDischarge(currentCat, nextDischarge)
        ) {
          return eq;
        }
        if (compatibleOdus.length === 0) return eq;
        const targetHp = eq.hp || 10;
        const bestMatch = [...compatibleOdus].sort(
          (a, b) => Math.abs((a.hp || 10) - targetHp) - Math.abs((b.hp || 10) - targetHp)
        )[0];
        return {
          ...eq,
          type: bestMatch.type,
          modelNumber: bestMatch.modelNumber,
          capacityKw: bestMatch.capacityKw,
          heatingCapacityKw: bestMatch.heatingCapacityKw,
          hp: bestMatch.hp,
        };
      });

      return recalculateProjectEngineering(
        {
          ...prev,
          details: { ...prev.details, dischargeType: nextDischarge },
          systems: prev.systems.map((s) => ({ ...s, dischargeType: nextDischarge })),
          equipment: nextEq,
        },
        'ALL',
        catalog,
        standards.firstBranchIduPiping
      );
    });
    notify(`Switched Outdoor Unit configuration to ${nextDischarge}.`);
  };

  const handleApplyCapacitySelection = (payload: CapacitySelectionApplyPayload) => {
    const targetSystemId =
      selectedSystemId === 'ALL' ? project.systems[0]?.id || 'SYS-1' : selectedSystemId;

    updateProject((prev) => {
      const running = [...prev.equipment];
      const addedEq: EquipmentItem[] = [];
      const addedPipes: RefrigerantPipe[] = [];
      const nextReqs = [...prev.requirements];
      const nowSuffix = Date.now().toString(36).slice(-4);

      const upsertReq = (
        catItem: CatalogItem,
        floor: string,
        room: string,
        qty: number
      ) => {
        const idx = nextReqs.findIndex(
          (r) =>
            r.systemId === targetSystemId &&
            r.preferredModel === catItem.modelNumber &&
            r.floor === floor &&
            r.room === room
        );
        if (idx >= 0) {
          nextReqs[idx] = { ...nextReqs[idx], requiredQty: nextReqs[idx].requiredQty + qty };
        } else {
          nextReqs.push({
            id: `req-${nowSuffix}-${Math.random().toString(36).slice(2, 6)}`,
            category: catItem.category,
            type: catItem.type,
            preferredModel: catItem.modelNumber,
            requiredCapacityKw: catItem.capacityKw,
            floor,
            room,
            systemId: targetSystemId,
            requiredQty: qty,
          });
        }
      };

      const oduCat =
        findCatalogModel(payload.oduModelNumber, catalog) ||
        catalog.find((c) => c.category === 'OUTDOOR_UNIT');
      const placedOduIds: string[] = [];

      if (oduCat) {
        for (let i = 0; i < Math.max(1, payload.oduQty); i += 1) {
          const eqId = generateUniqueEquipmentId('ODU', running);
          const item: EquipmentItem = {
            recordId: `rec-${nowSuffix}-odu-${i}-${Math.random().toString(36).slice(2, 5)}`,
            equipmentId: eqId,
            category: oduCat.category,
            type: oduCat.type,
            modelNumber: oduCat.modelNumber,
            manufacturer: oduCat.manufacturer,
            capacityKw: oduCat.capacityKw,
            heatingCapacityKw: oduCat.heatingCapacityKw,
            hp: oduCat.hp,
            floor: 'Terrace',
            room: 'ODU Deck',
            systemId: targetSystemId,
            rotationDeg: 0,
            inDesign: true,
            inSld: true,
            inFloorLayout: true,
            connected: true,
            sldX: 100,
            sldY: 80 + i * 95,
            floorX: 80 + i * 130,
            floorY: 80,
            pipeLengthM: 0,
            elevationM: 0,
          };
          running.push(item);
          addedEq.push(item);
          placedOduIds.push(eqId);
        }
        upsertReq(oduCat, 'Terrace', 'ODU Deck', Math.max(1, payload.oduQty));
      }

      // Optional ODU-Side Interconnect Refnet (separate from IDU-side Refnet)
      let upstreamForMainBl = placedOduIds[0] || '';
      if (payload.oduSideRefnetQty > 0 && payload.oduSideRefnetModel) {
        const oduRefCat: CatalogItem =
          findCatalogModel(payload.oduSideRefnetModel, catalog) || {
            modelNumber: payload.oduSideRefnetModel,
            category: 'REFRIGERANT_ACCESSORY',
            type: 'Branch Joint',
            shortLabel: 'ODU Refnet',
            manufacturer: 'Blue Star',
            capacityKw: 0,
            heatingCapacityKw: 0,
            refrigerantType: 'R-410A',
            electricalSpec: 'N/A',
            approved: true,
            description: 'Blue Star Outdoor Interconnecting Refnet Joint',
          };
        const refId = generateUniqueEquipmentId('REF', running);
        const oduRefItem: EquipmentItem = {
          recordId: `rec-${nowSuffix}-oref-${Math.random().toString(36).slice(2, 5)}`,
          equipmentId: refId,
          category: 'REFRIGERANT_ACCESSORY',
          type: oduRefCat.type,
          modelNumber: oduRefCat.modelNumber,
          manufacturer: oduRefCat.manufacturer,
          capacityKw: 0,
          heatingCapacityKw: 0,
          floor: 'Terrace',
          room: 'ODU Header',
          systemId: targetSystemId,
          rotationDeg: 0,
          inDesign: true,
          inSld: true,
          inFloorLayout: true,
          connected: true,
          parentId: placedOduIds[0],
          sldX: 280,
          sldY: 120,
          floorX: 240,
          floorY: 110,
          pipeLengthM: 2,
          elevationM: 0,
        };
        running.push(oduRefItem);
        addedEq.push(oduRefItem);
        upsertReq(oduRefCat, 'Terrace', 'ODU Header', payload.oduSideRefnetQty);

        placedOduIds.forEach((oduId, idx) => {
          addedPipes.push({
            pipeId: `PIPE-${nowSuffix}-OM-${idx}`,
            systemId: targetSystemId,
            pipeType: idx === 0 ? 'Liquid' : 'Oil Equalising',
            fromEquipmentId: oduId,
            toEquipmentId: refId,
            diameterMm: payload.firstBranchLiquidMm,
            gasDiameterMm: payload.firstBranchSuctionMm,
            lengthM: 2,
            lengthSource: 'manual',
            elevationM: 0,
            elbowCount: 1,
            branchDirection: 'Right',
            insulationSpec: '19mm Nitrile Rubber',
            waypoints: [],
          });
        });
        upstreamForMainBl = refId;
      }

      // IDU-Side Refnet (First Branch BL)
      let mainIduRefId = upstreamForMainBl;
      if (payload.iduSideRefnetQty > 0 && payload.iduSideRefnetModel) {
        const iduRefCat: CatalogItem =
          findCatalogModel(payload.iduSideRefnetModel, catalog) || {
            modelNumber: payload.iduSideRefnetModel,
            category: 'REFRIGERANT_ACCESSORY',
            type: 'Refnet Joint',
            shortLabel: 'IDU Refnet',
            manufacturer: 'Blue Star',
            capacityKw: 0,
            heatingCapacityKw: 0,
            refrigerantType: 'R-410A',
            electricalSpec: 'N/A',
            approved: true,
            description: 'Blue Star IDU-Side Y-Branch Refnet Joint',
          };
        const refId = generateUniqueEquipmentId('REF', running);
        const iduRefItem: EquipmentItem = {
          recordId: `rec-${nowSuffix}-iref-${Math.random().toString(36).slice(2, 5)}`,
          equipmentId: refId,
          category: 'REFRIGERANT_ACCESSORY',
          type: iduRefCat.type,
          modelNumber: iduRefCat.modelNumber,
          manufacturer: iduRefCat.manufacturer,
          capacityKw: 0,
          heatingCapacityKw: 0,
          floor: payload.idus[0]?.floor || 'Floor 1',
          room: 'Main Shaft',
          systemId: targetSystemId,
          rotationDeg: 0,
          inDesign: true,
          inSld: true,
          inFloorLayout: true,
          connected: true,
          parentId: upstreamForMainBl || undefined,
          sldX: 460,
          sldY: 160,
          floorX: 400,
          floorY: 150,
          pipeLengthM: payload.pipeLengthM,
          elevationM: 0,
        };
        running.push(iduRefItem);
        addedEq.push(iduRefItem);
        upsertReq(
          iduRefCat,
          payload.idus[0]?.floor || 'Floor 1',
          'Main Shaft',
          payload.iduSideRefnetQty
        );

        if (upstreamForMainBl) {
          addedPipes.push({
            pipeId: `PIPE-${nowSuffix}-BL`,
            systemId: targetSystemId,
            pipeType: 'Liquid',
            fromEquipmentId: upstreamForMainBl,
            toEquipmentId: refId,
            diameterMm: payload.firstBranchLiquidMm,
            gasDiameterMm: payload.firstBranchSuctionMm,
            lengthM: payload.pipeLengthM,
            lengthSource: 'manual',
            elevationM: 0,
            elbowCount: payload.elbows,
            branchDirection: 'Right',
            insulationSpec: '19mm Nitrile Rubber',
            waypoints: [],
          });
        }
        mainIduRefId = refId;
      }

      // Place Selected Indoor Units connected to IDU-Side Refnet
      let iduCursor = 0;
      for (const row of payload.idus) {
        const iduCat = findCatalogModel(row.modelNumber, catalog);
        if (!iduCat) continue;
        for (let q = 0; q < row.qty; q += 1) {
          const eqId = generateUniqueEquipmentId('IDU', running);
          const col = iduCursor % 4;
          const rowIdx = Math.floor(iduCursor / 4);
          const branchLen = Math.max(4, Math.round(payload.pipeLengthM * 0.35));
          const iduItem: EquipmentItem = {
            recordId: `rec-${nowSuffix}-idu-${iduCursor}-${Math.random().toString(36).slice(2, 5)}`,
            equipmentId: eqId,
            category: iduCat.category,
            type: iduCat.type,
            modelNumber: iduCat.modelNumber,
            manufacturer: iduCat.manufacturer,
            capacityKw: iduCat.capacityKw,
            heatingCapacityKw: iduCat.heatingCapacityKw,
            hp: iduCat.hp,
            floor: row.floor.trim() || 'Floor 1',
            room: row.room.trim() || 'Zone A',
            systemId: targetSystemId,
            rotationDeg: 0,
            inDesign: true,
            inSld: true,
            inFloorLayout: true,
            connected: Boolean(mainIduRefId),
            parentId: mainIduRefId || undefined,
            sldX: 660 + col * 165,
            sldY: 90 + rowIdx * 95,
            floorX: 200 + col * 170,
            floorY: 280 + rowIdx * 110,
            pipeLengthM: branchLen,
            elevationM: 0,
          };
          running.push(iduItem);
          addedEq.push(iduItem);
          if (mainIduRefId) {
            addedPipes.push({
              pipeId: `PIPE-${nowSuffix}-I${iduCursor}`,
              systemId: targetSystemId,
              pipeType: 'Liquid',
              fromEquipmentId: mainIduRefId,
              toEquipmentId: eqId,
              diameterMm:
                iduCat.nominalPipeLiquidMm ?? (iduCat.capacityKw <= 5.6 ? 6.4 : 9.5),
              gasDiameterMm:
                iduCat.nominalPipeGasMm ?? (iduCat.capacityKw <= 5.6 ? 12.7 : 15.9),
              lengthM: branchLen,
              lengthSource: 'manual',
              elevationM: 0,
              elbowCount: 1,
              branchDirection: col % 2 === 0 ? 'Right' : 'Left',
              insulationSpec: '19mm Nitrile Rubber',
              waypoints: [],
            });
          }
          iduCursor += 1;
        }
        upsertReq(iduCat, row.floor.trim() || 'Floor 1', row.room.trim() || 'Zone A', row.qty);
      }

      if (addedEq.length > 0) {
        setHighlightedRecordId(addedEq[0].recordId);
      }

      return recalculateProjectEngineering(
        {
          ...prev,
          details: {
            ...prev.details,
            projectName: payload.projectName.trim() || prev.details.projectName,
            projectLocation: payload.projectLocation.trim() || prev.details.projectLocation,
            requiredCapacityTr: payload.requiredCapacityTr,
            defaultPipeLengthM: payload.pipeLengthM,
            defaultElbows: payload.elbows,
            dischargeType: payload.dischargeType,
          },
          systems: prev.systems.map((s) =>
            s.id === targetSystemId
              ? { ...s, dischargeType: payload.dischargeType }
              : s
          ),
          equipment: running,
          pipes: [...prev.pipes, ...addedPipes],
          requirements: nextReqs,
        },
        targetSystemId,
        catalog,
        standards.firstBranchIduPiping
      );
    });

    setSelectedSystemId(targetSystemId);
    setDesignerSubView('sld');
    setActiveTab('designer');
    notify(
      `Added ${payload.oduModelNumber}, Refnet(s), and ${payload.idus.reduce((s, r) => s + r.qty, 0)} IDU(s) to drawing.`
    );
  };

  const handleAutoArrangeLayout = () => {
    updateProject((prev) => {
      const targetSysIds =
        selectedSystemId === 'ALL'
          ? prev.systems.map((s) => s.id)
          : [selectedSystemId];
      const posUpdates = new Map<string, { x: number; y: number }>();
      let sysOffsetY = 60;

      for (const sysId of targetSysIds) {
        const sysItems = prev.equipment.filter(
          (e) => e.systemId === sysId && e.inSld
        );
        const odus = sysItems.filter((e) => e.category === 'OUTDOOR_UNIT');
        const refs = sysItems.filter((e) => e.category === 'REFRIGERANT_ACCESSORY');
        const idus = sysItems.filter(
          (e) => e.category !== 'OUTDOOR_UNIT' && e.category !== 'REFRIGERANT_ACCESSORY'
        );

        odus.forEach((eq, idx) => {
          posUpdates.set(eq.recordId, { x: 60, y: sysOffsetY + idx * 90 });
        });
        refs.forEach((eq, idx) => {
          posUpdates.set(eq.recordId, { x: 300 + (idx % 2) * 160, y: sysOffsetY + idx * 75 });
        });
        idus.forEach((eq, idx) => {
          const col = Math.floor(idx / 5);
          const row = idx % 5;
          posUpdates.set(eq.recordId, {
            x: 640 + col * 170,
            y: sysOffsetY + row * 92,
          });
        });
        const maxRows = Math.max(odus.length, refs.length, Math.min(5, idus.length), 1);
        sysOffsetY += maxRows * 95 + 40;
      }

      return {
        ...prev,
        equipment: prev.equipment.map((e) => {
          const nextPos = posUpdates.get(e.recordId);
          return nextPos ? { ...e, sldX: nextPos.x, sldY: nextPos.y } : e;
        }),
      };
    });
    notify('Tidied existing SLD nodes without changing equipment quantities.');
  };

  const activeSystemObj =
    project.systems.find((s) => s.id === selectedSystemId) || null;

  return (
    <div className="min-h-screen bg-[#ECEEF2] text-slate-900 flex flex-col">
      {/* Top Desktop Title Strip (Blue Star VRF VS ver 1.2) */}
      <header className="bg-[#001B6B] text-white border-b border-[#00124A] sticky top-0 z-30">
        <div className="w-full px-3 h-9 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('designer');
              }}
              className="text-xs sm:text-[13px] font-bold tracking-tight text-white whitespace-nowrap"
            >
              BLUE STAR <span className="text-amber-300">VRF VS ver {project.version}</span>
            </a>
            <span className="hidden xl:inline text-[11px] text-sky-100 truncate max-w-[340px]">
              : Project Name: <strong className="text-white">{project.details.projectName || '—'}</strong> — System No:{' '}
              <strong className="text-white">
                {activeSystemObj ? activeSystemObj.systemNumber : `All (${project.systems.length})`}
              </strong>
            </span>
          </div>

          <nav className="hidden md:flex items-end self-end gap-0.5 text-[11.5px] font-medium pt-1">
            {[
              { id: 'designer', label: 'Drawing Sheet' },
              { id: 'dashboard', label: 'Accuracy Dashboard' },
              { id: 'schedule', label: 'Equipment Schedule' },
              { id: 'capacity', label: 'Capacity & Piping' },
              { id: 'report', label: 'Verification Report' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as ActiveTab)}
                className={`px-3 py-1 transition-colors whitespace-nowrap shrink-0 rounded-t-[2px] border border-b-0 ${
                  activeTab === item.id
                    ? 'bg-[#DDE2E9] text-[#001B6B] border-[#94A3B8] font-semibold'
                    : 'bg-[#0B2C52] text-sky-100 border-[#1E3A8A] hover:bg-[#143D73] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void logOut()}
                title={user.email || 'Signed in'}
                className="px-2 py-1 text-[11px] font-medium border border-white/25 bg-white/10 hover:bg-white/20 text-white rounded-[2px] inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3 h-3 text-sky-200" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user.displayName || user.email}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-2 py-1 text-[11px] font-medium border border-white/25 bg-white/10 hover:bg-white/20 text-white rounded-[2px] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-3 h-3 text-amber-300" />
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFinalExportModal(true)}
              className="px-2.5 py-1 text-[11px] font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-500 rounded-[2px] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <FileDown className="w-3 h-3" />
              Export Hub
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Engineering Menu Bar (File | Project | Drawing | Products | Settings | Re-Calculate | View Output | Utilities | User Manual) */}
      <div ref={menuContainerRef} className="bg-[#DDE2E9] border-b border-[#94A3B8]">
        <div className="w-full px-2.5 py-1 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-0.5 text-[11.5px]">
            {/* FILE MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
                className={`px-2 py-1 rounded-[2px] border inline-flex items-center gap-1 whitespace-nowrap font-medium ${
                  openMenu === 'file'
                    ? 'bg-[#001B6B] text-white border-[#001B6B]'
                    : 'border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                File
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openMenu === 'file' && (
                <div className="absolute left-0 mt-0.5 w-64 bg-[#F8FAFC] border border-[#64748B] rounded-[2px] shadow-md py-0.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewProjectWizard(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-[#001B6B] font-semibold"
                  >
                    New Project Wizard...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProject(createBlankProject());
                      setSelectedSystemId('SYS-1');
                      setHighlightedRecordId(null);
                      setPastHistory([]);
                      setFutureHistory([]);
                      setOpenMenu(null);
                      setActiveTab('designer');
                      notify('Created blank manual VRF project.');
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Quick Blank Project
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOpenProjectsModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800 flex justify-between"
                  >
                    <span>Open Project...</span>
                    <span className="opacity-70 font-mono text-[10px]">Ctrl+O</span>
                  </button>
                  <div className="my-0.5 border-t border-[#CBD5E1]" />
                  <button
                    type="button"
                    onClick={handleNewSystem}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    New System
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCurrentSystem}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Copy System
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteCurrentSystem}
                    className="w-full text-left px-3 py-1.5 hover:bg-red-700 hover:text-white text-red-700"
                  >
                    Delete System
                  </button>
                  <div className="my-0.5 border-t border-[#CBD5E1]" />
                  <button
                    type="button"
                    onClick={() => {
                      void saveProjectToCloud(project, false);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800 flex justify-between"
                  >
                    <span>Save</span>
                    <span className="opacity-70 font-mono text-[10px]">Ctrl+S</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const copyName = `${project.details.projectName} (Copy)`;
                      const copyProj: VrfProject = {
                        ...structuredClone(project),
                        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                        details: { ...project.details, projectName: copyName },
                        lastSavedAt: new Date().toISOString(),
                      };
                      setProject(copyProj);
                      void saveProjectToCloud(copyProj, false);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Save As...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPrintModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800 flex items-center justify-between"
                  >
                    <span>Print Drawing...</span>
                    <Printer className="w-3.5 h-3.5 opacity-80" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProject(createBlankProject());
                      setSelectedSystemId('SYS-1');
                      setHighlightedRecordId(null);
                      setOpenMenu(null);
                      notify('Closed active project.');
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Close Project
                  </button>
                  <div className="my-0.5 border-t border-[#CBD5E1]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetailsModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Project Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProject(createBlankProject());
                      setOpenMenu(null);
                      setActiveTab('designer');
                      notify('Exited current workspace session.');
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-600"
                  >
                    Exit Workspace
                  </button>
                </div>
              )}
            </div>

            {/* PROJECT MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'project' ? null : 'project')}
                className={`px-2 py-1 rounded-[2px] border inline-flex items-center gap-1 whitespace-nowrap font-medium ${
                  openMenu === 'project'
                    ? 'bg-[#001B6B] text-white border-[#001B6B]'
                    : 'border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900'
                }`}
              >
                Project
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openMenu === 'project' && (
                <div className="absolute left-0 mt-0.5 w-64 bg-[#F8FAFC] border border-[#64748B] rounded-[2px] shadow-md py-0.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetailsModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Customer &amp; Project Details...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCapacitySelectionModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-[#001B6B] font-semibold"
                  >
                    Capacity, Pipe Sizing &amp; Refnet Selection...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDischargeModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Outdoor Unit Selection (Top / Side)...
                  </button>
                  <div className="my-0.5 border-t border-[#CBD5E1]" />
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('dashboard');
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Accuracy Verification Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('capacity');
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Capacity &amp; Piping Analysis
                  </button>
                </div>
              )}
            </div>

            {/* DRAWING MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'drawing' ? null : 'drawing')}
                className={`px-2 py-1 rounded-[2px] border inline-flex items-center gap-1 whitespace-nowrap font-medium ${
                  openMenu === 'drawing'
                    ? 'bg-[#001B6B] text-white border-[#001B6B]'
                    : 'border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Drawing
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openMenu === 'drawing' && (
                <div className="absolute left-0 mt-0.5 w-64 bg-[#F8FAFC] border border-[#64748B] rounded-[2px] shadow-md py-0.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setDesignerSubView('sld');
                      setActiveTab('designer');
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Refrigerant SLD Diagram
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDesignerSubView('floor');
                      setActiveTab('designer');
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Floor Plan Layout
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleAutoArrangeLayout();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Auto-Tidy SLD Node Layout
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPrintModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Print Engineering Drawing...
                  </button>
                  <div className="my-0.5 border-t border-[#CBD5E1]" />
                  <button
                    type="button"
                    onClick={() =>
                      handleRecalculate('current', 'Recalculated current VRF system sizing & limits.')
                    }
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Re-Calculate Current System
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleRecalculate('all', 'Recalculated all VRF systems across project.')
                    }
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800 font-medium"
                  >
                    Re-Calculate All Systems
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleRecalculate('all', 'Updated Refrigerant Pipe Sizes (6.4 mm – 54.0 mm).')
                    }
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Update Pipe Sizes &amp; Quantities
                  </button>
                </div>
              )}
            </div>

            {/* PRODUCTS MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'products' ? null : 'products')}
                className={`px-2 py-1 rounded-[2px] border inline-flex items-center gap-1 whitespace-nowrap font-medium ${
                  openMenu === 'products'
                    ? 'bg-[#001B6B] text-white border-[#001B6B]'
                    : 'border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                Products
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openMenu === 'products' && (
                <div className="absolute left-0 mt-0.5 w-64 bg-[#F8FAFC] border border-[#64748B] rounded-[2px] shadow-md py-0.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEquipmentLibraryModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-[#001B6B] font-semibold"
                  >
                    Product Database &amp; Images...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTechnicalStandardsModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-[#001B6B] font-semibold"
                  >
                    Blue Star Technical Standards DB...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDischargeModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Top / Side Discharge Selection...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSymbolLibraryModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    CAD Symbol Library...
                  </button>
                </div>
              )}
            </div>

            {/* SETTINGS MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'settings' ? null : 'settings')}
                className={`px-2 py-1 rounded-[2px] border inline-flex items-center gap-1 whitespace-nowrap font-medium ${
                  openMenu === 'settings'
                    ? 'bg-[#001B6B] text-white border-[#001B6B]'
                    : 'border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                Settings
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openMenu === 'settings' && (
                <div className="absolute left-0 mt-0.5 w-60 bg-[#F8FAFC] border border-[#64748B] rounded-[2px] shadow-md py-0.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUomModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    UOM Setting (°C/°F, kW/TR, kg/g)...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDrawingSettingsModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Drawing &amp; Sheet Settings...
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetailsModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Ambient &amp; Design Conditions...
                  </button>
                </div>
              )}
            </div>

            {/* RE-CALCULATE (Direct Action Menu Item) */}
            <button
              type="button"
              onClick={() => handleRecalculate('all', 'Recalculated all VRF systems across project.')}
              className="px-2 py-1 rounded-[2px] border border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900 font-medium inline-flex items-center gap-1 whitespace-nowrap"
              title="Recalculate Pipe Sizes, Quantities & Verification Gates"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#001B6B]" />
              Re-Calculate
            </button>

            {/* VIEW OUTPUT MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'output' ? null : 'output')}
                className={`px-2 py-1 rounded-[2px] border inline-flex items-center gap-1 whitespace-nowrap font-medium ${
                  openMenu === 'output'
                    ? 'bg-[#001B6B] text-white border-[#001B6B]'
                    : 'border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900'
                }`}
              >
                View Output
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openMenu === 'output' && (
                <div className="absolute left-0 mt-0.5 w-68 bg-[#F8FAFC] border border-[#64748B] rounded-[2px] shadow-md py-0.5 z-40">
                  {[
                    ['head', 'Head Page'],
                    ['sld', 'Refrigerant Piping Diagram'],
                    ['equipments', 'Procurement List – Equipment & Refnet'],
                    ['pipes', 'Procurement List – Refrigerant Pipes'],
                    ['pipe_calc', 'Refrigerant Pipe Calculation'],
                    ['limits', 'Piping Limits Report'],
                    ['schedule', 'Equipment Schedule'],
                    ['capacity', 'Capacity & Diversity Report'],
                    ['verification', 'Engineering Verification Report'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setOutputReportType(key as OutputReportType);
                        setOpenMenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* UTILITIES MENU */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'utilities' ? null : 'utilities')}
                className={`px-2 py-1 rounded-[2px] border inline-flex items-center gap-1 whitespace-nowrap font-medium ${
                  openMenu === 'utilities'
                    ? 'bg-[#001B6B] text-white border-[#001B6B]'
                    : 'border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                Utilities
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openMenu === 'utilities' && (
                <div className="absolute left-0 mt-0.5 w-56 bg-[#F8FAFC] border border-[#64748B] rounded-[2px] shadow-md py-0.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEquipmentLibraryModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Equipment Library
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTechnicalStandardsModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-[#001B6B] font-medium"
                  >
                    Technical Standards DB (5 Tables)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSymbolLibraryModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Symbol Library
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowBackupModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Project Backup &amp; Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDrawingSettingsModal(true);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#001B6B] hover:text-white text-slate-800"
                  >
                    Export Settings (Sheet / Wastage)
                  </button>
                </div>
              )}
            </div>

            {/* USER MANUAL */}
            <button
              type="button"
              onClick={() => {
                setShowUserManualModal(true);
                setOpenMenu(null);
              }}
              className="px-2 py-1 rounded-[2px] border border-transparent hover:border-[#94A3B8] hover:bg-[#ECEEF2] text-slate-900 font-medium inline-flex items-center gap-1 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#001B6B]" />
              User Manual
            </button>

            <span className="text-[#94A3B8] mx-1">|</span>

            {/* Active System Selector + Mode + Quick Save */}
            <select
              value={selectedSystemId}
              onChange={(e) => setSelectedSystemId(e.target.value)}
              className="px-2 py-1 rounded-[2px] border border-[#94A3B8] bg-white text-slate-900 font-medium text-[11px]"
              aria-label="Select Active VRF System"
            >
              <option value="ALL">All Systems ({project.systems.length})</option>
              {project.systems.map((s) => (
                <option key={s.id} value={s.id}>
                  Sys {s.systemNumber} — {s.name}
                </option>
              ))}
            </select>

            {activeSystemObj && (
              <select
                value={activeSystemObj.systemMode}
                onChange={(e) => {
                  const mode = e.target.value as
                    | 'Cooling Only'
                    | 'Heat Pump'
                    | 'Cooling and Heating';
                  updateProject((prev) => ({
                    ...prev,
                    systems: prev.systems.map((s) =>
                      s.id === activeSystemObj.id ? { ...s, systemMode: mode } : s
                    ),
                  }));
                }}
                className="px-2 py-1 rounded-[2px] border border-[#94A3B8] bg-white text-slate-800 font-medium text-[11px]"
                aria-label="Active System Mode"
              >
                <option value="Cooling Only">Cooling Only</option>
                <option value="Heat Pump">Heat Pump</option>
                <option value="Cooling and Heating">Cooling &amp; Heating</option>
              </select>
            )}

            <button
              type="button"
              onClick={() => void saveProjectToCloud(project, false)}
              className="px-2.5 py-1 rounded-[2px] border border-[#94A3B8] bg-white hover:bg-slate-50 text-slate-900 font-medium inline-flex items-center gap-1 text-[11px]"
              title="Save Project (Ctrl+S)"
            >
              <Save className="w-3 h-3 text-[#001B6B]" />
              Save
            </button>
          </div>

          {/* Compact Desktop Engineering Status Readout */}
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-700 tabular-nums">
            <button
              type="button"
              onClick={() => setShowDetailsModal(true)}
              className="truncate max-w-[200px] font-semibold text-[#001B6B] hover:underline"
              title="Edit Project & Design Details"
            >
              {project.details.projectName}
            </button>
            <span aria-hidden="true">|</span>
            <span>
              Qty:{' '}
              <strong className="font-mono text-slate-900">
                {summary.quantityAccuracyPct.toFixed(0)}%
              </strong>
            </span>
            <span aria-hidden="true">|</span>
            <span>
              Gates:{' '}
              <strong
                className={`font-mono ${
                  summary.allChecksPassed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {summary.engineeringAccuracyPct.toFixed(0)}% ({summary.overallCompliance})
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Nav Switcher */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex overflow-x-auto gap-2">
        {[
          { id: 'designer', label: 'SLD / Floor' },
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'schedule', label: 'Schedule' },
          { id: 'capacity', label: 'Capacity' },
          { id: 'report', label: 'Report' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as ActiveTab)}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
              activeTab === t.id
                ? 'bg-[#0052A5] text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Main Workspace (Full-width CAD canvas for Drawing mode) */}
      <main
        className={
          activeTab === 'designer'
            ? 'flex-1 w-full px-2 py-1.5'
            : 'flex-1 max-w-[1520px] w-full mx-auto px-5 py-4'
        }
      >
        {activeTab === 'designer' && (
          <EquipmentDesigner
            project={project}
            catalog={catalog}
            summary={summary}
            selectedSystemId={selectedSystemId}
            initialSubView={designerSubView}
            highlightedRecordId={highlightedRecordId}
            onSelectHighlight={setHighlightedRecordId}
            onSelectSystem={setSelectedSystemId}
            onNewSystem={handleNewSystem}
            onOpenProjectSettings={() => setShowDetailsModal(true)}
            onOpenDischargeSelection={() => setShowDischargeModal(true)}
            onPrintDrawing={() => setShowPrintModal(true)}
            onAutoArrangeLayout={handleAutoArrangeLayout}
            onPlaceEquipmentAt={handlePlaceEquipmentAt}
            onUpdateEquipment={handleUpdateEquipment}
            onCopyEquipment={handleCopyEquipment}
            onCopyMultipleEquipment={handleCopyMultipleEquipment}
            onMoveEquipmentSystem={handleMoveEquipmentSystem}
            onDeleteEquipment={handleDeleteEquipment}
            onDeleteMultipleEquipment={handleDeleteMultipleEquipment}
            onChangeSystemOduModel={handleChangeSystemOduModel}
            onAddPipe={handleAddPipe}
            onUpdatePipe={handleUpdatePipe}
            onDeletePipe={handleDeletePipe}
            onAddAnnotation={handleAddAnnotation}
            onDeleteAnnotation={handleDeleteAnnotation}
            onToggleDrawingPresence={handleToggleDrawingPresence}
            onUpdatePosition={handleUpdatePosition}
            onBatchUpdatePositions={handleBatchUpdatePositions}
            onFixDuplicateId={handleFixDuplicateId}
            onUndo={handleUndo}
            onRedo={handleRedo}
            canUndo={pastHistory.length > 0}
            canRedo={futureHistory.length > 0}
            onToggleGrid={() =>
              updateProject((prev) => ({
                ...prev,
                drawingSettings: {
                  ...prev.drawingSettings,
                  gridEnabled: !prev.drawingSettings.gridEnabled,
                },
              }))
            }
            onToggleSnap={() =>
              updateProject((prev) => ({
                ...prev,
                drawingSettings: {
                  ...prev.drawingSettings,
                  snapToGrid: !prev.drawingSettings.snapToGrid,
                },
              }))
            }
            onOpenCapacitySelection={() => setShowCapacitySelectionModal(true)}
          />
        )}

        {activeTab === 'dashboard' && (
          <AccuracyDashboard
            project={project}
            summary={summary}
            onLocateIssue={handleLocateIssue}
            onAutoFixIssue={handleAutoFixIssue}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'schedule' && (
          <EquipmentScheduleTable
            project={project}
            summary={summary}
            selectedSystemId={selectedSystemId}
            onLocateRecord={(recordId, sysId) => {
              setSelectedSystemId(sysId);
              setHighlightedRecordId(recordId);
              setDesignerSubView('sld');
              setActiveTab('designer');
            }}
            onCopyEquipment={handleCopyEquipment}
            onDeleteEquipment={handleDeleteEquipment}
            onFixRow={handleFixScheduleRow}
            onUpdateRowLocation={(recordIds, floor, room) => {
              updateProject((prev) => ({
                ...prev,
                equipment: prev.equipment.map((e) =>
                  recordIds.includes(e.recordId)
                    ? { ...e, floor: floor.trim() || e.floor, room: room.trim() }
                    : e
                ),
              }));
              notify('Updated floor/room location.');
            }}
          />
        )}

        {activeTab === 'capacity' && (
          <CapacityAndPipingView
            project={project}
            catalog={catalog}
            standards={standards}
            summary={summary}
            selectedSystemId={selectedSystemId}
            onChangeSystemOduModel={handleChangeSystemOduModel}
            onUpdatePipingActuals={handleUpdatePipingActuals}
            onOpenCapacitySelection={() => setShowCapacitySelectionModal(true)}
            onOpenStandardsDb={() => setShowTechnicalStandardsModal(true)}
          />
        )}

        {activeTab === 'report' && (
          <EngineeringReportView
            project={project}
            summary={summary}
            onOpenFinalExport={() => setShowFinalExportModal(true)}
            onNavigateTab={setActiveTab}
          />
        )}
      </main>

      {/* Modals */}
      {showUomModal && (
        <UomSettingsModal
          uom={project.uom}
          onSave={(uom) => {
            updateProject((prev) => ({ ...prev, uom }));
            notify(`Updated units: ${uom.capacity} · °${uom.temp} · ${uom.pipeLength}.`);
          }}
          onClose={() => setShowUomModal(false)}
        />
      )}

      {showDetailsModal && (
        <ProjectDetailsModal
          details={project.details}
          onSave={(details) => {
            updateProject((prev) => ({
              ...prev,
              details,
              systems: prev.systems.map((s) => ({
                ...s,
                dischargeType: details.dischargeType,
              })),
            }));
            notify('Validated and saved project & design conditions.');
          }}
          onClose={() => setShowDetailsModal(false)}
        />
      )}

      {outputReportType && (
        <OutputReportModal
          outputType={outputReportType}
          project={project}
          summary={summary}
          selectedSystemId={selectedSystemId}
          onRecordExport={handleRecordExport}
          onClose={() => setOutputReportType(null)}
        />
      )}

      {showFinalExportModal && (
        <FinalQuantitySummaryModal
          project={project}
          summary={summary}
          selectedSystemId={selectedSystemId}
          onRecordExport={handleRecordExport}
          onClose={() => setShowFinalExportModal(false)}
        />
      )}

      {showOpenProjectsModal && (
        <CloudProjectsModal
          isSignedIn={Boolean(user)}
          savedProjects={savedProjects}
          loading={loadingCloudProjects}
          currentProjectId={project.id}
          onSignIn={() => void signInWithGoogle()}
          onOpenCloudProject={async (projectKey) => {
            try {
              const res = await authFetch(`/api/projects/${encodeURIComponent(projectKey)}`);
              if (res.ok) {
                const data = (await res.json()) as { project: VrfProject };
                setProject(data.project);
                setSelectedSystemId('ALL');
                setHighlightedRecordId(null);
                setPastHistory([]);
                setFutureHistory([]);
                notify(`Opened "${data.project.details.projectName}".`);
              }
            } catch {
              notify('Failed to load project from workspace.');
            }
          }}
          onDuplicateCloudProject={async (projectKey) => {
            try {
              const res = await authFetch(
                `/api/projects/${encodeURIComponent(projectKey)}/duplicate`,
                { method: 'POST', body: JSON.stringify({}) }
              );
              if (res.ok) {
                await refreshCloudProjects();
                notify('Duplicated saved project.');
              }
            } catch {
              notify('Could not duplicate project.');
            }
          }}
          onDeleteCloudProject={async (projectKey) => {
            try {
              const res = await authFetch(`/api/projects/${encodeURIComponent(projectKey)}`, {
                method: 'DELETE',
              });
              if (res.ok) {
                await refreshCloudProjects();
                notify('Deleted saved project.');
              }
            } catch {
              notify('Could not delete project.');
            }
          }}
          onLoadTemplate={(kind) => {
            const next =
              kind === 'blank'
                ? createBlankProject()
                : kind === 'verified'
                ? createVerifiedReferenceProject()
                : createAuditSampleProject();
            setProject(next);
            setSelectedSystemId('ALL');
            setHighlightedRecordId(null);
            setPastHistory([]);
            setFutureHistory([]);
            notify(`Loaded ${next.details.projectName}.`);
          }}
          onClose={() => setShowOpenProjectsModal(false)}
        />
      )}

      {showEquipmentLibraryModal && (
        <EquipmentLibraryModal
          catalog={catalog}
          onSaveModel={async (item) => {
            setCatalog((prev) => {
              const idx = prev.findIndex((c) => c.modelNumber === item.modelNumber);
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = item;
                return copy;
              }
              return [...prev, item];
            });
            if (auth.currentUser) {
              const res = await authFetch('/api/catalog', {
                method: 'POST',
                body: JSON.stringify(item),
              });
              if (!res.ok) {
                notify('Saved model locally (cloud catalog sync failed).');
                return;
              }
            }
            notify(`Saved ${item.modelNumber} to Equipment Library.`);
          }}
          onDeleteModel={async (modelNumber) => {
            setCatalog((prev) => prev.filter((c) => c.modelNumber !== modelNumber));
            if (auth.currentUser) {
              await authFetch(`/api/catalog/${encodeURIComponent(modelNumber)}`, {
                method: 'DELETE',
              }).catch(() => {});
            }
            notify(`Removed ${modelNumber} from Equipment Library.`);
          }}
          onImportModels={async (items) => {
            setCatalog((prev) => {
              const map = new Map(prev.map((c) => [c.modelNumber, c]));
              for (const it of items) map.set(it.modelNumber, it);
              return Array.from(map.values());
            });
            if (auth.currentUser) {
              const res = await authFetch('/api/catalog/import', {
                method: 'POST',
                body: JSON.stringify({ items }),
              });
              if (res.ok) {
                const data = (await res.json()) as { items?: CatalogItem[] };
                if (Array.isArray(data.items) && data.items.length > 0) {
                  setCatalog(data.items);
                }
              }
            }
            notify(`Imported ${items.length} verified equipment model(s).`);
          }}
          onClose={() => setShowEquipmentLibraryModal(false)}
        />
      )}

      {showSymbolLibraryModal && (
        <SymbolLibraryModal onClose={() => setShowSymbolLibraryModal(false)} />
      )}

      {showDrawingSettingsModal && (
        <DrawingExportSettingsModal
          settings={project.drawingSettings}
          onSave={(drawingSettings) => {
            updateProject((prev) => ({ ...prev, drawingSettings }));
            notify('Updated drawing & export settings.');
          }}
          onClose={() => setShowDrawingSettingsModal(false)}
        />
      )}

      {showBackupModal && (
        <BackupRestoreModal
          project={project}
          onRestoreProject={(restored) => {
            setProject(restored);
            setSelectedSystemId('ALL');
            setHighlightedRecordId(null);
            setPastHistory([]);
            setFutureHistory([]);
            notify(`Restored backup "${restored.details.projectName}".`);
          }}
          onRecordExport={handleRecordExport}
          onClose={() => setShowBackupModal(false)}
        />
      )}

      {showUserManualModal && (
        <UserManualModal onClose={() => setShowUserManualModal(false)} />
      )}

      {showNewProjectWizard && (
        <NewProjectWizardModal
          initialDetails={project.details}
          catalog={catalog}
          onCreateProject={handleCreateProjectFromWizard}
          onClose={() => setShowNewProjectWizard(false)}
        />
      )}

      {showDischargeModal && (
        <DischargeSelectionModal
          currentDischarge={project.details.dischargeType}
          catalog={catalog}
          onSelect={handleSwitchDischargeType}
          onClose={() => setShowDischargeModal(false)}
        />
      )}

      {showPrintModal && (
        <PrintDrawingModal
          project={project}
          summary={summary}
          selectedSystemId={selectedSystemId}
          onRecordExport={handleRecordExport}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {showCapacitySelectionModal && (
        <CapacitySelectionModal
          details={project.details}
          catalog={catalog}
          standards={standards}
          activeSystemLabel={
            activeSystemObj
              ? `Sys ${activeSystemObj.systemNumber} — ${activeSystemObj.name}`
              : 'Sys 1 — Main Zone'
          }
          onApplySelection={handleApplyCapacitySelection}
          onClose={() => setShowCapacitySelectionModal(false)}
        />
      )}

      {showTechnicalStandardsModal && (
        <TechnicalStandardsModal
          standards={standards}
          isAdmin={isAdmin}
          userEmail={user?.email}
          onSaveRow={async (tableKey: TechnicalStandardTableKey, row: Record<string, unknown>) => {
            const res = await authFetch(`/api/standards/${encodeURIComponent(tableKey)}`, {
              method: 'POST',
              body: JSON.stringify(row),
            });
            const data = (await res.json().catch(() => ({}))) as {
              error?: string;
              standards?: TechnicalStandardsBundle;
            };
            if (!res.ok) {
              throw new Error(data.error || `Failed (${res.status}) updating technical standard.`);
            }
            if (data.standards) {
              setStandards(data.standards);
            } else {
              await refreshStandards();
            }
            notify('Saved Blue Star technical standard row to PostgreSQL.');
          }}
          onDeleteRow={async (tableKey: TechnicalStandardTableKey, id: number) => {
            const res = await authFetch(
              `/api/standards/${encodeURIComponent(tableKey)}/${id}`,
              { method: 'DELETE' }
            );
            const data = (await res.json().catch(() => ({}))) as {
              error?: string;
              standards?: TechnicalStandardsBundle;
            };
            if (!res.ok) {
              throw new Error(data.error || `Failed (${res.status}) deleting standard row.`);
            }
            if (data.standards) {
              setStandards(data.standards);
            } else {
              await refreshStandards();
            }
            notify('Deleted technical standard row.');
          }}
          onClose={() => setShowTechnicalStandardsModal(false)}
        />
      )}

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0B2C52] text-white text-xs font-medium px-4 py-2.5 rounded-md shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
