'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { api, StockDetail, DailyPrice, StockOHLC, FinancialReport, Announcement } from '@/lib/api';
import { 
  ArrowLeft, Globe, FileText, CheckCircle2, AlertTriangle, 
  BookOpen, ExternalLink, Calendar, ShieldCheck, HelpCircle,
  MessageSquare, Send, Sparkles, User, Bot, AlertCircle
} from 'lucide-react';

// Dynamically import StockChart to disable SSR for window object references in lightweight-charts
const StockChart = dynamic(() => import('@/components/StockChart'), { ssr: false });

interface ChatMessage {
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}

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

  // AI Chat Bot state
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [aiTyping, setAiTyping] = useState(false);

  useEffect(() => {
    if (!symbol) return;

    // Initialize chat history with dynamic symbol context
    setChatHistory([
      { 
        sender: 'ai', 
        text: `Terminal connection secure. I am your PSX Grid AI Agent. Ask me anything about ${symbol} (e.g. auditor registry, compliance state, or business details).`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);

    const fetchData = async () => {
      try {
        setLoading(true);
        // Load stock master & current price
        const stockData = await api.getStock(symbol);
        setStock(stockData);

        // Load prices, reports, announcements, and ohlc in parallel
        const [pricesData, reportsData, annData, ohlcData] = await Promise.all([
          api.getStockPrices(symbol),
          api.getReports(symbol),
          api.getAnnouncements(symbol),
          api.getStockOHLC(symbol)
        ]);

        setPrices(pricesData);
        setReports(reportsData);
        setAnnouncements(annData);
        setOhlc(ohlcData);
      } catch (err: any) {
        console.error("Error loading stock details:", err);
        setError(err.message || "Failed to load stock details. Please verify the symbol.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [symbol]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMsg: ChatMessage = {
      sender: 'user',
      text: chatInput,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatHistory(prev => [...prev, userMsg]);
    const query = chatInput;
    setChatInput('');
    setAiTyping(true);

    // Simulate AI response delay
    setTimeout(() => {
      let responseText = '';
      const lowerQuery = query.toLowerCase();

      if (lowerQuery.includes('auditor') || lowerQuery.includes('audit')) {
        responseText = stock?.auditor 
          ? `According to PSX records, the auditor for ${symbol} is "${stock.auditor}".`
          : `The registered auditor for ${symbol} is not specified in the database.`;
      } else if (lowerQuery.includes('shariah') || lowerQuery.includes('islamic')) {
        responseText = stock?.shariah_compliant 
          ? `${symbol} is listed as Shariah Compliant in the stock database.`
          : `${symbol} is not listed as Shariah Compliant.`;
      } else if (lowerQuery.includes('price') || lowerQuery.includes('close')) {
        responseText = stock?.latest_price 
          ? `The latest closing price for ${symbol} is PKR ${stock.latest_price.toLocaleString(undefined, { minimumFractionDigits: 2 })} (recorded on ${stock.latest_trading_date || 'latest session'}).`
          : `We do not have a recent market price on file for ${symbol}.`;
      } else if (lowerQuery.includes('describe') || lowerQuery.includes('business') || lowerQuery.includes('what does')) {
        responseText = stock?.business_description 
          ? `Here is the registered description for ${symbol}: ${stock.business_description}`
          : `We have general metadata on file. ${symbol} operates in the "${stock?.industry || 'unspecified'}" sector.`;
      } else {
        responseText = `Received query regarding: "${query}". I am currently running in sandbox demonstration mode. Once Moosa connects the ChromaDB vector database and RAG pipeline, I will retrieve and formulate exact answers using VLM-extracted Markdown from ${symbol}'s ${reports.length} files!`;
      }

      const aiMsg: ChatMessage = {
        sender: 'ai',
        text: responseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      
      setChatHistory(prev => [...prev, aiMsg]);
      setAiTyping(false);
    }, 900);
  };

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
                <span style={{ fontSize: '0.8rem', padding: '4px 10px', borderRadius: '6px', backgroundColor: 'rgba(255, 149, 0, 0.1)', color: '#ff9500', border: '1px solid rgba(255, 149, 0, 0.2)', fontWeight: 700 }}>Defaulter</span>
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
            {stock.latest_trading_date && ` | Last Trade: ${stock.latest_trading_date}`}
          </p>
        </div>
      </div>

      {/* Main Grid: Chart & Profile | Filings & AI Assistant */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem' }} className="stock-grid">
        
        {/* Left Column: Chart and Description */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Interactive Chart */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            {prices.length > 0 ? (
              <StockChart prices={prices} ohlc={ohlc} symbol={stock.symbol} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', border: '1px dashed var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
                <HelpCircle size={36} style={{ marginBottom: '1rem' }} />
                <p>No historical daily market prices found in the database for this asset.</p>
              </div>
            )}
          </div>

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
              <div style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.25rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Auditor</span>
                <p style={{ fontWeight: 700, marginTop: '0.25rem', color: 'var(--text-main)' }}>{stock.auditor || 'Not Available'}</p>
              </div>
              <div style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.25rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Registrar / Shares Transfer</span>
                <p style={{ fontWeight: 700, marginTop: '0.25rem', color: 'var(--text-main)' }}>{stock.registrar || 'Not Available'}</p>
              </div>
              <div style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.25rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Fiscal Year End</span>
                <p style={{ fontWeight: 700, marginTop: '0.25rem', color: 'var(--text-main)' }}>{stock.fiscal_year_end || 'Not Specified'}</p>
              </div>
              <div style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.25rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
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

        {/* Right Column: AI Chatbot, Reports/Filings, Announcements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* AI Chatbot Widget */}
          <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', height: '400px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              <MessageSquare size={16} style={{ color: 'var(--primary-neon)' }} /> Grid AI Assistant
            </h3>

            {/* Chat Messages Log */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem', paddingRight: '4px' }}>
              {chatHistory.map((msg, idx) => (
                <div 
                  key={idx} 
                  style={{ 
                    alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '85%',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    lineHeight: 1.4,
                    backgroundColor: msg.sender === 'user' ? 'var(--primary-dark)' : 'rgba(255,255,255,0.05)',
                    border: `1px solid ${msg.sender === 'user' ? 'var(--primary-neon)' : 'var(--border-color)'}`,
                    color: msg.sender === 'user' ? '#fff' : 'var(--text-main)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '0.25rem', justifyContent: msg.sender === 'user' ? 'flex-end' : 'flex-start' }}>
                    {msg.sender === 'user' ? <User size={10} /> : <Bot size={10} style={{ color: 'var(--primary-neon)' }} />}
                    <span>{msg.sender === 'user' ? 'You' : `${symbol} Agent`}</span>
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                  </div>
                  <div>{msg.text}</div>
                </div>
              ))}
              {aiTyping && (
                <div style={{ alignSelf: 'flex-start', padding: '0.75rem', borderRadius: '8px', fontSize: '0.85rem', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Sparkles size={12} className="animate-pulse" style={{ color: 'var(--primary-neon)' }} />
                  <span>Thinking...</span>
                </div>
              )}
            </div>

            {/* Chat Form */}
            <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.5rem' }}>
              <input 
                type="text" 
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask AI about filings..." 
                className="input-field"
                style={{ height: '38px', fontSize: '0.85rem', padding: '8px 12px', flex: 1 }}
              />
              <button type="submit" className="btn-3d" style={{ padding: '0 12px', height: '38px', minWidth: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'none' }}>
                <Send size={14} />
              </button>
            </form>
          </div>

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
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '300px', overflowY: 'auto' }}>
                {reports.map((rep) => (
                  <div 
                    key={rep.id} 
                    style={{ 
                      padding: '1rem', 
                      backgroundColor: 'rgba(0,0,0,0.3)', 
                      borderRadius: '8px', 
                      border: '1px solid var(--border-color)',
                      fontSize: '0.85rem'
                    }}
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
                            gap: '0.2,rem',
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '300px', overflowY: 'auto' }}>
                {announcements.map((ann) => (
                  <div 
                    key={ann.id} 
                    style={{ 
                      padding: '1rem', 
                      backgroundColor: 'rgba(0,0,0,0.3)', 
                      borderRadius: '8px', 
                      border: '1px solid var(--border-color)',
                      fontSize: '0.85rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '0.4rem' }}>
                      <span>{ann.announcement_time || 'Morning'}</span>
                      <span>{ann.announcement_date}</span>
                    </div>
                    <p style={{ color: 'var(--text-main)', fontWeight: 500, lineHeight: 1.4, marginBottom: '0.5rem' }}>{ann.title}</p>
                    {ann.pdf_url && (
                      <a href={ann.pdf_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-neon)', textDecoration: 'underline', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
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
