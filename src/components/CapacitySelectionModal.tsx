import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Plus,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_TECHNICAL_STANDARDS,
  VRF_CATALOG,
  calculateFirstBranchPipesFromIduSum,
  isCatalogItemCompatibleWithDischarge,
  mmToInchLabel,
  selectSeparateRefnetModels,
} from '../data/catalog';
import type {
  CatalogItem,
  ProjectDetails,
  TechnicalStandardsBundle,
} from '../types/vrf';
import { ProductThumb, SideDischargeOduIcon, TopDischargeOduIcon } from './CadSymbols';

export interface CapacitySelectionApplyPayload {
  projectLocation: string;
  projectName: string;
  requiredCapacityTr: number;
  dischargeType: 'Top Discharge' | 'Side Discharge';
  pipeLengthM: number;
  elbows: number;
  oduModelNumber: string;
  oduQty: number;
  idus: {
    modelNumber: string;
    qty: number;
    floor: string;
    room: string;
  }[];
  firstBranchSuctionMm: number;
  firstBranchLiquidMm: number;
  iduSideRefnetModel: string;
  iduSideRefnetQty: number;
  oduSideRefnetModel: string;
  oduSideRefnetQty: number;
}

interface CapacitySelectionModalProps {
  details: ProjectDetails;
  catalog: CatalogItem[];
  standards: TechnicalStandardsBundle;
  activeSystemLabel: string;
  onApplySelection: (payload: CapacitySelectionApplyPayload) => void;
  onClose: () => void;
}

const STANDARD_COPPER_MM = [6.4, 9.5, 12.7, 15.9, 19.1, 22.2, 28.6, 34.9, 41.3, 44.5, 54.0];

