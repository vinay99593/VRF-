import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Layers,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatCapacity,
  formatPipeLength,
  formatTemperature,
} from '../data/catalog';
import {
  CatalogItem,
  DrawingSettings,
  EquipmentCategory,
  EquipmentType,
  ProjectDetails,
  UomSettings,
  VerificationSummary,
  VrfProject,
} from '../types/vrf';
import {
  buildSldSvgString,
  exportDrawingDxf,
  exportDrawingPng,
  exportDrawingSvg,
  exportEquipmentExcel,
  exportPipeExcel,
  exportProjectJsonBackup,
  exportProjectToPdf,
} from '../utils/exportReports';
import {
  CAD_TOOLBAR_ITEMS,
  CadEquipmentSymbol,
  ProductThumb,
  SideDischargeOduIcon,
  TopDischargeOduIcon,
} from './CadSymbols';

export type OutputReportType =
  | 'head'
  | 'sld'
  | 'equipments'
  | 'pipes'
  | 'pipe_calc'
  | 'limits'
  | 'schedule'
  | 'capacity'
  | 'verification';

export interface SavedProjectMeta {
  id: number;
  projectKey: string;
  projectNumber: string;
  projectName: string;
  siteAddress: string;
  projectDate: string;
  systemMode: string;
  updatedAt: string;
  systemCount: number;
  equipmentCount: number;
  pipeCount: number;
}

