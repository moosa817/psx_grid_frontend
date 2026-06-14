'use client';

import { useState, useMemo, useRef, MouseEvent } from 'react';
import { DailyPrice, StockOHLC } from '@/lib/api';
import { Activity, ExternalLink, Calendar, HelpCircle, Download } from 'lucide-react';

interface StockChartProps {
  prices: DailyPrice[];
  ohlc: StockOHLC[];
  symbol: string;
}

type Horizon = '1W' | '1M' | '1Y' | '5Y' | '10Y' | 'ALL' | 'CUSTOM';

const parseDate = (dateStr: string): Date => {
  const separator = dateStr.includes('-') ? '-' : '/';
  const parts = dateStr.split(separator);
  if (parts.length === 3) {
    if (parts[2].length === 4) {
      const year = parseInt(parts[2], 10);
      const month = parseInt(parts[0], 10) - 1;
      const day = parseInt(parts[1], 10);
      return new Date(year, month, day);
    }
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return new Date(year, month, day);
  }
  return new Date(dateStr);
};

const formatTimelineLabel = (
  dateStr: string, 
  currentHorizon: Horizon, 
  dateSpan: { days: number; years: number }
) => {
  const date = parseDate(dateStr);
  if (isNaN(date.getTime())) return dateStr;

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  if (currentHorizon === '5Y' || currentHorizon === '10Y' || currentHorizon === 'ALL' || dateSpan.years > 1.5) {
    return date.getFullYear().toString();
  }

  if (currentHorizon === '1Y' || (dateSpan.days > 150 && dateSpan.days <= 550)) {
    return months[date.getMonth()];
  }

  return `${shortMonths[date.getMonth()]} ${date.getDate()}`;
};

