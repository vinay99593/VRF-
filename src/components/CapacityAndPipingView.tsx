import React from 'react';
import { AlertTriangle, CheckCircle2, Database, Sliders } from 'lucide-react';
import {
  VRF_CATALOG,
  calculateFirstBranchPipesFromIduSum,
  formatCapacity,
  formatPipeLength,
  formatRefrigerant,
  mmToInchLabel,
} from '../data/catalog';
import {
  CatalogItem,
  PipingActuals,
  TechnicalStandardsBundle,
  VerificationSummary,
  VrfProject,
} from '../types/vrf';

interface CapacityAndPipingViewProps {
  project: VrfProject;
  catalog: CatalogItem[];
  standards?: TechnicalStandardsBundle;
  summary: VerificationSummary;
  selectedSystemId: string;
  onChangeSystemOduModel: (systemId: string, newOduModel: string) => void;
  onUpdatePipingActuals: (systemId: string, patch: Partial<PipingActuals>) => void;
  onOpenCapacitySelection?: () => void;
  onOpenStandardsDb?: () => void;
}

export const CapacityAndPipingView: React.FC<CapacityAndPipingViewProps> = ({
  project,
  catalog,
  standards,
  summary,
  selectedSystemId,
  onChangeSystemOduModel,
  onUpdatePipingActuals,
  onOpenCapacitySelection,
  onOpenStandardsDb,
}) => {
  const unit = project.uom.capacity;
  const oduModels = (catalog.length ? catalog : VRF_CATALOG).filter(
    (c) => c.category === 'OUTDOOR_UNIT'
  );
  const wastagePct = project.drawingSettings.pipeWastagePct || 0;

  const visibleSystems =
    selectedSystemId === 'ALL'
      ? project.systems
      : project.systems.filter((s) => s.id === selectedSystemId);

  return (
    <div className="space-y-6">
      {/* System-Wise Capacity & Diversity Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              System Capacity, Table 4 (BL) Pipe Sizing &amp; Diversity Verification
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              First Branch to IDUs (BL) pipe diameters are calculated strictly from Sum of Connected IDU Capacity (Blue Star Table 4).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
            <span>
              Cooling IDU/ODU:{' '}
              <strong className="font-mono text-slate-900">
                {formatCapacity(summary.totalIndoorCapacityKw, unit)} /{' '}
                {formatCapacity(summary.totalOutdoorCapacityKw, unit)}
              </strong>
            </span>
            {onOpenCapacitySelection && (
              <button
                type="button"
                onClick={onOpenCapacitySelection}
                className="px-3 py-1.5 bg-[#0052A5] hover:bg-[#004185] text-white font-semibold rounded inline-flex items-center gap-1.5"
              >
                <Sliders className="w-3.5 h-3.5" />
                Capacity &amp; Refnet Selection
              </button>
            )}
            {onOpenStandardsDb && (
              <button
                type="button"
                onClick={onOpenStandardsDb}
                className="px-3 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-800 font-medium rounded inline-flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5 text-[#0052A5]" />
                Technical Standards DB
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">VRF System</th>
                <th className="py-2.5 px-4 font-semibold text-right">IDUs / ODUs</th>
                <th className="py-2.5 px-4 font-semibold text-right">IDU Cool ({unit})</th>
                <th className="py-2.5 px-4 font-semibold text-right">ODU Cool ({unit})</th>
                <th className="py-2.5 px-4 font-semibold text-right">Diversity %</th>
                <th className="py-2.5 px-4 font-semibold">Change ODU Selection</th>
                <th className="py-2.5 px-4 font-semibold">Verification Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {summary.systemCapacities.map((sc) => {
                const sysOdu = project.equipment.find(
                  (e) => e.systemId === sc.systemId && e.category === 'OUTDOOR_UNIT'
                );
                const ok = sc.capacityStatus === 'OK';
                return (
                  <tr key={sc.systemId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        System {sc.systemNumber} — {sc.systemName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {sc.totalOutdoorHp} HP · Limits: {sc.diversityMinPct}%–{sc.diversityMaxPct}%
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {sc.indoorCount} / {sc.outdoorCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900">
                      {formatCapacity(sc.totalIndoorCapacityKw, unit)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900">
                      {formatCapacity(sc.totalOutdoorCapacityKw, unit)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-bold ${
                        ok ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {sc.connectedRatioPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={sysOdu?.modelNumber || ''}
                        onChange={(e) => onChangeSystemOduModel(sc.systemId, e.target.value)}
                        disabled={!sysOdu}
                        className="text-xs border border-slate-200 rounded px-2 py-1 bg-white text-slate-800 disabled:opacity-50"
                      >
                        {!sysOdu && <option value="">No ODU placed</option>}
                        {oduModels.map((m) => (
                          <option key={m.modelNumber} value={m.modelNumber}>
                            {m.modelNumber} ({m.hp} HP / {formatCapacity(m.capacityKw, unit)})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      {ok ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          WITHIN LIMITS
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-red-700 font-semibold"
                          title={sc.capacityMessage}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {sc.capacityStatus.replace('_', ' ')}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Piping Limits & Refrigerant Pipe Procurement per System */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visibleSystems.map((sys) => {
          const sysCap = summary.systemCapacities.find((c) => c.systemId === sys.id);
          const sysIduKw = sysCap?.totalIndoorCapacityKw ?? 0;
          const sysBl = calculateFirstBranchPipesFromIduSum(
            sysIduKw,
            standards?.firstBranchIduPiping
          );

          return (
          <section
            key={sys.id}
            className="bg-white border border-slate-200 rounded-lg overflow-hidden"
          >
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-semibold text-slate-900">
                  System {sys.systemNumber} — Piping Limits &amp; Copper Pipe Calculation
                </h4>
                <p className="text-[11px] text-slate-500">
                  {sys.systemMode} · {sys.dischargeType} · Est. Charge:{' '}
                  {formatRefrigerant(sys.refrigerantChargeKg, project.uom.refrigerant)}
                </p>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Blue Star Table 4 First Branch (BL) Pipe Sizing from IDU Sum */}
              <div className="bg-blue-50/70 border border-blue-200 rounded px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 tabular-nums">
                <div>
                  <span className="font-semibold text-[#0B2C52]">
                    Table 4 BL (1st Branch to IDUs):
                  </span>{' '}
                  <span className="text-slate-600">
                    Sum of IDUs ={' '}
                    <strong className="font-mono text-slate-900">
                      {sysIduKw.toFixed(1)} kW ({(sysIduKw / 3.517).toFixed(2)} TR)
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[#0B2C52]">
                  <span>
                    Suction: <strong>{sysBl.suctionMm} mm</strong> ({sysBl.suctionIn})
                  </span>
                  <span>
                    Liquid: <strong>{sysBl.liquidMm} mm</strong> ({sysBl.liquidIn})
                  </span>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 font-semibold">Piping Parameter</th>
                    <th className="py-1.5 font-semibold text-right">Cool / Heat Limit</th>
                    <th className="py-1.5 font-semibold text-right">Actual (Editable)</th>
                    <th className="py-1.5 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(
                    [
                      {
                        key: 'elevationOduToIduM',
                        label: 'Elevation between ODU & IDU',
                        coolLimit: sys.pipingLimits.elevationOduHigherMaxM,
                        heatLimit: 50,
                        actual: sys.pipingActuals.elevationOduToIduM,
                      },
                      {
                        key: 'elevationBetweenIdusM',
                        label: 'Elevation between IDUs',
                        coolLimit: sys.pipingLimits.elevationBetweenIdusMaxM,
                        heatLimit: 15,
                        actual: sys.pipingActuals.elevationBetweenIdusM,
                      },
                      {
                        key: 'mostLargestPipingM',
                        label: 'Most Largest Piping Length',
                        coolLimit: sys.pipingLimits.mostLargestPipingMaxM,
                        heatLimit: sys.pipingLimits.mostLargestPipingMaxM,
                        actual: sys.pipingActuals.mostLargestPipingM,
                      },
                      {
                        key: 'farthestOduToIduM',
                        label: 'Farthest Length (ODU to IDU)',
                        coolLimit: sys.pipingLimits.farthestOduToIduMaxM,
                        heatLimit: sys.pipingLimits.farthestOduToIduMaxM,
                        actual: sys.pipingActuals.farthestOduToIduM,
                      },
                      {
                        key: 'deltaLM',
                        label: 'Delta L (1st Branch to IDUs)',
                        coolLimit: sys.pipingLimits.deltaLMaxM,
                        heatLimit: sys.pipingLimits.deltaLMaxM,
                        actual: sys.pipingActuals.deltaLM,
                      },
                      {
                        key: 'eachIduPipingM',
                        label: 'Each IDU Piping',
                        coolLimit: sys.pipingLimits.eachIduPipingMaxM,
                        heatLimit: sys.pipingLimits.eachIduPipingMaxM,
                        actual: sys.pipingActuals.eachIduPipingM,
                      },
                      {
                        key: 'totalPipingM',
                        label: 'Total Piping Length (Liquid Sum)',
                        coolLimit: sys.pipingLimits.totalPipingMaxM,
                        heatLimit: sys.pipingLimits.totalPipingMaxM,
                        actual: sys.pipingActuals.totalPipingM,
                      },
                    ] as const
                  ).map((row) => {
                    const activeLim =
                      sys.systemMode === 'Heat Pump' ? row.heatLimit : row.coolLimit;
                    const pass = row.actual <= activeLim;
                    return (
                      <tr key={row.key}>
                        <td className="py-1.5 text-slate-700">{row.label}</td>
                        <td className="py-1.5 text-right font-mono text-slate-500">
                          {row.coolLimit}m / {row.heatLimit}m
                        </td>
                        <td className="py-1.5 text-right">
                          <input
                            type="number"
                            step="0.5"
                            value={row.actual}
                            onChange={(e) =>
                              onUpdatePipingActuals(sys.id, {
                                [row.key]: Number(e.target.value),
                              })
                            }
                            className="w-20 text-right font-mono font-semibold border border-slate-200 rounded px-1.5 py-0.5"
                          />
                        </td>
                        <td
                          className={`py-1.5 text-right font-semibold ${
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

              <div className="pt-2 border-t border-slate-100">
                <div className="text-[11px] font-semibold text-slate-700 mb-2 flex justify-between">
                  <span>Copper Pipe Breakdown (Liquid / Gas + {wastagePct}% Wastage)</span>
                  <span className="font-mono text-slate-500">Unit: {project.uom.pipeLength}</span>
                </div>
                <table className="w-full text-left border-collapse text-[11px] tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1">Dia (mm / in)</th>
                      <th className="py-1 text-right">Liquid</th>
                      <th className="py-1 text-right">Gas</th>
                      <th className="py-1 text-right">Total (+{wastagePct}%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sys.pipeSizes
                      .filter((p) => p.lengthM > 0)
                      .map((p) => (
                        <tr key={p.diameterMm}>
                          <td className="py-1 font-mono font-semibold text-slate-900">
                            {p.diameterMm} mm{' '}
                            <span className="text-slate-500 font-normal">
                              ({mmToInchLabel(p.diameterMm)})
                            </span>
                          </td>
                          <td className="py-1 text-right font-mono text-slate-600">
                            {formatPipeLength(p.liquidLengthM, project.uom.pipeLength)}
                          </td>
                          <td className="py-1 text-right font-mono text-slate-600">
                            {formatPipeLength(p.gasLengthM, project.uom.pipeLength)}
                          </td>
                          <td className="py-1 text-right font-mono font-semibold text-slate-900">
                            {formatPipeLength(
                              p.lengthM * (1 + wastagePct / 100),
                              project.uom.pipeLength
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
          );
        })}
      </div>
    </div>
  );
};
