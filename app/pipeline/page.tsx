'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, PipelineStatus, FileTrackerItem } from '@/lib/api';
import { 
  Activity, Clock, FileText, CheckCircle, AlertOctagon, 
  RefreshCw, FileCode, CheckCircle2, ChevronRight, Ban 
} from 'lucide-react';

export default function PipelinePage() {
  const [status, setStatus] = useState<PipelineStatus | null>(null);
  const [recentFiles, setRecentFiles] = useState<FileTrackerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeSinceLastSync, setTimeSinceLastSync] = useState(0);

  const fetchPipelineData = async () => {
    try {
      const [statusData, recentData] = await Promise.all([
        api.getPipelineStatus(),
        api.getRecentPipelineFiles(40)
      ]);
      setStatus(statusData);
      setRecentFiles(recentData);
      setTimeSinceLastSync(0);
    } catch (err) {
      console.error("Error fetching pipeline monitor data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPipelineData();
    
    // Auto-refresh every 15 seconds
    const interval = setInterval(() => {
      setRefreshing(true);
      fetchPipelineData();
    }, 15000);

    // Sync timer counter
    const timer = setInterval(() => {
      setTimeSinceLastSync(prev => prev + 1);
    }, 1000);

    return () => {
      clearInterval(interval);
      clearInterval(timer);
    };
  }, []);

  const handleManualSync = () => {
    setRefreshing(true);
    fetchPipelineData();
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh', gap: '1rem' }}>
        <div style={{ width: '45px', height: '45px', border: '3px solid var(--border-color)', borderTop: '3px solid var(--primary-neon)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
        <span style={{ color: 'var(--text-muted)', fontSize: '1rem', letterSpacing: '0.05em' }}>BOOTING PIPELINE TELEMETRY...</span>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '2rem 1.5rem', minHeight: '100vh' }}>
      
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
            VLM OCR Extraction <span style={{ color: 'var(--primary-neon)' }}>Pipeline</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>Distributed processing status across local, Kaggle, and Colab workers.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Last synced: {timeSinceLastSync}s ago (Auto-refresh 15s)
          </span>
          <button 
            onClick={handleManualSync}
            className="btn-3d" 
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '10px 20px', fontSize: '0.9rem' }}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'Refreshing...' : 'Sync Telemetry'}
          </button>
        </div>
      </div>

      {status && (
        <>
          {/* Main Pipeline Metric Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
            
            <div className="glass-panel" style={{ padding: '1.5rem', position: 'relative' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Queue Size</span>
              <h3 style={{ fontSize: '2rem', fontWeight: 900, margin: '0.5rem 0', color: 'var(--text-main)' }}>
                {status.total_files.toLocaleString()}
              </h3>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <FileText size={14} /> Total files registered
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pending Processing</span>
              <h3 style={{ fontSize: '2rem', fontWeight: 900, margin: '0.5rem 0', color: 'var(--text-muted)' }}>
                {status.pending_count.toLocaleString()}
              </h3>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Clock size={14} /> Waiting in stack
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Locks</span>
              <h3 style={{ fontSize: '2rem', fontWeight: 900, margin: '0.5rem 0', color: 'var(--primary-neon)' }}>
                {status.processing_count.toLocaleString()}
              </h3>
              <div style={{ fontSize: '0.85rem', color: 'var(--primary-neon)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Activity size={14} className="animate-pulse" /> Processing by GPU workers
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>VLM Processed</span>
              <h3 style={{ fontSize: '2rem', fontWeight: 900, margin: '0.5rem 0', color: '#00ff41' }}>
                {status.processed_count.toLocaleString()}
              </h3>
              <div style={{ fontSize: '0.85rem', color: '#00ff41', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <CheckCircle size={14} /> Markdown extracted successfully
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Extraction Errors</span>
              <h3 style={{ fontSize: '2rem', fontWeight: 900, margin: '0.5rem 0', color: '#ff3b30' }}>
                {status.failed_count.toLocaleString()}
              </h3>
              <div style={{ fontSize: '0.85rem', color: '#ff3b30', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <AlertOctagon size={14} /> Network/Corrupt failures
              </div>
            </div>

          </div>

          {/* Pipeline Efficiency / Progress Breakdown */}
          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Extraction Completion Rates
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '3rem', alignItems: 'center' }} className="completion-grid">
              {/* Detailed Progress Bars */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.4rem' }}>
                    <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>VLM Extraction Progress</span>
                    <span style={{ color: 'var(--primary-neon)', fontWeight: 700 }}>
                      {((status.processed_count / status.total_files) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                    <div style={{ width: `${(status.processed_count / status.total_files) * 100}%`, height: '100%', backgroundColor: 'var(--primary-neon)', boxShadow: '0 0 10px var(--primary-neon)' }}></div>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.4rem' }}>
                    <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>Pending Processing Queue</span>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>
                      {((status.pending_count / status.total_files) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                    <div style={{ width: `${(status.pending_count / status.total_files) * 100}%`, height: '100%', backgroundColor: 'var(--text-muted)' }}></div>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.4rem' }}>
                    <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>Active GPU Locks</span>
                    <span style={{ color: '#ff9500', fontWeight: 700 }}>
                      {((status.processing_count / status.total_files) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                    <div style={{ width: `${(status.processing_count / status.total_files) * 100}%`, height: '100%', backgroundColor: '#ff9500' }}></div>
                  </div>
                </div>
              </div>

              {/* Status Breakdowns */}
              <div style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <h4 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem' }}>
                  Raw Pipeline Status Codes (PostgreSQL)
                </h4>
                
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                  {Object.entries(status.status_counts).map(([statusName, count]) => (
                    <div 
                      key={statusName} 
                      style={{ 
                        padding: '0.5rem 1rem', 
                        borderRadius: '8px', 
                        border: '1px solid var(--border-color)', 
                        backgroundColor: 'rgba(0,0,0,0.3)',
                        fontSize: '0.9rem'
                      }}
                    >
                      <span style={{ color: 'var(--text-muted)', marginRight: '0.5rem' }}>{statusName}:</span>
                      <strong style={{ color: 'var(--text-main)' }}>{count.toLocaleString()}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Recent Activity Log */}
      <div className="glass-panel" style={{ padding: '2rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileCode size={18} style={{ color: 'var(--primary-neon)' }} /> Pipeline Event Stream
        </h2>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '700px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>File Path</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', width: '150px' }}>Status</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', width: '120px' }}>Type</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase', width: '200px' }}>Processed At</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Message / Error</th>
              </tr>
            </thead>
            <tbody>
              {recentFiles.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                    No recently processed files found in pipeline tracker.
                  </td>
                </tr>
              ) : (
                recentFiles.map((file) => (
                  <tr 
                    key={file.file_hash} 
                    style={{ borderBottom: '1px solid rgba(26, 44, 31, 0.4)' }}
                  >
                    {/* Shortened file path */}
                    <td style={{ padding: '14px 16px', fontSize: '0.9rem', color: 'var(--text-main)', maxWidth: '400px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={file.file_path}>
                      {file.file_path.split('/').slice(-3).join('/')}
                    </td>
                    
                    <td style={{ padding: '14px 16px' }}>
                      <span style={{ 
                        fontSize: '0.75rem', 
                        padding: '3px 8px', 
                        borderRadius: '4px', 
                        fontWeight: 700,
                        backgroundColor: 
                          file.status === 'VLM_PROCESSED' ? 'rgba(0, 255, 65, 0.1)' : 
                          file.status === 'PROCESSING' ? 'rgba(255, 149, 0, 0.1)' :
                          file.status === 'FAILED' ? 'rgba(255, 59, 48, 0.1)' : 'rgba(255,255,255,0.05)',
                        color: 
                          file.status === 'VLM_PROCESSED' ? 'var(--primary-neon)' : 
                          file.status === 'PROCESSING' ? '#ff9500' :
                          file.status === 'FAILED' ? '#ff3b30' : 'var(--text-muted)',
                        border: `1px solid ${
                          file.status === 'VLM_PROCESSED' ? 'rgba(0, 255, 65, 0.2)' : 
                          file.status === 'PROCESSING' ? 'rgba(255, 149, 0, 0.2)' :
                          file.status === 'FAILED' ? 'rgba(255, 59, 48, 0.2)' : 'var(--border-color)'
                        }`
                      }}>
                        {file.status}
                      </span>
                    </td>

                    <td style={{ padding: '14px 16px', fontSize: '0.85rem' }}>
                      <span style={{ color: file.is_text_based ? 'var(--primary-neon)' : 'var(--text-muted)' }}>
                        {file.is_text_based ? 'Digital PDF' : 'Scanned Image'}
                      </span>
                    </td>

                    <td style={{ padding: '14px 16px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      {file.processed_at ? new Date(file.processed_at).toLocaleString() : '—'}
                    </td>

                    <td style={{ padding: '14px 16px', fontSize: '0.85rem', color: file.error_message ? '#ff3b30' : 'var(--text-muted)' }}>
                      {file.error_message || (file.status === 'VLM_PROCESSED' ? 'Markdown indexed successfully' : 'Lock acquired')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <style jsx global>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1.5s linear infinite;
        }
        @media (min-width: 768px) {
          .completion-grid {
            grid-template-columns: 1fr 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
