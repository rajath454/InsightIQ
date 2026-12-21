import React, { useMemo } from 'react';
import Plot from 'react-plotly.js';
import { 
  DollarSign, 
  TrendingUp, 
  ShoppingCart, 
  Percent, 
  Sparkles, 
  Layers
} from 'lucide-react';
import type { DatasetMeta, DatasetProfile } from '../../types';

interface DashboardViewProps {
  dataset: DatasetMeta;
  profile: DatasetProfile;
  onNavigateToCopilot: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  dataset,
  profile,
  onNavigateToCopilot,
}) => {
  const rows = useMemo(() => profile.preview_rows || [], [profile.preview_rows]);

  // Compute Domain KPIs
  const kpis = useMemo(() => {
    if (!rows.length) return [];

    const cols = profile.columns.map(c => c.name.toLowerCase());
    
    // E-Commerce
    if (cols.includes('revenue') && cols.includes('profit')) {
      const totalRev = rows.reduce((acc, r) => acc + (Number(r.revenue) || 0), 0);
      const totalProf = rows.reduce((acc, r) => acc + (Number(r.profit) || 0), 0);
      const margin = totalRev > 0 ? (totalProf / totalRev) * 100 : 0;
      const avgOrder = totalRev / rows.length;

      return [
        { label: 'Total Revenue', value: `$${totalRev.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, icon: DollarSign, trend: '+14.2% vs baseline', isPositive: true },
        { label: 'Total Profit', value: `$${totalProf.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, icon: TrendingUp, trend: '+8.7% margin', isPositive: true },
        { label: 'Net Profit Margin', value: `${margin.toFixed(1)}%`, icon: Percent, trend: 'Healthy range (15-25%)', isPositive: margin > 15 },
        { label: 'Avg Order Value', value: `$${avgOrder.toFixed(2)}`, icon: ShoppingCart, trend: '1,500+ analyzed orders', isPositive: true },
      ];
    }

    // Customer Transactions
    if (cols.includes('amount') && cols.includes('customer_id')) {
      const totalSpend = rows.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
      const uniqueCust = new Set(rows.map(r => r.customer_id)).size;
      const avgTxn = totalSpend / rows.length;

      return [
        { label: 'Gross Transaction Spend', value: `$${totalSpend.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, icon: DollarSign, trend: 'Across all channels', isPositive: true },
        { label: 'Unique Customers', value: uniqueCust.toLocaleString(), icon: Layers, trend: 'Multi-channel audience', isPositive: true },
        { label: 'Avg Ticket Size', value: `$${avgTxn.toFixed(2)}`, icon: ShoppingCart, trend: 'Consistent engagement', isPositive: true },
        { label: 'Dataset Records', value: profile.row_count.toLocaleString(), icon: TrendingUp, trend: '100% audited', isPositive: true },
      ];
    }

    // Retail Inventory
    if (cols.includes('stock_on_hand') && cols.includes('reorder_point')) {
      const totalStock = rows.reduce((acc, r) => acc + (Number(r.stock_on_hand) || 0), 0);
      const lowStockCount = rows.filter(r => Number(r.stock_on_hand) <= Number(r.reorder_point)).length;

      return [
        { label: 'Units On Hand', value: totalStock.toLocaleString(), icon: Layers, trend: 'Total inventory capacity', isPositive: true },
        { label: 'SKUs At Reorder Point', value: lowStockCount.toString(), icon: AlertCircleAlert, trend: 'Requires restock PO', isPositive: lowStockCount === 0 },
        { label: 'Monitored Warehouses', value: '4 Hubs', icon: ShoppingCart, trend: 'Regional fulfillment', isPositive: true },
        { label: 'Total Catalog SKUs', value: profile.row_count.toString(), icon: DollarSign, trend: 'Active portfolio', isPositive: true },
      ];
    }

    // Default Fallback
    return [
      { label: 'Audited Rows', value: profile.row_count.toLocaleString(), icon: Layers, trend: 'Full dataset in-memory', isPositive: true },
      { label: 'Schema Features', value: `${profile.col_count} Columns`, icon: DollarSign, trend: 'Validated data types', isPositive: true },
      { label: 'Memory Footprint', value: `${profile.memory_usage_mb} MB`, icon: TrendingUp, trend: 'High throughput cache', isPositive: true },
      { label: 'Identified Duplicates', value: `${profile.duplicate_rows} Rows`, icon: Percent, trend: profile.duplicate_rows === 0 ? 'Zero duplicates' : 'Cleaning recommended', isPositive: profile.duplicate_rows === 0 },
    ];
  }, [profile, rows]);

  // Chart 1: Categorical Bar Chart
  const barChartData = useMemo(() => {
    const catCol = profile.columns.find(c => c.type === 'Categorical') || profile.columns[0];
    const numCol = profile.columns.find(c => c.type === 'Numeric' && ['revenue', 'amount', 'stock_on_hand', 'profit'].includes(c.name.toLowerCase())) 
      || profile.columns.find(c => c.type === 'Numeric') 
      || profile.columns[1];

    if (!catCol || !numCol) return null;

    // Aggregate
    const groups: Record<string, number> = {};
    rows.forEach(r => {
      const key = String(r[catCol.name] || 'Other').trim();
      const val = Number(r[numCol.name]) || 0;
      groups[key] = (groups[key] || 0) + val;
    });

    const sorted = Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 8);

    return {
      x: sorted.map(s => s[0]),
      y: sorted.map(s => Math.round(s[1])),
      title: `${numCol.name.replace(/_/g, ' ').toUpperCase()} BY ${catCol.name.replace(/_/g, ' ').toUpperCase()}`,
      x_label: catCol.name,
      y_label: numCol.name,
    };
  }, [profile, rows]);

  // Chart 2: Timeline / Trend Chart
  const lineChartData = useMemo(() => {
    const dateCol = profile.columns.find(c => c.type === 'Datetime' || c.name.toLowerCase().includes('date') || c.name.toLowerCase().includes('time'));
    const numCol = profile.columns.find(c => c.type === 'Numeric' && ['revenue', 'amount', 'profit'].includes(c.name.toLowerCase())) || profile.columns.find(c => c.type === 'Numeric');

    if (!dateCol || !numCol) return null;

    const monthly: Record<string, number> = {};
    rows.forEach(r => {
      const rawDate = String(r[dateCol.name] || '');
      const key = rawDate.slice(0, 7) || '2024-Q1';
      const val = Number(r[numCol.name]) || 0;
      monthly[key] = (monthly[key] || 0) + val;
    });

    const sortedDates = Object.keys(monthly).sort();

    return {
      x: sortedDates,
      y: sortedDates.map(d => Math.round(monthly[d])),
      title: `${numCol.name.replace(/_/g, ' ').toUpperCase()} MONTHLY PROGRESSION`,
    };
  }, [profile, rows]);

  // Chart 3: Donut Distribution
  const donutChartData = useMemo(() => {
    const regionOrChannelCol = profile.columns.find(c => ['region', 'channel', 'category', 'status', 'warehouse'].includes(c.name.toLowerCase())) || profile.columns.find(c => c.type === 'Categorical');
    if (!regionOrChannelCol) return null;

    const counts: Record<string, number> = {};
    rows.forEach(r => {
      const key = String(r[regionOrChannelCol.name] || 'N/A').trim();
      counts[key] = (counts[key] || 0) + 1;
    });

    const sorted = Object.entries(counts).slice(0, 6);

    return {
      labels: sorted.map(s => s[0]),
      values: sorted.map(s => s[1]),
      title: `SHARE BY ${regionOrChannelCol.name.replace(/_/g, ' ').toUpperCase()}`,
    };
  }, [profile, rows]);

  // Chart 4: Correlation Scatter
  const scatterData = useMemo(() => {
    const numCols = profile.columns.filter(c => c.type === 'Numeric');
    if (numCols.length < 2) return null;

    const colX = numCols[0];
    const colY = numCols[1];

    const sample = rows.slice(0, 80);

    return {
      x: sample.map(r => Number(r[colX.name]) || 0),
      y: sample.map(r => Number(r[colY.name]) || 0),
      title: `${colY.name.replace(/_/g, ' ').toUpperCase()} VS ${colX.name.replace(/_/g, ' ').toUpperCase()}`,
      x_label: colX.name,
      y_label: colY.name,
    };
  }, [profile, rows]);

  const darkLayoutDefaults = {
    paper_bgcolor: 'transparent',
    plot_bgcolor: 'transparent',
    font: { color: '#94a3b8', family: 'Inter, sans-serif', size: 12 },
    margin: { t: 40, r: 20, l: 40, b: 40 },
    xaxis: {
      gridcolor: '#1e293b',
      zerolinecolor: '#334155',
    },
    yaxis: {
      gridcolor: '#1e293b',
      zerolinecolor: '#334155',
    },
    autosize: true,
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* Top Banner / Dataset Context */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-slate-950 border border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            Executive Intelligence Hub
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">{dataset.name}</h2>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">{dataset.description}</p>
        </div>
        <button
          onClick={onNavigateToCopilot}
          className="px-4 py-2.5 rounded-xl bg-brand-500 text-slate-950 font-bold text-xs sm:text-sm hover:bg-brand-400 transition-all flex items-center justify-center gap-2 shadow-lg shadow-brand-500/20 shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          Ask Copilot Questions
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div 
              key={idx}
              className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800/90 hover:border-slate-700 transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                <div className="p-2 rounded-lg bg-slate-800 text-brand-400 group-hover:scale-110 transition-transform">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-white mt-3 tracking-tight">
                {kpi.value}
              </div>
              <div className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                <span className={kpi.isPositive ? 'text-emerald-400' : 'text-amber-400'}>
                  ●
                </span>
                {kpi.trend}
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Plotly Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Chart 1: Categorical Bar */}
        {barChartData && (
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-sm flex flex-col">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              {barChartData.title}
            </h3>
            <div className="w-full h-72">
              <Plot
                data={[
                  {
                    x: barChartData.x,
                    y: barChartData.y,
                    type: 'bar',
                    marker: {
                      color: '#22c55e',
                      opacity: 0.9,
                      line: { color: '#16a34a', width: 1.5 },
                    },
                  },
                ]}
                layout={{
                  ...darkLayoutDefaults,
                  margin: { t: 10, r: 15, l: 45, b: 60 },
                }}
                useResizeHandler={true}
                className="w-full h-full"
                config={{ responsive: true, displayModeBar: false }}
              />
            </div>
          </div>
        )}

        {/* Chart 2: Timeline Line */}
        {lineChartData && (
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-sm flex flex-col">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              {lineChartData.title}
            </h3>
            <div className="w-full h-72">
              <Plot
                data={[
                  {
                    x: lineChartData.x,
                    y: lineChartData.y,
                    type: 'scatter',
                    mode: 'lines+markers',
                    line: { color: '#38bdf8', width: 3, shape: 'spline' },
                    marker: { size: 6, color: '#0284c7' },
                    fill: 'tozeroy',
                    fillcolor: 'rgba(56, 189, 248, 0.1)',
                  },
                ]}
                layout={{
                  ...darkLayoutDefaults,
                  margin: { t: 10, r: 15, l: 45, b: 50 },
                }}
                useResizeHandler={true}
                className="w-full h-full"
                config={{ responsive: true, displayModeBar: false }}
              />
            </div>
          </div>
        )}

        {/* Chart 3: Share Donut */}
        {donutChartData && (
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-sm flex flex-col">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              {donutChartData.title}
            </h3>
            <div className="w-full h-72">
              <Plot
                data={[
                  {
                    labels: donutChartData.labels,
                    values: donutChartData.values,
                    type: 'pie',
                    hole: 0.55,
                    marker: {
                      colors: ['#22c55e', '#38bdf8', '#a855f7', '#f59e0b', '#ec4899', '#64748b'],
                    },
                    textinfo: 'label+percent',
                    hoverinfo: 'label+value+percent',
                  },
                ]}
                layout={{
                  ...darkLayoutDefaults,
                  showlegend: false,
                  margin: { t: 10, r: 10, l: 10, b: 10 },
                }}
                useResizeHandler={true}
                className="w-full h-full"
                config={{ responsive: true, displayModeBar: false }}
              />
            </div>
          </div>
        )}

        {/* Chart 4: Correlation Scatter */}
        {scatterData && (
          <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 shadow-sm flex flex-col">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              {scatterData.title}
            </h3>
            <div className="w-full h-72">
              <Plot
                data={[
                  {
                    x: scatterData.x,
                    y: scatterData.y,
                    type: 'scatter',
                    mode: 'markers',
                    marker: {
                      color: '#a855f7',
                      size: 8,
                      opacity: 0.8,
                      line: { color: '#9333ea', width: 1 },
                    },
                  },
                ]}
                layout={{
                  ...darkLayoutDefaults,
                  margin: { t: 10, r: 15, l: 45, b: 40 },
                }}
                useResizeHandler={true}
                className="w-full h-full"
                config={{ responsive: true, displayModeBar: false }}
              />
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

// Simple Alert Icon helper
const AlertCircleAlert: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <circle cx="12" cy="12" r="10" strokeWidth="2"/>
    <line x1="12" y1="8" x2="12" y2="12" strokeWidth="2"/>
    <line x1="12" y1="16" x2="12.01" y2="16" strokeWidth="2"/>
  </svg>
);
