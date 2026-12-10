import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  GitBranch,
  Grid,
  Hand,
  Layers,
  MapPin,
  MousePointer,
  Plus,
  Redo2,
  RotateCw,
  Ruler,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  VRF_CATALOG,
  formatCapacity,
  formatPipeLength,
  recommendRefnetModel,
} from '../data/catalog';
import {
  AnnotationKind,
  CatalogItem,
  DrawingAnnotation,
  EquipmentItem,
  PipeType,
  RefrigerantPipe,
  VerificationSummary,
  VrfProject,
} from '../types/vrf';
import { computeDownstreamCapacityKw } from '../utils/verificationEngine';
import { CAD_TOOLBAR_ITEMS, CadEquipmentSymbol } from './CadSymbols';

interface EquipmentDesignerProps {
  project: VrfProject;
  catalog: CatalogItem[];
  summary: VerificationSummary;
  selectedSystemId: string;
  initialSubView?: 'sld' | 'floor';
  highlightedRecordId: string | null;
  onSelectHighlight: (recordId: string | null) => void;
  onSelectSystem: (systemId: string) => void;
  onNewSystem: () => void;
  onOpenProjectSettings: () => void;
  onPlaceEquipmentAt: (
    modelNumber: string,
    typeName: string,
    systemId: string,
    floor: string,
    room: string,
    x: number,
    y: number,
    view: 'sld' | 'floor'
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
}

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
  summary,
  selectedSystemId,
  initialSubView = 'sld',
  highlightedRecordId,
  onSelectHighlight,
  onSelectSystem,
  onNewSystem,
  onOpenProjectSettings,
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
}) => {
  const effectiveCatalog = catalog.length ? catalog : VRF_CATALOG;

  const [drawingMode, setDrawingMode] = useState<'sld' | 'floor'>(initialSubView);
  const [tool, setTool] = useState<ToolMode>({ kind: 'select' });
  const [activeFloor, setActiveFloor] = useState<string>('ALL');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panningStart, setPanningStart] = useState<{
    mx: number;
    my: number;
    px: number;
    py: number;
  } | null>(null);
  const [inspectorWidth, setInspectorWidth] = useState<number>(330);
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

  // Pipe drawing draft state (Ortho H/V vs Angled, Dual Liquid+Gas display)
  const [pipeRouting, setPipeRouting] = useState<'ortho' | 'angled'>('ortho');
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

  const [defaultFloor] = useState<string>('Floor 1');
  const [defaultRoom] = useState<string>('Zone A');

  const canvasViewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDrawingMode(initialSubView);
  }, [initialSubView]);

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

  const snapCoord = (val: number) => {
    if (!project.drawingSettings.snapToGrid) return Math.round(val);
    const g = project.drawingSettings.gridSizePx || 20;
    return Math.round(val / g) * g;
  };

  const toCanvasCoords = (clientX: number, clientY: number, applySnap = true) => {
    const rect = canvasViewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: 100, y: 100 };
    const rawX = Math.max(10, (clientX - rect.left - pan.x) / zoom);
    const rawY = Math.max(10, (clientY - rect.top - pan.y) / zoom);
    return applySnap
      ? { x: snapCoord(rawX), y: snapCoord(rawY) }
      : { x: Math.round(rawX), y: Math.round(rawY) };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (justFinishedMarqueeRef.current) {
      justFinishedMarqueeRef.current = false;
      return;
    }

    if (tool.kind === 'place_equipment') {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      onPlaceEquipmentAt(
        tool.modelNumber,
        tool.typeName,
        activeSystemId,
        defaultFloor,
        defaultRoom,
        Math.max(20, x - 62),
        Math.max(20, y - 26),
        drawingMode
      );
      if (!keepToolActive) {
        setTool({ kind: 'select' });
      }
      return;
    }

    if (tool.kind === 'draw_pipe' && pipeDraftStart) {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      if (pipeRouting === 'ortho') {
        const last = pipeWaypoints[pipeWaypoints.length - 1] || pipeDraftStart;
        const dx = Math.abs(x - last.x);
        const dy = Math.abs(y - last.y);
        const orthoPoint = dx >= dy ? { x, y: last.y } : { x: last.x, y };
        setPipeWaypoints((prev) => [...prev, orthoPoint]);
      } else {
        // Free / Angled manual waypoint
        setPipeWaypoints((prev) => [...prev, { x, y }]);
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
    const initialLenM = scale ? Number((pixelLen / scale).toFixed(2)) : 12.0;

    const newPipeId = `PIPE-${String(project.pipes.length + 1).padStart(3, '0')}`;
    onAddPipe({
      pipeId: newPipeId,
      systemId: item.systemId,
      pipeType: tool.pipeType,
      fromEquipmentId: fromItem.equipmentId,
      toEquipmentId: item.equipmentId,
      diameterMm: item.category === 'INDOOR_UNIT' && item.capacityKw <= 5.6 ? 6.4 : 9.5,
      gasDiameterMm: item.category === 'INDOOR_UNIT' && item.capacityKw <= 5.6 ? 12.7 : 15.9,
      lengthM: initialLenM,
      lengthSource: scale ? 'calibrated' : 'manual',
      elevationM: 0,
      insulationSpec: '19mm Nitrile Rubber',
      waypoints: pipeWaypoints,
    });
    setSelectedPipeId(newPipeId);
    onSelectHighlight(null);
    setSelectedRecordIds([]);
    setPipeDraftStart(null);
    setPipeWaypoints([]);
    setPipeWarning(null);
  };

  const handleViewportMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const coords = toCanvasCoords(e.clientX, e.clientY, false);
    setCursorPos(coords);

    if (panningStart) {
      setPan({
        x: panningStart.px + (e.clientX - panningStart.mx),
        y: panningStart.py + (e.clientY - panningStart.my),
      });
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
          Math.max(10, snapCoord(dragState.origins[0].x + dx)),
          Math.max(10, snapCoord(dragState.origins[0].y + dy))
        );
      } else {
        onBatchUpdatePositions(
          dragState.origins.map((o) => ({
            recordId: o.recordId,
            x: Math.max(10, snapCoord(o.x + dx)),
            y: Math.max(10, snapCoord(o.y + dy)),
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

  // Available catalog models matching active placement tool
  const placementCompatibleModels = useMemo(() => {
    if (tool.kind !== 'place_equipment') return [];
    const list = effectiveCatalog.filter(
      (c) =>
        c.category === tool.category &&
        (c.type === tool.typeName || tool.category === 'OUTDOOR_UNIT' || tool.category === 'REFRIGERANT_ACCESSORY')
    );
    return list.length > 0
      ? list
      : effectiveCatalog.filter((c) => c.category === tool.category);
  }, [tool, effectiveCatalog]);

  const oduCatalogModels = useMemo(
    () => effectiveCatalog.filter((c) => c.category === 'OUTDOOR_UNIT'),
    [effectiveCatalog]
  );

  const selectedPipeCatalogMatch = useMemo(() => {
    if (!selectedItem) return undefined;
    return effectiveCatalog.find((c) => c.modelNumber === selectedItem.modelNumber);
  }, [selectedItem, effectiveCatalog]);

  return (
    <div className="space-y-2.5">
      {/* Compact Project Information Banner */}
      <div className="bg-white border border-slate-200 rounded-md px-3.5 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onOpenProjectSettings}
            className="font-semibold text-[#0B2C52] hover:underline text-left"
          >
            {project.details.projectName}
          </button>
          <span className="text-slate-500">
            Customer: <strong className="text-slate-800">{project.details.customer.name || '—'}</strong>
          </span>
          <span className="text-slate-500">
            Mode: <strong className="text-slate-800">{activeSystem?.systemMode || project.details.designCondition.systemType}</strong>
          </span>
          <span className="text-slate-500">
            Config: <strong className="text-slate-800">{project.details.dischargeType}</strong>
          </span>
        </div>
        <div className="text-[11px] text-slate-500 tabular-nums">
          Engineer: <strong className="text-slate-800">{project.details.bsl.engineerName || '—'}</strong> · Date:{' '}
          <strong className="text-slate-800">{project.details.date}</strong>
        </div>
      </div>

      {/* Dark Blue CAD Equipment & Pipe Palette */}
      <div className="bg-[#0B2C52] text-white rounded-lg border border-[#07203D] shadow-sm overflow-visible relative">
        <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto border-b border-white/15">
          {/* Prominent Change ODU + Diversity Block (Matching Reference Pic 8) */}
          <div className="relative shrink-0 flex items-center gap-1.5 pr-2 border-r border-white/20">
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
              className="px-2.5 py-2 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] leading-tight text-center min-w-[64px] shadow-sm cursor-grab active:cursor-grabbing"
              title="Click to choose ODU model, or drag directly onto canvas"
            >
              Change
              <br />
              ODU
            </button>
            <div className="bg-[#082240] border border-white/20 rounded px-2 py-1 text-center min-w-[64px]">
              <div className="text-[9px] text-sky-200 uppercase">Diversity</div>
              <div className="font-mono text-xs font-bold text-white tabular-nums">
                {activeSysSummary ? `${activeSysSummary.connectedRatioPct.toFixed(0)}%` : '0%'}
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
                    (c) => c.category === item.category && c.type === item.typeName
                  ) || effectiveCatalog.find((c) => c.modelNumber === item.defaultModel)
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
                    : `${item.label} — Drag onto canvas OR click then click canvas to place`
                }
                className={`flex flex-col items-center justify-center px-2 py-1.5 rounded min-w-[56px] shrink-0 transition-colors ${
                  item.category !== 'PIPE' ? 'cursor-grab active:cursor-grabbing' : ''
                } ${
                  isActive
                    ? 'bg-sky-500 text-white ring-2 ring-white'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <div className="bg-white rounded p-0.5 mb-1">
                  <CadEquipmentSymbol type={item.typeName} category={item.category} size={22} />
                </div>
                <span className="text-[10px] font-medium whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Change / Place ODU Picker Popover */}
        {showChangeOduPicker && (
          <div className="absolute left-3 top-[74px] z-40 w-80 bg-white text-slate-900 border border-slate-300 rounded-md shadow-xl p-3 text-xs space-y-2.5">
            <div className="font-bold text-[#0B2C52] flex items-center justify-between border-b border-slate-200 pb-1.5">
              <span>ODU Selection ({activeSystem?.name})</span>
              <button
                type="button"
                onClick={() => setShowChangeOduPicker(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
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
                  className="p-2 border border-slate-200 rounded hover:border-[#0052A5] flex items-center justify-between gap-2 cursor-grab"
                >
                  <div>
                    <div className="font-mono font-bold text-slate-900">{odu.modelNumber}</div>
                    <div className="text-[11px] text-slate-500">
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
                      className="px-2 py-0.5 bg-[#0052A5] text-white rounded text-[10px] font-medium"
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
                      className="px-2 py-0.5 border border-slate-300 text-slate-700 rounded text-[10px]"
                    >
                      Replace Sys ODU
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CAD Utility & Mode Sub-bar */}
        <div className="px-3 py-1.5 bg-[#082240] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTool({ kind: 'select' });
                setPipeDraftStart(null);
                setPipeWaypoints([]);
              }}
              className={`px-2.5 py-1 rounded inline-flex items-center gap-1 ${
                tool.kind === 'select' ? 'bg-sky-600 text-white' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              <MousePointer className="w-3.5 h-3.5" />
              Select
            </button>
            <button
              type="button"
              onClick={() => setTool({ kind: 'pan' })}
              className={`px-2.5 py-1 rounded inline-flex items-center gap-1 ${
                tool.kind === 'pan' ? 'bg-sky-600 text-white' : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              Pan
            </button>

            {/* Active Equipment Model Picker + Keep Tool toggle */}
            {tool.kind === 'place_equipment' && (
              <div className="inline-flex items-center gap-1.5 bg-sky-900/80 border border-sky-400/50 rounded px-2 py-0.5">
                <span className="text-[11px] text-sky-200">Model:</span>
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
                  className="bg-[#0B2C52] text-white text-xs rounded px-1.5 py-0.5 font-mono border border-sky-400/40"
                >
                  {placementCompatibleModels.map((m) => (
                    <option key={m.modelNumber} value={m.modelNumber}>
                      {m.modelNumber}
                      {m.capacityKw > 0 ? ` (${formatCapacity(m.capacityKw, project.uom.capacity)})` : ''}
                      {m.supportedCapacityMaxKw ? ` [<= ${m.supportedCapacityMaxKw}kW]` : ''}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1 text-[11px] text-sky-100 cursor-pointer ml-1">
                  <input
                    type="checkbox"
                    checked={keepToolActive}
                    onChange={(e) => setKeepToolActive(e.target.checked)}
                  />
                  Multi-Place
                </label>
              </div>
            )}

            {/* Pipe Options: Type + Ortho/Angled + Dual Liq/Gas */}
            {tool.kind === 'draw_pipe' && (
              <div className="inline-flex items-center gap-1.5">
                <select
                  value={tool.pipeType}
                  onChange={(e) =>
                    setTool({ kind: 'draw_pipe', pipeType: e.target.value as PipeType })
                  }
                  className="bg-sky-700 text-white text-xs rounded px-2 py-1 border border-sky-400"
                >
                  <option value="Liquid">Liquid Pipe</option>
                  <option value="Gas">Gas Pipe</option>
                  <option value="Suction">Suction Pipe</option>
                  <option value="Oil Equalising">Oil Equalising Pipe</option>
                </select>
                <button
                  type="button"
                  onClick={() => setPipeRouting((r) => (r === 'ortho' ? 'angled' : 'ortho'))}
                  className="px-2 py-1 rounded bg-sky-700 border border-sky-400 text-[11px]"
                  title="Toggle Horizontal/Vertical Orthogonal vs Free Angled line segments"
                >
                  {pipeRouting === 'ortho' ? 'Ortho (H/V)' : 'Angled Line'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowDualLiquidGas((v) => !v)}
              className={`px-2 py-1 rounded text-[11px] ${
                showDualLiquidGas ? 'bg-sky-600 text-white' : 'bg-white/10 hover:bg-white/20'
              }`}
              title="Toggle separate Liquid & Gas pipe lines on SLD"
            >
              Dual Liq/Gas
            </button>

            <span className="text-white/20 mx-0.5">|</span>

            <button
              type="button"
              onClick={() => setTool({ kind: 'annotate', annKind: 'dimension' })}
              className={`px-2 py-1 rounded inline-flex items-center gap-1 ${
                tool.kind === 'annotate' && tool.annKind === 'dimension'
                  ? 'bg-sky-600 text-white'
                  : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              Dim
            </button>
            <button
              type="button"
              onClick={() => setTool({ kind: 'annotate', annKind: 'text' })}
              className={`px-2 py-1 rounded inline-flex items-center gap-1 ${
                tool.kind === 'annotate' && tool.annKind === 'text'
                  ? 'bg-sky-600 text-white'
                  : 'bg-white/10 hover:bg-white/20'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              Label
            </button>
            {tool.kind === 'annotate' && (
              <input
                type="text"
                value={annTextInput}
                onChange={(e) => setAnnTextInput(e.target.value)}
                placeholder="Text..."
                className="bg-white text-slate-900 px-2 py-0.5 rounded text-xs w-28"
              />
            )}

            <span className="text-white/20 mx-0.5">|</span>

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-35"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-35"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <span className="text-white/20 mx-0.5">|</span>

            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
              className="px-1.5 py-1 rounded bg-white/10 hover:bg-white/20"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 font-mono text-[11px] tabular-nums"
              title="Reset Zoom & Pan"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="px-1.5 py-1 rounded bg-white/10 hover:bg-white/20"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleGrid}
              className={`px-2 py-1 rounded inline-flex items-center gap-1 ${
                project.drawingSettings.gridEnabled ? 'bg-sky-600 text-white' : 'bg-white/10'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={onToggleSnap}
              className={`px-2 py-1 rounded text-[11px] ${
                project.drawingSettings.snapToGrid ? 'bg-sky-600 text-white' : 'bg-white/10'
              }`}
            >
              Snap
            </button>
          </div>

          {activeSystem && activeSysSummary && (
            <div className="flex items-center gap-3.5 text-[11px] font-mono tabular-nums">
              <span>
                Limit: <strong>{activeSystem.pipingLimits.totalPipingMaxM}m</strong>
              </span>
              <span>
                Used: <strong>{activeSystem.pipingActuals.totalPipingM.toFixed(1)}m</strong>
              </span>
              <span>
                Rem:{' '}
                <strong>
                  {Math.max(
                    0,
                    activeSystem.pipingLimits.totalPipingMaxM -
                      activeSystem.pipingActuals.totalPipingM
                  ).toFixed(1)}
                  m
                </strong>
              </span>
            </div>
          )}
        </div>
      </div>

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

      {/* Main Split: White CAD Workspace + Resizable Properties Inspector */}
      <div className="flex flex-col lg:flex-row gap-0 items-stretch bg-white border border-slate-200 rounded-lg overflow-hidden">
        {/* CAD Drawing Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Sub-View Switcher + System Sheet Tabs */}
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex bg-slate-200/70 p-0.5 rounded">
                <button
                  type="button"
                  onClick={() => setDrawingMode('sld')}
                  className={`px-3 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 ${
                    drawingMode === 'sld' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  SLD Diagram
                </button>
                <button
                  type="button"
                  onClick={() => setDrawingMode('floor')}
                  className={`px-3 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 ${
                    drawingMode === 'floor' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Floor Layout
                </button>
              </div>

              {/* System Sheet Tabs */}
              <div className="inline-flex items-center gap-1 border-l border-slate-300 pl-2">
                <button
                  type="button"
                  onClick={() => onSelectSystem('ALL')}
                  className={`px-2 py-1 rounded text-[11px] font-medium ${
                    selectedSystemId === 'ALL'
                      ? 'bg-[#0B2C52] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  All
                </button>
                {project.systems.map((sys) => (
                  <button
                    key={sys.id}
                    type="button"
                    onClick={() => onSelectSystem(sys.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium ${
                      selectedSystemId === sys.id
                        ? 'bg-[#0052A5] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Sys {sys.systemNumber}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onNewSystem}
                  className="px-1.5 py-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  title="Add New VRF System"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {drawingMode === 'floor' && (
                <select
                  value={activeFloor}
                  onChange={(e) => setActiveFloor(e.target.value)}
                  className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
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

            <div className="text-[11px] text-slate-500 tabular-nums">
              {placedItems.length} node(s) · {visiblePipes.length} pipe(s) · Shift+Click or drag box to multi-select
            </div>
          </div>

          {/* White CAD Canvas */}
          <div
            ref={canvasViewportRef}
            className={`relative h-[560px] w-full overflow-hidden select-none bg-white ${
              tool.kind === 'pan'
                ? 'cursor-grab active:cursor-grabbing'
                : tool.kind !== 'select'
                ? 'cursor-crosshair'
                : 'cursor-default'
            }`}
            style={{
              backgroundImage: project.drawingSettings.gridEnabled
                ? `radial-gradient(#cbd5e1 1px, transparent 1px)`
                : undefined,
              backgroundSize: `${(project.drawingSettings.gridSizePx || 20) * zoom}px ${
                (project.drawingSettings.gridSizePx || 20) * zoom
              }px`,
              backgroundPosition: `${pan.x}px ${pan.y}px`,
            }}
            onMouseDown={(e) => {
              if (tool.kind === 'pan' || e.button === 1) {
                setPanningStart({ mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y });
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
                  x: Math.max(20, x - 62),
                  y: Math.max(20, y - 26),
                  ...payload,
                });
              } else if (tool.kind === 'place_equipment') {
                setDropPreview({
                  x: Math.max(20, x - 62),
                  y: Math.max(20, y - 26),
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
                onPlaceEquipmentAt(
                  payload.modelNumber,
                  payload.typeName,
                  activeSystemId,
                  defaultFloor,
                  defaultRoom,
                  Math.max(20, x - 62),
                  Math.max(20, y - 26),
                  drawingMode
                );
                setTool({ kind: 'select' });
              }
              draggingPaletteToolRef.current = null;
            }}
          >
            <div
              className="absolute top-0 left-0 origin-top-left"
              style={{
                width: 1400,
                height: 750,
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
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
              {(dropPreview || (tool.kind === 'place_equipment' && cursorPos.x > 0 && !dragState)) && (() => {
                const ghost = dropPreview || (tool.kind === 'place_equipment' ? {
                  x: Math.max(20, snapCoord(cursorPos.x) - 62),
                  y: Math.max(20, snapCoord(cursorPos.y) - 26),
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
                      <CadEquipmentSymbol type={ghost.typeName} category={ghost.category} size={22} />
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

              {/* Architectural Zones on Floor Layout */}
              {drawingMode === 'floor' && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  <rect x={40} y={35} width={280} height={120} fill="rgba(241,245,249,0.5)" stroke="#94a3b8" strokeDasharray="5 4" rx={4} />
                  <text x={52} y={55} fontSize="11" fill="#475569" fontWeight="600">TERRACE — ODU DECK</text>
                  <rect x={40} y={180} width={760} height={140} fill="rgba(248,250,252,0.7)" stroke="#cbd5e1" rx={4} />
                  <text x={52} y={200} fontSize="11" fill="#475569" fontWeight="600">NORTH WING — OFFICES / LOBBY / LABS</text>
                  <rect x={40} y={340} width={760} height={160} fill="rgba(248,250,252,0.7)" stroke="#cbd5e1" rx={4} />
                  <text x={52} y={360} fontSize="11" fill="#475569" fontWeight="600">SOUTH WING — CABINS / MEETING ROOMS</text>
                </svg>
              )}

              {/* Drawn Refrigerant Pipes SVG Layer (pointer-events-none container; pointer-events-auto on pipes) */}
              {drawingMode === 'sld' && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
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
                        {project.uom.showPipeDiameters && (
                          <g transform={`translate(${midPt.x - 42}, ${midPt.y - 12})`}>
                            <rect
                              width={84}
                              height={16}
                              rx={3}
                              fill="#FFFFFF"
                              stroke={isSel ? '#DC2626' : '#CBD5E1'}
                              strokeWidth={1}
                            />
                            <text
                              x={42}
                              y={11}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontFamily="JetBrains Mono, monospace"
                              fill="#0F172A"
                            >
                              ø{pipe.diameterMm}/{pipe.gasDiameterMm} · {pipe.lengthM}m
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Active pipe draft preview (with live Ortho/Angled cursor tracking) */}
                  {pipeDraftStart && (() => {
                    const lastPt = pipeWaypoints[pipeWaypoints.length - 1] || pipeDraftStart;
                    const cx = snapCoord(cursorPos.x);
                    const cy = snapCoord(cursorPos.y);
                    const previewPts =
                      pipeRouting === 'ortho'
                        ? [
                            { x: pipeDraftStart.x, y: pipeDraftStart.y },
                            ...pipeWaypoints,
                            Math.abs(cx - lastPt.x) >= Math.abs(cy - lastPt.y)
                              ? { x: cx, y: lastPt.y }
                              : { x: lastPt.x, y: cy },
                            { x: cx, y: cy },
                          ]
                        : [{ x: pipeDraftStart.x, y: pipeDraftStart.y }, ...pipeWaypoints, { x: cx, y: cy }];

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
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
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
                    className={`group absolute top-0 left-0 w-[124px] rounded border px-2 py-1.5 bg-white transition-shadow ${
                      tool.kind === 'draw_pipe'
                        ? 'cursor-crosshair'
                        : tool.kind === 'select' || tool.kind === 'place_equipment'
                        ? 'cursor-grab active:cursor-grabbing'
                        : 'cursor-pointer'
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#0052A5] border-[#0052A5] shadow-md z-20'
                        : 'border-slate-300 hover:border-[#0052A5] z-10'
                    } ${hasError ? 'border-red-500 bg-red-50/90' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={(e) => handlePortClick(item, e)}
                      title={`Connection Port (${item.equipmentId})`}
                      className={`absolute -left-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border border-white transition-transform ${
                        pipeDraftStart?.equipmentId === item.equipmentId
                          ? 'bg-sky-500 scale-125'
                          : 'bg-[#0052A5] opacity-80 group-hover:opacity-100'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={(e) => handlePortClick(item, e)}
                      title={`Connection Port (${item.equipmentId})`}
                      className={`absolute -right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border border-white transition-transform ${
                        pipeDraftStart?.equipmentId === item.equipmentId
                          ? 'bg-sky-500 scale-125'
                          : 'bg-[#0052A5] opacity-80 group-hover:opacity-100'
                      }`}
                    />

                    <div className="flex items-center gap-1.5">
                      <CadEquipmentSymbol type={item.type} category={item.category} size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] font-bold text-slate-900 truncate">
                            {item.equipmentId}
                          </span>
                          {hasError ? (
                            <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        {project.uom.showModelTags && (
                          <div className="text-[10px] font-medium text-slate-700 truncate">
                            {item.modelNumber}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 flex items-center justify-between text-[9.5px] text-slate-500 tabular-nums border-t border-slate-100 pt-0.5">
                      <span className="truncate">
                        {item.capacityKw > 0
                          ? formatCapacity(item.capacityKw, project.uom.capacity)
                          : item.type}
                      </span>
                      {item.hp ? <span className="font-semibold text-[#0052A5]">{item.hp}HP</span> : null}
                    </div>
                  </div>
                );
              })}

              {placedItems.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="bg-white/95 border border-slate-200 rounded-lg px-6 py-5 text-center max-w-md shadow-sm">
                    <div className="text-sm font-semibold text-slate-900">
                      Blank Manual CAD Workspace
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      <strong>Drag any product</strong> (Change ODU, Refnet, Indoor Unit, or Controller) from the dark-blue toolbar directly onto this white canvas — or click a tool, pick a Model, and click here to place. Drag placed symbols anywhere and use the <strong>Line</strong> tool to connect pipes.
                    </p>
                  </div>
                </div>
              )}
            </div>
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
          <div className="px-3.5 py-1.5 bg-[#0B2C52] text-slate-100 text-[11px] font-mono flex flex-wrap items-center justify-between gap-3 tabular-nums">
            <div className="flex flex-wrap items-center gap-4">
              <span>
                XY: {cursorPos.x}, {cursorPos.y}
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
                ? `PIPE ${selectedPipe.pipeId}`
                : 'READY'}
            </div>
          </div>
        </div>

        {/* Resizable Splitter Handle */}
        <div
          onMouseDown={() => setResizingPanel(true)}
          className="hidden lg:block w-1.5 bg-slate-100 hover:bg-[#0052A5] cursor-col-resize transition-colors border-l border-r border-slate-200"
          title="Drag to resize properties panel"
        />

        {/* Right Resizable Properties Inspector */}
        <aside
          className="w-full lg:w-[var(--inspector-w)] shrink-0 p-4 bg-white overflow-y-auto max-h-[650px]"
          ref={(el) => {
            if (el) el.style.setProperty('--inspector-w', `${inspectorWidth}px`);
          }}
        >
          {selectedPipe ? (
            <div className="space-y-3 text-xs">
              <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500">Refrigerant Pipe Properties</div>
                  <h3 className="text-sm font-bold font-mono text-slate-900">
                    {selectedPipe.pipeId}
                  </h3>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#0052A5]">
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

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Liquid Dia (mm)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={selectedPipe.diameterMm}
                      onChange={(e) =>
                        onUpdatePipe(selectedPipe.pipeId, { diameterMm: Number(e.target.value) })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Gas Dia (mm)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={selectedPipe.gasDiameterMm}
                      onChange={(e) =>
                        onUpdatePipe(selectedPipe.pipeId, { gasDiameterMm: Number(e.target.value) })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 font-mono"
                    />
                  </div>
                </div>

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

              <div className="grid grid-cols-2 gap-2">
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
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Capacity (kW)</label>
                  <input
                    type="number"
                    step="0.1"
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
                    .filter((c) => c.category === selectedItem.category)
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
                !selectedItem.modelNumber.includes('-O') && (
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
                        {recommendRefnetModel(selectedRefnetDownstreamKw)}
                      </strong>
                    </div>
                    {selectedRefnetDownstreamKw > 0 &&
                      recommendRefnetModel(selectedRefnetDownstreamKw) !==
                        selectedItem.modelNumber && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateEquipment(selectedItem.recordId, {
                              modelNumber: recommendRefnetModel(selectedRefnetDownstreamKw),
                            })
                          }
                          className="mt-1 px-2 py-1 bg-[#0052A5] text-white rounded text-[11px] font-medium"
                        >
                          Apply Recommended Refnet
                        </button>
                      )}
                  </div>
                )}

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
        </aside>
      </div>
    </div>
  );
};
