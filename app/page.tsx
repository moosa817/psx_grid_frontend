import Link from 'next/link';

export default function Home() {
  return (
    <main style={{ minHeight: 'calc(100vh - 80px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      
      <div style={{ textAlign: 'center', maxWidth: '800px', zIndex: 10 }} className="animate-fade-in">
        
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
          fontSize: '1.25rem', 
          color: 'var(--text-muted)', 
          lineHeight: 1.6, 
          marginBottom: '3rem',
          maxWidth: '650px',
          margin: '0 auto 3rem auto'
        }} className="animate-fade-in delay-1">
          AI-powered analysis, real-time filings, and deep institutional insights for the Pakistan Stock Exchange. Enter the Grid.
        </p>
        
        <div style={{ display: 'flex', gap: '2rem', justifyContent: 'center' }} className="animate-fade-in delay-2 btn-container">
          <Link href="/register" className="btn-3d btn-gradient" style={{ animation: 'pulseGlow 3s infinite, gradientBG 5s ease infinite' }}>
            Try for Free
          </Link>
          <Link href="/#explore" className="btn-3d secondary">
            Explore Features
          </Link>
        </div>

      </div>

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

    </main>
  );
}