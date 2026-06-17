'use client';

import { useState, useEffect, useRef } from 'react';
import { Play, RotateCcw, AlertTriangle, FileCode, CheckCircle2, ChevronRight, Terminal, BarChart2, BookOpen } from 'lucide-react';

// Code templates for the playground
const TEMPLATES = [
  {
    name: '📈 MEBL Price & Moving Averages',
    description: 'Fetch Meezan Bank (MEBL) historical price data and plot Simple Moving Averages (20-day & 50-day).',
    code: `import matplotlib.pyplot as plt
import numpy as np

# 1. Fetch Meezan Bank (MEBL) historical price data
print("Fetching MEBL price history from database...")
df = get_prices("MEBL")

# 2. Convert date column and calculate Moving Averages (SMA)
df['trading_date'] = pd.to_datetime(df['trading_date'])
df = df.sort_values('trading_date')
df['SMA_20'] = df['price'].rolling(window=20).mean()
df['SMA_50'] = df['price'].rolling(window=50).mean()

# 3. Plot closing price and SMA lines
plt.figure(figsize=(12, 6))
plt.plot(df['trading_date'], df['price'], label='MEBL Close Price', color='#00ff41', linewidth=2)
plt.plot(df['trading_date'], df['SMA_20'], label='20-Day SMA', color='#008f11', linestyle='--')
plt.plot(df['trading_date'], df['SMA_50'], label='50-Day SMA', color='#bf8a00', linestyle='-.')

plt.title('Meezan Bank (MEBL) Price & Moving Averages', color='#e0ffe8', fontsize=14)
plt.xlabel('Date', color='#8abf9d')
plt.ylabel('Price (PKR)', color='#8abf9d')
plt.grid(True, color='#1a2c1f')
plt.legend(facecolor='#050a07', edgecolor='#1a2c1f', labelcolor='#e0ffe8')

# Style the chart to match the PSX Grid dark matrix theme
fig = plt.gcf()
fig.patch.set_facecolor('#0d1510')
ax = plt.gca()
ax.set_facecolor('#050a07')
ax.spines['bottom'].set_color('#1a2c1f')
ax.spines['top'].set_color('#1a2c1f')
ax.spines['left'].set_color('#1a2c1f')
ax.spines['right'].set_color('#1a2c1f')
ax.tick_params(colors='#8abf9d')

print("Chart generated successfully.")
`
  },
  {
    name: '📊 KSE-100 Top Sector Weights',
    description: 'Fetch JSMFI/KSE-100 weights and generate a detailed pie chart of the top industries.',
    code: `import matplotlib.pyplot as plt
import json
import js

# 1. Fetch sector weight data from backend API
print("Fetching KSE-100 sector weight data...")
js_url = f"{js.window.location.origin}/api/v1/indices/kse100/weights"
req = js.XMLHttpRequest.new()
req.open("GET", js_url, False)
req.send(None)
data = json.loads(str(req.responseText))

# 2. Extract sector names and weight values
sectors = data.get('sectors', [])
names = [s['industry'] for s in sectors[:8]]
weights = [s['weight_pct'] for s in sectors[:8]]

# Sum remaining sectors into 'Others'
other_weight = sum(s['weight_pct'] for s in sectors[8:])
if other_weight > 0:
    names.append('Others')
    weights.append(other_weight)

# 3. Generate a beautiful pie chart
plt.figure(figsize=(10, 8))
colors = ['#00ff41', '#00d036', '#00a02b', '#00701e', '#005015', '#00300c', '#1a2c1f', '#2a3c2f', '#3a4c3f']
wedges, texts, autotexts = plt.pie(
    weights, 
    labels=names, 
    autopct='%1.1f%%',
    startangle=140, 
    colors=colors,
    textprops=dict(color='#e0ffe8')
)

# Customize text labels
for autotext in autotexts:
    autotext.set_color('#050a07')
    autotext.set_weight('bold')

plt.title('KSE-100 Index Sector Weights Breakdown', color='#e0ffe8', fontsize=16)

# Match background colors
fig = plt.gcf()
fig.patch.set_facecolor('#0d1510')

print(f"Loaded {len(sectors)} sectors successfully.")
`
  },
  {
    name: '⚔️ Multi-Stock Cumulative Return',
    description: 'Compare cumulative returns of multiple stocks (e.g. MEBL vs LUCK vs CHCC) side-by-side.',
    code: `import matplotlib.pyplot as plt
import pandas as pd

# List of tickers to compare
tickers = ["MEBL", "LUCK", "CHCC"]
plt.figure(figsize=(12, 6))

colors = ['#00ff41', '#8abf9d', '#bf8a00']

print("Loading historical data for comparison...")
for idx, ticker in enumerate(tickers):
    try:
        df = get_prices(ticker)
        df['trading_date'] = pd.to_datetime(df['trading_date'])
        df = df.sort_values('trading_date')
        
        # Calculate cumulative returns: (Price / Initial Price) - 1
        initial_price = df['price'].iloc[0]
        df['cumulative_return'] = (df['price'] / initial_price - 1) * 100
        
        plt.plot(df['trading_date'], df['cumulative_return'], 
                 label=f"{ticker} (Base: {initial_price:.1f} PKR)", 
                 color=colors[idx % len(colors)], linewidth=2)
                 
        print(f"✓ Processed {ticker}")
    except Exception as e:
        print(f"❌ Failed to load {ticker}: {e}")

# Labels and Styling
plt.title('Cumulative Returns Comparison (%)', color='#e0ffe8', fontsize=14)
plt.xlabel('Date', color='#8abf9d')
plt.ylabel('Return (%)', color='#8abf9d')
plt.grid(True, color='#1a2c1f')
plt.legend(facecolor='#050a07', edgecolor='#1a2c1f', labelcolor='#e0ffe8')

fig = plt.gcf()
fig.patch.set_facecolor('#0d1510')
ax = plt.gca()
ax.set_facecolor('#050a07')
ax.spines['bottom'].set_color('#1a2c1f')
ax.spines['top'].set_color('#1a2c1f')
ax.spines['left'].set_color('#1a2c1f')
ax.spines['right'].set_color('#1a2c1f')
ax.tick_params(colors='#8abf9d')
`
  }
];

