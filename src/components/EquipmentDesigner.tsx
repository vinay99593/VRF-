import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  GitBranch,
  Grid,
  Hand,
  Layers,
  MapPin,
  MousePointer,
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
  onMoveEquipmentSystem: (recordId: string, targetSystemId: string) => void;
  onDeleteEquipment: (recordId: string) => void;
  onAddPipe: (pipe: RefrigerantPipe) => void;
  onUpdatePipe: (pipeId: string, patch: Partial<RefrigerantPipe>) => void;
  onDeletePipe: (pipeId: string) => void;
  onAddAnnotation: (ann: DrawingAnnotation) => void;
  onDeleteAnnotation: (id: string) => void;
  onToggleDrawingPresence: (recordId: string, view: 'sld' | 'floor') => void;
  onUpdatePosition: (recordId: string, view: 'sld' | 'floor', x: number, y: number) => void;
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
  | { kind: 'place_equipment'; modelNumber: string; typeName: string; label: string }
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
  onPlaceEquipmentAt,
  onUpdateEquipment,
  onCopyEquipment,
  onMoveEquipmentSystem,
  onDeleteEquipment,
  onAddPipe,
  onUpdatePipe,
  onDeletePipe,
  onAddAnnotation,
  onDeleteAnnotation,
  onToggleDrawingPresence,
  onUpdatePosition,
  onFixDuplicateId,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onToggleGrid,
  onToggleSnap,
}) => {
  const [drawingMode, setDrawingMode] = useState<'sld' | 'floor'>(initialSubView);
  const [tool, setTool] = useState<ToolMode>({ kind: 'select' });
  const [activeFloor, setActiveFloor] = useState<string>('ALL');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panningStart, setPanningStart] = useState<{ mx: number; my: number; px: number; py: number } | null>(null);
  const [inspectorWidth, setInspectorWidth] = useState<number>(320);
  const [resizingPanel, setResizingPanel] = useState<boolean>(false);

  // Pipe drawing draft state
  const [pipeDraftStart, setPipeDraftStart] = useState<{
    equipmentId: string;
    x: number;
    y: number;
  } | null>(null);
  const [pipeWaypoints, setPipeWaypoints] = useState<{ x: number; y: number }[]>([]);
  const [selectedPipeId, setSelectedPipeId] = useState<string | null>(null);
  const [pipeWarning, setPipeWarning] = useState<string | null>(null);

  // Dimension/Text annotation prompt
  const [annTextInput, setAnnTextInput] = useState<string>('FLOOR 1');
  const [dimStart, setDimStart] = useState<{ x: number; y: number } | null>(null);

  // Dragging node
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [defaultFloor] = useState<string>('Floor 1');
  const [defaultRoom] = useState<string>('Zone A');

  const canvasViewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDrawingMode(initialSubView);
  }, [initialSubView]);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Y / Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo();
      } else if (e.key === 'Escape') {
        setTool({ kind: 'select' });
        setPipeDraftStart(null);
        setPipeWaypoints([]);
        setDimStart(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onUndo, onRedo]);

  // Resizable right panel drag handler
  useEffect(() => {
    if (!resizingPanel) return;
    const onMove = (e: MouseEvent) => {
      const next = Math.max(260, Math.min(480, window.innerWidth - e.clientX - 24));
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

  const activeSystemId =
    selectedSystemId === 'ALL' ? project.systems[0]?.id || 'SYS-1' : selectedSystemId;
  const activeSystem =
    project.systems.find((s) => s.id === activeSystemId) || project.systems[0];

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

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = canvasViewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: 100, y: 100 };
    const x = (clientX - rect.left - pan.x) / zoom;
    const y = (clientY - rect.top - pan.y) / zoom;
    return { x: snapCoord(Math.max(20, x)), y: snapCoord(Math.max(20, y)) };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tool.kind === 'place_equipment') {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      onPlaceEquipmentAt(
        tool.modelNumber,
        tool.typeName,
        activeSystemId,
        defaultFloor,
        defaultRoom,
        x - 60,
        y - 25,
        drawingMode
      );
      setTool({ kind: 'select' });
      return;
    }

    if (tool.kind === 'draw_pipe' && pipeDraftStart) {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      // Add orthogonal waypoint elbow
      const last = pipeWaypoints[pipeWaypoints.length - 1] || pipeDraftStart;
      const dx = Math.abs(x - last.x);
      const dy = Math.abs(y - last.y);
      const orthoPoint = dx >= dy ? { x, y: last.y } : { x: last.x, y };
      setPipeWaypoints((prev) => [...prev, orthoPoint]);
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

    if (e.target === e.currentTarget) {
      onSelectHighlight(null);
      setSelectedPipeId(null);
    }
  };

  const handlePortClick = (item: EquipmentItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const portX = (drawingMode === 'sld' ? item.sldX : item.floorX) + 60;
    const portY = (drawingMode === 'sld' ? item.sldY : item.floorY) + 26;

    if (tool.kind !== 'draw_pipe') {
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

    // Compute calibrated length if drawing scale is configured, else prompt default 12m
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
    setPipeDraftStart(null);
    setPipeWaypoints([]);
    setPipeWarning(null);
  };

  const handleViewportMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (panningStart) {
      setPan({
        x: panningStart.px + (e.clientX - panningStart.mx),
        y: panningStart.py + (e.clientY - panningStart.my),
      });
      return;
    }
    if (draggingId) {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      onUpdatePosition(draggingId, drawingMode, x - 60, y - 26);
    }
  };

  // Downstream load & recommended refnet if a Refnet is selected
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

  return (
    <div className="space-y-3">
      {/* Dark Blue CAD Equipment & Pipe Palette (Matching Blue Star VRF VS Reference Pic 8) */}
      <div className="bg-[#0B2C52] text-white rounded-lg border border-[#07203D] shadow-sm overflow-hidden">
        <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto border-b border-white/15">
          {CAD_TOOLBAR_ITEMS.map((item) => {
            const isActive =
              (item.category === 'PIPE' && tool.kind === 'draw_pipe') ||
              (item.category !== 'PIPE' &&
                tool.kind === 'place_equipment' &&
                tool.typeName === item.typeName);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.category === 'PIPE') {
                    setTool({ kind: 'draw_pipe', pipeType: 'Liquid' });
                    setPipeDraftStart(null);
                    setPipeWaypoints([]);
                  } else {
                    setTool({
                      kind: 'place_equipment',
                      modelNumber: item.defaultModel,
                      typeName: item.typeName,
                      label: item.label,
                    });
                  }
                }}
                title={`${item.label} — Click then place on canvas`}
                className={`flex flex-col items-center justify-center px-2 py-1.5 rounded min-w-[58px] shrink-0 transition-colors ${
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

            {tool.kind === 'draw_pipe' && (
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
            )}

            <span className="text-white/20 mx-1">|</span>

            <button
              type="button"
              onClick={() => setTool({ kind: 'annotate', annKind: 'dimension' })}
              className={`px-2 py-1 rounded inline-flex items-center gap-1 ${
                tool.kind === 'annotate' && tool.annKind === 'dimension'
                  ? 'bg-sky-600 text-white'
                  : 'bg-white/10 hover:bg-white/20'
              }`}
              title="Click 2 points to place a dimension line"
            >
              <Ruler className="w-3.5 h-3.5" />
              Dimension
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
                placeholder="Annotation text..."
                className="bg-white text-slate-900 px-2 py-0.5 rounded text-xs w-32"
              />
            )}

            <span className="text-white/20 mx-1">|</span>

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-35 inline-flex items-center gap-1"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-35 inline-flex items-center gap-1"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <span className="text-white/20 mx-1">|</span>

            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20"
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
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20"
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

          {/* System Piping Telemetry (matching Reference Pic 8 top right blue box) */}
          {activeSystem && activeSysSummary && (
            <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums">
              <span>
                Diversity:{' '}
                <strong
                  className={
                    activeSysSummary.capacityStatus === 'OK' ? 'text-emerald-300' : 'text-amber-300'
                  }
                >
                  {activeSysSummary.connectedRatioPct.toFixed(1)}%
                </strong>
              </span>
              <span>
                Total Len: <strong>{activeSystem.pipingLimits.totalPipingMaxM}m</strong>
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
              ? `Placement Mode: Click anywhere on the white CAD canvas to place ${tool.label}. Press Esc to cancel.`
              : tool.kind === 'draw_pipe'
              ? pipeDraftStart
                ? `Drawing ${tool.pipeType} Pipe from ${pipeDraftStart.equipmentId} — click canvas for elbows or click a target unit's connection port to finish.`
                : `Pipe Tool (${tool.pipeType}): Click a starting unit's connection port on the canvas.`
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
          {/* Sub-View Switcher (SLD vs Floor Layout) */}
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="inline-flex bg-slate-200/70 p-0.5 rounded">
                <button
                  type="button"
                  onClick={() => setDrawingMode('sld')}
                  className={`px-3 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 ${
                    drawingMode === 'sld' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  Refrigerant Piping SLD
                </button>
                <button
                  type="button"
                  onClick={() => setDrawingMode('floor')}
                  className={`px-3 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 ${
                    drawingMode === 'floor' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Floor Layout Plan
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
              {placedItems.length} node(s) · {visiblePipes.length} pipe segment(s) · Scale:{' '}
              {project.drawingSettings.scalePxPerMeter
                ? `${project.drawingSettings.scalePxPerMeter} px/m`
                : 'Manual lengths'}
            </div>
          </div>

          {/* White CAD Canvas */}
          <div
            ref={canvasViewportRef}
            className={`relative h-[580px] w-full overflow-hidden select-none bg-white ${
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
              }
            }}
            onMouseMove={handleViewportMouseMove}
            onMouseUp={() => {
              setDraggingId(null);
              setPanningStart(null);
            }}
            onClick={handleCanvasClick}
          >
            <div
              className="absolute top-0 left-0 origin-top-left"
              style={{
                width: 1400,
                height: 750,
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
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

              {/* Drawn Refrigerant Pipes SVG Layer */}
              {drawingMode === 'sld' && (
                <svg className="absolute inset-0 w-full h-full">
                  {visiblePipes.map((pipe) => {
                    const fromNode = placedItems.find(
                      (i) => i.equipmentId === pipe.fromEquipmentId && i.systemId === pipe.systemId
                    );
                    const toNode = placedItems.find(
                      (i) => i.equipmentId === pipe.toEquipmentId && i.systemId === pipe.systemId
                    );
                    if (!fromNode || !toNode) return null;

                    const x1 = fromNode.sldX + 60;
                    const y1 = fromNode.sldY + 26;
                    const x2 = toNode.sldX + 60;
                    const y2 = toNode.sldY + 26;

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
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPipeId(pipe.pipeId);
                          onSelectHighlight(null);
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
                        {project.uom.showPipeDiameters && (
                          <g transform={`translate(${midPt.x - 36}, ${midPt.y - 11})`}>
                            <rect
                              width={72}
                              height={16}
                              rx={3}
                              fill="#FFFFFF"
                              stroke={isSel ? '#DC2626' : '#CBD5E1'}
                              strokeWidth={1}
                            />
                            <text
                              x={36}
                              y={11}
                              textAnchor="middle"
                              fontSize="9"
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

                  {/* Active pipe draft preview */}
                  {pipeDraftStart && (
                    <path
                      d={[{ x: pipeDraftStart.x, y: pipeDraftStart.y }, ...pipeWaypoints]
                        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                        .join(' ')}
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                    />
                  )}
                </svg>
              )}

              {/* Annotations & Dimensions Layer */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                {visibleAnnotations.map((ann) => {
                  if (ann.kind === 'dimension' && ann.x2 !== undefined && ann.y2 !== undefined) {
                    const mx = (ann.x + ann.x2) / 2;
                    const my = (ann.y + ann.y2) / 2;
                    return (
                      <g key={ann.id} className="pointer-events-auto cursor-pointer" onClick={(e) => { e.stopPropagation(); onDeleteAnnotation(ann.id); }}>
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
                const isSelected = highlightedRecordId === item.recordId;
                const isDup = duplicateTagSet.has(item.equipmentId.trim().toUpperCase());
                const isUnconnected = !item.connected;
                const missingOther = !item.inSld || !item.inFloorLayout;
                const hasError = isDup || isUnconnected || missingOther;

                return (
                  <div
                    key={item.recordId}
                    onMouseDown={(e) => {
                      if (tool.kind === 'select') {
                        e.stopPropagation();
                        onSelectHighlight(item.recordId);
                        setSelectedPipeId(null);
                        setDraggingId(item.recordId);
                      }
                    }}
                    onClick={(e) => {
                      if (tool.kind === 'draw_pipe') {
                        handlePortClick(item, e);
                      } else {
                        e.stopPropagation();
                      }
                    }}
                    style={{
                      transform: `translate(${posX}px, ${posY}px) rotate(${item.rotationDeg || 0}deg)`,
                    }}
                    className={`group absolute top-0 left-0 w-[124px] rounded border px-2 py-1.5 bg-white transition-shadow ${
                      tool.kind === 'select' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#0052A5] border-[#0052A5] shadow-md z-20'
                        : 'border-slate-300 hover:border-[#0052A5] z-10'
                    } ${hasError ? 'border-red-500 bg-red-50/90' : ''}`}
                  >
                    {/* Visual Connection Anchor Ports (Left In / Right Out) */}
                    <button
                      type="button"
                      onClick={(e) => handlePortClick(item, e)}
                      title={`Connection Port (${item.equipmentId})`}
                      className={`absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-white transition-transform ${
                        pipeDraftStart?.equipmentId === item.equipmentId
                          ? 'bg-sky-500 scale-125'
                          : 'bg-[#0052A5] opacity-75 group-hover:opacity-100'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={(e) => handlePortClick(item, e)}
                      title={`Connection Port (${item.equipmentId})`}
                      className={`absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-white transition-transform ${
                        pipeDraftStart?.equipmentId === item.equipmentId
                          ? 'bg-sky-500 scale-125'
                          : 'bg-[#0052A5] opacity-75 group-hover:opacity-100'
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
                      Blank CAD Workspace Ready
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Select an Outdoor Unit (ODU), Refnet, Indoor Unit, or Controller from the dark blue toolbar above and click anywhere on the white canvas to place it, then use the Line tool to connect pipes manually.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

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
        </div>

        {/* Resizable Splitter Handle */}
        <div
          onMouseDown={() => setResizingPanel(true)}
          className="hidden lg:block w-1.5 bg-slate-100 hover:bg-[#0052A5] cursor-col-resize transition-colors border-l border-r border-slate-200"
          title="Drag to resize properties panel"
        />

        {/* Right Resizable Properties Inspector */}
        <aside
          style={{ width: undefined }}
          className="w-full lg:w-[var(--inspector-w)] shrink-0 p-4 bg-white overflow-y-auto max-h-[640px]"
          ref={(el) => {
            if (el) el.style.setProperty('--inspector-w', `${inspectorWidth}px`);
          }}
        >
          {selectedPipe ? (
            /* Pipe Properties Window (Section 7) */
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
            /* Equipment Properties Window (Sections 4, 5, 6) */
            <div className="space-y-3 text-xs">
              <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500">{selectedItem.category.replace('_', ' ')}</div>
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
                <label className="block text-[11px] text-slate-500 mb-1">
                  Catalog Model Number
                </label>
                <select
                  value={selectedItem.modelNumber}
                  onChange={(e) => {
                    const m = (catalog.length ? catalog : VRF_CATALOG).find(
                      (c) => c.modelNumber === e.target.value
                    );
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
                  {(catalog.length ? catalog : VRF_CATALOG)
                    .filter((c) => c.category === selectedItem.category)
                    .map((m) => (
                      <option key={m.modelNumber} value={m.modelNumber}>
                        {m.modelNumber} ({m.type})
                      </option>
                    ))}
                </select>
              </div>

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
                  Move Between Systems (Count Unchanged)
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
            <div className="text-center py-10 text-xs text-slate-500 space-y-2">
              <div className="font-semibold text-slate-700">Properties Inspector</div>
              <p>
                Click any equipment symbol or refrigerant pipe on the CAD canvas to configure model, room, capacity, pipe length, or rotation.
              </p>
              <p className="text-[11px] text-slate-400">
                Tip: Drag the vertical bar on the left to resize this panel.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
