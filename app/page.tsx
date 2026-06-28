'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { api, IndexDetail, IndexDailyData, KSE100WeightsResponse } from '@/lib/api';
import { ArrowUpRight, ArrowDownRight, Activity, Download } from 'lucide-react';
import Kse100SectorChart from '@/components/Kse100SectorChart';

const downloadCSV = (data: Array<any>, filename: string) => {
  if (data.length === 0) return;
  const headers = Object.keys(data[0]);
  const csvContent = [
    headers.join(','),
    ...data.map(row => 
      headers.map(fieldName => {
        const val = row[fieldName];
        if (typeof val === 'string' && val.includes(',')) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val !== null && val !== undefined ? val : '';
      }).join(',')
    )
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export default function Home() {
  const [indices, setIndices] = useState<IndexDetail[]>([]);
  const [kse100History, setKse100History] = useState<IndexDailyData[]>([]);
  const [weightsData, setWeightsData] = useState<KSE100WeightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [graphLimit, setGraphLimit] = useState(30);
  const [loadingGraph, setLoadingGraph] = useState(false);
  const [selectedWeightsIndex, setSelectedWeightsIndex] = useState<'KSE100' | 'KSE30' | 'JSMFI'>('KSE100');
  const [loadingWeights, setLoadingWeights] = useState(false);

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        const [indicesData, historyData, weights] = await Promise.all([
          api.getIndices(),
          api.getIndexHistory('KSE100', 30), // Initial 30 sessions
          api.getKse100Weights()
        ]);
        setIndices(indicesData);
        setKse100History(historyData);
        setWeightsData(weights);
      } catch (err) {
        console.error("Error loading home page index data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchHomeData();
  }, []);

  // Fetch index history when the time period selector changes
  useEffect(() => {
    const fetchHistory = async () => {
      setLoadingGraph(true);
      try {
        const historyData = await api.getIndexHistory('KSE100', graphLimit);
        setKse100History(historyData);
      } catch (err) {
        console.error("Error loading KSE-100 history:", err);
      } finally {
        setLoadingGraph(false);
      }
    };
    if (!loading) {
      fetchHistory();
    }
  }, [graphLimit]);

  // Fetch index weights when the selected index changes
  useEffect(() => {
    const fetchWeights = async () => {
      setLoadingWeights(true);
      try {
        const data = await api.getIndexWeights(selectedWeightsIndex);
        setWeightsData(data);
      } catch (err) {
        console.error(`Error loading weights for ${selectedWeightsIndex}:`, err);
      } finally {
        setLoadingWeights(false);
      }
    };
    if (!loading) {
      fetchWeights();
    }
  }, [selectedWeightsIndex, loading]);

  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);

  const kse100 = indices.find(idx => idx.code === selectedWeightsIndex);

  // Memoize min, max, and range for historical close values
  const { minVal, maxVal, valRange } = useMemo(() => {
    if (kse100History.length === 0) return { minVal: 0, maxVal: 0, valRange: 1 };
    const values = kse100History.map(h => h.close_value ?? 0);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return { minVal: min, maxVal: max, valRange: max - min || 1 };
  }, [kse100History]);
  
  // Render KSE-100 sparkline SVG path with customizable size
  const sparklinePath = (width = 600, height = 120) => {
    if (kse100History.length < 2) return '';
    const padding = 5;

    const points = kse100History.map((h, i) => {
      const x = (i / (kse100History.length - 1)) * (width - padding * 2) + padding;
      const y = height - (((h.close_value ?? 0) - minVal) / valRange) * (height - padding * 2) - padding;
      return `${x},${y}`;
    });

    return `M ${points.join(' L ')}`;
  };

  const isKse100Up = kse100 ? (kse100.change ?? 0) >= 0 : true;

  // Resolve currently active displayed metrics (overridden on hover)
  const activePoint = hoveredPointIndex !== null ? kse100History[hoveredPointIndex] : null;

  const displayValue = activePoint 
    ? activePoint.close_value 
    : kse100?.latest_value;

  const displayChangeData = useMemo(() => {
    if (activePoint && hoveredPointIndex !== null) {
      if (hoveredPointIndex > 0) {
        const prevClose = kse100History[hoveredPointIndex - 1].close_value ?? 0;
        const currentClose = activePoint.close_value ?? 0;
        const change = currentClose - prevClose;
        const pct_change = prevClose > 0 ? (change / prevClose) * 100 : 0;
        return { change, pct_change, isUp: change >= 0 };
      }
      return { change: 0, pct_change: 0, isUp: true };
    }
    return { 
      change: kse100?.change ?? 0, 
      pct_change: kse100?.pct_change ?? 0, 
      isUp: (kse100?.change ?? 0) >= 0 
    };
  }, [activePoint, hoveredPointIndex, kse100History, kse100]);

  const displayDate = activePoint 
    ? new Date(activePoint.trading_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : kse100?.trading_date 
      ? new Date(kse100.trading_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : '';

  // Format date labels dynamically for X-Axis
  const formatDateLabel = (dateStr: string, limit: number) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    
    if (limit <= 35) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } else if (limit <= 200) {
      return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    } else {
      return d.getFullYear().toString();
    }
  };

  return (
    <main style={{ minHeight: 'calc(100vh - 80px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '6rem 2rem 4rem 2rem', position: 'relative' }}>
      
      {/* Section 1: Hero Header */}
      <div style={{ textAlign: 'center', maxWidth: '800px', zIndex: 10, marginBottom: '5rem' }} className="animate-fade-in">
        
        <div style={{ 
          display: 'inline-block', 
          padding: '8px 16px', 
          border: '1px solid var(--primary-neon)', 
          borderRadius: '20px',
          color: 'var(--primary-neon)',
          fontSize: '0.85rem',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          marginBottom: '2rem',
          backgroundColor: 'rgba(0, 255, 65, 0.05)',
          boxShadow: '0 0 15px var(--primary-glow)'
        }}>
          System Online // v1.0
        </div>

        <h1 style={{ 
          fontSize: 'clamp(3rem, 8vw, 5rem)', 
          fontWeight: 800, 
          letterSpacing: '-0.02em', 
          lineHeight: 1.1,
          marginBottom: '1.5rem',
          textShadow: '0 0 40px var(--primary-glow)',
          color: 'var(--text-main)'
        }}>
          Decode the <span style={{ color: 'var(--primary-neon)' }}>Market</span>.
        </h1>
        
        <p style={{ 
          fontSize: '1.15rem', 
          color: 'var(--text-muted)', 
          lineHeight: 1.6, 
          maxWidth: '650px',
          margin: '0 auto 2.5rem auto'
        }} className="animate-fade-in delay-1">
          AI-powered analysis, real-time filings, and deep institutional insights for the Pakistan Stock Exchange. Enter the Grid.
        </p>
        
        <div style={{ display: 'flex', gap: '2rem', justifyContent: 'center' }} className="animate-fade-in delay-2 btn-container">
          <Link href="/markets" className="btn-3d btn-gradient" style={{ animation: 'pulseGlow 3s infinite, gradientBG 5s ease infinite' }}>
            Enter Markets Terminal
          </Link>
          <Link href="/register" className="btn-3d secondary">
            Create Account
          </Link>
        </div>

      </div>

      {/* Section 2: Market Insights & Weights (Separate Section Below Header) */}
      {!loading && (
        <section style={{
          width: '100%',
          maxWidth: '1100px',
          zIndex: 10,
          borderTop: '1px solid var(--border-color)',
          paddingTop: '4rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '3rem'
        }} className="animate-fade-in delay-3">
          
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem', color: 'var(--text-main)' }}>
              KSE-100 Index Insights
            </h2>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)', maxWidth: '600px', margin: '0 auto' }}>
              Track the benchmark index performance and its underlying sector distribution calculated dynamically.
            </p>
          </div>

          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '2.5rem',
            alignItems: 'center',
            width: '100%'
          }}>
            {/* Index selector tabs */}
            <div style={{
              display: 'flex',
              gap: '0.5rem',
              borderBottom: '1px solid var(--border-color)',
              paddingBottom: '0.5rem',
              width: '100%',
              justifyContent: 'center'
            }}>
              {(['KSE100', 'KSE30', 'JSMFI'] as const).map((idxCode) => {
                const isActive = selectedWeightsIndex === idxCode;
                return (
                  <button
                    key={idxCode}
                    onClick={() => setSelectedWeightsIndex(idxCode)}
                    style={{
                      background: 'none',
                      border: 'none',
                      borderBottom: isActive ? '2px solid var(--primary-neon)' : '2px solid transparent',
                      color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
                      padding: '8px 24px',
                      fontSize: '1rem',
                      fontWeight: isActive ? 800 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      textShadow: isActive ? '0 0 8px rgba(0, 255, 65, 0.4)' : 'none'
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) e.currentTarget.style.color = 'var(--text-main)';
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) e.currentTarget.style.color = 'var(--text-muted)';
                    }}
                  >
                    {idxCode === 'KSE100' ? 'KSE-100' : idxCode === 'KSE30' ? 'KSE-30' : 'JSMFI'}
                  </button>
                );
              })}
            </div>

            {/* 1. Index Performance Graph (Full Width Card) */}
            {kse100 && (
              <div className="glass-panel" style={{ 
                padding: '2.5rem', 
                borderRadius: '16px',
                border: `1px solid ${displayChangeData.isUp ? 'rgba(0, 255, 65, 0.15)' : 'rgba(255, 59, 48, 0.15)'}`,
                boxShadow: `0 8px 32px rgba(0, 0, 0, 0.4), 0 0 20px ${displayChangeData.isUp ? 'rgba(0, 255, 65, 0.03)' : 'rgba(255, 59, 48, 0.03)'}`,
                textAlign: 'left',
                position: 'relative',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.5rem'
              }}>
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '3px',
                  backgroundColor: displayChangeData.isUp ? 'var(--primary-neon)' : '#ff3b30',
                  boxShadow: `0 0 10px ${displayChangeData.isUp ? 'var(--primary-neon)' : '#ff3b30'}`
                }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.5rem' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ 
                        display: 'inline-block', 
                        width: '6px', 
                        height: '6px', 
                        borderRadius: '50%', 
                        backgroundColor: displayChangeData.isUp ? 'var(--primary-neon)' : '#ff3b30',
                        animation: 'pulseGlow 2s infinite' 
                      }} />
                      {hoveredPointIndex !== null ? 'Historical View' : 'Live Market Focus'}
                    </span>
                    <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--text-main)' }}>
                      {kse100.name}
                    </h2>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap', marginLeft: 'auto' }}>
                    {/* Time Period selector */}
                    <div style={{ display: 'flex', gap: '0.2rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                      {[
                        { label: '1M', value: 30 },
                        { label: '3M', value: 90 },
                        { label: '6M', value: 180 },
                        { label: '1Y', value: 360 },
                        { label: 'MAX', value: 10000 }
                      ].map(p => {
                        const active = graphLimit === p.value;
                        return (
                          <button
                            key={p.label}
                            disabled={loadingGraph}
                            onClick={() => setGraphLimit(p.value)}
                            style={{
                              background: 'none',
                              border: 'none',
                              borderRadius: '6px',
                              color: active ? 'var(--primary-neon)' : 'var(--text-muted)',
                              padding: '6px 12px',
                              fontSize: '0.75rem',
                              fontWeight: active ? 'bold' : 'normal',
                              cursor: 'pointer',
                              backgroundColor: active ? 'rgba(0, 255, 65, 0.08)' : 'transparent',
                              boxShadow: active ? '0 0 10px rgba(0, 255, 65, 0.1)' : 'none',
                              outline: 'none',
                              transition: 'all 0.2s ease',
                              opacity: loadingGraph ? 0.6 : 1
                            }}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>


                    {/* Value */}
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.8rem' }}>
                      <h3 style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--text-main)', fontFamily: 'monospace', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                        {displayValue?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </h3>
                      <span style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '0.25rem', 
                        padding: '4px 8px', 
                        borderRadius: '8px', 
                        fontSize: '0.85rem', 
                        fontWeight: 700,
                        backgroundColor: displayChangeData.isUp ? 'rgba(0, 255, 65, 0.1)' : 'rgba(255, 59, 48, 0.1)',
                        color: displayChangeData.isUp ? 'var(--primary-neon)' : '#ff3b30',
                        border: `1px solid ${displayChangeData.isUp ? 'rgba(0, 255, 65, 0.2)' : 'rgba(255, 59, 48, 0.2)'}`
                      }}>
                        {displayChangeData.isUp ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                        {displayChangeData.change !== undefined ? `${displayChangeData.isUp ? '+' : ''}${displayChangeData.change.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                        {displayChangeData.pct_change !== undefined ? ` (${displayChangeData.isUp ? '+' : ''}${displayChangeData.pct_change.toFixed(2)}%)` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Wide Interactive Graph */}
                {kse100History.length >= 2 && (
                  <div style={{ width: '100%', position: 'relative', marginTop: '0.5rem' }}>
                    <svg 
                      viewBox="0 0 600 120" 
                      style={{ 
                        width: '100%', 
                        height: '120px', 
                        display: 'block', 
                        overflow: 'visible',
                        opacity: loadingGraph ? 0.4 : 1,
                        transition: 'opacity 0.2s ease'
                      }}
                    >
                      <defs>
                        <linearGradient id="sparklineGlow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={displayChangeData.isUp ? '#00ff41' : '#ff3b30'} stopOpacity="0.22" />
                          <stop offset="100%" stopColor={displayChangeData.isUp ? '#00ff41' : '#ff3b30'} stopOpacity="0.0" />
                        </linearGradient>
                      </defs>

                      {/* Grid Lines with Price labels */}
                      {[0.25, 0.5, 0.75].map((ratio) => {
                        const val = minVal + valRange * ratio;
                        const y = 120 - (ratio * (120 - 10)) - 5;
                        return (
                          <g key={ratio}>
                            <line
                              x1="0"
                              y1={y}
                              x2="600"
                              y2={y}
                              stroke="var(--border-color)"
                              strokeDasharray="4 4"
                              strokeWidth="0.8"
                            />
                            <text
                              x="595"
                              y={y - 4}
                              fill="var(--text-muted)"
                              fontSize="8"
                              fontFamily="monospace"
                              textAnchor="end"
                              opacity="0.7"
                            >
                              {val.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </text>
                          </g>
                        );
                      })}

                      {/* Main Filled Area */}
                      <path
                        d={`${sparklinePath(600, 120)} L 600,120 L 0,120 Z`}
                        fill="url(#sparklineGlow)"
                      />

                      {/* Sparkline Path Line */}
                      <path
                        d={sparklinePath(600, 120)}
                        fill="none"
                        stroke={displayChangeData.isUp ? 'var(--primary-neon)' : '#ff3b30'}
                        strokeWidth={2.2}
                        style={{ filter: `drop-shadow(0 0 3px ${displayChangeData.isUp ? 'rgba(0,255,65,0.4)' : 'rgba(255,59,48,0.4)'})` }}
                      />

                      {/* Interactive Cursor Hairline & Indicator Circle */}
                      {hoveredPointIndex !== null && activePoint && (
                        <g>
                          {/* Hairline */}
                          <line
                            x1={(hoveredPointIndex / (kse100History.length - 1)) * 590 + 5}
                            y1="0"
                            x2={(hoveredPointIndex / (kse100History.length - 1)) * 590 + 5}
                            y2="120"
                            stroke={displayChangeData.isUp ? 'var(--primary-neon)' : '#ff3b30'}
                            strokeWidth="1"
                            opacity="0.35"
                          />
                          
                          {/* Circle Indicator on Path */}
                          <circle
                            cx={(hoveredPointIndex / (kse100History.length - 1)) * 590 + 5}
                            cy={120 - (((activePoint.close_value ?? 0) - minVal) / valRange) * 110 - 5}
                            r="4.5"
                            fill={displayChangeData.isUp ? 'var(--primary-neon)' : '#ff3b30'}
                            stroke="var(--bg-color)"
                            strokeWidth="1.5"
                            style={{ filter: `drop-shadow(0 0 4px ${displayChangeData.isUp ? 'rgba(0,255,65,0.5)' : 'rgba(255,59,48,0.5)'})` }}
                          />
                        </g>
                      )}

                      {/* Transparent overlay for mouse interactions */}
                      <rect
                        width="600"
                        height="120"
                        fill="transparent"
                        style={{ cursor: 'crosshair' }}
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const mouseX = e.clientX - rect.left;
                          const pct = mouseX / rect.width;
                          const index = Math.round(pct * (kse100History.length - 1));
                          const boundedIndex = Math.max(0, Math.min(index, kse100History.length - 1));
                          setHoveredPointIndex(boundedIndex);
                        }}
                        onMouseLeave={() => {
                          setHoveredPointIndex(null);
                        }}
                      />
                    </svg>

                    {/* Floating Tooltip Box */}
                    {hoveredPointIndex !== null && activePoint && (
                      <div style={{
                        position: 'absolute',
                        top: '5px',
                        left: `${(() => {
                          const rawPct = (hoveredPointIndex / (kse100History.length - 1)) * 100;
                          return rawPct < 15 ? 15 : rawPct > 85 ? 85 : rawPct;
                        })()}%`,
                        transform: 'translateX(-50%)',
                        backgroundColor: 'var(--panel-bg)',
                        border: `1px solid ${displayChangeData.isUp ? 'var(--primary-neon)' : '#ff3b30'}`,
                        padding: '6px 12px',
                        borderRadius: '8px',
                        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5), 0 0 10px rgba(0, 255, 65, 0.05)',
                        pointerEvents: 'none',
                        zIndex: 100,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        minWidth: '130px',
                        textAlign: 'center'
                      }}>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          {new Date(activePoint.trading_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                        <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'monospace' }}>
                          {activePoint.close_value?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* X-Axis labels */}
                {kse100History.length >= 2 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 5px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {(() => {
                      const len = kse100History.length;
                      const indicesToDraw = [0, Math.floor(len * 0.25), Math.floor(len * 0.5), Math.floor(len * 0.75), len - 1];
                      return indicesToDraw.map((idx, i) => {
                        const h = kse100History[idx];
                        if (!h) return null;
                        const align = i === 0 ? 'left' : i === indicesToDraw.length - 1 ? 'right' : 'center';
                        return (
                          <span key={idx} style={{ textAlign: align, flex: 1, fontFamily: 'monospace', opacity: 0.8 }}>
                            {formatDateLabel(h.trading_date.toString(), graphLimit)}
                          </span>
                        );
                      });
                    })()}
                  </div>
                )}

                {/* Bottom Stats Row */}
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  flexWrap: 'wrap',
                  gap: '1rem',
                  marginTop: '0.2rem', 
                  borderTop: '1px solid rgba(255,255,255,0.05)', 
                  paddingTop: '1.25rem', 
                  fontSize: '0.85rem', 
                  color: 'var(--text-muted)',
                  fontFamily: 'monospace'
                }}>
                  <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                    <span>Volume: <strong style={{ color: 'var(--text-main)' }}>{kse100.volume?.toLocaleString()} shares</strong></span>
                    {kse100History.length > 0 && (
                      <>
                        <span>{graphLimit === 10000 ? 'All-Time' : `${graphLimit === 30 ? '30D' : graphLimit === 90 ? '3M' : graphLimit === 180 ? '6M' : '1Y'} High`}: <strong style={{ color: 'var(--text-main)' }}>{Math.max(...kse100History.map(h => h.close_value ?? 0)).toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></span>
                        <span>{graphLimit === 10000 ? 'All-Time' : `${graphLimit === 30 ? '30D' : graphLimit === 90 ? '3M' : graphLimit === 180 ? '6M' : '1Y'} Low`}: <strong style={{ color: 'var(--text-main)' }}>{Math.min(...kse100History.map(h => h.close_value ?? 0)).toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></span>
                      </>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginLeft: 'auto' }}>
                    <span>Date: {displayDate || ''}</span>
                    <button
                      onClick={() => {
                        const csvRows = kse100History.map(h => ({
                          Date: new Date(h.trading_date).toLocaleDateString('en-US'),
                          Open: h.open_value ?? '',
                          High: h.high_value ?? '',
                          Low: h.low_value ?? '',
                          Close: h.close_value ?? '',
                          Volume: h.volume ?? ''
                        }));
                        downloadCSV(csvRows, `${selectedWeightsIndex}_History.csv`);
                      }}
                      className="btn-3d"
                      style={{
                        padding: '6px 12px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        margin: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'rgba(255, 255, 255, 0.02)'
                      }}
                    >
                      <Download size={12} />
                      Export History CSV
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Index Weights (Pie Chart) Section */}
            {loadingWeights ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '300px', color: 'var(--text-muted)', width: '100%', marginTop: '1.5rem' }}>
                <Activity className="animate-spin" size={24} style={{ marginRight: '0.5rem', color: 'var(--primary-neon)' }} />
                <span>Loading weights for {selectedWeightsIndex}...</span>
              </div>
            ) : (
              weightsData && (
                <div style={{ width: '100%', marginTop: '1.5rem' }}>
                  <Kse100SectorChart data={weightsData} indexCode={selectedWeightsIndex} />
                </div>
              )
            )}
          </div>
        </section>
      )}

      {/* Hero Glows */}
      <div style={{
        position: 'absolute',
        top: '30%', left: '20%',
        width: '400px', height: '400px',
        background: 'radial-gradient(circle, var(--primary-glow) 0%, rgba(0,0,0,0) 70%)',
        zIndex: 0,
        opacity: 0.3,
        pointerEvents: 'none'
      }}></div>

      <style jsx global>{`
        @keyframes pulseGlow {
          0%, 100% { opacity: 0.6; }
          50% { opacity: 1; }
        }
      `}</style>
    </main>
  );
}