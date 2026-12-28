import { useState, useEffect, useCallback } from 'react';
import { 
  BarChart3, 
  Search, 
  ShieldCheck, 
  Sparkles, 
  Wrench, 
  Users, 
  Loader2,
  AlertCircle
} from 'lucide-react';
import type { 
  DatasetMeta, 
  DatasetProfile, 
  QualityReport, 
  AuditEntry 
} from './types';
import { api } from './services/api';
import { Navbar } from './components/common/Navbar';
import { DashboardView } from './components/dashboard/DashboardView';
import { ProfilingView } from './components/profiling/ProfilingView';
import { QualityView } from './components/quality/QualityView';
import { CleaningStudioView } from './components/quality/CleaningStudioView';
import { CopilotChatView } from './components/chat/CopilotChatView';
import { AdvancedAnalyticsView } from './components/dashboard/AdvancedAnalyticsView';

type ActiveTab = 'dashboard' | 'profiling' | 'quality' | 'cleaning' | 'copilot' | 'advanced';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [datasets, setDatasets] = useState<DatasetMeta[]>([]);
  const [activeDatasetId, setActiveDatasetId] = useState<string>('ecommerce_sales');
  
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [quality, setQuality] = useState<QualityReport | null>(null);
  const [auditHistory, setAuditHistory] = useState<AuditEntry[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load specific dataset data
  const loadDatasetData = useCallback(async (datasetId: string) => {
    setLoading(true);
    setError(null);
    try {
      const [p, q, history] = await Promise.all([
        api.getDatasetProfile(datasetId),
        api.getDatasetQuality(datasetId),
        api.getAuditHistory(datasetId),
      ]);
      setProfile(p);
      setQuality(q);
      setAuditHistory(history);
    } catch (err: any) {
      console.error('Failed to load dataset details:', err);
      setError(`Failed to load dataset '${datasetId}'.`);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial Load: Fetch all datasets
  useEffect(() => {
    async function init() {
      try {
        const fetchedDatasets = await api.getDatasets();
        setDatasets(fetchedDatasets);
        if (fetchedDatasets.length > 0) {
          const defaultId = fetchedDatasets[0].id;
          setActiveDatasetId(defaultId);
          await loadDatasetData(defaultId);
        }
      } catch (err: any) {
        console.error('Initialization error:', err);
        setError('Failed to connect to InsightIQ backend. Please verify FastAPI is running and accessible.');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [loadDatasetData]);

  const handleSelectDataset = (id: string) => {
    setActiveDatasetId(id);
    loadDatasetData(id);
  };

  const handleDatasetUploaded = async (newId: string) => {
    const fetched = await api.getDatasets();
    setDatasets(fetched);
    setActiveDatasetId(newId);
    await loadDatasetData(newId);
    setActiveTab('dashboard');
  };

  const activeDataset = datasets.find(d => d.id === activeDatasetId) || datasets[0];

  const tabs = [
    { id: 'dashboard', label: 'Executive Dashboard', icon: BarChart3 },
    { id: 'profiling', label: 'Data Profiling', icon: Search },
    { 
      id: 'quality', 
      label: 'Quality Audit', 
      icon: ShieldCheck, 
      badge: quality?.summary.total_issues ? `${quality.summary.total_issues}` : undefined,
      badgeColor: 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
    },
    { 
      id: 'cleaning', 
      label: 'Cleaning Studio', 
      icon: Wrench,
      badge: auditHistory.length > 0 ? `${auditHistory.length}` : undefined,
      badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
    },
    { id: 'copilot', label: 'AI Copilot (Text-to-SQL)', icon: Sparkles },
    { id: 'advanced', label: 'Advanced Intelligence', icon: Users },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-brand-500 selection:text-slate-950">
      
      {/* Top Navbar */}
      <Navbar
        datasets={datasets}
        activeDatasetId={activeDatasetId}
        onSelectDataset={handleSelectDataset}
        onDatasetUploaded={handleDatasetUploaded}
      />

      {/* Main View Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        
        {/* Navigation Tabs Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-800/80 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white border border-slate-700 shadow-md shadow-black/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-brand-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${tab.badgeColor}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Error Banner if any */}
        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button 
              onClick={() => loadDatasetData(activeDatasetId)}
              className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {/* Content Loading State */}
        {loading && !profile ? (
          <div className="py-24 flex flex-col items-center justify-center text-slate-400 space-y-3">
            <Loader2 className="w-10 h-10 text-brand-400 animate-spin" />
            <p className="text-sm font-medium">Profiling dataset and auditing data quality...</p>
          </div>
        ) : profile && quality && activeDataset ? (
          <div>
            {activeTab === 'dashboard' && (
              <DashboardView
                dataset={activeDataset}
                profile={profile}
                onNavigateToCopilot={() => setActiveTab('copilot')}
              />
            )}

            {activeTab === 'profiling' && (
              <ProfilingView profile={profile} />
            )}

            {activeTab === 'quality' && (
              <QualityView
                quality={quality}
                onNavigateToCleaning={() => setActiveTab('cleaning')}
              />
            )}

            {activeTab === 'cleaning' && (
              <CleaningStudioView
                datasetId={activeDatasetId}
                profile={profile}
                quality={quality}
                auditHistory={auditHistory}
                onDatasetUpdated={(newProf, newQual, newHist) => {
                  setProfile(newProf);
                  setQuality(newQual);
                  setAuditHistory(newHist);
                }}
              />
            )}

            {activeTab === 'copilot' && (
              <CopilotChatView dataset={activeDataset} />
            )}

            {activeTab === 'advanced' && (
              <AdvancedAnalyticsView dataset={activeDataset} />
            )}
          </div>
        ) : null}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/60 py-4 mt-12 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>InsightIQ — Business Intelligence Analytical Copilot</span>
          <span className="font-mono">AST SQL Sandboxing · Zero Hallucinations · Fact-Grounded</span>
        </div>
      </footer>

    </div>
  );
}
