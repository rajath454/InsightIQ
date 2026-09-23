import React, { useState, useEffect } from 'react';
import Plot from 'react-plotly.js';
import { 
  Users, 
  AlertTriangle, 
  ShieldAlert, 
  Loader2 
} from 'lucide-react';
import type { RFMReport, AnomalyReport, DatasetMeta } from '../../types';
import { api } from '../../services/api';

interface AdvancedAnalyticsViewProps {
  dataset: DatasetMeta;
}

export const AdvancedAnalyticsView: React.FC<AdvancedAnalyticsViewProps> = ({ dataset }) => {
  const [rfm, setRfm] = useState<RFMReport | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function loadAnalytics() {
      setLoading(true);
      try {
        const [rfmData, anomalyData] = await Promise.all([
          api.getRFM(dataset.id),
          api.getAnomalies(dataset.id),
        ]);
        if (mounted) {
          setRfm(rfmData);
          setAnomalies(anomalyData);
        }
      } catch (err) {
        console.error('Failed to load advanced analytics:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadAnalytics();
    return () => { mounted = false; };
  }, [dataset.id]);

  if (loading) {
    return (
      <div className="p-12 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center text-slate-400">
        <Loader2 className="w-8 h-8 text-brand-400 animate-spin mb-3" />
        <span className="text-sm font-medium">Computing RFM Customer Quantiles & Statistical Anomalies...</span>
      </div>
    );
  }

  const darkLayoutDefaults = {
    paper_bgcolor: 'transparent',
    plot_bgcolor: 'transparent',
    font: { color: '#94a3b8', family: 'Inter, sans-serif', size: 11 },
    margin: { t: 20, r: 15, l: 35, b: 35 },
    autosize: true,
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* 1. RFM Customer Intelligence Section */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-400 mb-1">
              <Users className="w-3.5 h-3.5" />
              Behavioral Customer Segmentation
            </div>
            <h3 className="text-xl font-bold text-white">RFM Quantile Intelligence</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Segments customers by Recency (days since last order), Frequency (total visits), and Monetary value.
            </p>
          </div>
          {rfm?.supported && rfm.total_customers && (
            <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 font-mono">
              <span className="text-emerald-400 font-bold">{rfm.total_customers}</span> Active Accounts
            </div>
          )}
        </div>

        {rfm && rfm.supported ? (
          <div className="space-y-6">
            
            {/* Segments Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {rfm.segments.map((seg, idx) => (
                <div 
                  key={idx}
                  className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between"
                  style={{ borderTop: `3px solid ${seg.color}` }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-white">{seg.segment}</span>
                      <span className="text-xs font-mono font-bold" style={{ color: seg.color }}>
                        {seg.percentage}%
                      </span>
                    </div>
                    <div className="text-lg font-mono font-extrabold text-slate-100 mt-2">
                      {seg.count} <span className="text-xs font-normal text-slate-400">users</span>
                    </div>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Avg Spend:</span>
                      <span className="font-mono text-slate-200">${seg.avg_monetary.toFixed(0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Avg Orders:</span>
                      <span className="font-mono text-slate-200">{seg.avg_frequency}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* RFM Bar Chart */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800">
              <div className="w-full h-56">
                <Plot
                  data={[
                    {
                      x: rfm.segments.map(s => s.segment),
                      y: rfm.segments.map(s => s.count),
                      type: 'bar',
                      marker: {
                        color: rfm.segments.map(s => s.color),
                      },
                    }
                  ]}
                  layout={{
                    ...darkLayoutDefaults,
                    xaxis: { gridcolor: '#1e293b' },
                    yaxis: { gridcolor: '#1e293b' },
                  }}
                  useResizeHandler={true}
                  className="w-full h-full"
                  config={{ responsive: true, displayModeBar: false }}
                />
              </div>
            </div>

            {/* Sample Customers Table */}
            {rfm.sample_customers && rfm.sample_customers.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Sample Account RFM Quantile Scores
                </h4>
                <div className="rounded-xl border border-slate-800 overflow-x-auto bg-slate-950/40">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-950 text-slate-400 font-mono text-[11px]">
                      <tr>
                        <th className="px-4 py-2.5">Customer ID</th>
                        <th className="px-4 py-2.5">Recency (Days)</th>
                        <th className="px-4 py-2.5">Frequency</th>
                        <th className="px-4 py-2.5">Monetary Spend</th>
                        <th className="px-4 py-2.5">R-F-M Score</th>
                        <th className="px-4 py-2.5">Classification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                      {rfm.sample_customers.slice(0, 6).map((c, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30">
                          <td className="px-4 py-2 font-bold text-white">
                            {c.customer_id || c.account_number || `CUST-${idx}`}
                          </td>
                          <td className="px-4 py-2">{c.recency}d</td>
                          <td className="px-4 py-2">{c.frequency}</td>
                          <td className="px-4 py-2">${Number(c.monetary || 0).toLocaleString()}</td>
                          <td className="px-4 py-2">
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-brand-400">
                              {c.r_score}-{c.f_score}-{c.m_score}
                            </span>
                          </td>
                          <td className="px-4 py-2 font-semibold">
                            <span className="text-slate-200">{c.segment}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>
        ) : (
          <div className="p-6 rounded-xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-400">
            {rfm?.message || 'RFM analysis is tailored for customer and transaction datasets.'}
          </div>
        )}
      </div>

      {/* 2. Anomaly Detection Section */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400 mb-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              Unsupervised Statistical Outlier Surveillance
            </div>
            <h3 className="text-xl font-bold text-white">Outlier & Anomaly Surveillance</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Identifies records deviating significantly beyond standard normal distributions (&gt;2.5σ Z-score).
            </p>
          </div>
          {anomalies?.supported && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-xl border border-rose-500/30 font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                {anomalies.total_anomalies_detected} Anomalies ({anomalies.anomaly_percentage}%)
              </span>
            </div>
          )}
        </div>

        {anomalies && anomalies.supported && anomalies.anomalies.length > 0 ? (
          <div>
            <div className="rounded-xl border border-slate-800 overflow-x-auto bg-slate-950/40">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 text-slate-400 font-mono text-[11px]">
                  <tr>
                    {Object.keys(anomalies.anomalies[0]).slice(0, 7).map((colName, cIdx) => (
                      <th key={cIdx} className="px-4 py-2.5 whitespace-nowrap">{colName}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                  {anomalies.anomalies.slice(0, 10).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-rose-950/10 transition-colors">
                      {Object.keys(anomalies.anomalies[0]).slice(0, 7).map((colName, cIdx) => {
                        const val = row[colName];
                        const isTarget = colName === anomalies.target_column;
                        return (
                          <td key={cIdx} className={`px-4 py-2 whitespace-nowrap ${isTarget ? 'text-rose-400 font-bold bg-rose-500/5' : 'text-slate-300'}`}>
                            {String(val ?? '')}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-400">
            {anomalies?.message || 'No abnormal variance detected.'}
          </div>
        )}
      </div>

    </div>
  );
};
