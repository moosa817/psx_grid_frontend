'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Loader2 } from 'lucide-react';
import { api, StockDetail } from '@/lib/api';

export default function StockSearch() {
  const router = useRouter();
  const [allStocks, setAllStocks] = useState<StockDetail[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch all stocks on mount for client-side search autocomplete
  useEffect(() => {
    async function loadStocks() {
      try {
        setIsLoading(true);
        // Request a large limit to retrieve all active stocks in PSX
        const data = await api.getStocks(undefined, undefined, 1000);
        setAllStocks(data || []);
      } catch (error) {
        console.error('Failed to load stocks for search:', error);
      } finally {
        setIsLoading(false);
      }
    }
    loadStocks();
  }, []);

  // Handle click outside to close the dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Keyboard shortcut listener: '/' or 'Ctrl+K' focuses the search input
  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if (
        (event.key === '/' && document.activeElement !== inputRef.current) ||
        (event.key === 'k' && (event.metaKey || event.ctrlKey))
      ) {
        event.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    }
    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Filter stocks based on query with smart ranking
  const getFilteredStocks = () => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      // Return popular stocks if query is empty
      const popularSymbols = ['LUCK', 'MEBL', 'SYS', 'HUBC', 'ENGRO', 'OGDC'];
      return allStocks.filter(stock => popularSymbols.includes(stock.symbol.toUpperCase()));
    }

    // Filter and score matches
    const scored = allStocks
      .map(stock => {
        const symbol = stock.symbol.toLowerCase();
        const name = stock.company_name.toLowerCase();
        let score = 0;

        if (symbol === q) {
          score = 100; // Perfect match
        } else if (symbol.startsWith(q)) {
          score = 80;  // Symbol starts with query
        } else if (symbol.includes(q)) {
          score = 60;  // Symbol contains query
        } else if (name.startsWith(q)) {
          score = 40;  // Company name starts with query
        } else if (name.includes(q)) {
          score = 20;  // Company name contains query
        }

        return { stock, score };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || a.stock.symbol.localeCompare(b.stock.symbol));

    return scored.map(item => item.stock).slice(0, 8); // Limit to top 8 results
  };

  const filteredStocks = getFilteredStocks();

  const handleSelectStock = (symbol: string) => {
    router.push(`/markets/${symbol.toUpperCase()}`);
    setSearchQuery('');
    setIsOpen(false);
    setIsMobileSearchOpen(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % filteredStocks.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + filteredStocks.length) % filteredStocks.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < filteredStocks.length) {
        handleSelectStock(filteredStocks[selectedIndex].symbol);
      } else if (filteredStocks.length > 0) {
        handleSelectStock(filteredStocks[0].symbol);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const handleClear = () => {
    setSearchQuery('');
    inputRef.current?.focus();
  };

  return (
    <div className="stock-search-container" ref={containerRef}>
      {/* Mobile search toggle button */}
      <button 
        className="stock-search-mobile-toggle"
        onClick={() => {
          setIsMobileSearchOpen(!isMobileSearchOpen);
          setTimeout(() => {
            if (!isMobileSearchOpen) inputRef.current?.focus();
          }, 50);
        }}
        aria-label="Toggle Stock Search"
      >
        {isMobileSearchOpen ? <X size={20} /> : <Search size={20} />}
      </button>

      {/* Main Search Panel */}
      <div className={`stock-search-panel ${isMobileSearchOpen ? 'mobile-visible' : ''}`}>
        <div className="stock-search-input-wrapper">
          <Search className="stock-search-icon" size={18} />
          
          <input
            ref={inputRef}
            type="text"
            className="stock-search-input"
            placeholder="Search stock symbol or name..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsOpen(true);
              setSelectedIndex(-1);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
          />

          {searchQuery && (
            <button className="stock-search-clear" onClick={handleClear} type="button">
              <X size={14} />
            </button>
          )}

          {!searchQuery && (
            <div className="stock-search-shortcut">/</div>
          )}
        </div>

        {/* Dropdown Auto-complete suggestions */}
        {isOpen && (
          <div className="stock-search-dropdown">
            {isLoading ? (
              <div className="stock-search-loading">
                <Loader2 className="spinner" size={16} />
                <span>Syncing market database...</span>
              </div>
            ) : filteredStocks.length > 0 ? (
              <div className="stock-search-results">
                <div className="stock-search-section-title">
                  {searchQuery ? 'Search Results' : 'Popular Stocks'}
                </div>
                {filteredStocks.map((stock, index) => (
                  <div
                    key={stock.isin}
                    className={`stock-search-item ${index === selectedIndex ? 'active' : ''}`}
                    onClick={() => handleSelectStock(stock.symbol)}
                    onMouseEnter={() => setSelectedIndex(index)}
                  >
                    <div className="stock-search-item-info">
                      <span className="stock-search-item-symbol">{stock.symbol}</span>
                      <span className="stock-search-item-name">{stock.company_name}</span>
                    </div>
                    
                    <div className="stock-search-item-meta">
                      {stock.latest_price !== undefined && stock.latest_price !== null && (
                        <span className="stock-search-item-price">
                          ₨ {stock.latest_price.toFixed(2)}
                        </span>
                      )}
                      {stock.industry && (
                        <span className="stock-search-item-industry">{stock.industry}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="stock-search-no-results">
                No stocks match &quot;{searchQuery}&quot;
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
