import React, { useState } from 'react';
import { 
  BarChart3, 
  Database, 
  UploadCloud, 
  ChevronDown, 
  Server
} from 'lucide-react';
import type { DatasetMeta } from '../../types';
import { UploadModal } from './UploadModal';

interface NavbarProps {
  datasets: DatasetMeta[];
  activeDatasetId: string;
  onSelectDataset: (datasetId: string) => void;
  onDatasetUploaded: (datasetId: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  datasets,
  activeDatasetId,
  onSelectDataset,
  onDatasetUploaded,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const currentDataset = datasets.find(d => d.id === activeDatasetId) || datasets[0];

  return (
    <>
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo */}
          <div className="flex items-center space-x-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-brand-600 via-brand-500 to-emerald-400 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-brand-500/20">
              <BarChart3 className="h-5 w-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-white flex items-center gap-1">
                Insight<span className="text-brand-400">IQ</span>
              </span>
            </div>
            <span className="hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-900 text-slate-400 border border-slate-800">
              BI Copilot v1.0
            </span>
          </div>

          {/* Dataset Selector Dropdown */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-sm font-medium text-slate-200 transition-all shadow-sm"
              >
                <Database className="w-4 h-4 text-brand-400" />
                <span className="max-w-[160px] sm:max-w-[220px] truncate">
                  {currentDataset?.name || "Select Dataset"}
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                  {currentDataset ? `${currentDataset.row_count} rows` : ''}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {isDropdownOpen && (
                <div 
                  className="absolute right-0 mt-2 w-80 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                  onMouseLeave={() => setIsDropdownOpen(false)}
                >
                  <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-800/80 mb-1">
                    Available Benchmarks & Datasets
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1">
                    {datasets.map((d) => {
                      const isSelected = d.id === activeDatasetId;
                      return (
                        <button
                          key={d.id}
                          onClick={() => {
                            onSelectDataset(d.id);
                            setIsDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex flex-col ${
                            isSelected 
                              ? 'bg-brand-500/10 text-brand-400 border border-brand-500/30 font-medium' 
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="font-semibold text-sm text-slate-100">{d.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {d.row_count} rows
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 truncate mt-0.5">
                            {d.category} · {d.column_count} columns
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 mt-2 border-t border-slate-800/80">
                    <button
                      onClick={() => {
                        setIsDropdownOpen(false);
                        setIsUploadOpen(true);
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium text-brand-400 bg-brand-500/10 hover:bg-brand-500/20 transition-colors"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      Upload Custom CSV/Excel
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Upload Button */}
            <button
              onClick={() => setIsUploadOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-all"
            >
              <UploadCloud className="w-3.5 h-3.5 text-slate-400" />
              Upload
            </button>

            {/* Backend Engine Live Badge */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <Server className="w-3 h-3" />
              <span>FastAPI Core Connected</span>
            </div>
          </div>
        </div>
      </header>

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={(newId) => {
          onDatasetUploaded(newId);
        }}
      />
    </>
  );
};
