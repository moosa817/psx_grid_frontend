'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { api, StockDetail, PipelineStatus, Announcement, IndexDetail } from '@/lib/api';
import { 
  TrendingUp, TrendingDown, Search, ArrowUpRight, ArrowDownRight, 
  Activity, Clock, FileText, CheckCircle, AlertCircle, RefreshCw 
} from 'lucide-react';

export default function MarketsPage() {
  const [stocks, setStocks] = useState<StockDetail[]>([]);
  const [industries, setIndustries] = useState<string[]>([]);
  const [pipeline, setPipeline] = useState<PipelineStatus | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [indices, setIndices] = useState<IndexDetail[]>([]);
  
  const [search, setSearch] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAllData = async () => {
    try {
      const [stocksData, indData, pipeData, annData, indicesData] = await Promise.all([
        api.getStocks(search || undefined, selectedIndustry || undefined),
        api.getIndustries(),
        api.getPipelineStatus(),
        api.getAnnouncements(undefined, undefined, 8),
        api.getIndices()
      ]);

      setStocks(stocksData);
      setIndustries(indData);
      setPipeline(pipeData);
      setAnnouncements(annData);
      setIndices(indicesData);
    } catch (err) {
      console.error("Error loading markets dashboard data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [selectedIndustry]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    fetchAllData();
  };

  const triggerRefresh = () => {
    setRefreshing(true);
    fetchAllData();
  };

  // Indices fetched from DB

  return (
    <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '2rem 1.5rem', minHeight: '100vh' }}>
      
      {/* Top Header Section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.02em', textShadow: '0 0 20px rgba(0, 255, 65, 0.1)' }}>
            PSX Market <span style={{ color: 'var(--primary-neon)' }}>Terminal</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Real-time stock summaries, filings status, and index performance.</p>
        </div>
        <button 
          onClick={triggerRefresh}
          className="btn-3d secondary" 
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '10px 20px', fontSize: '0.9rem' }}
          disabled={refreshing}
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Syncing...' : 'Sync Terminal'}
        </button>
      </div>

      {/* Index Values Cards (Live database values) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem', marginBottom: '2.5rem' }}>
        {indices.map((idx) => {
          const isUp = (idx.change ?? 0) >= 0;
          const formattedValue = idx.latest_value !== undefined && idx.latest_value !== null
            ? idx.latest_value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : '—';
          const formattedChange = idx.change !== undefined && idx.change !== null
            ? `${isUp ? '+' : ''}${idx.change.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : '—';
          const formattedPct = idx.pct_change !== undefined && idx.pct_change !== null
            ? `${isUp ? '+' : ''}${idx.pct_change.toFixed(2)}%`
            : '—';

          return (
            <div key={idx.code} className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
              
              {/* Highlight KSE100 Index */}
              {idx.code === 'KSE100' && (
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '3px',
                  backgroundColor: 'var(--primary-neon)',
                  boxShadow: '0 0 10px var(--primary-neon)'
                }} />
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {idx.code} Index
                  </span>
                  <h3 style={{ fontSize: '1.6rem', fontWeight: 800, margin: '0.25rem 0', color: 'var(--text-main)', fontFamily: 'monospace' }}>
                    {formattedValue}
                  </h3>
                </div>
                {idx.latest_value !== undefined && (
                  <span style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.2rem', 
                    padding: '3px 6px', 
                    borderRadius: '6px', 
                    fontSize: '0.75rem', 
                    fontWeight: 700,
                    backgroundColor: isUp ? 'rgba(0, 255, 65, 0.08)' : 'rgba(255, 59, 48, 0.08)',
                    color: isUp ? 'var(--primary-neon)' : '#ff3b30',
                    border: `1px solid ${isUp ? 'rgba(0, 255, 65, 0.15)' : 'rgba(255, 59, 48, 0.15)'}`
                  }}>
                    {isUp ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                    {formattedPct}
                  </span>
                )}
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem', fontSize: '0.8rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '140px' }} title={idx.name}>
                  {idx.name}
                </span>
                <span style={{ color: isUp ? 'var(--text-muted)' : '#ff3b30', fontFamily: 'monospace' }}>
                  {formattedChange}
                </span>
              </div>

              {idx.volume !== undefined && idx.volume > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '0.4rem', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  <span>Vol: {idx.volume.toLocaleString()}</span>
                  <span>{idx.trading_date || ''}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Main Grid Content */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem' }} className="grid-layout">
        
        {/* Left / Center Column: Stocks List and Pipeline Status */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Pipeline Status Overview */}
          {pipeline && (
            <div className="glass-panel" style={{ padding: '1.5rem 2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <Activity style={{ color: 'var(--primary-neon)' }} size={20} />
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>VLM File Extraction Pipeline</h2>
                </div>
                <Link href="/pipeline" style={{ fontSize: '0.85rem', color: 'var(--primary-neon)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  Detail Status <ArrowUpRight size={14} />
                </Link>
              </div>

              {/* Progress Bar */}
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                  <span>Extraction Progress</span>
                  <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                    {((pipeline.processed_count / pipeline.total_files) * 100).toFixed(2)}% Done
                  </span>
                </div>
                <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                  <div style={{ 
                    width: `${(pipeline.processed_count / pipeline.total_files) * 100}%`, 
                    height: '100%', 
                    backgroundColor: 'var(--primary-neon)', 
                    boxShadow: '0 0 10px var(--primary-neon)',
                    transition: 'width 1s ease-in-out'
                  }}></div>
                </div>
              </div>

              {/* Metrics Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem' }}>
                <div style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                    <FileText size={14} /> Total
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>{pipeline.total_files.toLocaleString()}</div>
                </div>
                <div style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                    <Clock size={14} /> Pending
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-muted)' }}>{pipeline.pending_count.toLocaleString()}</div>
                </div>
                <div style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary-neon)', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                    <Activity size={14} className="animate-pulse" /> Active
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--primary-neon)' }}>{pipeline.processing_count.toLocaleString()}</div>
                </div>
                <div style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#00ff41', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                    <CheckCircle size={14} /> Parsed
                  </div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#00ff41' }}>{pipeline.processed_count.toLocaleString()}</div>
                </div>
              </div>
            </div>
          )}

          {/* Stock Search and Filter Panel */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <TrendingUp size={18} style={{ color: 'var(--primary-neon)' }} /> Listed Companies
            </h2>

            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '260px', position: 'relative' }}>
                <Search size={18} style={{ position: 'absolute', left: '16px', top: '15px', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by ticker symbol or company name..." 
                  className="input-field"
                  style={{ paddingLeft: '48px', height: '48px' }}
                />
              </div>
              
              <div style={{ width: '240px', minWidth: '200px' }}>
                <select 
                  value={selectedIndustry}
                  onChange={(e) => {
                    setSelectedIndustry(e.target.value);
                    setLoading(true);
                  }}
                  className="input-field"
                  style={{ height: '48px', appearance: 'none', backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%238abf9d\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpolyline points=\'6 9 12 15 18 9\'%3E%3C/polyline%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 16px center', backgroundSize: '16px' }}
                >
                  <option value="">All Industries</option>
                  {industries.map(ind => (
                    <option key={ind} value={ind}>{ind}</option>
                  ))}
                </select>
              </div>

              <button type="submit" className="btn-3d" style={{ padding: '0 24px', height: '48px' }}>
                Search
              </button>
            </form>

            {/* Stocks Table */}
            <div style={{ overflowX: 'auto' }}>
              {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 0', gap: '1rem' }}>
                  <div style={{ width: '40px', height: '40px', border: '3px solid var(--border-color)', borderTop: '3px solid var(--primary-neon)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Loading listed assets...</span>
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '600px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Symbol</th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Company Name</th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Industry</th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', textAlign: 'right' }}>Price (PKR)</th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', textAlign: 'right' }}>Volume</th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', textAlign: 'center' }}>Compliance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stocks.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                          No companies found matching search filters.
                        </td>
                      </tr>
                    ) : (
                      stocks.map((stock) => (
                        <tr 
                          key={stock.isin} 
                          style={{ borderBottom: '1px solid rgba(26, 44, 31, 0.5)', transition: 'background-color 0.2s ease', cursor: 'pointer' }}
                          onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.03)'}
                          onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        >
                          <td style={{ padding: '16px', fontWeight: 700 }}>
                            <Link href={`/symbol/${stock.symbol}`} style={{ color: 'var(--primary-neon)', textShadow: '0 0 10px rgba(0,255,65,0.2)' }}>
                              {stock.symbol}
                            </Link>
                          </td>
                          <td style={{ padding: '16px', color: 'var(--text-main)' }}>
                            <Link href={`/symbol/${stock.symbol}`} style={{ color: 'inherit' }}>
                              {stock.company_name}
                            </Link>
                          </td>
                          <td style={{ padding: '16px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{stock.industry || 'N/A'}</td>
                          <td style={{ padding: '16px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)' }}>
                            {stock.latest_price ? stock.latest_price.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}
                          </td>
                          <td style={{ padding: '16px', textAlign: 'right', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                            {stock.latest_volume ? stock.latest_volume.toLocaleString() : '—'}
                          </td>
                          <td style={{ padding: '16px', textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                              {stock.shariah_compliant && (
                                <span style={{ fontSize: '0.75rem', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'rgba(0, 255, 65, 0.1)', color: 'var(--primary-neon)', border: '1px solid rgba(0, 255, 65, 0.2)', fontWeight: 600 }}>Shariah</span>
                              )}
                              {!stock.is_compliant && (
                                <span style={{ fontSize: '0.75rem', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'rgba(255, 59, 48, 0.1)', color: '#ff3b30', border: '1px solid rgba(255, 59, 48, 0.2)', fontWeight: 600 }}>Non-Compliant</span>
                              )}
                              {stock.is_suspended && (
                                <span style={{ fontSize: '0.75rem', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'rgba(255, 149, 0, 0.1)', color: '#ff9500', border: '1px solid rgba(255, 149, 0, 0.2)', fontWeight: 600 }}>Suspended</span>
                              )}
                              {!stock.shariah_compliant && stock.is_compliant && !stock.is_suspended && (
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>—</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

        </div>

        {/* Right Column: Recent Announcements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          <div className="glass-panel" style={{ padding: '1.5rem', maxHeight: '100vh', overflowY: 'auto' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Clock size={16} style={{ color: 'var(--primary-neon)' }} /> Market Filings
            </h2>

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem 0' }}>
                <div style={{ width: '24px', height: '24px', border: '2px solid var(--border-color)', borderTop: '2px solid var(--primary-neon)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
              </div>
            ) : announcements.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '1rem 0' }}>No recent filings found.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {announcements.map((ann) => (
                  <div 
                    key={ann.id} 
                    style={{ 
                      padding: '1rem', 
                      backgroundColor: 'rgba(0,0,0,0.3)', 
                      borderRadius: '8px', 
                      border: '1px solid var(--border-color)', 
                      fontSize: '0.9rem',
                      transition: 'border-color 0.2s ease'
                    }}
                    onMouseOver={(e) => e.currentTarget.style.borderColor = 'rgba(0, 255, 65, 0.3)'}
                    onMouseOut={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.4rem' }}>
                      <span style={{ fontWeight: 800, color: 'var(--primary-neon)' }}>{ann.symbol}</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{ann.announcement_time || ''} {ann.announcement_date}</span>
                    </div>
                    <div style={{ color: 'var(--text-main)', fontWeight: 500, lineHeight: 1.4, marginBottom: '0.5rem' }}>{ann.title}</div>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                      {ann.pdf_url && (
                        <a href={ann.pdf_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.75rem', color: 'var(--primary-neon)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', textDecoration: 'underline' }}>
                          <FileText size={12} /> View PDF
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Spin animation injection */}
      <style jsx global>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1.5s linear infinite;
        }
        @media (min-width: 1024px) {
          .grid-layout {
            grid-template-columns: 3fr 1.1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
