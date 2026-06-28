'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { api, StockDetail, DailyPrice, StockOHLC, StockSplit, FinancialReport, Announcement, FinancialExtraction } from '@/lib/api';
import { 
  ArrowLeft, Globe, FileText, CheckCircle2, AlertTriangle, 
  BookOpen, ExternalLink, Calendar, ShieldCheck, HelpCircle, BarChart3,
  MessageSquare, Briefcase, Database, Percent
} from 'lucide-react';

// Dynamically import StockChart to disable SSR for window object references in lightweight-charts
const StockChart = dynamic(() => import('@/components/StockChart'), { ssr: false });

const formatLargeNumber = (num?: number | null) => {
  if (num === undefined || num === null || isNaN(num)) return '—';
  if (num >= 1e12) return `${(num / 1e12).toFixed(2)} Trillion`;
  if (num >= 1e9) return `${(num / 1e9).toFixed(2)} Billion`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(2)} Million`;
  return num.toLocaleString();
};

const formatPKR = (num?: number | null) => {
  if (num === undefined || num === null || isNaN(num)) return '—';
  return `PKR ${formatLargeNumber(num)}`;
};

const formatPeriodLabel = (periodStr: string): string => {
  if (!periodStr) return '';
  const trimmed = periodStr.trim();
  const match = trimmed.match(/^([A-Z0-9]+)\s+(\d{4})$/i);
  if (match) {
    const type = match[1].toUpperCase();
    const year = match[2];
    if (type === 'FY' || type === 'ANNUAL') {
      return `${year} Annual`;
    }
    if (type === 'HY' || type === 'HALF') {
      return `${year} 6M`;
    }
    return `${year} ${type}`;
  }
  return periodStr;
};

const parseSourcePage = (sourcePageStr: string | null, type: 'P&L' | 'BS' | 'CF' | 'EQ'): number | null => {
  if (!sourcePageStr) return null;
  const trimmed = sourcePageStr.trim();
  if (/^\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }
  const regex = type === 'P&L' 
    ? /(?:P&L|income|P\s*&\s*L|Profit\s*&\s*Loss)\s*:\s*(\d+)/i 
    : type === 'BS'
      ? /(?:BS|balance|B\s*S|Balance\s*Sheet)\s*:\s*(\d+)/i
      : type === 'CF'
        ? /(?:CF|cash|C\s*F|Cash\s*Flow)\s*:\s*(\d+)/i
        : /(?:EQ|equity|E\s*Q|Changes\s*in\s*Equity)\s*:\s*(\d+)/i;
  const match = trimmed.match(regex);
  if (match) return parseInt(match[1], 10);
  
  // Fallback to first number in the string
  const firstNumMatch = trimmed.match(/\d+/);
  return firstNumMatch ? parseInt(firstNumMatch[0], 10) : null;
};

const parseRatioValue = (valStr: string | number | undefined | null): number | null => {
  if (valStr === undefined || valStr === null) return null;
  if (typeof valStr === 'number') return valStr;
  const cleaned = valStr.toString().replace(/%|x|PKR|,/g, '').trim();
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? null : parsed;
};

const getPeriodEndDate = (period: string, fiscalYear: number | null): string => {
  const p = period.toUpperCase();
  const year = fiscalYear || (p.match(/\b(19|20)\d{2}\b/) ? parseInt(p.match(/\b(19|20)\d{2}\b/)![0], 10) : null);
  if (!year) return '';

  if (p.includes('Q1') || p.includes('MAR')) {
    return `${year}-03-31`;
  }
  if (p.includes('HY') || p.includes('HALF') || p.includes('Q2') || p.includes('JUN')) {
    return `${year}-06-30`;
  }
  if (p.includes('9M') || p.includes('Q3') || p.includes('SEP')) {
    return `${year}-09-30`;
  }
  return `${year}-12-31`;
};

const getHistoricalPrice = (periodEndDate: string, ohlcList: StockOHLC[]): number | null => {
  if (!periodEndDate || !ohlcList || ohlcList.length === 0) return null;
  const pastPrices = ohlcList
    .filter(p => p.trading_date <= periodEndDate && p.close_price !== undefined && p.close_price !== null)
    .sort((a, b) => b.trading_date.localeCompare(a.trading_date));
  
  if (pastPrices.length > 0) {
    return pastPrices[0].close_price as number;
  }
  
  const sortedByAbsDiff = [...ohlcList]
    .filter(p => p.close_price !== undefined && p.close_price !== null)
    .sort((a, b) => {
      const diffA = Math.abs(new Date(a.trading_date).getTime() - new Date(periodEndDate).getTime());
      const diffB = Math.abs(new Date(b.trading_date).getTime() - new Date(periodEndDate).getTime());
      return diffA - diffB;
    });

  if (sortedByAbsDiff.length > 0) {
    return sortedByAbsDiff[0].close_price as number;
  }

  return null;
};

const getAnnualizedEps = (fin: FinancialExtraction) => {
  const basicEps = fin.eps_basic;
  const dilutedEps = fin.eps_diluted;
  const eps = (dilutedEps !== null && dilutedEps !== undefined && dilutedEps > 0) ? dilutedEps : basicEps;
  if (eps === null || eps === undefined) return null;

  const p = (fin.period || fin.report_type || '').toUpperCase();
  if (p.includes('Q1') || p.includes('MAR')) {
    return eps * 4;
  }
  if (p.includes('HY') || p.includes('HALF') || p.includes('Q2') || p.includes('JUN')) {
    return eps * 2;
  }
  if (p.includes('9M') || p.includes('Q3') || p.includes('SEP')) {
    return eps * 1.3333;
  }
  return eps; // FY/Annual
};

const calculateRatios = (fin: FinancialExtraction, stock: StockDetail | null, ohlcList: StockOHLC[]) => {
  const pat = fin.profit_after_tax;
  const assets = fin.total_assets;
  const equity = fin.shareholders_equity;
  const netMarkup = fin.net_markup_income;
  const revenue = fin.revenue;
  const opExp = fin.operating_expenses;
  const totalIncome = fin.total_income;
  const grossProfit = fin.gross_profit;
  const advances = fin.total_advances;
  const deposits = fin.total_deposits;

  // Prefer diluted EPS for valuation ratios if valid and non-zero
  const basicEps = fin.eps_basic;
  const dilutedEps = fin.eps_diluted;
  const eps = (dilutedEps !== null && dilutedEps !== undefined && dilutedEps > 0) ? dilutedEps : basicEps;

  // Look up historical close price matching the period end date from OHLC
  const periodEndDate = getPeriodEndDate(fin.period, fin.fiscal_year);
  const historicalPrice = getHistoricalPrice(periodEndDate, ohlcList);
  const price = historicalPrice || stock?.latest_price;

  const shares = stock?.ord_shares;

  const ratios: Record<string, string> = {};

  // 1. ROA
  if (pat !== null && pat !== undefined && assets) {
    ratios.roa = ((pat / assets) * 100).toFixed(2) + '%';
  } else {
    ratios.roa = '—';
  }

  // 2. ROE
  if (pat !== null && pat !== undefined && equity) {
    ratios.roe = ((pat / equity) * 100).toFixed(2) + '%';
  } else {
    ratios.roe = '—';
  }

  // 3. NIM / Margin
  const isBank = stock?.industry?.toLowerCase().includes('bank') || fin.markup_earned !== null;
  if (isBank) {
    if (netMarkup !== null && netMarkup !== undefined && assets) {
      ratios.nim = ((netMarkup / assets) * 100).toFixed(2) + '%';
    } else {
      ratios.nim = '—';
    }
  } else {
    if (grossProfit !== null && grossProfit !== undefined && revenue) {
      ratios.nim = ((grossProfit / revenue) * 100).toFixed(2) + '%';
    } else {
      ratios.nim = '—';
    }
  }

  // 4. Cost to Income
  if (opExp !== null && opExp !== undefined && totalIncome) {
    ratios.costToIncome = ((opExp / totalIncome) * 100).toFixed(2) + '%';
  } else {
    ratios.costToIncome = '—';
  }

  // 5. ADR
  if (isBank) {
    if (advances !== null && advances !== undefined && deposits) {
      ratios.adr = ((advances / deposits) * 100).toFixed(2) + '%';
    } else {
      ratios.adr = '—';
    }
  } else {
    ratios.adr = '—';
  }

  // 6. Equity to Assets
  if (equity !== null && equity !== undefined && assets) {
    ratios.equityToAssets = ((equity / assets) * 100).toFixed(2) + '%';
  } else {
    ratios.equityToAssets = '—';
  }

  // 7. BVPS
  let bvpsVal: number | null = null;
  if (equity !== null && equity !== undefined && shares) {
    bvpsVal = equity / shares;
    ratios.bvps = bvpsVal.toFixed(2) + ' PKR';
  } else {
    ratios.bvps = '—';
  }

  // 8. P/E
  if (price && eps && eps > 0) {
    ratios.pe = (price / eps).toFixed(2) + 'x';
  } else {
    ratios.pe = '—';
  }

  // 9. P/B
  if (price && bvpsVal && bvpsVal > 0) {
    ratios.pb = (price / bvpsVal).toFixed(2) + 'x';
  } else {
    ratios.pb = '—';
  }

  return ratios;
};

const RatiosChart = ({ 
  data, 
  ratioKey, 
  ratioLabel, 
  stock,
  ohlc
}: { 
  data: FinancialExtraction[], 
  ratioKey: string, 
  ratioLabel: string, 
  stock: StockDetail | null,
  ohlc: StockOHLC[]
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Sort oldest to newest
  const sortedData = [...data].sort((a, b) => {
    let yrA = a.fiscal_year || 0;
    let yrB = b.fiscal_year || 0;
    if (!yrA && a.period) {
      const match = a.period.match(/\b(19|20)\d{2}\b/);
      if (match) yrA = parseInt(match[0], 10);
    }
    if (!yrB && b.period) {
      const match = b.period.match(/\b(19|20)\d{2}\b/);
      if (match) yrB = parseInt(match[0], 10);
    }
    if (yrA !== yrB) return yrA - yrB;
    
    const getQuarterNum = (p: string) => {
      const u = p.toUpperCase();
      if (u.includes('Q1') || u.includes('MAR')) return 1;
      if (u.includes('Q2') || u.includes('HY') || u.includes('HALF') || u.includes('JUN')) return 2;
      if (u.includes('Q3') || u.includes('9M') || u.includes('NINE') || u.includes('SEP')) return 3;
      return 4;
    };
    return getQuarterNum(a.period || '') - getQuarterNum(b.period || '');
  });

  const points = sortedData.map(fin => {
    const computed = calculateRatios(fin, stock, ohlc);
    let rawVal: any = computed[ratioKey];
    if (ratioKey === 'eps') {
      const basicEps = fin.eps_basic;
      const dilutedEps = fin.eps_diluted;
      const epsVal = (dilutedEps !== null && dilutedEps !== undefined && dilutedEps > 0) ? dilutedEps : basicEps;
      rawVal = epsVal !== null && epsVal !== undefined ? epsVal : null;
    }
    const val = parseRatioValue(rawVal);
    return {
      period: fin.period,
      value: val,
      display: ratioKey === 'eps' 
        ? (() => {
            const basicEps = fin.eps_basic;
            const dilutedEps = fin.eps_diluted;
            const epsVal = (dilutedEps !== null && dilutedEps !== undefined && dilutedEps > 0) ? dilutedEps : basicEps;
            return epsVal !== null && epsVal !== undefined ? `${Number(epsVal).toFixed(2)} PKR` : '—';
          })()
        : (computed[ratioKey]?.toString() || '—')
    };
  }).filter(pt => pt.value !== null) as { period: string, value: number, display: string }[];

  // Append current valuation point if P/E or P/B
  const latestFin = sortedData[sortedData.length - 1];
  if (latestFin) {
    if (ratioKey === 'pe') {
      const annualizedEps = getAnnualizedEps(latestFin);
      if (stock?.latest_price && annualizedEps && annualizedEps > 0) {
        const currentPeVal = stock.latest_price / annualizedEps;
        points.push({
          period: 'Current',
          value: currentPeVal,
          display: `${currentPeVal.toFixed(2)}x`
        });
      }
    } else if (ratioKey === 'pb') {
      const currentBvpsVal = latestFin.shareholders_equity && stock?.ord_shares
        ? latestFin.shareholders_equity / stock.ord_shares
        : null;
      if (stock?.latest_price && currentBvpsVal && currentBvpsVal > 0) {
        const currentPbVal = stock.latest_price / currentBvpsVal;
        points.push({
          period: 'Current',
          value: currentPbVal,
          display: `${currentPbVal.toFixed(2)}x`
        });
      }
    }
  }

  if (points.length === 0) {
    return (
      <div style={{ height: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', borderRadius: '8px' }}>
        No historical trend data available for {ratioLabel}.
      </div>
    );
  }

  const width = 800;
  const height = 240;
  const paddingX = 60;
  const paddingY = 30;

  const xRange = width - paddingX * 2;
  const yRange = height - paddingY * 2;

  const minVal = Math.min(...points.map(p => p.value));
  const maxVal = Math.max(...points.map(p => p.value));
  const valRange = maxVal === minVal ? 1 : maxVal - minVal;

  const yMin = minVal - valRange * 0.1;
  const yMax = maxVal + valRange * 0.1;
  const ySpan = yMax - yMin;

  const getX = (idx: number) => {
    if (points.length <= 1) return paddingX + xRange / 2;
    return paddingX + (idx / (points.length - 1)) * xRange;
  };

  const getY = (val: number) => {
    return height - paddingY - ((val - yMin) / ySpan) * yRange;
  };

  let linePath = '';
  let areaPath = '';
  
  points.forEach((pt, idx) => {
    const cx = getX(idx);
    const cy = getY(pt.value);
    if (idx === 0) {
      linePath = `M ${cx} ${cy}`;
      areaPath = `M ${cx} ${height - paddingY} L ${cx} ${cy}`;
    } else {
      linePath += ` L ${cx} ${cy}`;
      areaPath += ` L ${cx} ${cy}`;
    }
    if (idx === points.length - 1) {
      areaPath += ` L ${cx} ${height - paddingY} Z`;
    }
  });

  return (
    <div className="glass-panel" style={{ padding: '1.25rem 1.5rem', marginBottom: '1.5rem', background: 'rgba(5, 10, 7, 0.4)', border: '1px solid rgba(0, 255, 65, 0.08)', position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <span style={{ fontSize: '0.7rem', color: 'var(--primary-neon)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.08em' }}>Trend Visualization</span>
          <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.1rem' }}>{ratioLabel} Trend</h4>
        </div>
        {hoveredIdx !== null && (
          <div style={{ padding: '4px 12px', borderRadius: '4px', background: 'rgba(0, 255, 65, 0.05)', border: '1px solid rgba(0, 255, 65, 0.15)', display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{points[hoveredIdx].period}:</span>
            <strong style={{ fontSize: '0.85rem', color: 'var(--primary-neon)', fontFamily: 'monospace' }}>{points[hoveredIdx].display}</strong>
          </div>
        )}
      </div>

      <div style={{ position: 'relative', width: '100%' }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="auto" style={{ overflow: 'visible' }}>
          <defs>
            <linearGradient id="glowGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary-neon)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="var(--primary-neon)" stopOpacity="0.0" />
            </linearGradient>
            <filter id="glowFilter" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
            const val = yMin + p * ySpan;
            const y = getY(val);
            return (
              <g key={idx}>
                <line x1={paddingX} y1={y} x2={width - paddingX} y2={y} stroke="rgba(255, 255, 255, 0.03)" strokeDasharray="3" />
                <text x={paddingX - 10} y={y + 3} fill="var(--text-muted)" fontSize="8.5" fontFamily="monospace" textAnchor="end">
                  {val.toFixed(1)}{ratioKey === 'roa' || ratioKey === 'roe' || ratioKey === 'nim' || ratioKey === 'costToIncome' || ratioKey === 'equityToAssets' || ratioKey === 'adr' ? '%' : ratioKey === 'pe' || ratioKey === 'pb' ? 'x' : ''}
                </text>
              </g>
            );
          })}

          {/* Area fill */}
          {points.length > 1 && (
            <path d={areaPath} fill="url(#glowGradient)" />
          )}

          {/* Trend line */}
          {points.length > 1 && (
            <path d={linePath} fill="none" stroke="var(--primary-neon)" strokeWidth="2.5" filter="url(#glowFilter)" strokeLinecap="round" strokeLinejoin="round" />
          )}

          {/* X labels & points */}
          {points.map((pt, idx) => {
            const x = getX(idx);
            const skipLabel = points.length > 12 && idx % 2 !== 0;
            return (
              <g key={idx}>
                {!skipLabel && (
                  <text x={x} y={height - paddingY + 16} fill="var(--text-muted)" fontSize="8.5" textAnchor="middle">
                    {pt.period}
                  </text>
                )}
                {hoveredIdx === idx && (
                  <line x1={x} y1={paddingY} x2={x} y2={height - paddingY} stroke="rgba(0, 255, 65, 0.25)" strokeDasharray="3" />
                )}
                <circle 
                  cx={x} 
                  cy={getY(pt.value)} 
                  r={hoveredIdx === idx ? 5.5 : 3.5} 
                  fill={hoveredIdx === idx ? 'var(--primary-neon)' : '#050a07'} 
                  stroke="var(--primary-neon)" 
                  strokeWidth="2" 
                  style={{ cursor: 'pointer', transition: 'all 0.15s ease' }}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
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
  const [splits, setSplits] = useState<StockSplit[]>([]);
  const [actionsSubTab, setActionsSubTab] = useState<'splits' | 'announcements'>('splits');
  const [financials, setFinancials] = useState<FinancialExtraction[]>([]);
  const [selectedFinancialIdx, setSelectedFinancialIdx] = useState(0);
  const [reportingBasis, setReportingBasis] = useState<'consolidated' | 'unconsolidated'>('consolidated');
  const [periodType, setPeriodType] = useState<'quarters' | 'annual'>('annual');
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'actions' | 'financials' | 'ratios' | 'ai_query'>('general');
  const [selectedRatioKey, setSelectedRatioKey] = useState<string>('pe');
  const [financialSubTab, setFinancialSubTab] = useState<'income' | 'balance' | 'cash_flow' | 'equity'>('income');

  // Sort helper to sort reporting periods by latest to oldest
  const getPeriodSortValue = (fin: FinancialExtraction) => {
    let year = fin.fiscal_year || 0;
    if (!year && fin.period) {
      const yearMatch = fin.period.match(/\b(19|20)\d{2}\b/);
      if (yearMatch) {
        year = parseInt(yearMatch[0], 10);
      }
    }
    
    let quarterValue = 0;
    const rt = (fin.report_type || fin.period || '').toUpperCase();
    if (rt.includes('Q1')) {
      quarterValue = 1;
    } else if (rt.includes('Q2') || rt.includes('HY') || rt.includes('HALF')) {
      quarterValue = 2;
    } else if (rt.includes('Q3') || rt.includes('9M') || rt.includes('NINE')) {
      quarterValue = 3;
    } else if (rt.includes('Q4') || rt.includes('ANNUAL') || rt.includes('FY') || rt.includes('FULL')) {
      quarterValue = 4;
    } else {
      if (rt.includes('MAR')) quarterValue = 1;
      else if (rt.includes('JUN')) quarterValue = 2;
      else if (rt.includes('SEP')) quarterValue = 3;
      else if (rt.includes('DEC')) quarterValue = 4;
    }
    
    return year * 5 + quarterValue;
  };

  const sortedFinancials = [...financials].sort((a, b) => getPeriodSortValue(b) - getPeriodSortValue(a));

  const filteredFinancials = sortedFinancials.filter(fin => {
    const matchesBasis = reportingBasis === 'consolidated' ? fin.is_consolidated : !fin.is_consolidated;
    if (periodType === 'annual') {
      const isAnnual = (fin.report_type || fin.period || '').toLowerCase().includes('annual') ||
                      (fin.report_type || fin.period || '').toLowerCase().includes('fy');
      return matchesBasis && isAnnual;
    }
    return matchesBasis;
  });

  // Auto-detect and set initial reporting basis depending on what is available in financials
  useEffect(() => {
    if (financials.length > 0) {
      const hasConsolidated = financials.some(f => f.is_consolidated);
      const hasUnconsolidated = financials.some(f => !f.is_consolidated);
      if (!hasConsolidated && hasUnconsolidated) {
        setReportingBasis('unconsolidated');
      } else if (hasConsolidated) {
        setReportingBasis('consolidated');
      }
    }
  }, [financials]);

  const handleBasisChange = (basis: 'consolidated' | 'unconsolidated') => {
    setReportingBasis(basis);
    setSelectedFinancialIdx(0);
  };

  const openPdfAtPage = (statementType: 'P&L' | 'BS' | 'CF' | 'EQ', current: FinancialExtraction, customPageNum?: string | null) => {
    if (!current || !current.source_file) return;
    
    let pageNum: number | null = null;
    if (statementType === 'CF') {
      if (current.source_page_cash_flow) {
        pageNum = /^\d+$/.test(current.source_page_cash_flow.trim())
          ? parseInt(current.source_page_cash_flow.trim(), 10)
          : parseSourcePage(current.source_page_cash_flow, 'CF');
      } else {
        pageNum = parseSourcePage(current.source_page, 'CF');
      }
    } else {
      pageNum = parseSourcePage(current.source_page, statementType);
    }
    
    // Fallback override if customPageNum is provided
    if (customPageNum && /^\d+$/.test(customPageNum.trim())) {
      pageNum = parseInt(customPageNum.trim(), 10);
    }
    
    const host = typeof window !== 'undefined' ? window.location.hostname : '146.56.48.126';
    let url = `http://${host}:8090/financials/${symbol.toUpperCase()}/${current.source_file}`;
    if (pageNum) {
      url += `#page=${pageNum}`;
    }
    window.open(url, '_blank');
  };

  useEffect(() => {
    if (!symbol) return;

    const fetchData = async () => {
      try {
        setLoading(true);
        // Load stock master & current price
        const stockData = await api.getStock(symbol);
        setStock(stockData);

        // Load prices, reports, announcements in parallel
        const [pricesData, ohlcData, reportsData, annData, financialsData, splitsData] = await Promise.all([
          api.getStockPrices(symbol, 10000),
          api.getStockOHLC(symbol, 10000),
          api.getReports(symbol),
          api.getAnnouncements(symbol),
          api.getFinancialExtractions(symbol).catch(err => {
            console.error("Error loading financial extractions:", err);
            return [];
          }),
          api.getStockSplits(symbol).catch(err => {
            console.error("Error loading stock splits:", err);
            return [];
          })
        ]);

        setPrices(pricesData);
        setOhlc(ohlcData);
        setReports(reportsData);
        setAnnouncements(annData);
        setFinancials(financialsData);
        setSplits(splitsData);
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
        { id: 'ratios', label: 'Ratios', icon: Percent },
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

      {/* Main Container: Profile */}
      <div style={{ width: '100%' }}>
        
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

          {/* Sub-tabs for corporate action types */}
          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem' }}>
            {[
              { id: 'splits', label: 'Stock Splits' },
              { id: 'announcements', label: 'Announcements' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActionsSubTab(tab.id as any)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '6px',
                  border: actionsSubTab === tab.id ? '1px solid var(--primary-neon)' : '1px solid rgba(255, 255, 255, 0.08)',
                  background: actionsSubTab === tab.id ? 'rgba(0, 255, 65, 0.06)' : 'rgba(255, 255, 255, 0.01)',
                  color: actionsSubTab === tab.id ? 'var(--primary-neon)' : 'var(--text-muted)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {actionsSubTab === 'splits' && (
            splits.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', textAlign: 'center', padding: '3rem 0', border: '1px dashed var(--border-color)', borderRadius: '12px' }}>
                No historical stock splits on record for {stock.symbol}.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {splits.map(split => (
                  <div key={split.id} className="card-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderLeft: '3px solid #00a3ff', paddingLeft: '1.25rem' }}>
                    <div>
                      <span style={{ fontSize: '0.65rem', color: '#00a3ff', textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.05em' }}>Split Event</span>
                      <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.1rem' }}>Ratio {split.ratio_str || `${split.new_shares}:${split.old_shares}`}</h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>Every {split.old_shares} share(s) split into {split.new_shares} new share(s)</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.05em' }}>Effective Date</span>
                      <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.1rem' }}>{split.split_date}</p>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}



          {actionsSubTab === 'announcements' && (
            announcements.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', textAlign: 'center', padding: '3rem 0', border: '1px dashed var(--border-color)', borderRadius: '12px' }}>
                No recent announcements on record for {stock.symbol}.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '600px', overflowY: 'auto' }}>
                {announcements.map((ann) => (
                  <div key={ann.id} className="card-item" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderLeft: '3px solid #6b7280', paddingLeft: '1.25rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                      <span>{ann.announcement_time || 'Morning'}</span>
                      <span>{ann.announcement_date}</span>
                    </div>
                    <p style={{ color: 'var(--text-main)', fontWeight: 600, fontSize: '0.95rem', lineHeight: 1.5 }}>{ann.title}</p>
                    {ann.pdf_url && (
                      <a href={ann.pdf_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-neon)', fontWeight: 700, fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', alignSelf: 'flex-start', marginTop: '0.2rem' }}>
                        Download Filing <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )
          )}


        </div>
      </div>
    )}

    {/* Tab 3: Financials */}
    {activeTab === 'financials' && (
      financials.length === 0 ? (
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
            Status: Compilation Awaiting Ingestion
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', width: '100%' }}>
          {/* Controls Bar */}
          <div className="glass-panel" style={{ padding: '1.5rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem' }}>
            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {/* Basis selector */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Basis</span>
                <div style={{ display: 'flex', background: 'rgba(0, 0, 0, 0.4)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <button
                    onClick={() => handleBasisChange('consolidated')}
                    style={{
                      padding: '6px 16px',
                      border: 'none',
                      borderRadius: '6px',
                      background: reportingBasis === 'consolidated' ? 'var(--primary-neon)' : 'transparent',
                      color: reportingBasis === 'consolidated' ? '#050a07' : 'var(--text-muted)',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: reportingBasis === 'consolidated' ? '0 0 10px rgba(0, 255, 65, 0.3)' : 'none'
                    }}
                  >
                    Consolidated
                  </button>
                  <button
                    onClick={() => handleBasisChange('unconsolidated')}
                    style={{
                      padding: '6px 16px',
                      border: 'none',
                      borderRadius: '6px',
                      background: reportingBasis === 'unconsolidated' ? 'var(--primary-neon)' : 'transparent',
                      color: reportingBasis === 'unconsolidated' ? '#050a07' : 'var(--text-muted)',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: reportingBasis === 'unconsolidated' ? '0 0 10px rgba(0, 255, 65, 0.3)' : 'none'
                    }}
                  >
                    Standalone
                  </button>
                </div>
              </div>

              {/* Frequency selector */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Frequency</span>
                <div style={{ display: 'flex', background: 'rgba(0, 0, 0, 0.4)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <button
                    onClick={() => setPeriodType('quarters')}
                    style={{
                      padding: '6px 16px',
                      border: 'none',
                      borderRadius: '6px',
                      background: periodType === 'quarters' ? 'var(--primary-neon)' : 'transparent',
                      color: periodType === 'quarters' ? '#050a07' : 'var(--text-muted)',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: periodType === 'quarters' ? '0 0 10px rgba(0, 255, 65, 0.3)' : 'none'
                    }}
                  >
                    Quarters
                  </button>
                  <button
                    onClick={() => setPeriodType('annual')}
                    style={{
                      padding: '6px 16px',
                      border: 'none',
                      borderRadius: '6px',
                      background: periodType === 'annual' ? 'var(--primary-neon)' : 'transparent',
                      color: periodType === 'annual' ? '#050a07' : 'var(--text-muted)',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: periodType === 'annual' ? '0 0 10px rgba(0, 255, 65, 0.3)' : 'none'
                    }}
                  >
                    Annual
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-end' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Unit: Millions (PKR)</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--primary-neon)', fontWeight: 600 }}>★ Click cells to open PDF sources</span>
            </div>
          </div>

          {filteredFinancials.length === 0 ? (
            <div className="glass-panel" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
              <BarChart3 size={32} style={{ color: 'var(--text-muted)', marginBottom: '1rem' }} />
              <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', fontStyle: 'italic' }}>
                No {reportingBasis} financial reports found matching the "{periodType}" filter.
              </p>
            </div>
          ) : (
            <>
              {/* Sub-Tabs Navigation */}
              <div style={{ 
                display: 'flex', 
                gap: '0.5rem', 
                borderBottom: '1px solid var(--border-color)', 
                paddingBottom: '2px',
                marginTop: '1rem'
              }}>
                {[
                  { id: 'income', label: 'Income Statement' },
                  { id: 'balance', label: 'Balance Sheet' },
                  { id: 'cash_flow', label: 'Cash Flow' },
                  { id: 'equity', label: 'Changes in Equity' }
                ].map(sub => {
                  const isSubActive = financialSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      onClick={() => setFinancialSubTab(sub.id as any)}
                      style={{
                        background: isSubActive ? 'rgba(0, 255, 65, 0.05)' : 'none',
                        border: 'none',
                        padding: '0.6rem 1.25rem',
                        color: isSubActive ? 'var(--primary-neon)' : 'var(--text-muted)',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        borderRadius: '6px',
                        borderBottom: isSubActive ? '2px solid var(--primary-neon)' : '2px solid transparent',
                        transition: 'all 0.15s ease',
                        letterSpacing: '0.05em',
                        textTransform: 'uppercase'
                      }}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>

              {/* Grid content */}
              {(() => {
                const firstReport = filteredFinancials[0];
                const isBank = stock?.industry?.toLowerCase().includes('bank') || filteredFinancials.some(f => f.markup_earned !== null);

                // Define metrics rows depending on active sub-tab
                let activeRows: any[] = [];
                if (financialSubTab === 'income') {
                  const baseBankRows = [
                    { label: 'Markup / Interest Earned', key: 'markup_earned', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Markup / Interest Expensed', key: 'markup_expensed', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Net Markup / Interest Income', key: 'net_markup_income', isHighlight: true, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { 
                      label: 'Non-Markup / Non-Interest Income', 
                      key: 'non_markup_income', 
                      isHighlight: false, 
                      isSpecialHighlight: false, 
                      isEps: false, 
                      statementType: 'P&L' as const,
                      children: [
                        { label: 'Fee & Commission Income', key: 'fee_and_commission_income' },
                        { label: 'Dividend Income', key: 'dividend_income' },
                        { label: 'Foreign Exchange Income', key: 'foreign_exchange_income' },
                        { label: 'Gain / (Loss) on Securities', key: 'gain_loss_on_securities', altKeys: ['gain_on_securities', 'net_gain_on_securities', 'net_gain_loss_on_securities'] },
                        { label: 'Other Income', key: 'other_income' },
                        { label: 'Total Other Income', key: 'total_other_income' }
                      ]
                    },
                    { label: 'Total Income', key: 'total_income', isHighlight: true, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Operating Expenses', key: 'operating_expenses', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: "Workers' Welfare Fund", key: 'details', detailKey: 'workers_welfare_fund', isDetail: true, isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Other Charges', key: 'details', detailKey: 'other_charges', isDetail: true, isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Total Other Expenses', key: 'details', detailKey: 'total_other_expenses', isDetail: true, isHighlight: true, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Profit Before Provisions', key: 'details', detailKey: 'profit_before_credit_loss', isDetail: true, isHighlight: true, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Credit Loss Allowance / Provisions', key: 'details', detailKey: 'credit_loss_allowance', altKeys: ['provisions', 'credit_loss_allowance_and_write_offs_net', 'credit_loss_allowance_and_write_offs'], isDetail: true, isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Profit Before Tax (PBT)', key: 'profit_before_tax', isHighlight: true, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Taxation', key: 'details', detailKey: 'taxation', altKeys: ['tax', 'provision_for_taxation'], isDetail: true, isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Profit After Tax (PAT)', key: 'profit_after_tax', isHighlight: true, isSpecialHighlight: true, isEps: false, statementType: 'P&L' as const },
                    { label: 'Earnings Per Share (Basic)', key: 'eps_basic', isHighlight: false, isSpecialHighlight: false, isEps: true, statementType: 'P&L' as const },
                    { label: 'Earnings Per Share (Diluted)', key: 'eps_diluted', isHighlight: false, isSpecialHighlight: false, isEps: true, statementType: 'P&L' as const }
                  ];

                  const baseCorporateRows = [
                    { label: 'Revenue / Net Sales', key: 'revenue', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Cost of Sales', key: 'cost_of_sales', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Gross Profit', key: 'gross_profit', isHighlight: true, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { label: 'Finance Cost', key: 'finance_cost', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'P&L' as const },
                    { 
                      label: 'Operating Profit', 
                      key: 'operating_profit', 
                      isHighlight: true, 
                      isSpecialHighlight: false, 
                      isEps: false, 
                      statementType: 'P&L' as const,
                      children: [
                        { label: 'Selling & Distribution Expenses', key: 'selling_expenses' },
                        { label: 'Administrative Expenses', key: 'administrative_expenses' },
                        { label: 'Other Operating Expenses', key: 'other_operating_expenses' },
                        { label: 'Other Income', key: 'other_income' }
                      ]
                    },
                    { 
                      label: 'Profit Before Tax (PBT)', 
                      key: 'profit_before_tax', 
                      isHighlight: false, 
                      isSpecialHighlight: false, 
                      isEps: false, 
                      statementType: 'P&L' as const,
                      children: [
                        { label: 'Taxation', key: 'taxation', altKeys: ['tax', 'provision_for_taxation'] }
                      ]
                    },
                    { label: 'Profit After Tax (PAT)', key: 'profit_after_tax', isHighlight: true, isSpecialHighlight: true, isEps: false, statementType: 'P&L' as const },
                    { label: 'Earnings Per Share (Basic)', key: 'eps_basic', isHighlight: false, isSpecialHighlight: false, isEps: true, statementType: 'P&L' as const },
                    { label: 'Earnings Per Share (Diluted)', key: 'eps_diluted', isHighlight: false, isSpecialHighlight: false, isEps: true, statementType: 'P&L' as const }
                  ];

                  const baseRows = isBank ? baseBankRows : baseCorporateRows;
                  baseRows.forEach((row: any) => {
                    if (row.isDetail) {
                      const keysToCheck = [row.detailKey, ...(row.altKeys || [])];
                      let foundKey = row.detailKey;
                      for (const k of keysToCheck) {
                        const hasVal = filteredFinancials.some(fin => 
                          fin.details && 
                          typeof fin.details === 'object' && 
                          fin.details[k] !== null && 
                          fin.details[k] !== undefined
                        );
                        if (hasVal) {
                          foundKey = k;
                          break;
                        }
                      }
                      activeRows.push({
                        ...row,
                        detailKey: foundKey
                      });
                    } else {
                      activeRows.push(row);
                    }

                    if (row.children) {
                      row.children.forEach((child: any) => {
                        const keysToCheck = [child.key, ...(child.altKeys || [])];
                        let foundKey: string | undefined = undefined;
                        for (const k of keysToCheck) {
                          const hasVal = filteredFinancials.some(fin => 
                            fin.details && 
                            typeof fin.details === 'object' && 
                            fin.details[k] !== null && 
                            fin.details[k] !== undefined
                          );
                          if (hasVal) {
                            foundKey = k;
                            break;
                          }
                        }
                        if (foundKey) {
                          activeRows.push({
                            label: `↳ ${child.label}`,
                            key: 'details',
                            detailKey: foundKey,
                            isDetail: true,
                            isNested: true,
                            isHighlight: false,
                            isSpecialHighlight: false,
                            isEps: false,
                            statementType: row.statementType
                          });
                        }
                      });
                    }
                  });

                } else if (financialSubTab === 'balance') {
                  const baseBalanceSheetRows = [
                    {
                      label: 'Total Assets',
                      key: 'total_assets',
                      isHighlight: true,
                      isSpecialHighlight: false,
                      isEps: false,
                      statementType: 'BS' as const,
                      children: [
                        { label: 'Cash and balances with treasury banks', key: 'bs_cash_balances', altKeys: ['cash_balances', 'bs_cash_and_balances_with_treasury_banks'] },
                        { label: 'Balances with other banks', key: 'bs_balances_other_banks', altKeys: ['balances_other_banks', 'bs_balances_with_other_banks'] },
                        { label: 'Lendings to financial institutions', key: 'bs_lendings_institutions', altKeys: ['lendings_institutions', 'bs_lendings_to_financial_institutions'] },
                        { label: 'Investments (net)', key: 'bs_investments', altKeys: ['investments', 'bs_net_investments'] },
                        { label: 'Advances (net)', key: 'bs_advances', altKeys: ['advances', 'bs_net_advances', 'bs_net_financing_and_related_assets'] },
                        { label: 'Fixed assets / Property & equipment', key: 'bs_fixed_assets', altKeys: ['fixed_assets', 'bs_property_and_equipment'] },
                        { label: 'Right-of-use assets', key: 'bs_right_of_use_assets' },
                        { label: 'Intangible assets', key: 'bs_intangible_assets' },
                        { label: 'Deferred tax assets', key: 'bs_deferred_tax_assets' },
                        { label: 'Other assets', key: 'bs_other_assets' }
                      ]
                    },
                    {
                      label: 'Total Liabilities',
                      key: 'total_liabilities',
                      isHighlight: true,
                      isSpecialHighlight: false,
                      isEps: false,
                      statementType: 'BS' as const,
                      children: [
                        { label: 'Bills payable', key: 'bs_bills_payable' },
                        { label: 'Borrowings', key: 'bs_borrowings' },
                        { label: 'Deposits and other accounts', key: 'bs_deposits', altKeys: ['bs_deposits_and_other_accounts'] },
                        { label: 'Subordinated debt', key: 'bs_subordinated_debt', altKeys: ['subordinated_debt', 'bs_subordinated_debt_instruments'] },
                        { label: 'Deferred tax liabilities', key: 'bs_deferred_tax_liabilities' },
                        { label: 'Other liabilities', key: 'bs_other_liabilities' }
                      ]
                    },
                    {
                      label: 'Shareholders\' Equity',
                      key: 'shareholders_equity',
                      isHighlight: true,
                      isSpecialHighlight: false,
                      isEps: false,
                      statementType: 'BS' as const,
                      children: [
                        { label: 'Share capital / Paid-up capital', key: 'bs_share_capital' },
                        { label: 'Reserves', key: 'bs_reserves' },
                        { label: 'Surplus on revaluation of assets', key: 'bs_surplus_revaluation', altKeys: ['bs_surplus_deficit_revaluation'] },
                        { label: 'Unappropriated profit', key: 'bs_unappropriated_profit', altKeys: ['bs_retained_earnings'] }
                      ]
                    },
                    { label: 'Total Deposits', key: 'total_deposits', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'BS' as const },
                    { label: 'Total Advances', key: 'total_advances', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'BS' as const },
                    { label: 'Total Investments', key: 'total_investments', isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'BS' as const },
                  ];

                  baseBalanceSheetRows.forEach(row => {
                    activeRows.push(row);
                    if (row.children) {
                      row.children.forEach(child => {
                        const keysToCheck = [child.key, ...((child as any).altKeys || [])];
                        let foundKey: string | undefined = undefined;
                        for (const k of keysToCheck) {
                          const hasVal = filteredFinancials.some(fin => 
                            fin.details && 
                            typeof fin.details === 'object' && 
                            fin.details[k] !== null && 
                            fin.details[k] !== undefined
                          );
                          if (hasVal) {
                            foundKey = k;
                            break;
                          }
                        }
                        if (foundKey) {
                          activeRows.push({
                            label: `↳ ${child.label}`,
                            key: 'details',
                            detailKey: foundKey,
                            isDetail: true,
                            isNested: true,
                            isHighlight: false,
                            isSpecialHighlight: false,
                            isEps: false,
                            statementType: row.statementType
                          });
                        }
                      });
                    }
                  });
                } else if (financialSubTab === 'cash_flow') {
                  const baseCashFlowRows = [
                    { 
                      label: 'Operating Cash Flow', 
                      key: 'cash_flow_operating', 
                      isHighlight: true, 
                      isSpecialHighlight: false, 
                      isEps: false, 
                      statementType: 'CF' as const,
                      children: [
                        { label: 'Profit before taxation', key: 'cf_profit_before_taxation', altKeys: ['profit_before_taxation', 'cf_pbt', 'cf_profit_before_tax'] },
                        { label: 'Dividend income (less)', key: 'cf_dividend_income_less', altKeys: ['dividend_income_less', 'cf_dividend_income', 'cf_less_dividend_income'] },
                        { label: 'Depreciation', key: 'cf_depreciation', altKeys: ['depreciation', 'cf_depreciation_charge'] },
                        { label: 'Amortisation', key: 'cf_amortisation', altKeys: ['amortisation', 'cf_amortisation_charge'] },
                        { label: 'Depreciation & Amortisation', key: 'cf_depreciation_amortisation', altKeys: ['depreciation_amortisation', 'cf_depreciation_and_amortisation'] },
                        { label: 'Credit loss allowance / Provisions', key: 'cf_credit_loss_allowance', altKeys: ['credit_loss_allowance', 'cf_provisions', 'cf_provision_for_credit_losses'] },
                        { label: 'Islamic financings & related assets change', key: 'cf_islamic_financing_change', altKeys: ['islamic_financing_change', 'cf_advances_change', 'cf_islamic_financings_and_related_assets_change'] },
                        { label: 'Due from financial institutions change', key: 'cf_due_from_financial_institutions_change', altKeys: ['due_from_financial_institutions_change', 'cf_due_from_financial_institutions'] },
                        { label: 'Other assets change', key: 'cf_other_assets_change', altKeys: ['other_assets_change', 'cf_other_assets'] },
                        { label: 'Deposits & other accounts change', key: 'cf_deposits_change', altKeys: ['deposits_change', 'cf_total_deposits_change', 'cf_deposits_and_other_accounts_change'] },
                        { label: 'Due to financial institutions change', key: 'cf_due_to_financial_institutions_change', altKeys: ['due_to_financial_institutions_change', 'cf_due_to_financial_institutions'] },
                        { label: 'Bills payable change', key: 'cf_bills_payable_change', altKeys: ['bills_payable_change', 'cf_bills_payable'] },
                        { label: 'Other liabilities change', key: 'cf_other_liabilities_change', altKeys: ['other_liabilities_change', 'cf_other_liabilities'] },
                        { label: 'Net profit / return received', key: 'cf_net_profit_return_received', altKeys: ['net_profit_return_received', 'cf_profit_received', 'cf_interest_received'] },
                        { label: 'Net profit / return paid', key: 'cf_net_profit_return_paid', altKeys: ['net_profit_return_paid', 'cf_profit_paid', 'cf_interest_paid'] },
                        { label: 'Income tax paid', key: 'cf_income_tax_paid', altKeys: ['income_tax_paid', 'cf_tax_paid'] }
                      ]
                    },
                    { 
                      label: 'Investing Cash Flow', 
                      key: 'cash_flow_investing', 
                      isHighlight: true, 
                      isSpecialHighlight: false, 
                      isEps: false, 
                      statementType: 'CF' as const,
                      children: [
                        { label: 'Net investments in securities', key: 'cf_net_investments_securities', altKeys: ['net_investments_securities', 'cf_net_investments', 'cf_investments_change'] },
                        { label: 'Amortised cost securities', key: 'cf_net_investments_amortised_cost', altKeys: ['net_investments_amortised_cost', 'cf_investments_amortised_cost'] },
                        { label: 'FVOCI securities', key: 'cf_net_investments_fvoci', altKeys: ['net_investments_fvoci', 'cf_investments_fvoci'] },
                        { label: 'FVTPL securities', key: 'cf_net_investments_fvtpl', altKeys: ['net_investments_fvtpl', 'cf_investments_fvtpl'] },
                        { label: 'Dividends received', key: 'cf_dividends_received', altKeys: ['dividends_received', 'cf_dividend_received'] },
                        { label: 'Investments in property & equipment', key: 'cf_investments_property_equipment', altKeys: ['investments_property_equipment', 'cf_capital_expenditure', 'cf_capex', 'cf_purchase_of_fixed_assets'] },
                        { label: 'Investments in intangible assets', key: 'cf_investments_intangible_assets', altKeys: ['investments_intangible_assets', 'cf_purchase_of_intangibles'] },
                        { label: 'Proceeds from sale of property & equipment', key: 'cf_proceeds_sale_property_equipment', altKeys: ['proceeds_sale_property_equipment', 'cf_proceeds_disposal_fixed_assets'] }
                      ]
                    },
                    { 
                      label: 'Financing Cash Flow', 
                      key: 'cash_flow_financing', 
                      isHighlight: true, 
                      isSpecialHighlight: false, 
                      isEps: false, 
                      statementType: 'CF' as const,
                      children: [
                        { label: 'Payment of lease liabilities', key: 'cf_payment_lease_liability', altKeys: ['payment_lease_liability', 'cf_lease_payments', 'cf_lease_liability_payments'] },
                        { label: 'Dividend paid', key: 'cf_dividend_paid', altKeys: ['dividend_paid', 'cf_dividends_paid'] }
                      ]
                    },
                    { label: 'Cash & Cash Equivalents (Beginning)', key: 'cf_cash_equivalents_beginning', altKeys: ['cash_equivalents_beginning', 'cf_cash_equivalents_beginning_of_period'], isHighlight: false, isSpecialHighlight: false, isEps: false, statementType: 'CF' as const },
                    { label: 'Cash & Cash Equivalents (End)', key: 'cf_cash_equivalents_end', altKeys: ['cash_equivalents_end', 'cf_cash_equivalents_end_of_period'], isHighlight: true, isSpecialHighlight: false, isEps: false, statementType: 'CF' as const }
                  ];

                  baseCashFlowRows.forEach(row => {
                    activeRows.push(row);
                    if (row.children) {
                      row.children.forEach(child => {
                        const keysToCheck = [child.key, ...((child as any).altKeys || [])];
                        let foundKey: string | undefined = undefined;
                        for (const k of keysToCheck) {
                          const hasVal = filteredFinancials.some(fin => 
                            fin.details && 
                            typeof fin.details === 'object' && 
                            fin.details[k] !== null && 
                            fin.details[k] !== undefined
                          );
                          if (hasVal) {
                            foundKey = k;
                            break;
                          }
                        }
                        if (foundKey) {
                          activeRows.push({
                            label: `↳ ${child.label}`,
                            key: 'details',
                            detailKey: foundKey,
                            isDetail: true,
                            isNested: true,
                            isHighlight: false,
                            isSpecialHighlight: false,
                            isEps: false,
                            statementType: row.statementType
                          });
                        }
                      });
                    }
                  });
                } else if (financialSubTab === 'equity') {
                  const baseEquityRows = [
                    { 
                      label: 'Statement of Changes in Equity', 
                      key: 'shareholders_equity', 
                      isHighlight: true, 
                      isSpecialHighlight: false, 
                      isEps: false, 
                      statementType: 'EQ' as const,
                      children: [
                        { label: 'Opening Balance', key: 'eq_opening_balance', altKeys: ['eq_opening_equity_balance'] },
                        { label: 'Profit after taxation', key: 'eq_profit_after_tax', altKeys: ['eq_profit_after_taxation'] },
                        { label: 'Other comprehensive income / loss', key: 'eq_other_comprehensive_income', altKeys: ['eq_other_comprehensive_loss', 'eq_oci'] },
                        { label: 'Dividends paid / Transactions with owners', key: 'eq_dividends_paid', altKeys: ['eq_distributions', 'eq_dividend_paid'] },
                        { label: 'Share capital', key: 'eq_share_capital' },
                        { label: 'Share premium', key: 'eq_share_premium' },
                        { label: 'Statutory reserve', key: 'eq_statutory_reserve' },
                        { label: 'Non-distributable capital reserve', key: 'eq_non_distributable_capital_reserve', altKeys: ['eq_capital_reserves_other'] },
                        { label: 'General reserve', key: 'eq_general_reserve', altKeys: ['eq_general_reserves'] },
                        { label: 'Unappropriated profit / Retained earnings', key: 'eq_unappropriated_profit', altKeys: ['eq_retained_earnings'] },
                        { label: 'Surplus on revaluation of assets', key: 'eq_surplus_revaluation_assets', altKeys: ['eq_surplus_on_revaluation'] },
                        { label: 'Total Equity (Closing Balance)', key: 'eq_total_equity', altKeys: ['eq_closing_balance'] }
                      ]
                    },
                    { label: 'Open PDF changes in Equity Page', key: 'source_page', isHighlight: false, isSpecialHighlight: false, isEps: false, isEquityPageLink: true, statementType: 'EQ' as const }
                  ];

                  baseEquityRows.forEach(row => {
                    activeRows.push(row);
                    if (row.children) {
                      row.children.forEach(child => {
                        const keysToCheck = [child.key, ...((child as any).altKeys || [])];
                        let foundKey: string | undefined = undefined;
                        for (const k of keysToCheck) {
                          const hasVal = filteredFinancials.some(fin => 
                            fin.details && 
                            typeof fin.details === 'object' && 
                            fin.details[k] !== null && 
                            fin.details[k] !== undefined
                          );
                          if (hasVal) {
                            foundKey = k;
                            break;
                          }
                        }
                        if (foundKey) {
                          activeRows.push({
                            label: `↳ ${child.label}`,
                            key: 'details',
                            detailKey: foundKey,
                            isDetail: true,
                            isNested: true,
                            isHighlight: false,
                            isSpecialHighlight: false,
                            isEps: false,
                            statementType: row.statementType
                          });
                        }
                      });
                    }
                  });
                }

                return (
                  <div style={{ width: '100%', overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', background: '#050a07', marginTop: '1.5rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', color: '#8abf9d', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: '#0d1510', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '1rem', borderRight: '1px solid var(--border-color)', color: 'var(--primary-neon)', fontWeight: 800, minWidth: '245px', position: 'sticky', left: 0, background: '#0d1510', zIndex: 10 }}>
                            Financial Metric
                          </th>
                          {filteredFinancials.map(fin => {
                            let pdfUrl = '';
                            if (fin.source_file) {
                              const host = typeof window !== 'undefined' ? window.location.hostname : '146.56.48.126';
                              pdfUrl = `http://${host}:8090/financials/${symbol.toUpperCase()}/${fin.source_file}`;
                            }
                            return (
                              <th key={fin.id} style={{ padding: '1rem', borderRight: '1px solid var(--border-color)', textAlign: 'right', minWidth: '150px' }}>
                                <div style={{ fontWeight: 800, color: 'var(--text-main)', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.2rem' }}>
                                  <span>{formatPeriodLabel(fin.period)}</span>
                                  {pdfUrl && (
                                    <a
                                      href={pdfUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.25rem',
                                        fontSize: '0.65rem',
                                        color: 'var(--primary-neon)',
                                        textDecoration: 'underline',
                                        margin: '0.25rem 0 0 0',
                                        fontWeight: 700
                                      }}
                                    >
                                      <FileText size={10} /> PDF
                                    </a>
                                  )}
                                </div>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {activeRows.map((row, rIdx) => {
                          return (
                            <tr 
                              key={rIdx} 
                              style={{ 
                                borderBottom: '1px solid rgba(26, 44, 31, 0.3)',
                                background: row.isSpecialHighlight ? 'rgba(0, 255, 65, 0.04)' : row.isHighlight ? 'rgba(255, 255, 255, 0.01)' : 'transparent',
                                fontWeight: row.isHighlight || row.isSpecialHighlight ? 700 : 400
                              }}
                            >
                              {/* Metric Label Column */}
                              <td style={{ 
                                padding: row.isNested ? '0.5rem 1rem 0.5rem 2.5rem' : '0.75rem 1rem', 
                                borderRight: '1px solid var(--border-color)', 
                                color: row.isSpecialHighlight ? 'var(--primary-neon)' : row.isHighlight ? 'var(--text-main)' : row.isNested ? 'rgba(138, 191, 157, 0.7)' : 'var(--text-muted)',
                                position: 'sticky',
                                left: 0,
                                background: row.isSpecialHighlight ? '#0a1a10' : row.isHighlight ? '#080f0c' : '#050a07',
                                zIndex: 9,
                                borderBottom: '1px solid rgba(26, 44, 31, 0.3)',
                                fontSize: row.isNested ? '0.78rem' : 'inherit'
                              }}>
                                {row.label}
                              </td>
                              
                              {/* Period Values Columns */}
                              {filteredFinancials.map(fin => {
                                const val = row.isDetail
                                  ? (fin.details && typeof fin.details === 'object' ? (fin.details[row.detailKey] ?? null) : null)
                                  : fin[row.key as keyof FinancialExtraction];
                                
                                if (row.isEquityPageLink) {
                                  const pageNum = parseSourcePage(fin.source_page, 'EQ');
                                  return (
                                    <td 
                                      key={fin.id} 
                                      className="clickable-financial-cell"
                                      onClick={() => openPdfAtPage('EQ', fin)}
                                      style={{ 
                                        padding: '0.75rem 1rem', 
                                        borderRight: '1px solid var(--border-color)', 
                                        textAlign: 'right',
                                        fontFamily: 'monospace',
                                        color: 'var(--primary-neon)',
                                        textDecoration: 'underline'
                                      }}
                                    >
                                      {pageNum ? `Page ${pageNum}` : 'Open PDF'}
                                    </td>
                                  );
                                }

                                return (
                                  <td 
                                    key={fin.id} 
                                    className="clickable-financial-cell"
                                    onClick={() => openPdfAtPage(row.statementType, fin)}
                                    style={{ 
                                      padding: row.isNested ? '0.5rem 1rem' : '0.75rem 1rem', 
                                      borderRight: '1px solid var(--border-color)', 
                                      textAlign: 'right',
                                      fontFamily: row.isEps ? 'monospace' : 'inherit',
                                      color: row.isSpecialHighlight ? 'var(--primary-neon)' : row.isNested ? 'rgba(138, 191, 157, 0.7)' : 'inherit',
                                      fontSize: row.isNested ? '0.78rem' : 'inherit'
                                    }}
                                  >
                                    {row.isEps ? (
                                      val !== null && val !== undefined ? `${Number(val).toFixed(2)} PKR` : '—'
                                    ) : (
                                      formatPKR(val as number)
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )
    )}

    {/* Tab: Ratios */}
    {activeTab === 'ratios' && stock && (
      <div className="glass-panel" style={{ padding: '2rem' }}>
        <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Percent size={18} style={{ color: 'var(--primary-neon)' }} />
          Financial Ratios Spreadsheet
        </h3>
        
        {/* Controls for reporting basis and frequency */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Basis</span>
              <div style={{ display: 'flex', background: 'rgba(0, 0, 0, 0.4)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <button 
                  onClick={() => setReportingBasis('consolidated')}
                  style={{
                    padding: '6px 16px',
                    border: 'none',
                    borderRadius: '6px',
                    background: reportingBasis === 'consolidated' ? 'var(--primary-neon)' : 'transparent',
                    color: reportingBasis === 'consolidated' ? '#050a07' : 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  Consolidated
                </button>
                <button 
                  onClick={() => setReportingBasis('unconsolidated')}
                  style={{
                    padding: '6px 16px',
                    border: 'none',
                    borderRadius: '6px',
                    background: reportingBasis === 'unconsolidated' ? 'var(--primary-neon)' : 'transparent',
                    color: reportingBasis === 'unconsolidated' ? '#050a07' : 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  Standalone
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Frequency</span>
              <div style={{ display: 'flex', background: 'rgba(0, 0, 0, 0.4)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <button 
                  onClick={() => setPeriodType('quarters')}
                  style={{
                    padding: '6px 16px',
                    border: 'none',
                    borderRadius: '6px',
                    background: periodType === 'quarters' ? 'var(--primary-neon)' : 'transparent',
                    color: periodType === 'quarters' ? '#050a07' : 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  Quarters
                </button>
                <button 
                  onClick={() => setPeriodType('annual')}
                  style={{
                    padding: '6px 16px',
                    border: 'none',
                    borderRadius: '6px',
                    background: periodType === 'annual' ? 'var(--primary-neon)' : 'transparent',
                    color: periodType === 'annual' ? '#050a07' : 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  Annual
                </button>
              </div>
            </div>
          </div>
          
          {(() => {
            const latestFin = filteredFinancials[0];
            const annualizedEps = latestFin ? getAnnualizedEps(latestFin) : null;
            const currentPe = (stock.latest_price && annualizedEps && annualizedEps > 0) 
              ? (stock.latest_price / annualizedEps).toFixed(2) + 'x' 
              : '—';
            
            const currentBvpsVal = (latestFin?.shareholders_equity && stock.ord_shares) 
              ? latestFin.shareholders_equity / stock.ord_shares 
              : null;
            const currentPb = (stock.latest_price && currentBvpsVal && currentBvpsVal > 0)
              ? (stock.latest_price / currentBvpsVal).toFixed(2) + 'x'
              : '—';

            return (
              <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
                <div style={{ padding: '0.4rem 0.8rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '6px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Latest Close</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#fff', fontFamily: 'monospace' }}>PKR {stock.latest_price?.toLocaleString() || '—'}</div>
                </div>
                <div style={{ padding: '0.4rem 0.8rem', background: 'rgba(0, 255, 65, 0.02)', borderRadius: '6px', border: '1px solid rgba(0, 255, 65, 0.15)', boxShadow: '0 0 10px rgba(0, 255, 65, 0.05)' }}>
                  <div style={{ fontSize: '0.62rem', color: 'var(--primary-neon)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Current P/E</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--primary-neon)', fontFamily: 'monospace' }}>{currentPe}</div>
                </div>
                <div style={{ padding: '0.4rem 0.8rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '6px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Current P/B</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#fff', fontFamily: 'monospace' }}>{currentPb}</div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* 📈 Ratios Visual Analytics Trend Chart */}
        {filteredFinancials.length > 0 && (() => {
          const isBank = stock?.industry?.toLowerCase().includes('bank') || filteredFinancials.some(f => f.markup_earned !== null);
          const ratioRows = [
            { label: 'Return on Assets (ROA)', key: 'roa' },
            { label: 'Return on Equity (ROE)', key: 'roe' },
            isBank 
              ? { label: 'Net Interest Margin (NIM)', key: 'nim' }
              : { label: 'Gross Profit Margin', key: 'nim' },
            { label: 'Cost-to-Income Ratio', key: 'costToIncome' },
            { label: 'Equity-to-Assets Ratio', key: 'equityToAssets' },
            isBank ? { label: 'Advances-to-Deposits Ratio (ADR)', key: 'adr' } : null,
            { label: 'Earnings Per Share (EPS)', key: 'eps' },
            { label: 'Book Value Per Share (BVPS)', key: 'bvps' },
            { label: 'Price-to-Earnings (P/E) Ratio', key: 'pe' },
            { label: 'Price-to-Book (P/B) Ratio', key: 'pb' },
          ].filter(Boolean) as any[];

          const activeLabel = ratioRows.find(r => r.key === selectedRatioKey)?.label || 'Ratio';
          return (
            <RatiosChart 
              data={filteredFinancials} 
              ratioKey={selectedRatioKey} 
              ratioLabel={activeLabel} 
              stock={stock} 
              ohlc={ohlc}
            />
          );
        })()}

        {filteredFinancials.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>
            No financial reports found to calculate ratios.
          </div>
        ) : (
          <div style={{ width: '100%', overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', background: '#050a07' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-color)', background: '#080f0c' }}>
                  <th style={{ padding: '1rem', textAlign: 'left', minWidth: '240px', borderRight: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Ratio Metric</th>
                  {filteredFinancials.map(fin => (
                    <th key={fin.id} style={{ padding: '1rem', textAlign: 'right', minWidth: '130px', borderRight: '1px solid var(--border-color)', color: 'var(--text-main)', fontSize: '0.85rem', fontWeight: 800 }}>
                      {fin.period}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const isBank = stock?.industry?.toLowerCase().includes('bank') || filteredFinancials.some(f => f.markup_earned !== null);
                  const ratioRows = [
                    { label: 'Profitability Ratios', isHeader: true },
                    { label: 'Return on Assets (ROA)', key: 'roa', description: 'Net profit divided by total assets. Measures operational efficiency.' },
                    { label: 'Return on Equity (ROE)', key: 'roe', description: 'Net profit divided by shareholders\' equity. Measures return to owners.' },
                    isBank 
                      ? { label: 'Net Interest Margin (NIM)', key: 'nim', description: 'Net interest/markup income divided by total assets.' }
                      : { label: 'Gross Profit Margin', key: 'nim', description: 'Gross profit divided by sales revenue.' },
                    { label: 'Cost-to-Income Ratio', key: 'costToIncome', description: 'Operating expenses divided by total income. Lower is better.' },
                    
                    { label: 'Capital & Strength Ratios', isHeader: true },
                    { label: 'Equity-to-Assets Ratio', key: 'equityToAssets', description: 'Shareholders\' equity divided by total assets. High indicates solvency.' },
                    isBank 
                      ? { label: 'Advances-to-Deposits Ratio (ADR)', key: 'adr', description: 'Total advances divided by total deposits.' }
                      : null,
                      
                    { label: 'Valuation & Per-Share Ratios', isHeader: true },
                    { label: 'Earnings Per Share (EPS)', key: 'eps', isEps: true, description: 'Basic earnings per share directly from company income statement.' },
                    { label: 'Book Value Per Share (BVPS)', key: 'bvps', description: 'Shareholders\' equity divided by total shares outstanding.' },
                    { label: 'Price-to-Earnings (P/E) Ratio', key: 'pe', description: 'Latest share price divided by current period basic EPS.' },
                    { label: 'Price-to-Book (P/B) Ratio', key: 'pb', description: 'Latest share price divided by BVPS.' },
                  ].filter(Boolean) as any[];

                  return ratioRows.map((row, idx) => {
                    if (row.isHeader) {
                      return (
                        <tr key={idx} style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid rgba(26,44,31,0.5)' }}>
                          <td colSpan={filteredFinancials.length + 1} style={{ padding: '0.6rem 1rem', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--primary-neon)' }}>
                            {row.label}
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr 
                        key={idx} 
                        onClick={() => setSelectedRatioKey(row.key)}
                        style={{ 
                          borderBottom: '1px solid rgba(26, 44, 31, 0.3)',
                          cursor: 'pointer',
                          background: selectedRatioKey === row.key ? 'rgba(0, 255, 65, 0.04)' : 'transparent',
                          fontWeight: selectedRatioKey === row.key ? 700 : 'inherit'
                        }}
                        className="clickable-financial-cell"
                      >
                        <td style={{ padding: '0.75rem 1rem', borderRight: '1px solid var(--border-color)', position: 'sticky', left: 0, background: selectedRatioKey === row.key ? '#07150c' : '#050a07', zIndex: 9, display: 'flex', alignItems: 'center', gap: '0.4rem', color: selectedRatioKey === row.key ? 'var(--primary-neon)' : 'var(--text-main)', transition: 'all 0.15s ease' }}>
                          <span style={{ fontSize: '0.9rem' }}>{row.label}</span>
                          <span className="tooltip-trigger" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', color: 'var(--text-muted)' }} title={row.description}>
                            <HelpCircle size={13} />
                          </span>
                        </td>
                        {filteredFinancials.map(fin => {
                          const computed = calculateRatios(fin, stock, ohlc);
                          let val = computed[row.key];
                          if (row.isEps) {
                            const basicEps = fin.eps_basic;
                            const dilutedEps = fin.eps_diluted;
                            const epsVal = (dilutedEps !== null && dilutedEps !== undefined && dilutedEps > 0) ? dilutedEps : basicEps;
                            val = epsVal !== null && epsVal !== undefined ? `${Number(epsVal).toFixed(2)} PKR` : '—';
                          }
                          return (
                            <td key={fin.id} style={{ padding: '0.75rem 1rem', borderRight: '1px solid var(--border-color)', textAlign: 'right', fontFamily: 'monospace', fontSize: '0.9rem', color: val !== '—' ? '#fff' : 'var(--text-muted)', fontWeight: selectedRatioKey === row.key ? 700 : 500 }}>
                              {val}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )}

    {/* Tab 4: AI Query */}
    {activeTab === 'ai_query' && (
      <div className="glass-panel" style={{ padding: '3.5rem 2rem', minHeight: '400px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '1.5rem', textAlign: 'center' }}>
        <MessageSquare size={48} style={{ color: 'var(--primary-neon)' }} />
        <div>
          <h3 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            Interactive AI Analysis
          </h3>
          <p style={{ color: 'var(--text-muted)', maxWidth: '500px', marginTop: '0.5rem', lineHeight: 1.6, fontSize: '0.95rem' }}>
            Launch a dedicated agent session targeted on {stock.symbol} to query audited financial statements, director reports, and corporate governance disclosures.
          </p>
        </div>
        
        <Link 
          href={`/ai-query?ticker=${stock.symbol}&create_chat=true`}
          className="btn-3d"
          style={{ padding: '12px 28px', fontSize: '0.9rem', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
        >
          Launch Analysis Page for {stock.symbol} <ExternalLink size={14} />
        </Link>
      </div>
    )}

      <style jsx global>{`
        @media (min-width: 1024px) {
          .stock-grid {
            grid-template-columns: 7fr 3.2fr !important;
          }
          .financials-grid {
            grid-template-columns: 2.8fr 9.2fr !important;
          }
        }
        .clickable-financial-cell {
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .clickable-financial-cell:hover {
          background-color: rgba(0, 255, 65, 0.08) !important;
          color: var(--primary-neon) !important;
        }
        .clickable-financial-row {
          display: flex;
          justify-content: space-between;
          border-bottom: 1px dashed rgba(255, 255, 255, 0.05);
          padding: 0.6rem 0.8rem;
          margin: 0 -0.8rem;
          border-radius: 4px;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .clickable-financial-row:hover {
          background-color: rgba(0, 255, 65, 0.06);
          border-bottom-color: var(--primary-neon);
          border-bottom-style: solid;
        }
        .clickable-financial-row.highlight-row {
          font-weight: 600;
          background-color: rgba(255, 255, 255, 0.01);
          border-bottom-style: dashed;
        }
        .clickable-financial-row.highlight-row:hover {
          background-color: rgba(0, 255, 65, 0.1);
        }
        .clickable-financial-row.special-highlight {
          border: 1px solid rgba(0, 255, 65, 0.2);
          background-color: rgba(0, 255, 65, 0.02);
          border-style: solid;
          margin-top: 0.25rem;
          margin-bottom: 0.25rem;
        }
        .clickable-financial-row.special-highlight:hover {
          background-color: rgba(0, 255, 65, 0.12);
          box-shadow: 0 0 10px rgba(0, 255, 65, 0.1);
        }
        .row-label {
          color: var(--text-muted);
          font-size: 0.9rem;
          transition: color 0.2s ease;
        }
        .clickable-financial-row:hover .row-label {
          color: var(--primary-neon);
        }
        .row-value {
          font-weight: 700;
          color: var(--text-main);
          transition: color 0.2s ease;
        }
        .clickable-financial-row:hover .row-value {
          color: var(--text-main);
        }
        .text-neon {
          color: var(--primary-neon) !important;
        }
      `}</style>
    </div>
  );
}