/* 1. UOM Settings Modal */
export const UomSettingsModal: React.FC<{
  uom: UomSettings;
  onSave: (next: UomSettings) => void;
  onClose: () => void;
}> = ({ uom, onSave, onClose }) => {
  const [draft, setDraft] = useState<UomSettings>({ ...uom });
  const [tab, setTab] = useState<'uom' | 'display'>('uom');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <h3 className="text-sm font-semibold">Settings — UOM &amp; Display</h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-3 border-b border-slate-200 flex gap-3">
          <button
            type="button"
            onClick={() => setTab('uom')}
            className={`px-3 py-1.5 text-xs font-medium border-b-2 transition-colors ${
              tab === 'uom'
                ? 'border-[#0052A5] text-[#0052A5]'
                : 'border-transparent text-slate-600'
            }`}
          >
            UOM Selection
          </button>
          <button
            type="button"
            onClick={() => setTab('display')}
            className={`px-3 py-1.5 text-xs font-medium border-b-2 transition-colors ${
              tab === 'display'
                ? 'border-[#0052A5] text-[#0052A5]'
                : 'border-transparent text-slate-600'
            }`}
          >
            Display Setting
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {tab === 'uom' ? (
            <div className="border border-slate-200 rounded p-4 space-y-3 bg-slate-50/60">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Temperature</span>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.temp === 'C'}
                      onChange={() => setDraft({ ...draft, temp: 'C' })}
                    />
                    °C
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.temp === 'F'}
                      onChange={() => setDraft({ ...draft, temp: 'F' })}
                    />
                    °F
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Load / Capacity</span>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.capacity === 'KW'}
                      onChange={() => setDraft({ ...draft, capacity: 'KW' })}
                    />
                    kW
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.capacity === 'TR'}
                      onChange={() => setDraft({ ...draft, capacity: 'TR' })}
                    />
                    TR
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Refrigerant Quantity</span>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.refrigerant === 'Kg'}
                      onChange={() => setDraft({ ...draft, refrigerant: 'Kg' })}
                    />
                    kg
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.refrigerant === 'g'}
                      onChange={() => setDraft({ ...draft, refrigerant: 'g' })}
                    />
                    g
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Pipe Length</span>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.pipeLength === 'm'}
                      onChange={() => setDraft({ ...draft, pipeLength: 'm' })}
                    />
                    metres (m)
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.pipeLength === 'mm'}
                      onChange={() => setDraft({ ...draft, pipeLength: 'mm' })}
                    />
                    millimetres (mm)
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-slate-200 rounded p-4 space-y-3 bg-slate-50/60">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-medium text-slate-800">
                  Show Model Numbers on SLD Nodes
                </span>
                <input
                  type="checkbox"
                  checked={draft.showModelTags}
                  onChange={(e) => setDraft({ ...draft, showModelTags: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-medium text-slate-800">
                  Show Pipe Diameter Labels on Drawing
                </span>
                <input
                  type="checkbox"
                  checked={draft.showPipeDiameters}
                  onChange={(e) => setDraft({ ...draft, showPipeDiameters: e.target.checked })}
                />
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-slate-200 rounded text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="px-4 py-1.5 bg-[#0052A5] text-white rounded hover:bg-[#004185] font-medium"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 2. Two-Tab Project & Customer Details Modal */
export const ProjectDetailsModal: React.FC<{
  details: ProjectDetails;
  onSave: (next: ProjectDetails) => void;
  onClose: () => void;
}> = ({ details, onSave, onClose }) => {
  const [draft, setDraft] = useState<ProjectDetails>(structuredClone(details));
  const [tab, setTab] = useState<'customer' | 'design'>('customer');
  const [validationError, setValidationError] = useState<string | null>(null);

  const validateAndSave = () => {
    if (!draft.projectName.trim()) {
      setTab('customer');
      setValidationError('Project Name is required before saving.');
      return;
    }
    if (!draft.date.trim()) {
      setTab('customer');
      setValidationError('Project Date is required.');
      return;
    }
    if (
      draft.designCondition.systemType === 'Cooling Only' &&
      draft.designCondition.ambientTempC <= draft.designCondition.indoorTempC
    ) {
      setTab('design');
      setValidationError(
        'Outdoor Design Temperature must be higher than Indoor Design Temperature for Cooling Only mode.'
      );
      return;
    }
    if (
      draft.designCondition.indoorTempC < 14 ||
      draft.designCondition.indoorTempC > 32
    ) {
      setTab('design');
      setValidationError('Indoor Design Temperature must be between 14°C and 32°C.');
      return;
    }
    if (
      draft.designCondition.ambientTempC < -20 ||
      draft.designCondition.ambientTempC > 54
    ) {
      setTab('design');
      setValidationError('Outdoor Design Temperature must be between -20°C and 54°C.');
      return;
    }
    if (draft.designCondition.altitudeM < 0 || draft.designCondition.altitudeM > 4000) {
      setTab('design');
      setValidationError('Site Altitude must be between 0 m and 4000 m.');
      return;
    }

    setValidationError(null);
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <h3 className="text-sm font-semibold">Project And Customer Details</h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-2 border-b border-slate-200 flex gap-3 text-xs bg-slate-50">
          <button
            type="button"
            onClick={() => setTab('customer')}
            className={`px-3 py-2 font-semibold border-b-2 ${
              tab === 'customer'
                ? 'border-[#0052A5] text-[#0052A5]'
                : 'border-transparent text-slate-600'
            }`}
          >
            Tab A: Project And Customer Details
          </button>
          <button
            type="button"
            onClick={() => setTab('design')}
            className={`px-3 py-2 font-semibold border-b-2 ${
              tab === 'design'
                ? 'border-[#0052A5] text-[#0052A5]'
                : 'border-transparent text-slate-600'
            }`}
          >
            Tab B: Design Conditions
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {validationError && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 font-medium">
              {validationError}
            </div>
          )}

          {tab === 'customer' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
                <span className="font-semibold text-slate-800">Outdoor Unit Configuration:</span>
                <div className="flex items-center gap-6">
                  <label className="inline-flex items-center gap-2.5 font-medium cursor-pointer p-1.5 rounded border border-slate-200 hover:border-[#0052A5] bg-slate-50/70">
                    <TopDischargeOduIcon size={32} />
                    <input
                      type="radio"
                      checked={draft.dischargeType === 'Top Discharge'}
                      onChange={() => setDraft({ ...draft, dischargeType: 'Top Discharge' })}
                    />
                    <span>Top Discharge</span>
                  </label>
                  <label className="inline-flex items-center gap-2.5 font-medium cursor-pointer p-1.5 rounded border border-slate-200 hover:border-[#0052A5] bg-slate-50/70">
                    <SideDischargeOduIcon size={32} />
                    <input
                      type="radio"
                      checked={draft.dischargeType === 'Side Discharge'}
                      onChange={() => setDraft({ ...draft, dischargeType: 'Side Discharge' })}
                    />
                    <span>Side Discharge</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded p-3 space-y-2">
                  <div className="font-semibold text-[#0B2C52]">General Information</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-500">Date</label>
                      <input
                        type="date"
                        value={draft.date}
                        onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                        className="w-full border border-slate-200 rounded px-2 py-1"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500">Project Number</label>
                      <input
                        type="text"
                        placeholder="BSL-2026-001"
                        value={draft.projectNumber}
                        onChange={(e) => setDraft({ ...draft, projectNumber: e.target.value })}
                        className="w-full border border-slate-200 rounded px-2 py-1"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="Project Name *"
                    value={draft.projectName}
                    onChange={(e) => setDraft({ ...draft, projectName: e.target.value })}
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Site Address"
                    value={draft.siteAddress}
                    onChange={(e) => setDraft({ ...draft, siteAddress: e.target.value })}
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Project Description"
                    value={draft.projectDescription}
                    onChange={(e) => setDraft({ ...draft, projectDescription: e.target.value })}
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                </div>

                <div className="border border-slate-200 rounded p-3 space-y-2">
                  <div className="font-semibold text-[#0B2C52]">Customer Information</div>
                  <input
                    type="text"
                    placeholder="Customer Name"
                    value={draft.customer.name}
                    onChange={(e) =>
                      setDraft({ ...draft, customer: { ...draft.customer, name: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Address"
                    value={draft.customer.address}
                    onChange={(e) =>
                      setDraft({ ...draft, customer: { ...draft.customer, address: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="City"
                    value={draft.customer.city}
                    onChange={(e) =>
                      setDraft({ ...draft, customer: { ...draft.customer, city: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Contact Person"
                      value={draft.customer.contactPerson}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          customer: { ...draft.customer, contactPerson: e.target.value },
                        })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1"
                    />
                    <input
                      type="text"
                      placeholder="Telephone Number"
                      value={draft.customer.telNo}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          customer: { ...draft.customer, telNo: e.target.value },
                        })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1"
                    />
                  </div>
                </div>

                <div className="border border-slate-200 rounded p-3 space-y-2">
                  <div className="font-semibold text-[#0B2C52]">Dealer Information</div>
                  <input
                    type="text"
                    placeholder="Dealer Name"
                    value={draft.dealer.name}
                    onChange={(e) =>
                      setDraft({ ...draft, dealer: { ...draft.dealer, name: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Address"
                    value={draft.dealer.address}
                    onChange={(e) =>
                      setDraft({ ...draft, dealer: { ...draft.dealer, address: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="City"
                    value={draft.dealer.city}
                    onChange={(e) =>
                      setDraft({ ...draft, dealer: { ...draft.dealer, city: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Contact Person"
                      value={draft.dealer.contactPerson}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          dealer: { ...draft.dealer, contactPerson: e.target.value },
                        })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1"
                    />
                    <input
                      type="text"
                      placeholder="Telephone Number"
                      value={draft.dealer.telNo}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          dealer: { ...draft.dealer, telNo: e.target.value },
                        })
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1"
                    />
                  </div>
                </div>

                <div className="border border-slate-200 rounded p-3 space-y-2">
                  <div className="font-semibold text-[#0B2C52]">Blue Star Engineer Information</div>
                  <input
                    type="text"
                    placeholder="Engineer Name"
                    value={draft.bsl.engineerName}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        bsl: { ...draft.bsl, engineerName: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="City"
                    value={draft.bsl.city}
                    onChange={(e) =>
                      setDraft({ ...draft, bsl: { ...draft.bsl, city: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Region (North / South / East / West)"
                    value={draft.bsl.region}
                    onChange={(e) =>
                      setDraft({ ...draft, bsl: { ...draft.bsl, region: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    placeholder="Telephone Number"
                    value={draft.bsl.telNo}
                    onChange={(e) =>
                      setDraft({ ...draft, bsl: { ...draft.bsl, telNo: e.target.value } })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="border border-slate-200 rounded p-4 space-y-3 bg-slate-50/50">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">System Mode</label>
                  <select
                    value={draft.designCondition.systemType}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          systemType: e.target.value as
                            | 'Cooling Only'
                            | 'Heat Pump'
                            | 'Cooling and Heating',
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-white"
                  >
                    <option value="Cooling Only">Cooling Only</option>
                    <option value="Heat Pump">Heat Pump</option>
                    <option value="Cooling and Heating">Cooling and Heating</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 mb-1">Refrigerant Type</label>
                  <select
                    value={draft.designCondition.refrigerantType}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          refrigerantType: e.target.value,
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-white"
                  >
                    <option value="R410A">R410A</option>
                    <option value="R32">R32</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Indoor Design Temp (°C)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={draft.designCondition.indoorTempC}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          indoorTempC: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono bg-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Outdoor Design Temp (°C)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={draft.designCondition.ambientTempC}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          ambientTempC: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono bg-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Design Cooling Load (kW)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={draft.designCondition.designCoolingLoadKw}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          designCoolingLoadKw: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono bg-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Design Heating Load (kW)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={draft.designCondition.designHeatingLoadKw}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          designHeatingLoadKw: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono bg-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Altitude (m above sea level)
                  </label>
                  <input
                    type="number"
                    step="10"
                    min="0"
                    value={draft.designCondition.altitudeM}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          altitudeM: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono bg-white"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center text-xs">
          <div className="text-slate-500">
            {tab === 'customer' ? 'Proceed to Tab B to verify ambient & load conditions.' : 'Validation enforced on save.'}
          </div>
          <div className="flex gap-2">
            {tab === 'customer' ? (
              <button
                type="button"
                onClick={() => setTab('design')}
                className="px-4 py-1.5 bg-[#0052A5] text-white rounded font-medium hover:bg-[#004185]"
              >
                Next →
              </button>
            ) : (
              <button
                type="button"
                onClick={validateAndSave}
                className="px-4 py-1.5 bg-[#0052A5] text-white rounded font-medium hover:bg-[#004185]"
              >
                Save &amp; Done
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-slate-200 rounded bg-white text-slate-700 hover:bg-slate-100"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 3. View Output Report Sheet Modal (All 9 Output Sections + Individual PDF Export) */
export const OutputReportModal: React.FC<{
  outputType: OutputReportType;
  project: VrfProject;
  summary: VerificationSummary;
  selectedSystemId: string;
  onRecordExport?: (fileName: string, fileType: string, byteSize: number) => void;
  onClose: () => void;
}> = ({ outputType, project, summary, selectedSystemId, onRecordExport, onClose }) => {
  const titles: Record<OutputReportType, string> = {
    head: 'Head Page — Project Summary Sheet',
    sld: 'Refrigerant Piping Diagram (SLD Print Preview)',
    equipments: 'Procurement List — Equipment & Refnets',
    pipes: 'Procurement List — Refrigerant Pipes',
    pipe_calc: 'Refrigerant Pipe Calculation Sheet',
    limits: 'Piping Limits Report',
    schedule: '12-Column Automatic Equipment Schedule',
    capacity: 'System Capacity & Diversity Report',
    verification: '9-Point Engineering Verification Report',
  };

  const wastagePct = project.drawingSettings.pipeWastagePct || 0;
  const sldSvg = useMemo(
    () => (outputType === 'sld' ? buildSldSvgString(project, selectedSystemId) : ''),
    [outputType, project, selectedSystemId]
  );

  const handleSingleExport = async () => {
    if (outputType === 'sld') {
      const res = await exportDrawingPng(project, selectedSystemId);
      onRecordExport?.(res.fileName, 'PNG', res.byteSize);
    } else {
      const res = exportProjectToPdf(project, summary, outputType);
      onRecordExport?.(res.fileName, 'PDF', res.byteSize);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <h3 className="text-sm font-semibold">{titles[outputType]}</h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto text-xs space-y-5">
          {/* Print-style engineering header */}
          <div className="border border-slate-400 p-3 flex flex-wrap justify-between gap-4 bg-slate-50/70">
            <div className="space-y-1">
              <div>
                <strong>Project:</strong> {project.details.projectName}{' '}
                {project.details.projectNumber ? `(${project.details.projectNumber})` : ''}
              </div>
              <div>
                <strong>Customer:</strong> {project.details.customer.name || '—'} ·{' '}
                {project.details.customer.city || '—'}
              </div>
              <div>
                <strong>Dealer:</strong> {project.details.dealer.name || '—'}
              </div>
            </div>
            <div className="space-y-1 text-right">
              <div>
                <strong>VRF VS ver {project.version}</strong>
              </div>
              <div>
                <strong>Date:</strong> {project.details.date}
              </div>
              <div>
                <strong>Engineer:</strong> {project.details.bsl.engineerName || '—'} ({project.details.bsl.region || '—'})
              </div>
            </div>
          </div>

          {outputType === 'head' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-300 p-3 space-y-1.5">
                <div className="font-bold text-slate-900 border-b border-slate-200 pb-1">
                  Site &amp; Design Conditions
                </div>
                <div>Site Address: {project.details.siteAddress || '—'}</div>
                <div>Discharge Type: {project.details.dischargeType}</div>
                <div>System Mode: {project.details.designCondition.systemType}</div>
                <div>
                  Ambient / Indoor:{' '}
                  {formatTemperature(project.details.designCondition.ambientTempC, project.uom.temp)} /{' '}
                  {formatTemperature(project.details.designCondition.indoorTempC, project.uom.temp)}
                </div>
                <div>
                  Design Cooling / Heating Load:{' '}
                  {formatCapacity(project.details.designCondition.designCoolingLoadKw, project.uom.capacity)} /{' '}
                  {formatCapacity(project.details.designCondition.designHeatingLoadKw, project.uom.capacity)}
                </div>
                <div>
                  Altitude / Refrigerant: {project.details.designCondition.altitudeM} m ·{' '}
                  {project.details.designCondition.refrigerantType}
                </div>
              </div>
              <div className="border border-slate-300 p-3 space-y-1.5 tabular-nums">
                <div className="font-bold text-slate-900 border-b border-slate-200 pb-1">
                  System Capacity &amp; Equipment Totals
                </div>
                <div>VRF Systems: {summary.totalVrfSystems}</div>
                <div>Indoor Units: {summary.totalIndoorUnits}</div>
                <div>
                  Outdoor Units: {summary.totalOutdoorUnits} ({summary.totalOutdoorHp} HP)
                </div>
                <div>Refnets / Branch Joints: {summary.totalBranchJoints}</div>
                <div>Controllers / Other: {summary.totalControllers + summary.totalAccessories - summary.totalBranchJoints}</div>
                <div>
                  Total Connected Load: {formatCapacity(summary.totalIndoorCapacityKw, project.uom.capacity)}
                </div>
                <div>
                  Engineering Compliance: {summary.engineeringAccuracyPct.toFixed(1)}% ({summary.overallCompliance})
                </div>
              </div>
            </div>
          )}

          {outputType === 'sld' && (
            <div className="border border-slate-300 rounded overflow-auto bg-white p-2">
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(sldSvg)}`}
                alt="Refrigerant Piping Diagram SLD"
                className="w-full h-auto border border-slate-200"
              />
            </div>
          )}

          {outputType === 'equipments' && (
            <table className="w-full border-collapse border border-slate-400 tabular-nums">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 py-2 px-3 text-left">Category</th>
                  <th className="border border-slate-400 py-2 px-3 text-left">Type</th>
                  <th className="border border-slate-400 py-2 px-3 text-left">Model</th>
                  {project.systems.map((s) => (
                    <th key={s.id} className="border border-slate-400 py-2 px-3 text-center">
                      System {s.systemNumber}
                    </th>
                  ))}
                  <th className="border border-slate-400 py-2 px-3 text-center">Total</th>
                </tr>
              </thead>
              <tbody>
                {summary.modelBreakdown.map((m) => (
                  <tr key={m.modelNumber}>
                    <td className="border border-slate-300 py-1.5 px-3">
                      {CATEGORY_LABELS[m.category]}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-3">{m.type}</td>
                    <td className="border border-slate-300 py-1.5 px-3 font-mono font-semibold">
                      {m.modelNumber}
                    </td>
                    {project.systems.map((s) => (
                      <td key={s.id} className="border border-slate-300 py-1.5 px-3 text-center font-mono">
                        {m.bySystem[s.id] || 0}
                      </td>
                    ))}
                    <td className="border border-slate-300 py-1.5 px-3 text-center font-mono font-bold">
                      {m.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {(outputType === 'pipes' || outputType === 'pipe_calc') &&
            project.systems.map((sys) => (
              <div key={sys.id} className="space-y-2">
                <div className="font-bold text-slate-900">
                  System Number - {sys.systemNumber} ({sys.name}) · Wastage Allowance: {wastagePct}%
                </div>
                <table className="w-full border-collapse border border-slate-400 tabular-nums">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 py-1.5 px-3 text-center">Pipe Dia (mm)</th>
                      <th className="border border-slate-400 py-1.5 px-3 text-right">Liquid Pipe</th>
                      <th className="border border-slate-400 py-1.5 px-3 text-right">Gas Pipe</th>
                      <th className="border border-slate-400 py-1.5 px-3 text-right">Net Qty</th>
                      <th className="border border-slate-400 py-1.5 px-3 text-right">
                        Total w/ {wastagePct}% Wastage
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sys.pipeSizes.map((p) => (
                      <tr key={p.diameterMm}>
                        <td className="border border-slate-300 py-1 px-3 text-center font-mono font-semibold">
                          {p.diameterMm} mm
                        </td>
                        <td className="border border-slate-300 py-1 px-3 text-right font-mono">
                          {formatPipeLength(p.liquidLengthM, project.uom.pipeLength)}
                        </td>
                        <td className="border border-slate-300 py-1 px-3 text-right font-mono">
                          {formatPipeLength(p.gasLengthM, project.uom.pipeLength)}
                        </td>
                        <td className="border border-slate-300 py-1 px-3 text-right font-mono">
                          {formatPipeLength(p.lengthM, project.uom.pipeLength)}
                        </td>
                        <td className="border border-slate-300 py-1 px-3 text-right font-mono font-semibold">
                          {formatPipeLength(p.lengthM * (1 + wastagePct / 100), project.uom.pipeLength)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {outputType === 'limits' &&
            project.systems.map((sys) => {
              const rows: [string, number, number, number][] = [
                ['Elevation between ODU and IDU', sys.pipingLimits.elevationOduHigherMaxM, 50, sys.pipingActuals.elevationOduToIduM],
                ['Elevation between IDUs', sys.pipingLimits.elevationBetweenIdusMaxM, 15, sys.pipingActuals.elevationBetweenIdusM],
                ['Most Largest Piping Length', sys.pipingLimits.mostLargestPipingMaxM, sys.pipingLimits.mostLargestPipingMaxM, sys.pipingActuals.mostLargestPipingM],
                ['Farthest Length between ODU & IDU', sys.pipingLimits.farthestOduToIduMaxM, sys.pipingLimits.farthestOduToIduMaxM, sys.pipingActuals.farthestOduToIduM],
                ['Delta L (1st Branch to Furthest/Nearest IDU)', sys.pipingLimits.deltaLMaxM, sys.pipingLimits.deltaLMaxM, sys.pipingActuals.deltaLM],
                ['Each IDU Piping Length', sys.pipingLimits.eachIduPipingMaxM, sys.pipingLimits.eachIduPipingMaxM, sys.pipingActuals.eachIduPipingM],
                ['Total Piping Length (Sum of Liquid)', sys.pipingLimits.totalPipingMaxM, sys.pipingLimits.totalPipingMaxM, sys.pipingActuals.totalPipingM],
              ];
              return (
                <div key={sys.id} className="space-y-2">
                  <div className="font-bold text-slate-900">
                    System Number - {sys.systemNumber} · Piping Limits ({sys.systemMode})
                  </div>
                  <table className="w-full border-collapse border border-slate-400 tabular-nums">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 py-1.5 px-3 text-left">Item</th>
                        <th className="border border-slate-400 py-1.5 px-3 text-center">Cooling Limit</th>
                        <th className="border border-slate-400 py-1.5 px-3 text-center">Heat Pump Limit</th>
                        <th className="border border-slate-400 py-1.5 px-3 text-center">Actual Length</th>
                        <th className="border border-slate-400 py-1.5 px-3 text-center">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(([item, coolLim, heatLim, act]) => {
                        const activeLim = sys.systemMode === 'Heat Pump' ? heatLim : coolLim;
                        const pass = act <= activeLim;
                        return (
                          <tr key={item}>
                            <td className="border border-slate-300 py-1.5 px-3">{item}</td>
                            <td className="border border-slate-300 py-1.5 px-3 text-center font-mono">
                              {formatPipeLength(coolLim, project.uom.pipeLength)}
                            </td>
                            <td className="border border-slate-300 py-1.5 px-3 text-center font-mono">
                              {formatPipeLength(heatLim, project.uom.pipeLength)}
                            </td>
                            <td className="border border-slate-300 py-1.5 px-3 text-center font-mono font-semibold">
                              {formatPipeLength(act, project.uom.pipeLength)}
                            </td>
                            <td
                              className={`border border-slate-300 py-1.5 px-3 text-center font-mono font-bold ${
                                pass ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {pass ? 'PASS' : 'FAIL'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })}

          {outputType === 'schedule' && (
            <table className="w-full border-collapse border border-slate-400 tabular-nums">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 py-1.5 px-2">S.No</th>
                  <th className="border border-slate-400 py-1.5 px-2 text-left">Category</th>
                  <th className="border border-slate-400 py-1.5 px-2 text-left">Type</th>
                  <th className="border border-slate-400 py-1.5 px-2 text-left">Model</th>
                  <th className="border border-slate-400 py-1.5 px-2 text-right">Capacity</th>
                  <th className="border border-slate-400 py-1.5 px-2">Floor</th>
                  <th className="border border-slate-400 py-1.5 px-2">Room</th>
                  <th className="border border-slate-400 py-1.5 px-2">Sys</th>
                  <th className="border border-slate-400 py-1.5 px-2">Req</th>
                  <th className="border border-slate-400 py-1.5 px-2">Sel</th>
                  <th className="border border-slate-400 py-1.5 px-2">Ver</th>
                  <th className="border border-slate-400 py-1.5 px-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {summary.scheduleRows.map((r) => (
                  <tr key={r.rowKey}>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono">{r.serialNumber}</td>
                    <td className="border border-slate-300 py-1 px-2">{CATEGORY_LABELS[r.category]}</td>
                    <td className="border border-slate-300 py-1 px-2">{r.type}</td>
                    <td className="border border-slate-300 py-1 px-2 font-mono font-semibold">{r.modelNumber}</td>
                    <td className="border border-slate-300 py-1 px-2 text-right font-mono">
                      {formatCapacity(r.capacityKw, project.uom.capacity)}
                    </td>
                    <td className="border border-slate-300 py-1 px-2">{r.floor}</td>
                    <td className="border border-slate-300 py-1 px-2">{r.room}</td>
                    <td className="border border-slate-300 py-1 px-2 text-center">S{r.systemNumber}</td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono">{r.requiredQty}</td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono">{r.selectedQty}</td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono">{r.verifiedQty}</td>
                    <td className="border border-slate-300 py-1 px-2 text-center font-mono font-semibold">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {outputType === 'capacity' && (
            <table className="w-full border-collapse border border-slate-400 tabular-nums">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 py-2 px-3 text-left">System</th>
                  <th className="border border-slate-400 py-2 px-3 text-center">IDUs / ODUs</th>
                  <th className="border border-slate-400 py-2 px-3 text-right">ODU HP</th>
                  <th className="border border-slate-400 py-2 px-3 text-right">IDU Load</th>
                  <th className="border border-slate-400 py-2 px-3 text-right">ODU Capacity</th>
                  <th className="border border-slate-400 py-2 px-3 text-right">Diversity</th>
                  <th className="border border-slate-400 py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {summary.systemCapacities.map((sc) => (
                  <tr key={sc.systemId}>
                    <td className="border border-slate-300 py-1.5 px-3 font-medium">
                      System {sc.systemNumber} — {sc.systemName}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-3 text-center font-mono">
                      {sc.indoorCount} / {sc.outdoorCount}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-3 text-right font-mono">{sc.totalOutdoorHp} HP</td>
                    <td className="border border-slate-300 py-1.5 px-3 text-right font-mono">
                      {formatCapacity(sc.totalIndoorCapacityKw, project.uom.capacity)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-3 text-right font-mono">
                      {formatCapacity(sc.totalOutdoorCapacityKw, project.uom.capacity)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-3 text-right font-mono font-semibold">
                      {sc.connectedRatioPct.toFixed(1)}%
                    </td>
                    <td className="border border-slate-300 py-1.5 px-3 text-center font-mono font-bold">
                      {sc.capacityStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {outputType === 'verification' && (
            <table className="w-full border-collapse border border-slate-400">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 py-2 px-3 text-left">Engineering Gate</th>
                  <th className="border border-slate-400 py-2 px-3 text-center">Status</th>
                  <th className="border border-slate-400 py-2 px-3 text-left">Summary</th>
                  <th className="border border-slate-400 py-2 px-3 text-left">Details</th>
                </tr>
              </thead>
              <tbody>
                {summary.engineeringChecks.map((c) => (
                  <tr key={c.id}>
                    <td className="border border-slate-300 py-1.5 px-3 font-semibold">{c.title}</td>
                    <td
                      className={`border border-slate-300 py-1.5 px-3 text-center font-mono font-bold ${
                        c.status === 'PASS' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {c.status}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-3">{c.summary}</td>
                    <td className="border border-slate-300 py-1.5 px-3 text-slate-600">{c.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSingleExport}
              className="px-4 py-1.5 bg-[#0052A5] hover:bg-[#004185] text-white text-xs font-medium rounded inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {outputType === 'sld' ? 'Download Diagram PNG' : 'Export Section PDF'}
            </button>
            {outputType === 'sld' && (
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-1.5 border border-[#0B2C52] text-[#0B2C52] hover:bg-slate-100 text-xs font-medium rounded inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Drawing
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 text-white text-xs font-medium rounded"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

/* 4. Download & Export Hub Modal (All 8 Formats + Single-Section PDF Selector) */
export const FinalQuantitySummaryModal: React.FC<{
  project: VrfProject;
  summary: VerificationSummary;
  selectedSystemId: string;
  onRecordExport?: (fileName: string, fileType: string, byteSize: number) => void;
  onClose: () => void;
}> = ({ project, summary, selectedSystemId, onRecordExport, onClose }) => {
  const [singleSection, setSingleSection] = useState<
    'head' | 'equipments' | 'pipes' | 'pipe_calc' | 'limits' | 'schedule' | 'capacity' | 'verification'
  >('head');
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const track = (fileName: string, fileType: string, byteSize: number) => {
    setExportStatus(`Downloaded ${fileName} (${Math.max(1, Math.round(byteSize / 1024))} KB)`);
    onRecordExport?.(fileName, fileType, byteSize);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-3xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0B2C52] text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Engineering Export &amp; Deliverable Hub</h3>
            <p className="text-xs text-slate-200 mt-0.5">{project.details.projectName}</p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {!summary.allChecksPassed && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900">
              <strong>Engineering Notice:</strong> {summary.issues.length} unresolved verification issue(s) remain. You can export the current snapshot now, or resolve remaining issues first for 100% compliance.
            </div>
          )}

          {exportStatus && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{exportStatus}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            {[
              ['Required Equipment', summary.totalRequiredQty],
              ['Selected Equipment', summary.totalSelectedQty],
              ['Placed in Drawings', summary.totalPlacedQty],
              ['Verified Quantity', summary.totalVerifiedQty],
              ['Quantity Accuracy', `${summary.quantityAccuracyPct.toFixed(1)}%`],
              ['Engineering Gates', `${summary.engineeringChecks.filter((c) => c.status === 'PASS').length}/9 PASS`],
              ['Pipe Segments', project.pipes.length],
              ['Compliance', summary.overallCompliance],
            ].map(([label, val]) => (
              <div key={String(label)} className="border border-slate-200 rounded p-2.5 bg-slate-50/70">
                <div className="text-[11px] text-slate-500">{label}</div>
                <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">{val}</div>
              </div>
            ))}
          </div>

          <div className="border border-slate-200 rounded p-4 space-y-3">
            <div className="text-xs font-bold text-[#0B2C52]">1. PDF Engineering Reports</div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = exportProjectToPdf(project, summary);
                  track(res.fileName, 'PDF_COMPLETE', res.byteSize);
                }}
                className="px-3.5 py-2 text-xs font-medium bg-[#0052A5] hover:bg-[#004185] text-white rounded inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                Complete Project PDF Report
              </button>

              <div className="flex items-center gap-1.5">
                <select
                  value={singleSection}
                  onChange={(e) => setSingleSection(e.target.value as typeof singleSection)}
                  className="border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="head">Head Page</option>
                  <option value="equipments">Procurement List — Equipment</option>
                  <option value="pipes">Procurement List — Pipes</option>
                  <option value="pipe_calc">Refrigerant Pipe Calculation</option>
                  <option value="limits">Piping Limits Report</option>
                  <option value="schedule">Equipment Schedule</option>
                  <option value="capacity">Capacity &amp; Diversity</option>
                  <option value="verification">Verification Report</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const res = exportProjectToPdf(project, summary, singleSection);
                    track(res.fileName, `PDF_${singleSection.toUpperCase()}`, res.byteSize);
                  }}
                  className="px-3 py-1.5 text-xs font-medium border border-[#0052A5] text-[#0052A5] hover:bg-blue-50 rounded"
                >
                  Export Individual PDF
                </button>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded p-4 space-y-3">
            <div className="text-xs font-bold text-[#0B2C52]">
              2. CAD Drawings, Excel BoQ &amp; Project Backup
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              <button
                type="button"
                onClick={async () => {
                  const res = await exportDrawingPng(project, selectedSystemId);
                  track(res.fileName, 'PNG', res.byteSize);
                }}
                className="px-3 py-2 border border-slate-300 hover:bg-slate-50 rounded text-left inline-flex items-center gap-2 font-medium text-slate-800"
              >
                <FileImage className="w-4 h-4 text-[#0052A5]" />
                SLD Drawing Image (.png)
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = exportDrawingSvg(project, selectedSystemId);
                  track(res.fileName, 'SVG', res.byteSize);
                }}
                className="px-3 py-2 border border-slate-300 hover:bg-slate-50 rounded text-left inline-flex items-center gap-2 font-medium text-slate-800"
              >
                <FileCode className="w-4 h-4 text-[#0052A5]" />
                Vector SLD Diagram (.svg)
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = exportDrawingDxf(project, selectedSystemId);
                  track(res.fileName, 'DXF', res.byteSize);
                }}
                className="px-3 py-2 border border-slate-300 hover:bg-slate-50 rounded text-left inline-flex items-center gap-2 font-medium text-slate-800"
              >
                <Layers className="w-4 h-4 text-[#0B2C52]" />
                AutoCAD Drawing (.dxf)
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = exportEquipmentExcel(project, summary);
                  track(res.fileName, 'XLSX_EQUIPMENT', res.byteSize);
                }}
                className="px-3 py-2 border border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 rounded text-left inline-flex items-center gap-2 font-medium text-emerald-900"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                Equipment &amp; Schedule (.xlsx)
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = exportPipeExcel(project);
                  track(res.fileName, 'XLSX_PIPES', res.byteSize);
                }}
                className="px-3 py-2 border border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 rounded text-left inline-flex items-center gap-2 font-medium text-emerald-900"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                Pipes w/ {project.drawingSettings.pipeWastagePct}% Wastage (.xlsx)
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = exportProjectJsonBackup(project);
                  track(res.fileName, 'JSON_BACKUP', res.byteSize);
                }}
                className="px-3 py-2 border border-slate-300 hover:bg-slate-50 rounded text-left inline-flex items-center gap-2 font-medium text-slate-800"
              >
                <Download className="w-4 h-4 text-slate-700" />
                Full Project Backup (.json)
              </button>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

/* 5. Cloud SQL Projects Manager Modal (Open / Duplicate / Delete / Templates) */
export const CloudProjectsModal: React.FC<{
  isSignedIn: boolean;
  savedProjects: SavedProjectMeta[];
  loading: boolean;
  currentProjectId: string;
  onSignIn: () => void;
  onOpenCloudProject: (projectKey: string) => void;
  onDuplicateCloudProject: (projectKey: string) => void;
  onDeleteCloudProject: (projectKey: string) => void;
  onLoadTemplate: (kind: 'blank' | 'verified' | 'audit') => void;
  onClose: () => void;
}> = ({
  isSignedIn,
  savedProjects,
  loading,
  currentProjectId,
  onSignIn,
  onOpenCloudProject,
  onDuplicateCloudProject,
  onDeleteCloudProject,
  onLoadTemplate,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4" />
            <h3 className="text-sm font-semibold">Open or Manage VRF Projects</h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          <div>
            <div className="font-semibold text-slate-800 mb-2">Start from Workspace Template</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onLoadTemplate('blank');
                  onClose();
                }}
                className="p-3 border border-slate-200 rounded hover:border-[#0052A5] hover:bg-blue-50/40 text-left"
              >
                <div className="font-semibold text-slate-900">Blank Manual SLD Project</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Empty CAD canvas for manual ODU, Refnet, IDU &amp; piping design
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadTemplate('verified');
                  onClose();
                }}
                className="p-3 border border-slate-200 rounded hover:border-[#0052A5] hover:bg-blue-50/40 text-left"
              >
                <div className="font-semibold text-slate-900">100% Verified Reference</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  40 HP Corporate Tower (13 IDUs, 13 Refnets, all 9 gates PASS)
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadTemplate('audit');
                  onClose();
                }}
                className="p-3 border border-slate-200 rounded hover:border-[#0052A5] hover:bg-blue-50/40 text-left"
              >
                <div className="font-semibold text-slate-900">Audit Sample (Discrepancies)</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Includes Missing, Extra, Unconnected &amp; Duplicate ID test cases
                </div>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-slate-800">Saved Cloud Workspace Projects</span>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-3 py-1 bg-[#0052A5] text-white rounded font-medium hover:bg-[#004185]"
                >
                  Sign In with Google to Sync Projects
                </button>
              )}
            </div>

            {!isSignedIn ? (
              <div className="p-4 border border-dashed border-slate-300 rounded text-slate-600 bg-slate-50">
                Sign in with your Google account in the top bar to save, open, duplicate, or manage your engineering projects across sessions.
              </div>
            ) : loading ? (
              <div className="p-4 text-slate-500">Loading saved projects...</div>
            ) : savedProjects.length === 0 ? (
              <div className="p-4 border border-dashed border-slate-300 rounded text-slate-500">
                No saved projects found for your account yet. Click <strong>File Menu → Save</strong> to persist your current project.
              </div>
            ) : (
              <div className="border border-slate-200 rounded overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3">Project Name</th>
                      <th className="py-2 px-3">Mode</th>
                      <th className="py-2 px-3 text-right">Sys / Eq / Pipes</th>
                      <th className="py-2 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {savedProjects.map((p) => (
                      <tr
                        key={p.projectKey}
                        className={p.projectKey === currentProjectId ? 'bg-blue-50/50' : ''}
                      >
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-900">{p.projectName}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.projectNumber || p.projectKey} · {p.projectDate}
                          </div>
                        </td>
                        <td className="py-2 px-3">{p.systemMode}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          {p.systemCount} / {p.equipmentCount} / {p.pipeCount}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onOpenCloudProject(p.projectKey);
                                onClose();
                              }}
                              className="px-2.5 py-1 bg-[#0052A5] text-white rounded text-[11px] font-medium"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateCloudProject(p.projectKey)}
                              title="Duplicate project"
                              className="p-1 border border-slate-200 rounded hover:bg-slate-100 text-slate-700"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCloudProject(p.projectKey)}
                              title="Delete project"
                              className="p-1 border border-red-200 rounded hover:bg-red-50 text-red-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 text-white text-xs font-medium rounded"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

/* 6. Utilities: Equipment Library Modal (Separate ODU/IDU/REFNET/OTHER + Edit/Delete + Excel/CSV Import) */
const TYPE_OPTIONS_BY_CATEGORY: Record<EquipmentCategory, EquipmentType[]> = {
  INDOOR_UNIT: [
    '1-Way Cassette',
    '2-Way Cassette',
    'Compact',
    '4-Way Cassette',
    'Concealed Ductable',
    'Ductable',
    'DFM',
    'Fresh Air Unit',
    'HRV',
    'VSD',
    'VFM',
    'AHU',
    'High Wall',
    'Floor/Ceiling',
    'Vertical',
    'Wall Mounted',
    'Ceiling Suspended',
    'Floor Standing',
  ],
  OUTDOOR_UNIT: ['Individual Outdoor Unit', 'Modular Outdoor Combination'],
  REFRIGERANT_ACCESSORY: [
    'Refnet Joint',
    'Y Branch',
    'Branch Joint',
    'Header',
    'Manufacturer Accessory',
  ],
  OTHER_EQUIPMENT: [
    'Wired Controller',
    'Central Controller',
    'DLT',
    'Communication Accessory',
    'Drain Accessory',
    'Electrical Accessory',
  ],
};

function parseImportedCategory(raw: unknown): EquipmentCategory {
  const s = String(raw || '').trim().toUpperCase();
  if (s.includes('OUTDOOR') || s === 'ODU') return 'OUTDOOR_UNIT';
  if (s.includes('REFNET') || s.includes('BRANCH') || s.includes('REFRIGERANT') || s === 'HEADER') {
    return 'REFRIGERANT_ACCESSORY';
  }
  if (s.includes('OTHER') || s.includes('CTRL') || s.includes('CONTROL') || s.includes('DRAIN') || s.includes('ELEC')) {
    return 'OTHER_EQUIPMENT';
  }
  return 'INDOOR_UNIT';
}

export const EquipmentLibraryModal: React.FC<{
  catalog: CatalogItem[];
  onSaveModel: (item: CatalogItem) => Promise<void>;
  onDeleteModel: (modelNumber: string) => Promise<void>;
  onImportModels: (items: CatalogItem[]) => Promise<void>;
  onClose: () => void;
}> = ({ catalog, onSaveModel, onDeleteModel, onImportModels, onClose }) => {
  const [catFilter, setCatFilter] = useState<'ALL' | EquipmentCategory>('ALL');
  const [dischargeListTab, setDischargeListTab] = useState<'ALL' | 'TOP' | 'SIDE'>('ALL');
  const [oduSubFilter, setOduSubFilter] = useState<'ALL' | 'TOP' | 'SIDE' | 'MODULAR'>('ALL');
  const [search, setSearch] = useState('');
  const [editingOriginalModel, setEditingOriginalModel] = useState<string | null>(null);

  const [modelNumber, setModelNumber] = useState('');
  const [category, setCategory] = useState<EquipmentCategory>('INDOOR_UNIT');
  const [type, setType] = useState<EquipmentType>('4-Way Cassette');
  const [dischargeType, setDischargeType] = useState<'Top Discharge' | 'Side Discharge'>('Top Discharge');
  const [dischargeCompatibility, setDischargeCompatibility] = useState<'Top Discharge' | 'Side Discharge' | 'Both'>('Both');
  const [manufacturer, setManufacturer] = useState('Blue Star');
  const [capacityKw, setCapacityKw] = useState(7.1);
  const [heatingCapacityKw, setHeatingCapacityKw] = useState(8.0);
  const [hp, setHp] = useState(0);
  const [nominalPipeLiquidMm, setNominalPipeLiquidMm] = useState<string>('9.5');
  const [nominalPipeGasMm, setNominalPipeGasMm] = useState<string>('15.9');
  const [supportedCapacityMinKw, setSupportedCapacityMinKw] = useState<string>('');
  const [supportedCapacityMaxKw, setSupportedCapacityMaxKw] = useState<string>('');
  const [dimensionsMm, setDimensionsMm] = useState<string>('');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [refrigerantType, setRefrigerantType] = useState('R410A');
  const [electricalSpec, setElectricalSpec] = useState('230V / 1Ph / 50Hz');
  const [compatibleAccessories, setCompatibleAccessories] = useState('');
  const [description, setDescription] = useState('');

  const [saving, setSaving] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingOriginalModel(null);
    setModelNumber('');
    setCategory('INDOOR_UNIT');
    setType('4-Way Cassette');
    setDischargeType('Top Discharge');
    setDischargeCompatibility('Both');
    setManufacturer('Blue Star');
    setCapacityKw(7.1);
    setHeatingCapacityKw(8.0);
    setHp(0);
    setNominalPipeLiquidMm('9.5');
    setNominalPipeGasMm('15.9');
    setSupportedCapacityMinKw('');
    setSupportedCapacityMaxKw('');
    setDimensionsMm('');
    setImageDataUrl('');
    setRefrigerantType('R410A');
    setElectricalSpec('230V / 1Ph / 50Hz');
    setCompatibleAccessories('');
    setDescription('');
  };

  const loadForEdit = (item: CatalogItem) => {
    setEditingOriginalModel(item.modelNumber);
    setModelNumber(item.modelNumber);
    setCategory(item.category);
    setType(item.type);
    setDischargeType(item.dischargeType || 'Top Discharge');
    setDischargeCompatibility(
      item.dischargeCompatibility ||
        (item.category === 'OUTDOOR_UNIT' ? item.dischargeType || 'Top Discharge' : 'Both')
    );
    setManufacturer(item.manufacturer || 'Blue Star');
    setCapacityKw(item.capacityKw);
    setHeatingCapacityKw(item.heatingCapacityKw);
    setHp(item.hp ?? 0);
    setNominalPipeLiquidMm(item.nominalPipeLiquidMm ? String(item.nominalPipeLiquidMm) : '');
    setNominalPipeGasMm(item.nominalPipeGasMm ? String(item.nominalPipeGasMm) : '');
    setSupportedCapacityMinKw(
      item.supportedCapacityMinKw !== undefined ? String(item.supportedCapacityMinKw) : ''
    );
    setSupportedCapacityMaxKw(
      item.supportedCapacityMaxKw !== undefined ? String(item.supportedCapacityMaxKw) : ''
    );
    setDimensionsMm(item.dimensionsMm || '');
    setImageDataUrl(item.imageDataUrl || '');
    setRefrigerantType(item.refrigerantType || 'R410A');
    setElectricalSpec(item.electricalSpec || '');
    setCompatibleAccessories(item.compatibleAccessories || '');
    setDescription(item.description || '');
  };

  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      setImportError('Please upload a PNG, JPG, WEBP, or GIF product image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 200;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/png');
          setImageDataUrl(dataUrl);
          setImportError(null);
        }
      };
      img.onerror = () => setImportError('Unable to decode selected image file.');
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const counts = useMemo(() => {
    return {
      ALL: catalog.length,
      OUTDOOR_UNIT: catalog.filter((c) => c.category === 'OUTDOOR_UNIT').length,
      INDOOR_UNIT: catalog.filter((c) => c.category === 'INDOOR_UNIT').length,
      REFRIGERANT_ACCESSORY: catalog.filter((c) => c.category === 'REFRIGERANT_ACCESSORY').length,
      OTHER_EQUIPMENT: catalog.filter((c) => c.category === 'OTHER_EQUIPMENT').length,
      TOP_LIST: catalog.filter((c) => (c.dischargeCompatibility || c.dischargeType) !== 'Side Discharge').length,
      SIDE_LIST: catalog.filter((c) => (c.dischargeCompatibility || c.dischargeType) !== 'Top Discharge').length,
    };
  }, [catalog]);

  const filtered = useMemo(() => {
    return catalog.filter((item) => {
      const itemCompat = item.dischargeCompatibility || item.dischargeType || 'Both';
      if (dischargeListTab === 'TOP' && itemCompat === 'Side Discharge') return false;
      if (dischargeListTab === 'SIDE' && itemCompat === 'Top Discharge') return false;
      if (catFilter !== 'ALL' && item.category !== catFilter) return false;
      if (catFilter === 'OUTDOOR_UNIT' && oduSubFilter !== 'ALL') {
        if (oduSubFilter === 'TOP' && itemCompat === 'Side Discharge') return false;
        if (oduSubFilter === 'SIDE' && itemCompat !== 'Side Discharge') return false;
        if (oduSubFilter === 'MODULAR' && item.type !== 'Modular Outdoor Combination') return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.modelNumber.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.dimensionsMm || '').toLowerCase().includes(q) ||
          (item.compatibleAccessories || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, dischargeListTab, catFilter, oduSubFilter, search]);

  const handleCategoryChange = (nextCat: EquipmentCategory) => {
    setCategory(nextCat);
    const validTypes = TYPE_OPTIONS_BY_CATEGORY[nextCat];
    if (!validTypes.includes(type)) {
      setType(validTypes[0]);
    }
    if (nextCat === 'OUTDOOR_UNIT') {
      setElectricalSpec('415V / 3Ph / 50Hz');
      setDischargeCompatibility(dischargeType);
      if (hp <= 0) setHp(10);
    } else if (nextCat === 'INDOOR_UNIT') {
      setElectricalSpec('230V / 1Ph / 50Hz');
      setDischargeCompatibility('Both');
    } else if (nextCat === 'REFRIGERANT_ACCESSORY') {
      setElectricalSpec('Passive Copper Y-Joint');
      setCapacityKw(0);
      setHeatingCapacityKw(0);
      setDischargeCompatibility('Both');
    } else {
      setDischargeCompatibility('Both');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanModel = modelNumber.trim().toUpperCase();
    if (!cleanModel) return;
    setSaving(true);
    setImportError(null);
    try {
      const resolvedCompat =
        category === 'OUTDOOR_UNIT' ? dischargeType : dischargeCompatibility;
      const nextItem: CatalogItem = {
        modelNumber: cleanModel,
        category,
        type,
        manufacturer: manufacturer.trim() || 'Blue Star',
        shortLabel: cleanModel,
        dischargeType: category === 'OUTDOOR_UNIT' ? dischargeType : undefined,
        dischargeCompatibility: resolvedCompat,
        dimensionsMm: dimensionsMm.trim() || undefined,
        imageDataUrl: imageDataUrl || undefined,
        capacityKw: Number(capacityKw) || 0,
        heatingCapacityKw: Number(heatingCapacityKw) || 0,
        hp: category === 'OUTDOOR_UNIT' ? Number(hp) || 10 : undefined,
        nominalPipeLiquidMm: nominalPipeLiquidMm ? Number(nominalPipeLiquidMm) || undefined : undefined,
        nominalPipeGasMm: nominalPipeGasMm ? Number(nominalPipeGasMm) || undefined : undefined,
        supportedCapacityMinKw:
          category === 'REFRIGERANT_ACCESSORY' && supportedCapacityMinKw !== ''
            ? Number(supportedCapacityMinKw)
            : undefined,
        supportedCapacityMaxKw:
          category === 'REFRIGERANT_ACCESSORY' && supportedCapacityMaxKw !== ''
            ? Number(supportedCapacityMaxKw)
            : undefined,
        refrigerantType: refrigerantType.trim() || 'R410A',
        electricalSpec: electricalSpec.trim() || '230V / 1Ph / 50Hz',
        compatibleAccessories: compatibleAccessories.trim() || undefined,
        approved: true,
        isCustom: true,
        description: description.trim() || `${manufacturer.trim() || 'Blue Star'} ${type}`,
      };
      if (editingOriginalModel && editingOriginalModel !== cleanModel) {
        await onDeleteModel(editingOriginalModel);
      }
      await onSaveModel(nextItem);
      setImportStatus(
        editingOriginalModel ? `Updated model ${cleanModel}.` : `Saved model ${cleanModel}.`
      );
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadImportTemplate = () => {
    const headers = [
      'modelNumber',
      'category',
      'type',
      'dischargeType',
      'manufacturer',
      'hp',
      'capacityKw',
      'heatingCapacityKw',
      'nominalPipeLiquidMm',
      'nominalPipeGasMm',
      'supportedCapacityMinKw',
      'supportedCapacityMaxKw',
      'dimensionsMm',
      'refrigerantType',
      'electricalSpec',
      'compatibleAccessories',
      'description',
    ];
    const sampleRows = [
      [
        'EXAMPLE-ODU-01',
        'OUTDOOR_UNIT',
        'Individual Outdoor Unit',
        'Side Discharge',
        'Blue Star',
        '10',
        '28.0',
        '31.0',
        '9.5',
        '22.2',
        '',
        '',
        '900 x 340 x 1430',
        'R410A',
        '415V / 3Ph / 50Hz',
        'BVRJ-8-19-I',
        'Side Discharge VRF ODU (replace with verified datasheet model)',
      ],
      [
        'EXAMPLE-IDU-01',
        'INDOOR_UNIT',
        '4-Way Cassette',
        '',
        'Blue Star',
        '',
        '7.1',
        '8.0',
        '9.5',
        '15.9',
        '',
        '',
        '840 x 840 x 240',
        'R410A',
        '230V / 1Ph / 50Hz',
        'Wired Controller',
        'Standard 4-Way Cassette IDU',
      ],
    ];
    const csv = [headers.join(','), ...sampleRows.map((r) => r.map((v) => `"${v}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'blue_star_vrf_catalog_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportStatus(null);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        setImportError('No worksheet found in uploaded file.');
        return;
      }
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], {
        defval: '',
      });
      if (!rows.length) {
        setImportError('Uploaded file contains no rows.');
        return;
      }

      const parsedItems: CatalogItem[] = [];
      for (const row of rows) {
        const getField = (...keys: string[]) => {
          for (const k of keys) {
            const matchKey = Object.keys(row).find(
              (rk) => rk.trim().toLowerCase() === k.toLowerCase()
            );
            if (matchKey !== undefined && String(row[matchKey]).trim() !== '') {
              return row[matchKey];
            }
          }
          return undefined;
        };

        const rawModel = String(
          getField('modelNumber', 'model', 'Model Number', 'Model No', 'Model') || ''
        )
          .trim()
          .toUpperCase();
        if (!rawModel) continue;

        const cat = parseImportedCategory(getField('category', 'Category'));
        const rawType = String(getField('type', 'Type', 'Equipment Type') || '').trim();
        const validTypes = TYPE_OPTIONS_BY_CATEGORY[cat];
        const resolvedType = (validTypes.find(
          (t) => t.toLowerCase() === rawType.toLowerCase()
        ) || (rawType as EquipmentType) || validTypes[0]) as EquipmentType;

        const rawDischarge = String(getField('dischargeType', 'Discharge Type', 'dischargeCompatibility') || '').trim();
        const resolvedDischarge =
          cat === 'OUTDOOR_UNIT'
            ? rawDischarge.toLowerCase().includes('side')
              ? 'Side Discharge'
              : 'Top Discharge'
            : undefined;
        const resolvedCompat: 'Top Discharge' | 'Side Discharge' | 'Both' =
          resolvedDischarge ||
          (rawDischarge.toLowerCase().includes('side')
            ? 'Side Discharge'
            : rawDischarge.toLowerCase().includes('top')
            ? 'Top Discharge'
            : 'Both');

        parsedItems.push({
          modelNumber: rawModel,
          category: cat,
          type: resolvedType,
          manufacturer: String(getField('manufacturer', 'Manufacturer') || 'Blue Star').trim(),
          shortLabel: rawModel,
          dischargeType: resolvedDischarge,
          dischargeCompatibility: resolvedCompat,
          dimensionsMm: String(getField('dimensionsMm', 'Dimensions', 'Dimensions (mm)') || '').trim() || undefined,
          capacityKw: Number(getField('capacityKw', 'Cool kW', 'Cooling kW', 'Capacity kW')) || 0,
          heatingCapacityKw:
            Number(getField('heatingCapacityKw', 'Heat kW', 'Heating kW')) || 0,
          hp:
            cat === 'OUTDOOR_UNIT'
              ? Number(getField('hp', 'HP', 'ODU HP')) || undefined
              : undefined,
          nominalPipeLiquidMm:
            Number(getField('nominalPipeLiquidMm', 'Liquid mm', 'Liquid Dia')) || undefined,
          nominalPipeGasMm:
            Number(getField('nominalPipeGasMm', 'Gas mm', 'Gas Dia')) || undefined,
          supportedCapacityMinKw:
            getField('supportedCapacityMinKw', 'Min kW') !== undefined
              ? Number(getField('supportedCapacityMinKw', 'Min kW'))
              : undefined,
          supportedCapacityMaxKw:
            getField('supportedCapacityMaxKw', 'Max kW') !== undefined
              ? Number(getField('supportedCapacityMaxKw', 'Max kW'))
              : undefined,
          refrigerantType: String(getField('refrigerantType', 'Refrigerant') || 'R410A').trim(),
          electricalSpec: String(
            getField('electricalSpec', 'Electrical', 'Power') ||
              (cat === 'OUTDOOR_UNIT' ? '415V / 3Ph / 50Hz' : '230V / 1Ph / 50Hz')
          ).trim(),
          compatibleAccessories:
            String(getField('compatibleAccessories', 'Accessories') || '').trim() || undefined,
          approved: true,
          isCustom: true,
          description: String(
            getField('description', 'Description') || `Imported ${resolvedType} (${rawModel})`
          ).trim(),
        });
      }

      if (parsedItems.length === 0) {
        setImportError(
          'No valid rows with a Model Number column were found. Download the CSV template to check column names.'
        );
        return;
      }

      await onImportModels(parsedItems);
      setImportStatus(`Imported ${parsedItems.length} verified model(s) from ${file.name}.`);
    } catch {
      setImportError('Could not read Excel or CSV file. Please verify the file format.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">
              Product Database — Blue Star VRF Equipment Catalog
            </h3>
            <p className="text-[11px] text-blue-100">
              Separate category lists, Top Discharge &amp; Side Discharge product lists, specifications, dimensions &amp; product images.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadImportTemplate}
              className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded text-[11px] inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              CSV Template
            </button>
            <label className="px-2.5 py-1 bg-[#0052A5] hover:bg-[#004185] text-white rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Import Excel / CSV
              <input
                type="file"
                accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
            <button type="button" onClick={onClose} className="text-white/80 hover:text-white ml-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {importStatus && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-emerald-800 font-medium">
              {importStatus}
            </div>
          )}
          {importError && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 font-medium">
              {importError}
            </div>
          )}

          {/* Add / Edit Model Form */}
          <form
            onSubmit={handleSave}
            className="border border-slate-200 rounded-md p-3.5 bg-slate-50 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#0B2C52]">
                {editingOriginalModel
                  ? `Editing Model: ${editingOriginalModel}`
                  : 'Add New Verified Equipment Model'}
              </span>
              {editingOriginalModel && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Model Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. IVRFB-10SC"
                  value={modelNumber}
                  onChange={(e) => setModelNumber(e.target.value)}
                  className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as EquipmentCategory)}
                  className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                >
                  <option value="INDOOR_UNIT">Indoor Unit (IDU)</option>
                  <option value="OUTDOOR_UNIT">Outdoor Unit (ODU)</option>
                  <option value="REFRIGERANT_ACCESSORY">Refnet / Branch</option>
                  <option value="OTHER_EQUIPMENT">Other / Sensor / Ctrl</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Product Category / Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as EquipmentType)}
                  className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                >
                  {TYPE_OPTIONS_BY_CATEGORY[category].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              {category === 'OUTDOOR_UNIT' ? (
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Discharge List</label>
                  <select
                    value={dischargeType}
                    onChange={(e) => {
                      const val = e.target.value as 'Top Discharge' | 'Side Discharge';
                      setDischargeType(val);
                      setDischargeCompatibility(val);
                    }}
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                  >
                    <option value="Top Discharge">Top Discharge</option>
                    <option value="Side Discharge">Side Discharge</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Discharge Compatibility</label>
                  <select
                    value={dischargeCompatibility}
                    onChange={(e) =>
                      setDischargeCompatibility(
                        e.target.value as 'Top Discharge' | 'Side Discharge' | 'Both'
                      )
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                  >
                    <option value="Both">Both (Top &amp; Side)</option>
                    <option value="Top Discharge">Top Discharge Only</option>
                    <option value="Side Discharge">Side Discharge Only</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Cool Cap. (kW)</label>
                <input
                  type="number"
                  step="0.1"
                  value={capacityKw}
                  onChange={(e) => setCapacityKw(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  {category === 'OUTDOOR_UNIT' ? 'ODU HP' : 'Heat Cap. (kW)'}
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={category === 'OUTDOOR_UNIT' ? hp : heatingCapacityKw}
                  onChange={(e) =>
                    category === 'OUTDOOR_UNIT'
                      ? setHp(Number(e.target.value))
                      : setHeatingCapacityKw(Number(e.target.value))
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Liq / Gas Pipe (mm)</label>
                <div className="grid grid-cols-2 gap-1">
                  <input
                    type="number"
                    step="0.1"
                    placeholder="9.5"
                    value={nominalPipeLiquidMm}
                    onChange={(e) => setNominalPipeLiquidMm(e.target.value)}
                    className="w-full border border-slate-200 rounded px-1.5 py-1 bg-white font-mono"
                  />
                  <input
                    type="number"
                    step="0.1"
                    placeholder="15.9"
                    value={nominalPipeGasMm}
                    onChange={(e) => setNominalPipeGasMm(e.target.value)}
                    className="w-full border border-slate-200 rounded px-1.5 py-1 bg-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Dimensions (mm)</label>
                <input
                  type="text"
                  placeholder="W x D x H mm"
                  value={dimensionsMm}
                  onChange={(e) => setDimensionsMm(e.target.value)}
                  className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                />
              </div>
              {category === 'REFRIGERANT_ACCESSORY' ? (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Min Load (kW)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={supportedCapacityMinKw}
                      onChange={(e) => setSupportedCapacityMinKw(e.target.value)}
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Max Load (kW)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={supportedCapacityMaxKw}
                      onChange={(e) => setSupportedCapacityMaxKw(e.target.value)}
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Electrical Spec</label>
                    <input
                      type="text"
                      value={electricalSpec}
                      onChange={(e) => setElectricalSpec(e.target.value)}
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Description / Spec</label>
                    <input
                      type="text"
                      placeholder="Technical specification"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                </>
              )}
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Product Image</label>
                <div className="flex items-center gap-1.5">
                  <label className="flex-1 px-2 py-1 border border-slate-300 bg-white hover:bg-slate-100 rounded text-[11px] text-center cursor-pointer truncate">
                    {imageDataUrl ? 'Change Img' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleProductImageUpload}
                      className="hidden"
                    />
                  </label>
                  {imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setImageDataUrl('')}
                      title="Remove product image"
                      className="px-1.5 py-1 border border-red-200 text-red-600 rounded text-[11px]"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="px-3 py-1.5 bg-[#0052A5] hover:bg-[#004185] text-white rounded font-medium inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {saving
                  ? 'Saving...'
                  : editingOriginalModel
                  ? 'Update Model'
                  : 'Add Model'}
              </button>
            </div>
          </form>

          {/* Top Discharge / Side Discharge Product List Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100/80 border border-slate-200 rounded px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[#0B2C52] mr-1">Discharge Product List:</span>
              {(
                [
                  ['ALL', `All Products (${counts.ALL})`],
                  ['TOP', `Top Discharge Products (${counts.TOP_LIST})`],
                  ['SIDE', `Side Discharge Products (${counts.SIDE_LIST})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDischargeListTab(k)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                    dischargeListTab === k
                      ? 'bg-[#0052A5] text-white border-[#0052A5]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Search model, type, dimensions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border border-slate-200 rounded px-2.5 py-1.5 w-60 bg-white"
            />
          </div>

          {/* Category Tabs (ODU, IDU, Refnet, Other) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['ALL', `All Categories (${counts.ALL})`],
                  ['OUTDOOR_UNIT', `Outdoor Units (${counts.OUTDOOR_UNIT})`],
                  ['INDOOR_UNIT', `Indoor Units (${counts.INDOOR_UNIT})`],
                  ['REFRIGERANT_ACCESSORY', `Refnets / Branches (${counts.REFRIGERANT_ACCESSORY})`],
                  ['OTHER_EQUIPMENT', `Other / DLT / Ctrl (${counts.OTHER_EQUIPMENT})`],
                ] as const
              ).map(([c, label]) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                    catFilter === c
                      ? 'bg-[#0B2C52] text-white border-[#0B2C52]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {catFilter === 'OUTDOOR_UNIT' && (
            <div className="flex flex-wrap items-center gap-1.5 bg-blue-50/60 border border-blue-200 rounded px-3 py-1.5 text-[11px]">
              <span className="font-semibold text-[#0B2C52] mr-1">ODU Sub-View:</span>
              {(
                [
                  ['ALL', 'All ODUs'],
                  ['TOP', 'Top Discharge'],
                  ['SIDE', 'Side Discharge'],
                  ['MODULAR', 'Modular Combinations'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOduSubFilter(k)}
                  className={`px-2 py-0.5 rounded border ${
                    oduSubFilter === k
                      ? 'bg-[#0052A5] text-white border-[#0052A5]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          <div className="border border-slate-200 rounded overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-2.5">Product</th>
                  <th className="py-2 px-2.5">Model</th>
                  <th className="py-2 px-2.5">Category</th>
                  <th className="py-2 px-2.5">Type / Discharge</th>
                  <th className="py-2 px-2.5 text-right">Cool kW</th>
                  <th className="py-2 px-2.5 text-right">HP</th>
                  <th className="py-2 px-2.5">Dimensions (mm)</th>
                  <th className="py-2 px-2.5">Liq / Gas</th>
                  <th className="py-2 px-2.5">Spec / Range</th>
                  <th className="py-2 px-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr
                    key={item.modelNumber}
                    className={`hover:bg-slate-50 ${
                      editingOriginalModel === item.modelNumber ? 'bg-amber-50/70' : ''
                    }`}
                  >
                    <td className="py-1.5 px-2.5">
                      <ProductThumb
                        imageDataUrl={item.imageDataUrl}
                        type={item.type}
                        category={item.category}
                        size={26}
                        alt={item.modelNumber}
                      />
                    </td>
                    <td className="py-1.5 px-2.5 font-mono font-semibold text-slate-900">
                      {item.modelNumber}
                    </td>
                    <td className="py-1.5 px-2.5">{CATEGORY_LABELS[item.category]}</td>
                    <td className="py-1.5 px-2.5">
                      <div>{item.type}</div>
                      <div className="text-[10px] text-slate-500">
                        {item.dischargeCompatibility || item.dischargeType || 'Top & Side'}
                      </div>
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-mono">
                      {item.capacityKw.toFixed(1)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-mono">{item.hp || '—'}</td>
                    <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-600">
                      {item.dimensionsMm || '—'}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-700">
                      {item.nominalPipeLiquidMm || item.nominalPipeGasMm
                        ? `${item.nominalPipeLiquidMm ?? '—'} / ${item.nominalPipeGasMm ?? '—'}`
                        : '—'}
                    </td>
                    <td className="py-1.5 px-2.5 text-[11px] text-slate-600">
                      {item.category === 'REFRIGERANT_ACCESSORY' &&
                      (item.supportedCapacityMinKw !== undefined ||
                        item.supportedCapacityMaxKw !== undefined) ? (
                        <span className="font-mono text-[#0052A5]">
                          {item.supportedCapacityMinKw ?? 0}–{item.supportedCapacityMaxKw ?? '∞'} kW
                        </span>
                      ) : (
                        <span>{item.description}</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => loadForEdit(item)}
                        className="p-1 text-slate-600 hover:text-[#0052A5]"
                        title="Edit Model"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteModel(item.modelNumber)}
                        className="p-1 text-slate-500 hover:text-red-600 ml-1"
                        title="Remove Model"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-6 text-center text-slate-500">
                      No models match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            Showing {filtered.length} of {catalog.length} models
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 text-white font-medium rounded"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

/* 7. Utilities: Symbol Library Modal */
export const SymbolLibraryModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
    <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
      <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          Utilities — VRF CAD Symbol Library ({CAD_TOOLBAR_ITEMS.length} Symbols)
        </h3>
        <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 text-xs">
        {CAD_TOOLBAR_ITEMS.map((sym) => (
          <div
            key={sym.id}
            className="border border-slate-200 rounded p-3 flex flex-col items-center text-center bg-slate-50/50"
          >
            <CadEquipmentSymbol type={sym.typeName} category={sym.category} size={40} />
            <div className="font-semibold text-slate-900 mt-2">{sym.shortLabel}</div>
            <div className="text-[11px] text-slate-500">{sym.label}</div>
            <div className="text-[10px] font-mono text-[#0052A5] mt-1">{sym.defaultModel}</div>
          </div>
        ))}
      </div>
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 bg-slate-900 text-white text-xs font-medium rounded"
        >
          Close
        </button>
      </div>
    </div>
  </div>
);

/* 8. Utilities: Drawing & Export Settings Modal */
export const DrawingExportSettingsModal: React.FC<{
  settings: DrawingSettings;
  onSave: (next: DrawingSettings) => void;
  onClose: () => void;
}> = ({ settings, onSave, onClose }) => {
  const [draft, setDraft] = useState<DrawingSettings>({ ...settings });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <h3 className="text-sm font-semibold">Drawing &amp; Export Settings</h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-800">Show CAD Grid</span>
            <input
              type="checkbox"
              checked={draft.gridEnabled}
              onChange={(e) => setDraft({ ...draft, gridEnabled: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-800">Snap Equipment &amp; Pipes to Grid</span>
            <input
              type="checkbox"
              checked={draft.snapToGrid}
              onChange={(e) => setDraft({ ...draft, snapToGrid: e.target.checked })}
            />
          </label>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">Grid Spacing (px)</span>
            <input
              type="number"
              min="10"
              max="60"
              value={draft.gridSizePx}
              onChange={(e) => setDraft({ ...draft, gridSizePx: Number(e.target.value) || 20 })}
              className="w-24 border border-slate-200 rounded px-2 py-1 text-right font-mono"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">Scale Calibration (px per m, 0 = manual)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={draft.scalePxPerMeter ?? 0}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraft({ ...draft, scalePxPerMeter: v > 0 ? v : null });
              }}
              className="w-24 border border-slate-200 rounded px-2 py-1 text-right font-mono"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">Drawing Sheet Size</span>
            <select
              value={draft.sheetSize}
              onChange={(e) =>
                setDraft({ ...draft, sheetSize: e.target.value as 'A4' | 'A3' | 'A2' })
              }
              className="w-24 border border-slate-200 rounded px-2 py-1 bg-white"
            >
              <option value="A4">A4</option>
              <option value="A3">A3</option>
              <option value="A2">A2</option>
            </select>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">Sheet Orientation</span>
            <select
              value={draft.orientation}
              onChange={(e) =>
                setDraft({ ...draft, orientation: e.target.value as 'landscape' | 'portrait' })
              }
              className="w-24 border border-slate-200 rounded px-2 py-1 bg-white"
            >
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
            </select>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">Copper Pipe Wastage (%)</span>
            <input
              type="number"
              min="0"
              max="30"
              step="0.5"
              value={draft.pipeWastagePct}
              onChange={(e) =>
                setDraft({ ...draft, pipeWastagePct: Math.max(0, Number(e.target.value)) })
              }
              className="w-24 border border-slate-200 rounded px-2 py-1 text-right font-mono"
            />
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border border-slate-200 rounded bg-white text-slate-700 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="px-4 py-1.5 bg-[#0052A5] text-white rounded text-xs font-medium"
          >
            Apply Settings
          </button>
        </div>
      </div>
    </div>
  );
};

/* 9. Utilities: Project Backup & Restore Modal */
export const BackupRestoreModal: React.FC<{
  project: VrfProject;
  onRestoreProject: (restored: VrfProject) => void;
  onRecordExport?: (fileName: string, fileType: string, byteSize: number) => void;
  onClose: () => void;
}> = ({ project, onRestoreProject, onRecordExport, onClose }) => {
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as VrfProject;
      if (!parsed || !parsed.details || !Array.isArray(parsed.systems) || !Array.isArray(parsed.equipment)) {
        setError('Invalid VRF project backup JSON structure.');
        return;
      }
      onRestoreProject({
        ...parsed,
        pipes: Array.isArray(parsed.pipes) ? parsed.pipes : [],
        annotations: Array.isArray(parsed.annotations) ? parsed.annotations : [],
        drawingSettings: parsed.drawingSettings || project.drawingSettings,
        uom: { ...project.uom, ...parsed.uom },
      });
      onClose();
    } catch {
      setError('Could not read JSON backup file.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <h3 className="text-sm font-semibold">Utilities — Project Backup &amp; Restore</h3>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700">{error}</div>
          )}

          <div className="border border-slate-200 rounded p-3.5 space-y-2 bg-slate-50/60">
            <div className="font-semibold text-slate-900">Download Full Project Backup (.json)</div>
            <p className="text-slate-600">
              Saves equipment, manual SLD piping, coordinates, annotations, design conditions, and UOM settings.
            </p>
            <button
              type="button"
              onClick={() => {
                const res = exportProjectJsonBackup(project);
                onRecordExport?.(res.fileName, 'JSON_BACKUP', res.byteSize);
              }}
              className="px-3.5 py-1.5 bg-[#0052A5] text-white rounded font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download Backup JSON
            </button>
          </div>

          <div className="border border-slate-200 rounded p-3.5 space-y-2 bg-slate-50/60">
            <div className="font-semibold text-slate-900">Restore from Backup (.json)</div>
            <p className="text-slate-600">
              Import a previously saved VRF project JSON backup into the active workspace.
            </p>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 rounded font-medium cursor-pointer text-slate-800">
              <Upload className="w-3.5 h-3.5" />
              Select Backup File...
              <input type="file" accept=".json,application/json" onChange={handleFileChange} className="hidden" />
            </label>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 text-white text-xs font-medium rounded"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

/* 10. User Manual Modal */
export const UserManualModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
    <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
      <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-300" />
          <h3 className="text-sm font-semibold">
            Blue Star VRF VS — Manual CAD Engineering User Manual
          </h3>
        </div>
        <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
        <div className="p-3 bg-blue-50 border border-blue-200 rounded">
          <div className="font-semibold text-[#0B2C52] mb-1">
            Manual SLD CAD Workflow (No Automatic Layout Generation)
          </div>
          <p>
            This application preserves the classic Blue Star VRF VS manual CAD workflow: the
            engineer selects tools, places outdoor units, refnet joints, indoor units, and
            controllers manually on the drawing canvas, draws refrigerant lines manually, and runs
            <strong> Re-Calculate</strong> for real-time sizing, piping limits, diversity, and
            Module 19 quantity verification.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="border border-slate-200 rounded p-3 space-y-1.5">
            <h4 className="font-bold text-[#0B2C52]">1. Project &amp; Design Conditions</h4>
            <p>
              Use <strong>File Menu → Project Settings</strong> (or click the Project Info bar) to
              enter Customer, Site, Dealer, and BSL Engineer details, choose <strong>Top Discharge</strong> or{' '}
              <strong>Side Discharge</strong> ODU configuration, and set indoor/outdoor DB/WB
              temperatures. Use <strong>UOM</strong> to toggle °C/°F, kW/TR, kg/g, and m/mm.
            </p>
          </div>

          <div className="border border-slate-200 rounded p-3 space-y-1.5">
            <h4 className="font-bold text-[#0B2C52]">2. Placing ODUs, Refnets, IDUs &amp; Controllers</h4>
            <p>
              Click <strong>Change ODU</strong> on the dark-blue CAD bar to replace the active
              system&apos;s outdoor unit or place a new ODU on canvas. Pick any Refnet, IDU (High
              Wall, 4-Way Cassette, Ductable, AHU, etc.), or Controller tool, select the verified
              model in the <strong>Model</strong> dropdown, set Floor &amp; Room, and click on the
              white canvas to place.
            </p>
          </div>

          <div className="border border-slate-200 rounded p-3 space-y-1.5">
            <h4 className="font-bold text-[#0B2C52]">3. Drawing Refrigerant Lines (Manual Piping)</h4>
            <p>
              Select the <strong>Line</strong> tool, choose <strong>Ortho (H/V)</strong> or{' '}
              <strong>Angled Line</strong>, click the upstream equipment (ODU or Refnet), add
              optional intermediate corner vertices, and click the downstream Refnet or IDU to
              complete the connection. Enter pipe length in metres (or enable calibrated scale in
              Drawing Settings).
            </p>
          </div>

          <div className="border border-slate-200 rounded p-3 space-y-1.5">
            <h4 className="font-bold text-[#0B2C52]">4. CAD Editing, Multi-Select &amp; Alignment</h4>
            <p>
              Use <strong>Select</strong> to click or drag a marquee box around multiple symbols (or{' '}
              <strong>Shift+Click</strong>). Drag any selected symbol to move the group together, or
              use the Alignment Bar (Align Left/Center/Top/Middle, Distribute H/V). Keyboard
              shortcuts: <strong>Ctrl+C / Ctrl+V</strong> (copy with unique Equipment ID),{' '}
              <strong>Delete</strong>, <strong>Ctrl+Z / Ctrl+Y</strong>, <strong>Ctrl+S</strong>.
            </p>
          </div>

          <div className="border border-slate-200 rounded p-3 space-y-1.5">
            <h4 className="font-bold text-[#0B2C52]">5. Re-Calculate &amp; Module 19 Verification</h4>
            <p>
              Run <strong>Re-Calculate</strong> at any time to compute downstream kW loads,
              recommend Refnet models, size copper liquid &amp; gas diameters (6.4 mm to 54.0 mm),
              calculate additional refrigerant charge, verify piping limits (1000 m / 180 m / 90 m
              etc.), and audit Schedule vs SLD vs Floor Layout counts.
            </p>
          </div>

          <div className="border border-slate-200 rounded p-3 space-y-1.5">
            <h4 className="font-bold text-[#0B2C52]">6. Equipment Library &amp; CAD/BOM Exports</h4>
            <p>
              Open <strong>Utilities → Equipment Library</strong> to edit specifications, delete
              models, or import verified Excel (<code>.xlsx</code>) / CSV catalogs. Open{' '}
              <strong>View Output</strong> or <strong>Export Hub</strong> to generate Head Page, SLD
              Diagram, Procurement Lists, Piping Limits Report, PDF, layered CAD{' '}
              <strong>DXF</strong>, SVG, PNG, Excel BOMs, and JSON project backups.
            </p>
          </div>
        </div>
      </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0052A5] text-white text-xs font-medium rounded"
          >
            Close Manual
          </button>
        </div>
      </div>
    </div>
  );

/* 11. Dedicated Outdoor Unit Selection Modal (Top Discharge vs Side Discharge) */
export const DischargeSelectionModal: React.FC<{
  currentDischarge: 'Top Discharge' | 'Side Discharge';
  catalog: CatalogItem[];
  onSelect: (dischargeType: 'Top Discharge' | 'Side Discharge') => void;
  onClose: () => void;
}> = ({ currentDischarge, catalog, onSelect, onClose }) => {
  const [chosen, setChosen] = useState<'Top Discharge' | 'Side Discharge'>(currentDischarge);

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
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Outdoor Unit Selection — Discharge Type</h3>
            <p className="text-[11px] text-blue-100">
              Select Top Discharge or Side Discharge. Available ODU models and components update automatically.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setChosen('Top Discharge')}
            className={`p-4 rounded-lg border-2 text-left transition-all flex flex-col gap-3 ${
              chosen === 'Top Discharge'
                ? 'border-[#0052A5] bg-blue-50/70 shadow-sm'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <TopDischargeOduIcon size={44} />
                <div>
                  <div className="text-sm font-bold text-[#0B2C52]">Top Discharge</div>
                  <div className="text-[11px] text-slate-600">VRF V Plus Modular Series</div>
                </div>
              </div>
              <input
                type="radio"
                readOnly
                checked={chosen === 'Top Discharge'}
                className="w-4 h-4 accent-[#0052A5]"
              />
            </div>
            <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
              <div>
                <strong>{topModels.length} ODU model(s):</strong>{' '}
                {topModels.map((m) => m.modelNumber).join(', ') || 'Configured in Product Database'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setChosen('Side Discharge')}
            className={`p-4 rounded-lg border-2 text-left transition-all flex flex-col gap-3 ${
              chosen === 'Side Discharge'
                ? 'border-[#0052A5] bg-blue-50/70 shadow-sm'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <SideDischargeOduIcon size={44} />
                <div>
                  <div className="text-sm font-bold text-[#0B2C52]">Side Discharge</div>
                  <div className="text-[11px] text-slate-600">VRF V S Compact Series</div>
                </div>
              </div>
              <input
                type="radio"
                readOnly
                checked={chosen === 'Side Discharge'}
                className="w-4 h-4 accent-[#0052A5]"
              />
            </div>
            <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
              <div>
                <strong>{sideModels.length} ODU model(s):</strong>{' '}
                {sideModels.map((m) => m.modelNumber).join(', ') || 'Configured in Product Database'}
              </div>
            </div>
          </button>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSelect(chosen);
              onClose();
            }}
            className="px-4 py-1.5 bg-[#0052A5] hover:bg-[#004185] text-white font-semibold rounded"
          >
            Apply {chosen}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 12. Two-Step New Project Wizard Modal (Step 1: Project Input -> Step 2: Outdoor Unit Selection) */
export const NewProjectWizardModal: React.FC<{
  initialDetails: ProjectDetails;
  catalog: CatalogItem[];
  onCreateProject: (details: ProjectDetails) => void;
  onClose: () => void;
}> = ({ initialDetails, catalog, onCreateProject, onClose }) => {
  const [step, setStep] = useState<'input' | 'odu'>('input');
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProjectDetails>(() => ({
    ...structuredClone(initialDetails),
    projectName: '',
    projectNumber: '',
    siteAddress: '',
    projectDescription: '',
    date: new Date().toISOString().slice(0, 10),
    customer: { name: '', address: '', city: '', contactPerson: '', telNo: '' },
    dealer: { name: '', address: '', city: '', contactPerson: '', telNo: '' },
    bsl: { engineerName: '', city: '', region: '', telNo: '' },
  }));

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

  const handleNextToOdu = () => {
    if (!draft.projectName.trim()) {
      setError('Please enter a Project Name before selecting the Outdoor Unit type.');
      return;
    }
    setError(null);
    setStep('odu');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">
              {step === 'input'
                ? 'New Project — Step 1: Customer, General, Dealer & Engineer Information'
                : 'New Project — Step 2: Select Outdoor Unit Discharge Type'}
            </h3>
            <p className="text-[11px] text-blue-100">
              {step === 'input'
                ? 'Enter project details before selecting the VRF outdoor unit configuration.'
                : 'Choose Top Discharge or Side Discharge to filter available models before drawing.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 font-medium">
              {error}
            </div>
          )}

          {step === 'input' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded p-3 space-y-2 bg-slate-50/40">
                <div className="font-semibold text-[#0B2C52]">Customer Information</div>
                <input
                  type="text"
                  placeholder="Customer Name"
                  value={draft.customer.name}
                  onChange={(e) =>
                    setDraft({ ...draft, customer: { ...draft.customer, name: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Address"
                  value={draft.customer.address}
                  onChange={(e) =>
                    setDraft({ ...draft, customer: { ...draft.customer, address: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={draft.customer.city}
                  onChange={(e) =>
                    setDraft({ ...draft, customer: { ...draft.customer, city: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Contact Person"
                    value={draft.customer.contactPerson}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        customer: { ...draft.customer, contactPerson: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Telephone Number"
                    value={draft.customer.telNo}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        customer: { ...draft.customer, telNo: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded p-3 space-y-2 bg-slate-50/40">
                <div className="font-semibold text-[#0B2C52]">General Information</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-500">Date</label>
                    <input
                      type="date"
                      value={draft.date}
                      onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Project No. (Optional)</label>
                    <input
                      type="text"
                      placeholder="BSL-2026-01"
                      value={draft.projectNumber}
                      onChange={(e) => setDraft({ ...draft, projectNumber: e.target.value })}
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Project Name *"
                  autoFocus
                  value={draft.projectName}
                  onChange={(e) => setDraft({ ...draft, projectName: e.target.value })}
                  className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Site Address"
                  value={draft.siteAddress}
                  onChange={(e) => setDraft({ ...draft, siteAddress: e.target.value })}
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
              </div>

              <div className="border border-slate-200 rounded p-3 space-y-2 bg-slate-50/40">
                <div className="font-semibold text-[#0B2C52]">Dealer Information</div>
                <input
                  type="text"
                  placeholder="Dealer Name"
                  value={draft.dealer.name}
                  onChange={(e) =>
                    setDraft({ ...draft, dealer: { ...draft.dealer, name: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Address"
                  value={draft.dealer.address}
                  onChange={(e) =>
                    setDraft({ ...draft, dealer: { ...draft.dealer, address: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={draft.dealer.city}
                  onChange={(e) =>
                    setDraft({ ...draft, dealer: { ...draft.dealer, city: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Contact Person"
                    value={draft.dealer.contactPerson}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dealer: { ...draft.dealer, contactPerson: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Telephone Number"
                    value={draft.dealer.telNo}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dealer: { ...draft.dealer, telNo: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded p-3 space-y-2 bg-slate-50/40">
                <div className="font-semibold text-[#0B2C52]">Engineer Information</div>
                <input
                  type="text"
                  placeholder="Engineer Name"
                  value={draft.bsl.engineerName}
                  onChange={(e) =>
                    setDraft({ ...draft, bsl: { ...draft.bsl, engineerName: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={draft.bsl.city}
                  onChange={(e) =>
                    setDraft({ ...draft, bsl: { ...draft.bsl, city: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Region (North / South / East / West)"
                  value={draft.bsl.region}
                  onChange={(e) =>
                    setDraft({ ...draft, bsl: { ...draft.bsl, region: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Telephone Number"
                  value={draft.bsl.telNo}
                  onChange={(e) =>
                    setDraft({ ...draft, bsl: { ...draft.bsl, telNo: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, dischargeType: 'Top Discharge' })}
                  className={`p-4 rounded-lg border-2 text-left transition-all space-y-2 ${
                    draft.dischargeType === 'Top Discharge'
                      ? 'border-[#0052A5] bg-blue-50/70 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <TopDischargeOduIcon size={46} />
                      <div>
                        <div className="text-sm font-bold text-[#0B2C52]">Top Discharge</div>
                        <div className="text-[11px] text-slate-600">VRF V Plus (12 HP – 40 HP+)</div>
                      </div>
                    </div>
                    <input
                      type="radio"
                      readOnly
                      checked={draft.dischargeType === 'Top Discharge'}
                      className="w-4 h-4 accent-[#0052A5]"
                    />
                  </div>
                  <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
                    <strong>{topModels.length} ODU models:</strong>{' '}
                    {topModels.map((m) => m.modelNumber).join(', ')}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, dischargeType: 'Side Discharge' })}
                  className={`p-4 rounded-lg border-2 text-left transition-all space-y-2 ${
                    draft.dischargeType === 'Side Discharge'
                      ? 'border-[#0052A5] bg-blue-50/70 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <SideDischargeOduIcon size={46} />
                      <div>
                        <div className="text-sm font-bold text-[#0B2C52]">Side Discharge</div>
                        <div className="text-[11px] text-slate-600">VRF V S Series (4 HP – 16 HP)</div>
                      </div>
                    </div>
                    <input
                      type="radio"
                      readOnly
                      checked={draft.dischargeType === 'Side Discharge'}
                      className="w-4 h-4 accent-[#0052A5]"
                    />
                  </div>
                  <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
                    <strong>{sideModels.length} ODU models:</strong>{' '}
                    {sideModels.map((m) => m.modelNumber).join(', ')}
                  </div>
                </button>
              </div>

              <div className="border border-slate-200 rounded p-3 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">System Mode</label>
                  <select
                    value={draft.designCondition.systemType}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          systemType: e.target.value as
                            | 'Cooling Only'
                            | 'Heat Pump'
                            | 'Cooling and Heating',
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                  >
                    <option value="Cooling Only">Cooling Only</option>
                    <option value="Heat Pump">Heat Pump</option>
                    <option value="Cooling and Heating">Cooling &amp; Heating</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ambient Temp (°C)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={draft.designCondition.ambientTempC}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          ambientTempC: Number(e.target.value) || 43,
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Indoor Temp (°C)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={draft.designCondition.indoorTempC}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          indoorTempC: Number(e.target.value) || 24,
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
          <div>
            {step === 'odu' && (
              <button
                type="button"
                onClick={() => setStep('input')}
                className="px-3.5 py-1.5 border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-100"
              >
                ← Back to Project Input
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            {step === 'input' ? (
              <button
                type="button"
                onClick={handleNextToOdu}
                className="px-4 py-1.5 bg-[#0052A5] hover:bg-[#004185] text-white font-semibold rounded"
              >
                Next: Outdoor Unit Selection →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onCreateProject(draft);
                  onClose();
                }}
                className="px-4 py-1.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white font-semibold rounded"
              >
                Start Drawing Workspace →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* 13. Engineering Drawing Print Sheet Modal (Clean Print Preview via CSS @media print) */
export const PrintDrawingModal: React.FC<{
  project: VrfProject;
  summary: VerificationSummary;
  selectedSystemId: string;
  onRecordExport?: (fileName: string, fileType: string, byteSize: number) => void;
  onClose: () => void;
}> = ({ project, summary, selectedSystemId, onRecordExport, onClose }) => {
  const [printScope, setPrintScope] = useState<string>(selectedSystemId);
  const sldSvg = useMemo(
    () => buildSldSvgString(project, printScope),
    [project, printScope]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden text-xs">
        <div className="no-print px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Printer className="w-4 h-4" />
            <div>
              <h3 className="text-sm font-semibold">Print Engineering Drawing</h3>
              <p className="text-[11px] text-blue-100">
                Sheet {project.drawingSettings.sheetSize} ({project.drawingSettings.orientation.toUpperCase()}) · {project.details.dischargeType}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={printScope}
              onChange={(e) => setPrintScope(e.target.value)}
              className="bg-[#001B6B] text-white border border-white/30 rounded px-2 py-1 text-xs"
            >
              <option value="ALL">All Systems ({project.systems.length})</option>
              {project.systems.map((s) => (
                <option key={s.id} value={s.id}>
                  Sys {s.systemNumber} — {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Now
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-white/80 hover:text-white ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="vrf-print-sheet" className="p-5 overflow-y-auto bg-white space-y-4">
          <div className="border-2 border-[#0B2C52] p-3 flex flex-wrap justify-between gap-4 bg-slate-50/60">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-[#0B2C52]">
                BLUE STAR VRF VS — ENGINEERING DRAWING SHEET
              </div>
              <div>
                <strong>Project:</strong> {project.details.projectName || '—'} ·{' '}
                <strong>Site:</strong> {project.details.siteAddress || '—'}
              </div>
              <div>
                <strong>Customer:</strong> {project.details.customer.name || '—'} ({project.details.customer.city || '—'}) ·{' '}
                <strong>Dealer:</strong> {project.details.dealer.name || '—'}
              </div>
            </div>
            <div className="text-right space-y-0.5 tabular-nums">
              <div>
                <strong>Discharge Type:</strong> {project.details.dischargeType}
              </div>
              <div>
                <strong>Engineer:</strong> {project.details.bsl.engineerName || '—'} ({project.details.bsl.region || '—'})
              </div>
              <div>
                <strong>Date:</strong> {project.details.date} · <strong>Qty Match:</strong>{' '}
                {summary.quantityAccuracyPct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="border border-slate-300 rounded p-2 bg-white">
            <img
              src={`data:image/svg+xml;utf8,${encodeURIComponent(sldSvg)}`}
              alt="Printable Refrigerant Piping Diagram"
              className="w-full h-auto"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
            <div className="border border-slate-300 p-2">
              <div className="text-slate-500">VRF Systems</div>
              <div className="font-bold font-mono text-slate-900">{summary.totalVrfSystems}</div>
            </div>
            <div className="border border-slate-300 p-2">
              <div className="text-slate-500">Outdoor Units / HP</div>
              <div className="font-bold font-mono text-slate-900">
                {summary.totalOutdoorUnits} ({summary.totalOutdoorHp} HP)
              </div>
            </div>
            <div className="border border-slate-300 p-2">
              <div className="text-slate-500">Indoor Units / Load</div>
              <div className="font-bold font-mono text-slate-900">
                {summary.totalIndoorUnits} ({formatCapacity(summary.totalIndoorCapacityKw, project.uom.capacity)})
              </div>
            </div>
            <div className="border border-slate-300 p-2">
              <div className="text-slate-500">Refnets / Pipe Segments</div>
              <div className="font-bold font-mono text-slate-900">
                {summary.totalBranchJoints} / {project.pipes.length}
              </div>
            </div>
          </div>
        </div>

        <div className="no-print px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const res = await exportDrawingPng(project, printScope);
                onRecordExport?.(res.fileName, 'PNG', res.byteSize);
              }}
              className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 rounded font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#0052A5]" />
              Save as PNG
            </button>
            <button
              type="button"
              onClick={() => {
                const res = exportProjectToPdf(project, summary);
                onRecordExport?.(res.fileName, 'PDF_COMPLETE', res.byteSize);
              }}
              className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 rounded font-medium inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-[#0052A5]" />
              Export PDF Report
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 text-white rounded font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};


/* 11. Dedicated Outdoor Unit Selection Modal (Top Discharge vs Side Discharge) */
export const DischargeSelectionModal: React.FC<{
  currentDischarge: 'Top Discharge' | 'Side Discharge';
  catalog: CatalogItem[];
  onSelect: (dischargeType: 'Top Discharge' | 'Side Discharge') => void;
  onClose: () => void;
}> = ({ currentDischarge, catalog, onSelect, onClose }) => {
  const [chosen, setChosen] = useState<'Top Discharge' | 'Side Discharge'>(currentDischarge);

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
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Outdoor Unit Selection — Discharge Type</h3>
            <p className="text-[11px] text-blue-100">
              Select Top Discharge or Side Discharge. Available ODU models and components update automatically.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setChosen('Top Discharge')}
            className={`p-4 rounded-lg border-2 text-left transition-all flex flex-col gap-3 ${
              chosen === 'Top Discharge'
                ? 'border-[#0052A5] bg-blue-50/70 shadow-sm'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <TopDischargeOduIcon size={44} />
                <div>
                  <div className="text-sm font-bold text-[#0B2C52]">Top Discharge</div>
                  <div className="text-[11px] text-slate-600">VRF V Plus Modular Series</div>
                </div>
              </div>
              <input
                type="radio"
                readOnly
                checked={chosen === 'Top Discharge'}
                className="w-4 h-4 accent-[#0052A5]"
              />
            </div>
            <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
              <div>
                <strong>{topModels.length} ODU model(s):</strong>{' '}
                {topModels.map((m) => m.modelNumber).join(', ') || 'Configured in Product Database'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setChosen('Side Discharge')}
            className={`p-4 rounded-lg border-2 text-left transition-all flex flex-col gap-3 ${
              chosen === 'Side Discharge'
                ? 'border-[#0052A5] bg-blue-50/70 shadow-sm'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <SideDischargeOduIcon size={44} />
                <div>
                  <div className="text-sm font-bold text-[#0B2C52]">Side Discharge</div>
                  <div className="text-[11px] text-slate-600">VRF V S Compact Series</div>
                </div>
              </div>
              <input
                type="radio"
                readOnly
                checked={chosen === 'Side Discharge'}
                className="w-4 h-4 accent-[#0052A5]"
              />
            </div>
            <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
              <div>
                <strong>{sideModels.length} ODU model(s):</strong>{' '}
                {sideModels.map((m) => m.modelNumber).join(', ') || 'Configured in Product Database'}
              </div>
            </div>
          </button>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSelect(chosen);
              onClose();
            }}
            className="px-4 py-1.5 bg-[#0052A5] hover:bg-[#004185] text-white font-semibold rounded"
          >
            Apply {chosen}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 12. Two-Step New Project Wizard Modal (Step 1: Project Input -> Step 2: Outdoor Unit Selection) */
export const NewProjectWizardModal: React.FC<{
  initialDetails: ProjectDetails;
  catalog: CatalogItem[];
  onCreateProject: (details: ProjectDetails) => void;
  onClose: () => void;
}> = ({ initialDetails, catalog, onCreateProject, onClose }) => {
  const [step, setStep] = useState<'input' | 'odu'>('input');
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProjectDetails>(() => ({
    ...structuredClone(initialDetails),
    projectName: '',
    projectNumber: '',
    siteAddress: '',
    projectDescription: '',
    date: new Date().toISOString().slice(0, 10),
    customer: { name: '', address: '', city: '', contactPerson: '', telNo: '' },
    dealer: { name: '', address: '', city: '', contactPerson: '', telNo: '' },
    bsl: { engineerName: '', city: '', region: '', telNo: '' },
  }));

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

  const handleNextToOdu = () => {
    if (!draft.projectName.trim()) {
      setError('Please enter a Project Name before selecting the Outdoor Unit type.');
      return;
    }
    setError(null);
    setStep('odu');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">
              {step === 'input'
                ? 'New Project — Step 1: Customer, General, Dealer & Engineer Information'
                : 'New Project — Step 2: Select Outdoor Unit Discharge Type'}
            </h3>
            <p className="text-[11px] text-blue-100">
              {step === 'input'
                ? 'Enter project details before selecting the VRF outdoor unit configuration.'
                : 'Choose Top Discharge or Side Discharge to filter available models before drawing.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 font-medium">
              {error}
            </div>
          )}

          {step === 'input' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded p-3 space-y-2 bg-slate-50/40">
                <div className="font-semibold text-[#0B2C52]">Customer Information</div>
                <input
                  type="text"
                  placeholder="Customer Name"
                  value={draft.customer.name}
                  onChange={(e) =>
                    setDraft({ ...draft, customer: { ...draft.customer, name: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Address"
                  value={draft.customer.address}
                  onChange={(e) =>
                    setDraft({ ...draft, customer: { ...draft.customer, address: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={draft.customer.city}
                  onChange={(e) =>
                    setDraft({ ...draft, customer: { ...draft.customer, city: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Contact Person"
                    value={draft.customer.contactPerson}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        customer: { ...draft.customer, contactPerson: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Telephone Number"
                    value={draft.customer.telNo}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        customer: { ...draft.customer, telNo: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded p-3 space-y-2 bg-slate-50/40">
                <div className="font-semibold text-[#0B2C52]">General Information</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-500">Date</label>
                    <input
                      type="date"
                      value={draft.date}
                      onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Project No. (Optional)</label>
                    <input
                      type="text"
                      placeholder="BSL-2026-01"
                      value={draft.projectNumber}
                      onChange={(e) => setDraft({ ...draft, projectNumber: e.target.value })}
                      className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Project Name *"
                  autoFocus
                  value={draft.projectName}
                  onChange={(e) => setDraft({ ...draft, projectName: e.target.value })}
                  className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Site Address"
                  value={draft.siteAddress}
                  onChange={(e) => setDraft({ ...draft, siteAddress: e.target.value })}
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
              </div>

              <div className="border border-slate-200 rounded p-3 space-y-2 bg-slate-50/40">
                <div className="font-semibold text-[#0B2C52]">Dealer Information</div>
                <input
                  type="text"
                  placeholder="Dealer Name"
                  value={draft.dealer.name}
                  onChange={(e) =>
                    setDraft({ ...draft, dealer: { ...draft.dealer, name: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Address"
                  value={draft.dealer.address}
                  onChange={(e) =>
                    setDraft({ ...draft, dealer: { ...draft.dealer, address: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={draft.dealer.city}
                  onChange={(e) =>
                    setDraft({ ...draft, dealer: { ...draft.dealer, city: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Contact Person"
                    value={draft.dealer.contactPerson}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dealer: { ...draft.dealer, contactPerson: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Telephone Number"
                    value={draft.dealer.telNo}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dealer: { ...draft.dealer, telNo: e.target.value },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded p-3 space-y-2 bg-slate-50/40">
                <div className="font-semibold text-[#0B2C52]">Engineer Information</div>
                <input
                  type="text"
                  placeholder="Engineer Name"
                  value={draft.bsl.engineerName}
                  onChange={(e) =>
                    setDraft({ ...draft, bsl: { ...draft.bsl, engineerName: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={draft.bsl.city}
                  onChange={(e) =>
                    setDraft({ ...draft, bsl: { ...draft.bsl, city: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Region (North / South / East / West)"
                  value={draft.bsl.region}
                  onChange={(e) =>
                    setDraft({ ...draft, bsl: { ...draft.bsl, region: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Telephone Number"
                  value={draft.bsl.telNo}
                  onChange={(e) =>
                    setDraft({ ...draft, bsl: { ...draft.bsl, telNo: e.target.value } })
                  }
                  className="w-full border border-slate-200 rounded px-2 py-1.5 bg-white"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, dischargeType: 'Top Discharge' })}
                  className={`p-4 rounded-lg border-2 text-left transition-all space-y-2 ${
                    draft.dischargeType === 'Top Discharge'
                      ? 'border-[#0052A5] bg-blue-50/70 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <TopDischargeOduIcon size={46} />
                      <div>
                        <div className="text-sm font-bold text-[#0B2C52]">Top Discharge</div>
                        <div className="text-[11px] text-slate-600">VRF V Plus (12 HP – 40 HP+)</div>
                      </div>
                    </div>
                    <input
                      type="radio"
                      readOnly
                      checked={draft.dischargeType === 'Top Discharge'}
                      className="w-4 h-4 accent-[#0052A5]"
                    />
                  </div>
                  <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
                    <strong>{topModels.length} ODU models:</strong>{' '}
                    {topModels.map((m) => m.modelNumber).join(', ')}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, dischargeType: 'Side Discharge' })}
                  className={`p-4 rounded-lg border-2 text-left transition-all space-y-2 ${
                    draft.dischargeType === 'Side Discharge'
                      ? 'border-[#0052A5] bg-blue-50/70 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <SideDischargeOduIcon size={46} />
                      <div>
                        <div className="text-sm font-bold text-[#0B2C52]">Side Discharge</div>
                        <div className="text-[11px] text-slate-600">VRF V S Series (4 HP – 16 HP)</div>
                      </div>
                    </div>
                    <input
                      type="radio"
                      readOnly
                      checked={draft.dischargeType === 'Side Discharge'}
                      className="w-4 h-4 accent-[#0052A5]"
                    />
                  </div>
                  <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-2">
                    <strong>{sideModels.length} ODU models:</strong>{' '}
                    {sideModels.map((m) => m.modelNumber).join(', ')}
                  </div>
                </button>
              </div>

              <div className="border border-slate-200 rounded p-3 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">System Mode</label>
                  <select
                    value={draft.designCondition.systemType}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          systemType: e.target.value as
                            | 'Cooling Only'
                            | 'Heat Pump'
                            | 'Cooling and Heating',
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white"
                  >
                    <option value="Cooling Only">Cooling Only</option>
                    <option value="Heat Pump">Heat Pump</option>
                    <option value="Cooling and Heating">Cooling &amp; Heating</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ambient Temp (°C)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={draft.designCondition.ambientTempC}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          ambientTempC: Number(e.target.value) || 43,
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Indoor Temp (°C)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={draft.designCondition.indoorTempC}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        designCondition: {
                          ...draft.designCondition,
                          indoorTempC: Number(e.target.value) || 24,
                        },
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2 py-1 bg-white font-mono"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
          <div>
            {step === 'odu' && (
              <button
                type="button"
                onClick={() => setStep('input')}
                className="px-3.5 py-1.5 border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-100"
              >
                ← Back to Project Input
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            {step === 'input' ? (
              <button
                type="button"
                onClick={handleNextToOdu}
                className="px-4 py-1.5 bg-[#0052A5] hover:bg-[#004185] text-white font-semibold rounded"
              >
                Next: Outdoor Unit Selection →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onCreateProject(draft);
                  onClose();
                }}
                className="px-4 py-1.5 bg-[#001B6B] hover:bg-[#0B2C52] text-white font-semibold rounded"
              >
                Start Drawing Workspace →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* 13. Engineering Drawing Print Sheet Modal (Clean Print Preview via CSS @media print) */
export const PrintDrawingModal: React.FC<{
  project: VrfProject;
  summary: VerificationSummary;
  selectedSystemId: string;
  onRecordExport?: (fileName: string, fileType: string, byteSize: number) => void;
  onClose: () => void;
}> = ({ project, summary, selectedSystemId, onRecordExport, onClose }) => {
  const [printScope, setPrintScope] = useState<string>(selectedSystemId);
  const sldSvg = useMemo(
    () => buildSldSvgString(project, printScope),
    [project, printScope]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-300 rounded-lg shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden text-xs">
        <div className="no-print px-4 py-3 bg-[#0B2C52] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Printer className="w-4 h-4" />
            <div>
              <h3 className="text-sm font-semibold">Print Engineering Drawing</h3>
              <p className="text-[11px] text-blue-100">
                Sheet {project.drawingSettings.sheetSize} ({project.drawingSettings.orientation.toUpperCase()}) · {project.details.dischargeType}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={printScope}
              onChange={(e) => setPrintScope(e.target.value)}
              className="bg-[#001B6B] text-white border border-white/30 rounded px-2 py-1 text-xs"
            >
              <option value="ALL">All Systems ({project.systems.length})</option>
              {project.systems.map((s) => (
                <option key={s.id} value={s.id}>
                  Sys {s.systemNumber} — {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Now
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-white/80 hover:text-white ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="vrf-print-sheet" className="p-5 overflow-y-auto bg-white space-y-4">
          <div className="border-2 border-[#0B2C52] p-3 flex flex-wrap justify-between gap-4 bg-slate-50/60">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-[#0B2C52]">
                BLUE STAR VRF VS — ENGINEERING DRAWING SHEET
              </div>
              <div>
                <strong>Project:</strong> {project.details.projectName || '—'} ·{' '}
                <strong>Site:</strong> {project.details.siteAddress || '—'}
              </div>
              <div>
                <strong>Customer:</strong> {project.details.customer.name || '—'} ({project.details.customer.city || '—'}) ·{' '}
                <strong>Dealer:</strong> {project.details.dealer.name || '—'}
              </div>
            </div>
            <div className="text-right space-y-0.5 tabular-nums">
              <div>
                <strong>Discharge Type:</strong> {project.details.dischargeType}
              </div>
              <div>
                <strong>Engineer:</strong> {project.details.bsl.engineerName || '—'} ({project.details.bsl.region || '—'})
              </div>
              <div>
                <strong>Date:</strong> {project.details.date} · <strong>Qty Match:</strong>{' '}
                {summary.quantityAccuracyPct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="border border-slate-300 rounded p-2 bg-white">
            <img
              src={`data:image/svg+xml;utf8,${encodeURIComponent(sldSvg)}`}
              alt="Printable Refrigerant Piping Diagram"
              className="w-full h-auto"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
            <div className="border border-slate-300 p-2">
              <div className="text-slate-500">VRF Systems</div>
              <div className="font-bold font-mono text-slate-900">{summary.totalVrfSystems}</div>
            </div>
            <div className="border border-slate-300 p-2">
              <div className="text-slate-500">Outdoor Units / HP</div>
              <div className="font-bold font-mono text-slate-900">
                {summary.totalOutdoorUnits} ({summary.totalOutdoorHp} HP)
              </div>
            </div>
            <div className="border border-slate-300 p-2">
              <div className="text-slate-500">Indoor Units / Load</div>
              <div className="font-bold font-mono text-slate-900">
                {summary.totalIndoorUnits} ({formatCapacity(summary.totalIndoorCapacityKw, project.uom.capacity)})
              </div>
            </div>
            <div className="border border-slate-300 p-2">
              <div className="text-slate-500">Refnets / Pipe Segments</div>
              <div className="font-bold font-mono text-slate-900">
                {summary.totalBranchJoints} / {project.pipes.length}
              </div>
            </div>
          </div>
        </div>

        <div className="no-print px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const res = await exportDrawingPng(project, printScope);
                onRecordExport?.(res.fileName, 'PNG', res.byteSize);
              }}
              className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 rounded font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#0052A5]" />
              Save as PNG
            </button>
            <button
              type="button"
              onClick={() => {
                const res = exportProjectToPdf(project, summary);
                onRecordExport?.(res.fileName, 'PDF_COMPLETE', res.byteSize);
              }}
              className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 rounded font-medium inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-[#0052A5]" />
              Export PDF Report
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 text-white rounded font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

