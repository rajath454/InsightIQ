import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Table as TableIcon, 
  Hash, 
  Layers, 
  BarChart2, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronLeft, 
  ChevronRight 
} from 'lucide-react';
import type { DatasetProfile } from '../../types';

interface ProfilingViewProps {
  profile: DatasetProfile;
}

export const ProfilingView: React.FC<ProfilingViewProps> = ({ profile }) => {
  const [activeTab, setActiveTab] = useState<'columns' | 'data'>('columns');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const rowsPerPage = 15;

  const filteredPreviewRows = useMemo(() => {
    if (!searchTerm.trim()) return profile.preview_rows;
    const term = searchTerm.toLowerCase();
    return profile.preview_rows.filter(row => 
      Object.values(row).some(val => String(val).toLowerCase().includes(term))
    );
  }, [profile.preview_rows, searchTerm]);

  const totalPages = Math.ceil(filteredPreviewRows.length / rowsPerPage) || 1;
  const currentRows = filteredPreviewRows.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  const typeColor = (type: string) => {
    switch (type) {
      case 'Numeric':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'Categorical':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
      case 'Datetime':
        return 'bg-purple-500/10 text-purple-400 border-purple-500/30';
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Top Stat Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="text-xs font-semibold text-slate-400">Total Rows</div>
          <div className="text-2xl font-black text-white mt-1">{profile.row_count.toLocaleString()}</div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            100% Ingested
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="text-xs font-semibold text-slate-400">Total Columns</div>
          <div className="text-2xl font-black text-white mt-1">{profile.col_count}</div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            <Layers className="w-3 h-3 text-blue-400" />
            Inferred Data Types
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="text-xs font-semibold text-slate-400">Memory Footprint</div>
          <div className="text-2xl font-black text-white mt-1">{profile.memory_usage_mb} MB</div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            <Hash className="w-3 h-3 text-brand-400" />
            Zero-latency cache
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="text-xs font-semibold text-slate-400">Duplicate Records</div>
          <div className={`text-2xl font-black mt-1 ${profile.duplicate_rows > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
            {profile.duplicate_rows}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            {profile.duplicate_rows > 0 ? (
              <span className="text-amber-400 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Cleaning recommended
              </span>
            ) : (
              <span className="text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Fully deduplicated
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Mode Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('columns')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'columns'
                ? 'bg-brand-500 text-slate-950 shadow-md shadow-brand-500/20'
                : 'text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            Column Schema & Distributions ({profile.columns.length})
          </button>
          <button
            onClick={() => setActiveTab('data')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'data'
                ? 'bg-brand-500 text-slate-950 shadow-md shadow-brand-500/20'
                : 'text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800'
            }`}
          >
            <TableIcon className="w-4 h-4" />
            Raw Data Preview ({profile.preview_rows.length} records)
          </button>
        </div>

        {activeTab === 'data' && (
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search records..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(0);
              }}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-brand-500"
            />
          </div>
        )}
      </div>

      {/* Tab 1: Column Schema and Stats */}
      {activeTab === 'columns' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profile.columns.map((col, idx) => (
            <div 
              key={idx}
              className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white text-sm">{col.name}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${typeColor(col.type)}`}>
                      {col.type}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {col.null_count > 0 ? (
                      <span className="text-[11px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20 font-medium">
                        {col.null_count} nulls ({col.null_pct}%)
                      </span>
                    ) : (
                      <span className="text-[11px] text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full border border-emerald-400/20 font-medium">
                        0 nulls
                      </span>
                    )}
                  </div>
                </div>

                {/* Uniqueness & Cardinality */}
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 mb-3 bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/80">
                  <div>
                    <span className="text-slate-400">Unique Values: </span>
                    <span className="font-semibold text-slate-200">{col.unique_count.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Cardinality: </span>
                    <span className="font-semibold text-slate-200">{col.unique_pct}%</span>
                  </div>
                </div>

                {/* Numeric Statistics Breakdown */}
                {col.type === 'Numeric' && col.stats && col.stats.mean !== undefined && (
                  <div className="grid grid-cols-4 gap-2 text-[11px] text-slate-300 bg-slate-950/50 p-2.5 rounded-xl border border-slate-800 mb-3">
                    <div>
                      <span className="text-slate-400 block text-[10px]">MEAN</span>
                      <span className="font-mono font-semibold">{col.stats.mean}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">MEDIAN</span>
                      <span className="font-mono font-semibold">{col.stats.median}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">MIN</span>
                      <span className="font-mono font-semibold">{col.stats.min}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">MAX</span>
                      <span className="font-mono font-semibold">{col.stats.max}</span>
                    </div>
                  </div>
                )}

                {/* Mini Distribution Bars */}
                {col.distribution && col.distribution.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Frequency Breakdown
                    </span>
                    {col.distribution.slice(0, 4).map((dist, dIdx) => {
                      const maxCount = Math.max(...col.distribution.map(d => d.count)) || 1;
                      const pct = Math.round((dist.count / maxCount) * 100);
                      return (
                        <div key={dIdx} className="space-y-0.5">
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span className="truncate max-w-[180px]">{dist.label}</span>
                            <span className="font-mono">{dist.count.toLocaleString()}</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-brand-500/80 rounded-full" 
                              style={{ width: `${pct}%` }} 
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Sample values chips */}
              <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto text-[11px] text-slate-400">
                <span className="shrink-0 text-slate-400">Samples:</span>
                {col.sample_values.map((s, sIdx) => (
                  <span key={sIdx} className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono truncate max-w-[120px]">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Raw Data Table */}
      {activeTab === 'data' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-[11px]">#</th>
                  {profile.columns.map((c, i) => (
                    <th key={i} className="px-4 py-3 font-mono text-[11px] whitespace-nowrap">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {currentRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-2.5 text-slate-400 font-mono">
                      {page * rowsPerPage + rIdx + 1}
                    </td>
                    {profile.columns.map((col, cIdx) => (
                      <td key={cIdx} className="px-4 py-2.5 whitespace-nowrap font-mono text-slate-200">
                        {row[col.name] !== null && row[col.name] !== undefined ? (
                          String(row[col.name])
                        ) : (
                          <span className="text-amber-500/80 italic">null</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>
              Showing {page * rowsPerPage + 1} to {Math.min((page + 1) * rowsPerPage, filteredPreviewRows.length)} of {filteredPreviewRows.length} records
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-semibold text-slate-200">
                Page {page + 1} of {totalPages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
