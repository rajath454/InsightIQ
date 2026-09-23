import React, { useState } from 'react';
import { 
  Sparkles, 
  RotateCcw, 
  Download, 
  History, 
  CheckCircle2, 
  Trash2, 
  Type, 
  Calculator, 
  Sliders,
  Loader2
} from 'lucide-react';
import type { DatasetProfile, QualityReport, AuditEntry } from '../../types';
import { api } from '../../services/api';

interface CleaningStudioViewProps {
  datasetId: string;
  profile: DatasetProfile;
  quality: QualityReport;
  auditHistory: AuditEntry[];
  onDatasetUpdated: (newProfile: DatasetProfile, newQuality: QualityReport, newAudit: AuditEntry[]) => void;
}

export const CleaningStudioView: React.FC<CleaningStudioViewProps> = ({
  datasetId,
  profile,
  quality,
  auditHistory,
  onDatasetUpdated,
}) => {
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [latestAudit, setLatestAudit] = useState<AuditEntry | null>(auditHistory[auditHistory.length - 1] || null);

  const runCleaning = async (actionType: string, column?: string, method?: string) => {
    setLoadingAction(actionType);
    try {
      const res = await api.cleanDataset(datasetId, actionType, column, method);
      setLatestAudit(res.audit_entry);
      onDatasetUpdated(res.profile, res.quality, res.audit_history);
    } catch (err) {
      console.error('Cleaning error:', err);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleRevert = async () => {
    setLoadingAction('revert');
    try {
      await api.revertDataset(datasetId);
      const newProf = await api.getDatasetProfile(datasetId);
      const newQual = await api.getDatasetQuality(datasetId);
      setLatestAudit(null);
      onDatasetUpdated(newProf, newQual, []);
    } catch (err) {
      console.error('Revert error:', err);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleExportCSV = () => {
    if (!profile.preview_rows || profile.preview_rows.length === 0) return;
    const headers = Object.keys(profile.preview_rows[0]);
    const csvRows = [
      headers.join(','),
      ...profile.preview_rows.map(row => 
        headers.map(header => {
          const val = row[header] ?? '';
          return `"${String(val).replace(/"/g, '""')}"`;
        }).join(',')
      )
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cleaned_${datasetId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-slate-900 border border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            Deterministic Safe Data Transformations
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Data Cleaning & Transformation Studio</h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Execute self-correcting, auditable cleaning operations. Changes are tracked with before/after diffs and can be reversed at any time.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleRevert}
            disabled={loadingAction !== null || auditHistory.length === 0}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-slate-300 hover:text-white transition-all flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Original
          </button>
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-400 text-slate-950 text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-brand-500/20"
          >
            <Download className="w-3.5 h-3.5" />
            Export Cleaned CSV
          </button>
        </div>
      </div>

      {/* Before vs After Impact Diff Card (if action applied) */}
      {latestAudit && (
        <div className="p-5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-3">
            <CheckCircle2 className="w-4 h-4" />
            Transformation Impact Summary
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-slate-400 block mb-1">Rows Modified / Removed</span>
              <span className="text-lg font-mono font-bold text-white">
                {latestAudit.rows_affected} Records
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-slate-400 block mb-1">Dataset Record Count</span>
              <div className="flex items-center gap-2 font-mono font-bold text-lg">
                <span className="text-slate-400">{latestAudit.metrics_diff.rows_before}</span>
                <span className="text-brand-400">→</span>
                <span className="text-white">{latestAudit.metrics_diff.rows_after}</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-slate-400 block mb-1">Quality Score Impact</span>
              <div className="flex items-center gap-2 font-mono font-bold text-lg">
                <span className="text-slate-400">{latestAudit.metrics_diff.score_before}%</span>
                <span className="text-brand-400">→</span>
                <span className="text-emerald-400">{latestAudit.metrics_diff.score_after}%</span>
                {latestAudit.metrics_diff.score_delta > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-sans">
                    +{latestAudit.metrics_diff.score_delta}%
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cleaning Action Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Action 1: Deduplicate */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between">
          <div>
            <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400 w-fit mb-3">
              <Trash2 className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-white text-base">Deduplicate Rows</h4>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Identify and drop duplicate records across all primary key dimensions, retaining primary instances.
            </p>
            <div className="mt-3 text-[11px] text-slate-400 font-mono">
              Status: {profile.duplicate_rows > 0 ? (
                <span className="text-amber-400 font-bold">{profile.duplicate_rows} duplicate(s) found</span>
              ) : (
                <span className="text-emerald-400">Zero duplicates</span>
              )}
            </div>
          </div>
          <button
            onClick={() => runCleaning('remove_duplicates')}
            disabled={loadingAction !== null || profile.duplicate_rows === 0}
            className="mt-5 w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-200 transition-colors flex items-center justify-center gap-1.5"
          >
            {loadingAction === 'remove_duplicates' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-brand-400" />
            )}
            Run Deduplication
          </button>
        </div>

        {/* Action 2: Impute Missing */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between">
          <div>
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 w-fit mb-3">
              <Calculator className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-white text-base">Impute Missing Values</h4>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Populate empty cells with column median for numerical features and mode for categories.
            </p>
            <div className="mt-3 text-[11px] text-slate-400 font-mono">
              Completeness: <span className="text-emerald-400 font-bold">{quality.dimensions.completeness}%</span>
            </div>
          </div>
          <button
            onClick={() => runCleaning('impute_nulls')}
            disabled={loadingAction !== null || quality.dimensions.completeness === 100}
            className="mt-5 w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-200 transition-colors flex items-center justify-center gap-1.5"
          >
            {loadingAction === 'impute_nulls' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-brand-400" />
            )}
            Auto-Impute Nulls
          </button>
        </div>

        {/* Action 3: Trim Whitespace */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between">
          <div>
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 w-fit mb-3">
              <Type className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-white text-base">Trim Whitespace</h4>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Standardize strings by stripping leading, trailing, and redundant whitespace across text fields.
            </p>
            <div className="mt-3 text-[11px] text-slate-400 font-mono">
              Consistency: <span className="text-purple-400 font-bold">{quality.dimensions.consistency}%</span>
            </div>
          </div>
          <button
            onClick={() => runCleaning('trim_whitespace')}
            disabled={loadingAction !== null}
            className="mt-5 w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-200 transition-colors flex items-center justify-center gap-1.5"
          >
            {loadingAction === 'trim_whitespace' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-brand-400" />
            )}
            Sanitize Text Columns
          </button>
        </div>

        {/* Action 4: Cap Outliers */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between">
          <div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 w-fit mb-3">
              <Sliders className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-white text-base">Cap Extreme Outliers</h4>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Clip abnormal numerical spikes beyond 1.5x IQR to prevent distorted averages and skewed regression.
            </p>
            <div className="mt-3 text-[11px] text-slate-400 font-mono">
              Validity: <span className="text-blue-400 font-bold">{quality.dimensions.validity}%</span>
            </div>
          </div>
          <button
            onClick={() => runCleaning('cap_outliers')}
            disabled={loadingAction !== null}
            className="mt-5 w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-200 transition-colors flex items-center justify-center gap-1.5"
          >
            {loadingAction === 'cap_outliers' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-brand-400" />
            )}
            Cap Outliers
          </button>
        </div>

      </div>

      {/* Immutable Transformation Audit Trail */}
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800">
        <div className="flex items-center gap-2 text-sm font-bold text-white mb-4">
          <History className="w-4 h-4 text-brand-400" />
          Cleaning Audit Log ({auditHistory.length} Operations)
        </div>

        {auditHistory.length === 0 ? (
          <p className="text-xs text-slate-400 italic">
            No transformations executed yet. Apply one of the actions above to start an audit trail.
          </p>
        ) : (
          <div className="space-y-3">
            {auditHistory.map((item, idx) => (
              <div 
                key={idx}
                className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-brand-400 font-bold uppercase">{item.action_type}</span>
                    <span className="text-slate-400">{new Date(item.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-slate-300 mt-1">{item.description}</p>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] shrink-0 text-slate-400">
                  <span>Δ Score: +{item.metrics_diff.score_delta}%</span>
                  <span>·</span>
                  <span>Rows: {item.metrics_diff.rows_after}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
