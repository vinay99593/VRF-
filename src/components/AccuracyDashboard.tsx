import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Wrench,
} from 'lucide-react';
import { formatCapacity } from '../data/catalog';
import { DetectedIssue, VerificationSummary, VrfProject } from '../types/vrf';

interface AccuracyDashboardProps {
  project: VrfProject;
  summary: VerificationSummary;
  onLocateIssue: (issue: DetectedIssue) => void;
  onAutoFixIssue: (issue: DetectedIssue) => void;
  onNavigateTab: (tab: 'dashboard' | 'schedule' | 'designer' | 'capacity' | 'report') => void;
}

export const AccuracyDashboard: React.FC<AccuracyDashboardProps> = ({
  project,
  summary,
  onLocateIssue,
  onAutoFixIssue,
  onNavigateTab,
}) => {
  const unit = project.uom.capacity;

  const primaryKpis = [
    { label: 'Total Indoor Units', value: summary.totalIndoorUnits, sub: formatCapacity(summary.totalIndoorCapacityKw, unit) },
    { label: 'Total Outdoor Units', value: summary.totalOutdoorUnits, sub: `${summary.totalOutdoorHp} HP · ${formatCapacity(summary.totalOutdoorCapacityKw, unit)}` },
    { label: 'Total Branch Joints', value: summary.totalBranchJoints, sub: 'Y-Branches & Refnets' },
    { label: 'Total Controllers', value: summary.totalControllers, sub: 'Wired & Central' },
    { label: 'Total Accessories', value: summary.totalAccessories, sub: 'Refnets, Comm, Drain, Elec' },
    { label: 'Total VRF Systems', value: summary.totalVrfSystems, sub: `${summary.overallConnectedRatioPct.toFixed(1)}% Connected Ratio` },
  ];

  const auditKpis = [
    { label: 'Total Connected Capacity', value: formatCapacity(summary.totalConnectedCapacityKw, unit), alert: false },
    { label: 'Missing Equipment', value: summary.missingCount, alert: summary.missingCount > 0 },
    { label: 'Extra Equipment', value: summary.extraCount, alert: summary.extraCount > 0 },
    { label: 'Unconnected Equipment', value: summary.unconnectedCount, alert: summary.unconnectedCount > 0 },
    { label: 'Duplicate IDs', value: summary.duplicateIdCount, alert: summary.duplicateIdCount > 0 },
    { label: 'Unverified Equipment', value: summary.unverifiedCount, alert: summary.unverifiedCount > 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Top 6 Equipment Totals + 6 Audit Indicators */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Equipment Accuracy &amp; Quantity Overview
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Single-source-of-truth count derived from {project.equipment.length} saved database records across {summary.totalVrfSystems} VRF system(s).
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs tabular-nums">
            <div>
              <span className="text-slate-500">Quantity Match: </span>
              <strong className="font-mono text-slate-900">
                {summary.quantityAccuracyPct.toFixed(1)}%
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Engineering Accuracy: </span>
              <strong
                className={`font-mono ${
                  summary.allChecksPassed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {summary.engineeringAccuracyPct.toFixed(1)}% ({summary.overallCompliance})
              </strong>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {primaryKpis.map((kpi) => (
            <div key={kpi.label} className="p-4">
              <div className="text-xs text-slate-500 font-medium">{kpi.label}</div>
              <div className="text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
                {kpi.value}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 tabular-nums truncate">
                {kpi.sub}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 border-t border-slate-200 divide-y md:divide-y-0 md:divide-x divide-slate-200 bg-slate-50/70">
          {auditKpis.map((kpi) => (
            <div key={kpi.label} className="p-3.5">
              <div className="text-[11px] text-slate-500 font-medium">{kpi.label}</div>
              <div
                className={`text-lg font-bold font-mono mt-0.5 tabular-nums ${
                  kpi.alert ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {kpi.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Automatic Error Detection & Locate in Drawing */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Automatic Error Detection &amp; Drawing Diagnostics
            </h3>
            <p className="text-xs text-slate-500">
              {summary.issues.length === 0
                ? 'Zero engineering or quantity discrepancies detected.'
                : `${summary.issues.length} active discrepancy(ies) requiring engineering action before export.`}
            </p>
          </div>
          {summary.issues.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigateTab('report')}
              className="text-xs font-medium text-[#0052A5] hover:underline whitespace-nowrap shrink-0"
            >
              View Full 9-Point Report
            </button>
          )}
        </div>

        {summary.issues.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-900">
              All Systems Verified — 100% Engineering Compliance
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Quantities, models, capacities, piping limits, SLD, Floor Layout, and Schedule are synchronized.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {summary.issues.map((issue) => (
              <div
                key={issue.id}
                className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="flex items-start gap-3">
                  {issue.severity === 'CRITICAL' ? (
                    <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          issue.severity === 'CRITICAL' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        [{issue.issueType}]
                      </span>
                      <span className="font-semibold text-slate-900">{issue.title}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-600">{issue.systemLabel}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{issue.problemDescription}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Correction: {issue.correctionAction}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLocateIssue(issue)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    Locate in Drawing
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  {issue.autoFixable && (
                    <button
                      type="button"
                      onClick={() => onAutoFixIssue(issue)}
                      className="px-3 py-1.5 text-xs font-medium bg-[#0052A5] hover:bg-[#004185] text-white rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Wrench className="w-3 h-3" />
                      Resolve Issue
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5-Way Drawing & Schedule Consistency Matrix (Requirement E) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            5-Way Drawing &amp; Schedule Consistency Audit
          </h3>
          <p className="text-xs text-slate-500">
            Verifies 1:1 parity across VRF System Design, SLD Drawing, Floor Layout, Equipment Schedule, and Database Records without double-counting symbols.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Equipment Category</th>
                <th className="py-2.5 px-4 font-semibold text-right">1. VRF Design</th>
                <th className="py-2.5 px-4 font-semibold text-right">2. SLD Drawing</th>
                <th className="py-2.5 px-4 font-semibold text-right">3. Floor Layout</th>
                <th className="py-2.5 px-4 font-semibold text-right">4. Schedule</th>
                <th className="py-2.5 px-4 font-semibold text-right">5. Database</th>
                <th className="py-2.5 px-4 font-semibold text-right">Consistency Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {summary.crossViewChecks.map((row) => (
                <tr key={row.category} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{row.category}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{row.vrfDesignCount}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{row.sldCount}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{row.floorLayoutCount}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{row.scheduleCount}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900">
                    {row.databaseCount}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {row.consistent ? (
                      <span className="text-emerald-700 font-semibold">CONSISTENT</span>
                    ) : (
                      <span className="text-red-700 font-semibold">MISMATCH</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Category-Wise Breakdown (Requirement A & F) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {summary.categoryBreakdown.map((cat) => (
          <section
            key={cat.category}
            className="bg-white border border-slate-200 rounded-lg overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <h4 className="text-xs font-semibold text-slate-900">{cat.label}</h4>
              <span className="text-xs font-mono font-semibold text-slate-800 tabular-nums">
                {cat.totalUnits} Units
                {cat.capacityKw > 0 ? ` · ${formatCapacity(cat.capacityKw, unit)}` : ''}
              </span>
            </div>
            {cat.byType.length === 0 ? (
              <div className="p-4 text-xs text-slate-500">No units in this category.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {cat.byType.map((t) => (
                  <div
                    key={t.type}
                    className="px-4 py-2 flex items-center justify-between text-xs tabular-nums"
                  >
                    <span className="text-slate-700">{t.type}</span>
                    <div className="flex items-center gap-4 font-mono">
                      {t.capacityKw > 0 && (
                        <span className="text-slate-500">
                          {formatCapacity(t.capacityKw, unit)}
                        </span>
                      )}
                      <span className="font-semibold text-slate-900 w-8 text-right">
                        {t.count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
