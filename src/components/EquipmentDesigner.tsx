import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  ArrowRightLeft,
  ChevronLeft,
  Copy,
  GitBranch,
  Grid,
  Hand,
  Layers,
  LayoutGrid,
  MapPin,
  Maximize2,
  MousePointer,
  PanelLeft,
  PanelRight,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Sliders,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  VRF_CATALOG,
  formatCapacity,
  formatPipeLength,
  isCatalogItemCompatibleWithDischarge,
  recommendRefnetModel,
} from '../data/catalog';
import {
  AnnotationKind,
  CatalogItem,
  DrawingAnnotation,
  EquipmentItem,
  EquipmentType,
  PipeType,
  RefrigerantPipe,
  TechnicalStandardsBundle,
  VerificationSummary,
  VrfProject,
} from '../types/vrf';
import {
  buildAiDrawingState,
  type AiAction,
  type AiExecutionResult,
} from '../utils/aiDrawingExecutor';
import { computeDownstreamCapacityKw } from '../utils/verificationEngine';
import { AiCommandBar } from './AiCommandBar';
import { CAD_TOOLBAR_ITEMS, ProductThumb } from './CadSymbols';
import { IduSelectionModal } from './IduSelectionModal';

interface EquipmentDesignerProps {
  project: VrfProject;
  catalog: CatalogItem[];
  standards?: TechnicalStandardsBundle;
  summary: VerificationSummary;
  selectedSystemId: string;
  initialSubView?: 'sld' | 'floor';
  highlightedRecordId: string | null;
  onSelectHighlight: (recordId: string | null) => void;
  onSelectSystem: (systemId: string) => void;
  onNewSystem: () => void;
  onOpenProjectSettings: () => void;
  onOpenDischargeSelection: () => void;
  onPrintDrawing: () => void;
  onAutoArrangeLayout: () => void;
  onPlaceEquipmentAt: (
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
  ) => void;
  onUpdateEquipment: (recordId: string, patch: Partial<EquipmentItem>) => void;
  onCopyEquipment: (recordId: string) => void;
  onCopyMultipleEquipment: (recordIds: string[]) => void;
  onMoveEquipmentSystem: (recordId: string, targetSystemId: string) => void;
  onDeleteEquipment: (recordId: string) => void;
  onDeleteMultipleEquipment: (recordIds: string[]) => void;
  onChangeSystemOduModel: (systemId: string, newOduModel: string) => void;
  onAddPipe: (pipe: RefrigerantPipe) => void;
  onUpdatePipe: (pipeId: string, patch: Partial<RefrigerantPipe>) => void;
  onDeletePipe: (pipeId: string) => void;
  onAddAnnotation: (ann: DrawingAnnotation) => void;
  onDeleteAnnotation: (id: string) => void;
  onToggleDrawingPresence: (recordId: string, view: 'sld' | 'floor') => void;
  onUpdatePosition: (recordId: string, view: 'sld' | 'floor', x: number, y: number) => void;
  onBatchUpdatePositions: (
    updates: { recordId: string; x: number; y: number }[],
    view: 'sld' | 'floor'
  ) => void;
  onFixDuplicateId: (recordId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onZoomChange?: (zoom: number) => void;
  onOpenCapacitySelection?: () => void;
  onExecuteAiActions?: (actions: AiAction[]) => AiExecutionResult;
}

type PipeSubMode =
  | 'branch'
  | 'horizontal'
  | 'vertical'
  | 'elbow'
  | 'odu_conn'
  | 'idu_conn'
  | 'refnet_conn'
  | 'angled';

type ToolMode =
  | { kind: 'select' }
  | { kind: 'pan' }
  | {
      kind: 'place_equipment';
      category: string;
      modelNumber: string;
      typeName: string;
      label: string;
    }
  | { kind: 'draw_pipe'; pipeType: PipeType }
  | { kind: 'annotate'; annKind: AnnotationKind };

export const EquipmentDesigner: React.FC<EquipmentDesignerProps> = ({
  project,
  catalog,
  standards,
  summary,
  selectedSystemId,
  initialSubView = 'sld',
  highlightedRecordId,
  onSelectHighlight,
  onSelectSystem,
  onNewSystem,
  onOpenProjectSettings,
  onOpenDischargeSelection,
  onPrintDrawing,
  onAutoArrangeLayout,
  onPlaceEquipmentAt,
  onUpdateEquipment,
  onCopyEquipment,
  onCopyMultipleEquipment,
  onMoveEquipmentSystem,
  onDeleteEquipment,
  onDeleteMultipleEquipment,
  onChangeSystemOduModel,
  onAddPipe,
  onUpdatePipe,
  onDeletePipe,
  onAddAnnotation,
  onDeleteAnnotation,
  onToggleDrawingPresence,
  onUpdatePosition,
  onBatchUpdatePositions,
  onFixDuplicateId,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onToggleGrid,
  onToggleSnap,
  onZoomChange,
  onOpenCapacitySelection,
  onExecuteAiActions,
}) => {
  const effectiveCatalog = catalog.length ? catalog : VRF_CATALOG;
  const catalogByModel = useMemo(
    () => new Map(effectiveCatalog.map((c) => [c.modelNumber, c])),
    [effectiveCatalog]
  );

  const [showLeftPanel, setShowLeftPanel] = useState<boolean>(false);
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [drawingMode, setDrawingMode] = useState<'sld' | 'floor'>(initialSubView);
  const [tool, setTool] = useState<ToolMode>({ kind: 'select' });
  const [activeFloor, setActiveFloor] = useState<string>('ALL');
  const [zoom, setZoom] = useState<number>(() => project.drawingSettings.savedZoom ?? 1);
  const [worldBounds, setWorldBounds] = useState<{
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  }>({ minX: 0, minY: 0, maxX: 2200, maxY: 1400 });
  const [panningStart, setPanningStart] = useState<{
    mx: number;
    my: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const scrollAdjustRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [inspectorWidth, setInspectorWidth] = useState<number>(305);
  const [resizingPanel, setResizingPanel] = useState<boolean>(false);

  // Multi-selection & clipboard
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [clipboardIds, setClipboardIds] = useState<string[]>([]);
  const [marquee, setMarquee] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  // Cursor coords, Change ODU popover, and Drag-from-Toolbar state
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showChangeOduPicker, setShowChangeOduPicker] = useState(false);
  const [keepToolActive, setKeepToolActive] = useState(false);
  const [dropPreview, setDropPreview] = useState<{
    x: number;
    y: number;
    category: string;
    modelNumber: string;
    typeName: string;
    label: string;
  } | null>(null);
  const draggingPaletteToolRef = useRef<{
    category: string;
    modelNumber: string;
    typeName: string;
    label: string;
  } | null>(null);
  const justFinishedMarqueeRef = useRef(false);

  // Pipe drawing draft state (H-Pipe, V-Pipe, Branch, Elbow, ODU/IDU/Refnet Conn, Angled)
  const [pipeRouting, setPipeRouting] = useState<PipeSubMode>('branch');
  const [showDualLiquidGas, setShowDualLiquidGas] = useState<boolean>(
    project.details.designCondition.systemType !== 'Cooling Only'
  );
  const [pipeDraftStart, setPipeDraftStart] = useState<{
    equipmentId: string;
    x: number;
    y: number;
    dragStarted?: boolean;
  } | null>(null);
  const [pipeWaypoints, setPipeWaypoints] = useState<{ x: number; y: number }[]>([]);
  const [selectedPipeId, setSelectedPipeId] = useState<string | null>(null);
  const [pipeWarning, setPipeWarning] = useState<string | null>(null);

  // Dimension/Text annotation
  const [annTextInput, setAnnTextInput] = useState<string>('FLOOR 1');
  const [dimStart, setDimStart] = useState<{ x: number; y: number } | null>(null);

  // Dragging single or multi-selected nodes
  const [dragState, setDragState] = useState<{
    anchorId: string;
    startCanvasX: number;
    startCanvasY: number;
    origins: { recordId: string; x: number; y: number }[];
  } | null>(null);

  const [defaultFloor, setDefaultFloor] = useState<string>('Floor 1');
  const [defaultRoom, setDefaultRoom] = useState<string>('Zone A');

  // Pending Equipment Placement Dialog (asks TR, Location & Meters when placing products)
  const [pendingPlacement, setPendingPlacement] = useState<{
    category: string;
    modelNumber: string;
    typeName: string;
    label: string;
    x: number;
    y: number;
    view: 'sld' | 'floor';
    capacityTr: string;
    capacityKw: number;
    floor: string;
    room: string;
    roomNumber: string;
    pipeLengthM: string;
    elevationM: string;
    connectFromEquipmentId: string;
  } | null>(null);

  // Pending Pipe Connection Dialog (Piping Data: Actual Pipe Length, Elbows, Right/Left)
  const [pendingPipe, setPendingPipe] = useState<{
    editingPipeId?: string;
    systemId: string;
    fromEquipmentId: string;
    toEquipmentId: string;
    pipeType: PipeType;
    diameterMm: number;
    gasDiameterMm: number;
    lengthM: string;
    lengthSource: 'manual' | 'calibrated';
    elevationM: string;
    elbowCount: string;
    branchDirection: 'Right' | 'Left';
    waypoints: { x: number; y: number }[];
  } | null>(null);

  // Catalog-validated IDU Selection Modal (triggered on IDU toolbar click OR drag-and-drop)
  const [iduPickerTarget, setIduPickerTarget] = useState<{
    label: string;
    typeName: EquipmentType;
    dropX?: number;
    dropY?: number;
  } | null>(null);

  // Optional non-destructive reference image overlay uploaded through AI Command Bar
  const [referenceOverlayUrl, setReferenceOverlayUrl] = useState<string | null>(null);
  const [showReferenceOverlay, setShowReferenceOverlay] = useState<boolean>(false);

  const canvasViewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDrawingMode(initialSubView);
  }, [initialSubView]);

  // Restore saved zoom whenever opening or switching projects
  useEffect(() => {
    setZoom(project.drawingSettings.savedZoom ?? 1);
  }, [project.id]);

  // Sync zoom adjustments back into drawingSettings without cluttering undo history
  useEffect(() => {
    if (onZoomChange && project.drawingSettings.savedZoom !== zoom) {
      onZoomChange(zoom);
    }
  }, [zoom, onZoomChange, project.drawingSettings.savedZoom]);

  // Keep single highlightedRecordId synchronized into selectedRecordIds
  useEffect(() => {
    if (highlightedRecordId && !selectedRecordIds.includes(highlightedRecordId)) {
      setSelectedRecordIds([highlightedRecordId]);
    } else if (!highlightedRecordId && selectedRecordIds.length === 1) {
      setSelectedRecordIds([]);
    }
  }, [highlightedRecordId]);

  const activeSystemId =
    selectedSystemId === 'ALL' ? project.systems[0]?.id || 'SYS-1' : selectedSystemId;
  const activeSystem =
    project.systems.find((s) => s.id === activeSystemId) || project.systems[0];

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Y / Ctrl+C / Ctrl+V / Delete / Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedRecordIds.length > 0) {
          e.preventDefault();
          setClipboardIds([...selectedRecordIds]);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (clipboardIds.length > 0) {
          e.preventDefault();
          onCopyMultipleEquipment(clipboardIds);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedPipeId) {
          e.preventDefault();
          onDeletePipe(selectedPipeId);
          setSelectedPipeId(null);
        } else if (selectedRecordIds.length > 1) {
          e.preventDefault();
          onDeleteMultipleEquipment(selectedRecordIds);
          setSelectedRecordIds([]);
        } else if (highlightedRecordId) {
          e.preventDefault();
          onDeleteEquipment(highlightedRecordId);
          setSelectedRecordIds([]);
        }
      } else if (e.key === 'Escape') {
        setTool({ kind: 'select' });
        setPipeDraftStart(null);
        setPipeWaypoints([]);
        setDimStart(null);
        setMarquee(null);
        setShowChangeOduPicker(false);
        setPendingPlacement(null);
        setPendingPipe(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    onUndo,
    onRedo,
    selectedRecordIds,
    clipboardIds,
    selectedPipeId,
    highlightedRecordId,
    onCopyMultipleEquipment,
    onDeleteMultipleEquipment,
    onDeleteEquipment,
    onDeletePipe,
  ]);

  // Resizable right panel drag handler
  useEffect(() => {
    if (!resizingPanel) return;
    const onMove = (e: MouseEvent) => {
      const next = Math.max(270, Math.min(480, window.innerWidth - e.clientX - 24));
      setInspectorWidth(next);
    };
    const onUp = () => setResizingPanel(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [resizingPanel]);

  // Ensure drag/pan/marquee always ends cleanly even if mouse is released outside canvas
  useEffect(() => {
    if (!dragState && !panningStart && !marquee) return;
    const onGlobalUp = () => {
      setDragState(null);
      setPanningStart(null);
      setMarquee(null);
    };
    window.addEventListener('mouseup', onGlobalUp);
    return () => window.removeEventListener('mouseup', onGlobalUp);
  }, [dragState, panningStart, marquee]);

  const floors = useMemo(() => {
    const set = new Set<string>(['Terrace', 'Floor 1', 'Floor 2', 'Floor 3']);
    project.equipment.forEach((e) => {
      if (e.floor) set.add(e.floor);
    });
    return Array.from(set);
  }, [project.equipment]);

  const visibleEquipment = useMemo(() => {
    return project.equipment.filter((item) => {
      if (selectedSystemId !== 'ALL' && item.systemId !== selectedSystemId) return false;
      if (drawingMode === 'floor' && activeFloor !== 'ALL' && item.floor !== activeFloor) {
        return false;
      }
      return true;
    });
  }, [project.equipment, selectedSystemId, drawingMode, activeFloor]);

  const placedItems = useMemo(() => {
    return visibleEquipment.filter((i) => (drawingMode === 'sld' ? i.inSld : i.inFloorLayout));
  }, [visibleEquipment, drawingMode]);

  const unplacedItems = useMemo(() => {
    return visibleEquipment.filter((i) => (drawingMode === 'sld' ? !i.inSld : !i.inFloorLayout));
  }, [visibleEquipment, drawingMode]);

  const visiblePipes = useMemo(() => {
    if (drawingMode !== 'sld') return [];
    return project.pipes.filter(
      (p) => selectedSystemId === 'ALL' || p.systemId === selectedSystemId
    );
  }, [project.pipes, selectedSystemId, drawingMode]);

  const visibleAnnotations = useMemo(() => {
    return project.annotations.filter(
      (a) => selectedSystemId === 'ALL' || a.systemId === selectedSystemId
    );
  }, [project.annotations, selectedSystemId]);

  const duplicateTagSet = useMemo(() => {
    const counts = new Map<string, number>();
    project.equipment.forEach((e) => {
      const k = e.equipmentId.trim().toUpperCase();
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    const dups = new Set<string>();
    counts.forEach((c, k) => {
      if (c > 1) dups.add(k);
    });
    return dups;
  }, [project.equipment]);

  const selectedItem =
    project.equipment.find((e) => e.recordId === highlightedRecordId) || null;
  const selectedPipe =
    project.pipes.find((p) => p.pipeId === selectedPipeId) || null;

  // 4-Directional Automatic Workspace Expansion without shifting or distorting existing items
  useEffect(() => {
    const EDGE_MARGIN = 220;
    const EXPAND_STEP = 600;
    let reqMinX = worldBounds.minX;
    let reqMinY = worldBounds.minY;
    let reqMaxX = worldBounds.maxX;
    let reqMaxY = worldBounds.maxY;

    const includeX = (x: number, w = 130) => {
      while (x - EDGE_MARGIN < reqMinX) reqMinX -= EXPAND_STEP;
      while (x + w + EDGE_MARGIN > reqMaxX) reqMaxX += EXPAND_STEP;
    };
    const includeY = (y: number, h = 60) => {
      while (y - EDGE_MARGIN < reqMinY) reqMinY -= EXPAND_STEP;
      while (y + h + EDGE_MARGIN > reqMaxY) reqMaxY += EXPAND_STEP;
    };

    for (const it of placedItems) {
      const px = drawingMode === 'sld' ? it.sldX : it.floorX;
      const py = drawingMode === 'sld' ? it.sldY : it.floorY;
      includeX(px, 124);
      includeY(py, 54);
    }
    for (const p of visiblePipes) {
      for (const wp of p.waypoints || []) {
        includeX(wp.x, 24);
        includeY(wp.y, 24);
      }
    }
    for (const ann of visibleAnnotations) {
      includeX(ann.x, 120);
      includeY(ann.y, 30);
      if (ann.x2 !== undefined) includeX(ann.x2, 40);
      if (ann.y2 !== undefined) includeY(ann.y2, 40);
    }
    if (dropPreview) {
      includeX(dropPreview.x, 124);
      includeY(dropPreview.y, 54);
    }

    if (
      reqMinX !== worldBounds.minX ||
      reqMinY !== worldBounds.minY ||
      reqMaxX !== worldBounds.maxX ||
      reqMaxY !== worldBounds.maxY
    ) {
      scrollAdjustRef.current.dx += (worldBounds.minX - reqMinX) * zoom;
      scrollAdjustRef.current.dy += (worldBounds.minY - reqMinY) * zoom;
      setWorldBounds({ minX: reqMinX, minY: reqMinY, maxX: reqMaxX, maxY: reqMaxY });
    }
  }, [placedItems, visiblePipes, visibleAnnotations, dropPreview, drawingMode, worldBounds, zoom]);

  useLayoutEffect(() => {
    const vp = canvasViewportRef.current;
    if (!vp) return;
    const { dx, dy } = scrollAdjustRef.current;
    if (dx !== 0 || dy !== 0) {
      vp.scrollLeft += dx;
      vp.scrollTop += dy;
      scrollAdjustRef.current = { dx: 0, dy: 0 };
    }
  }, [worldBounds]);

  const snapCoord = (val: number) => {
    if (!project.drawingSettings.snapToGrid) return Math.round(val);
    const g = project.drawingSettings.gridSizePx || 20;
    return Math.round(val / g) * g;
  };

  const toCanvasCoords = (clientX: number, clientY: number, applySnap = true) => {
    const vp = canvasViewportRef.current;
    if (!vp) return { x: 100, y: 100 };
    const rect = vp.getBoundingClientRect();
    const rawX = (clientX - rect.left + vp.scrollLeft) / zoom + worldBounds.minX;
    const rawY = (clientY - rect.top + vp.scrollTop) / zoom + worldBounds.minY;
    return applySnap
      ? { x: snapCoord(rawX), y: snapCoord(rawY) }
      : { x: Math.round(rawX), y: Math.round(rawY) };
  };

  const handleZoomToFit = () => {
    const vp = canvasViewportRef.current;
    if (!vp) return;
    if (placedItems.length === 0 && visibleAnnotations.length === 0) {
      setZoom(1);
      vp.scrollTo({ left: Math.max(0, -worldBounds.minX), top: Math.max(0, -worldBounds.minY), behavior: 'smooth' });
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const it of placedItems) {
      const px = drawingMode === 'sld' ? it.sldX : it.floorX;
      const py = drawingMode === 'sld' ? it.sldY : it.floorY;
      minX = Math.min(minX, px);
      minY = Math.min(minY, py);
      maxX = Math.max(maxX, px + 130);
      maxY = Math.max(maxY, py + 60);
    }
    for (const ann of visibleAnnotations) {
      minX = Math.min(minX, ann.x);
      minY = Math.min(minY, ann.y);
      maxX = Math.max(maxX, (ann.x2 ?? ann.x) + 100);
      maxY = Math.max(maxY, (ann.y2 ?? ann.y) + 28);
    }
    const pad = 80;
    const contentW = Math.max(240, maxX - minX + pad * 2);
    const contentH = Math.max(180, maxY - minY + pad * 2);
    const fitZoom = Math.max(
      0.25,
      Math.min(1.6, Number(Math.min((vp.clientWidth - 24) / contentW, (vp.clientHeight - 24) / contentH).toFixed(2)))
    );
    setZoom(fitZoom);
    requestAnimationFrame(() => {
      const boxCenterX = (minX + maxX) / 2;
      const boxCenterY = (minY + maxY) / 2;
      const targetLeft = (boxCenterX - worldBounds.minX) * fitZoom - vp.clientWidth / 2;
      const targetTop = (boxCenterY - worldBounds.minY) * fitZoom - vp.clientHeight / 2;
      vp.scrollTo({ left: Math.max(0, targetLeft), top: Math.max(0, targetTop), behavior: 'smooth' });
    });
  };

  const handleResetView = () => {
    setZoom(1);
    const vp = canvasViewportRef.current;
    if (vp) {
      requestAnimationFrame(() => {
        vp.scrollTo({ left: Math.max(0, -worldBounds.minX), top: Math.max(0, -worldBounds.minY), behavior: 'smooth' });
      });
    }
  };

  const openPlacementDialog = (
    payload: {
      category: string;
      modelNumber: string;
      typeName: string;
      label: string;
    },
    x: number,
    y: number,
    view: 'sld' | 'floor'
  ) => {
    const matched =
      effectiveCatalog.find((c) => c.modelNumber === payload.modelNumber) ||
      effectiveCatalog.find(
        (c) => c.category === payload.category && c.type === payload.typeName
      ) ||
      effectiveCatalog.find((c) => c.category === payload.category);
    const modelNum = matched?.modelNumber || payload.modelNumber;
    const capKw = matched?.capacityKw ?? 0;
    const capTr = capKw > 0 ? (capKw / 3.517).toFixed(2) : '0';
    const isOdu = payload.category === 'OUTDOOR_UNIT';
    const sysNodes = project.equipment.filter(
      (eq) =>
        eq.systemId === activeSystemId &&
        (eq.category === 'OUTDOOR_UNIT' || eq.category === 'REFRIGERANT_ACCESSORY')
    );
    const defaultParent = !isOdu && sysNodes.length > 0 ? sysNodes[sysNodes.length - 1].equipmentId : '';

    setPendingPlacement({
      category: payload.category,
      modelNumber: modelNum,
      typeName: matched?.type || payload.typeName,
      label: payload.label,
      x,
      y,
      view,
      capacityTr: capTr,
      capacityKw: capKw,
      floor: isOdu ? 'Terrace' : defaultFloor,
      room: isOdu ? 'ODU Deck' : defaultRoom,
      roomNumber: '',
      pipeLengthM: isOdu ? '0' : String(project.details.defaultPipeLengthM ?? 12),
      elevationM: '0',
      connectFromEquipmentId: defaultParent,
    });
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (justFinishedMarqueeRef.current) {
      justFinishedMarqueeRef.current = false;
      return;
    }

    if (tool.kind === 'place_equipment') {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      openPlacementDialog(
        {
          category: tool.category,
          modelNumber: tool.modelNumber,
          typeName: tool.typeName,
          label: tool.label,
        },
        x - 62,
        y - 26,
        drawingMode
      );
      return;
    }

    if (tool.kind === 'draw_pipe' && pipeDraftStart) {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      const last = pipeWaypoints[pipeWaypoints.length - 1] || pipeDraftStart;
      if (pipeRouting === 'horizontal') {
        setPipeWaypoints((prev) => [...prev, { x, y: last.y }]);
      } else if (pipeRouting === 'vertical') {
        setPipeWaypoints((prev) => [...prev, { x: last.x, y }]);
      } else if (pipeRouting === 'angled') {
        setPipeWaypoints((prev) => [...prev, { x, y }]);
      } else {
        const dx = Math.abs(x - last.x);
        const dy = Math.abs(y - last.y);
        const orthoPoint = dx >= dy ? { x, y: last.y } : { x: last.x, y };
        setPipeWaypoints((prev) => [...prev, orthoPoint]);
      }
      return;
    }

    if (tool.kind === 'annotate') {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      if (tool.annKind === 'dimension') {
        if (!dimStart) {
          setDimStart({ x, y });
        } else {
          const distPx = Math.hypot(x - dimStart.x, y - dimStart.y);
          const scale = project.drawingSettings.scalePxPerMeter;
          const label = scale
            ? `${(distPx / scale).toFixed(2)} m`
            : `${Math.round(distPx)} px`;
          onAddAnnotation({
            id: `ann-${Date.now()}`,
            systemId: activeSystemId,
            kind: 'dimension',
            text: annTextInput.trim() ? `${annTextInput.trim()} (${label})` : label,
            x: dimStart.x,
            y: dimStart.y,
            x2: x,
            y2: y,
          });
          setDimStart(null);
          setTool({ kind: 'select' });
        }
      } else {
        onAddAnnotation({
          id: `ann-${Date.now()}`,
          systemId: activeSystemId,
          kind: tool.annKind,
          text: annTextInput.trim() || 'Note',
          x,
          y,
        });
        setTool({ kind: 'select' });
      }
      return;
    }

    // Clicked empty canvas background
    onSelectHighlight(null);
    setSelectedRecordIds([]);
    setSelectedPipeId(null);
  };

  const handlePortClick = (item: EquipmentItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const portX = (drawingMode === 'sld' ? item.sldX : item.floorX) + 62;
    const portY = (drawingMode === 'sld' ? item.sldY : item.floorY) + 28;

    if (tool.kind !== 'draw_pipe') {
      if (e.shiftKey) {
        setSelectedRecordIds((prev) =>
          prev.includes(item.recordId)
            ? prev.filter((id) => id !== item.recordId)
            : [...prev, item.recordId]
        );
      } else {
        setSelectedRecordIds([item.recordId]);
      }
      onSelectHighlight(item.recordId);
      setSelectedPipeId(null);
      return;
    }

    if (!pipeDraftStart) {
      setPipeDraftStart({ equipmentId: item.equipmentId, x: portX, y: portY });
      setPipeWaypoints([]);
      setPipeWarning(null);
      return;
    }

    if (pipeDraftStart.equipmentId === item.equipmentId) {
      if (pipeDraftStart.dragStarted) {
        setPipeDraftStart({ ...pipeDraftStart, dragStarted: false });
        return;
      }
      setPipeDraftStart(null);
      setPipeWaypoints([]);
      return;
    }

    const fromItem = project.equipment.find(
      (eq) => eq.equipmentId === pipeDraftStart.equipmentId && eq.systemId === item.systemId
    );

    if (!fromItem) {
      setPipeWarning('Cannot pipe across different VRF systems.');
      return;
    }

    if (
      fromItem.category === 'INDOOR_UNIT' &&
      item.category === 'INDOOR_UNIT' &&
      tool.pipeType !== 'Oil Equalising'
    ) {
      setPipeWarning(
        `Invalid connection blocked: ${fromItem.equipmentId} cannot feed ${item.equipmentId} directly. Place a Refnet/Y-Branch joint first.`
      );
      setPipeDraftStart(null);
      setPipeWaypoints([]);
      return;
    }

    const allPts = [
      { x: pipeDraftStart.x, y: pipeDraftStart.y },
      ...pipeWaypoints,
      { x: portX, y: portY },
    ];
    let pixelLen = 0;
    for (let i = 1; i < allPts.length; i += 1) {
      pixelLen += Math.hypot(allPts[i].x - allPts[i - 1].x, allPts[i].y - allPts[i - 1].y);
    }
    const scale = project.drawingSettings.scalePxPerMeter;
    const initialLenM = scale
      ? Number((pixelLen / scale).toFixed(2))
      : item.pipeLengthM !== undefined && item.pipeLengthM > 0
      ? item.pipeLengthM
      : project.details.defaultPipeLengthM ?? 12.0;

    const autoPipeType: PipeType =
      pipeRouting === 'odu_conn' &&
      fromItem.category === 'OUTDOOR_UNIT' &&
      item.category === 'OUTDOOR_UNIT'
        ? 'Oil Equalising'
        : tool.pipeType;

    const computedElbows = Math.max(
      pipeWaypoints.length,
      pipeRouting === 'elbow' ? Math.max(1, pipeWaypoints.length) : 0,
      project.details.defaultElbows ?? 0
    );

    setPendingPipe({
      systemId: item.systemId,
      fromEquipmentId: fromItem.equipmentId,
      toEquipmentId: item.equipmentId,
      pipeType: autoPipeType,
      diameterMm: item.category === 'INDOOR_UNIT' && item.capacityKw <= 5.6 ? 6.4 : 9.5,
      gasDiameterMm: item.category === 'INDOOR_UNIT' && item.capacityKw <= 5.6 ? 12.7 : 15.9,
      lengthM: String(initialLenM),
      lengthSource: scale ? 'calibrated' : 'manual',
      elevationM: String(item.elevationM ?? 0),
      elbowCount: String(computedElbows),
      branchDirection: 'Right',
      waypoints: pipeWaypoints,
    });
    setPipeDraftStart(null);
    setPipeWaypoints([]);
    setPipeWarning(null);
  };

  const handleViewportMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const coords = toCanvasCoords(e.clientX, e.clientY, false);
    setCursorPos(coords);

    if (panningStart && canvasViewportRef.current) {
      canvasViewportRef.current.scrollLeft = panningStart.scrollLeft - (e.clientX - panningStart.mx);
      canvasViewportRef.current.scrollTop = panningStart.scrollTop - (e.clientY - panningStart.my);
      return;
    }

    if (marquee) {
      setMarquee({ ...marquee, x2: coords.x, y2: coords.y });
      return;
    }

    if (dragState) {
      const snapped = toCanvasCoords(e.clientX, e.clientY, true);
      const dx = snapped.x - dragState.startCanvasX;
      const dy = snapped.y - dragState.startCanvasY;
      if (dragState.origins.length === 1) {
        onUpdatePosition(
          dragState.origins[0].recordId,
          drawingMode,
          snapCoord(dragState.origins[0].x + dx),
          snapCoord(dragState.origins[0].y + dy)
        );
      } else {
        onBatchUpdatePositions(
          dragState.origins.map((o) => ({
            recordId: o.recordId,
            x: snapCoord(o.x + dx),
            y: snapCoord(o.y + dy),
          })),
          drawingMode
        );
      }
    }
  };

  const handleViewportMouseUp = () => {
    if (marquee) {
      const minX = Math.min(marquee.x1, marquee.x2);
      const maxX = Math.max(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const maxY = Math.max(marquee.y1, marquee.y2);
      if (maxX - minX > 8 || maxY - minY > 8) {
        justFinishedMarqueeRef.current = true;
        const hitIds = placedItems
          .filter((item) => {
            const x = drawingMode === 'sld' ? item.sldX : item.floorX;
            const y = drawingMode === 'sld' ? item.sldY : item.floorY;
            return x + 124 >= minX && x <= maxX && y + 54 >= minY && y <= maxY;
          })
          .map((i) => i.recordId);
        setSelectedRecordIds(hitIds);
        onSelectHighlight(hitIds[0] || null);
      }
      setMarquee(null);
    }
    setDragState(null);
    setPanningStart(null);
  };

  // Alignment operations for 2+ selected items
  const alignSelected = (
    mode: 'left' | 'centerH' | 'top' | 'middleV' | 'distributeH' | 'distributeV'
  ) => {
    const items = placedItems.filter((i) => selectedRecordIds.includes(i.recordId));
    if (items.length < 2) return;
    const getPos = (i: EquipmentItem) => ({
      x: drawingMode === 'sld' ? i.sldX : i.floorX,
      y: drawingMode === 'sld' ? i.sldY : i.floorY,
    });

    if (mode === 'left') {
      const minX = Math.min(...items.map((i) => getPos(i).x));
      onBatchUpdatePositions(
        items.map((i) => ({ recordId: i.recordId, x: minX, y: getPos(i).y })),
        drawingMode
      );
    } else if (mode === 'centerH') {
      const avgX = Math.round(
        items.reduce((s, i) => s + getPos(i).x, 0) / items.length
      );
      onBatchUpdatePositions(
        items.map((i) => ({ recordId: i.recordId, x: snapCoord(avgX), y: getPos(i).y })),
        drawingMode
      );
    } else if (mode === 'top') {
      const minY = Math.min(...items.map((i) => getPos(i).y));
      onBatchUpdatePositions(
        items.map((i) => ({ recordId: i.recordId, x: getPos(i).x, y: minY })),
        drawingMode
      );
    } else if (mode === 'middleV') {
      const avgY = Math.round(
        items.reduce((s, i) => s + getPos(i).y, 0) / items.length
      );
      onBatchUpdatePositions(
        items.map((i) => ({ recordId: i.recordId, x: getPos(i).x, y: snapCoord(avgY) })),
        drawingMode
      );
    } else if (mode === 'distributeH' && items.length >= 3) {
      const sorted = [...items].sort((a, b) => getPos(a).x - getPos(b).x);
      const minX = getPos(sorted[0]).x;
      const maxX = getPos(sorted[sorted.length - 1]).x;
      const step = (maxX - minX) / (sorted.length - 1);
      onBatchUpdatePositions(
        sorted.map((i, idx) => ({
          recordId: i.recordId,
          x: snapCoord(minX + idx * step),
          y: getPos(i).y,
        })),
        drawingMode
      );
    } else if (mode === 'distributeV' && items.length >= 3) {
      const sorted = [...items].sort((a, b) => getPos(a).y - getPos(b).y);
      const minY = getPos(sorted[0]).y;
      const maxY = getPos(sorted[sorted.length - 1]).y;
      const step = (maxY - minY) / (sorted.length - 1);
      onBatchUpdatePositions(
        sorted.map((i, idx) => ({
          recordId: i.recordId,
          x: getPos(i).x,
          y: snapCoord(minY + idx * step),
        })),
        drawingMode
      );
    }
  };

  const selectedRefnetDownstreamKw = useMemo(() => {
    if (!selectedItem || selectedItem.category !== 'REFRIGERANT_ACCESSORY') return 0;
    return computeDownstreamCapacityKw(
      selectedItem.equipmentId,
      selectedItem.systemId,
      project.equipment,
      project.pipes
    );
  }, [selectedItem, project.equipment, project.pipes]);

  const activeSysSummary = summary.systemCapacities.find(
    (s) => s.systemId === activeSystem?.id
  );

  // Available catalog models matching active placement tool & active discharge type
  const placementCompatibleModels = useMemo(() => {
    if (tool.kind !== 'place_equipment') return [];
    const byDischarge = effectiveCatalog.filter((c) =>
      isCatalogItemCompatibleWithDischarge(c, project.details.dischargeType)
    );
    const list = byDischarge.filter(
      (c) =>
        c.category === tool.category &&
        (c.type === tool.typeName ||
          tool.category === 'OUTDOOR_UNIT' ||
          tool.category === 'REFRIGERANT_ACCESSORY')
    );
    if (list.length > 0) return list;
    const catFallback = byDischarge.filter((c) => c.category === tool.category);
    return catFallback.length > 0
      ? catFallback
      : effectiveCatalog.filter((c) => c.category === tool.category);
  }, [tool, effectiveCatalog, project.details.dischargeType]);

  const oduCatalogModels = useMemo(() => {
    const filtered = effectiveCatalog.filter(
      (c) =>
        c.category === 'OUTDOOR_UNIT' &&
        isCatalogItemCompatibleWithDischarge(c, project.details.dischargeType)
    );
    return filtered.length > 0
      ? filtered
      : effectiveCatalog.filter((c) => c.category === 'OUTDOOR_UNIT');
  }, [effectiveCatalog, project.details.dischargeType]);

  const selectedPipeCatalogMatch = useMemo(() => {
    if (!selectedItem) return undefined;
    return effectiveCatalog.find((c) => c.modelNumber === selectedItem.modelNumber);
  }, [selectedItem, effectiveCatalog]);

  return (
    <div className="space-y-1.5">
      {/* Classic Blue Star VRF VS Dark Navy CAD Equipment & Pipe Toolbar + Cool-Grey CAD Sub-Bar */}
      <div className="bg-[#001B6B] text-white rounded-[2px] border border-[#00124A] overflow-visible relative">
        <div className="px-2 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto min-w-0 flex-1">
            {/* Amber Change ODU + White Diversity Box */}
            <div className="relative shrink-0 flex items-center gap-1.5 pr-2 mr-0.5 border-r border-white/25">
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  const defaultOdu = oduCatalogModels[0];
                  const payload = {
                    category: 'OUTDOOR_UNIT',
                    modelNumber: defaultOdu?.modelNumber || 'IVRFB-20 TCN',
                    typeName: defaultOdu?.type || 'Individual Outdoor Unit',
                    label: `${defaultOdu?.modelNumber || 'ODU'}`,
                  };
                  draggingPaletteToolRef.current = payload;
                  e.dataTransfer.setData('application/vrf-tool', JSON.stringify(payload));
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onDragEnd={() => {
                  draggingPaletteToolRef.current = null;
                  setDropPreview(null);
                }}
                onClick={() => setShowChangeOduPicker((v) => !v)}
                className="px-2 py-1.5 rounded-[2px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[10.5px] leading-tight text-center min-w-[54px] border border-amber-500 cursor-grab active:cursor-grabbing"
                title="Click to choose ODU model, or drag directly onto canvas"
              >
                Change
                <br />
                ODU
              </button>
              <div className="text-center min-w-[52px]">
                <div className="text-[10px] font-semibold text-white mb-0.5">Diversity</div>
                <div className="flex items-center justify-center gap-1">
                  <span className="bg-white text-slate-900 font-mono text-xs font-bold px-1.5 py-0.5 rounded-[1px] border border-[#94A3B8] min-w-[38px] tabular-nums">
                    {activeSysSummary ? activeSysSummary.connectedRatioPct.toFixed(0) : '0'}
                  </span>
                  <span className="text-xs font-bold text-white">%</span>
                </div>
              </div>
            </div>

            {CAD_TOOLBAR_ITEMS.filter((i) => i.id !== 'odu').map((item) => {
              const isActive =
                (item.category === 'PIPE' && tool.kind === 'draw_pipe') ||
                (item.category !== 'PIPE' &&
                  tool.kind === 'place_equipment' &&
                  tool.typeName === item.typeName);
              const firstMatch =
                item.category !== 'PIPE'
                  ? effectiveCatalog.find(
                      (c) =>
                        c.category === item.category &&
                        c.type === item.typeName &&
                        isCatalogItemCompatibleWithDischarge(c, project.details.dischargeType)
                    ) ||
                    effectiveCatalog.find(
                      (c) => c.category === item.category && c.type === item.typeName
                    ) ||
                    effectiveCatalog.find((c) => c.modelNumber === item.defaultModel)
                  : undefined;

              return (
                <button
                  key={item.id}
                  type="button"
                  draggable={item.category !== 'PIPE'}
                  onDragStart={(e) => {
                    if (item.category === 'PIPE') return;
                    const payload = {
                      category: item.category,
                      modelNumber: firstMatch?.modelNumber || item.defaultModel,
                      typeName: item.typeName,
                      label: item.label,
                    };
                    draggingPaletteToolRef.current = payload;
                    e.dataTransfer.setData('application/vrf-tool', JSON.stringify(payload));
                    e.dataTransfer.effectAllowed = 'copy';
                    setShowChangeOduPicker(false);
                  }}
                  onDragEnd={() => {
                    draggingPaletteToolRef.current = null;
                    setDropPreview(null);
                  }}
                  onClick={() => {
                    setShowChangeOduPicker(false);
                    if (item.category === 'PIPE') {
                      setTool({ kind: 'draw_pipe', pipeType: 'Liquid' });
                      setPipeDraftStart(null);
                      setPipeWaypoints([]);
                    } else if (item.category === 'INDOOR_UNIT') {
                      setIduPickerTarget({
                        label: item.label,
                        typeName: item.typeName as EquipmentType,
                      });
                    } else {
                      setTool({
                        kind: 'place_equipment',
                        category: item.category,
                        modelNumber: firstMatch?.modelNumber || item.defaultModel,
                        typeName: item.typeName,
                        label: item.label,
                      });
                    }
                  }}
                  title={
                    item.category === 'PIPE'
                      ? `${item.label} — Click or drag between units to connect pipe`
                      : `${item.label} — Drag onto canvas OR click to inspect specs & place`
                  }
                  className={`flex flex-col items-center justify-center px-1.5 py-1 rounded-[2px] min-w-[46px] shrink-0 transition-colors ${
                    item.category !== 'PIPE' ? 'cursor-grab active:cursor-grabbing' : ''
                  } ${
                    isActive
                      ? 'bg-[#0052A5] text-white ring-1 ring-amber-300'
                      : 'hover:bg-white/15 text-white'
                  }`}
                >
                  <div className="bg-white border border-[#94A3B8] rounded-[1px] p-0.5 mb-0.5">
                    <ProductThumb
                      type={item.typeName}
                      category={item.category}
                      imageDataUrl={firstMatch?.imageDataUrl}
                      size={22}
                    />
                  </div>
                  <span className="text-[9.5px] font-medium whitespace-nowrap leading-tight">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right-hand 3-Line Piping Telemetry Box (Matching Reference Screenshot) */}
          {activeSystem && (
            <div className="hidden lg:block shrink-0 border border-white/80 bg-[#001452] px-2.5 py-1 text-[10.5px] font-mono leading-snug tabular-nums min-w-[198px]">
              <div className="flex justify-between gap-2">
                <span className="text-sky-100">Total Piping Len :</span>
                <strong className="text-white">{activeSystem.pipingLimits.totalPipingMaxM}m</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-sky-100">Used Piping Len :</span>
                <strong className="text-white">{activeSystem.pipingActuals.totalPipingM.toFixed(1)}m</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-sky-100">Remaining Piping Len :</span>
                <strong className="text-white">
                  {Math.max(
                    0,
                    activeSystem.pipingLimits.totalPipingMaxM -
                      activeSystem.pipingActuals.totalPipingM
                  ).toFixed(1)}
                  m
                </strong>
              </div>
            </div>
          )}
        </div>

        {/* Change / Place ODU Picker Popover */}
        {showChangeOduPicker && (
          <div className="absolute left-2 top-[68px] z-40 w-80 bg-[#ECEEF2] text-slate-900 border border-[#64748B] rounded-[2px] shadow-xl overflow-hidden text-xs">
            <div className="font-semibold text-white bg-[#001B6B] px-3 py-1.5 flex items-center justify-between">
              <span>ODU Selection ({activeSystem?.name || 'All'})</span>
              <button
                type="button"
                onClick={() => setShowChangeOduPicker(false)}
                className="text-white/80 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="p-2.5 space-y-1.5 max-h-60 overflow-y-auto">
              {oduCatalogModels.map((odu) => (
                <div
                  key={odu.modelNumber}
                  draggable
                  onDragStart={(e) => {
                    const payload = {
                      category: 'OUTDOOR_UNIT',
                      modelNumber: odu.modelNumber,
                      typeName: odu.type,
                      label: `${odu.modelNumber} ODU`,
                    };
                    draggingPaletteToolRef.current = payload;
                    e.dataTransfer.setData('application/vrf-tool', JSON.stringify(payload));
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onDragEnd={() => {
                    draggingPaletteToolRef.current = null;
                    setDropPreview(null);
                  }}
                  className="p-2 bg-white border border-[#94A3B8] rounded-[2px] hover:border-[#001B6B] flex items-center justify-between gap-2 cursor-grab"
                >
                  <div>
                    <div className="font-mono font-bold text-slate-900">{odu.modelNumber}</div>
                    <div className="text-[11px] text-slate-600">
                      {odu.hp ? `${odu.hp} HP · ` : ''}
                      {formatCapacity(odu.capacityKw, project.uom.capacity)} · {odu.type}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setTool({
                          kind: 'place_equipment',
                          category: 'OUTDOOR_UNIT',
                          modelNumber: odu.modelNumber,
                          typeName: odu.type,
                          label: `${odu.modelNumber} ODU`,
                        });
                        setShowChangeOduPicker(false);
                      }}
                      className="px-2 py-0.5 bg-[#001B6B] text-white rounded-[2px] text-[10px] font-medium"
                    >
                      Place on Canvas
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (activeSystem) {
                          onChangeSystemOduModel(activeSystem.id, odu.modelNumber);
                        }
                        setShowChangeOduPicker(false);
                      }}
                      className="px-2 py-0.5 border border-[#94A3B8] bg-white text-slate-800 rounded-[2px] text-[10px]"
                    >
                      Replace Sys ODU
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Classic Cool-Grey CAD Utility & Mode Sub-bar */}
        <div className="px-2.5 py-1 bg-[#DDE2E9] text-slate-900 border-t border-[#94A3B8] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setTool({ kind: 'select' });
                setPipeDraftStart(null);
                setPipeWaypoints([]);
              }}
              className={`px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1 font-medium ${
                tool.kind === 'select'
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
            >
              <MousePointer className="w-3 h-3" />
              Select
            </button>
            <button
              type="button"
              onClick={() => setTool({ kind: 'pan' })}
              className={`px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1 font-medium ${
                tool.kind === 'pan'
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
            >
              <Hand className="w-3 h-3" />
              Pan
            </button>

            {/* Active Equipment Model Picker + Keep Tool toggle */}
            {tool.kind === 'place_equipment' && (
              <div className="inline-flex items-center gap-1.5 bg-[#ECEEF2] border border-[#001B6B] rounded-[2px] px-1.5 py-0.5">
                <span className="text-[11px] font-semibold text-[#001B6B]">Model:</span>
                <select
                  value={tool.modelNumber}
                  onChange={(e) => {
                    const m = effectiveCatalog.find((c) => c.modelNumber === e.target.value);
                    if (m) {
                      setTool({
                        ...tool,
                        modelNumber: m.modelNumber,
                        typeName: m.type,
                      });
                    }
                  }}
                  className="bg-white text-slate-900 text-[11px] rounded-[1px] px-1.5 py-0.5 font-mono border border-[#94A3B8]"
                >
                  {placementCompatibleModels.map((m) => (
                    <option key={m.modelNumber} value={m.modelNumber}>
                      {m.modelNumber}
                      {m.capacityKw > 0 ? ` (${formatCapacity(m.capacityKw, project.uom.capacity)})` : ''}
                      {m.supportedCapacityMaxKw ? ` [<= ${m.supportedCapacityMaxKw}kW]` : ''}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-800 cursor-pointer ml-1">
                  <input
                    type="checkbox"
                    checked={keepToolActive}
                    onChange={(e) => setKeepToolActive(e.target.checked)}
                    className="accent-[#001B6B]"
                  />
                  Multi-Place
                </label>
              </div>
            )}

            {/* Pipe Options: Type + Explicit Pipe Drawing Sub-Tools */}
            {tool.kind === 'draw_pipe' && (
              <div className="inline-flex flex-wrap items-center gap-1">
                <select
                  value={tool.pipeType}
                  onChange={(e) =>
                    setTool({ kind: 'draw_pipe', pipeType: e.target.value as PipeType })
                  }
                  className="bg-white text-slate-900 text-[11px] rounded-[2px] px-1.5 py-0.5 border border-[#001B6B] font-medium"
                >
                  <option value="Liquid">Liquid Pipe</option>
                  <option value="Gas">Gas Pipe</option>
                  <option value="Suction">Suction Pipe</option>
                  <option value="Oil Equalising">Oil Equalising Pipe</option>
                </select>
                {(
                  [
                    { id: 'horizontal', label: 'H-Pipe' },
                    { id: 'vertical', label: 'V-Pipe' },
                    { id: 'branch', label: 'Branch' },
                    { id: 'elbow', label: 'Elbow' },
                    { id: 'odu_conn', label: 'ODU Conn' },
                    { id: 'idu_conn', label: 'IDU Conn' },
                    { id: 'refnet_conn', label: 'Refnet Pt' },
                    { id: 'angled', label: 'Angled' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setPipeRouting(mode.id);
                      if (mode.id === 'odu_conn') {
                        setTool({ kind: 'draw_pipe', pipeType: 'Liquid' });
                      }
                    }}
                    className={`px-1.5 py-0.5 rounded-[2px] border text-[10.5px] font-medium ${
                      pipeRouting === mode.id
                        ? 'bg-amber-400 text-slate-950 border-amber-500 font-bold'
                        : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowDualLiquidGas((v) => !v)}
              className={`px-2 py-0.5 rounded-[2px] border text-[11px] font-medium ${
                showDualLiquidGas
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
              title="Toggle separate Liquid & Gas pipe lines on SLD"
            >
              Dual Liq/Gas
            </button>

            <span className="text-[#94A3B8] mx-0.5">|</span>

            <button
              type="button"
              onClick={() => setTool({ kind: 'annotate', annKind: 'dimension' })}
              className={`px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1 ${
                tool.kind === 'annotate' && tool.annKind === 'dimension'
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
            >
              <Ruler className="w-3 h-3" />
              Dim
            </button>
            <button
              type="button"
              onClick={() => {
                setAnnTextInput('ø15.9 / ø9.5 mm');
                setTool({ kind: 'annotate', annKind: 'text' });
              }}
              className={`px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1 ${
                tool.kind === 'annotate' &&
                tool.annKind === 'text' &&
                annTextInput.includes('ø')
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
              title="Place Pipe Size Callout Label on Drawing"
            >
              <Type className="w-3 h-3" />
              Pipe Label
            </button>
            <button
              type="button"
              onClick={() => {
                setAnnTextInput(selectedItem?.equipmentId || 'IDU-TAG');
                setTool({ kind: 'annotate', annKind: 'text' });
              }}
              className={`px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1 ${
                tool.kind === 'annotate' &&
                tool.annKind === 'text' &&
                !annTextInput.includes('ø')
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
              title="Place Equipment Label on Drawing"
            >
              <Type className="w-3 h-3" />
              Equip Label
            </button>
            {tool.kind === 'annotate' && (
              <input
                type="text"
                value={annTextInput}
                onChange={(e) => setAnnTextInput(e.target.value)}
                placeholder="Label text..."
                className="bg-white border border-[#94A3B8] text-slate-900 px-2 py-0.5 rounded-[2px] text-[11px] w-28"
              />
            )}

            {(selectedPipeId || highlightedRecordId || selectedRecordIds.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  if (selectedPipeId) {
                    onDeletePipe(selectedPipeId);
                    setSelectedPipeId(null);
                  } else if (selectedRecordIds.length > 1) {
                    onDeleteMultipleEquipment(selectedRecordIds);
                    setSelectedRecordIds([]);
                  } else if (highlightedRecordId) {
                    onDeleteEquipment(highlightedRecordId);
                    setSelectedRecordIds([]);
                  }
                }}
                className="px-2 py-0.5 rounded-[2px] border border-red-700 bg-red-600 hover:bg-red-700 text-white font-semibold inline-flex items-center gap-1"
                title="Delete Selected Equipment or Pipe (Delete / Backspace)"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
            )}

            <span className="text-[#94A3B8] mx-0.5">|</span>

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="px-1.5 py-0.5 rounded-[2px] border border-[#94A3B8] bg-white hover:bg-slate-100 disabled:opacity-40"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="px-1.5 py-0.5 rounded-[2px] border border-[#94A3B8] bg-white hover:bg-slate-100 disabled:opacity-40"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3 h-3" />
            </button>

            <span className="text-[#94A3B8] mx-0.5">|</span>

            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.15).toFixed(2))))}
              className="px-1.5 py-0.5 rounded-[2px] border border-[#94A3B8] bg-white hover:bg-slate-100"
              title="Zoom Out"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="px-2 py-0.5 rounded-[2px] border border-[#94A3B8] bg-white hover:bg-slate-100 font-mono text-[11px] tabular-nums inline-flex items-center gap-1"
              title="Reset View (100% Zoom)"
            >
              <RotateCcw className="w-3 h-3" />
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="px-1.5 py-0.5 rounded-[2px] border border-[#94A3B8] bg-white hover:bg-slate-100"
              title="Zoom In"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={handleZoomToFit}
              className="px-2 py-0.5 rounded-[2px] border border-[#94A3B8] bg-white hover:bg-slate-100 inline-flex items-center gap-1 text-[11px]"
              title="Zoom to Fit / Fit All Drawing"
            >
              <Maximize2 className="w-3 h-3" />
              Fit All
            </button>

            <button
              type="button"
              onClick={onToggleGrid}
              className={`px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1 ${
                project.drawingSettings.gridEnabled
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
            >
              <Grid className="w-3 h-3" />
              Grid
            </button>
            <button
              type="button"
              onClick={onToggleSnap}
              className={`px-2 py-0.5 rounded-[2px] border text-[11px] ${
                project.drawingSettings.snapToGrid
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
            >
              Snap
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <button
              type="button"
              onClick={() => setShowLeftPanel((v) => !v)}
              className={`px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1 font-medium ${
                showLeftPanel
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
              title="Toggle Left Project & System Explorer"
            >
              <PanelLeft className="w-3 h-3" />
              Project Panel
            </button>
            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              className={`px-2 py-0.5 rounded-[2px] border inline-flex items-center gap-1 font-medium ${
                showInspector
                  ? 'bg-[#001B6B] text-white border-[#001B6B]'
                  : selectedItem || selectedPipe
                  ? 'bg-amber-100 text-[#001B6B] border-amber-500 font-semibold'
                  : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
              }`}
              title="Toggle Right Properties Inspector (or double-click any equipment symbol)"
            >
              <PanelRight className="w-3 h-3" />
              {selectedItem
                ? `Properties (${selectedItem.equipmentId})`
                : selectedPipe
                ? `Properties (${selectedPipe.pipeId})`
                : 'Properties'}
            </button>
            <button
              type="button"
              onClick={onOpenDischargeSelection}
              className="px-2 py-0.5 rounded-[2px] bg-white hover:bg-slate-100 text-[#001B6B] font-semibold border border-[#94A3B8]"
              title="Switch Top Discharge / Side Discharge Outdoor Unit Lineup"
            >
              {project.details.dischargeType}
            </button>
          </div>
        </div>
      </div>

      {/* Category Product Spec & Drag Strip when an HVAC Product Tool is active */}
      {tool.kind === 'place_equipment' && placementCompatibleModels.length > 0 && (
        <div className="bg-[#ECEEF2] border border-[#94A3B8] rounded-[2px] px-2.5 py-1.5 flex items-center gap-3 overflow-x-auto text-xs">
          <div className="shrink-0 flex items-center gap-2 pr-3 border-r border-[#94A3B8]">
            <div className="p-1 bg-white border border-[#94A3B8] rounded-[1px]">
              <ProductThumb
                type={tool.typeName}
                category={tool.category}
                imageDataUrl={catalogByModel.get(tool.modelNumber)?.imageDataUrl}
                size={30}
              />
            </div>
            <div>
              <div className="font-bold text-[#001B6B]">{tool.label}</div>
              <div className="text-[10.5px] text-slate-600">
                {placementCompatibleModels.length} model(s) · {project.details.dischargeType}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {placementCompatibleModels.map((m) => {
              const selectedModel = m.modelNumber === tool.modelNumber;
              return (
                <div
                  key={m.modelNumber}
                  draggable
                  onDragStart={(e) => {
                    const payload = {
                      category: m.category,
                      modelNumber: m.modelNumber,
                      typeName: m.type,
                      label: tool.label,
                    };
                    draggingPaletteToolRef.current = payload;
                    e.dataTransfer.setData('application/vrf-tool', JSON.stringify(payload));
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onDragEnd={() => {
                    draggingPaletteToolRef.current = null;
                    setDropPreview(null);
                  }}
                  onClick={() =>
                    setTool({
                      ...tool,
                      modelNumber: m.modelNumber,
                      typeName: m.type,
                    })
                  }
                  title="Click to select or drag directly onto canvas"
                  className={`shrink-0 px-2.5 py-1 rounded-[2px] border cursor-grab active:cursor-grabbing transition-colors min-w-[160px] ${
                    selectedModel
                      ? 'border-[#001B6B] bg-white ring-1 ring-[#001B6B]'
                      : 'border-[#94A3B8] bg-white/80 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900 text-[11px]">
                      {m.modelNumber}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#0052A5] tabular-nums">
                      {m.capacityKw > 0
                        ? formatCapacity(m.capacityKw, project.uom.capacity)
                        : m.supportedCapacityMaxKw
                        ? `≤${m.supportedCapacityMaxKw}kW`
                        : m.type}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-600 truncate mt-0.5">
                    {m.dimensionsMm ? `Dim: ${m.dimensionsMm}mm` : m.electricalSpec || m.description}
                    {m.nominalPipeLiquidMm && m.nominalPipeGasMm
                      ? ` · Ø${m.nominalPipeLiquidMm}/${m.nominalPipeGasMm}`
                      : ''}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Multi-Select Alignment Bar */}
      {selectedRecordIds.length >= 2 && (
        <div className="px-3.5 py-1.5 bg-slate-900 text-white rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-sky-300 mr-2">
              {selectedRecordIds.length} objects selected:
            </span>
            <button
              type="button"
              onClick={() => alignSelected('left')}
              className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded inline-flex items-center gap-1"
              title="Align Left"
            >
              <AlignLeft className="w-3.5 h-3.5" />
              Left
            </button>
            <button
              type="button"
              onClick={() => alignSelected('centerH')}
              className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded inline-flex items-center gap-1"
              title="Align Center Horizontally"
            >
              <AlignCenterHorizontal className="w-3.5 h-3.5" />
              Center
            </button>
            <button
              type="button"
              onClick={() => alignSelected('top')}
              className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded inline-flex items-center gap-1"
              title="Align Top"
            >
              <AlignStartVertical className="w-3.5 h-3.5" />
              Top
            </button>
            <button
              type="button"
              onClick={() => alignSelected('middleV')}
              className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded inline-flex items-center gap-1"
              title="Align Middle Vertically"
            >
              <AlignCenterVertical className="w-3.5 h-3.5" />
              Middle
            </button>
            {selectedRecordIds.length >= 3 && (
              <>
                <button
                  type="button"
                  onClick={() => alignSelected('distributeH')}
                  className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded inline-flex items-center gap-1"
                >
                  <AlignHorizontalDistributeCenter className="w-3.5 h-3.5" />
                  Dist H
                </button>
                <button
                  type="button"
                  onClick={() => alignSelected('distributeV')}
                  className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded inline-flex items-center gap-1"
                >
                  <AlignVerticalDistributeCenter className="w-3.5 h-3.5" />
                  Dist V
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCopyMultipleEquipment(selectedRecordIds)}
              className="px-2.5 py-1 bg-sky-600 hover:bg-sky-500 rounded inline-flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Selection
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteMultipleEquipment(selectedRecordIds);
                setSelectedRecordIds([]);
              }}
              className="px-2.5 py-1 bg-red-600 hover:bg-red-500 rounded inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Selection
            </button>
          </div>
        </div>
      )}

      {/* Mode Banner / Placement Prompt */}
      {(tool.kind !== 'select' || pipeWarning) && (
        <div
          className={`px-4 py-2 rounded-md border text-xs flex items-center justify-between ${
            pipeWarning
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          <span>
            {pipeWarning
              ? pipeWarning
              : tool.kind === 'place_equipment'
              ? `Manual Placement (${tool.modelNumber}): Click anywhere on the white canvas to place ${tool.label}. Press Esc when done.`
              : tool.kind === 'draw_pipe'
              ? pipeDraftStart
                ? `Drawing ${tool.pipeType} (${pipeRouting}) from ${pipeDraftStart.equipmentId} — click canvas for elbows or click target unit port to connect.`
                : `Pipe Tool (${tool.pipeType} · ${pipeRouting}): Click starting unit's connection port.`
              : tool.kind === 'pan'
              ? 'Pan Mode: Drag canvas to pan.'
              : tool.kind === 'annotate' && tool.annKind === 'dimension'
              ? dimStart
                ? 'Click second point to finish dimension line.'
                : 'Dimension Tool: Click first point on the canvas.'
              : 'Label Tool: Click anywhere on the canvas to place text annotation.'}
          </span>
          <button
            type="button"
            onClick={() => {
              setTool({ kind: 'select' });
              setPipeDraftStart(null);
              setPipeWaypoints([]);
              setPipeWarning(null);
            }}
            className="font-semibold underline ml-4 whitespace-nowrap"
          >
            Done / Esc
          </button>
        </div>
      )}

      {/* Main Split: Collapsible Left Project Panel + Full-Width Expandable White CAD Sheet + Collapsible Right Inspector */}
      <div className="flex flex-col lg:flex-row gap-0 items-stretch bg-[#ECEEF2] border border-[#94A3B8] rounded-[2px] overflow-hidden">
        {/* Left-Side Project Panel (Collapsible) */}
        {showLeftPanel && (
          <aside className="hidden lg:flex w-60 shrink-0 border-r border-[#94A3B8] bg-[#ECEEF2] flex-col max-h-[calc(100vh-292px)] min-h-[340px]">
            <div className="px-3 py-1.5 bg-[#001B6B] text-white flex items-center justify-between text-xs">
              <span className="font-semibold">Project Panel</span>
              <button
                type="button"
                onClick={() => setShowLeftPanel(false)}
                className="text-white/80 hover:text-white"
                title="Collapse Project Panel"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 overflow-y-auto flex-1 space-y-2.5 text-xs">
              {/* Project Summary */}
              <div className="bg-white border border-[#94A3B8] rounded-[2px] p-2.5 space-y-1">
                <div className="font-bold text-slate-900 truncate" title={project.details.projectName}>
                  {project.details.projectName || 'Untitled Project'}
                </div>
                <div className="text-[11px] text-slate-600 truncate">
                  Customer: {project.details.customer.name || '—'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Engineer: {project.details.bsl.engineerName || '—'} · {project.details.date}
                </div>
                <button
                  type="button"
                  onClick={onOpenProjectSettings}
                  className="text-[11px] text-[#0052A5] hover:underline font-medium pt-0.5"
                >
                  Edit Customer &amp; Project Info
                </button>
              </div>

              {/* Active Outdoor Unit Discharge Type */}
              <div className="bg-white border border-[#94A3B8] rounded-[2px] p-2.5 space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                  Outdoor Unit Type
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#001B6B]">{project.details.dischargeType}</span>
                  <button
                    type="button"
                    onClick={onOpenDischargeSelection}
                    className="px-2 py-0.5 text-[11px] border border-[#001B6B] text-[#001B6B] hover:bg-blue-50 rounded-[2px] font-medium"
                  >
                    Switch
                  </button>
                </div>
              </div>

              {/* VRF Systems Tree */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                    VRF Systems ({project.systems.length})
                  </span>
                  <button
                    type="button"
                    onClick={onNewSystem}
                    className="text-[11px] text-[#0052A5] hover:underline font-medium inline-flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    Add
                  </button>
                </div>
                <div className="space-y-1">
                  {project.systems.map((sys) => {
                    const sysCap = summary.systemCapacities.find((s) => s.systemId === sys.id);
                    const active = selectedSystemId === sys.id;
                    return (
                      <button
                        key={sys.id}
                        type="button"
                        onClick={() => onSelectSystem(sys.id)}
                        className={`w-full text-left px-2 py-1.5 rounded-[2px] border transition-colors ${
                          active
                            ? 'bg-[#001B6B] text-white border-[#001B6B]'
                            : 'bg-white text-slate-800 border-[#94A3B8] hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between font-medium">
                          <span>Sys {sys.systemNumber} — {sys.name}</span>
                        </div>
                        <div
                          className={`text-[10px] tabular-nums ${
                            active ? 'text-sky-200' : 'text-slate-500'
                          }`}
                        >
                          {sysCap
                            ? `${sysCap.totalOutdoorHp} HP · ${sysCap.indoorCount} IDUs · ${sysCap.connectedRatioPct.toFixed(0)}%`
                            : sys.systemMode}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Component List */}
              <div className="space-y-1">
                <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                  Drawing Components ({visibleEquipment.length})
                </div>
                {visibleEquipment.length === 0 ? (
                  <div className="text-[11px] text-slate-500 italic py-2">
                    No equipment placed yet. Select or drag a tool above.
                  </div>
                ) : (
                  <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
                    {visibleEquipment.map((eq) => {
                      const isSel = highlightedRecordId === eq.recordId;
                      return (
                        <div
                          key={eq.recordId}
                          className={`px-2 py-1 rounded-[2px] border flex items-center justify-between gap-1.5 text-[11px] ${
                            isSel
                              ? 'border-[#001B6B] bg-blue-50'
                              : 'border-[#94A3B8] bg-white hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectHighlight(eq.recordId);
                              setSelectedRecordIds([eq.recordId]);
                              setSelectedPipeId(null);
                            }}
                            className="flex-1 text-left min-w-0"
                          >
                            <div className="font-mono font-semibold text-slate-900 truncate">
                              {eq.equipmentId} · {eq.modelNumber}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {eq.floor} / {eq.room}
                              {eq.capacityKw > 0 ? ` · ${(eq.capacityKw / 3.517).toFixed(1)}TR` : ''}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEquipment(eq.recordId)}
                            title={`Delete ${eq.equipmentId}`}
                            className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="p-2.5 border-t border-[#94A3B8] bg-[#DDE2E9] space-y-1.5 text-xs">
              {onOpenCapacitySelection && (
                <button
                  type="button"
                  onClick={onOpenCapacitySelection}
                  className="w-full py-1.5 px-2.5 bg-[#0052A5] hover:bg-[#004185] text-white rounded-[2px] font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  Capacity &amp; Refnet Selection
                </button>
              )}
              <button
                type="button"
                onClick={onAutoArrangeLayout}
                className="w-full py-1.5 px-2.5 border border-[#94A3B8] bg-white hover:bg-slate-100 text-slate-800 rounded-[2px] font-medium inline-flex items-center justify-center gap-1.5"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#001B6B]" />
                Auto-Tidy Layout
              </button>
              <button
                type="button"
                onClick={onPrintDrawing}
                className="w-full py-1.5 px-2.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white rounded-[2px] font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Drawing
              </button>
            </div>
          </aside>
        )}

        {/* CAD Drawing Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Sub-View Switcher + System Sheet Tabs */}
          <div className="px-3 py-1.5 bg-[#ECEEF2] border-b border-[#94A3B8] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex border border-[#94A3B8] rounded-[2px] overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setDrawingMode('sld')}
                  className={`px-2.5 py-0.5 text-[11px] font-medium inline-flex items-center gap-1 ${
                    drawingMode === 'sld' ? 'bg-[#001B6B] text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <GitBranch className="w-3 h-3" />
                  SLD Diagram
                </button>
                <button
                  type="button"
                  onClick={() => setDrawingMode('floor')}
                  className={`px-2.5 py-0.5 text-[11px] font-medium inline-flex items-center gap-1 border-l border-[#94A3B8] ${
                    drawingMode === 'floor' ? 'bg-[#001B6B] text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  Floor Layout
                </button>
              </div>

              {/* System Sheet Tabs */}
              <div className="inline-flex items-center gap-1 border-l border-[#94A3B8] pl-2">
                <button
                  type="button"
                  onClick={() => onSelectSystem('ALL')}
                  className={`px-2 py-0.5 rounded-[2px] border text-[11px] font-medium ${
                    selectedSystemId === 'ALL'
                      ? 'bg-[#001B6B] text-white border-[#001B6B]'
                      : 'bg-white border-[#94A3B8] text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  All
                </button>
                {project.systems.map((sys) => (
                  <button
                    key={sys.id}
                    type="button"
                    onClick={() => onSelectSystem(sys.id)}
                    className={`px-2 py-0.5 rounded-[2px] border text-[11px] font-medium ${
                      selectedSystemId === sys.id
                        ? 'bg-[#001B6B] text-white border-[#001B6B]'
                        : 'bg-white border-[#94A3B8] text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Sys {sys.systemNumber}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onNewSystem}
                  className="px-1.5 py-0.5 rounded-[2px] bg-white border border-[#94A3B8] text-slate-700 hover:bg-slate-100"
                  title="Add New VRF System"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {drawingMode === 'floor' && (
                <select
                  value={activeFloor}
                  onChange={(e) => setActiveFloor(e.target.value)}
                  className="text-[11px] border border-[#94A3B8] rounded-[2px] px-2 py-0.5 bg-white"
                >
                  <option value="ALL">All Floors</option>
                  {floors.map((fl) => (
                    <option key={fl} value={fl}>
                      {fl}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="text-[11px] text-slate-600 tabular-nums">
              {placedItems.length} node(s) · {visiblePipes.length} pipe(s) · Double-click node for Properties
            </div>
          </div>

          {/* Scrollable 4-Directional Auto-Expanding White CAD Workspace */}
          <div className="relative flex-1 min-h-0 flex flex-col">
            <div
              ref={canvasViewportRef}
              className={`relative h-[calc(100vh-318px)] min-h-[340px] w-full overflow-auto select-none bg-white ${
                tool.kind === 'pan'
                  ? 'cursor-grab active:cursor-grabbing'
                  : tool.kind !== 'select'
                  ? 'cursor-crosshair'
                  : 'cursor-default'
              }`}
              onMouseDown={(e) => {
                if (tool.kind === 'pan' || e.button === 1) {
                  e.preventDefault();
                  const vp = canvasViewportRef.current;
                  setPanningStart({
                    mx: e.clientX,
                    my: e.clientY,
                    scrollLeft: vp?.scrollLeft || 0,
                    scrollTop: vp?.scrollTop || 0,
                  });
                } else if (tool.kind === 'select') {
                  const c = toCanvasCoords(e.clientX, e.clientY, false);
                  setMarquee({ x1: c.x, y1: c.y, x2: c.x, y2: c.y });
                }
              }}
              onMouseMove={handleViewportMouseMove}
              onMouseUp={handleViewportMouseUp}
              onClick={handleCanvasClick}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                const { x, y } = toCanvasCoords(e.clientX, e.clientY, true);
                const payload = draggingPaletteToolRef.current;
                if (payload) {
                  setDropPreview({
                    x: x - 62,
                    y: y - 26,
                    ...payload,
                  });
                } else if (tool.kind === 'place_equipment') {
                  setDropPreview({
                    x: x - 62,
                    y: y - 26,
                    category: tool.category,
                    modelNumber: tool.modelNumber,
                    typeName: tool.typeName,
                    label: tool.label,
                  });
                }
              }}
              onDragLeave={() => setDropPreview(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDropPreview(null);
                const { x, y } = toCanvasCoords(e.clientX, e.clientY, true);
                let payload = draggingPaletteToolRef.current;
                const raw = e.dataTransfer.getData('application/vrf-tool');
                if (raw) {
                  try {
                    payload = JSON.parse(raw);
                  } catch {
                    // Use ref fallback
                  }
                }
                if (payload) {
                  if (payload.category === 'INDOOR_UNIT') {
                    setIduPickerTarget({
                      label: payload.label,
                      typeName: payload.typeName as EquipmentType,
                      dropX: x - 62,
                      dropY: y - 26,
                    });
                  } else {
                    openPlacementDialog(payload, x - 62, y - 26, drawingMode);
                  }
                }
                draggingPaletteToolRef.current = null;
              }}
            >
              {(() => {
                const worldW = worldBounds.maxX - worldBounds.minX;
                const worldH = worldBounds.maxY - worldBounds.minY;
                const gridSize = project.drawingSettings.gridSizePx || 20;
                return (
                  <div
                    style={{
                      width: worldW * zoom,
                      height: worldH * zoom,
                      position: 'relative',
                    }}
                  >
                    <div
                      className="absolute top-0 left-0 origin-top-left bg-white"
                      style={{
                        width: worldW,
                        height: worldH,
                        transform: `scale(${zoom})`,
                        backgroundImage: project.drawingSettings.gridEnabled
                          ? `radial-gradient(#cbd5e1 1px, transparent 1px)`
                          : undefined,
                        backgroundSize: `${gridSize}px ${gridSize}px`,
                        backgroundPosition: `${-worldBounds.minX}px ${-worldBounds.minY}px`,
                      }}
                    >
                      {/* Origin Wrapper translating negative/positive world coords into CAD world space */}
                      <div
                        className="absolute top-0 left-0"
                        style={{
                          transform: `translate(${-worldBounds.minX}px, ${-worldBounds.minY}px)`,
                        }}
                      >
                        {/* Marquee Selection Box */}
                        {marquee && (
                          <div
                            className="absolute border border-[#0052A5] bg-sky-400/15 pointer-events-none z-30"
                            style={{
                              left: Math.min(marquee.x1, marquee.x2),
                              top: Math.min(marquee.y1, marquee.y2),
                              width: Math.abs(marquee.x2 - marquee.x1),
                              height: Math.abs(marquee.y2 - marquee.y1),
                            }}
                          />
                        )}

                        {/* Live Drop / Click-Placement Ghost Preview */}
                        {(dropPreview || (tool.kind === 'place_equipment' && !dragState && (cursorPos.x !== 0 || cursorPos.y !== 0))) && (() => {
                          const ghost = dropPreview || (tool.kind === 'place_equipment' ? {
                            x: snapCoord(cursorPos.x) - 62,
                            y: snapCoord(cursorPos.y) - 26,
                            category: tool.category,
                            modelNumber: tool.modelNumber,
                            typeName: tool.typeName,
                          } : null);
                          if (!ghost) return null;
                          return (
                            <div
                              className="absolute top-0 left-0 w-[124px] rounded border-2 border-dashed border-[#0052A5] bg-sky-50/80 px-2 py-1.5 pointer-events-none z-30 opacity-85"
                              style={{ transform: `translate(${ghost.x}px, ${ghost.y}px)` }}
                            >
                              <div className="flex items-center gap-1.5">
                                <ProductThumb
                                  type={ghost.typeName}
                                  category={ghost.category}
                                  imageDataUrl={catalogByModel.get(ghost.modelNumber)?.imageDataUrl}
                                  size={22}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="font-mono text-[10px] font-bold text-[#0052A5] truncate">
                                    {ghost.modelNumber}
                                  </div>
                                  <div className="text-[9.5px] text-slate-600 truncate">{ghost.typeName}</div>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Architectural Zones on Floor Layout */}
                      {drawingMode === 'floor' && (
                        <svg
                          viewBox={`${worldBounds.minX} ${worldBounds.minY} ${worldW} ${worldH}`}
                          className="absolute inset-0 w-full h-full pointer-events-none"
                        >
                          <rect x={40} y={35} width={280} height={120} fill="rgba(241,245,249,0.5)" stroke="#94a3b8" strokeDasharray="5 4" rx={4} />
                          <text x={52} y={55} fontSize="11" fill="#475569" fontWeight="600">TERRACE — ODU DECK</text>
                          <rect x={40} y={180} width={760} height={140} fill="rgba(248,250,252,0.7)" stroke="#cbd5e1" rx={4} />
                          <text x={52} y={200} fontSize="11" fill="#475569" fontWeight="600">NORTH WING — OFFICES / LOBBY / LABS</text>
                          <rect x={40} y={340} width={760} height={160} fill="rgba(248,250,252,0.7)" stroke="#cbd5e1" rx={4} />
                          <text x={52} y={360} fontSize="11" fill="#475569" fontWeight="600">SOUTH WING — CABINS / MEETING ROOMS</text>
                        </svg>
                      )}

                      {/* Optional Reference Drawing Image Underlay (Separate from editable CAD objects) */}
                      {drawingMode === 'sld' && showReferenceOverlay && referenceOverlayUrl && (
                        <img
                          src={referenceOverlayUrl}
                          alt="Uploaded reference drawing overlay"
                          className="absolute left-10 top-10 max-w-[1200px] opacity-25 pointer-events-none select-none border border-dashed border-sky-400"
                        />
                      )}

                      {/* Drawn Refrigerant Pipes SVG Layer (pointer-events-none container; pointer-events-auto on pipes) */}
                      {drawingMode === 'sld' && (
                        <svg
                          viewBox={`${worldBounds.minX} ${worldBounds.minY} ${worldW} ${worldH}`}
                          className="absolute inset-0 w-full h-full pointer-events-none"
                        >
                  {visiblePipes.map((pipe) => {
                    const fromNode = placedItems.find(
                      (i) => i.equipmentId === pipe.fromEquipmentId && i.systemId === pipe.systemId
                    );
                    const toNode = placedItems.find(
                      (i) => i.equipmentId === pipe.toEquipmentId && i.systemId === pipe.systemId
                    );
                    if (!fromNode || !toNode) return null;

                    const x1 = fromNode.sldX + 62;
                    const y1 = fromNode.sldY + 27;
                    const x2 = toNode.sldX + 62;
                    const y2 = toNode.sldY + 27;

                    const pts =
                      pipe.waypoints.length > 0
                        ? [{ x: x1, y: y1 }, ...pipe.waypoints, { x: x2, y: y2 }]
                        : [
                            { x: x1, y: y1 },
                            { x: (x1 + x2) / 2, y: y1 },
                            { x: (x1 + x2) / 2, y: y2 },
                            { x: x2, y: y2 },
                          ];
                    const d = pts
                      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                      .join(' ');
                    const gasD = pts
                      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x + 4} ${p.y + 4}`)
                      .join(' ');

                    const midPt = pts[Math.floor(pts.length / 2)];
                    const isSel = selectedPipeId === pipe.pipeId;
                    const color =
                      pipe.pipeType === 'Oil Equalising'
                        ? '#D97706'
                        : pipe.pipeType === 'Gas' || pipe.pipeType === 'Suction'
                        ? '#0284C7'
                        : '#0052A5';

                    return (
                      <g
                        key={pipe.pipeId}
                        className="pointer-events-auto cursor-pointer"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPipeId(pipe.pipeId);
                          onSelectHighlight(null);
                          setSelectedRecordIds([]);
                          setPendingPipe({
                            editingPipeId: pipe.pipeId,
                            systemId: pipe.systemId,
                            fromEquipmentId: pipe.fromEquipmentId,
                            toEquipmentId: pipe.toEquipmentId,
                            pipeType: pipe.pipeType,
                            diameterMm: pipe.diameterMm,
                            gasDiameterMm: pipe.gasDiameterMm,
                            lengthM: String(pipe.lengthM),
                            lengthSource: pipe.lengthSource,
                            elevationM: String(pipe.elevationM),
                            elbowCount: String(pipe.elbowCount ?? 0),
                            branchDirection: pipe.branchDirection || 'Right',
                            waypoints: pipe.waypoints || [],
                          });
                        }}
                      >
                        <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                        <path
                          d={d}
                          fill="none"
                          stroke={isSel ? '#DC2626' : color}
                          strokeWidth={isSel ? 3.2 : 2.2}
                          strokeDasharray={pipe.pipeType === 'Oil Equalising' ? '6 3' : undefined}
                        />
                        {showDualLiquidGas && pipe.pipeType !== 'Oil Equalising' && pipe.gasDiameterMm > 0 && (
                          <path
                            d={gasD}
                            fill="none"
                            stroke={isSel ? '#F87171' : '#0EA5E9'}
                            strokeWidth={1.6}
                            strokeDasharray="4 3"
                          />
                        )}
                        {project.uom.showPipeDiameters && (() => {
                          const elb = pipe.elbowCount ? ` · ${pipe.elbowCount}E` : '';
                          const ovr = pipe.manualOverride ? ' ⚠OVR' : '';
                          const pipeTag =
                            pipe.pipeType === 'Oil Equalising'
                              ? `OE Ø${pipe.diameterMm}mm · ${pipe.lengthM}m`
                              : `Ø${pipe.gasDiameterMm}/${pipe.diameterMm}mm · ${pipe.lengthM}m${elb}${ovr}`;
                          const boxW = Math.max(108, pipeTag.length * 5.6 + 12);
                          return (
                            <g transform={`translate(${midPt.x - boxW / 2}, ${midPt.y - 12})`}>
                              <rect
                                width={boxW}
                                height={16}
                                rx={2}
                                fill={pipe.manualOverride ? '#FEF3C7' : '#FFFFFF'}
                                stroke={
                                  isSel
                                    ? '#DC2626'
                                    : pipe.manualOverride
                                    ? '#D97706'
                                    : '#0052A5'
                                }
                                strokeWidth={1}
                              />
                              <text
                                x={boxW / 2}
                                y={11}
                                textAnchor="middle"
                                fontSize="8.2"
                                fontFamily="JetBrains Mono, monospace"
                                fontWeight={pipe.manualOverride ? '700' : '600'}
                                fill={pipe.manualOverride ? '#92400E' : '#001B6B'}
                              >
                                {pipeTag}
                              </text>
                            </g>
                          );
                        })()}
                      </g>
                    );
                  })}

                  {/* Active pipe draft preview (with live H/V/Branch/Elbow/Angled cursor tracking) */}
                  {pipeDraftStart && (() => {
                    const lastPt = pipeWaypoints[pipeWaypoints.length - 1] || pipeDraftStart;
                    const cx = snapCoord(cursorPos.x);
                    const cy = snapCoord(cursorPos.y);
                    const previewPts =
                      pipeRouting === 'horizontal'
                        ? [{ x: pipeDraftStart.x, y: pipeDraftStart.y }, ...pipeWaypoints, { x: cx, y: lastPt.y }]
                        : pipeRouting === 'vertical'
                        ? [{ x: pipeDraftStart.x, y: pipeDraftStart.y }, ...pipeWaypoints, { x: lastPt.x, y: cy }]
                        : pipeRouting === 'angled'
                        ? [{ x: pipeDraftStart.x, y: pipeDraftStart.y }, ...pipeWaypoints, { x: cx, y: cy }]
                        : [
                            { x: pipeDraftStart.x, y: pipeDraftStart.y },
                            ...pipeWaypoints,
                            Math.abs(cx - lastPt.x) >= Math.abs(cy - lastPt.y)
                              ? { x: cx, y: lastPt.y }
                              : { x: lastPt.x, y: cy },
                            { x: cx, y: cy },
                          ];

                    return (
                      <path
                        d={previewPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
                        fill="none"
                        stroke="#0284C7"
                        strokeWidth={2.2}
                        strokeDasharray="5 4"
                      />
                    );
                  })()}
                </svg>
              )}

              {/* Annotations & Dimensions Layer */}
              <svg
                viewBox={`${worldBounds.minX} ${worldBounds.minY} ${worldW} ${worldH}`}
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                {visibleAnnotations.map((ann) => {
                  if (ann.kind === 'dimension' && ann.x2 !== undefined && ann.y2 !== undefined) {
                    const mx = (ann.x + ann.x2) / 2;
                    const my = (ann.y + ann.y2) / 2;
                    return (
                      <g
                        key={ann.id}
                        className="pointer-events-auto cursor-pointer"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAnnotation(ann.id);
                        }}
                      >
                        <line x1={ann.x} y1={ann.y} x2={ann.x2} y2={ann.y2} stroke="#0F172A" strokeWidth={1.2} strokeDasharray="3 2" />
                        <circle cx={ann.x} cy={ann.y} r={3} fill="#0F172A" />
                        <circle cx={ann.x2} cy={ann.y2} r={3} fill="#0F172A" />
                        <rect x={mx - 42} y={my - 9} width={84} height={16} rx={2} fill="#FEF9C3" stroke="#CA8A04" />
                        <text x={mx} y={my + 2} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#713F12">
                          {ann.text}
                        </text>
                      </g>
                    );
                  }
                  return (
                    <g
                      key={ann.id}
                      transform={`translate(${ann.x}, ${ann.y})`}
                      className="pointer-events-auto cursor-pointer"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteAnnotation(ann.id);
                      }}
                    >
                      <text
                        x={0}
                        y={0}
                        fontSize={ann.kind === 'system_label' ? '12' : '11'}
                        fontWeight="700"
                        fill="#0B2C52"
                      >
                        {ann.text} (×)
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Placed Equipment CAD Symbols */}
              <div
                className="absolute top-0 left-0"
                style={{
                  transform: `translate(${-worldBounds.minX}px, ${-worldBounds.minY}px)`,
                }}
              >
              {placedItems.map((item) => {
                const posX = drawingMode === 'sld' ? item.sldX : item.floorX;
                const posY = drawingMode === 'sld' ? item.sldY : item.floorY;
                const isSelected =
                  highlightedRecordId === item.recordId ||
                  selectedRecordIds.includes(item.recordId);
                const isDup = duplicateTagSet.has(item.equipmentId.trim().toUpperCase());
                const isUnconnected = !item.connected;
                const missingOther = !item.inSld || !item.inFloorLayout;
                const hasError = isDup || isUnconnected || missingOther;

                return (
                  <div
                    key={item.recordId}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      if (tool.kind === 'draw_pipe') {
                        if (!pipeDraftStart) {
                          const portX = (drawingMode === 'sld' ? item.sldX : item.floorX) + 62;
                          const portY = (drawingMode === 'sld' ? item.sldY : item.floorY) + 28;
                          setPipeDraftStart({
                            equipmentId: item.equipmentId,
                            x: portX,
                            y: portY,
                            dragStarted: true,
                          });
                          setPipeWaypoints([]);
                          setPipeWarning(null);
                        }
                        return;
                      }
                      if (tool.kind === 'select' || tool.kind === 'place_equipment') {
                        if (e.shiftKey) {
                          setSelectedRecordIds((prev) =>
                            prev.includes(item.recordId)
                              ? prev.filter((id) => id !== item.recordId)
                              : [...prev, item.recordId]
                          );
                          onSelectHighlight(item.recordId);
                          return;
                        }
                        const activeSelection = selectedRecordIds.includes(item.recordId)
                          ? selectedRecordIds
                          : [item.recordId];
                        if (!selectedRecordIds.includes(item.recordId)) {
                          setSelectedRecordIds([item.recordId]);
                        }
                        onSelectHighlight(item.recordId);
                        setSelectedPipeId(null);

                        const startCoords = toCanvasCoords(e.clientX, e.clientY, true);
                        const origins = placedItems
                          .filter((pi) => activeSelection.includes(pi.recordId))
                          .map((pi) => ({
                            recordId: pi.recordId,
                            x: drawingMode === 'sld' ? pi.sldX : pi.floorX,
                            y: drawingMode === 'sld' ? pi.sldY : pi.floorY,
                          }));
                        setDragState({
                          anchorId: item.recordId,
                          startCanvasX: startCoords.x,
                          startCanvasY: startCoords.y,
                          origins,
                        });
                      }
                    }}
                    onMouseUp={(e) => {
                      if (
                        tool.kind === 'draw_pipe' &&
                        pipeDraftStart &&
                        pipeDraftStart.dragStarted &&
                        pipeDraftStart.equipmentId !== item.equipmentId
                      ) {
                        e.stopPropagation();
                        handlePortClick(item, e);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onSelectHighlight(item.recordId);
                      setSelectedRecordIds([item.recordId]);
                      setSelectedPipeId(null);
                      setShowInspector(true);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (tool.kind === 'draw_pipe') {
                        if (pipeDraftStart?.dragStarted && pipeDraftStart.equipmentId === item.equipmentId) {
                          setPipeDraftStart({ ...pipeDraftStart, dragStarted: false });
                          return;
                        }
                        handlePortClick(item, e);
                      }
                    }}
                    style={{
                      transform: `translate(${posX}px, ${posY}px) rotate(${item.rotationDeg || 0}deg)`,
                    }}
                    className={`group absolute top-0 left-0 w-[124px] rounded-[1px] border-[1.5px] px-2 py-1 bg-white ${
                      tool.kind === 'draw_pipe'
                        ? 'cursor-crosshair'
                        : tool.kind === 'select' || tool.kind === 'place_equipment'
                        ? 'cursor-grab active:cursor-grabbing'
                        : 'cursor-pointer'
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#001B6B] border-[#001B6B] z-20'
                        : 'border-[#334155] hover:border-[#001B6B] z-10'
                    } ${hasError ? 'border-red-600 bg-red-50/90' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={(e) => handlePortClick(item, e)}
                      title={`Connection Port (${item.equipmentId})`}
                      className={`absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-white transition-transform ${
                        pipeDraftStart?.equipmentId === item.equipmentId
                          ? 'bg-amber-400 scale-125'
                          : 'bg-[#001B6B] opacity-75 group-hover:opacity-100'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={(e) => handlePortClick(item, e)}
                      title={`Connection Port (${item.equipmentId})`}
                      className={`absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-white transition-transform ${
                        pipeDraftStart?.equipmentId === item.equipmentId
                          ? 'bg-amber-400 scale-125'
                          : 'bg-[#001B6B] opacity-75 group-hover:opacity-100'
                      }`}
                    />

                    <div className="flex items-center gap-1.5">
                      <ProductThumb
                        type={item.type}
                        category={item.category}
                        imageDataUrl={catalogByModel.get(item.modelNumber)?.imageDataUrl}
                        size={24}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] font-bold text-[#001B6B] truncate">
                            {item.equipmentId}
                          </span>
                          {hasError && (
                            <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" />
                          )}
                        </div>
                        {project.uom.showModelTags && (
                          <div className="text-[10px] font-medium text-slate-800 truncate font-mono">
                            {item.modelNumber}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 flex items-center justify-between text-[9.5px] text-slate-700 tabular-nums border-t border-slate-200 pt-0.5">
                      <span className="truncate font-bold text-[#001B6B]">
                        {item.category === 'REFRIGERANT_ACCESSORY'
                          ? 'RF · Auto'
                          : item.capacityKw > 0
                          ? `${(item.capacityKw / 3.517).toFixed(2)} TR`
                          : item.type}
                      </span>
                      <span className="text-[9px] font-mono text-slate-600">
                        {item.category === 'OUTDOOR_UNIT' && item.hp
                          ? `${item.hp}HP`
                          : item.pipeLengthM !== undefined && item.pipeLengthM > 0
                          ? `${item.pipeLengthM}m`
                          : item.hp
                          ? `${item.hp}HP`
                          : ''}
                      </span>
                    </div>
                    <div className="text-[8.5px] text-slate-600 truncate leading-tight">
                      {item.floor} / {item.room}
                    </div>
                  </div>
                );
              })}

              {placedItems.length === 0 && (
                <div
                  className="absolute flex items-center justify-center pointer-events-none"
                  style={{ left: 320, top: 200, width: 460 }}
                >
                  <div className="bg-white/95 border border-[#94A3B8] rounded-[3px] px-6 py-5 text-center max-w-md shadow-sm">
                    <div className="text-sm font-semibold text-[#001B6B]">
                      Expandable Manual CAD Workspace
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      <strong>Drag or click any product</strong> above onto this white canvas — you will be prompted for <strong>TR, Location &amp; Meters</strong> before placing. The workspace expands automatically in all 4 directions as your drawing grows.
                    </p>
                  </div>
                </div>
              )}
              </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Pinned Bottom-Left Dark Blue System Summary Box (Matching Screenshot 8) */}
            {activeSystem && activeSysSummary && (
              <div className="pointer-events-auto absolute bottom-3 left-3 z-20 bg-[#001B6B] text-white border border-white/50 shadow-md px-3 py-2 text-[11px] leading-snug min-w-[230px]">
                <div className="flex items-center justify-between gap-3 border-b border-white/25 pb-1 mb-1">
                  <span className="font-bold">
                    System {activeSystem.systemNumber} ({activeSystem.systemMode})
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenProjectSettings();
                    }}
                    className="text-[10px] text-amber-300 hover:underline font-medium"
                  >
                    Project Info
                  </button>
                </div>
                <div className="font-mono tabular-nums space-y-0.5 text-[10.5px]">
                  <div className="flex justify-between gap-3">
                    <span className="text-sky-200">ODU Selected ({activeSysSummary.outdoorCount}/4):</span>
                    <span>
                      {activeSysSummary.totalOutdoorHp} HP ({(activeSysSummary.totalOutdoorCapacityKw / 3.517).toFixed(1)} TR)
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-sky-200">IDU Load ({activeSysSummary.indoorCount}):</span>
                    <span>
                      {(activeSysSummary.totalIndoorCapacityKw / 3.517).toFixed(2)} TR / {activeSysSummary.totalIndoorCapacityKw.toFixed(1)} kW
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-sky-200">Diversity / Piping:</span>
                    <span>
                      {activeSysSummary.connectedRatioPct.toFixed(1)}% · {activeSystem.pipingActuals.totalPipingM.toFixed(1)}m
                    </span>
                  </div>
                  {summary.issues.some(
                    (i) =>
                      i.systemId === activeSystem.id &&
                      (i.id.startsWith('issue-max-odu') || i.id.startsWith('issue-pipe-range'))
                  ) && (
                    <div className="mt-1.5 pt-1 border-t border-white/25 text-amber-300 font-sans text-[10px] leading-tight">
                      {summary.issues
                        .filter(
                          (i) =>
                            i.systemId === activeSystem.id &&
                            (i.id.startsWith('issue-max-odu') || i.id.startsWith('issue-pipe-range'))
                        )
                        .map((i) => i.title)
                        .join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Unplaced synchronization prompt */}
          {unplacedItems.length > 0 && (
            <div className="px-4 py-2 bg-amber-50 border-t border-amber-200 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-amber-900">
                Missing from {drawingMode === 'sld' ? 'SLD' : 'Floor Layout'} ({unplacedItems.length}):
              </span>
              {unplacedItems.map((u) => (
                <button
                  key={u.recordId}
                  type="button"
                  onClick={() => {
                    onToggleDrawingPresence(u.recordId, drawingMode);
                    onSelectHighlight(u.recordId);
                  }}
                  className="px-2 py-0.5 bg-white border border-amber-300 rounded text-amber-900 hover:bg-amber-100 font-medium inline-flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3" />
                  Place {u.equipmentId}
                </button>
              ))}
            </div>
          )}

          {/* CAD Status Bar */}
          <div className="px-3.5 py-1.5 bg-[#001B6B] text-slate-100 text-[11px] font-mono flex flex-wrap items-center justify-between gap-3 tabular-nums">
            <div className="flex flex-wrap items-center gap-4">
              <span>
                XY: {cursorPos.x}, {cursorPos.y}
              </span>
              <span>
                CANVAS: {worldBounds.maxX - worldBounds.minX}×{worldBounds.maxY - worldBounds.minY}
              </span>
              <span>
                TOOL: {tool.kind === 'select' ? 'SELECT' : tool.kind.toUpperCase()}
              </span>
              <span>ZOOM: {Math.round(zoom * 100)}%</span>
              <span>GRID: {project.drawingSettings.gridEnabled ? 'ON' : 'OFF'}</span>
              <span>SNAP: {project.drawingSettings.snapToGrid ? 'ON' : 'OFF'}</span>
              <span>PIPES: {pipeRouting.toUpperCase()}</span>
            </div>
            <div>
              {selectedRecordIds.length > 0
                ? `${selectedRecordIds.length} SELECTED`
                : selectedPipe
                ? `PIPE ${selectedPipe.pipeId} (Click to Edit)`
                : 'READY'}
            </div>
          </div>
        </div>

        {/* Collapsible Right Resizable Properties Inspector */}
        {showInspector && (
          <>
            <div
              onMouseDown={() => setResizingPanel(true)}
              className="hidden lg:block w-1.5 bg-[#DDE2E9] hover:bg-[#001B6B] cursor-col-resize transition-colors border-l border-r border-[#94A3B8]"
              title="Drag to resize properties panel"
            />
            <aside
              className="w-full lg:w-[var(--inspector-w)] shrink-0 bg-[#ECEEF2] overflow-y-auto max-h-[calc(100vh-292px)] min-h-[340px] flex flex-col"
              ref={(el) => {
                if (el) el.style.setProperty('--inspector-w', `${inspectorWidth}px`);
              }}
            >
              <div className="px-3 py-1.5 bg-[#001B6B] text-white flex items-center justify-between text-xs shrink-0">
                <span className="font-semibold">Properties Inspector</span>
                <button
                  type="button"
                  onClick={() => setShowInspector(false)}
                  className="text-white/80 hover:text-white"
                  title="Close Properties Inspector"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-3 overflow-y-auto flex-1">
                {selectedPipe ? (
                  <div className="space-y-3 text-xs">
                    <div className="pb-2 border-b border-[#B8C2CC] flex items-center justify-between">
                      <div>
                        <div className="text-[11px] text-slate-500">Refrigerant Pipe Properties</div>
                        <h3 className="text-sm font-bold font-mono text-slate-900">
                          {selectedPipe.pipeId}
                        </h3>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[#001B6B]">
                        {selectedPipe.fromEquipmentId} → {selectedPipe.toEquipmentId}
                      </span>
                    </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Pipe Type</label>
                  <select
                    value={selectedPipe.pipeType}
                    onChange={(e) =>
                      onUpdatePipe(selectedPipe.pipeId, { pipeType: e.target.value as PipeType })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  >
                    <option value="Liquid">Liquid Pipe</option>
                    <option value="Gas">Gas Pipe</option>
                    <option value="Suction">Suction Pipe</option>
                    <option value="Oil Equalising">Oil Equalising Pipe</option>
                  </select>
                </div>

                {/* Auto-Calculated Blue Star Table 4 Pipe Size + Optional Manual Override with Reason */}
                <div className="p-2 rounded-[2px] bg-[#F8FAFC] border border-[#CBD5E1] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold text-[#001B6B]">
                      Auto-Calculated Size (Table 4)
                    </span>
                    <span className="font-mono text-[10.5px] font-bold text-slate-800">
                      {selectedPipe.calculatedGasMm && selectedPipe.calculatedLiquidMm
                        ? `Ø${selectedPipe.calculatedGasMm}/${selectedPipe.calculatedLiquidMm}mm`
                        : `Ø${selectedPipe.gasDiameterMm}/${selectedPipe.diameterMm}mm`}
                    </span>
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedPipe.manualOverride)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        onUpdatePipe(selectedPipe.pipeId, {
                          manualOverride: checked,
                          overrideReason: checked
                            ? selectedPipe.overrideReason || ''
                            : undefined,
                          ...(checked
                            ? {}
                            : selectedPipe.calculatedLiquidMm && selectedPipe.calculatedGasMm
                            ? {
                                diameterMm: selectedPipe.calculatedLiquidMm,
                                gasDiameterMm: selectedPipe.calculatedGasMm,
                              }
                            : {}),
                        });
                      }}
                      className="accent-amber-600"
                    />
                    Manual Pipe Size Override
                  </label>
                  {selectedPipe.manualOverride && (
                    <div className="px-2 py-1 bg-amber-50 border border-amber-300 rounded-[2px] text-[10px] text-amber-900">
                      <strong>Warning:</strong> Overriding auto-calculated Blue Star Table 4 diameter. Record engineering justification below.
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Liquid Dia (mm)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      disabled={!selectedPipe.manualOverride}
                      value={selectedPipe.diameterMm}
                      onChange={(e) =>
                        onUpdatePipe(selectedPipe.pipeId, {
                          diameterMm: Number(e.target.value),
                          manualOverride: true,
                        })
                      }
                      className={`w-full border border-slate-200 rounded px-2 py-1 font-mono ${
                        selectedPipe.manualOverride ? 'bg-amber-50/60 border-amber-400' : 'bg-slate-100 text-slate-600'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Gas / Suction (mm)</label>
                    <input
                      type="number"
                      step="0.1"
                      disabled={!selectedPipe.manualOverride}
                      value={selectedPipe.gasDiameterMm}
                      onChange={(e) =>
                        onUpdatePipe(selectedPipe.pipeId, {
                          gasDiameterMm: Number(e.target.value),
                          manualOverride: true,
                        })
                      }
                      className={`w-full border border-slate-200 rounded px-2 py-1 font-mono ${
                        selectedPipe.manualOverride ? 'bg-amber-50/60 border-amber-400' : 'bg-slate-100 text-slate-600'
                      }`}
                    />
                  </div>
                </div>

                {selectedPipe.manualOverride && (
                  <div>
                    <label className="block text-[11px] text-amber-900 font-semibold mb-1">
                      Override Reason (Recorded)
                    </label>
                    <input
                      type="text"
                      value={selectedPipe.overrideReason || ''}
                      onChange={(e) =>
                        onUpdatePipe(selectedPipe.pipeId, { overrideReason: e.target.value })
                      }
                      placeholder="e.g. Existing riser shaft sleeve size"
                      className="w-full border border-amber-400 bg-amber-50/40 rounded px-2 py-1"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Actual Length ({project.uom.pipeLength})
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={selectedPipe.lengthM}
                      onChange={(e) =>
                        onUpdatePipe(selectedPipe.pipeId, {
                          lengthM: Number(e.target.value),
                          lengthSource: 'manual',
                        })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                    />
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {formatPipeLength(selectedPipe.lengthM, project.uom.pipeLength)} ({selectedPipe.lengthSource})
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Elevation (m)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={selectedPipe.elevationM}
                      onChange={(e) =>
                        onUpdatePipe(selectedPipe.pipeId, { elevationM: Number(e.target.value) })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Number of Elbows (Pcs)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={selectedPipe.elbowCount ?? 0}
                      onChange={(e) =>
                        onUpdatePipe(selectedPipe.pipeId, {
                          elbowCount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full border border-[#94A3B8] bg-white rounded-[2px] px-2 py-1 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Branch Direction
                    </label>
                    <div className="grid grid-cols-2 gap-1">
                      {(['Right', 'Left'] as const).map((dir) => (
                        <button
                          key={dir}
                          type="button"
                          onClick={() =>
                            onUpdatePipe(selectedPipe.pipeId, { branchDirection: dir })
                          }
                          className={`py-1 rounded-[2px] border text-[11px] font-medium ${
                            (selectedPipe.branchDirection || 'Right') === dir
                              ? 'bg-[#001B6B] text-white border-[#001B6B]'
                              : 'bg-white text-slate-700 border-[#94A3B8] hover:bg-slate-50'
                          }`}
                        >
                          {dir}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Insulation Specification
                  </label>
                  <input
                    type="text"
                    value={selectedPipe.insulationSpec}
                    onChange={(e) =>
                      onUpdatePipe(selectedPipe.pipeId, { insulationSpec: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onDeletePipe(selectedPipe.pipeId);
                    setSelectedPipeId(null);
                  }}
                  className="w-full py-1.5 border border-red-200 text-red-700 hover:bg-red-50 rounded font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Pipe Segment
                </button>
              </div>
            </div>
          ) : selectedItem ? (
            <div className="space-y-2.5 text-xs">
              <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500">
                    {selectedItem.category.replace('_', ' ')} · {selectedItem.type}
                  </div>
                  <h3 className="text-sm font-bold font-mono text-slate-900">
                    {selectedItem.equipmentId}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEquipment(selectedItem.recordId, {
                      rotationDeg: ((selectedItem.rotationDeg || 0) + 90) % 360,
                    })
                  }
                  className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50 inline-flex items-center gap-1"
                  title="Rotate 90°"
                >
                  <RotateCw className="w-3 h-3" />
                  {selectedItem.rotationDeg || 0}°
                </button>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Equipment ID</label>
                <input
                  type="text"
                  value={selectedItem.equipmentId}
                  onChange={(e) =>
                    onUpdateEquipment(selectedItem.recordId, {
                      equipmentId: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                />
              </div>

              {selectedItem.category === 'REFRIGERANT_ACCESSORY' ? (
                <div className="p-2 rounded-[2px] bg-blue-50 border border-blue-200 text-[10.5px] text-[#001B6B]">
                  <strong>Auto-Selected Refnet:</strong> Model is automatically calculated strictly from Blue Star Refnet standards based on connected downstream IDU capacity (no manual TR input).
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Capacity (TR)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={Number((selectedItem.capacityKw / 3.517).toFixed(2))}
                      onChange={(e) => {
                        const tr = Number(e.target.value) || 0;
                        onUpdateEquipment(selectedItem.recordId, {
                          capacityKw: Number((tr * 3.517).toFixed(2)),
                        });
                      }}
                      className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Capacity (kW)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={selectedItem.capacityKw}
                      onChange={(e) =>
                        onUpdateEquipment(selectedItem.recordId, {
                          capacityKw: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Pipe Distance (m)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={selectedItem.pipeLengthM ?? 0}
                    onChange={(e) =>
                      onUpdateEquipment(selectedItem.recordId, {
                        pipeLengthM: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Elevation (m)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={selectedItem.elevationM ?? 0}
                    onChange={(e) =>
                      onUpdateEquipment(selectedItem.recordId, {
                        elevationM: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                  />
                </div>
              </div>

              {selectedItem.category === 'OUTDOOR_UNIT' && (
                <div className="p-2 bg-blue-50 border border-blue-200 rounded-[2px] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#001B6B]">
                      ODU HP ({project.details.dischargeType})
                    </span>
                    <span className="font-mono text-slate-600">
                      {activeSysSummary ? `${activeSysSummary.outdoorCount}/4 ODUs` : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-600 mb-0.5">HP Rating</label>
                      <input
                        type="number"
                        min="2"
                        step="1"
                        value={selectedItem.hp ?? 0}
                        onChange={(e) => {
                          const nextHp = Math.max(0, Number(e.target.value) || 0);
                          const exactMatch = oduCatalogModels.find((m) => m.hp === nextHp);
                          if (exactMatch) {
                            onUpdateEquipment(selectedItem.recordId, {
                              modelNumber: exactMatch.modelNumber,
                              type: exactMatch.type,
                              manufacturer: exactMatch.manufacturer,
                              capacityKw: exactMatch.capacityKw,
                              heatingCapacityKw: exactMatch.heatingCapacityKw,
                              hp: exactMatch.hp,
                            });
                          } else {
                            onUpdateEquipment(selectedItem.recordId, { hp: nextHp });
                          }
                        }}
                        className="w-full border border-[#94A3B8] bg-white rounded-[2px] px-2 py-1 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-600 mb-0.5">Quick Pick HP</label>
                      <select
                        value={selectedItem.modelNumber}
                        onChange={(e) => {
                          const m = oduCatalogModels.find((c) => c.modelNumber === e.target.value);
                          if (m) {
                            onUpdateEquipment(selectedItem.recordId, {
                              modelNumber: m.modelNumber,
                              type: m.type,
                              manufacturer: m.manufacturer,
                              capacityKw: m.capacityKw,
                              heatingCapacityKw: m.heatingCapacityKw,
                              hp: m.hp,
                            });
                          }
                        }}
                        className="w-full border border-[#94A3B8] bg-white rounded-[2px] px-1.5 py-1 font-mono text-[11px]"
                      >
                        {oduCatalogModels.map((m) => (
                          <option key={m.modelNumber} value={m.modelNumber}>
                            {m.hp ? `${m.hp} HP` : m.modelNumber} ({(m.capacityKw / 3.517).toFixed(1)} TR)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Catalog Model Number
                </label>
                <select
                  value={selectedItem.modelNumber}
                  onChange={(e) => {
                    const m = effectiveCatalog.find((c) => c.modelNumber === e.target.value);
                    if (m) {
                      onUpdateEquipment(selectedItem.recordId, {
                        modelNumber: m.modelNumber,
                        type: m.type,
                        manufacturer: m.manufacturer,
                        capacityKw: m.capacityKw,
                        heatingCapacityKw: m.heatingCapacityKw,
                        hp: m.hp,
                      });
                    }
                  }}
                  className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                >
                  {effectiveCatalog
                    .filter((c) =>
                      selectedItem.category === 'OUTDOOR_UNIT'
                        ? c.category === 'OUTDOOR_UNIT' &&
                          isCatalogItemCompatibleWithDischarge(c, project.details.dischargeType)
                        : c.category === selectedItem.category
                    )
                    .map((m) => (
                      <option key={m.modelNumber} value={m.modelNumber}>
                        {m.modelNumber} ({m.type})
                      </option>
                    ))}
                </select>
              </div>

              {selectedPipeCatalogMatch && (
                <div className="p-2 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-700 space-y-0.5 tabular-nums">
                  <div>
                    <strong>Pipe Connection:</strong> Liq{' '}
                    {selectedPipeCatalogMatch.nominalPipeLiquidMm ?? '—'} mm / Gas{' '}
                    {selectedPipeCatalogMatch.nominalPipeGasMm ?? '—'} mm
                  </div>
                  <div>
                    <strong>Electrical:</strong> {selectedPipeCatalogMatch.electricalSpec || '—'}
                  </div>
                </div>
              )}

              {selectedItem.category === 'REFRIGERANT_ACCESSORY' &&
                !selectedItem.modelNumber.toLowerCase().includes('-o') && (() => {
                  const recRef = recommendRefnetModel(
                    selectedRefnetDownstreamKw,
                    false,
                    standards?.refnetStandards
                  );
                  return (
                    <div className="p-2.5 bg-blue-50 border border-blue-200 rounded space-y-1">
                      <div className="font-semibold text-blue-900">
                        Refnet Downstream Sizing Check
                      </div>
                      <div className="text-blue-800 tabular-nums">
                        Downstream Load:{' '}
                        <strong>
                          {formatCapacity(selectedRefnetDownstreamKw, project.uom.capacity)}
                        </strong>
                      </div>
                      <div className="text-blue-800">
                        Recommended:{' '}
                        <strong className="font-mono">
                          {recRef || 'Out of Verified Table Range'}
                        </strong>
                      </div>
                      {!recRef && selectedRefnetDownstreamKw > 0 && (
                        <div className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-300 px-2 py-1 rounded">
                          Load exceeds verified IDU-side Refnet standards table. Split branch.
                        </div>
                      )}
                      {selectedRefnetDownstreamKw > 0 &&
                        recRef &&
                        recRef !== selectedItem.modelNumber && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateEquipment(selectedItem.recordId, {
                                modelNumber: recRef,
                              })
                            }
                            className="mt-1 px-2 py-1 bg-[#0052A5] text-white rounded text-[11px] font-medium"
                          >
                            Apply Recommended Refnet
                          </button>
                        )}
                    </div>
                  );
                })()}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Floor</label>
                  <input
                    type="text"
                    value={selectedItem.floor}
                    onChange={(e) =>
                      onUpdateEquipment(selectedItem.recordId, { floor: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Room Name</label>
                  <input
                    type="text"
                    value={selectedItem.room}
                    onChange={(e) =>
                      onUpdateEquipment(selectedItem.recordId, { room: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                </div>
              </div>

              {selectedItem.category === 'INDOOR_UNIT' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Room Number</label>
                    <input
                      type="text"
                      value={selectedItem.roomNumber || ''}
                      onChange={(e) =>
                        onUpdateEquipment(selectedItem.recordId, { roomNumber: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Controller Type</label>
                    <select
                      value={selectedItem.controllerType || 'Wired Controller'}
                      onChange={(e) =>
                        onUpdateEquipment(selectedItem.recordId, { controllerType: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    >
                      <option value="Wired Controller">Wired Controller</option>
                      <option value="Wireless Remote">Wireless Remote</option>
                      <option value="Central Controller">Central Controller</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  System Number / Move System
                </label>
                <div className="flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    value={selectedItem.systemId}
                    onChange={(e) => onMoveEquipmentSystem(selectedItem.recordId, e.target.value)}
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                  >
                    {project.systems.map((s) => (
                      <option key={s.id} value={s.id}>
                        System {s.systemNumber} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {duplicateTagSet.has(selectedItem.equipmentId.trim().toUpperCase()) && (
                  <button
                    type="button"
                    onClick={() => onFixDuplicateId(selectedItem.recordId)}
                    className="w-full py-1.5 bg-red-600 text-white rounded font-medium"
                  >
                    Assign Unique ID (Fix Duplicate)
                  </button>
                )}

                {(!selectedItem.inSld || !selectedItem.inFloorLayout) && (
                  <button
                    type="button"
                    onClick={() =>
                      onToggleDrawingPresence(
                        selectedItem.recordId,
                        !selectedItem.inFloorLayout ? 'floor' : 'sld'
                      )
                    }
                    className="w-full py-1.5 bg-[#0052A5] text-white rounded font-medium"
                  >
                    Sync Missing Drawing Placement
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onCopyEquipment(selectedItem.recordId)}
                  className="w-full py-1.5 border border-slate-200 hover:bg-slate-50 rounded font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy &amp; Paste (Unique ID)
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteEquipment(selectedItem.recordId)}
                  className="w-full py-1.5 border border-red-200 text-red-700 hover:bg-red-50 rounded font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Equipment
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-slate-500 space-y-2">
              <div className="font-semibold text-slate-700">Properties Inspector</div>
              <p>
                Click any equipment symbol or refrigerant pipe on the CAD canvas to inspect and edit Model, Capacity, Equipment ID, Room, Floor, Pipe Connection, or Rotation.
              </p>
              <p className="text-[11px] text-slate-400">
                Use Shift+Click or drag a box on the canvas to multi-select and align equipment.
              </p>
            </div>
          )}
              </div>
            </aside>
          </>
        )}
      </div>

      {/* Equipment Placement Specification Dialog (Asks TR, Location & Meters when placing products) */}
      {pendingPlacement && (() => {
        const byDischarge = effectiveCatalog.filter((c) =>
          isCatalogItemCompatibleWithDischarge(c, project.details.dischargeType)
        );
        const compatible = byDischarge.filter(
          (c) =>
            c.category === pendingPlacement.category &&
            (c.type === pendingPlacement.typeName ||
              pendingPlacement.category === 'OUTDOOR_UNIT' ||
              pendingPlacement.category === 'REFRIGERANT_ACCESSORY')
        );
        const catFallback = byDischarge.filter((c) => c.category === pendingPlacement.category);
        const modelList =
          compatible.length > 0
            ? compatible
            : catFallback.length > 0
            ? catFallback
            : effectiveCatalog.filter((c) => c.category === pendingPlacement.category);
        const upstreamCandidates = project.equipment.filter(
          (eq) =>
            eq.systemId === activeSystemId &&
            (eq.category === 'OUTDOOR_UNIT' || eq.category === 'REFRIGERANT_ACCESSORY')
        );

        const handleConfirmPlacement = (e: React.FormEvent) => {
          e.preventDefault();
          const trNum = Number(pendingPlacement.capacityTr);
          const kwOverride =
            Number.isFinite(trNum) && trNum > 0
              ? Number((trNum * 3.517).toFixed(2))
              : pendingPlacement.capacityKw;
          const lenNum = Number(pendingPlacement.pipeLengthM);
          const elevNum = Number(pendingPlacement.elevationM);
          const floorClean = pendingPlacement.floor.trim() || 'Floor 1';
          const roomClean = pendingPlacement.room.trim() || 'Zone A';

          if (pendingPlacement.category !== 'OUTDOOR_UNIT') {
            setDefaultFloor(floorClean);
            setDefaultRoom(roomClean);
          }

          onPlaceEquipmentAt(
            pendingPlacement.modelNumber,
            pendingPlacement.typeName,
            activeSystemId,
            floorClean,
            roomClean,
            pendingPlacement.x,
            pendingPlacement.y,
            pendingPlacement.view,
            {
              capacityKwOverride: kwOverride,
              roomNumber: pendingPlacement.roomNumber,
              pipeLengthM: Number.isFinite(lenNum) ? Math.max(0, lenNum) : 12.0,
              elevationM: Number.isFinite(elevNum) ? elevNum : 0,
              connectFromEquipmentId: pendingPlacement.connectFromEquipmentId || undefined,
            }
          );
          setPendingPlacement(null);
          if (!keepToolActive) {
            setTool({ kind: 'select' });
          }
        };

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <form
              onSubmit={handleConfirmPlacement}
              className="bg-[#ECEEF2] border border-[#64748B] rounded-[3px] shadow-2xl w-full max-w-md overflow-hidden text-xs"
            >
              <div className="px-3.5 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A]">
                <div className="flex items-center gap-2">
                  <div className="bg-white rounded-[2px] p-0.5">
                    <ProductThumb
                      type={pendingPlacement.typeName}
                      category={pendingPlacement.category}
                      imageDataUrl={catalogByModel.get(pendingPlacement.modelNumber)?.imageDataUrl}
                      size={20}
                    />
                  </div>
                  <span className="font-semibold text-[13px]">
                    Place {pendingPlacement.typeName} — TR, Location &amp; Meters
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingPlacement(null)}
                  className="text-white/80 hover:text-white font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Catalog Model Number
                  </label>
                  <select
                    value={pendingPlacement.modelNumber}
                    onChange={(e) => {
                      const m = effectiveCatalog.find((c) => c.modelNumber === e.target.value);
                      if (m) {
                        setPendingPlacement({
                          ...pendingPlacement,
                          modelNumber: m.modelNumber,
                          typeName: m.type,
                          capacityKw: m.capacityKw,
                          capacityTr: m.capacityKw > 0 ? (m.capacityKw / 3.517).toFixed(2) : '0',
                        });
                      }
                    }}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white font-mono"
                  >
                    {modelList.map((m) => (
                      <option key={m.modelNumber} value={m.modelNumber}>
                        {m.modelNumber}
                        {m.capacityKw > 0
                          ? ` — ${(m.capacityKw / 3.517).toFixed(2)} TR (${m.capacityKw.toFixed(1)} kW)`
                          : ` — ${m.type}`}
                      </option>
                    ))}
                  </select>
                </div>

                {pendingPlacement.category === 'REFRIGERANT_ACCESSORY' ? (
                  <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-[2px] text-[11px] text-[#001B6B]">
                    <strong>Automatic Refnet Sizing:</strong> Do not enter TR manually. Model number will auto-update strictly from Blue Star Refnet standards once connected downstream IDUs are placed.
                  </div>
                ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Catalog Capacity (Verified)
                    </label>
                    <div className="w-full border border-slate-300 bg-slate-100 rounded px-2.5 py-1.5 font-mono text-slate-800">
                      {pendingPlacement.capacityKw > 0
                        ? `${(pendingPlacement.capacityKw / 3.517).toFixed(2)} TR`
                        : 'Auto / N/A'}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      = {pendingPlacement.capacityKw.toFixed(2)} kW (from catalogue)
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Distance / Pipe Length (m)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      required
                      value={pendingPlacement.pipeLengthM}
                      onChange={(e) =>
                        setPendingPlacement({ ...pendingPlacement, pipeLengthM: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                    />
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Metres from branch / ODU
                    </div>
                  </div>
                </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Floor / Level Location
                    </label>
                    <input
                      type="text"
                      list="vrf-floor-presets"
                      required
                      value={pendingPlacement.floor}
                      onChange={(e) =>
                        setPendingPlacement({ ...pendingPlacement, floor: e.target.value })
                      }
                      placeholder="e.g. Floor 1"
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                    />
                    <datalist id="vrf-floor-presets">
                      {floors.map((fl) => (
                        <option key={fl} value={fl} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Room / Area Location
                    </label>
                    <input
                      type="text"
                      required
                      value={pendingPlacement.room}
                      onChange={(e) =>
                        setPendingPlacement({ ...pendingPlacement, room: e.target.value })
                      }
                      placeholder="e.g. Conference Room"
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Room No. (Optional)
                    </label>
                    <input
                      type="text"
                      value={pendingPlacement.roomNumber}
                      onChange={(e) =>
                        setPendingPlacement({ ...pendingPlacement, roomNumber: e.target.value })
                      }
                      placeholder="e.g. 104"
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Elevation Height (m)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={pendingPlacement.elevationM}
                      onChange={(e) =>
                        setPendingPlacement({ ...pendingPlacement, elevationM: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                    />
                  </div>
                </div>

                {pendingPlacement.category !== 'OUTDOOR_UNIT' && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Connect Pipe From Upstream Node (Optional)
                    </label>
                    <select
                      value={pendingPlacement.connectFromEquipmentId}
                      onChange={(e) =>
                        setPendingPlacement({
                          ...pendingPlacement,
                          connectFromEquipmentId: e.target.value,
                        })
                      }
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white font-mono"
                    >
                      <option value="">Place Standalone — Connect Later with Line Tool</option>
                      {upstreamCandidates.map((up) => (
                        <option key={up.recordId} value={up.equipmentId}>
                          {up.equipmentId} ({up.modelNumber} · {up.floor})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingPlacement(null)}
                  className="px-3.5 py-1.5 border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white rounded font-semibold"
                >
                  Place on Drawing
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Piping Data Window (Actual Pipe Length in metres, Number of Elbows, Right / Left) */}
      {pendingPipe && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsedLen = Math.max(0.5, Number(pendingPipe.lengthM) || 12.0);
              const parsedElev = Number(pendingPipe.elevationM) || 0;
              const parsedElbows = Math.max(0, Math.round(Number(pendingPipe.elbowCount) || 0));

              if (pendingPipe.editingPipeId) {
                onUpdatePipe(pendingPipe.editingPipeId, {
                  pipeType: pendingPipe.pipeType,
                  diameterMm: pendingPipe.diameterMm,
                  gasDiameterMm: pendingPipe.gasDiameterMm,
                  lengthM: parsedLen,
                  lengthSource: 'manual',
                  elevationM: parsedElev,
                  elbowCount: parsedElbows,
                  branchDirection: pendingPipe.branchDirection,
                });
                setSelectedPipeId(pendingPipe.editingPipeId);
              } else {
                const newPipeId = `PIPE-${String(project.pipes.length + 1).padStart(3, '0')}`;
                onAddPipe({
                  pipeId: newPipeId,
                  systemId: pendingPipe.systemId,
                  pipeType: pendingPipe.pipeType,
                  fromEquipmentId: pendingPipe.fromEquipmentId,
                  toEquipmentId: pendingPipe.toEquipmentId,
                  diameterMm: pendingPipe.diameterMm,
                  gasDiameterMm: pendingPipe.gasDiameterMm,
                  lengthM: parsedLen,
                  lengthSource: 'manual',
                  elevationM: parsedElev,
                  elbowCount: parsedElbows,
                  branchDirection: pendingPipe.branchDirection,
                  insulationSpec: '19mm Nitrile Rubber',
                  waypoints: pendingPipe.waypoints,
                });
                setSelectedPipeId(newPipeId);
              }
              onSelectHighlight(null);
              setSelectedRecordIds([]);
              setPendingPipe(null);
            }}
            className="bg-[#ECEEF2] border border-[#64748B] rounded-[3px] shadow-2xl w-full max-w-sm overflow-hidden text-xs"
          >
            <div className="px-3.5 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A]">
              <span className="font-semibold text-[13px]">
                Piping Data ({pendingPipe.fromEquipmentId} → {pendingPipe.toEquipmentId})
              </span>
              <button
                type="button"
                onClick={() => setPendingPipe(null)}
                className="text-white/80 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 space-y-2.5 bg-[#ECEEF2]">
              <div className="bg-white border border-[#B8C2CC] rounded-[2px] p-3 space-y-2.5">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Pipe Type
                  </label>
                  <select
                    value={pendingPipe.pipeType}
                    onChange={(e) =>
                      setPendingPipe({ ...pendingPipe, pipeType: e.target.value as PipeType })
                    }
                    className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 bg-white"
                  >
                    <option value="Liquid">Liquid Pipe</option>
                    <option value="Gas">Gas Pipe</option>
                    <option value="Suction">Suction Pipe</option>
                    <option value="Oil Equalising">Oil Equalising Pipe</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-800 mb-1">
                      Actual Pipe Length (metres)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      autoFocus
                      required
                      value={pendingPipe.lengthM}
                      onChange={(e) =>
                        setPendingPipe({ ...pendingPipe, lengthM: e.target.value })
                      }
                      className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-800 mb-1">
                      Number of Elbows (Pcs)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      value={pendingPipe.elbowCount}
                      onChange={(e) =>
                        setPendingPipe({ ...pendingPipe, elbowCount: e.target.value })
                      }
                      className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 font-mono bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-800 mb-1">
                      Branch Direction
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      {(['Right', 'Left'] as const).map((dir) => (
                        <label
                          key={dir}
                          className={`flex items-center justify-center gap-1.5 py-1 px-2 rounded-[2px] border cursor-pointer font-medium ${
                            pendingPipe.branchDirection === dir
                              ? 'border-[#0052A5] bg-blue-50 text-[#001B6B]'
                              : 'border-[#94A3B8] bg-white text-slate-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="branchDirection"
                            value={dir}
                            checked={pendingPipe.branchDirection === dir}
                            onChange={() =>
                              setPendingPipe({ ...pendingPipe, branchDirection: dir })
                            }
                            className="accent-[#001B6B]"
                          />
                          {dir}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-800 mb-1">
                      Elevation Diff (m)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={pendingPipe.elevationM}
                      onChange={(e) =>
                        setPendingPipe({ ...pendingPipe, elevationM: e.target.value })
                      }
                      className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 font-mono bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="px-3.5 py-2 bg-[#DDE2E9] border-t border-[#B8C2CC] flex justify-end gap-2">
              <button
                type="submit"
                className="px-4 py-1 bg-[#001B6B] hover:bg-[#0B2C52] text-white rounded-[2px] font-semibold"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => setPendingPipe(null)}
                className="px-3.5 py-1 border border-[#94A3B8] rounded-[2px] bg-white text-slate-800 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Catalog-Validated IDU Selection Modal */}
      {iduPickerTarget && (
        <IduSelectionModal
          initialCategoryLabel={iduPickerTarget.label}
          initialTypeName={iduPickerTarget.typeName}
          catalog={effectiveCatalog}
          defaultFloor={defaultFloor}
          defaultRoom={defaultRoom}
          defaultPipeLengthM={project.details.defaultPipeLengthM ?? 12}
          floors={floors}
          upstreamNodes={project.equipment
            .filter(
              (eq) =>
                eq.systemId === activeSystemId &&
                (eq.category === 'OUTDOOR_UNIT' || eq.category === 'REFRIGERANT_ACCESSORY')
            )
            .map((eq) => ({
              equipmentId: eq.equipmentId,
              modelNumber: eq.modelNumber,
              floor: eq.floor,
            }))}
          onPlace={({ model, quantity, floor, room, pipeLengthM, elevationM, connectFromEquipmentId }) => {
            setDefaultFloor(floor);
            setDefaultRoom(room);
            const existingIdus = project.equipment.filter(
              (eq) => eq.systemId === activeSystemId && eq.category === 'INDOOR_UNIT'
            );
            const baseCount = existingIdus.length;
            for (let i = 0; i < quantity; i++) {
              const col = (baseCount + i) % 5;
              const row = Math.floor((baseCount + i) / 5);
              const px =
                typeof iduPickerTarget.dropX === 'number'
                  ? iduPickerTarget.dropX + i * 165
                  : 160 + col * 165;
              const py =
                typeof iduPickerTarget.dropY === 'number'
                  ? iduPickerTarget.dropY
                  : 310 + row * 165;
              onPlaceEquipmentAt(
                model.modelNumber,
                model.type,
                activeSystemId,
                floor,
                quantity > 1 ? `${room} #${i + 1}` : room,
                px,
                py,
                drawingMode,
                {
                  capacityKwOverride: model.capacityKw,
                  pipeLengthM,
                  elevationM,
                  connectFromEquipmentId,
                }
              );
            }
            setIduPickerTarget(null);
            setTool({ kind: 'select' });
          }}
          onClose={() => setIduPickerTarget(null)}
        />
      )}

      {/* Bottom-Docked AutoCAD Command-Bar AI Drawing Assistant */}
      {onExecuteAiActions && (
        <AiCommandBar
          drawingState={buildAiDrawingState(project, summary, selectedSystemId)}
          catalogSummary={effectiveCatalog
            .map(
              (c) =>
                `${c.modelNumber} | ${c.category} | ${c.type}${
                  c.dischargeType ? ` | ${c.dischargeType}` : ''
                }${c.hp ? ` | ${c.hp}HP` : ''}${
                  c.capacityKw > 0 ? ` | ${(c.capacityKw / 3.517).toFixed(2)}TR/${c.capacityKw}kW` : ''
                }`
            )
            .join('\n')}
          standardsSummary={`Table 4 First Branch Ranges: ${(
            standards?.firstBranchIduPiping || []
          )
            .map((r) => `${r.minCapacityKw}-${r.maxCapacityKw}kW -> S:${r.suctionDiaMm}/L:${r.liquidDiaMm}mm`)
            .join('; ')}`}
          referenceOverlayUrl={referenceOverlayUrl}
          showReferenceOverlay={showReferenceOverlay}
          onInsertReferenceImage={(url) => {
            setReferenceOverlayUrl(url);
            setShowReferenceOverlay(true);
          }}
          onHideReferenceOverlay={() => setShowReferenceOverlay(false)}
          onRemoveReferenceOverlay={() => {
            setShowReferenceOverlay(false);
            setReferenceOverlayUrl(null);
          }}
          onExecuteActions={onExecuteAiActions}
        />
      )}
    </div>
  );
};
