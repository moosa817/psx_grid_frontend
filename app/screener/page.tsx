'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { api, StockDetail } from '@/lib/api';
import { 
  Search, Filter, RefreshCw, ArrowUpDown, ChevronUp, ChevronDown, 
  DollarSign, TrendingUp, X, Activity, BarChart2, ShieldAlert
} from 'lucide-react';

export default function StockScreenerPage() {
  const [stocks, setStocks] = useState<StockDetail[]>([]);
  const [industries, setIndustries] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState('all');
  const [peMin, setPeMin] = useState('');
  const [peMax, setPeMax] = useState('');
  const [pbMin, setPbMin] = useState('');
  const [pbMax, setPbMax] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [complianceStatus, setComplianceStatus] = useState('all');

  // Sort State
  const [sortKey, setSortKey] = useState<keyof StockDetail>('ord_shares_mcap');
  const [sortAsc, setSortAsc] = useState(false);

  // Fetch Stocks and Industries
  const fetchData = async () => {
    try {
      const [stocksData, industriesData] = await Promise.all([
        api.getStocks(undefined, undefined, 1000), // Get all stocks for instant client-side filtering
        api.getIndustries()
      ]);
      setStocks(stocksData);
      setIndustries(industriesData.filter(Boolean).sort());
    } catch (err) {
      console.error("Error loading screener data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedIndustry('all');
    setPeMin('');
    setPeMax('');
    setPbMin('');
    setPbMax('');
    setPriceMin('');
    setPriceMax('');
    setComplianceStatus('all');
  };

  // Filtered & Sorted Stocks
  const filteredStocks = useMemo(() => {
    return stocks.filter(stock => {
      // 1. Search term (matches symbol or company name)
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesSymbol = stock.symbol.toLowerCase().includes(term);
        const matchesName = stock.company_name.toLowerCase().includes(term);
        if (!matchesSymbol && !matchesName) return false;
      }

      // 2. Industry
      if (selectedIndustry !== 'all' && stock.industry !== selectedIndustry) {
        return false;
      }

      // 3. P/E Ratio
      if (peMin !== '') {
        const val = parseFloat(peMin);
        if (isNaN(val) || stock.pe_ratio === undefined || stock.pe_ratio === null || stock.pe_ratio < val) return false;
      }
      if (peMax !== '') {
        const val = parseFloat(peMax);
        if (isNaN(val) || stock.pe_ratio === undefined || stock.pe_ratio === null || stock.pe_ratio > val) return false;
      }

      // 4. P/B Ratio
      if (pbMin !== '') {
        const val = parseFloat(pbMin);
        if (isNaN(val) || stock.pb_ratio === undefined || stock.pb_ratio === null || stock.pb_ratio < val) return false;
      }
      if (pbMax !== '') {
        const val = parseFloat(pbMax);
        if (isNaN(val) || stock.pb_ratio === undefined || stock.pb_ratio === null || stock.pb_ratio > val) return false;
      }

      // 5. Price
      if (priceMin !== '') {
        const val = parseFloat(priceMin);
        if (isNaN(val) || stock.latest_price === undefined || stock.latest_price === null || stock.latest_price < val) return false;
      }
      if (priceMax !== '') {
        const val = parseFloat(priceMax);
        if (isNaN(val) || stock.latest_price === undefined || stock.latest_price === null || stock.latest_price > val) return false;
      }

      // 6. Compliance (is_compliant flag)
      if (complianceStatus !== 'all') {
        const isCompliant = complianceStatus === 'compliant';
        if (stock.is_compliant !== isCompliant) return false;
      }

      return true;
    });
  }, [stocks, searchTerm, selectedIndustry, peMin, peMax, pbMin, pbMax, priceMin, priceMax, complianceStatus]);

  const sortedStocks = useMemo(() => {
    const sorted = [...filteredStocks];
    if (sortKey) {
      sorted.sort((a, b) => {
        let aVal = a[sortKey];
        let bVal = b[sortKey];

        // Handle null/undefined values
        if (aVal === undefined || aVal === null) return sortAsc ? 1 : -1;
        if (bVal === undefined || bVal === null) return sortAsc ? -1 : 1;

        if (typeof aVal === 'string' && typeof bVal === 'string') {
          return sortAsc ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
        }

        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return sortAsc ? aVal - bVal : bVal - aVal;
        }

        return 0;
      });
    }
    return sorted;
  }, [filteredStocks, sortKey, sortAsc]);

  const handleSort = (key: keyof StockDetail) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  // Helper stats
  const stats = useMemo(() => {
    if (filteredStocks.length === 0) return { avgPe: 0, avgPb: 0, totalMcap: 0 };
    let peSum = 0, peCount = 0;
    let pbSum = 0, pbCount = 0;
    let mcapSum = 0;

    filteredStocks.forEach(s => {
      if (s.pe_ratio) { peSum += s.pe_ratio; peCount++; }
      if (s.pb_ratio) { pbSum += s.pb_ratio; pbCount++; }
      if (s.ord_shares_mcap) { mcapSum += s.ord_shares_mcap; }
    });

    return {
      avgPe: peCount ? peSum / peCount : 0,
      avgPb: pbCount ? pbSum / pbCount : 0,
      totalMcap: mcapSum
    };
  }, [filteredStocks]);

  const formatNumber = (num: number | undefined, decimals = 2) => {
    if (num === undefined || num === null) return '—';
    return num.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  };

  const formatMcap = (mcap: number | undefined) => {
    if (mcap === undefined || mcap === null) return '—';
    if (mcap >= 1e12) return `PKR ${(mcap / 1e12).toFixed(2)} T`;
    if (mcap >= 1e9) return `PKR ${(mcap / 1e9).toFixed(2)} B`;
    return `PKR ${(mcap / 1e6).toFixed(2)} M`;
  };

  return (
    <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '2rem 1.5rem', minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Page Title & Stats Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: 'var(--text-main)', letterSpacing: '-0.02em', margin: 0 }}>
            Stock <span style={{ color: 'var(--primary-neon)' }}>Screener</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.4rem', fontSize: '0.95rem' }}>
            Filter and audit Pakistan Stock Exchange listings based on key valuation, pricing, and compliance criteria.
          </p>
        </div>
        <button 
          onClick={handleRefresh}
          className="btn-3d" 
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '10px 20px', fontSize: '0.9rem', height: '42px' }}
          disabled={refreshing}
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Refreshing...' : 'Refresh Data'}
        </button>
      </div>

      {/* Quick Summary Dashboard */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{ padding: '0.75rem', borderRadius: '12px', background: 'rgba(0, 255, 65, 0.08)', border: '1px solid rgba(0, 255, 65, 0.15)', display: 'flex' }}>
            <Activity size={24} color="var(--primary-neon)" />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: 700 }}>Matches Found</span>
            <h3 style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-main)', margin: '0.1rem 0 0' }}>{filteredStocks.length} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>of {stocks.length}</span></h3>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{ padding: '0.75rem', borderRadius: '12px', background: 'rgba(0, 255, 65, 0.08)', border: '1px solid rgba(0, 255, 65, 0.15)', display: 'flex' }}>
            <TrendingUp size={24} color="var(--primary-neon)" />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: 700 }}>Avg P/E Ratio</span>
            <h3 style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-main)', margin: '0.1rem 0 0' }}>{stats.avgPe ? stats.avgPe.toFixed(2) : '—'}</h3>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{ padding: '0.75rem', borderRadius: '12px', background: 'rgba(0, 255, 65, 0.08)', border: '1px solid rgba(0, 255, 65, 0.15)', display: 'flex' }}>
            <BarChart2 size={24} color="var(--primary-neon)" />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: 700 }}>Total Market Cap</span>
            <h3 style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-main)', margin: '0.1rem 0 0' }}>{formatMcap(stats.totalMcap)}</h3>
          </div>
        </div>
      </div>

      {/* Main Screener Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '1.75rem', alignItems: 'flex-start' }} className="screener-grid">
        
        {/* Sidebar Filter Panel */}
        <div className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'sticky', top: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
              <Filter size={16} color="var(--primary-neon)" />
              Screener Filters
            </h3>
            <button 
              onClick={handleResetFilters}
              style={{ background: 'none', border: 'none', color: 'var(--primary-neon)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
            >
              <X size={12} /> Reset
            </button>
          </div>

          {/* Search Input */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Search Security</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted)' }} />
              <input 
                type="text" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Symbol or name..." 
                className="input-field"
                style={{ paddingLeft: '38px', height: '40px', fontSize: '0.85rem' }}
              />
            </div>
          </div>

          {/* Industry/Sector Select */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Sector / Industry</label>
            <select
              value={selectedIndustry}
              onChange={(e) => setSelectedIndustry(e.target.value)}
              className="input-field"
              style={{ height: '40px', fontSize: '0.85rem', background: '#020302' }}
            >
              <option value="all">All Sectors</option>
              {industries.map(ind => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>
          </div>

          {/* P/E Ratio Range */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>P/E Ratio Range</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input 
                type="number" 
                value={peMin}
                onChange={(e) => setPeMin(e.target.value)}
                placeholder="Min"
                className="input-field"
                style={{ height: '36px', textAlign: 'center', padding: '0 0.5rem', fontSize: '0.85rem' }}
              />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>to</span>
              <input 
                type="number" 
                value={peMax}
                onChange={(e) => setPeMax(e.target.value)}
                placeholder="Max"
                className="input-field"
                style={{ height: '36px', textAlign: 'center', padding: '0 0.5rem', fontSize: '0.85rem' }}
              />
            </div>
          </div>

          {/* P/B Ratio Range */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>P/B Ratio Range</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input 
                type="number" 
                value={pbMin}
                onChange={(e) => setPbMin(e.target.value)}
                placeholder="Min"
                className="input-field"
                style={{ height: '36px', textAlign: 'center', padding: '0 0.5rem', fontSize: '0.85rem' }}
              />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>to</span>
              <input 
                type="number" 
                value={pbMax}
                onChange={(e) => setPbMax(e.target.value)}
                placeholder="Max"
                className="input-field"
                style={{ height: '36px', textAlign: 'center', padding: '0 0.5rem', fontSize: '0.85rem' }}
              />
            </div>
          </div>

          {/* Share Price Range */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Latest Price (PKR)</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input 
                type="number" 
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
                placeholder="Min"
                className="input-field"
                style={{ height: '36px', textAlign: 'center', padding: '0 0.5rem', fontSize: '0.85rem' }}
              />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>to</span>
              <input 
                type="number" 
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
                placeholder="Max"
                className="input-field"
                style={{ height: '36px', textAlign: 'center', padding: '0 0.5rem', fontSize: '0.85rem' }}
              />
            </div>
          </div>

          {/* Compliance Status */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Compliance Filter</label>
            <select
              value={complianceStatus}
              onChange={(e) => setComplianceStatus(e.target.value)}
              className="input-field"
              style={{ height: '40px', fontSize: '0.85rem', background: '#020302' }}
            >
              <option value="all">All Compliance States</option>
              <option value="compliant">Compliant Listings Only</option>
              <option value="non-compliant">Defaulters / Non-Compliant</option>
            </select>
          </div>
        </div>

        {/* Data Listings Grid */}
        <div className="glass-panel" style={{ overflow: 'hidden', padding: 0 }}>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '400px', gap: '1rem' }}>
              <RefreshCw size={36} className="animate-spin" color="var(--primary-neon)" />
              <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 600 }}>Analyzing and compiling listed securities...</span>
            </div>
          ) : sortedStocks.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '400px', gap: '0.75rem', padding: '2rem' }}>
              <ShieldAlert size={48} color="var(--text-muted)" />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>No Listings Match Filters</h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: 0, textAlign: 'center', maxWidth: '380px' }}>
                Try relaxing your valuation, price, or sector parameters to expand your matching results.
              </p>
              <button 
                onClick={handleResetFilters}
                className="btn-3d secondary"
                style={{ padding: '8px 18px', fontSize: '0.85rem', marginTop: '0.5rem' }}
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(255, 255, 255, 0.01)' }}>
                    {[
                      { label: 'Symbol', key: 'symbol' },
                      { label: 'Company Name', key: 'company_name' },
                      { label: 'Sector / Industry', key: 'industry' },
                      { label: 'Price (PKR)', key: 'latest_price' },
                      { label: 'P/E Ratio', key: 'pe_ratio' },
                      { label: 'P/B Ratio', key: 'pb_ratio' },
                      { label: 'EPS', key: 'eps' },
                      { label: 'Market Cap', key: 'ord_shares_mcap' },
                      { label: 'Compliance', key: 'is_compliant' }
                    ].map(col => {
                      const isSorted = sortKey === col.key;
                      return (
                        <th 
                          key={col.key}
                          onClick={() => handleSort(col.key as any)}
                          style={{ 
                            padding: '16px 20px', 
                            fontSize: '0.75rem', 
                            fontWeight: 700, 
                            textTransform: 'uppercase', 
                            letterSpacing: '0.05em', 
                            color: isSorted ? 'var(--primary-neon)' : 'var(--text-muted)', 
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            {col.label}
                            {isSorted ? (
                              sortAsc ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                            ) : (
                              <ArrowUpDown size={12} style={{ opacity: 0.3 }} />
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {sortedStocks.map((stock, idx) => (
                    <tr 
                      key={stock.isin}
                      style={{ 
                        borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
                        background: idx % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.005)',
                        transition: 'all 0.2s ease',
                        cursor: 'pointer'
                      }}
                      className="screener-row"
                    >
                      <td style={{ padding: '16px 20px', fontWeight: 800, fontSize: '0.9rem', color: 'var(--primary-neon)', whiteSpace: 'nowrap' }}>
                        <Link href={`/markets/${stock.symbol}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                          {stock.symbol}
                        </Link>
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '240px' }}>
                        <Link href={`/markets/${stock.symbol}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                          {stock.company_name}
                        </Link>
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: '0.85rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {stock.industry || '—'}
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: '0.9rem', fontWeight: 700, color: '#ffffff', whiteSpace: 'nowrap' }}>
                        {formatNumber(stock.latest_price)}
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: '0.9rem', fontWeight: 700, color: '#ffffff', whiteSpace: 'nowrap' }}>
                        {formatNumber(stock.pe_ratio)}
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: '0.9rem', fontWeight: 700, color: '#ffffff', whiteSpace: 'nowrap' }}>
                        {formatNumber(stock.pb_ratio)}
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatNumber(stock.eps)}
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
                        {formatMcap(stock.ord_shares_mcap)}
                      </td>
                      <td style={{ padding: '16px 20px', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                        <span style={{
                          display: 'inline-flex',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.02em',
                          background: stock.is_compliant ? 'rgba(0, 255, 65, 0.08)' : 'rgba(255, 68, 68, 0.08)',
                          color: stock.is_compliant ? 'var(--primary-neon)' : '#ff6666',
                          border: stock.is_compliant ? '1px solid rgba(0, 255, 65, 0.15)' : '1px solid rgba(255, 68, 68, 0.15)'
                        }}>
                          {stock.is_compliant ? 'Compliant' : 'Defaulter'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <style jsx global>{`
        @media (max-width: 1024px) {
          .screener-grid {
            grid-template-columns: 1fr !important;
          }
        }
        .screener-row:hover {
          background-color: rgba(0, 255, 65, 0.02) !important;
        }
        .screener-row:hover td {
          color: var(--primary-neon) !important;
        }
        .screener-row:hover Link {
          color: var(--primary-neon) !important;
        }
      `}</style>
    </div>
  );
}
