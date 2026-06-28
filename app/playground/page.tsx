'use client';

import { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { 
  Play, RotateCcw, AlertTriangle, FileCode, CheckCircle2, ChevronRight, 
  Terminal, BarChart2, BookOpen, Download, Copy, RefreshCw, Table, X, 
  Code, Cpu, Sparkles, AlertCircle
} from 'lucide-react';

// Code templates for the playground
const TEMPLATES = [
  {
    name: '📈 Price & Moving Averages',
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
    name: '📊 Sector Weights',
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

plt.title('KSE-100 Sector Weights Breakdown', color='#e0ffe8', fontsize=16)

# Match background colors
fig = plt.gcf()
fig.patch.set_facecolor('#0d1510')

print(f"Loaded {len(sectors)} sectors successfully.")
`
  },
  {
    name: '⚖️ Valuation Screener',
    description: 'Pull all stock listings, calculate average P/E, and plot P/E vs P/B for Commercial Banks.',
    code: `import matplotlib.pyplot as plt
import numpy as np

# 1. Fetch all stock symbols & metrics
print("Fetching all stock details...")
df = get_symbols()

# 2. Filter for Commercial Banks with valid ratios
df_banks = df[(df['industry'] == 'COMMERCIAL BANKS') & (df['pe_ratio'] > 0) & (df['pb_ratio'] > 0)]

print(f"Analyzing {len(df_banks)} Commercial Banks...")

# 3. Plot Scatter Chart of PE vs PB
plt.figure(figsize=(10, 6))
plt.scatter(df_banks['pe_ratio'], df_banks['pb_ratio'], color='#00ff41', s=100, alpha=0.8, edgecolors='#ffffff', linewidth=1)

# Annotate stock symbols next to data points
for idx, row in df_banks.iterrows():
    plt.annotate(row['symbol'], (row['pe_ratio'], row['pb_ratio']), textcoords="offset points", xytext=(5,5), ha='left', color='#e0ffe8', fontsize=8)

# Add average markers
avg_pe = df_banks['pe_ratio'].mean()
avg_pb = df_banks['pb_ratio'].mean()
plt.axvline(avg_pe, color='#bf8a00', linestyle='--', label=f'Avg P/E: {avg_pe:.1f}')
plt.axhline(avg_pb, color='#008f11', linestyle=':', label=f'Avg P/B: {avg_pb:.2f}')

plt.title('Commercial Banks: P/E vs P/B Valuations', color='#e0ffe8', fontsize=14)
plt.xlabel('P/E Ratio', color='#8abf9d')
plt.ylabel('P/B Ratio', color='#8abf9d')
plt.grid(True, color='#1a2c1f')
plt.legend(facecolor='#050a07', edgecolor='#1a2c1f', labelcolor='#e0ffe8')

# Apply dark theme styles
fig = plt.gcf()
fig.patch.set_facecolor('#0d1510')
ax = plt.gca()
ax.set_facecolor('#050a07')
ax.spines['bottom'].set_color('#1a2c1f')
ax.spines['top'].set_color('#1a2c1f')
ax.spines['left'].set_color('#1a2c1f')
ax.spines['right'].set_color('#1a2c1f')
ax.tick_params(colors='#8abf9d')

print(f"Valuation scatter chart complete.")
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
  const [dataframes, setDataframes] = useState<Record<string, any>>({});
  const [activeDf, setActiveDf] = useState<string>('');
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'plots' | 'console' | 'data'>('plots');
  const [modalImage, setModalImage] = useState<string | null>(null);
  
  // AI Code Generation States
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingCode, setGeneratingCode] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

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
    setAiError(null);
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || generatingCode) return;

    setGeneratingCode(true);
    setAiError(null);
    try {
      const response = await api.generateCode(aiPrompt);
      if (response && response.code) {
        setCode(response.code);
        setAiPrompt('');
        setConsoleOutput('AI Code generated successfully! Press "Run Script" to execute.');
        setError(null);
        setPlots([]);
        setDataframes({});
      }
    } catch (err: any) {
      console.error("Error generating AI code:", err);
      setAiError(err.message || "Failed to generate code. Please try again.");
    } finally {
      setGeneratingCode(false);
    }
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
      script.onload = () => setScriptLoaded(true);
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
      try {
        setLoadingStatus('Initializing WASM virtual machine...');
        const py = await (window as any).loadPyodide({
          indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/',
          stdout: (text: string) => {
            setConsoleOutput(prev => prev + text + '\n');
          },
          stderr: (text: string) => {
            setConsoleOutput(prev => prev + '⚠️ ' + text + '\n');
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

def get_symbols():
    js_url = f"{js.window.location.origin}/api/v1/stocks?limit=1000"
    req = js.XMLHttpRequest.new()
    req.open("GET", js_url, False)
    req.send(None)
    if req.status != 200:
        raise Exception(f"Failed to fetch stock symbols: HTTP {req.status}")
    data = json.loads(str(req.responseText))
    return pd.DataFrame(data)

# Inject auto-matplotlib extraction helper and dataframe exporter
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

def _get_dataframes():
    dfs = {}
    for name, val in list(globals().items()):
        if name.startswith('_'):
            continue
        if isinstance(val, pd.DataFrame):
            try:
                # Limit size to prevent UI lag (first 100 rows, first 15 columns)
                cols_to_keep = val.columns[:15].tolist()
                df_subset = val[cols_to_keep].head(100)
                
                # Format dates nicely
                for col in df_subset.columns:
                    if pd.api.types.is_datetime64_any_dtype(df_subset[col]):
                        df_subset[col] = df_subset[col].dt.strftime('%Y-%m-%d')
                        
                serialized = df_subset.to_json(orient='split')
                dfs[name] = {
                    'data': json.loads(serialized),
                    'total_rows': len(val),
                    'truncated': len(val) > 100 or len(val.columns) > 15
                }
            except Exception as e:
                print(f"Error serializing dataframe '{name}': {e}")
    return json.dumps(dfs)
`);

        setPyodideInstance(py);
        setIsReady(true);
      } catch (err: any) {
        console.error(err);
        setLoadingStatus(`Error initializing Pyodide: ${err.message || String(err)}`);
      }
    };
    initPyodide();
  }, [scriptLoaded]);

  // Execute the user's Python script
  const runScript = async () => {
    if (!pyodideInstance || isRunning) return;

    setIsRunning(true);
    setError(null);
    setConsoleOutput('>>> Running main.py sandbox script...\n');
    setPlots([]);
    setDataframes({});

    // Small delay to let the console output render
    await new Promise(resolve => setTimeout(resolve, 50));

    try {
      await pyodideInstance.runPythonAsync(code);
      
      // Extract matplotlib figures
      const rawPlots = pyodideInstance.runPython('_extract_plots()');
      const plotsArray = rawPlots.toJs();
      setPlots(plotsArray);

      // Extract generated dataframes
      const rawDfs = pyodideInstance.runPython('_get_dataframes()');
      const dfsObj = JSON.parse(rawDfs);
      setDataframes(dfsObj);
      
      const dfNames = Object.keys(dfsObj);
      if (dfNames.length > 0) {
        setActiveDf(dfNames[0]);
      }

      // Switch tabs automatically
      if (plotsArray.length > 0) {
        setActiveTab('plots'); // Switch to plots tab if charts were generated
      } else if (dfNames.length > 0) {
        setActiveTab('data'); // Switch to data tab if dataframes were generated but no plots
      } else {
        setActiveTab('console');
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
    <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '2rem 1.5rem', minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Page Title & Status Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: 'var(--text-main)', letterSpacing: '-0.02em', margin: 0 }}>
            Research <span style={{ color: 'var(--primary-neon)' }}>Playground</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.4rem', fontSize: '0.95rem', maxWidth: '800px' }}>
            Write and execute custom Python scripts directly inside your browser. Query backend databases, use Pandas, and render Matplotlib charts in real-time.
          </p>
        </div>
        
        {isReady && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(0, 255, 65, 0.06)', border: '1px solid rgba(0, 255, 65, 0.15)', padding: '8px 16px', borderRadius: '8px' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--primary-neon)', boxShadow: '0 0 8px var(--primary-neon)', animation: 'pulse 2s infinite' }} />
            <span style={{ fontSize: '0.8rem', color: 'var(--primary-neon)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sandbox Online</span>
          </div>
        )}
      </div>

      {/* Control Panel (Templates & AI Generator) */}
      {isReady && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '1.5rem' }} className="screener-grid">
          
          {/* Templates Box */}
          <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', justifyContent: 'center' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Code size={14} color="var(--primary-neon)" />
              Select Template
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {TEMPLATES.map((tmpl, index) => (
                <button
                  key={index}
                  className={`btn-3d secondary ${activeTemplate === index ? 'active' : ''}`}
                  onClick={() => selectTemplate(index)}
                  style={{
                    padding: '8px 14px',
                    fontSize: '0.8rem',
                    textTransform: 'none',
                    letterSpacing: 'normal',
                    boxShadow: activeTemplate === index ? '0 0 10px rgba(0,255,65,0.05)' : 'none',
                    borderColor: activeTemplate === index ? 'var(--primary-neon)' : 'var(--border-color)',
                  }}
                >
                  {tmpl.name}
                </button>
              ))}
            </div>
          </div>

          {/* AI Code Generator Box */}
          <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', justifyContent: 'center' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Sparkles size={14} color="var(--primary-neon)" />
              Generate Code with Gemini AI
            </label>
            <form onSubmit={handleGenerateCode} style={{ display: 'flex', gap: '0.5rem', width: '100%', position: 'relative' }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g., 'Plot close price of MEBL with 20-day and 50-day moving averages'"
                  className="input-field"
                  style={{ height: '38px', fontSize: '0.85rem', paddingRight: '2rem' }}
                  disabled={generatingCode}
                />
                {aiError && (
                  <div style={{ position: 'absolute', top: '44px', left: 0, right: 0, background: 'rgba(255, 68, 68, 0.1)', border: '1px solid rgba(255, 68, 68, 0.25)', borderRadius: '6px', padding: '6px 10px', color: '#ff8888', fontSize: '0.75rem', zIndex: 10, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <AlertCircle size={12} />
                    <span>{aiError}</span>
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="btn-3d btn-gradient"
                style={{ height: '38px', padding: '0 20px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}
                disabled={generatingCode || !aiPrompt.trim()}
              >
                {generatingCode ? <RefreshCw size={14} className="animate-spin" /> : 'Generate'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {!isReady && (
        <div 
          className="glass-panel" 
          style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center', 
            padding: '4rem 2rem',
            margin: '2rem auto',
            maxWidth: '700px',
            width: '100%',
            border: '1px solid var(--border-color)',
            boxShadow: '0 0 30px rgba(0, 255, 65, 0.05)'
          }}
        >
          <div className="terminal-header" style={{ width: '100%', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Terminal size={18} color="var(--primary-neon)" />
            <span style={{ fontSize: '0.85rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>pyodide_wasm_loader.sh</span>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', width: '100%', flexWrap: 'wrap' }}>
            <div className="spinner" style={{ flexShrink: 0 }} />
            <div style={{ flexGrow: 1, minWidth: '240px' }}>
              <div style={{ fontFamily: 'monospace', color: 'var(--primary-neon)', fontSize: '1.1rem', marginBottom: '0.5rem', fontWeight: 'bold' }}>
                Initializing Sandbox Environment...
              </div>
              <div style={{ fontFamily: 'monospace', color: 'var(--text-muted)', fontSize: '0.85rem', background: '#020302', padding: '0.5rem 0.75rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.02)' }}>
                $ {loadingStatus}
              </div>
            </div>
          </div>
          
          {loadingStatus.startsWith('Error') && (
            <div style={{ marginTop: '2rem', color: '#ff4444', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'monospace', background: 'rgba(255, 68, 68, 0.05)', padding: '0.75rem 1rem', borderRadius: '6px', border: '1px solid rgba(255, 68, 68, 0.15)' }}>
              <AlertTriangle size={18} />
              <span>Failed to spin up local Python sandbox.</span>
            </div>
          )}
        </div>
      )}

      {/* Workspace Grid */}
      {isReady && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.10fr 0.90fr', gap: '1.5rem', height: '680px' }} className="screener-grid">
          
          {/* Left Panel: Python IDE Editor */}
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%', border: '1px solid var(--border-color)', padding: 0 }}>
            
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
                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)' }}>main.py</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', background: 'rgba(0, 255, 65, 0.08)', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(0, 255, 65, 0.15)', fontWeight: 700 }}>Python 3.11 (Wasm)</span>
              </div>
              
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button
                  className="btn-3d secondary"
                  onClick={() => {
                    navigator.clipboard.writeText(code);
                  }}
                  title="Copy Code"
                  style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.35rem', borderColor: 'var(--border-color)', height: '34px' }}
                >
                  <Copy size={13} />
                  <span>Copy</span>
                </button>
                
                <button
                  className="btn-3d secondary"
                  onClick={() => {
                    setCode(TEMPLATES[activeTemplate].code);
                    setError(null);
                  }}
                  title="Reset Code"
                  style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.35rem', borderColor: 'var(--border-color)', height: '34px' }}
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
 
                <button 
                  className="btn-3d" 
                  onClick={runScript}
                  disabled={isRunning}
                  style={{ 
                    padding: '6px 18px', 
                    fontSize: '0.8rem', 
                    borderRadius: '6px', 
                    gap: '0.4rem',
                    opacity: isRunning ? 0.6 : 1,
                    height: '34px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {isRunning ? (
                    <>
                      <div className="spinner" style={{ width: '12px', height: '12px', border: '2px solid transparent', borderTopColor: '#fff', flexShrink: 0 }} />
                      <span>Executing...</span>
                    </>
                  ) : (
                    <>
                      <Play size={12} fill="currentColor" style={{ flexShrink: 0 }} />
                      <span>Run Script</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Template description banner */}
            <div style={{ padding: '0.75rem 1.25rem', background: 'rgba(0, 255, 65, 0.015)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ChevronRight size={14} color="var(--primary-neon)" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {TEMPLATES[activeTemplate]?.description}
              </span>
            </div>

            {/* Textarea Code Container */}
            <div style={{ flexGrow: 1, display: 'flex', position: 'relative', overflow: 'hidden', background: '#030504' }}>
              {/* Line Numbers Column */}
              <div 
                ref={lineNumbersRef}
                style={{
                  width: '45px',
                  padding: '1.25rem 0.5rem',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '0.85rem',
                  lineHeight: '1.5rem',
                  color: 'var(--text-muted)',
                  textAlign: 'right',
                  background: 'rgba(0, 0, 0, 0.35)',
                  borderRight: '1px solid var(--border-color)',
                  userSelect: 'none',
                  overflowY: 'hidden',
                  whiteSpace: 'pre',
                  opacity: 0.6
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
                  fontSize: '0.85rem',
                  lineHeight: '1.5rem',
                  color: '#e0ffe8',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  resize: 'none',
                  overflowY: 'auto',
                  whiteSpace: 'pre',
                  tabSize: 4,
                  caretColor: 'var(--primary-neon)'
                }}
              />
            </div>

            {/* Editor Footer */}
            <div style={{ padding: '0.5rem 1.25rem', borderTop: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.3)', fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>Lines: {lineCount}</span>
              <span>Wasm Runtime Environment</span>
            </div>
          </div>
          
          {/* Right Panel: Output, Charts, Console */}
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%', border: '1px solid var(--border-color)', padding: 0 }}>
            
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
                  background: activeTab === 'plots' ? 'rgba(0, 255, 65, 0.03)' : 'transparent',
                  border: 'none',
                  borderBottom: activeTab === 'plots' ? '2px solid var(--primary-neon)' : '2px solid transparent',
                  color: activeTab === 'plots' ? 'var(--primary-neon)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <BarChart2 size={15} />
                <span>Visualizations ({plots.length})</span>
              </button>
              
              {Object.keys(dataframes).length > 0 && (
                <button 
                  onClick={() => setActiveTab('data')}
                  style={{
                    flexGrow: 1,
                    padding: '1rem',
                    background: activeTab === 'data' ? 'rgba(0, 255, 65, 0.03)' : 'transparent',
                    border: 'none',
                    borderBottom: activeTab === 'data' ? '2px solid var(--primary-neon)' : '2px solid transparent',
                    color: activeTab === 'data' ? 'var(--primary-neon)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Table size={15} />
                  <span>Data ({Object.keys(dataframes).length})</span>
                </button>
              )}
              
              <button 
                onClick={() => setActiveTab('console')}
                style={{
                  flexGrow: 1,
                  padding: '1rem',
                  background: activeTab === 'console' ? 'rgba(0, 255, 65, 0.03)' : 'transparent',
                  border: 'none',
                  borderBottom: activeTab === 'console' ? '2px solid var(--primary-neon)' : '2px solid transparent',
                  color: activeTab === 'console' ? 'var(--primary-neon)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <Terminal size={15} />
                <span>Terminal Output</span>
              </button>
            </div>

            {/* Tab Contents */}
            <div style={{ flexGrow: 1, overflowY: 'auto', padding: '1.5rem', background: '#040705', display: 'flex', flexDirection: 'column' }}>
              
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
                            flexDirection: 'column',
                            boxShadow: '0 4px 15px rgba(0, 0, 0, 0.5)'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
                            <button
                              onClick={() => {
                                const link = document.createElement('a');
                                link.href = `data:image/png;base64,${plotData}`;
                                link.download = `plot_${idx + 1}.png`;
                                link.click();
                              }}
                              style={{ 
                                background: 'transparent', 
                                color: 'var(--text-muted)', 
                                cursor: 'pointer', 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '0.35rem', 
                                fontSize: '0.75rem',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                border: '1px solid transparent'
                              }}
                              onMouseOver={e => {
                                e.currentTarget.style.color = 'var(--primary-neon)';
                                e.currentTarget.style.borderColor = 'rgba(0, 255, 65, 0.2)';
                                e.currentTarget.style.background = 'rgba(0, 255, 65, 0.05)';
                              }}
                              onMouseOut={e => {
                                e.currentTarget.style.color = 'var(--text-muted)';
                                e.currentTarget.style.borderColor = 'transparent';
                                e.currentTarget.style.background = 'transparent';
                              }}
                            >
                              <Download size={13} />
                              Download PNG
                            </button>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'center', overflow: 'hidden' }}>
                            <img 
                              src={`data:image/png;base64,${plotData}`} 
                              alt={`Plot ${idx + 1}`} 
                              style={{ maxWidth: '100%', height: 'auto', borderRadius: '4px', cursor: 'pointer' }}
                              onClick={() => setModalImage(plotData)}
                              title="Click to zoom"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                      <BarChart2 size={48} color="rgba(0, 255, 65, 0.1)" style={{ marginBottom: '1rem' }} />
                      <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 0.25rem 0' }}>No charts generated yet.</p>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                        Write code using <code>matplotlib.pyplot</code> and run the script to output plots here.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Data Preview Tab */}
              {activeTab === 'data' && (
                <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: 0 }}>
                  {Object.keys(dataframes).length > 0 ? (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Select DataFrame:</span>
                        <select
                          value={activeDf}
                          onChange={(e) => setActiveDf(e.target.value)}
                          className="input-field"
                          style={{
                            background: '#0d1510',
                            color: 'var(--primary-neon)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            padding: '4px 12px',
                            fontSize: '0.8rem',
                            outline: 'none',
                            cursor: 'pointer',
                            height: '30px',
                            width: 'auto'
                          }}
                        >
                          {Object.keys(dataframes).map(name => (
                            <option key={name} value={name}>
                              {name} ({dataframes[name].total_rows} rows)
                            </option>
                          ))}
                        </select>
                        
                        {dataframes[activeDf]?.truncated && (
                          <span style={{ fontSize: '0.7rem', color: '#ffcc44', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <AlertTriangle size={12} />
                            Showing first 100 rows, 15 columns
                          </span>
                        )}
                      </div>

                      {dataframes[activeDf] && (
                        <div style={{ flexGrow: 1, overflow: 'auto', border: '1px solid var(--border-color)', borderRadius: '6px', background: '#050a07' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', fontFamily: 'monospace', color: '#8abf9d', textAlign: 'left' }}>
                            <thead>
                              <tr style={{ background: '#0d1510', borderBottom: '1px solid var(--border-color)', position: 'sticky', top: 0 }}>
                                <th style={{ padding: '0.75rem 1rem', borderRight: '1px solid var(--border-color)', color: 'var(--primary-neon)', fontWeight: 600 }}>index</th>
                                {dataframes[activeDf].data.columns.map((col: string) => (
                                  <th key={col} style={{ padding: '0.75rem 1rem', borderRight: '1px solid var(--border-color)', color: 'var(--primary-neon)', fontWeight: 600 }}>{col}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {dataframes[activeDf].data.data.map((row: any[], rowIdx: number) => (
                                <tr 
                                  key={rowIdx} 
                                  style={{ 
                                    borderBottom: '1px solid rgba(26, 44, 31, 0.3)',
                                    background: rowIdx % 2 === 0 ? 'transparent' : 'rgba(0, 255, 65, 0.01)'
                                  }}
                                  onMouseOver={e => e.currentTarget.style.background = 'rgba(0, 255, 65, 0.03)'}
                                  onMouseOut={e => e.currentTarget.style.background = rowIdx % 2 === 0 ? 'transparent' : 'rgba(0, 255, 65, 0.01)'}
                                >
                                  <td style={{ padding: '0.5rem 1rem', borderRight: '1px solid var(--border-color)', color: 'var(--text-muted)', fontWeight: 600 }}>
                                    {dataframes[activeDf].data.index[rowIdx]}
                                  </td>
                                  {row.map((val: any, colIdx: number) => (
                                    <td key={colIdx} style={{ padding: '0.5rem 1rem', borderRight: '1px solid var(--border-color)', whiteSpace: 'nowrap' }}>
                                      {val === null || val === undefined ? (
                                        <span style={{ color: '#444' }}>NaN</span>
                                      ) : typeof val === 'number' ? (
                                        val.toLocaleString(undefined, { maximumFractionDigits: 4 })
                                      ) : (
                                        String(val)
                                      )}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem', margin: 'auto' }}>
                      <Table size={48} color="rgba(0, 255, 65, 0.1)" style={{ marginBottom: '1rem' }} />
                      <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 0.25rem 0' }}>No DataFrames found.</p>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                        Define a pandas DataFrame in your script (e.g. <code>df = get_prices('MEBL')</code>) and run it to preview the dataset.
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
                    <div style={{ background: 'rgba(255, 68, 68, 0.08)', border: '1px solid rgba(255, 68, 68, 0.2)', borderRadius: '6px', padding: '1rem', marginTop: '1rem', color: '#ff8888', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                        <AlertCircle size={16} />
                        <span>Execution Error</span>
                      </div>
                      <span style={{ fontSize: '0.8rem', fontFamily: 'monospace' }}>{error}</span>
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
        <div className="glass-panel" style={{ marginTop: '1rem', padding: '2rem', border: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <BookOpen size={20} color="var(--primary-neon)" />
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>Playground SDK Reference</h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
            
            {/* Function 1 */}
            <div style={{ background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <code style={{ fontSize: '0.85rem', color: 'var(--primary-neon)', fontWeight: 'bold' }}>get_prices(symbol)</code>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>pd.DataFrame</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4rem', margin: 0 }}>
                  Queries historical daily market prices (closing prices and volume) for the specified company ticker.
                </p>
              </div>
              <pre style={{ marginTop: '1rem', padding: '0.5rem', background: '#050a07', borderRadius: '4px', fontSize: '0.75rem', color: '#8abf9d', overflowX: 'auto', fontFamily: 'monospace' }}>
{`df = get_prices("MEBL")
print(df.columns)
# ['id', 'isin', 'trading_date', 'price', 'volume']`}
              </pre>
            </div>

            {/* Function 2 */}
            <div style={{ background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <code style={{ fontSize: '0.85rem', color: 'var(--primary-neon)', fontWeight: 'bold' }}>get_ohlc(symbol)</code>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>pd.DataFrame</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4rem', margin: 0 }}>
                  Queries daily Open, High, Low, Close (OHLC) values along with split-adjusted prices for charting.
                </p>
              </div>
              <pre style={{ marginTop: '1rem', padding: '0.5rem', background: '#050a07', borderRadius: '4px', fontSize: '0.75rem', color: '#8abf9d', overflowX: 'auto', fontFamily: 'monospace' }}>
{`df_ohlc = get_ohlc("LUCK")
print(df_ohlc.columns)
# ['open_price', 'adjusted_price', ... ]`}
              </pre>
            </div>

            {/* Function 3 */}
            <div style={{ background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <code style={{ fontSize: '0.85rem', color: 'var(--primary-neon)', fontWeight: 'bold' }}>get_announcements(symbol)</code>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>pd.DataFrame</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4rem', margin: 0 }}>
                  Queries recent exchange announcements, board meetings, and circular notices for the company.
                </p>
              </div>
              <pre style={{ marginTop: '1rem', padding: '0.5rem', background: '#050a07', borderRadius: '4px', fontSize: '0.75rem', color: '#8abf9d', overflowX: 'auto', fontFamily: 'monospace' }}>
{`df_ann = get_announcements("FFC")
print(df_ann.head(1))
# Includes 'title', 'pdf_url'`}
              </pre>
            </div>

            {/* Function 4 */}
            <div style={{ background: 'rgba(0, 0, 0, 0.3)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <code style={{ fontSize: '0.85rem', color: 'var(--primary-neon)', fontWeight: 'bold' }}>get_symbols()</code>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>pd.DataFrame</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.4rem', margin: 0 }}>
                  Queries the complete stock symbol listings catalog, including sectors and compliance metrics.
                </p>
              </div>
              <pre style={{ marginTop: '1rem', padding: '0.5rem', background: '#050a07', borderRadius: '4px', fontSize: '0.75rem', color: '#8abf9d', overflowX: 'auto', fontFamily: 'monospace' }}>
{`df_sym = get_symbols()
print(df_sym.head(1))
# Includes 'company_name', 'pe_ratio'`}
              </pre>
            </div>

          </div>
        </div>
      )}

      {/* Image Modal Popup */}
      {modalImage && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(5, 10, 7, 0.85)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
          onClick={() => setModalImage(null)}
        >
          <div 
            className="glass-panel"
            style={{
              position: 'relative',
              maxWidth: '90%',
              maxHeight: '90%',
              display: 'flex',
              flexDirection: 'column',
              border: '1px solid rgba(0, 255, 65, 0.3)',
              boxShadow: '0 0 40px rgba(0, 255, 65, 0.15)',
              background: '#0d1510',
              borderRadius: '12px',
              padding: '1.5rem',
              width: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header controls inside modal */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginBottom: '1rem' }}>
              <button
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = `data:image/png;base64,${modalImage}`;
                  link.download = `plot_enlarged.png`;
                  link.click();
                }}
                className="btn-3d secondary"
                style={{ 
                  padding: '6px 12px', 
                  fontSize: '0.8rem', 
                  borderRadius: '6px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.35rem',
                  borderColor: 'var(--border-color)',
                  cursor: 'pointer'
                }}
              >
                <Download size={14} />
                <span>Download</span>
              </button>
              <button
                onClick={() => setModalImage(null)}
                className="btn-3d secondary"
                style={{ 
                  padding: '6px 12px', 
                  fontSize: '0.8rem', 
                  borderRadius: '6px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.35rem',
                  borderColor: 'var(--border-color)',
                  cursor: 'pointer'
                }}
              >
                <X size={14} />
                <span>Close</span>
              </button>
            </div>

            {/* Main Image content */}
            <div style={{ overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <img 
                src={`data:image/png;base64,${modalImage}`} 
                alt="Enlarged Plot" 
                style={{ 
                  maxWidth: '100%', 
                  maxHeight: 'calc(90vh - 120px)', 
                  height: 'auto', 
                  objectFit: 'contain',
                  borderRadius: '6px',
                  border: '1px solid rgba(0, 255, 65, 0.1)'
                }} 
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
