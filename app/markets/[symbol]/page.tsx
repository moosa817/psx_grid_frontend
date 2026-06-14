'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { api, StockDetail, DailyPrice, StockOHLC, FinancialReport, Announcement } from '@/lib/api';
import { 
  ArrowLeft, Globe, FileText, CheckCircle2, AlertTriangle, 
  BookOpen, ExternalLink, Calendar, ShieldCheck, HelpCircle, BarChart3,
  MessageSquare, Briefcase
} from 'lucide-react';

// Dynamically import StockChart to disable SSR for window object references in lightweight-charts
const StockChart = dynamic(() => import('@/components/StockChart'), { ssr: false });

const formatLargeNumber = (num?: number) => {
  if (num === undefined || num === null || isNaN(num)) return '—';
  if (num >= 1e12) return `${(num / 1e12).toFixed(2)} Trillion`;
  if (num >= 1e9) return `${(num / 1e9).toFixed(2)} Billion`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(2)} Million`;
  return num.toLocaleString();
};

const formatPKR = (num?: number) => {
  if (num === undefined || num === null || isNaN(num)) return '—';
  return `PKR ${formatLargeNumber(num)}`;
};

export default function StockDetailPage() {
  const params = useParams();
  const router = useRouter();
  const symbol = params?.symbol as string;

  const [stock, setStock] = useState<StockDetail | null>(null);
  const [prices, setPrices] = useState<DailyPrice[]>([]);
  const [ohlc, setOhlc] = useState<StockOHLC[]>([]);
  const [reports, setReports] = useState<FinancialReport[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'actions' | 'financials' | 'ai_query'>('general');

  useEffect(() => {
    if (!symbol) return;

    const fetchData = async () => {
      try {
        setLoading(true);
        // Load stock master & current price
        const stockData = await api.getStock(symbol);
        setStock(stockData);

        // Load prices, reports, announcements in parallel
        const [pricesData, ohlcData, reportsData, annData] = await Promise.all([
          api.getStockPrices(symbol, 10000),
          api.getStockOHLC(symbol, 10000),
          api.getReports(symbol),
          api.getAnnouncements(symbol)
        ]);

        setPrices(pricesData);
        setOhlc(ohlcData);
        setReports(reportsData);
        setAnnouncements(annData);
      } catch (err: any) {
        console.error("Error loading stock details:", err);
        setError(err.message || "Failed to load stock details. Please verify the symbol.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [symbol]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh', gap: '1rem' }}>
        <div style={{ width: '50px', height: '50px', border: '3px solid var(--border-color)', borderTop: '3px solid var(--primary-neon)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
        <span style={{ color: 'var(--text-muted)', fontSize: '1.1rem', letterSpacing: '0.05em' }}>CONNECTING TERMINAL FOR {symbol}...</span>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (error || !stock) {
    return (
      <div style={{ maxWidth: '600px', margin: '6rem auto', padding: '2rem', textAlign: 'center' }} className="glass-panel">
        <AlertTriangle size={48} style={{ color: '#ff3b30', marginBottom: '1.5rem' }} />
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '1rem', color: 'var(--text-main)' }}>Stock Not Found</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>{error || `We couldn't retrieve the stock information for ticker symbol: ${symbol}`}</p>
        <button onClick={() => router.push('/markets')} className="btn-3d">
          Return to Markets
        </button>
      </div>
    );
  }

  // Calculate percentage change if historical prices exist
  let percentChange = 0;
  let isUp = true;
  if (prices.length > 1) {
    const sorted = [...prices].sort((a, b) => new Date(a.trading_date).getTime() - new Date(b.trading_date).getTime());
    const lastPrice = sorted[sorted.length - 1].price ?? 0;
    const prevPrice = sorted[sorted.length - 2].price ?? 0;
    if (prevPrice > 0) {
      percentChange = ((lastPrice - prevPrice) / prevPrice) * 100;
      isUp = percentChange >= 0;
    }
  }

  const ffPercent = (stock.ord_shares && stock.ff_based_shares)
    ? ((stock.ff_based_shares / stock.ord_shares) * 100).toFixed(2)
    : null;

  return (
    <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '2rem 1.5rem', minHeight: '100vh' }}>
      
      {/* Back to Markets Link */}
      <Link href="/markets" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '1.5rem', fontWeight: 600 }}>
        <ArrowLeft size={16} /> Back to Markets Terminal
      </Link>

      {/* Stock Header Section */}
      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
              {stock.symbol}
            </h1>
            <span style={{ color: 'var(--text-muted)', fontSize: '1.1rem', backgroundColor: 'rgba(255,255,255,0.05)', padding: '4px 10px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
              {stock.isin}
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {stock.shariah_compliant && (
                <span style={{ fontSize: '0.8rem', padding: '4px 10px', borderRadius: '6px', backgroundColor: 'rgba(0, 255, 65, 0.1)', color: 'var(--primary-neon)', border: '1px solid rgba(0, 255, 65, 0.2)', fontWeight: 700 }}>Shariah Compliant</span>
              )}
              {stock.is_suspended && (
                <span style={{ fontSize: '0.8rem', padding: '4px 10px', borderRadius: '6px', backgroundColor: 'rgba(255, 59, 48, 0.1)', color: '#ff3b30', border: '1px solid rgba(255, 59, 48, 0.2)', fontWeight: 700 }}>Suspended</span>
              )}
              {!stock.is_compliant && (
                <span style={{ fontSize: '0.8rem', padding: '4px 10px', borderRadius: '6px', backgroundColor: 'rgba(255, 149, 0, 0.1)', color: '#ff9500', border: '1px solid rgba(255, 149, 0, 0.2)', fontWeight: 700 }}>Defaulter / Non-Compliant</span>
              )}
            </div>
          </div>
          <h2 style={{ fontSize: '1.25rem', color: 'var(--text-muted)', fontWeight: 500, marginTop: '0.5rem' }}>{stock.company_name}</h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Sector: <strong style={{ color: 'var(--text-main)' }}>{stock.industry || 'Unspecified'}</strong>
          </p>
        </div>

        {/* Current Price Block */}
        <div style={{ textAlign: 'right' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Latest Market Price</span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
            <h2 style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--text-main)' }}>
              PKR {stock.latest_price ? stock.latest_price.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}
            </h2>
            {percentChange !== 0 && (
              <span style={{ 
                fontSize: '1rem', 
                fontWeight: 700, 
                color: isUp ? 'var(--primary-neon)' : '#ff3b30',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem'
              }}>
                {isUp ? '+' : ''}{percentChange.toFixed(2)}%
              </span>
            )}
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.4rem' }}>
            Vol: <strong style={{ color: 'var(--text-main)' }}>{stock.latest_volume ? stock.latest_volume.toLocaleString() : '—'}</strong> 
          </p>
      </div>
    </div>

    {/* Tabs Navigation */}
    <div style={{ 
      display: 'flex', 
      gap: '0.25rem', 
      borderBottom: '1px solid var(--border-color)', 
      marginBottom: '2rem', 
      paddingBottom: '0px', 
      flexWrap: 'wrap' 
    }}>
      {[
        { id: 'general', label: 'General Info', icon: Globe },
        { id: 'actions', label: 'Corporate Actions', icon: Briefcase },
        { id: 'financials', label: 'Financials', icon: BarChart3 },
        { id: 'ai_query', label: 'AI Query', icon: MessageSquare }
      ].map((tab) => {
        const isActive = activeTab === tab.id;
        const IconComponent = tab.icon;
        return (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            style={{
              background: 'none',
              border: 'none',
              padding: '0.8rem 1.25rem',
              color: isActive ? 'var(--primary-neon)' : 'var(--text-muted)',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              borderBottom: isActive ? '2px solid var(--primary-neon)' : '2px solid transparent',
              transition: 'all 0.15s ease',
              marginBottom: '-1px',
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <IconComponent size={14} />
            {tab.label}
          </button>
        );
      })}
    </div>

    {activeTab === 'general' && (
      <>
        {/* Interactive Chart */}
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
        {prices.length > 0 || ohlc.length > 0 ? (
          <StockChart prices={prices} ohlc={ohlc} symbol={stock.symbol} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', border: '1px dashed var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
            <HelpCircle size={36} style={{ marginBottom: '1rem' }} />
            <p>No historical daily market prices found in the database for this asset.</p>
          </div>
        )}
      </div>

      {/* Market Statistics Section */}
      <div className="glass-panel" style={{ padding: '1.5rem 2rem', marginBottom: '2rem' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', color: 'var(--text-main)' }}>
          Market Statistics
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
          
          <div className="card-item">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Market Cap</span>
            <p style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: '0.25rem', color: 'var(--text-main)' }}>
              {formatPKR(stock.ord_shares_mcap)}
            </p>
            {stock.ord_shares && (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                {stock.ord_shares.toLocaleString()} Shares
              </span>
            )}
          </div>

          <div className="card-item">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Free Float Market Cap</span>
            <p style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: '0.25rem', color: 'var(--primary-neon)' }}>
              {formatPKR(stock.ff_based_mcap)}
            </p>
            {stock.ff_based_shares && (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                {stock.ff_based_shares.toLocaleString()} Shares
              </span>
            )}
          </div>

          <div className="card-item">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Free Float Percentage</span>
            <p style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: '0.25rem', color: 'var(--text-main)' }}>
              {ffPercent ? `${ffPercent}%` : '—'}
            </p>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Of outstanding shares
            </span>
          </div>

          <div className="card-item">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Outstanding Shares</span>
            <p style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: '0.25rem', color: 'var(--text-main)' }}>
              {formatLargeNumber(stock.ord_shares)}
            </p>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Total ordinary shares
            </span>
          </div>

          <div className="card-item">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Free Float Shares</span>
            <p style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: '0.25rem', color: 'var(--text-main)' }}>
              {formatLargeNumber(stock.ff_based_shares)}
            </p>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Liquid tradable portion
            </span>
          </div>

          {stock.idx_wt_pct !== undefined && stock.idx_wt_pct > 0 && (
            <div className="card-item">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>KSE-100 Weight</span>
              <p style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: '0.25rem', color: 'var(--primary-neon)' }}>
                {stock.idx_wt_pct.toFixed(4)}%
              </p>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Index representation
              </span>
            </div>
          )}

        </div>
      </div>

      {/* Main Grid: Profile | Filings & Announcements */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem' }} className="stock-grid">
        
        {/* Left Column: Description & Corporate Details */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

          {/* Description & Corporate Details */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
              Business Profile
            </h3>
            
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.7, fontSize: '1rem', marginBottom: '2rem', whiteSpace: 'pre-line' }}>
              {stock.business_description || `${stock.company_name} is listed on the Pakistan Stock Exchange under the ticker symbol ${stock.symbol}. Details about the operational activities and products of the firm can be obtained from their official website.`}
            </p>

            <h4 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-main)' }}>
              Corporate Registry Information
            </h4>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
              <div className="card-item">
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Auditor</span>
                <p style={{ fontWeight: 700, marginTop: '0.25rem', color: 'var(--text-main)' }}>{stock.auditor || 'Not Available'}</p>
              </div>
              <div className="card-item">
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Registrar / Shares Transfer</span>
                <p style={{ fontWeight: 700, marginTop: '0.25rem', color: 'var(--text-main)' }}>{stock.registrar || 'Not Available'}</p>
              </div>
              <div className="card-item">
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Fiscal Year End</span>
                <p style={{ fontWeight: 700, marginTop: '0.25rem', color: 'var(--text-main)' }}>{stock.fiscal_year_end || 'Not Specified'}</p>
              </div>
              <div className="card-item">
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Investor Relations</span>
                <p style={{ marginTop: '0.25rem' }}>
                  {stock.website ? (
                    <a href={stock.website} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-neon)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.4rem', textDecoration: 'underline' }}>
                      Visit Website <Globe size={14} />
                    </a>
                  ) : 'Not Available'}
                </p>
              </div>
            </div>
          </div>

        </div>

        {/* Right Column: Reports/Filings and Stock Announcements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Filings Section */}
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <BookOpen size={16} style={{ color: 'var(--primary-neon)' }} /> VLM Filings ({reports.length})
            </h3>

            {reports.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '2rem 0', border: '1px dashed var(--border-color)', borderRadius: '8px' }}>
                No parsed financial reports found in database.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '450px', overflowY: 'auto' }}>
                {reports.map((rep) => (
                  <div 
                    key={rep.id} 
                    className="list-item-card"
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <span style={{ fontWeight: 700, color: 'var(--text-main)', textTransform: 'capitalize' }}>
                        {rep.report_type} Report
                      </span>
                      {rep.fiscal_year && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--primary-neon)', backgroundColor: 'rgba(0, 255, 65, 0.05)', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(0, 255, 65, 0.1)' }}>
                          FY {rep.fiscal_year}
                        </span>
                      )}
                    </div>
                    
                    <p style={{ color: 'var(--text-muted)', marginBottom: '0.75rem', lineHeight: 1.4 }}>{rep.title || `${rep.symbol} Financial Statement`}</p>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Calendar size={12} /> Period: {rep.period_end}
                      </span>
                      {rep.pdf_url && (
                        <a 
                          href={rep.pdf_url} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          style={{ 
                            color: 'var(--primary-neon)', 
                            fontWeight: 700, 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '0.2rem',
                            textDecoration: 'underline'
                          }}
                        >
                          PDF <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Announcements Section */}
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Calendar size={16} style={{ color: 'var(--primary-neon)' }} /> Announcements
            </h3>

            {announcements.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '2rem 0', border: '1px dashed var(--border-color)', borderRadius: '8px' }}>
                No recent announcements found.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '450px', overflowY: 'auto' }}>
                {announcements.map((ann) => (
                  <div 
                    key={ann.id} 
                    className="list-item-card"
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '0.4rem' }}>
                      <span>{ann.announcement_time || 'Morning'}</span>
                      <span>{ann.announcement_date}</span>
                    </div>
                    <p style={{ color: 'var(--text-main)', fontWeight: 500, lineHeight: 1.4, marginBottom: '0.5rem' }}>{ann.title}</p>
                    {ann.pdf_url && (
                      <a href={ann.pdf_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-neon)', textDecoration: 'underline', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                        <FileText size={12} /> Download Filing
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>
    </>
    )}

    {/* Tab 2: Corporate Actions */}
    {activeTab === 'actions' && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        
        {/* Registry & Name Changes */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-main)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Globe size={18} style={{ color: 'var(--primary-neon)' }} />
            Corporate Identity & History
          </h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
            <div className="card-item">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Current Registry Name</span>
              <p style={{ fontWeight: 800, fontSize: '1.1rem', marginTop: '0.25rem', color: 'var(--text-main)' }}>{stock.company_name}</p>
            </div>
            
            <div className="card-item">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Ticker Symbol</span>
              <p style={{ fontWeight: 800, fontSize: '1.1rem', marginTop: '0.25rem', color: 'var(--primary-neon)' }}>{stock.symbol}</p>
            </div>

            <div className="card-item">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Previous Corporate Names</span>
              <p style={{ fontWeight: 700, marginTop: '0.25rem', color: stock.previous_names ? 'var(--text-main)' : 'var(--text-muted)' }}>
                {stock.previous_names || 'No previous names on record'}
              </p>
            </div>

            <div className="card-item">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Previous Symbols</span>
              <p style={{ fontWeight: 700, marginTop: '0.25rem', color: stock.previous_symbols ? 'var(--text-main)' : 'var(--text-muted)' }}>
                {stock.previous_symbols || 'No historical ticker symbols on record'}
              </p>
            </div>
          </div>
        </div>

        {/* Corporate Actions Announcements (Splits, Bonus Shares, Dividends) */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-main)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Briefcase size={18} style={{ color: 'var(--primary-neon)' }} />
            Stock Splits, Bonus Shares & Payouts
          </h3>

          {(() => {
            const actions = announcements.filter(ann => {
              const t = ann.title.toLowerCase();
              return t.includes('split') || 
                     t.includes('bonus') || 
                     t.includes('dividend') || 
                     t.includes('right share') || 
                     t.includes('book closure') || 
                     t.includes('corporate action') || 
                     t.includes('consolidation');
            });

            if (actions.length === 0) {
              return (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', textAlign: 'center', padding: '3rem 0', border: '1px dashed var(--border-color)', borderRadius: '12px' }}>
                  No recent stock splits, bonus shares, or dividend announcements detected in the database for {stock.symbol}.
                </p>
              );
            }

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {actions.map((act) => (
                  <div 
                    key={act.id} 
                    className="card-item"
                    style={{ 
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <span style={{ 
                        fontSize: '0.75rem', 
                        fontWeight: 800, 
                        textTransform: 'uppercase', 
                        color: act.title.toLowerCase().includes('dividend') ? 'var(--primary-neon)' : act.title.toLowerCase().includes('bonus') ? '#ff9500' : '#00a3ff',
                        backgroundColor: act.title.toLowerCase().includes('dividend') ? 'rgba(0, 255, 65, 0.05)' : act.title.toLowerCase().includes('bonus') ? 'rgba(255, 149, 0, 0.05)' : 'rgba(0, 163, 255, 0.05)',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: '1px solid currentColor'
                      }}>
                        {act.title.toLowerCase().includes('dividend') ? 'Dividend Payout' : act.title.toLowerCase().includes('bonus') ? 'Bonus Issue' : act.title.toLowerCase().includes('split') ? 'Stock Split' : 'Corporate Action'}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{act.announcement_date}</span>
                    </div>
                    <p style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.95rem', lineHeight: 1.5 }}>{act.title}</p>
                    {act.pdf_url && (
                      <div style={{ marginTop: '0.25rem' }}>
                        <a 
                          href={act.pdf_url} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          style={{ 
                            color: 'var(--primary-neon)', 
                            fontWeight: 700, 
                            fontSize: '0.8rem',
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '0.3rem',
                            textDecoration: 'underline'
                          }}
                        >
                          Official Disclosure PDF <ExternalLink size={12} />
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </div>
    )}

    {/* Tab 3: Financials */}
    {activeTab === 'financials' && (
      <div className="glass-panel" style={{ padding: '3.5rem 2rem', textAlign: 'center', minHeight: '400px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '1rem' }}>
        <BarChart3 size={48} style={{ color: 'var(--text-muted)' }} />
        <h3 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          Financial Statements Hub
        </h3>
        <p style={{ color: 'var(--text-muted)', maxWidth: '500px', lineHeight: 1.6, fontSize: '0.95rem' }}>
          Comprehensive balance sheets, profit & loss statements, and key cash flow tables are currently processing. 
          VLM document agents are scanning historical filings to construct dynamic financial spreads.
        </p>
        <div style={{ fontSize: '0.75rem', padding: '6px 16px', borderRadius: '20px', border: '1px solid var(--border-color)', backgroundColor: 'rgba(0, 255, 65, 0.05)', color: 'var(--primary-neon)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          Status: Extraction Pipeline Initialized
        </div>
      </div>
    )}

    {/* Tab 4: AI Query */}
    {activeTab === 'ai_query' && (
      <div className="glass-panel" style={{ padding: '2.5rem', minHeight: '400px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <MessageSquare size={18} style={{ color: 'var(--primary-neon)' }} />
            Ask Antigravity VLM Research Agent
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Query audited financial reports, compliance records, and direct corporate disclosures for {stock.symbol} using state-of-the-art visual document processing.
          </p>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', flex: 1 }}>
          <textarea
            placeholder={`Ask a specific question about ${stock.symbol} (e.g. "What was their net dividend announcement in Q1?", "Summarize the auditor's key remarks regarding credit risk.")`}
            className="input-textarea"
            style={{ minHeight: '160px', resize: 'vertical' }}
          />
          
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button 
              onClick={() => alert("AI semantic retrieval is under setup. Vector database compilation in progress.")}
              className="btn-3d" 
              style={{ padding: '12px 28px', fontSize: '0.9rem', fontWeight: 700 }}
            >
              Analyze Filing
            </button>
          </div>
        </div>
      </div>
    )}

      <style jsx global>{`
        @media (min-width: 1024px) {
          .stock-grid {
            grid-template-columns: 7fr 3.2fr !important;
          }
        }
      `}</style>
    </div>
  );
}
