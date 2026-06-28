'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { KSE100WeightsResponse } from '@/lib/api';
import { Building, TrendingUp, Info, ArrowLeft, ExternalLink, Download } from 'lucide-react';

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

interface Kse100SectorChartProps {
  data: KSE100WeightsResponse;
  indexCode?: string;
}

export default function Kse100SectorChart({ data, indexCode = 'KSE100' }: Kse100SectorChartProps) {
  const router = useRouter();
  const [hoveredSector, setHoveredSector] = useState<string | null>(null);
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const [drilledSector, setDrilledSector] = useState<string | null>(null);

  const activeSectorName = hoveredSector || selectedSector;

  // Custom premium cyber color palette
  const colors = [
    '#00ff41', // Neon Green
    '#06b6d4', // Electric Cyan
    '#3b82f6', // Sky Blue
    '#6366f1', // Indigo Violet
    '#a855f7', // Dark Purple
    '#ec4899', // Vibrant Pink
    '#f97316', // Coral Orange
    '#10b981', // Mint Green
    '#64748b'  // Muted Slate (for Others)
  ];

  // Process data for the pie chart based on current drill-down state
  const chartData = useMemo(() => {
    if (!data.sectors || data.sectors.length === 0) return [];

    if (drilledSector) {
      // Drill-down mode: show stocks in this specific sector
      const sectorCons = data.constituents
        .filter(c => {
          if (drilledSector === 'Others') {
            const top8Names = [...data.sectors].sort((a, b) => b.weight_pct - a.weight_pct).slice(0, 8).map(s => s.industry.trim().toLowerCase());
            return !top8Names.includes((c.industry || '').trim().toLowerCase());
          }
          return (c.industry || '').trim().toLowerCase() === drilledSector.trim().toLowerCase();
        })
        .sort((a, b) => b.weight_pct - a.weight_pct);

      const totalSectorWeight = sectorCons.reduce((sum, c) => sum + c.weight_pct, 0);
      const topCons = sectorCons.slice(0, 8);
      const remainingCons = sectorCons.slice(8);
      
      const remainingWeight = remainingCons.reduce((sum, c) => sum + c.weight_pct, 0);
      const remainingMcap = remainingCons.reduce((sum, c) => sum + c.ff_based_mcap, 0);

      const result = topCons.map((c, idx) => ({
        name: c.symbol,
        fullName: c.company_name,
        value: totalSectorWeight > 0 ? (c.weight_pct / totalSectorWeight) * 100 : 0, // relative pct
        absoluteWeight: c.weight_pct,
        mcap: c.ff_based_mcap,
        color: colors[idx % colors.length],
        isOthers: false,
        symbolList: [c.symbol],
        price: c.price
      }));

      if (remainingWeight > 0) {
        result.push({
          name: 'Others',
          fullName: `Other ${drilledSector} stocks`,
          value: totalSectorWeight > 0 ? (remainingWeight / totalSectorWeight) * 100 : 0,
          absoluteWeight: remainingWeight,
          mcap: remainingMcap,
          color: colors[8], // Muted slate
          isOthers: true,
          symbolList: remainingCons.map(c => c.symbol),
          price: 0
        });
      }

      return result;
    } else {
      // Standard mode: show industry sectors
      const sortedSectors = [...data.sectors].sort((a, b) => b.weight_pct - a.weight_pct);
      const topSectors = sortedSectors.slice(0, 8);
      const otherSectors = sortedSectors.slice(8);

      const othersWeight = otherSectors.reduce((sum, s) => sum + s.weight_pct, 0);
      const othersMcap = otherSectors.reduce((sum, s) => sum + s.ff_mcap, 0);

      const result = topSectors.map((s, idx) => ({
        name: s.industry,
        fullName: s.industry,
        value: s.weight_pct,
        absoluteWeight: s.weight_pct,
        mcap: s.ff_mcap,
        color: colors[idx % colors.length],
        isOthers: false,
        sectorList: [s.industry],
        price: 0
      }));

      if (othersWeight > 0) {
        result.push({
          name: 'Others',
          fullName: 'Other Sectors',
          value: othersWeight,
          absoluteWeight: othersWeight,
          mcap: othersMcap,
          color: colors[8], // Muted Slate
          isOthers: true,
          sectorList: otherSectors.map(s => s.industry),
          price: 0
        });
      }

      return result;
    }
  }, [data, drilledSector]);

  // Calculate angles for the donut chart slices
  const slices = useMemo(() => {
    let currentAngle = 0;
    return chartData.map((slice) => {
      const angle = (slice.absoluteWeight / (drilledSector ? data.constituents.filter(c => {
        if (drilledSector === 'Others') {
          const top8Names = [...data.sectors].sort((a, b) => b.weight_pct - a.weight_pct).slice(0, 8).map(s => s.industry.trim().toLowerCase());
          return !top8Names.includes((c.industry || '').trim().toLowerCase());
        }
        return (c.industry || '').trim().toLowerCase() === drilledSector.trim().toLowerCase();
      }).reduce((s, c) => s + c.weight_pct, 0) : 100)) * 360;

      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      currentAngle = endAngle;
      return {
        ...slice,
        startAngle,
        endAngle
      };
    });
  }, [chartData, drilledSector, data]);

  // Get active item details (hovered or selected)
  const activeItemData = useMemo(() => {
    if (!activeSectorName) return null;
    return chartData.find(s => s.name === activeSectorName) || null;
  }, [activeSectorName, chartData]);

  // Get constituents to display underneath the chart
  const activeConstituents = useMemo(() => {
    if (!data.constituents) return [];
    
    if (drilledSector) {
      // Inside a sector, show the top stocks of this sector
      return data.constituents
        .filter(c => {
          if (drilledSector === 'Others') {
            const top8Names = [...data.sectors].sort((a, b) => b.weight_pct - a.weight_pct).slice(0, 8).map(s => s.industry.trim().toLowerCase());
            return !top8Names.includes((c.industry || '').trim().toLowerCase());
          }
          return (c.industry || '').trim().toLowerCase() === drilledSector.trim().toLowerCase();
        })
        .slice(0, 6);
    }

    if (activeItemData && !activeItemData.isOthers) {
      // Hovering/selecting a sector in top level, show its top holdings
      return data.constituents
        .filter(c => (activeItemData as any).sectorList.includes(c.industry))
        .slice(0, 6);
    }

    // Default: Show top 6 overall index heavyweights
    return [...data.constituents]
      .sort((a, b) => b.weight_pct - a.weight_pct)
      .slice(0, 6);
  }, [data.constituents, activeItemData, drilledSector]);

  // SVG Path generator for Donut slice
  const getSlicePath = (
    centerX: number,
    centerY: number,
    innerRadius: number,
    outerRadius: number,
    startAngle: number,
    endAngle: number
  ) => {
    const angleDiff = endAngle - startAngle;
    if (angleDiff >= 359.9) {
      return [
        `M ${centerX} ${centerY - outerRadius}`,
        `A ${outerRadius} ${outerRadius} 0 1 1 ${centerX - 0.01} ${centerY - outerRadius}`,
        `Z`,
        `M ${centerX} ${centerY - innerRadius}`,
        `A ${innerRadius} ${innerRadius} 0 1 0 ${centerX - 0.01} ${centerY - innerRadius}`,
        `Z`
      ].join(' ');
    }

    const pad = angleDiff > 2 ? 0.6 : 0;
    const sAngle = startAngle + pad;
    const eAngle = endAngle - pad;

    const startRad = (sAngle - 90) * Math.PI / 180;
    const endRad = (eAngle - 90) * Math.PI / 180;

    const x1_out = centerX + outerRadius * Math.cos(startRad);
    const y1_out = centerY + outerRadius * Math.sin(startRad);
    const x2_out = centerX + outerRadius * Math.cos(endRad);
    const y2_out = centerY + outerRadius * Math.sin(endRad);

    const x1_in = centerX + innerRadius * Math.cos(startRad);
    const y1_in = centerY + innerRadius * Math.sin(startRad);
    const x2_in = centerX + innerRadius * Math.cos(endRad);
    const y2_in = centerY + innerRadius * Math.sin(endRad);

    const largeArcFlag = angleDiff <= 180 ? 0 : 1;

    return [
      `M ${x1_out} ${y1_out}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${x2_out} ${y2_out}`,
      `L ${x2_in} ${y2_in}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${x1_in} ${y1_in}`,
      `Z`
    ].join(' ');
  };

  const totalMarketCap = useMemo(() => {
    if (!data.constituents) return 0;
    return data.constituents.reduce((sum, c) => sum + c.ff_based_mcap, 0);
  }, [data.constituents]);

  const currentSectorSumWeight = useMemo(() => {
    if (!drilledSector) return 100;
    return data.constituents
      .filter(c => {
        if (drilledSector === 'Others') {
          const top8Names = [...data.sectors].sort((a, b) => b.weight_pct - a.weight_pct).slice(0, 8).map(s => s.industry.trim().toLowerCase());
          return !top8Names.includes((c.industry || '').trim().toLowerCase());
        }
        return (c.industry || '').trim().toLowerCase() === drilledSector.trim().toLowerCase();
      })
      .reduce((sum, c) => sum + c.weight_pct, 0);
  }, [data, drilledSector]);

  const handleSliceClick = (slice: any) => {
    if (!drilledSector) {
      // Drill down into sector
      setDrilledSector(slice.name);
      setHoveredSector(null);
      setSelectedSector(null);
    } else {
      // Drill down level: clicking a stock navigates to the stock detail
      if (!slice.isOthers) {
        router.push(`/markets/${slice.name}`);
      }
    }
  };

  return (
    <div className="glass-panel" style={{
      padding: '2rem',
      borderRadius: '16px',
      border: '1px solid var(--border-color)',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
      width: '100%'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <Building size={20} style={{ color: 'var(--primary-neon)' }} />
        
        <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {drilledSector ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '1rem', fontWeight: 500 }}>{indexCode} &gt;</span>
              <span style={{ textTransform: 'capitalize' }}>{drilledSector.toLowerCase()}</span>
            </span>
          ) : (
            `${indexCode} Industry Weights`
          )}
        </h3>

        {drilledSector && (
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
            <button
              onClick={() => {
                const sectorCons = data.constituents.filter(c => {
                  if (drilledSector === 'Others') {
                    const top8Names = [...data.sectors].sort((a, b) => b.weight_pct - a.weight_pct).slice(0, 8).map(s => s.industry.trim().toLowerCase());
                    return !top8Names.includes((c.industry || '').trim().toLowerCase());
                  }
                  return (c.industry || '').trim().toLowerCase() === drilledSector.trim().toLowerCase();
                });
                const csvRows = sectorCons.map(c => ({
                  Symbol: c.symbol,
                  CompanyName: c.company_name,
                  Industry: c.industry,
                  Price: c.price,
                  WeightPct: c.weight_pct,
                  FreeFloatMcap: c.ff_based_mcap
                }));
                downloadCSV(csvRows, `${indexCode}_${drilledSector}_Constituents.csv`);
              }}
              style={{
                background: 'none',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                color: 'var(--text-main)',
                padding: '4px 12px',
                fontSize: '0.75rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'rgba(255, 255, 255, 0.02)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)';
              }}
            >
              <Download size={12} />
              Export Sector CSV
            </button>

            <button
              onClick={() => {
                setDrilledSector(null);
                setHoveredSector(null);
                setSelectedSector(null);
              }}
              style={{
                background: 'none',
                border: '1px solid var(--primary-neon)',
                borderRadius: '8px',
                color: 'var(--primary-neon)',
                padding: '4px 12px',
                fontSize: '0.75rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'rgba(0, 255, 65, 0.05)',
                boxShadow: '0 0 10px rgba(0, 255, 65, 0.15)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.1)';
                e.currentTarget.style.boxShadow = '0 0 15px rgba(0, 255, 65, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.05)';
                e.currentTarget.style.boxShadow = '0 0 10px rgba(0, 255, 65, 0.15)';
              }}
            >
              <ArrowLeft size={12} />
              Back to Sectors
            </button>
          </div>
        )}

        {!drilledSector && (
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
            <button
              onClick={() => {
                const csvRows = data.sectors.map(s => ({
                  Industry: s.industry,
                  WeightPct: s.weight_pct,
                  FreeFloatMcap: s.ff_mcap
                }));
                downloadCSV(csvRows, `${indexCode}_Sector_Weights.csv`);
              }}
              style={{
                background: 'none',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                color: 'var(--text-main)',
                padding: '4px 12px',
                fontSize: '0.75rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'rgba(255, 255, 255, 0.02)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)';
              }}
            >
              <Download size={12} />
              Export Sectors CSV
            </button>
            <button
              onClick={() => {
                const csvRows = data.constituents.map(c => ({
                  Symbol: c.symbol,
                  CompanyName: c.company_name,
                  Industry: c.industry,
                  Price: c.price,
                  WeightPct: c.weight_pct,
                  FreeFloatMcap: c.ff_based_mcap
                }));
                downloadCSV(csvRows, `${indexCode}_All_Constituents.csv`);
              }}
              style={{
                background: 'none',
                border: '1px solid var(--primary-neon)',
                borderRadius: '8px',
                color: 'var(--primary-neon)',
                padding: '4px 12px',
                fontSize: '0.75rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'rgba(0, 255, 65, 0.05)',
                boxShadow: '0 0 10px rgba(0, 255, 65, 0.15)',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.1)';
                e.currentTarget.style.boxShadow = '0 0 15px rgba(0, 255, 65, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.05)';
                e.currentTarget.style.boxShadow = '0 0 10px rgba(0, 255, 65, 0.15)';
              }}
            >
              <Download size={12} />
              Export All Constituents CSV
            </button>
          </div>
        )}
      </div>

      <div style={{
        display: 'flex',
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '2rem'
      }}>
        {/* SVG Donut Chart */}
        <div style={{ position: 'relative', width: '220px', height: '220px', flexShrink: 0 }}>
          <svg
            width="220"
            height="220"
            viewBox="0 0 200 200"
            style={{ display: 'block', overflow: 'visible' }}
          >
            <g>
              {slices.map((slice) => {
                const isActive = activeSectorName === slice.name;
                const pathStr = getSlicePath(100, 100, 62, 90, slice.startAngle, slice.endAngle);
                
                return (
                  <path
                    key={slice.name}
                    d={pathStr}
                    fill={slice.color}
                    opacity={activeSectorName ? (isActive ? 1.0 : 0.4) : 0.85}
                    style={{
                      cursor: 'pointer',
                      transform: isActive ? 'scale(1.05)' : 'scale(1)',
                      transformOrigin: '100px 100px',
                      transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
                    }}
                    onMouseEnter={() => setHoveredSector(slice.name)}
                    onMouseLeave={() => setHoveredSector(null)}
                    onClick={() => handleSliceClick(slice)}
                  />
                );
              })}
            </g>
          </svg>

          {/* Central text in the donut hole */}
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            textAlign: 'center',
            width: '110px',
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center'
          }}>
            <span style={{
              fontSize: '0.65rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: 'var(--text-muted)',
              letterSpacing: '0.05em',
              marginBottom: '2px',
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}>
              {activeItemData 
                ? activeItemData.name 
                : drilledSector 
                  ? drilledSector 
                  : `${indexCode} Index`
              }
            </span>
            
            <span style={{
              fontSize: '1.25rem',
              fontWeight: 900,
              color: activeItemData ? activeItemData.color : 'var(--primary-neon)',
              fontFamily: 'monospace',
              lineHeight: 1.1
            }}>
              {activeItemData 
                ? `${activeItemData.absoluteWeight.toFixed(2)}%`
                : drilledSector 
                  ? `${currentSectorSumWeight.toFixed(2)}%`
                  : `${data.constituents.length} STOCKS`
              }
            </span>

            <span style={{
              fontSize: '0.55rem',
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              marginTop: '2px'
            }}>
              {drilledSector 
                ? activeItemData ? 'Index Weight' : 'Total Sector' 
                : activeItemData ? 'Sector Weight' : 'Free-Float Cap'
              }
            </span>
          </div>
        </div>

        {/* Legend */}
        <div style={{
          flex: '1 1 250px',
          maxHeight: '220px',
          overflowY: 'auto',
          paddingRight: '4px',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem'
        }} className="custom-scrollbar">
          {chartData.map((slice) => {
            const isActive = activeSectorName === slice.name;
            const isLocked = selectedSector === slice.name;

            return (
              <div
                key={slice.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '6px 8px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  backgroundColor: isLocked 
                    ? 'rgba(255, 255, 255, 0.04)' 
                    : isActive 
                      ? 'rgba(255, 255, 255, 0.02)' 
                      : 'transparent',
                  border: isLocked 
                    ? `1px solid ${slice.color}40` 
                    : '1px solid transparent',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={() => setHoveredSector(slice.name)}
                onMouseLeave={() => setHoveredSector(null)}
                onClick={() => handleSliceClick(slice)}
              >
                {/* Color box */}
                <div style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '3px',
                  backgroundColor: slice.color,
                  marginRight: '0.6rem',
                  flexShrink: 0
                }} />

                {/* Name / Symbol */}
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  marginRight: '0.5rem',
                  textTransform: drilledSector ? 'none' : 'capitalize'
                }}>
                  {drilledSector ? slice.name : slice.name.toLowerCase()}
                </span>

                {/* Relative weight inside parent vs absolute weight */}
                <span style={{
                  marginLeft: 'auto',
                  fontFamily: 'monospace',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: isActive ? slice.color : 'var(--text-main)'
                }}>
                  {drilledSector ? (
                    <span>
                      {slice.absoluteWeight.toFixed(2)}%
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.65rem', fontWeight: 500, marginLeft: '0.4rem' }}>
                        ({slice.value.toFixed(1)}%)
                      </span>
                    </span>
                  ) : (
                    `${slice.absoluteWeight.toFixed(2)}%`
                  )}
                </span>
                
                {drilledSector && !slice.isOthers && (
                  <ExternalLink size={10} style={{ marginLeft: '0.4rem', color: 'var(--text-muted)', opacity: isActive ? 1 : 0.3 }} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Details & holdings */}
      <div style={{
        marginTop: '1.5rem',
        borderTop: '1px solid var(--border-color)',
        paddingTop: '1rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <TrendingUp size={14} style={{ color: activeItemData ? activeItemData.color : 'var(--primary-neon)' }} />
            {drilledSector ? (
              `Constituents inside ${drilledSector}`
            ) : activeItemData ? (
              `Top ${activeItemData.name} Holdings`
            ) : (
              'Index Heavyweights'
            )}
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            {drilledSector ? (
              `Sector Cap: PKR ${(currentSectorSumWeight * totalMarketCap / 1e11).toFixed(1)}B`
            ) : activeItemData ? (
              `Sector Cap: PKR ${(activeItemData.mcap / 1e9).toFixed(1)}B`
            ) : (
              `Total ${indexCode} Cap: PKR ${(totalMarketCap / 1e12).toFixed(2)}T`
            )}
          </span>
        </div>

        {/* Constituents Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
          gap: '0.6rem'
        }}>
          {activeConstituents.map((c) => (
            <div
              key={c.symbol}
              onClick={() => router.push(`/markets/${c.symbol}`)}
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.04)',
                borderRadius: '8px',
                padding: '0.5rem 0.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.2rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              className="constituent-card"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                  {c.symbol}
                </span>
                <span style={{ fontSize: '0.65rem', fontFamily: 'monospace', fontWeight: 700, color: 'var(--primary-neon)' }}>
                  {c.weight_pct.toFixed(2)}%
                </span>
              </div>
              
              <span style={{
                fontSize: '0.6rem',
                color: 'var(--text-muted)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }} title={c.company_name}>
                {c.company_name}
              </span>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.2rem', fontSize: '0.65rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                <span>PKR {c.price.toFixed(2)}</span>
                <span>FF: {(c.ff_based_mcap / 1e9).toFixed(1)}B</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: var(--border-color);
          border-radius: 2px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: var(--text-muted);
        }
        .constituent-card:hover {
          background-color: rgba(255, 255, 255, 0.05) !important;
          border-color: var(--primary-neon) !important;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(0, 255, 65, 0.05);
        }
      `}</style>
    </div>
  );
}
