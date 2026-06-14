'use client';

import { useEffect, useState } from 'react';
import { api, FinancialReport } from '@/lib/api';
import { 
  FileText, Search, Download, Calendar, ExternalLink, 
  HelpCircle, RefreshCw, Filter 
} from 'lucide-react';

export default function FilingsPage() {
  const [reports, setReports] = useState<FinancialReport[]>([]);
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReportsData = async () => {
    try {
      const reportsData = await api.getReports(
        search || undefined, 
        selectedType || undefined,
        100
      );
      setReports(reportsData);
    } catch (err) {
      console.error("Error loading filings:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReportsData();
  }, [selectedType]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    fetchReportsData();
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchReportsData();
  };

  const reportTypes = [
    { value: 'annual', label: 'Annual Reports' },
    { value: 'quarterly', label: 'Quarterly Reports' },
    { value: 'first-quarter', label: 'First Quarter' },
    { value: 'half-yearly', label: 'Half Yearly' },
    { value: 'third-quarter', label: 'Third Quarter' }
  ];

  return (
    <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '2rem 1.5rem', minHeight: '100vh' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
            Corporate <span style={{ color: 'var(--primary-neon)' }}>Filings</span> Browser
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Access and download VLM processed financial statements and annual reports.</p>
        </div>
        <button 
          onClick={handleRefresh}
          className="btn-3d secondary" 
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '10px 20px', fontSize: '0.9rem' }}
          disabled={refreshing}
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Syncing...' : 'Sync Filings'}
        </button>
      </div>

      {/* Search and Filter Panel */}
      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '260px', position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '15px', color: 'var(--text-muted)' }} />
            <input 
              type="text" 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filings by stock symbol (e.g., LUCK, EPCL)..." 
              className="input-field"
              style={{ paddingLeft: '48px', height: '48px' }}
            />
          </div>
          
          <div style={{ width: '220px', minWidth: '180px' }}>
            <select 
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                setLoading(true);
              }}
              className="input-field"
              style={{ height: '48px', appearance: 'none', backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%238abf9d\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpolyline points=\'6 9 12 15 18 9\'%3E%3C/polyline%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 16px center', backgroundSize: '16px' }}
            >
              <option value="">All Statement Types</option>
              {reportTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn-3d" style={{ padding: '0 24px', height: '48px' }}>
            Filter Filings
          </button>
        </form>
      </div>

      {/* Main Filings List */}
      <div className="glass-panel" style={{ padding: '2rem' }}>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '6rem 0', gap: '1rem' }}>
            <div style={{ width: '40px', height: '40px', border: '3px solid var(--border-color)', borderTop: '3px solid var(--primary-neon)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
            <span style={{ color: 'var(--text-muted)' }}>Retrieving processed corporate filings...</span>
          </div>
        ) : reports.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 0', color: 'var(--text-muted)', gap: '1rem' }}>
            <HelpCircle size={40} />
            <p>No financial reports or statements found matching the specified query.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.5rem' }}>
            {reports.map((rep) => (
              <div 
                key={rep.id} 
                className="glass-panel" 
                style={{ 
                  padding: '1.5rem', 
                  backgroundColor: 'rgba(0,0,0,0.3)', 
                  display: 'flex', 
                  flexDirection: 'column', 
                  justifyContent: 'space-between',
                  height: '100%',
                  minHeight: '200px',
                  boxShadow: 'none',
                  transition: 'border-color 0.25s ease'
                }}
                onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--primary-neon)'}
                onMouseOut={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <span style={{ 
                      fontSize: '1rem', 
                      fontWeight: 800, 
                      color: 'var(--primary-neon)',
                      textShadow: '0 0 10px rgba(0, 255, 65, 0.2)' 
                    }}>
                      {rep.symbol}
                    </span>
                    <span style={{ 
                      fontSize: '0.75rem', 
                      padding: '3px 8px', 
                      borderRadius: '6px', 
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-muted)',
                      textTransform: 'uppercase',
                      fontWeight: 700 
                    }}>
                      {rep.report_type}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, lineHeight: 1.4, color: 'var(--text-main)', marginBottom: '1rem' }}>
                    {rep.title || `${rep.symbol} Financial Statement`}
                  </h3>
                </div>

                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Calendar size={13} />
                    Period: {rep.period_end}
                  </span>
                  
                  {rep.pdf_url && (
                    <a 
                      href={rep.pdf_url} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="btn-3d secondary"
                      style={{ 
                        padding: '6px 12px', 
                        fontSize: '0.75rem', 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '0.25rem',
                        boxShadow: 'none'
                      }}
                    >
                      View statement <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <style jsx global>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1.5s linear infinite;
        }
      `}</style>
    </div>
  );
}
