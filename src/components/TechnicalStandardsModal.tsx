import React, { useState } from 'react';
import { Lock, Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { mmToInchLabel } from '../data/catalog';
import type {
  FirstBranchIduPipeStandard,
  IduFieldPipeStandard,
  OduBranchPipeStandard,
  OduFieldPipeStandard,
  RefnetStandardItem,
  TechnicalStandardTableKey,
  TechnicalStandardsBundle,
} from '../types/vrf';

interface TechnicalStandardsModalProps {
  standards: TechnicalStandardsBundle;
  isAdmin: boolean;
  userEmail?: string | null;
  onSaveRow: (
    tableKey: TechnicalStandardTableKey,
    row: Record<string, unknown>
  ) => Promise<void>;
  onDeleteRow: (tableKey: TechnicalStandardTableKey, id: number) => Promise<void>;
  onClose: () => void;
}

const TABS: { key: TechnicalStandardTableKey; label: string; subtitle: string }[] = [
  {
    key: 'odu_branch_piping',
    label: 'A. ODU Branch Piping (OL/ML)',
    subtitle: 'Outdoor Unit Horsepower (HP) & capacity to Suction / Liquid piping (mm & in)',
  },
  {
    key: 'first_branch_piping',
    label: 'B. First Branch to IDUs (Table 4 BL)',
    subtitle: 'Sum of connected IDU capacity ranges to Suction / Liquid sizes (mm & in)',
  },
  {
    key: 'odu_field_connections',
    label: 'C. ODU Field Connections',
    subtitle: 'Top Discharge & Side Discharge ODU Suction, Liquid & Oil Equalising port sizes',
  },
  {
    key: 'idu_field_connections',
    label: 'D. IDU Field Connections',
    subtitle: 'Indoor Unit model capacities (TR/kW) and Suction / Liquid connection diameters',
  },
  {
    key: 'refnet_standards',
    label: 'E. Refnet Standards',
    subtitle: 'Strictly separated IDU Side Refnets vs ODU Side Interconnecting Refnets',
  },
];

export const TechnicalStandardsModal: React.FC<TechnicalStandardsModalProps> = ({
  standards,
  isAdmin,
  userEmail,
  onSaveRow,
  onDeleteRow,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TechnicalStandardTableKey>('first_branch_piping');
  const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeMeta = TABS.find((t) => t.key === activeTab)!;

  const startNewRow = () => {
    setError(null);
    if (activeTab === 'odu_branch_piping') {
      setEditingRow({
        oduHp: 12,
        coolingCapacityKw: 33.5,
        dischargeType: 'Top Discharge',
        suctionDiaMm: 22.2,
        suctionDiaIn: '7/8"',
        liquidDiaMm: 12.7,
        liquidDiaIn: '1/2"',
        notes: '',
      });
    } else if (activeTab === 'first_branch_piping') {
      setEditingRow({
        capacityRangeLabel: '0.0 – 5.6 kW',
        minCapacityKw: 0,
        maxCapacityKw: 5.6,
        minCapacityTr: 0,
        maxCapacityTr: 1.59,
        suctionDiaMm: 12.7,
        suctionDiaIn: '1/2"',
        liquidDiaMm: 6.4,
        liquidDiaIn: '1/4"',
        notes: 'Table 4 BL',
      });
    } else if (activeTab === 'odu_field_connections') {
      setEditingRow({
        dischargeType: 'Top Discharge',
        modelNumber: '',
        oduHp: 12,
        coolingCapacityKw: 33.5,
        suctionDiaMm: 22.2,
        suctionDiaIn: '7/8"',
        liquidDiaMm: 12.7,
        liquidDiaIn: '1/2"',
        oilEqualisingMm: 9.5,
        oilEqualisingIn: '3/8"',
        notes: '',
      });
    } else if (activeTab === 'idu_field_connections') {
      setEditingRow({
        modelNumber: '',
        iduType: '4-Way Cassette',
        capacityTr: 2.0,
        coolingCapacityKw: 7.1,
        suctionDiaMm: 15.9,
        suctionDiaIn: '5/8"',
        liquidDiaMm: 9.5,
        liquidDiaIn: '3/8"',
        notes: '',
      });
    } else {
      setEditingRow({
        refnetSide: 'IDU_SIDE',
        modelNumber: '',
        capacityRangeLabel: '',
        minCapacityKw: 0,
        maxCapacityKw: 22.4,
        minCapacityTr: 0,
        maxCapacityTr: 6.37,
        suctionDiaMm: 19.1,
        liquidDiaMm: 9.5,
        notes: '',
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow || !isAdmin) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveRow(activeTab, editingRow);
      setEditingRow(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save standard row.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-[#ECEEF2] border border-[#64748B] rounded-[2px] shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 py-2 bg-[#001B6B] text-white flex items-center justify-between border-b border-[#00124A]">
          <div>
            <h3 className="text-sm font-bold">
              Blue Star Technical Standards Database (PostgreSQL)
            </h3>
            <p className="text-[11px] text-blue-100">
              5 Separate Verified Engineering Reference Tables · {activeMeta.subtitle}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Admin Access Banner */}
        <div
          className={`px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-[11px] ${
            isAdmin
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {isAdmin ? (
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            )}
            <span>
              {isAdmin
                ? `Admin Mode Active (${userEmail}): Add, edit, and delete permissions unlocked.`
                : 'Read-Only Standards Mode: Only authorized Blue Star Admin (vinay99593@gmail.com) can modify reference standards.'}
            </span>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={startNewRow}
              className="px-3 py-1 bg-[#0052A5] hover:bg-[#004185] text-white rounded font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Row to Current Table
            </button>
          )}
        </div>

        {/* 5 Separate Tabs */}
        <div className="px-4 pt-2 bg-slate-50 border-b border-slate-200 flex overflow-x-auto gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setActiveTab(t.key);
                setEditingRow(null);
                setError(null);
              }}
              className={`px-3 py-2 font-semibold border-b-2 whitespace-nowrap transition-colors ${
                activeTab === t.key
                  ? 'border-[#0052A5] text-[#0052A5] bg-white rounded-t'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Admin Inline Edit/Create Form */}
          {isAdmin && editingRow && (
            <form
              onSubmit={handleSave}
              className="p-3.5 bg-blue-50/70 border border-blue-200 rounded space-y-3"
            >
              <div className="font-bold text-[#0B2C52] flex items-center justify-between">
                <span>{editingRow.id ? 'Edit Standard Row' : 'Add Standard Row'}</span>
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {Object.entries(editingRow)
                  .filter(([k]) => k !== 'id')
                  .map(([key, val]) => (
                    <div key={key}>
                      <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                        {key}
                      </label>
                      {key === 'refnetSide' ? (
                        <select
                          value={String(val || 'IDU_SIDE')}
                          onChange={(e) =>
                            setEditingRow({ ...editingRow, [key]: e.target.value })
                          }
                          className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="IDU_SIDE">IDU_SIDE</option>
                          <option value="ODU_SIDE_INTERCONNECT">ODU_SIDE_INTERCONNECT</option>
                        </select>
                      ) : key === 'dischargeType' ? (
                        <select
                          value={String(val || 'Top Discharge')}
                          onChange={(e) =>
                            setEditingRow({ ...editingRow, [key]: e.target.value })
                          }
                          className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="Top Discharge">Top Discharge</option>
                          <option value="Side Discharge">Side Discharge</option>
                        </select>
                      ) : (
                        <input
                          type={
                            typeof val === 'number' ||
                            key.endsWith('Mm') ||
                            key.endsWith('Kw') ||
                            key.endsWith('Tr') ||
                            key === 'oduHp'
                              ? 'number'
                              : 'text'
                          }
                          step="any"
                          value={val === null || val === undefined ? '' : String(val)}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const isNum =
                              key.endsWith('Mm') ||
                              key.endsWith('Kw') ||
                              key.endsWith('Tr') ||
                              key === 'oduHp';
                            const nextPatch: Record<string, unknown> = {
                              ...editingRow,
                              [key]: isNum ? (raw === '' ? null : Number(raw)) : raw,
                            };
                            if (key === 'suctionDiaMm' && raw !== '') {
                              nextPatch.suctionDiaIn = mmToInchLabel(Number(raw));
                            }
                            if (key === 'liquidDiaMm' && raw !== '') {
                              nextPatch.liquidDiaIn = mmToInchLabel(Number(raw));
                            }
                            if (key === 'oilEqualisingMm') {
                              nextPatch.oilEqualisingIn = raw ? mmToInchLabel(Number(raw)) : '—';
                            }
                            setEditingRow(nextPatch);
                          }}
                          className="w-full border border-slate-300 rounded px-2 py-1 bg-white font-mono"
                        />
                      )}
                    </div>
                  ))}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 bg-[#0052A5] text-white rounded font-semibold disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save to Database'}
                </button>
              </div>
            </form>
          )}

          {/* Table A: ODU Branch Piping */}
          {activeTab === 'odu_branch_piping' && (
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                  <th className="py-2 px-3">ODU HP</th>
                  <th className="py-2 px-3">Cooling Cap (kW)</th>
                  <th className="py-2 px-3">Discharge Type</th>
                  <th className="py-2 px-3">Suction Pipe (mm / in)</th>
                  <th className="py-2 px-3">Liquid Pipe (mm / in)</th>
                  <th className="py-2 px-3">Notes</th>
                  {isAdmin && <th className="py-2 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standards.oduBranchPiping.map((r: OduBranchPipeStandard) => (
                  <tr key={r.id || `${r.oduHp}-${r.notes}`} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono font-bold">{r.oduHp} HP</td>
                    <td className="py-2 px-3 font-mono">{r.coolingCapacityKw.toFixed(1)} kW</td>
                    <td className="py-2 px-3">{r.dischargeType}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#0B2C52]">
                      {r.suctionDiaMm} mm ({r.suctionDiaIn})
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#0052A5]">
                      {r.liquidDiaMm} mm ({r.liquidDiaIn})
                    </td>
                    <td className="py-2 px-3 text-slate-600">{r.notes}</td>
                    {isAdmin && (
                      <td className="py-2 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingRow({ ...r })}
                          className="p-1 text-[#0052A5] hover:bg-blue-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {r.id && (
                          <button
                            type="button"
                            onClick={() => void onDeleteRow('odu_branch_piping', r.id!)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Table B: First Branch to IDUs (Table 4 BL) */}
          {activeTab === 'first_branch_piping' && (
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                  <th className="py-2 px-3">Total IDU Capacity Range</th>
                  <th className="py-2 px-3">kW Range</th>
                  <th className="py-2 px-3">TR Range</th>
                  <th className="py-2 px-3">Suction Pipe (mm / in)</th>
                  <th className="py-2 px-3">Liquid Pipe (mm / in)</th>
                  <th className="py-2 px-3">Notes</th>
                  {isAdmin && <th className="py-2 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standards.firstBranchIduPiping.map((r: FirstBranchIduPipeStandard) => (
                  <tr key={r.id || r.capacityRangeLabel} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold text-slate-900">
                      {r.capacityRangeLabel}
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {r.minCapacityKw} – {r.maxCapacityKw} kW
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {r.minCapacityTr} – {r.maxCapacityTr} TR
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#0B2C52]">
                      {r.suctionDiaMm} mm ({r.suctionDiaIn})
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#0052A5]">
                      {r.liquidDiaMm} mm ({r.liquidDiaIn})
                    </td>
                    <td className="py-2 px-3 text-slate-600">{r.notes}</td>
                    {isAdmin && (
                      <td className="py-2 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingRow({ ...r })}
                          className="p-1 text-[#0052A5] hover:bg-blue-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {r.id && (
                          <button
                            type="button"
                            onClick={() => void onDeleteRow('first_branch_piping', r.id!)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Table C: ODU Field Connections */}
          {activeTab === 'odu_field_connections' && (
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                  <th className="py-2 px-3">Discharge Type</th>
                  <th className="py-2 px-3">ODU Model</th>
                  <th className="py-2 px-3">HP / kW</th>
                  <th className="py-2 px-3">Suction (mm / in)</th>
                  <th className="py-2 px-3">Liquid (mm / in)</th>
                  <th className="py-2 px-3">Oil Equalising</th>
                  {isAdmin && <th className="py-2 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standards.oduFieldConnections.map((r: OduFieldPipeStandard) => (
                  <tr key={r.id || r.modelNumber} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-medium">{r.dischargeType}</td>
                    <td className="py-2 px-3 font-mono font-bold">{r.modelNumber}</td>
                    <td className="py-2 px-3 font-mono">
                      {r.oduHp} HP / {r.coolingCapacityKw} kW
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {r.suctionDiaMm} mm ({r.suctionDiaIn})
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {r.liquidDiaMm} mm ({r.liquidDiaIn})
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {r.oilEqualisingMm
                        ? `${r.oilEqualisingMm} mm (${r.oilEqualisingIn})`
                        : '—'}
                    </td>
                    {isAdmin && (
                      <td className="py-2 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingRow({ ...r })}
                          className="p-1 text-[#0052A5] hover:bg-blue-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {r.id && (
                          <button
                            type="button"
                            onClick={() => void onDeleteRow('odu_field_connections', r.id!)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Table D: IDU Field Connections */}
          {activeTab === 'idu_field_connections' && (
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                  <th className="py-2 px-3">IDU Model</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Cap (TR / kW)</th>
                  <th className="py-2 px-3">Suction (mm / in)</th>
                  <th className="py-2 px-3">Liquid (mm / in)</th>
                  <th className="py-2 px-3">Notes</th>
                  {isAdmin && <th className="py-2 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standards.iduFieldConnections.map((r: IduFieldPipeStandard) => (
                  <tr key={r.id || r.modelNumber} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono font-bold">{r.modelNumber}</td>
                    <td className="py-2 px-3">{r.iduType}</td>
                    <td className="py-2 px-3 font-mono">
                      {r.capacityTr.toFixed(2)} TR / {r.coolingCapacityKw.toFixed(1)} kW
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {r.suctionDiaMm} mm ({r.suctionDiaIn})
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {r.liquidDiaMm} mm ({r.liquidDiaIn})
                    </td>
                    <td className="py-2 px-3 text-slate-600">{r.notes}</td>
                    {isAdmin && (
                      <td className="py-2 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingRow({ ...r })}
                          className="p-1 text-[#0052A5] hover:bg-blue-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {r.id && (
                          <button
                            type="button"
                            onClick={() => void onDeleteRow('idu_field_connections', r.id!)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Table E: Refnet Standards (IDU_SIDE vs ODU_SIDE_INTERCONNECT) */}
          {activeTab === 'refnet_standards' && (
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                  <th className="py-2 px-3">Refnet Side</th>
                  <th className="py-2 px-3">Model Number</th>
                  <th className="py-2 px-3">Capacity Range</th>
                  <th className="py-2 px-3">Nominal Ports</th>
                  <th className="py-2 px-3">Notes</th>
                  {isAdmin && <th className="py-2 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standards.refnetStandards.map((r: RefnetStandardItem) => (
                  <tr key={r.id || r.modelNumber} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-semibold">
                      {r.refnetSide === 'ODU_SIDE_INTERCONNECT' ? (
                        <span className="text-amber-800">ODU Side – Interconnecting ODU&apos;s</span>
                      ) : (
                        <span className="text-[#0B2C52]">IDU Side Refnet</span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-mono font-bold">{r.modelNumber}</td>
                    <td className="py-2 px-3 font-mono">{r.capacityRangeLabel}</td>
                    <td className="py-2 px-3 font-mono">
                      {r.liquidDiaMm && r.suctionDiaMm
                        ? `${r.liquidDiaMm}/${r.suctionDiaMm} mm`
                        : '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-600">{r.notes}</td>
                    {isAdmin && (
                      <td className="py-2 px-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingRow({ ...r })}
                          className="p-1 text-[#0052A5] hover:bg-blue-50 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {r.id && (
                          <button
                            type="button"
                            onClick={() => void onDeleteRow('refnet_standards', r.id!)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-5 py-2.5 bg-[#DDE2E9] border-t border-[#B8C2CC] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border border-[#94A3B8] bg-white hover:bg-slate-100 text-slate-900 rounded-[2px] font-medium"
          >
            Close Standards Database
          </button>
        </div>
      </div>
    </div>
  );
};
