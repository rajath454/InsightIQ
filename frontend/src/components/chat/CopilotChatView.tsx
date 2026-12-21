import React, { useState, useRef, useEffect } from 'react';
import Plot from 'react-plotly.js';
import { 
  Send, 
  Sparkles, 
  Terminal, 
  ShieldCheck, 
  HelpCircle, 
  TrendingUp, 
  Loader2
} from 'lucide-react';
import type { CopilotMessage, DatasetMeta } from '../../types';
import { api } from '../../services/api';

interface CopilotChatViewProps {
  dataset: DatasetMeta;
}

const generateMsgId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export const CopilotChatView: React.FC<CopilotChatViewProps> = ({ dataset }) => {
  const [inputQuestion, setInputQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome',
      sender: 'copilot',
      timestamp: 'Just now',
      question: 'InsightIQ Copilot Initialized',
      query: 'SELECT * FROM dataset LIMIT 5',
      success: true,
      fact: `Connected to dataset '${dataset.name}' (${dataset.row_count.toLocaleString()} rows). Ready for natural-language analytical exploration.`,
      calculation: 'Defensive sqlglot AST sandboxing enabled. All queries run in a read-only environment.',
      interpretation: 'You can ask any analytical question or write custom SQL to extract insights with verified computations.',
      recommendation: 'Click one of the suggested prompts below or ask a custom question about revenue, segments, anomalies, or trends.',
      execution_time_ms: 1.2,
      chart_config: null,
    }
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Suggested prompts depending on dataset
  const suggestions = React.useMemo(() => {
    const id = dataset.id.toLowerCase();
    if (id.includes('ecommerce')) {
      return [
        "What are the top 5 revenue categories?",
        "Show monthly profit trend",
        "Which sub-category has the lowest profit margin?",
        "What is the revenue breakdown by region?"
      ];
    }
    if (id.includes('customer')) {
      return [
        "Show top 10 customers by spend",
        "What is the customer volume by loyalty tier?",
        "Which channel drives the highest revenue?",
        "Show revenue breakdown by city"
      ];
    }
    if (id.includes('inventory')) {
      return [
        "Which SKUs are below reorder point?",
        "Show stock count by warehouse",
        "Which categories have the highest total stock?",
        "What is the average unit cost by category?"
      ];
    }
    if (id.includes('food')) {
      return [
        "Which cuisine is the most popular by orders?",
        "What is the average delivery time per cuisine?",
        "Which cuisine receives the highest driver tips?",
        "Show delivery status volume breakdown"
      ];
    }
    return [
      "Show high-value anomaly transactions",
      "What is the transaction volume by type?",
      "Show highest balance accounts",
      "Summarize transactions by merchant category"
    ];
  }, [dataset]);

  const handleSend = async (questionText?: string) => {
    const q = (questionText || inputQuestion).trim();
    if (!q || loading) return;

    setInputQuestion('');
    
    // User message
    const userMsg: CopilotMessage = {
      id: generateMsgId('user'),
      sender: 'user',
      timestamp: new Date().toLocaleTimeString(),
      question: q,
    };

    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const copilotResponse = await api.askCopilot(dataset.id, q);
      setMessages(prev => [...prev, copilotResponse]);
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: generateMsgId('error'),
          sender: 'copilot',
          timestamp: new Date().toLocaleTimeString(),
          question: q,
          success: false,
          error: err.response?.data?.detail || 'Failed to process question. Please try again.',
          fact: 'Query generation or execution encountered an error.',
          calculation: 'AST sandboxing rejected or failed to parse query.',
          interpretation: 'Unable to compute answer on the active dataset.',
          recommendation: 'Check column names in the Data Profiler tab.',
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const darkLayoutDefaults = {
    paper_bgcolor: 'transparent',
    plot_bgcolor: 'transparent',
    font: { color: '#94a3b8', family: 'Inter, sans-serif', size: 11 },
    margin: { t: 30, r: 15, l: 35, b: 40 },
    xaxis: { gridcolor: '#1e293b' },
    yaxis: { gridcolor: '#1e293b' },
    autosize: true,
  };

  return (
    <div className="flex flex-col h-[750px] rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-2xl animate-in fade-in duration-300">
      
      {/* Top Header */}
      <div className="px-6 py-3.5 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-brand-500/10 text-brand-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              AI Business Intelligence Copilot
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Grounded Truth
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Querying <span className="font-mono text-slate-300 font-medium">{dataset.name}</span> with AST SQL verification
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[11px] text-slate-400 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Read-Only AST Guard</span>
        </div>
      </div>

      {/* Chat Messages Container */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((msg) => (
          <div 
            key={msg.id} 
            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            {msg.sender === 'user' ? (
              <div className="max-w-xl px-4 py-2.5 rounded-2xl bg-brand-500 text-slate-950 font-medium text-xs sm:text-sm shadow-md">
                {msg.question}
              </div>
            ) : (
              <div className="max-w-3xl w-full space-y-3.5">
                
                {/* Copilot Header / Query Badge */}
                {msg.query && (
                  <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-xs font-mono">
                    <div className="flex items-center gap-2 overflow-x-auto text-brand-400">
                      <Terminal className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                      <span className="truncate">{msg.query}</span>
                    </div>
                    {msg.execution_time_ms !== undefined && (
                      <span className="text-[10px] text-slate-400 shrink-0 ml-2 font-sans bg-slate-900 px-2 py-0.5 rounded">
                        {msg.execution_time_ms} ms
                      </span>
                    )}
                  </div>
                )}

                {/* 4-Part Grounded Insight Container */}
                <div className="p-5 rounded-2xl bg-slate-950/50 border border-slate-800/90 space-y-3 text-xs">
                  
                  {/* 1. FACT */}
                  {msg.fact && (
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 shrink-0">
                        FACT
                      </div>
                      <p className="text-slate-100 font-semibold leading-relaxed">
                        {msg.fact}
                      </p>
                    </div>
                  )}

                  {/* 2. CALCULATION */}
                  {msg.calculation && (
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-400 shrink-0">
                        CALC
                      </div>
                      <p className="text-slate-300 font-mono text-[11px] leading-relaxed">
                        {msg.calculation}
                      </p>
                    </div>
                  )}

                  {/* 3. INTERPRETATION */}
                  {msg.interpretation && (
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-400 shrink-0">
                        ANALYSIS
                      </div>
                      <p className="text-slate-300 leading-relaxed">
                        {msg.interpretation}
                      </p>
                    </div>
                  )}

                  {/* 4. RECOMMENDATION */}
                  {msg.recommendation && (
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-400 shrink-0">
                        ACTION
                      </div>
                      <p className="text-slate-200 font-medium leading-relaxed">
                        {msg.recommendation}
                      </p>
                    </div>
                  )}

                </div>

                {/* Inline Plotly Dynamic Chart if available */}
                {msg.chart_config && (
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                    <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-2">
                      <TrendingUp className="w-3.5 h-3.5 text-brand-400" />
                      {msg.chart_config.title}
                    </div>
                    <div className="w-full h-56">
                      <Plot
                        data={[
                          msg.chart_config.type === 'pie' ? {
                            labels: msg.chart_config.x,
                            values: msg.chart_config.y,
                            type: 'pie',
                            hole: 0.5,
                            marker: { colors: ['#22c55e', '#38bdf8', '#a855f7', '#f59e0b', '#ec4899'] },
                          } : msg.chart_config.type === 'line' ? {
                            x: msg.chart_config.x,
                            y: msg.chart_config.y,
                            type: 'scatter',
                            mode: 'lines+markers',
                            line: { color: '#38bdf8', width: 2.5 },
                            marker: { size: 6, color: '#0284c7' },
                          } : {
                            x: msg.chart_config.x,
                            y: msg.chart_config.y,
                            type: 'bar',
                            marker: { color: '#22c55e', opacity: 0.9 },
                          }
                        ]}
                        layout={{
                          ...darkLayoutDefaults,
                          margin: { t: 10, r: 10, l: 40, b: 40 },
                        }}
                        useResizeHandler={true}
                        className="w-full h-full"
                        config={{ responsive: true, displayModeBar: false }}
                      />
                    </div>
                  </div>
                )}

                {/* Tabular Result Snippet */}
                {msg.rows && msg.rows.length > 0 && (
                  <div className="rounded-xl border border-slate-800 overflow-x-auto bg-slate-950/40">
                    <table className="w-full text-left text-[11px] text-slate-300">
                      <thead className="bg-slate-950 text-slate-400 font-mono">
                        <tr>
                          {msg.columns?.map((c, i) => (
                            <th key={i} className="px-3 py-2 border-b border-slate-800">{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/50 font-mono">
                        {msg.rows.slice(0, 5).map((r, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-800/30">
                            {msg.columns?.map((col, cIdx) => (
                              <td key={cIdx} className="px-3 py-1.5 whitespace-nowrap">
                                {String(r[col] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-slate-950/50 border border-slate-800 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 text-brand-400 animate-spin" />
            <span>Validating AST Abstract Syntax Tree & running read-only SQL calculation...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Prompts Bar */}
      <div className="px-6 py-2.5 bg-slate-950/80 border-t border-slate-800/80 overflow-x-auto flex items-center gap-2">
        <span className="text-[11px] font-semibold text-slate-400 shrink-0 flex items-center gap-1">
          <HelpCircle className="w-3.5 h-3.5 text-brand-400" />
          Suggested:
        </span>
        {suggestions.map((s, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(s)}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 hover:text-white shrink-0 transition-colors"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <div className="p-4 bg-slate-950 border-t border-slate-800">
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputQuestion}
            onChange={(e) => setInputQuestion(e.target.value)}
            placeholder={`Ask any analytical question about ${dataset.name}... (e.g. "What is the average delivery time?")`}
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 transition-colors"
          />
          <button
            type="submit"
            disabled={!inputQuestion.trim() || loading}
            className="p-2.5 rounded-xl bg-brand-500 hover:bg-brand-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 transition-all shadow-md shadow-brand-500/20"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

    </div>
  );
};
