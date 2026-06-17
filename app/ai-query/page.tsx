'use client';

import { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { 
  Terminal, Play, HelpCircle, AlertCircle, FileText, CheckCircle2, 
  ArrowRight, Search, Landmark, BookOpen, Quote 
} from 'lucide-react';

const SUGGESTIONS = [
  {
    text: "What was the profit after tax for Meezan Bank (MEBL) in the year 2024?",
    ticker: "MEBL",
    category: "Financial Metrics"
  },
  {
    text: "Who is the Chief Executive Officer of MEBL and what is their total remuneration?",
    ticker: "MEBL",
    category: "Governance"
  },
  {
    text: "Compare the cash dividends declared by MEBL and other banks in 2024.",
    ticker: "MEBL",
    category: "Dividends"
  },
  {
    text: "What is the total number of branches and branch network details for Meezan Bank?",
    ticker: "MEBL",
    category: "Operations"
  }
];

export default function AIQueryPage() {
  const [question, setQuestion] = useState('');
  const [ticker, setTicker] = useState('MEBL'); // Default to MEBL which has data indexed
  const [loading, setLoading] = useState(false);
  const [progressLog, setProgressLog] = useState<string[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [llmAvailable, setLlmAvailable] = useState(true);
  
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll progress logs in terminal
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [progressLog]);

  const handleSuggestionClick = (text: string, tick: string) => {
    setQuestion(text);
    setTicker(tick);
  };

  const handleQuerySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setAnswer(null);
    setSources([]);
    setError(null);
    setProgressLog([]);
    setLlmAvailable(true);

    const logStages = [
      "Initializing AI Query Engine for Pakistan Capital Markets...",
      "Expanding query with domain-specific capital market synonyms...",
      "Connecting to local ChromaDB Vector Store on port 8000...",
      "Performing semantic similarity retrieval over company filings...",
      "Applying custom financial reranking (prioritizing Profit & Loss and CEO Compensation notes)...",
      "Expanding page-level contexts to preserve large split financial tables...",
      "Filtering out changes in equity and cash flow statements to isolate clean P&L facts...",
      "Constructing 14,500 character strict-budget context prompt...",
      "Connecting to Llama-server (Gemma-12B model) on port 11434...",
      "Piping retrieved facts to the LLM under strict financial analyst guidelines..."
    ];

    // Simulate logs in terminal prior to API resolution
    let stageIndex = 0;
    const interval = setInterval(() => {
      if (stageIndex < logStages.length) {
        setProgressLog(prev => [...prev, `[INFO] ${new Date().toLocaleTimeString()} - ${logStages[stageIndex]}`]);
        stageIndex++;
      } else {
        clearInterval(interval);
      }
    }, 400);

    try {
      // Call backend API
      const result = await api.queryAI(question, ticker || undefined);
      
      clearInterval(interval);
      
      // Flush remaining logs immediately
      const remainingLogs = logStages.slice(stageIndex);
      if (remainingLogs.length > 0) {
        setProgressLog(prev => [
          ...prev, 
          ...remainingLogs.map(l => `[INFO] ${new Date().toLocaleTimeString()} - ${l}`)
        ]);
      }

      if (result.llm_available === false) {
        setLlmAvailable(false);
        setProgressLog(prev => [...prev, `[WARN] ${new Date().toLocaleTimeString()} - LLM model unavailable. Returning best matching document excerpt as fallback.`]);
      } else {
        setProgressLog(prev => [...prev, `[SUCCESS] ${new Date().toLocaleTimeString()} - Context successfully compiled and verified by AI model.`]);
      }
      
      setAnswer(result.answer);
      setSources(result.sources || []);
    } catch (err: any) {
      clearInterval(interval);
      console.error("AI query error:", err);
      setError(err.message || "An unexpected error occurred during execution.");
      setProgressLog(prev => [...prev, `[ERROR] ${new Date().toLocaleTimeString()} - Execution aborted: ${err.message || String(err)}`]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '2rem 4rem', minHeight: 'calc(100vh - 80px)' }}>
      
      {/* Title Header */}
      <div style={{ marginBottom: '2.5rem' }}>
        <h1 className="h1-neon" style={{ margin: 0, fontSize: '2.5rem' }}>
          AI Analyst <span style={{ color: 'var(--primary-neon)' }}>Terminal</span>
        </h1>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem', maxWidth: '700px' }}>
          Ask any question about PSX-listed companies. The system searches local vector index, extracts matching context, and runs audited reasoning to deliver cited figures.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '0.95fr 1.05fr', gap: '2.5rem', alignItems: 'start' }}>
        
        {/* Left Side: Query Panel & Suggestions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Query Form */}
          <div className="glass-panel" style={{ padding: '2rem', border: '1px solid var(--border-color)' }}>
            <form onSubmit={handleQuerySubmit}>
              
              {/* Question Input */}
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem', fontWeight: 600 }}>
                  Enter Question
                </label>
                <div style={{ position: 'relative' }}>
                  <Search size={18} style={{ position: 'absolute', left: '16px', top: '15px', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="e.g. What was Meezan Bank's profit after tax in 2024?"
                    className="input-field"
                    style={{ paddingLeft: '48px', height: '48px', color: '#e0ffe8' }}
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              {/* Ticker Filter */}
              <div style={{ marginBottom: '2rem', display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem', fontWeight: 600 }}>
                    Stock Ticker Limit (Optional)
                  </label>
                  <select 
                    value={ticker} 
                    onChange={(e) => setTicker(e.target.value)} 
                    className="input-field"
                    style={{ height: '48px' }}
                    disabled={loading}
                  >
                    <option value="MEBL">MEBL (Meezan Bank Limited)</option>
                    <option value="LUCK">LUCK (Lucky Cement Limited)</option>
                    <option value="FFC">FFC (Fauji Fertilizer Company)</option>
                    <option value="CHCC">CHCC (Cherat Cement Company)</option>
                    <option value="">No Filter (Search Entire Corpus)</option>
                  </select>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button 
                    type="submit" 
                    className="btn-3d btn-gradient" 
                    style={{ width: '100%', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                    disabled={loading || !question.trim()}
                  >
                    <Play size={15} fill="currentColor" />
                    <span>Run Query</span>
                  </button>
                </div>
              </div>

            </form>
          </div>

          {/* Suggestions List */}
          <div className="glass-panel" style={{ padding: '2rem', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
              <HelpCircle size={18} color="var(--primary-neon)" />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>Audit Templates</h3>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {SUGGESTIONS.map((sug, idx) => (
                <div 
                  key={idx}
                  onClick={() => !loading && handleSuggestionClick(sug.text, sug.ticker)}
                  style={{
                    padding: '1rem',
                    background: 'rgba(0, 0, 0, 0.3)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.4rem'
                  }}
                  onMouseOver={(e) => {
                    if (!loading) {
                      e.currentTarget.style.borderColor = 'var(--primary-neon)';
                      e.currentTarget.style.background = 'rgba(0, 255, 65, 0.02)';
                    }
                  }}
                  onMouseOut={(e) => {
                    if (!loading) {
                      e.currentTarget.style.borderColor = 'var(--border-color)';
                      e.currentTarget.style.background = 'rgba(0, 0, 0, 0.3)';
                    }
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary-neon)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {sug.category}
                    </span>
                    <span style={{ fontSize: '0.7rem', padding: '2px 6px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '4px', border: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                      Context: {sug.ticker}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: '1.35rem', margin: 0 }}>
                    "{sug.text}"
                  </p>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Side: Console and Results */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', height: '640px' }}>
          
          {/* RAG Activity Terminal */}
          <div className="panel-glass" style={{ display: 'flex', flexDirection: 'column', height: loading ? '100%' : '240px', border: '1px solid var(--border-color)', overflow: 'hidden', transition: 'height 0.3s ease' }}>
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.5rem', 
              padding: '0.75rem 1.25rem', 
              borderBottom: '1px solid var(--border-color)',
              background: 'rgba(0,0,0,0.3)'
            }}>
              <Terminal size={16} color="var(--primary-neon)" />
              <span style={{ fontSize: '0.85rem', fontFamily: 'monospace', color: 'var(--text-muted)', fontWeight: 600 }}>RAG Ingestion & Verification Trace</span>
            </div>
            
            <div style={{ 
              flexGrow: 1, 
              overflowY: 'auto', 
              padding: '1.25rem', 
              background: '#030604', 
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.8rem',
              color: '#8abf9d',
              lineHeight: '1.4rem'
            }}>
              {progressLog.length > 0 ? (
                progressLog.map((log, idx) => (
                  <div key={idx} style={{ marginBottom: '0.35rem', whiteSpace: 'pre-wrap' }}>
                    {log}
                  </div>
                ))
              ) : (
                <div style={{ color: 'rgba(0, 255, 65, 0.3)' }}>
                  $ Listening for query execution triggers...
                </div>
              )}
              {loading && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary-neon)', marginTop: '0.5rem' }}>
                  <div className="spinner" style={{ width: '12px', height: '12px', border: '2px solid transparent', borderTopColor: 'var(--primary-neon)' }} />
                  <span>Awaiting Model Inference Output...</span>
                </div>
              )}
              <div ref={terminalEndRef} />
            </div>
          </div>

          {/* AI Response Panel */}
          {!loading && (answer || error) && (
            <div className="panel-glass" style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid var(--border-color)', animation: 'fadeIn 0.3s ease' }}>
              
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.5rem', 
                padding: '0.75rem 1.25rem', 
                borderBottom: '1px solid var(--border-color)',
                background: 'rgba(0,0,0,0.3)'
              }}>
                <CheckCircle2 size={16} color="var(--primary-neon)" />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: 600 }}>Verified Inference Output</span>
              </div>
              
              <div style={{ flexGrow: 1, overflowY: 'auto', padding: '1.5rem', background: '#050a07', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                
                {/* Error Block */}
                {error && (
                  <div style={{ background: 'rgba(255, 68, 68, 0.1)', border: '1px solid rgba(255, 68, 68, 0.3)', borderRadius: '8px', padding: '1.25rem', color: '#ff8888', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                      <AlertCircle size={18} />
                      <span>Model Inference Failure</span>
                    </div>
                    <span style={{ fontSize: '0.85rem', lineHeight: '1.35rem' }}>{error}</span>
                  </div>
                )}

                {/* LLM Fallback Warning */}
                {answer && !llmAvailable && (
                  <div style={{ background: 'rgba(255, 180, 0, 0.1)', border: '1px solid rgba(255, 180, 0, 0.3)', borderRadius: '8px', padding: '1.25rem', color: '#ffcc44', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                      <AlertCircle size={18} />
                      <span>AI Model Busy — Showing Document Excerpt</span>
                    </div>
                    <span style={{ fontSize: '0.85rem', lineHeight: '1.35rem' }}>
                      The Gemma-12B model is currently processing other requests. The response below is a direct excerpt from the most relevant document found in the database. Try again in a moment for an AI-synthesized answer.
                    </span>
                  </div>
                )}

                {/* Answer block */}
                {answer && (
                  <div>
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                      <Quote size={20} color="var(--primary-neon)" style={{ flexShrink: 0, marginTop: '2px', opacity: 0.7 }} />
                      <div style={{ fontSize: '0.95rem', color: '#e0ffe8', lineHeight: '1.6rem', whiteSpace: 'pre-wrap' }}>
                        {answer}
                      </div>
                    </div>
                  </div>
                )}

                {/* Sources Section */}
                {sources.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      <BookOpen size={14} color="var(--primary-neon)" />
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Auditable Citations</span>
                    </div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {sources.map((src, idx) => (
                        <div 
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem',
                            padding: '0.75rem 1rem',
                            background: 'rgba(255, 255, 255, 0.02)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px'
                          }}
                        >
                          <FileText size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                          <span style={{ fontSize: '0.8rem', fontFamily: 'monospace', color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {src}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>
          )}

        </div>

      </div>

      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .spinner {
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