export const CapacitySelectionModal: React.FC<CapacitySelectionModalProps> = ({
  details,
  catalog,
  standards,
  activeSystemLabel,
  onApplySelection,
  onClose,
}) => {
  const effectiveCatalog = catalog.length > 0 ? catalog : VRF_CATALOG;
  const effectiveStandards =
    standards?.firstBranchIduPiping?.length > 0 ? standards : DEFAULT_TECHNICAL_STANDARDS;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Project & Capacity Input (Discharge explicitly unselected by default)
  const [projectLocation, setProjectLocation] = useState<string>(
    details.projectLocation || details.siteAddress || ''
  );
  const [projectName, setProjectName] = useState<string>(
    details.projectName === 'Untitled VRF Project' ? '' : details.projectName || ''
  );
  const [requiredTr, setRequiredTr] = useState<string>(
    String(details.requiredCapacityTr ?? 16)
  );
  const [pipeLengthM, setPipeLengthM] = useState<string>(
    String(details.defaultPipeLengthM ?? 12)
  );
  const [elbows, setElbows] = useState<string>(String(details.defaultElbows ?? 2));
  const [dischargeType, setDischargeType] = useState<'Top Discharge' | 'Side Discharge' | null>(
    null
  );

  // Step 2: ODU & IDU selection
  const [selectedOduModel, setSelectedOduModel] = useState<string>('');
  const [oduQty, setOduQty] = useState<number>(1);
  const [iduRows, setIduRows] = useState<
    { id: string; modelNumber: string; qty: number; floor: string; room: string }[]
  >(() => {
    const firstIdu = effectiveCatalog.find((c) => c.category === 'INDOOR_UNIT');
    return firstIdu
      ? [
          {
            id: `sel-idu-${Date.now()}`,
            modelNumber: firstIdu.modelNumber,
            qty: 2,
            floor: 'Floor 1',
            room: 'Zone A',
          },
        ]
      : [];
  });

  // Step 3: Separate overrides for Pipe Sizing & Refnets
  const [overrideSuctionMm, setOverrideSuctionMm] = useState<number | null>(null);
  const [overrideLiquidMm, setOverrideLiquidMm] = useState<number | null>(null);
  const [overrideIduRefnet, setOverrideIduRefnet] = useState<string | null>(null);
  const [overrideOduRefnet, setOverrideOduRefnet] = useState<string | null>(null);

  const reqTrNum = Math.max(0, Number(requiredTr) || 0);
  const reqKwNum = reqTrNum * 3.517;
  const pipeLenNum = Math.max(0.5, Number(pipeLengthM) || 12);
  const elbowsNum = Math.max(0, Math.round(Number(elbows) || 0));

  // Compatible ODUs filtered strictly by selected discharge type, ranked by closeness to required TR
  const compatibleOdus = useMemo(() => {
    if (!dischargeType) return [];
    return effectiveCatalog
      .filter(
        (c) =>
          c.category === 'OUTDOOR_UNIT' &&
          isCatalogItemCompatibleWithDischarge(c, dischargeType)
      )
      .sort((a, b) => {
        const diffA = Math.abs(a.capacityKw / 3.517 - reqTrNum);
        const diffB = Math.abs(b.capacityKw / 3.517 - reqTrNum);
        return diffA - diffB;
      });
  }, [effectiveCatalog, dischargeType, reqTrNum]);

  const activeOdu = useMemo(() => {
    return (
      compatibleOdus.find((o) => o.modelNumber === selectedOduModel) ||
      compatibleOdus[0] ||
      null
    );
  }, [compatibleOdus, selectedOduModel]);

  const allIdus = useMemo(
    () => effectiveCatalog.filter((c) => c.category === 'INDOOR_UNIT'),
    [effectiveCatalog]
  );

  // Sum of IDU capacity (Strictly drives Table 4 Pipe Sizing BL)
  const iduTotals = useMemo(() => {
    let totalKw = 0;
    let totalCount = 0;
    const enriched = iduRows.map((row) => {
      const cat = allIdus.find((c) => c.modelNumber === row.modelNumber);
      const unitKw = cat?.capacityKw || 0;
      const unitTr = unitKw / 3.517;
      const qty = Math.max(1, Math.round(row.qty || 1));
      totalKw += unitKw * qty;
      totalCount += qty;
      return { ...row, cat, unitKw, unitTr, subtotalKw: unitKw * qty, subtotalTr: unitTr * qty };
    });
    return {
      rows: enriched,
      totalCount,
      totalKw: Number(totalKw.toFixed(2)),
      totalTr: Number((totalKw / 3.517).toFixed(2)),
    };
  }, [iduRows, allIdus]);

  const totalOduKw = (activeOdu?.capacityKw || 0) * Math.max(1, oduQty);
  const totalOduTr = totalOduKw / 3.517;
  const diversityPct = totalOduKw > 0 ? (iduTotals.totalKw / totalOduKw) * 100 : 0;

  // Separate Function 1: Table 4 Pipe Sizing (BL - First Branch to IDUs strictly from Sum of IDUs)
  const table4Calc = useMemo(
    () =>
      calculateFirstBranchPipesFromIduSum(
        iduTotals.totalKw,
        effectiveStandards.firstBranchIduPiping
      ),
    [iduTotals.totalKw, effectiveStandards.firstBranchIduPiping]
  );

  const finalSuctionMm = overrideSuctionMm ?? table4Calc.suctionMm;
  const finalLiquidMm = overrideLiquidMm ?? table4Calc.liquidMm;

  // Separate Function 2: Refnet Selection split strictly into IDU_SIDE vs ODU_SIDE_INTERCONNECT
  const refnetCalc = useMemo(
    () =>
      selectSeparateRefnetModels(
        iduTotals.totalKw,
        totalOduKw,
        oduQty,
        effectiveStandards.refnetStandards
      ),
    [iduTotals.totalKw, totalOduKw, oduQty, effectiveStandards.refnetStandards]
  );

  const finalIduRefnet =
    overrideIduRefnet ?? refnetCalc.recommendedIduSide?.modelNumber ?? 'A BVRJ-5-6-I';
  const finalOduRefnet =
    overrideOduRefnet !== null
      ? overrideOduRefnet
      : refnetCalc.recommendedOduSide?.modelNumber ?? '';

  // ODU Field pipe reference from DB standards
  const oduFieldRef = useMemo(() => {
    if (!activeOdu) return null;
    return (
      effectiveStandards.oduFieldConnections.find(
        (f) => f.modelNumber.toLowerCase() === activeOdu.modelNumber.toLowerCase()
      ) || null
    );
  }, [activeOdu, effectiveStandards.oduFieldConnections]);

  const handleNext = () => {
    if (step === 1) {
      if (!projectName.trim()) {
        setError('Please enter Project Name.');
        return;
      }
      if (!projectLocation.trim()) {
        setError('Please enter Project Location.');
        return;
      }
      if (reqTrNum <= 0) {
        setError('Please enter Required System Capacity (TR) greater than 0.');
        return;
      }
      if (!dischargeType) {
        setError('Please select Top Discharge or Side Discharge before proceeding.');
        return;
      }
      setError(null);
      if (!selectedOduModel || !compatibleOdus.some((c) => c.modelNumber === selectedOduModel)) {
        if (compatibleOdus[0]) setSelectedOduModel(compatibleOdus[0].modelNumber);
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!activeOdu) {
        setError('Please select a Blue Star Outdoor Unit model.');
        return;
      }
      if (iduTotals.totalCount === 0) {
        setError('Please add at least one Indoor Unit to calculate Table 4 IDU branch pipe sizing.');
        return;
      }
      setError(null);
      setStep(3);
      return;
    }

    if (step === 3) {
      setError(null);
      setStep(4);
    }
  };

  const handleConfirmAdd = () => {
    if (!dischargeType || !activeOdu) return;
    const iduSideQty = Math.max(1, iduTotals.totalCount > 1 ? iduTotals.totalCount - 1 : 1);
    const oduSideQty = finalOduRefnet ? Math.max(1, oduQty > 1 ? oduQty - 1 : 1) : 0;
    onApplySelection({
      projectLocation: projectLocation.trim(),
      projectName: projectName.trim(),
      requiredCapacityTr: reqTrNum,
      dischargeType,
      pipeLengthM: pipeLenNum,
      elbows: elbowsNum,
      oduModelNumber: activeOdu.modelNumber,
      oduQty: Math.max(1, oduQty),
      idus: iduRows.map((r) => ({
        modelNumber: r.modelNumber,
        qty: Math.max(1, Math.round(r.qty || 1)),
        floor: r.floor.trim() || 'Floor 1',
        room: r.room.trim() || 'Zone A',
      })),
      firstBranchSuctionMm: finalSuctionMm,
      firstBranchLiquidMm: finalLiquidMm,
      iduSideRefnetModel: finalIduRefnet,
      iduSideRefnetQty: iduSideQty,
      oduSideRefnetModel: finalOduRefnet,
      oduSideRefnetQty: oduSideQty,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-[#ECEEF2] border border-[#64748B] rounded-[2px] shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="px-4 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A]">
          <div>
            <h3 className="text-sm font-bold">
              Blue Star VRF Capacity, Pipe Sizing &amp; Product Selection
            </h3>
            <p className="text-[11px] text-blue-100">
              Target System: {activeSystemLabel} · Standards-driven ODU, IDU, Table 4 (BL) Piping &amp; Separate Refnet Selection
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4-Step Indicator */}
        <div className="px-4 py-2 bg-[#DDE2E9] border-b border-[#B8C2CC] grid grid-cols-4 gap-2 text-[11px]">
          {[
            { num: 1, label: '1. Project & Capacity' },
            { num: 2, label: '2. ODU & IDU Models' },
            { num: 3, label: '3. Pipe Sizing & Refnets' },
            { num: 4, label: '4. Verify & Add to Drawing' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step) setStep(s.num as 1 | 2 | 3 | 4);
              }}
              className={`px-2.5 py-1.5 rounded font-semibold text-left border transition-colors ${
                step === s.num
                  ? 'bg-[#0052A5] text-white border-[#0052A5]'
                  : step > s.num
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 cursor-pointer'
                  : 'bg-white text-slate-500 border-slate-200 cursor-default'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded p-3.5 bg-slate-50/50 space-y-3">
                  <div className="font-bold text-[#0B2C52]">Project &amp; Capacity Requirements</div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Project Name *
                    </label>
                    <input
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="e.g., Horizon Tech Park — Block B"
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Project Location *
                    </label>
                    <input
                      type="text"
                      value={projectLocation}
                      onChange={(e) => setProjectLocation(e.target.value)}
                      placeholder="City / Site Location (e.g., Bengaluru, Karnataka)"
                      className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Required Cap (TR) *
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        value={requiredTr}
                        onChange={(e) => setRequiredTr(e.target.value)}
                        className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white font-mono"
                      />
                      <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                        ≈ {reqKwNum.toFixed(1)} kW
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Piping Length (m)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={pipeLengthM}
                        onChange={(e) => setPipeLengthM(e.target.value)}
                        className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Elbows (Pcs)
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        value={elbows}
                        onChange={(e) => setElbows(e.target.value)}
                        className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Explicit ODU Discharge Selection (None auto-selected) */}
                <div className="border border-slate-200 rounded p-3.5 bg-slate-50/50 space-y-3">
                  <div>
                    <div className="font-bold text-[#0B2C52]">
                      Outdoor Unit Type * (Manual Selection Required)
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Select Top Discharge or Side Discharge to filter verified Blue Star ODU models.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    <button
                      type="button"
                      onClick={() => setDischargeType('Top Discharge')}
                      className={`p-3 rounded-lg border-2 text-left flex items-center justify-between transition-all ${
                        dischargeType === 'Top Discharge'
                          ? 'border-[#0052A5] bg-blue-50'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <TopDischargeOduIcon size={40} />
                        <div>
                          <div className="font-bold text-[#0B2C52]">Top Discharge</div>
                          <div className="text-[11px] text-slate-600">
                            VRF V Plus Modular Series (IVRFB-12 TCN to IVRFB-40 TCN)
                          </div>
                        </div>
                      </div>
                      <input
                        type="radio"
                        readOnly
                        checked={dischargeType === 'Top Discharge'}
                        className="w-4 h-4 accent-[#0052A5]"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDischargeType('Side Discharge')}
                      className={`p-3 rounded-lg border-2 text-left flex items-center justify-between transition-all ${
                        dischargeType === 'Side Discharge'
                          ? 'border-[#0052A5] bg-blue-50'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <SideDischargeOduIcon size={40} />
                        <div>
                          <div className="font-bold text-[#0B2C52]">Side Discharge</div>
                          <div className="text-[11px] text-slate-600">
                            VRF V S Compact Series (IVRFB-04SC to IVRFB-16SC)
                          </div>
                        </div>
                      </div>
                      <input
                        type="radio"
                        readOnly
                        checked={dischargeType === 'Side Discharge'}
                        className="w-4 h-4 accent-[#0052A5]"
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-4">
              {/* ODU Matching Section */}
              <div className="border border-slate-200 rounded p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-[#0B2C52]">
                      1. Blue Star Outdoor Unit Selection ({dischargeType})
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Required Load: <strong>{reqTrNum.toFixed(2)} TR</strong> ({reqKwNum.toFixed(1)} kW). Showing verified {dischargeType} catalog models ranked by fit.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-700">ODU Qty:</span>
                    <input
                      type="number"
                      min="1"
                      max="4"
                      value={oduQty}
                      onChange={(e) => setOduQty(Math.max(1, Math.round(Number(e.target.value) || 1)))}
                      className="w-16 border border-slate-300 rounded px-2 py-1 text-center font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {compatibleOdus.map((odu, idx) => {
                    const tr = odu.capacityKw / 3.517;
                    const isSelected = activeOdu?.modelNumber === odu.modelNumber;
                    return (
                      <button
                        key={odu.modelNumber}
                        type="button"
                        onClick={() => setSelectedOduModel(odu.modelNumber)}
                        className={`p-3 rounded border-2 text-left transition-all flex items-start gap-2.5 ${
                          isSelected
                            ? 'border-[#0052A5] bg-blue-50/70'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="p-1 bg-white border border-slate-200 rounded shrink-0">
                          <ProductThumb
                            type={odu.type}
                            category={odu.category}
                            imageDataUrl={odu.imageDataUrl}
                            size={34}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono font-bold text-slate-900 truncate">
                              {odu.modelNumber}
                            </span>
                            {idx === 0 && (
                              <span className="text-[10px] font-semibold text-emerald-700">
                                Closest Fit
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-[#0052A5] tabular-nums mt-0.5">
                            {tr.toFixed(2)} TR · {odu.capacityKw.toFixed(1)} kW ({odu.hp || '—'} HP)
                          </div>
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">
                            {odu.type} · {odu.electricalSpec}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* IDU Selection Table */}
              <div className="border border-slate-200 rounded p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-[#0B2C52]">
                      2. Indoor Unit (IDU) Models &amp; Connected Sum
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Sum of IDU capacities strictly drives Table 4 (BL) pipe sizing in the next step.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const def = allIdus[0];
                      if (!def) return;
                      setIduRows((prev) => [
                        ...prev,
                        {
                          id: `sel-idu-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                          modelNumber: def.modelNumber,
                          qty: 1,
                          floor: 'Floor 1',
                          room: `Zone ${prev.length + 1}`,
                        },
                      ]);
                    }}
                    className="px-3 py-1.5 bg-[#0052A5] hover:bg-[#004185] text-white rounded font-medium inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add IDU Row
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2 px-2">Blue Star IDU Model</th>
                        <th className="py-2 px-2">Unit Type</th>
                        <th className="py-2 px-2 text-right">Cap (TR / kW)</th>
                        <th className="py-2 px-2 text-center">Qty</th>
                        <th className="py-2 px-2">Floor</th>
                        <th className="py-2 px-2">Room / Location</th>
                        <th className="py-2 px-2 text-right">Subtotal</th>
                        <th className="py-2 px-2 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {iduTotals.rows.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2 px-2">
                            <select
                              value={row.modelNumber}
                              onChange={(e) =>
                                setIduRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id ? { ...r, modelNumber: e.target.value } : r
                                  )
                                )
                              }
                              className="border border-slate-300 rounded px-2 py-1 font-mono bg-white"
                            >
                              {allIdus.map((m) => (
                                <option key={m.modelNumber} value={m.modelNumber}>
                                  {m.modelNumber} ({(m.capacityKw / 3.517).toFixed(2)} TR / {m.capacityKw} kW)
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-2 text-slate-600">{row.cat?.type || '—'}</td>
                          <td className="py-2 px-2 text-right font-mono">
                            {row.unitTr.toFixed(2)} TR / {row.unitKw.toFixed(1)} kW
                          </td>
                          <td className="py-2 px-2 text-center">
                            <input
                              type="number"
                              min="1"
                              value={row.qty}
                              onChange={(e) =>
                                setIduRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id
                                      ? { ...r, qty: Math.max(1, Math.round(Number(e.target.value) || 1)) }
                                      : r
                                  )
                                )
                              }
                              className="w-14 border border-slate-300 rounded px-1.5 py-1 text-center font-mono"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.floor}
                              onChange={(e) =>
                                setIduRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id ? { ...r, floor: e.target.value } : r
                                  )
                                )
                              }
                              className="w-24 border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={row.room}
                              onChange={(e) =>
                                setIduRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id ? { ...r, room: e.target.value } : r
                                  )
                                )
                              }
                              className="w-28 border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900">
                            {row.subtotalTr.toFixed(2)} TR ({row.subtotalKw.toFixed(1)} kW)
                          </td>
                          <td className="py-2 px-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setIduRows((prev) => prev.filter((r) => r.id !== row.id))
                              }
                              className="p-1 text-red-600 hover:bg-red-50 rounded"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Live Diversity Bar */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded flex flex-wrap items-center justify-between gap-3 tabular-nums">
                  <div>
                    <span className="text-slate-600">Total IDU Sum: </span>
                    <strong className="font-mono text-[#0B2C52]">
                      {iduTotals.totalCount} units · {iduTotals.totalTr.toFixed(2)} TR ({iduTotals.totalKw.toFixed(1)} kW)
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-600">Selected ODU ({oduQty}× {activeOdu?.modelNumber}): </span>
                    <strong className="font-mono text-slate-900">
                      {totalOduTr.toFixed(2)} TR ({totalOduKw.toFixed(1)} kW)
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-600">Connected Diversity: </span>
                    <strong
                      className={`font-mono ${
                        diversityPct >= 50 && diversityPct <= 130
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }`}
                    >
                      {diversityPct.toFixed(1)}% (Allowed: 50%–130%)
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: STRICTLY SEPARATED PIPE SIZING & REFNET SELECTION */}
          {step === 3 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Separate Panel 1: Table 4 Pipe Sizing (Sum of IDUs -> BL) */}
              <div className="border border-slate-300 rounded-lg p-4 space-y-3 bg-white">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                  <Wrench className="w-4 h-4 text-[#0052A5]" />
                  <div>
                    <h4 className="font-bold text-[#0B2C52]">
                      Pipe Sizing — Table 4: First Branch to IDUs (BL)
                    </h4>
                    <p className="text-[10.5px] text-slate-500">
                      Derived strictly from Sum of IDU Capacity ({iduTotals.totalKw} kW / {iduTotals.totalTr} TR) — not ODU TR alone.
                    </p>
                  </div>
                </div>

                <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded text-[11px] space-y-1 tabular-nums">
                  <div>
                    <strong>Matched Table 4 Range:</strong>{' '}
                    {table4Calc.matchedRow?.capacityRangeLabel || 'Out of Verified Range'}
                  </div>
                  {table4Calc.missingRangeWarning && (
                    <div className="p-2 bg-amber-50 border border-amber-300 rounded text-amber-900 font-medium">
                      {table4Calc.missingRangeWarning}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <span className="text-slate-600">Suction Pipe: </span>
                      <strong className="font-mono text-[#0B2C52]">
                        {finalSuctionMm > 0
                          ? `${finalSuctionMm} mm (${mmToInchLabel(finalSuctionMm)})`
                          : '—'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-600">Liquid Pipe: </span>
                      <strong className="font-mono text-[#0B2C52]">
                        {finalLiquidMm > 0
                          ? `${finalLiquidMm} mm (${mmToInchLabel(finalLiquidMm)})`
                          : '—'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Suction Diameter (mm / in)
                    </label>
                    <select
                      value={finalSuctionMm}
                      onChange={(e) => setOverrideSuctionMm(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded px-2 py-1.5 font-mono bg-white"
                    >
                      {STANDARD_COPPER_MM.map((mm) => (
                        <option key={mm} value={mm}>
                          {mm} mm ({mmToInchLabel(mm)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Liquid Diameter (mm / in)
                    </label>
                    <select
                      value={finalLiquidMm}
                      onChange={(e) => setOverrideLiquidMm(Number(e.target.value))}
                      className="w-full border border-slate-300 rounded px-2 py-1.5 font-mono bg-white"
                    >
                      {STANDARD_COPPER_MM.map((mm) => (
                        <option key={mm} value={mm}>
                          {mm} mm ({mmToInchLabel(mm)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Piping Length (metres)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={pipeLengthM}
                      onChange={(e) => setPipeLengthM(e.target.value)}
                      className="w-full border border-slate-300 rounded px-2 py-1.5 font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Number of Elbows (Pcs)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={elbows}
                      onChange={(e) => setElbows(e.target.value)}
                      className="w-full border border-slate-300 rounded px-2 py-1.5 font-mono bg-white"
                    />
                  </div>
                </div>

                {oduFieldRef && (
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] space-y-0.5 tabular-nums">
                    <div className="font-semibold text-slate-800">
                      Reference — ODU Field Connection ({oduFieldRef.modelNumber} · {oduFieldRef.dischargeType})
                    </div>
                    <div className="text-slate-600">
                      Suction: <strong>{oduFieldRef.suctionDiaMm} mm ({oduFieldRef.suctionDiaIn})</strong> · Liquid:{' '}
                      <strong>{oduFieldRef.liquidDiaMm} mm ({oduFieldRef.liquidDiaIn})</strong> · Oil Eq:{' '}
                      <strong>
                        {oduFieldRef.oilEqualisingMm
                          ? `${oduFieldRef.oilEqualisingMm} mm (${oduFieldRef.oilEqualisingIn})`
                          : '—'}
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Separate Panel 2: Refnet Selection (IDU Side vs ODU Side Interconnecting) */}
              <div className="border border-slate-300 rounded-lg p-4 space-y-4 bg-white">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                  <GitBranch className="w-4 h-4 text-[#0052A5]" />
                  <div>
                    <h4 className="font-bold text-[#0B2C52]">
                      Refnet Selection — Separated IDU Side &amp; ODU Side
                    </h4>
                    <p className="text-[10.5px] text-slate-500">
                      Strictly separated standards: IDU branch Refnets vs ODU interconnecting Refnets.
                    </p>
                  </div>
                </div>

                {/* IDU Side Refnet */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0B2C52]">A. IDU Side Refnet</span>
                    <span className="text-[10.5px] text-slate-500 tabular-nums">
                      Based on IDU Sum: {iduTotals.totalKw} kW ({iduTotals.totalTr} TR)
                    </span>
                  </div>
                  <select
                    value={finalIduRefnet}
                    onChange={(e) => setOverrideIduRefnet(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono bg-white"
                  >
                    {refnetCalc.iduSideOptions.map((r) => (
                      <option key={r.modelNumber} value={r.modelNumber}>
                        {r.modelNumber} — {r.capacityRangeLabel}
                      </option>
                    ))}
                  </select>
                  <div className="text-[11px] text-slate-600">
                    Recommended: <strong>{refnetCalc.recommendedIduSide?.modelNumber || '—'}</strong> ·{' '}
                    {refnetCalc.recommendedIduSide?.notes}
                  </div>
                </div>

                {/* ODU Side Interconnecting Refnet */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0B2C52]">
                      B. ODU Side — Interconnecting ODU&apos;s
                    </span>
                    <span className="text-[10.5px] text-slate-500 tabular-nums">
                      Selected ODU Qty: {oduQty} ({totalOduKw.toFixed(1)} kW)
                    </span>
                  </div>
                  <select
                    value={finalOduRefnet}
                    onChange={(e) => setOverrideOduRefnet(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono bg-white"
                  >
                    <option value="">None (Single Standalone ODU Module)</option>
                    {refnetCalc.oduSideOptions.map((r) => (
                      <option key={r.modelNumber} value={r.modelNumber}>
                        {r.modelNumber} — {r.capacityRangeLabel}
                      </option>
                    ))}
                  </select>
                  <div className="text-[11px] text-slate-600">
                    {oduQty > 1
                      ? `Multiple ODU modules selected — ODU interconnecting kit recommended: ${
                          refnetCalc.recommendedOduSide?.modelNumber || 'O BVRJ-24-63-O'
                        }`
                      : 'Single ODU selected — ODU interconnecting kit optional unless combining modular frames.'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: VERIFY & ADD SELECTED TO DRAWING */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Review verified Blue Star specifications below, then click{' '}
                  <strong>Add Selected to Drawing</strong> to place all selected components on {activeSystemLabel}.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
                <div className="border border-slate-200 rounded p-3.5 space-y-1.5 bg-slate-50/50">
                  <div className="font-bold text-[#0B2C52] border-b border-slate-200 pb-1">
                    Project &amp; Selected Equipment Summary
                  </div>
                  <div>
                    <strong>Project Name:</strong> {projectName}
                  </div>
                  <div>
                    <strong>Project Location:</strong> {projectLocation}
                  </div>
                  <div>
                    <strong>Outdoor Unit Type:</strong> {dischargeType}
                  </div>
                  <div>
                    <strong>Required vs Selected ODU:</strong> {reqTrNum.toFixed(2)} TR req →{' '}
                    {oduQty}× <strong>{activeOdu?.modelNumber}</strong> ({totalOduTr.toFixed(2)} TR / {totalOduKw.toFixed(1)} kW)
                  </div>
                  <div>
                    <strong>Selected IDUs ({iduTotals.totalCount} units):</strong>{' '}
                    {iduTotals.totalTr.toFixed(2)} TR ({iduTotals.totalKw.toFixed(1)} kW) · Diversity{' '}
                    <strong>{diversityPct.toFixed(1)}%</strong>
                  </div>
                </div>

                <div className="border border-slate-200 rounded p-3.5 space-y-1.5 bg-slate-50/50">
                  <div className="font-bold text-[#0B2C52] border-b border-slate-200 pb-1">
                    Table 4 Pipe Sizing &amp; Separated Refnets
                  </div>
                  <div>
                    <strong>Table 4 First Branch (BL):</strong> Suction{' '}
                    <span className="font-mono font-bold">
                      {finalSuctionMm} mm ({mmToInchLabel(finalSuctionMm)})
                    </span>{' '}
                    · Liquid{' '}
                    <span className="font-mono font-bold">
                      {finalLiquidMm} mm ({mmToInchLabel(finalLiquidMm)})
                    </span>
                  </div>
                  <div>
                    <strong>Piping Length / Elbows:</strong> {pipeLenNum} m · {elbowsNum} elbow(s)
                  </div>
                  <div>
                    <strong>IDU Side Refnet:</strong>{' '}
                    <span className="font-mono font-bold">{finalIduRefnet}</span>
                  </div>
                  <div>
                    <strong>ODU Side Interconnecting Refnet:</strong>{' '}
                    <span className="font-mono font-bold">{finalOduRefnet || 'None (Single ODU)'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#DDE2E9] border-t border-[#B8C2CC] flex items-center justify-between">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : 1))}
                className="px-3.5 py-1.5 border border-[#94A3B8] rounded-[2px] bg-white text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-[#94A3B8] rounded-[2px] bg-white text-slate-800 hover:bg-slate-100"
            >
              Cancel
            </button>
            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-4 py-1.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white font-semibold rounded-[2px] inline-flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirmAdd}
                className="px-4 py-1.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white font-semibold rounded-[2px] inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Add Selected to Drawing
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
