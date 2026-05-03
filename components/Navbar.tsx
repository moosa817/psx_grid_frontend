'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);

  return (
    <nav className="navbar">
      <div className="nav-logo">
        <Link href="/">
          <Image 
            src="/psxgrid_logo.png" 
            alt="PSX Grid Logo" 
            width={180} 
            height={50} 
            style={{ objectFit: 'contain' }}
            priority
          />
        </Link>
      </div>

      {/* Desktop Links */}
      <div className="nav-links desktop-only">
        <Link href="#" className="nav-link">Markets</Link>
        <Link href="#" className="nav-link">Filings</Link>
        <Link href="#" className="nav-link">AI Query</Link>
        <Link href="#" className="nav-link">Watchlist</Link>
      </div>

      <div className="nav-actions">
        <ThemeToggle />
        <button 
          className={`mobile-menu-btn ${isMenuOpen ? 'active' : ''}`} 
          onClick={toggleMenu}
          aria-label="Toggle Menu"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      <div className={`mobile-menu-overlay ${isMenuOpen ? 'open' : ''}`}>
        <div className="mobile-nav-links">
          <Link href="#" className="mobile-nav-link" onClick={() => setIsMenuOpen(false)}>Markets</Link>
          <Link href="#" className="mobile-nav-link" onClick={() => setIsMenuOpen(false)}>Filings</Link>
          <Link href="#" className="mobile-nav-link" onClick={() => setIsMenuOpen(false)}>AI Query</Link>
          <Link href="#" className="mobile-nav-link" onClick={() => setIsMenuOpen(false)}>Watchlist</Link>
          <Link href="/register" className="btn-3d btn-gradient" onClick={() => setIsMenuOpen(false)} style={{ marginTop: '2rem' }}>
            Try for Free
          </Link>
        </div>
      </div>
    </nav>
  );
}
