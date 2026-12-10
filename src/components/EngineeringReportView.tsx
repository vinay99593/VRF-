import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, FileDown } from 'lucide-react';
import { VerificationSummary, VrfProject } from '../types/vrf';

interface EngineeringReportViewProps {
  project: VrfProject;
  summary: VerificationSummary;
  onOpenFinalExport: () => void;
  onNavigateTab: (tab: 'dashboard' | 'schedule' | 'designer' | 'capacity' | 'report') => void;
}

export const EngineeringReportView: React.FC<EngineeringReportViewProps> = ({
  project,
  summary,
  onOpenFinalExport,
  onNavigateTab,
}) => {
  const passedCount = summary.engineeringChecks.filter((c) => c.status === 'PASS').length;

  return (
    <div className="space-y-6">
      {/* Compliance Summary Banner — Distinguishes Quantity Accuracy vs Engineering Compliance */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Module 19 · Automatic Engineering Verification Report
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              {project.details.projectName}
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              {summary.allChecksPassed
                ? 'All 9 mandatory engineering verification gates have passed. Project is cleared for final PDF & Excel export.'
                : 'Engineering accuracy cannot reach 100% until all 9 verification gates below pass without errors.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 shrink-0 tabular-nums">
            <div className="border-r border-slate-200 pr-6">
              <div className="text-[11px] text-slate-500 font-medium">
                Quantity Match Accuracy
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900">
                {summary.quantityAccuracyPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-500">
                {summary.totalVerifiedQty} / {summary.totalRequiredQty} verified
              </div>
            </div>

            <div className="border-r border-slate-200 pr-6">
              <div className="text-[11px] text-slate-500 font-medium">
                Engineering Compliance
              </div>
              <div
                className={`text-2xl font-bold font-mono ${
                  summary.allChecksPassed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {summary.engineeringAccuracyPct.toFixed(1)}%
              </div>
              <div
                className={`text-[11px] font-semibold ${
                  summary.allChecksPassed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {passedCount}/9 Checks Passed · {summary.overallCompliance}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenFinalExport}
              className="px-4 py-2 bg-[#0052A5] hover:bg-[#004185] text-white text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              Final Quantity Summary
            </button>
          </div>
        </div>
      </section>

      {/* 9-Point Verification Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            9-Point Engineering Compliance Gates
          </h3>
          <p className="text-xs text-slate-500">
            Independent verification across quantities, approved models, capacities, connections, piping limits, branches, SLD, floor layout, and schedule.
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {summary.engineeringChecks.map((check) => {
            const targetTab =
              check.id === 'chk-capacity' || check.id === 'chk-piping'
                ? 'capacity'
                : check.id === 'chk-sld' || check.id === 'chk-floor' || check.id === 'chk-connection'
                ? 'designer'
                : 'schedule';

            return (
              <div
                key={check.id}
                className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="flex items-start gap-3">
                  {check.status === 'PASS' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : check.status === 'WARNING' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{check.title}</div>
                    <div className="text-xs text-slate-700 mt-0.5">{check.summary}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{check.details}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs font-mono font-bold ${
                      check.status === 'PASS'
                        ? 'text-emerald-700'
                        : check.status === 'WARNING'
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }`}
                  >
                    {check.status}
                  </span>
                  {check.status !== 'PASS' && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(targetTab)}
                      className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded hover:bg-slate-100 text-slate-700 whitespace-nowrap"
                    >
                      Inspect &amp; Fix
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
