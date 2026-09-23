import React from 'react';
import { 
  ShieldCheck, 
  CheckCircle2, 
  Sparkles, 
  Wrench, 
  ArrowRight 
} from 'lucide-react';
import type { QualityReport } from '../../types';

interface QualityViewProps {
  quality: QualityReport;
  onNavigateToCleaning: (actionKey?: string, column?: string) => void;
}

export const QualityView: React.FC<QualityViewProps> = ({
  quality,
  onNavigateToCleaning,
}) => {
  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-emerald-400 stroke-emerald-400';
    if (score >= 75) return 'text-amber-400 stroke-amber-400';
    return 'text-rose-400 stroke-rose-400';
  };

  const getScoreBadge = (score: number) => {
    if (score >= 90) return { label: 'High Integrity', bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' };
    if (score >= 75) return { label: 'Moderate Quality', bg: 'bg-amber-500/10 text-amber-400 border-amber-500/30' };
    return { label: 'Critical Defects', bg: 'bg-rose-500/10 text-rose-400 border-rose-500/30' };
  };

  const badge = getScoreBadge(quality.overall_score);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* Top Health Overview Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 border border-slate-800">
        
        {/* Score Ring */}
        <div className="flex flex-col items-center justify-center p-4 border-b md:border-b-0 md:border-r border-slate-800">
          <div className="relative w-36 h-36 flex items-center justify-center">
            {/* SVG Circular Meter */}
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="40"
                className="stroke-slate-800"
                strokeWidth="9"
                fill="transparent"
              />
              <circle
                cx="50"
                cy="50"
                r="40"
                className={`transition-all duration-1000 ease-out ${getScoreColor(quality.overall_score)}`}
                strokeWidth="9"
                strokeDasharray={2 * Math.PI * 40}
                strokeDashoffset={2 * Math.PI * 40 * (1 - quality.overall_score / 100)}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-3xl font-black text-white">{quality.overall_score}%</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Health</span>
            </div>
          </div>
          <div className={`mt-3 px-3 py-1 rounded-full text-xs font-semibold border ${badge.bg}`}>
            {badge.label}
          </div>
        </div>

        {/* 4 Dimension Progress Bars */}
        <div className="md:col-span-2 flex flex-col justify-center space-y-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-400 mb-1">
              <ShieldCheck className="w-4 h-4" />
              Quality Dimension Audit
            </div>
            <h3 className="text-xl font-bold text-white">Automated Quality Verification</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Comprehensive scan across completeness, duplicate prevention, schema validity, and string consistency.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            
            {/* Completeness */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300 font-medium">Completeness</span>
                <span className="font-mono font-bold text-emerald-400">{quality.dimensions.completeness}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                  style={{ width: `${quality.dimensions.completeness}%` }}
                />
              </div>
            </div>

            {/* Uniqueness */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300 font-medium">Uniqueness</span>
                <span className={`font-mono font-bold ${quality.dimensions.uniqueness >= 95 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {quality.dimensions.uniqueness}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${quality.dimensions.uniqueness >= 95 ? 'bg-emerald-500' : 'bg-amber-500'}`} 
                  style={{ width: `${quality.dimensions.uniqueness}%` }}
                />
              </div>
            </div>

            {/* Validity */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300 font-medium">Validity</span>
                <span className="font-mono font-bold text-blue-400">{quality.dimensions.validity}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-blue-500 rounded-full transition-all duration-500" 
                  style={{ width: `${quality.dimensions.validity}%` }}
                />
              </div>
            </div>

            {/* Consistency */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300 font-medium">Consistency</span>
                <span className="font-mono font-bold text-purple-400">{quality.dimensions.consistency}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-purple-500 rounded-full transition-all duration-500" 
                  style={{ width: `${quality.dimensions.consistency}%` }}
                />
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* Identified Quality Issues Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Wrench className="w-4 h-4 text-brand-400" />
              Detected Quality Anomalies ({quality.issues.length})
            </h3>
            <p className="text-xs text-slate-400">
              Issues prioritized by statistical impact. Select an action to inspect and resolve.
            </p>
          </div>
          <button
            onClick={() => onNavigateToCleaning()}
            className="px-3.5 py-1.5 rounded-xl bg-brand-500/10 text-brand-400 hover:bg-brand-500/20 border border-brand-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            Open Cleaning Studio
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {quality.issues.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center flex flex-col items-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-2" />
            <span className="text-base font-bold text-white">Flawless Data Quality</span>
            <p className="text-xs text-slate-400 mt-1 max-w-md">
              No duplicate records, missing cells, or format inconsistencies detected. Dataset is production-ready for SQL Copilot queries.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {quality.issues.map((issue, idx) => (
              <div 
                key={idx}
                className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider mt-0.5 ${
                    issue.severity === 'HIGH' 
                      ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' 
                      : issue.severity === 'MEDIUM'
                        ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        : 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                  }`}>
                    {issue.severity}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-200">{issue.title}</span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        [{issue.dimension} · {issue.column}]
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{issue.description}</p>
                  </div>
                </div>

                <button
                  onClick={() => onNavigateToCleaning(issue.action_key, issue.column)}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-brand-400" />
                  {issue.action_label}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