const formatHoverDate = (dateStr: string) => {
  const date = parseDate(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
};

export default function StockChart({ prices, ohlc, symbol }: StockChartProps) {
  const chartType = 'area';
  const [horizon, setHorizon] = useState<Horizon>('1Y');
  
  // Custom date selection state
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Hover/Crosshair state
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Download combined OHLC + Volume data as CSV
  const downloadCSV = () => {
    const mergedMap = new Map<string, { 
      price?: number; 
      volume?: number; 
      open?: number; 
      high?: number; 
      low?: number; 
      close?: number;
      adjusted_close?: number;
    }>();
    
    prices.forEach(p => {
      mergedMap.set(p.trading_date, { price: p.price, volume: p.volume });
    });
    
    ohlc.forEach(o => {
      const existing = mergedMap.get(o.trading_date) || {};
      mergedMap.set(o.trading_date, {
        ...existing,
        open: o.open_price,
        high: o.high_price,
        low: o.low_price,
        close: o.close_price,
        adjusted_close: o.adjusted_price ?? o.close_price
      });
    });
    
    const sortedDates = Array.from(mergedMap.keys()).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    
    let csvContent = "Date,Open,High,Low,Close,Volume,Adjusted_Close\n";
    sortedDates.forEach(date => {
      const val = mergedMap.get(date)!;
      const rawClose = val.close ?? val.price ?? '';
      const adjClose = val.adjusted_close ?? val.price ?? '';
      csvContent += `${date},${val.open ?? ''},${val.high ?? ''},${val.low ?? ''},${rawClose},${val.volume ?? ''},${adjClose}\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${symbol}_historical_market_data.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 1. Merge prices (daily market data with volume) and ohlc (long historical close/open/high/low)
  const mergedData = useMemo(() => {
    const map = new Map<string, { trading_date: string; price: number; volume: number; open?: number; high?: number; low?: number; close?: number }>();
    
    // Add all OHLC historical data (close_price will be our primary price source)
    ohlc.forEach(o => {
      const adjPrice = o.adjusted_price ?? o.close_price ?? 0;
      const factor = (o.close_price && o.close_price > 0 && o.adjusted_price)
        ? (o.adjusted_price / o.close_price)
        : 1.0;
      map.set(o.trading_date, {
        trading_date: o.trading_date,
        price: adjPrice,
        volume: 0,
        open: o.open_price ? o.open_price * factor : undefined,
        high: o.high_price ? o.high_price * factor : undefined,
        low: o.low_price ? o.low_price * factor : undefined,
        close: adjPrice
      });
    });

    // Add or merge daily_market_data (contains volume and latest prices)
    prices.forEach(p => {
      const existing = map.get(p.trading_date);
      if (existing) {
        existing.volume = p.volume ?? 0;
        if (!existing.price && p.price) {
          existing.price = p.price;
        }
      } else {
        map.set(p.trading_date, {
          trading_date: p.trading_date,
          price: p.price ?? 0,
          volume: p.volume ?? 0,
          open: p.price,
          high: p.price,
          low: p.price,
          close: p.price
        });
      }
    });

    // Sort chronologically ascending
    return Array.from(map.values()).sort((a, b) => new Date(a.trading_date).getTime() - new Date(b.trading_date).getTime());
  }, [prices, ohlc]);

  // 2. Filter merged data by selected Time Horizon
  const filteredData = useMemo(() => {
    if (mergedData.length === 0) return [];
    
    if (horizon === 'CUSTOM') {
      return mergedData.filter(p => {
        const dateVal = new Date(p.trading_date).getTime();
        const startVal = customStart ? new Date(customStart).getTime() : 0;
        const endVal = customEnd ? new Date(customEnd).getTime() : Infinity;
        return dateVal >= startVal && dateVal <= endVal;
      });
    }

    let cutIndex = 0;
    const len = mergedData.length;
    if (horizon === '1W') cutIndex = Math.max(0, len - 5);
    else if (horizon === '1M') cutIndex = Math.max(0, len - 21);
    else if (horizon === '1Y') cutIndex = Math.max(0, len - 252);
    else if (horizon === '5Y') cutIndex = Math.max(0, len - 1260);
    else if (horizon === '10Y') cutIndex = Math.max(0, len - 2520);
    else return mergedData; // 'ALL'

    return mergedData.slice(cutIndex);
  }, [mergedData, horizon, customStart, customEnd]);

  // Compute date span of visible data
  const dateSpan = useMemo(() => {
    if (filteredData.length === 0) return { days: 0, years: 0 };
    const firstDate = parseDate(filteredData[0].trading_date);
    const lastDate = parseDate(filteredData[filteredData.length - 1].trading_date);
    const diffTime = Math.abs(lastDate.getTime() - firstDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const diffYears = diffDays / 365.25;
    return { days: diffDays, years: diffYears };
  }, [filteredData]);

  // Dimensions of Custom SVG viewport
  const dimensions = { width: 1000, height: 320 };
  const margin = { top: 20, right: 75, bottom: 40, left: 15 };
  const chartWidth = dimensions.width - margin.left - margin.right;
  const chartHeight = dimensions.height - margin.top - margin.bottom;

  // 3. Compute Min/Max Boundaries for rendering scales
  const chartMetrics = useMemo(() => {
    if (filteredData.length === 0) return null;

    let maxPrice = -Infinity;
    let minPrice = Infinity;
    let maxVolume = 0;

    filteredData.forEach(p => {
      if (p.price !== undefined && p.price !== null) {
        if (p.price > maxPrice) maxPrice = p.price;
        if (p.price < minPrice) minPrice = p.price;
      }
      if (p.volume && p.volume > maxVolume) maxVolume = p.volume;
    });

    if (maxPrice === -Infinity || minPrice === Infinity) {
      maxPrice = 100;
      minPrice = 0;
    }

    const range = maxPrice - minPrice;
    const padding = range * 0.05 || 1;
    
    return {
      minPrice: Math.max(0, minPrice - padding),
      maxPrice: maxPrice + padding,
      maxVolume: maxVolume || 1
    };
  }, [filteredData]);

  // Helper converters
  const getX = (index: number, total: number) => {
    if (total <= 1) return margin.left + chartWidth / 2;
    return margin.left + (index / (total - 1)) * chartWidth;
  };

  const getY = (price: number, minP: number, maxP: number) => {
    const scale = maxP - minP || 1;
    return margin.top + chartHeight - ((price - minP) / scale) * chartHeight;
  };

  const getVolHeight = (vol: number, maxVol: number) => {
    // Volume takes up bottom 20% of the viewport height
    return (vol / maxVol) * (chartHeight * 0.20);
  };

  // Hover event handler
  const handleMouseMove = (e: MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || !chartMetrics) return;
    const rect = svgRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const svgX = (clientX / rect.width) * dimensions.width;
    
    const dataCount = filteredData.length;
    if (dataCount === 0) return;

    // Find the closest index on the X timeline axis
    let idx = Math.round(((svgX - margin.left) / chartWidth) * (dataCount - 1));
    idx = Math.max(0, Math.min(dataCount - 1, idx));
    setHoverIndex(idx);
  };

  const handleMouseLeave = () => {
    setHoverIndex(null);
  };

  // SVG Area path generator
  const areaPath = useMemo(() => {
    if (filteredData.length === 0 || !chartMetrics) return { line: '', fill: '' };
    const { minPrice, maxPrice } = chartMetrics;
    const points = filteredData.map((p, idx) => {
      const x = getX(idx, filteredData.length);
      const y = getY(p.price ?? 0, minPrice, maxPrice);
      return `${x},${y}`;
    });

    const startX = getX(0, filteredData.length);
    const endX = getX(filteredData.length - 1, filteredData.length);
    const bottomY = margin.top + chartHeight;

    // Line Path
    const line = `M ${points.join(' L ')}`;
    // Gradient fill path
    const fill = `M ${startX},${bottomY} L ${points.join(' L ')} L ${endX},${bottomY} Z`;

    return { line, fill };
  }, [filteredData, chartMetrics]);

  // Render Horizontal Grid Labels
  const gridLines = useMemo(() => {
    if (!chartMetrics) return [];
    const { minPrice, maxPrice } = chartMetrics;
    const lines = [];
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const priceVal = minPrice + (i / steps) * (maxPrice - minPrice);
      const y = getY(priceVal, minPrice, maxPrice);
      lines.push({ priceVal, y });
    }
    return lines;
  }, [chartMetrics]);

  // Render Vertical Timeline Labels (Interval spacing)
  const timelineLabels = useMemo(() => {
    if (filteredData.length === 0) return [];
    
    const count = filteredData.length;
    const step = Math.max(1, Math.ceil(count / 6));
    const labels = [];

    for (let i = 0; i < count; i += step) {
      labels.push({
        x: getX(i, count),
        text: filteredData[i].trading_date
      });
    }

    // Always ensure the latest date is rendered at the end
    if (count > 1 && (count - 1) % step !== 0) {
      labels.push({
        x: getX(count - 1, count),
        text: filteredData[count - 1].trading_date
      });
    }

    return labels;
  }, [filteredData]);

  // Get currently highlighted hover item or default to latest session details
  const activeItem = useMemo(() => {
    if (hoverIndex !== null && filteredData[hoverIndex]) {
      const d = filteredData[hoverIndex];
      return {
        date: d.trading_date,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.price,
        volume: d.volume,
        isHovered: true
      };
    }
    
    // Default to last session
    if (filteredData.length > 0) {
      const d = filteredData[filteredData.length - 1];
      return {
        date: d.trading_date,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.price,
        volume: d.volume,
        isHovered: false
      };
    }

    return null;
  }, [hoverIndex, filteredData]);

  const horizonsList: { value: Horizon; label: string }[] = [
    { value: '1W', label: '1W' },
    { value: '1M', label: '1M' },
    { value: '1Y', label: '1Y' },
    { value: '5Y', label: '5Y' },
    { value: '10Y', label: '10Y' },
    { value: 'ALL', label: 'Max' },
    { value: 'CUSTOM', label: 'Custom' }
  ];

  return (
    <div style={{ position: 'relative', width: '100%', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      
      {/* Top Toolbar: Chart Title, Advanced TV Link, and Type toggles */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 0.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Activity size={18} style={{ color: 'var(--primary-neon)' }} />
          <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {symbol} Custom Terminal Chart (OHLC Database)
          </span>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {/* Download CSV Button */}
          <button 
            onClick={downloadCSV}
            className="btn-3d"
            title="Download CSV"
            style={{ 
              padding: '6px 10px', 
              fontSize: '0.7rem', 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.25rem',
              boxShadow: 'none',
              height: '30px',
              backgroundColor: 'rgba(0, 255, 65, 0.08)',
              color: 'var(--primary-neon)',
              border: '1px solid rgba(0, 255, 65, 0.15)',
              cursor: 'pointer'
            }}
          >
            <Download size={12} /> <span>CSV</span>
          </button>

          {/* Advanced Chart Button */}
          <a 
            href={`https://www.tradingview.com/chart/?symbol=PSX:${symbol}`} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="btn-3d secondary"
            style={{ 
              padding: '6px 12px', 
              fontSize: '0.75rem', 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.3rem',
              boxShadow: 'none',
              height: '30px'
            }}
          >
            Advanced Chart <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* Sub Toolbar: Horizons selectors & Custom inputs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 0.5rem', flexWrap: 'wrap', gap: '1rem', borderTop: '1px solid rgba(26, 44, 31, 0.3)', paddingTop: '0.75rem' }}>
        
        {/* Horizon selectors */}
        <div style={{ display: 'flex', gap: '4px', backgroundColor: 'rgba(0,0,0,0.2)', padding: '3px', borderRadius: '8px', border: '1px solid rgba(26, 44, 31, 0.4)' }}>
          {horizonsList.map((hz) => (
            <button 
              key={hz.value}
              onClick={() => setHorizon(hz.value)}
              style={{ 
                padding: '5px 12px', 
                fontSize: '0.75rem', 
                border: 'none', 
                borderRadius: '6px', 
                cursor: 'pointer',
                fontWeight: 700,
                backgroundColor: horizon === hz.value ? 'rgba(0, 255, 65, 0.15)' : 'transparent',
                color: horizon === hz.value ? 'var(--primary-neon)' : 'var(--text-muted)',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: horizon === hz.value ? 'rgba(0, 255, 65, 0.2)' : 'transparent',
                transition: 'all 0.15s ease'
              }}
            >
              {hz.label}
            </button>
          ))}
        </div>

        {/* Custom Date Inputs */}
        {horizon === 'CUSTOM' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'rgba(0,0,0,0.3)', padding: '4px 10px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <Calendar size={12} style={{ color: 'var(--text-muted)' }} />
            <input 
              type="date" 
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              style={{ 
                background: 'transparent', 
                border: 'none', 
                color: '#fff', 
                fontSize: '0.75rem', 
                outline: 'none',
                fontFamily: 'monospace'
              }}
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>to</span>
            <input 
              type="date" 
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              style={{ 
                background: 'transparent', 
                border: 'none', 
                color: '#fff', 
                fontSize: '0.75rem', 
                outline: 'none',
                fontFamily: 'monospace'
              }}
            />
          </div>
        )}
      </div>

      {/* Custom Vector SVG Chart Rendering */}
      <div style={{ width: '100%', position: 'relative', minHeight: '320px', backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: '12px', border: '1px solid var(--border-color)', padding: '10px' }}>
        
        {/* Floating Interactive Hover HUD Info Panel (Absolute overlay in top-left) */}
        {activeItem && (
          <div style={{ 
            position: 'absolute',
            top: '15px',
            left: '15px',
            zIndex: 10,
            display: 'flex', 
            gap: '1.25rem', 
            backgroundColor: 'rgba(13, 21, 16, 0.85)', 
            padding: '6px 14px', 
            borderRadius: '8px', 
            border: '1px solid var(--border-color)', 
            fontSize: '0.75rem', 
            fontFamily: 'monospace',
            color: 'var(--text-muted)',
            flexWrap: 'wrap',
            pointerEvents: 'none', // Allow mouse events to pass through to SVG
            transition: 'all 0.15s ease',
            backdropFilter: 'blur(4px)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
          }}>
            <div>DATE: <span style={{ color: '#fff', fontWeight: 'bold' }}>{formatHoverDate(activeItem.date)}</span></div>
            {activeItem.open !== undefined && (
              <>
                <div>OPEN: <span style={{ color: 'var(--text-main)' }}>{activeItem.open.toFixed(2)}</span></div>
                <div>HIGH: <span style={{ color: '#00ff41' }}>{activeItem.high?.toFixed(2)}</span></div>
                <div>LOW: <span style={{ color: '#ff3b30' }}>{activeItem.low?.toFixed(2)}</span></div>
              </>
            )}
            <div>CLOSE: <span style={{ color: 'var(--primary-neon)', fontWeight: 'bold' }}>{activeItem.close?.toFixed(2)}</span></div>
            {activeItem.volume !== undefined && activeItem.volume > 0 && (
              <div>VOLUME: <span style={{ color: 'var(--text-main)' }}>{activeItem.volume.toLocaleString()}</span></div>
            )}
            {!activeItem.isHovered && <div style={{ color: 'var(--primary-neon)', fontSize: '0.65rem', borderLeft: '1px solid var(--border-color)', paddingLeft: '0.75rem', display: 'flex', alignItems: 'center' }}>LATEST SESSION</div>}
          </div>
        )}

        {chartMetrics && filteredData.length > 0 ? (
          <svg 
            ref={svgRef}
            viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
            width="100%"
            height="100%"
            style={{ display: 'block', overflow: 'visible' }}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            {/* SVG Filter declarations for neon glowing styles */}
            <defs>
              <linearGradient id="customAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary-neon)" stopOpacity="0.35"/>
                <stop offset="100%" stopColor="var(--primary-neon)" stopOpacity="0.0"/>
              </linearGradient>
              
              <filter id="neonGlowLine" x="-10%" y="-10%" width="120%" height="120%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Horizontal Grid lines & Price Labels */}
            {gridLines.map((line, idx) => (
              <g key={idx}>
                <line 
                  x1={margin.left} 
                  y1={line.y} 
                  x2={margin.left + chartWidth} 
                  y2={line.y} 
                  stroke="rgba(26, 44, 31, 0.15)" 
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />
                <text 
                  x={margin.left + chartWidth + 10} 
                  y={line.y + 4} 
                  fill="var(--text-muted)" 
                  fontSize="11" 
                  fontFamily="monospace"
                >
                  {line.priceVal.toFixed(2)}
                </text>
              </g>
            ))}

            {/* Vertical timeline Grid marks */}
            {timelineLabels.map((lbl, idx) => (
              <g key={idx}>
                <line 
                  x1={lbl.x} 
                  y1={margin.top} 
                  x2={lbl.x} 
                  y2={margin.top + chartHeight} 
                  stroke="rgba(26, 44, 31, 0.08)" 
                  strokeWidth={1}
                />
                <text 
                  x={lbl.x} 
                  y={margin.top + chartHeight + 20} 
                  fill="var(--text-muted)" 
                  fontSize="10" 
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {formatTimelineLabel(lbl.text, horizon, dateSpan)}
                </text>
              </g>
            ))}

            {/* Volume Histogram (bottom 20%) */}
            {filteredData.map((p, idx) => {
              const count = filteredData.length;
              const x = getX(idx, count);
              const w = Math.max(1, Math.min(10, (chartWidth / count) * 0.5));
              const h = getVolHeight(p.volume ?? 0, chartMetrics.maxVolume);
              const y = margin.top + chartHeight - h;
              
              const isUp = idx === 0 || p.price >= filteredData[idx - 1].price;
              const color = isUp ? 'rgba(0, 255, 65, 0.25)' : 'rgba(255, 59, 48, 0.25)';

              return (
                <rect 
                  key={`vol-${idx}`}
                  x={x - w / 2}
                  y={y}
                  width={w}
                  height={h}
                  fill={color}
                />
              );
            })}

            {/* Render Area (Close Price) line path */}
            {areaPath && (
              <>
                {/* Area fill */}
                <path 
                  d={areaPath.fill} 
                  fill="url(#customAreaGradient)" 
                />
                {/* Neon Line */}
                <path 
                  d={areaPath.line} 
                  fill="none" 
                  stroke="var(--primary-neon)" 
                  strokeWidth={2.5}
                  filter="url(#neonGlowLine)"
                />
              </>
            )}



            {/* Crosshair interactive guide lines */}
            {hoverIndex !== null && filteredData[hoverIndex] && (
              <g>
                <line 
                  x1={getX(hoverIndex, filteredData.length)} 
                  y1={margin.top} 
                  x2={getX(hoverIndex, filteredData.length)} 
                  y2={margin.top + chartHeight} 
                  stroke="var(--primary-neon)" 
                  strokeWidth={1}
                  strokeDasharray="3,3"
                />
                <circle 
                  cx={getX(hoverIndex, filteredData.length)}
                  cy={getY(filteredData[hoverIndex]?.price ?? 0, chartMetrics.minPrice, chartMetrics.maxPrice)}
                  r={5}
                  fill="var(--primary-neon)"
                  stroke="#fff"
                  strokeWidth={1.5}
                  style={{ filter: 'drop-shadow(0 0 5px var(--primary-neon))' }}
                />
              </g>
            )}

          </svg>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', color: 'var(--text-muted)' }}>
            <HelpCircle size={36} style={{ marginBottom: '1rem' }} />
            <p>No historical daily market prices found in database for selected parameters.</p>
          </div>
        )}
      </div>
    </div>
  );
}