export default function PlaygroundPage() {
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('Loading Pyodide runtime script...');
  const [pyodideInstance, setPyodideInstance] = useState<any>(null);
  const [isReady, setIsReady] = useState(false);
  
  const [code, setCode] = useState(TEMPLATES[0].code);
  const [activeTemplate, setActiveTemplate] = useState(0);
  const [consoleOutput, setConsoleOutput] = useState('');
  const [plots, setPlots] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'plots' | 'console'>('plots');

  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Synchronize scrolling of line numbers and textarea
  const handleScroll = () => {
    if (textareaRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  // Intercept Tab key for indenting
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = e.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newValue = code.substring(0, start) + '    ' + code.substring(end);
      setCode(newValue);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 4;
      }, 0);
    }
  };

  // Handle template selection
  const selectTemplate = (index: number) => {
    setActiveTemplate(index);
    setCode(TEMPLATES[index].code);
    setError(null);
    setConsoleOutput('');
    setPlots([]);
  };

  // Load Pyodide from CDN
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const loadPyodideScript = () => {
      if ((window as any).loadPyodide) {
        setScriptLoaded(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js';
      script.async = true;
      script.onload = () => {
        setScriptLoaded(true);
      };
      script.onerror = () => {
        setLoadingStatus('Error loading Pyodide script from CDN. Please check your internet connection.');
      };
      document.body.appendChild(script);
    };

    loadPyodideScript();
  }, []);

  // Initialize Pyodide once script is loaded
  useEffect(() => {
    if (!scriptLoaded) return;

    const initPyodide = async () => {
      setLoadingStatus('Initializing WebAssembly Python environment...');
      try {
        const py = await (window as any).loadPyodide({
          stdout: (text: string) => {
            setConsoleOutput(prev => prev + text + '\n');
          },
          stderr: (text: string) => {
            setConsoleOutput(prev => prev + text + '\n');
          }
        });

        setLoadingStatus('Loading Python scientific libraries (pandas, numpy)...');
        await py.loadPackage(['pandas', 'numpy']);

        setLoadingStatus('Loading plotting libraries (matplotlib)...');
        await py.loadPackage(['matplotlib']);

        setLoadingStatus('Configuring PSX Grid local API datasets...');
        
        // Define data retrieval helpers within Python
        py.runPython(`
import json
import js
import pandas as pd

def get_prices(symbol):
    js_url = f"{js.window.location.origin}/api/v1/stocks/{symbol}/prices"
    req = js.XMLHttpRequest.new()
    req.open("GET", js_url, False)
    req.send(None)
    if req.status != 200:
        raise Exception(f"Failed to fetch prices for {symbol}: HTTP {req.status}")
    data = json.loads(str(req.responseText))
    return pd.DataFrame(data)

def get_ohlc(symbol):
    js_url = f"{js.window.location.origin}/api/v1/stocks/{symbol}/ohlc"
    req = js.XMLHttpRequest.new()
    req.open("GET", js_url, False)
    req.send(None)
    if req.status != 200:
        raise Exception(f"Failed to fetch OHLC for {symbol}: HTTP {req.status}")
    data = json.loads(str(req.responseText))
    return pd.DataFrame(data)

def get_announcements(symbol):
    js_url = f"{js.window.location.origin}/api/v1/announcements/?symbol={symbol}"
    req = js.XMLHttpRequest.new()
    req.open("GET", js_url, False)
    req.send(None)
    if req.status != 200:
        raise Exception(f"Failed to fetch announcements for {symbol}: HTTP {req.status}")
    data = json.loads(str(req.responseText))
    return pd.DataFrame(data)

# Inject auto-matplotlib extraction helper
import io
import base64
import matplotlib.pyplot as plt

def _extract_plots():
    plots = []
    fignums = plt.get_fignums()
    for num in fignums:
        fig = plt.figure(num)
        buf = io.BytesIO()
        fig.savefig(buf, format='png', bbox_inches='tight', dpi=150)
        buf.seek(0)
        img_str = base64.b64encode(buf.read()).decode('UTF-8')
        plots.append(img_str)
    plt.close('all')
    return plots
`);

        setPyodideInstance(py);
        setIsReady(true);
        setLoadingStatus('Ready');
      } catch (err: any) {
        console.error('Initialization failed:', err);
        setLoadingStatus(`Error initializing Pyodide: ${err.message || String(err)}`);
      }
    };

    initPyodide();
  }, [scriptLoaded]);

  // Execute the user's Python script
  const runScript = async () => {
    if (!pyodideInstance || isRunning) return;
    
    setIsRunning(true);
    setConsoleOutput('');
    setPlots([]);
    setError(null);
    setActiveTab('console'); // Switch to console to show print logs during execution

    // Allow UI state to update
    await new Promise(resolve => setTimeout(resolve, 50));

    try {
      setConsoleOutput('>>> Running Python script...\n');
      
      // Execute Python code asynchronously
      await pyodideInstance.runPythonAsync(code);

      // Extract generated matplotlib plots
      const rawPlots = pyodideInstance.runPython('_extract_plots()');
      const plotsArray = rawPlots.toJs();
      
      setPlots(plotsArray);
      if (plotsArray.length > 0) {
        setActiveTab('plots'); // Switch to plots tab if charts were generated
      }
      
      setConsoleOutput(prev => prev + '\n>>> Script finished successfully.\n');
    } catch (err: any) {
      console.error(err);
      setError(err.message || String(err));
      setConsoleOutput(prev => prev + `\n❌ Python Error:\n${err.message || String(err)}\n`);
    } finally {
      setIsRunning(false);
    }
  };

  const lineCount = code.split('\n').length;
  const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1).join('\n');

  return (
    <div className="playground-container" style={{ minHeight: 'calc(100vh - 80px)', padding: '2rem 4rem' }}>
      {/* Title Header */}
      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="h1-neon" style={{ margin: 0, fontSize: '2.5rem' }}>Research Playground</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem', maxWidth: '600px' }}>
            Write and execute custom Python scripts directly inside your browser. Query backend databases, use Pandas, and render Matplotlib charts in real-time.
          </p>
        </div>
        
        {/* Templates Selection */}
        {isReady && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Choose Template</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {TEMPLATES.map((tmpl, index) => (
                <button
                  key={index}
                  className={`btn-3d secondary ${activeTemplate === index ? 'active' : ''}`}
                  onClick={() => selectTemplate(index)}
                  style={{
                    padding: '8px 16px',
                    fontSize: '0.85rem',
                    textTransform: 'none',
                    letterSpacing: 'normal',
                    boxShadow: activeTemplate === index ? '0 0 10px var(--primary-glow)' : 'none',
                    borderColor: activeTemplate === index ? 'var(--primary-neon)' : 'var(--border-color)',
                  }}
                >
                  {tmpl.name.split(' ')[0]} {tmpl.name.split(' ').slice(1).join(' ')}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Loading Overlay */}
      {!isReady && (
        <div 
          className="panel-glass" 
          style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center', 
            padding: '4rem',
            margin: '4rem auto',
            maxWidth: '700px',
            border: '1px solid var(--border-color)',
            boxShadow: '0 0 30px rgba(0, 255, 65, 0.05)'
          }}
        >
          <div className="terminal-header" style={{ width: '100%', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Terminal size={18} color="var(--primary-neon)" />
            <span style={{ fontSize: '0.85rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>pyodide_wasm_loader.sh</span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', width: '100%' }}>
            <div className="spinner" style={{ flexShrink: 0 }} />
            <div style={{ flexGrow: 1 }}>
              <div style={{ fontFamily: 'monospace', color: 'var(--primary-neon)', fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                Initializing Sandbox Environment...
              </div>
              <div style={{ fontFamily: 'monospace', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                $ {loadingStatus}
              </div>
            </div>
          </div>
          
          {loadingStatus.startsWith('Error') && (
            <div style={{ marginTop: '2rem', color: '#ff4444', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'monospace' }}>
              <AlertTriangle size={18} />
              <span>Failed to spin up local Python sandbox.</span>
            </div>
          )}
        </div>
      )}

      {/* Workspace Grid */}
      {isReady && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: '2rem', height: '620px' }}>
          
          {/* Left Panel: Python IDE Editor */}
          <div className="panel-glass" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%', border: '1px solid var(--border-color)' }}>
            
            {/* Editor Toolbar */}
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              padding: '0.75rem 1.25rem', 
              borderBottom: '1px solid var(--border-color)',
              background: 'rgba(0, 0, 0, 0.3)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FileCode size={18} color="var(--primary-neon)" />
                <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)' }}>main.py</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', background: 'rgba(0, 255, 65, 0.1)', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(0, 255, 65, 0.2)' }}>Python 3.11 (Wasm)</span>
              </div>
              
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button 
                  className="btn-3d" 
                  onClick={runScript}
                  disabled={isRunning}
                  style={{ 
                    padding: '8px 20px', 
                    fontSize: '0.85rem', 
                    borderRadius: '8px', 
                    gap: '0.5rem',
                    opacity: isRunning ? 0.6 : 1
                  }}
                >
                  {isRunning ? (
                    <>
                      <div className="spinner" style={{ width: '14px', height: '14px', border: '2px solid transparent', borderTopColor: '#fff' }} />
                      <span>Executing...</span>
                    </>
                  ) : (
                    <>
                      <Play size={14} fill="currentColor" />
                      <span>Run Code</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Template description banner */}
            <div style={{ padding: '0.75rem 1.25rem', background: 'rgba(0, 255, 65, 0.02)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ChevronRight size={14} color="var(--primary-neon)" />
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {TEMPLATES[activeTemplate].description}
              </span>
            </div>

            {/* Textarea Code Container */}
            <div style={{ flexGrow: 1, display: 'flex', position: 'relative', overflow: 'hidden', background: '#030604' }}>
              {/* Line Numbers Column */}
              <div 
                ref={lineNumbersRef}
                style={{
                  width: '45px',
                  padding: '1.25rem 0.5rem',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.9rem',
                  lineHeight: '1.5rem',
                  color: 'var(--text-muted)',
                  textAlign: 'right',
                  background: 'rgba(0, 0, 0, 0.5)',
                  borderRight: '1px solid var(--border-color)',
                  userSelect: 'none',
                  overflowY: 'hidden',
                  whiteSpace: 'pre'
                }}
              >
                {lineNumbers}
              </div>

              {/* Editable Textarea */}
              <textarea
                ref={textareaRef}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onScroll={handleScroll}
                onKeyDown={handleKeyDown}
                spellCheck="false"
                style={{
                  flexGrow: 1,
                  padding: '1.25rem',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.9rem',
                  lineHeight: '1.5rem',
                  color: '#00ff41',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  resize: 'none',
                  overflowY: 'auto',
                  whiteSpace: 'pre',
                  tabSize: 4,
                  caretColor: '#ffffff'
                }}
              />
            </div>

            {/* Editor Footer */}
            <div style={{ padding: '0.5rem 1.25rem', borderTop: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.2)', fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>Lines: {lineCount}</span>
              <span>UTF-8</span>
            </div>
          </div>
          
          {/* Right Panel: Output, Charts, Console */}
          <div className="panel-glass" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%', border: '1px solid var(--border-color)' }}>
            
            {/* Tabs Selector */}
            <div style={{ 
              display: 'flex', 
              borderBottom: '1px solid var(--border-color)',
              background: 'rgba(0, 0, 0, 0.3)'
            }}>
              <button 
                onClick={() => setActiveTab('plots')}
                style={{
                  flexGrow: 1,
                  padding: '1rem',
                  background: activeTab === 'plots' ? 'rgba(0, 255, 65, 0.05)' : 'transparent',
                  border: 'none',
                  borderBottom: activeTab === 'plots' ? '2px solid var(--primary-neon)' : 'none',
                  color: activeTab === 'plots' ? 'var(--primary-neon)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.2s ease'
                }}
              >
                <BarChart2 size={16} />
                <span>Visualizations ({plots.length})</span>
              </button>
              
              <button 
                onClick={() => setActiveTab('console')}
                style={{
                  flexGrow: 1,
                  padding: '1rem',
                  background: activeTab === 'console' ? 'rgba(0, 255, 65, 0.05)' : 'transparent',
                  border: 'none',
                  borderBottom: activeTab === 'console' ? '2px solid var(--primary-neon)' : 'none',
                  color: activeTab === 'console' ? 'var(--primary-neon)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.2s ease'
                }}
              >
                <Terminal size={16} />
                <span>Terminal Output</span>
              </button>
            </div>

            {/* Tab Contents */}
            <div style={{ flexGrow: 1, overflowY: 'auto', padding: '1.5rem', background: '#040705' }}>
              
              {/* Visualization Tab */}
              {activeTab === 'plots' && (
                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                  {plots.length > 0 ? (
                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      {plots.map((plotData, idx) => (
                        <div 
                          key={idx} 
                          className="plot-card"
                          style={{
                            background: '#0d1510',
                            border: '1px solid var(--border-color)',
                            borderRadius: '8px',
                            padding: '1rem',
                            display: 'flex',
                            justifyContent: 'center',
                            overflow: 'hidden',
                            boxShadow: '0 4px 15px rgba(0, 0, 0, 0.5)'
                          }}
                        >
                          <img 
                            src={`data:image/png;base64,${plotData}`} 
                            alt={`Plot ${idx + 1}`} 
                            style={{ maxWidth: '100%', height: 'auto', borderRadius: '4px' }}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                      <BarChart2 size={48} color="rgba(0, 255, 65, 0.15)" style={{ marginBottom: '1rem' }} />
                      <p style={{ fontSize: '1rem' }}>No visualizations generated yet.</p>
                      <p style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>
                        Write code using <code>matplotlib.pyplot</code> and run the script to output plots here.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Console Tab */}
              {activeTab === 'console' && (
                <div style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: '0.85rem', color: '#e0ffe8', whiteSpace: 'pre-wrap', minHeight: '100%' }}>
                  {consoleOutput || 'Sandbox output will print here...\n'}
                  {error && (
                    <div style={{ background: 'rgba(255, 68, 68, 0.1)', border: '1px solid rgba(255, 68, 68, 0.3)', borderRadius: '6px', padding: '1rem', marginTop: '1rem', color: '#ff8888', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                        <AlertTriangle size={16} />
                        <span>Execution Error</span>
                      </div>
                      <span style={{ fontSize: '0.8rem' }}>{error}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* API Reference Section */}
      {isReady && (
        <div className="panel-glass" style={{ marginTop: '2.5rem', padding: '2rem', border: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <BookOpen size={20} color="var(--primary-neon)" />
            <h2 style={{ fontSize: '1.3rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>Playground SDK Reference</h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
            
            {/* Function 1 */}
            <div style={{ background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <code style={{ fontSize: '0.9rem', color: 'var(--primary-neon)', fontWeight: 'bold' }}>get_prices(symbol)</code>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Returns: pd.DataFrame</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4rem' }}>
                Fetches daily market closing prices and volume history for the specified company ticker from the PSX Grid database.
              </p>
              <pre style={{ marginTop: '1rem', padding: '0.5rem', background: '#050a07', borderRadius: '4px', fontSize: '0.75rem', color: '#8abf9d', overflowX: 'auto' }}>
{`df = get_prices("LUCK")
print(df.columns)
# ['id', 'isin', 'trading_date', 'price', 'volume']`}
              </pre>
            </div>

            {/* Function 2 */}
            <div style={{ background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <code style={{ fontSize: '0.9rem', color: 'var(--primary-neon)', fontWeight: 'bold' }}>get_ohlc(symbol)</code>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Returns: pd.DataFrame</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4rem' }}>
                Queries detailed historical Open, High, Low, Close (OHLC) pricing records along with split-adjusted prices for charting.
              </p>
              <pre style={{ marginTop: '1rem', padding: '0.5rem', background: '#050a07', borderRadius: '4px', fontSize: '0.75rem', color: '#8abf9d', overflowX: 'auto' }}>
{`df_ohlc = get_ohlc("MEBL")
print(df_ohlc.head(3))
# Includes 'open_price', 'high_price', etc.`}
              </pre>
            </div>

            {/* Function 3 */}
            <div style={{ background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <code style={{ fontSize: '0.9rem', color: 'var(--primary-neon)', fontWeight: 'bold' }}>get_announcements(symbol)</code>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Returns: pd.DataFrame</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4rem' }}>
                Retrieves chronological list of official exchange announcements, board meetings, and circular notices for the company.
              </p>
              <pre style={{ marginTop: '1rem', padding: '0.5rem', background: '#050a07', borderRadius: '4px', fontSize: '0.75rem', color: '#8abf9d', overflowX: 'auto' }}>
{`df_notes = get_announcements("FFC")
# Contains 'title', 'announcement_date'`}
              </pre>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
