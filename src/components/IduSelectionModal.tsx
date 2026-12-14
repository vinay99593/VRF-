import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Layers, X } from 'lucide-react';
import {
  UNAVAILABLE_IDU_MESSAGE,
  findMatchingIduModels,
  mmToInchLabel,
} from '../data/catalog';
import type { CatalogItem, EquipmentType } from '../types/vrf';
import { ProductThumb } from './CadSymbols';

export interface IduSelectionModalProps {
  initialCategoryLabel: string;
  initialTypeName: EquipmentType;
  catalog: CatalogItem[];
  defaultFloor: string;
  defaultRoom: string;
  defaultPipeLengthM: number;
  floors: string[];
  upstreamNodes: { equipmentId: string; modelNumber: string; floor: string }[];
  onPlace: (payload: {
    model: CatalogItem;
    quantity: number;
    floor: string;
    room: string;
    pipeLengthM: number;
    elevationM: number;
    connectFromEquipmentId?: string;
  }) => void;
  onClose: () => void;
}

export const IduSelectionModal: React.FC<IduSelectionModalProps> = ({
  initialCategoryLabel,
  initialTypeName,
  catalog,
  defaultFloor,
  defaultRoom,
  defaultPipeLengthM,
  floors,
  upstreamNodes,
  onPlace,
  onClose,
}) => {
  const [modelFilter, setModelFilter] = useState('');
  const [requiredTrInput, setRequiredTrInput] = useState('');
  const [selectedModelNumber, setSelectedModelNumber] = useState<string>('');
  const [quantityInput, setQuantityInput] = useState('1');
  const [floor, setFloor] = useState(defaultFloor || 'Floor 1');
  const [room, setRoom] = useState(defaultRoom || 'Zone A');
  const [pipeLengthInput, setPipeLengthInput] = useState(String(defaultPipeLengthM || 12));
  const [elevationInput, setElevationInput] = useState('0');
  const [connectFromEquipmentId, setConnectFromEquipmentId] = useState(
    upstreamNodes.length > 0 ? upstreamNodes[upstreamNodes.length - 1].equipmentId : ''
  );

  const parsedTr = useMemo(() => {
    const trimmed = requiredTrInput.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [requiredTrInput]);

  const searchResult = useMemo(
    () =>
      findMatchingIduModels(
        initialTypeName || initialCategoryLabel,
        parsedTr,
        modelFilter,
        catalog,
        0.08
      ),
    [initialTypeName, initialCategoryLabel, parsedTr, modelFilter, catalog]
  );

  const effectiveSelectedModel = useMemo(() => {
    if (!selectedModelNumber) {
      return searchResult.matches.length === 1 ? searchResult.matches[0] : null;
    }
    return (
      searchResult.matches.find((m) => m.modelNumber === selectedModelNumber) || null
    );
  }, [searchResult.matches, selectedModelNumber]);

  const qty = Math.max(1, Math.min(24, Math.round(Number(quantityInput) || 1)));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSelectedModel) return;
    const pipeLen = Math.max(0, Number(pipeLengthInput) || 12);
    const elev = Number(elevationInput) || 0;
    onPlace({
      model: effectiveSelectedModel,
      quantity: qty,
      floor: floor.trim() || 'Floor 1',
      room: room.trim() || 'Zone A',
      pipeLengthM: pipeLen,
      elevationM: elev,
      connectFromEquipmentId: connectFromEquipmentId || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-3">
      <form
        onSubmit={handleSubmit}
        className="bg-[#ECEEF2] border border-[#64748B] rounded-[2px] shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden text-xs"
      >
        <div className="px-3.5 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A] shrink-0">
          <div className="flex items-center gap-2">
            <div className="bg-white rounded-[2px] p-0.5">
              <ProductThumb
                type={initialTypeName}
                category="INDOOR_UNIT"
                size={20}
              />
            </div>
            <div>
              <h3 className="text-[13px] font-bold tracking-tight">
                IDU Selection — {initialCategoryLabel}
              </h3>
              <p className="text-[10.5px] text-sky-100">
                Validated strictly against verified Blue Star indoor unit catalogue.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white"
            aria-label="Close IDU selection dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          {/* Filters: Model, Required TR Capacity, Quantity */}
          <div className="bg-white border border-[#B8C2CC] rounded-[2px] p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                IDU Model (Optional Filter)
              </label>
              <input
                type="text"
                value={modelFilter}
                onChange={(e) => {
                  setModelFilter(e.target.value);
                  setSelectedModelNumber('');
                }}
                placeholder={`e.g. ${searchResult.availableInCategory[0]?.modelNumber || 'VLC18'}`}
                className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 font-mono bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Required TR Capacity
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={requiredTrInput}
                onChange={(e) => {
                  setRequiredTrInput(e.target.value);
                  setSelectedModelNumber('');
                }}
                placeholder="e.g. 1.6, 2.0, 4.0"
                className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 font-mono bg-white"
              />
              {parsedTr && (
                <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                  ≈ {(parsedTr * 3.517).toFixed(2)} kW (±0.08 TR tolerance)
                </div>
              )}
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Quantity (Units)
              </label>
              <input
                type="number"
                min="1"
                max="24"
                step="1"
                required
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 font-mono bg-white"
              />
            </div>
          </div>

          {/* Search Results or Strict Unavailable Warning */}
          {searchResult.matches.length === 0 ? (
            <div className="bg-amber-50 border border-amber-400 rounded-[2px] p-3 space-y-2">
              <div className="flex items-start gap-2 text-amber-950 font-semibold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{UNAVAILABLE_IDU_MESSAGE}</span>
              </div>
              {searchResult.availableInCategory.length > 0 && (
                <div className="pt-1 border-t border-amber-200">
                  <div className="text-[10.5px] font-semibold text-slate-700 mb-1.5">
                    Available verified {initialCategoryLabel} models in catalogue (click to select):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {searchResult.availableInCategory.map((item) => {
                      const tr = (item.capacityKw / 3.517).toFixed(2);
                      return (
                        <button
                          key={item.modelNumber}
                          type="button"
                          onClick={() => {
                            setModelFilter('');
                            setRequiredTrInput(tr);
                            setSelectedModelNumber(item.modelNumber);
                          }}
                          className="px-2 py-1 bg-white border border-amber-300 hover:border-[#001B6B] rounded-[2px] font-mono text-[10.5px] text-slate-800 hover:text-[#001B6B]"
                        >
                          {item.modelNumber} · {tr} TR ({item.capacityKw.toFixed(1)} kW)
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#B8C2CC] rounded-[2px] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#001B6B] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {searchResult.matches.length} compatible Blue Star model(s) found
                </span>
                <span className="text-slate-500 text-[10px]">
                  Pipe diameters auto-calculated from Table 4 once connected
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {searchResult.matches.map((item) => {
                  const isSelected = effectiveSelectedModel?.modelNumber === item.modelNumber;
                  const tr = (item.capacityKw / 3.517).toFixed(2);
                  return (
                    <button
                      key={item.modelNumber}
                      type="button"
                      onClick={() => setSelectedModelNumber(item.modelNumber)}
                      className={`p-2.5 rounded-[2px] border text-left transition-colors ${
                        isSelected
                          ? 'border-[#001B6B] bg-[#EFF6FF] ring-1 ring-[#001B6B]'
                          : 'border-[#B8C2CC] bg-[#F8FAFC] hover:border-[#0052A5] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div className="bg-white border border-slate-200 p-0.5 rounded-[1px] shrink-0">
                          <ProductThumb
                            type={item.type}
                            category="INDOOR_UNIT"
                            imageDataUrl={item.imageDataUrl}
                            size={28}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono font-bold text-[#001B6B] text-[11.5px] truncate">
                              {item.modelNumber}
                            </span>
                            <input
                              type="radio"
                              readOnly
                              checked={isSelected}
                              className="accent-[#001B6B] shrink-0"
                            />
                          </div>
                          <div className="font-mono text-[10.5px] text-slate-800 font-semibold">
                            {tr} TR · {item.capacityKw.toFixed(1)} kW
                            {item.heatingCapacityKw > 0
                              ? ` (Htg ${item.heatingCapacityKw.toFixed(1)} kW)`
                              : ''}
                          </div>
                          <div className="text-[10px] text-slate-600 mt-0.5">
                            Conn: Ø{item.nominalPipeGasMm ?? '—'}mm (
                            {mmToInchLabel(item.nominalPipeGasMm)}) / Ø
                            {item.nominalPipeLiquidMm ?? '—'}mm (
                            {mmToInchLabel(item.nominalPipeLiquidMm)})
                          </div>
                          <div className="text-[9.5px] text-slate-500 truncate">
                            {item.electricalSpec} · {item.description}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Location & Connection Metadata */}
          <div className="bg-white border border-[#B8C2CC] rounded-[2px] p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Floor / Level
              </label>
              <input
                type="text"
                list="idu-modal-floors"
                required
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1"
              />
              <datalist id="idu-modal-floors">
                {floors.map((f) => (
                  <option key={f} value={f} />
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
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Pipe Length Estimate (m)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={pipeLengthInput}
                onChange={(e) => setPipeLengthInput(e.target.value)}
                className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Elevation Diff (m)
              </label>
              <input
                type="number"
                step="0.5"
                value={elevationInput}
                onChange={(e) => setElevationInput(e.target.value)}
                className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 font-mono"
              />
            </div>
            {upstreamNodes.length > 0 && (
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Auto-Connect Pipe From Upstream Node (Optional)
                </label>
                <select
                  value={connectFromEquipmentId}
                  onChange={(e) => setConnectFromEquipmentId(e.target.value)}
                  className="w-full border border-[#94A3B8] rounded-[2px] px-2 py-1 bg-white font-mono"
                >
                  <option value="">Place Standalone — Connect Later</option>
                  {upstreamNodes.map((n) => (
                    <option key={n.equipmentId} value={n.equipmentId}>
                      {n.equipmentId} ({n.modelNumber} · {n.floor})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 bg-[#DDE2E9] border-t border-[#B8C2CC] flex items-center justify-between gap-2 shrink-0">
          <div className="text-[10.5px] text-slate-700 inline-flex items-center gap-1.5 min-w-0 truncate">
            <Layers className="w-3.5 h-3.5 text-[#001B6B] shrink-0" />
            {effectiveSelectedModel ? (
              <span className="truncate">
                Selected: <strong className="font-mono text-[#001B6B]">{qty} × {effectiveSelectedModel.modelNumber}</strong>{' '}
                ({((effectiveSelectedModel.capacityKw * qty) / 3.517).toFixed(2)} TR total)
              </span>
            ) : (
              <span>Select a verified catalogue model above to place on the canvas.</span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1 border border-[#94A3B8] rounded-[2px] bg-white text-slate-800 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!effectiveSelectedModel}
              className={`px-4 py-1 rounded-[2px] font-semibold ${
                effectiveSelectedModel
                  ? 'bg-[#001B6B] hover:bg-[#0B2C52] text-white'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed border border-slate-400/50'
              }`}
            >
              Place {qty > 1 ? `${qty} Units` : 'on Drawing'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
