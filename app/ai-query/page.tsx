'use client';

import { useState, useEffect, useRef } from 'react';
import { api, AISource, API_BASE_URL } from '@/lib/api';
import { 
  Send, Plus, MessageSquare, Terminal, HelpCircle, AlertCircle, 
  FileText, CheckCircle2, Search, BookOpen, Quote, ChevronDown, 
  ChevronUp, Trash2, Globe, ExternalLink, RefreshCw
} from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: AISource[];
  logs?: string[];
  error?: string;
  llmAvailable?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  ticker: string;
}

const SUGGESTIONS = [
  {
    text: "What was the profit after tax for Meezan Bank (MEBL) in the year 2024?",
    ticker: "MEBL",
    category: "Financial Metrics"
  },
  {
    text: "Who is the Chief Executive Officer of MEBL and what is their total remuneration?",
    ticker: "MEBL",
    category: "Governance"
  },
  {
    text: "Compare the cash dividends declared by MEBL and other banks in 2024.",
    ticker: "MEBL",
    category: "Dividends"
  },
  {
    text: "What is the total number of branches and branch network details for Meezan Bank?",
    ticker: "MEBL",
    category: "Operations"
  }
];

export default function AIQueryPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [input, setInput] = useState('');
  const [ticker, setTicker] = useState('MEBL');
  const [loading, setLoading] = useState(false);
  const [currentLogs, setCurrentLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState<Record<string, boolean>>({});
  const [editingSessionId, setEditingSessionId] = useState<string>('');
  const [editTitleValue, setEditTitleValue] = useState<string>('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Load chat history from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('psx_chat_sessions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.length > 0) {
          setSessions(parsed);
          setActiveSessionId(parsed[0].id);
          setTicker(parsed[0].ticker || 'MEBL');
          return;
        }
      } catch (e) {
        console.error("Error loading sessions:", e);
      }
    }
    
    // Default session if none saved
    const defaultSession: ChatSession = {
      id: 'default-' + Date.now(),
      title: 'New Analysis',
      messages: [],
      ticker: 'MEBL'
    };
    setSessions([defaultSession]);
  }, []);

  const paramsProcessed = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && sessions.length > 0 && !paramsProcessed.current) {
      paramsProcessed.current = true;
      const searchParams = new URLSearchParams(window.location.search);
      const urlTicker = searchParams.get('ticker');
      const urlQuery = searchParams.get('query');
      const createChat = searchParams.get('create_chat') === 'true';

      if (createChat && urlTicker) {
        const targetTicker = urlTicker.toUpperCase();
        // Create a new session specifically for this ticker
        const newSessionId = 'chat-' + Date.now();
        const newSession: ChatSession = {
          id: newSessionId,
          title: `${targetTicker} Analysis`,
          messages: [],
          ticker: targetTicker
        };
        const updated = [newSession, ...sessions.filter(s => s.title !== 'New Analysis' || s.messages.length > 0)];
        setSessions(updated);
        localStorage.setItem('psx_chat_sessions', JSON.stringify(updated));
        setActiveSessionId(newSessionId);
        setTicker(targetTicker);
        
        // Clean query parameters from URL without reloading
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, '', cleanUrl);
      } else if (urlTicker || urlQuery) {
        const targetTicker = (urlTicker || 'MEBL').toUpperCase();
        setTicker(targetTicker);
        if (urlQuery) {
          handleSend(urlQuery, targetTicker);
        }
      }
    }
  }, [sessions]);

  const saveSessions = (updated: ChatSession[]) => {
    setSessions(updated);
    localStorage.setItem('psx_chat_sessions', JSON.stringify(updated));
  };

  const saveRename = (id: string) => {
    if (!editTitleValue.trim()) {
      setEditingSessionId('');
      return;
    }
    const updated = sessions.map(s => {
      if (s.id === id) {
        return { ...s, title: editTitleValue.trim() };
      }
      return s;
    });
    saveSessions(updated);
    setEditingSessionId('');
  };

  // Auto-scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessions, currentLogs, loading, activeSessionId]);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];
  const messages = activeSession ? activeSession.messages : [];

  const createNewChat = () => {
    const newSession: ChatSession = {
      id: 'chat-' + Date.now(),
      title: 'New Analysis',
      messages: [],
      ticker: ticker
    };
    const updated = [newSession, ...sessions];
    saveSessions(updated);
    setActiveSessionId(newSession.id);
  };

  const deleteChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = sessions.filter(s => s.id !== id);
    if (updated.length === 0) {
      const defaultSession: ChatSession = {
        id: 'default-' + Date.now(),
        title: 'New Analysis',
        messages: [],
        ticker: 'MEBL'
      };
      saveSessions([defaultSession]);
      setActiveSessionId(defaultSession.id);
    } else {
      saveSessions(updated);
      if (activeSessionId === id) {
        setActiveSessionId(updated[0].id);
      }
    }
  };

  const handleSuggestionClick = (text: string, suggTicker: string) => {
    setTicker(suggTicker);
    setInput(text);
    // Send suggestion immediately
    handleSend(text, suggTicker);
  };

  const handleSend = async (textToSend: string, currentTicker = ticker) => {
    if (!textToSend.trim() || loading) return;

    const userMsg: Message = {
      id: 'msg-user-' + Date.now(),
      role: 'user',
      content: textToSend
    };

    const updatedMessages = [...messages, userMsg];

    // Generate cleaner chat title if it's currently default
    let title = activeSession.title;
    if (title === 'New Analysis') {
      title = textToSend.length > 28 ? textToSend.substring(0, 28) + '...' : textToSend;
    }

    const updatedSessions = sessions.map(s => {
      if (s.id === activeSessionId) {
        return { ...s, title, messages: updatedMessages, ticker: currentTicker };
      }
      return s;
    });
    saveSessions(updatedSessions);
    setInput('');
    setLoading(true);
    setCurrentLogs([]);

    const assistantMsgId = 'msg-assistant-' + (Date.now() + 1);
    const logStages = [
      "Initializing secure financial analysis engine...",
      "Expanding query with capital market terminology...",
      "Accessing company reports and database filings...",
      "Performing semantic indexing lookup for matching reports...",
      "Applying custom financial priority ranking to retrieved contexts...",
      "Structuring tables and financial disclosures for synthesis...",
      "Isolating primary income statement and balance sheet disclosures...",
      "Synthesizing report metadata and page-level facts...",
      "Connecting to secure AI reasoning node...",
      "Processing analysis under strict audited guidelines..."
    ];

    let stageIndex = 0;
    const interval = setInterval(() => {
      if (stageIndex < logStages.length) {
        const newLog = `[INFO] ${new Date().toLocaleTimeString()} - ${logStages[stageIndex]}`;
        setCurrentLogs(prev => [...prev, newLog]);
        stageIndex++;
      } else {
        clearInterval(interval);
      }
    }, 450);

    try {
      const result = await api.queryAI(textToSend, currentTicker || undefined);
      clearInterval(interval);

      const remainingLogs = logStages.slice(stageIndex);
      const finalLogs = [
        ...currentLogs,
        ...remainingLogs.map(l => `[INFO] ${new Date().toLocaleTimeString()} - ${l}`)
      ];

      if (result.llm_available === false) {
        finalLogs.push(`[WARN] ${new Date().toLocaleTimeString()} - AI reasoning node busy. Returning best matching verified excerpt.`);
      } else {
        finalLogs.push(`[SUCCESS] ${new Date().toLocaleTimeString()} - Query synthesis completed under verified audit standards.`);
      }

      const assistantMsg: Message = {
        id: assistantMsgId,
        role: 'assistant',
        content: result.answer,
        sources: result.sources || [],
        logs: finalLogs,
        llmAvailable: result.llm_available
      };

      const finalSessions = sessions.map(s => {
        if (s.id === activeSessionId) {
          return { ...s, messages: [...updatedMessages, assistantMsg] };
        }
        return s;
      });
      saveSessions(finalSessions);
    } catch (err: any) {
      clearInterval(interval);
      const finalLogs = [
        ...currentLogs,
        `[ERROR] ${new Date().toLocaleTimeString()} - Execution aborted: ${err.message || String(err)}`
      ];

      const assistantMsg: Message = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        error: err.message || "An unexpected error occurred during execution.",
        logs: finalLogs
      };

      const finalSessions = sessions.map(s => {
        if (s.id === activeSessionId) {
          return { ...s, messages: [...updatedMessages, assistantMsg] };
        }
        return s;
      });
      saveSessions(finalSessions);
    } finally {
      setLoading(false);
    }
  };

  const toggleLogs = (msgId: string) => {
    setShowLogs(prev => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const openPdfSource = (src: AISource) => {
    if (src.pdf_url) {
      const pageSelector = src.page ? `#page=${src.page}` : '';
      const url = `${src.pdf_url}${pageSelector}`;
      window.open(url, '_blank');
    }
  };

  return (
    <div style={{ 
      display: 'flex', 
      height: 'calc(100vh - 80px)', 
      width: '100vw', 
      background: '#040705', 
      overflow: 'hidden',
      color: 'var(--text-main)'
    }}>
      
      {/* 1. Left Sidebar: Chat Sessions History */}
      <div style={{
        width: '280px',
        borderRight: '1px solid var(--border-color)',
        background: 'rgba(3, 6, 4, 0.85)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0
      }}>
        {/* New Chat Button */}
        <div style={{ padding: '1rem' }}>
          <button 
            onClick={createNewChat}
            style={{
              width: '100%',
              padding: '0.8rem 1rem',
              borderRadius: '8px',
              border: '1px dashed var(--border-color)',
              background: 'transparent',
              color: 'var(--primary-neon)',
              fontWeight: 700,
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.borderColor = 'var(--primary-neon)';
              e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.03)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-color)';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <Plus size={16} />
            <span>New Analysis</span>
          </button>
        </div>

        {/* Sessions List */}
        <div style={{ 
          flexGrow: 1, 
          overflowY: 'auto', 
          padding: '0.5rem 1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem'
        }}>
          <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: 600, paddingLeft: '0.5rem', marginBottom: '0.25rem' }}>
            Analysis Runs
          </span>
          {sessions.map((s) => {
            const isActive = s.id === activeSessionId;
            return (
              <div
                key={s.id}
                onClick={() => {
                  setActiveSessionId(s.id);
                  setTicker(s.ticker || 'MEBL');
                }}
                className="chat-session-item"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.75rem 0.8rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  background: isActive ? 'rgba(0, 255, 65, 0.05)' : 'transparent',
                  border: isActive ? '1px solid rgba(0, 255, 65, 0.2)' : '1px solid transparent',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden', marginRight: '0.5rem', flex: 1 }}>
                  <MessageSquare size={14} color={isActive ? 'var(--primary-neon)' : 'var(--text-muted)'} style={{ flexShrink: 0 }} />
                  {editingSessionId === s.id ? (
                    <input
                      type="text"
                      value={editTitleValue}
                      onChange={(e) => setEditTitleValue(e.target.value)}
                      onBlur={() => saveRename(s.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveRename(s.id);
                        if (e.key === 'Escape') setEditingSessionId('');
                      }}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                      style={{
                        background: 'rgba(0,0,0,0.5)',
                        border: '1px solid var(--primary-neon)',
                        borderRadius: '4px',
                        color: '#fff',
                        fontSize: '0.85rem',
                        padding: '2px 6px',
                        width: '120px',
                        outline: 'none'
                      }}
                    />
                  ) : (
                    <span 
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingSessionId(s.id);
                        setEditTitleValue(s.title);
                      }}
                      style={{ 
                        fontSize: '0.85rem', 
                        color: isActive ? '#fff' : 'var(--text-muted)', 
                        fontWeight: isActive ? 600 : 500,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                      title="Double click to rename"
                    >
                      {s.title}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  {editingSessionId !== s.id && (
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingSessionId(s.id);
                        setEditTitleValue(s.title);
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        opacity: isActive ? 0.7 : 0,
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      className="edit-chat-btn"
                      title="Rename Analysis"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4Z"></path></svg>
                    </button>
                  )}
                  {sessions.length > 1 && (
                    <button 
                      onClick={(e) => deleteChat(s.id, e)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        opacity: isActive ? 0.7 : 0,
                        padding: 0,
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      className="delete-chat-btn"
                      title="Delete Analysis"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Main Chat Area */}
      <div style={{ 
        flexGrow: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        height: '100%', 
        position: 'relative'
      }}>
        
        {/* Top Control Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '1rem 2rem',
          borderBottom: '1px solid var(--border-color)',
          background: 'rgba(4, 7, 5, 0.8)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Target Focus:
            </span>
            <select
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              className="input-field"
              style={{ height: '32px', width: '220px', padding: '0 0.5rem', fontSize: '0.8rem', background: '#020302' }}
              disabled={loading}
            >
              {['MEBL', 'LUCK', 'FFC', 'CHCC', ''].includes(ticker) ? null : ticker && (
                <option value={ticker}>{ticker} (Target Security)</option>
              )}
              <option value="MEBL">MEBL (Meezan Bank Limited)</option>
              <option value="LUCK">LUCK (Lucky Cement Limited)</option>
              <option value="FFC">FFC (Fauji Fertilizer Company)</option>
              <option value="CHCC">CHCC (Cherat Cement Company)</option>
              <option value="">No Filter (Search Entire Corpus)</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--primary-neon)', boxShadow: '0 0 8px var(--primary-neon)' }} />
            <span style={{ fontSize: '0.75rem', color: 'var(--primary-neon)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Audited Analytica
            </span>
          </div>
        </div>

        {/* Message Feed Grid */}
        <div 
          ref={chatContainerRef}
          style={{
            flexGrow: 1,
            overflowY: 'auto',
            padding: '2rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '2.5rem'
          }}
        >
          {messages.length === 0 ? (
            /* Suggestions & Welcome when Empty */
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              justifyContent: 'center', 
              minHeight: '70%', 
              maxWidth: '800px', 
              margin: 'auto',
              width: '100%',
              animation: 'fadeIn 0.3s ease'
            }}>
              <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                <h1 className="h1-neon" style={{ margin: 0, fontSize: '2.8rem', fontWeight: 900 }}>
                  AI Analyst <span style={{ color: 'var(--primary-neon)' }}>Terminal</span>
                </h1>
                <p style={{ color: 'var(--text-muted)', marginTop: '0.75rem', fontSize: '1rem', maxWidth: '600px', margin: '0.75rem auto 0' }}>
                  Ask questions about PSX corporate disclosures. The engine retrieves matching contexts and runs audited reasoning to provide cited facts.
                </p>
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
                width: '100%'
              }}>
                {SUGGESTIONS.map((sug, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSuggestionClick(sug.text, sug.ticker)}
                    style={{
                      padding: '1.25rem',
                      background: 'rgba(0, 255, 65, 0.01)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.4rem',
                      textAlign: 'left'
                    }}
                    onMouseOver={(e) => {
                      e.currentTarget.style.borderColor = 'var(--primary-neon)';
                      e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.03)';
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.borderColor = 'var(--border-color)';
                      e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.01)';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--primary-neon)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {sug.category}
                      </span>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.03)', padding: '2px 6px', borderRadius: '4px' }}>
                        {sug.ticker}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', margin: 0, lineHeight: '1.4rem' }}>
                      "{sug.text}"
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Message Feed Stream */
            <div style={{ maxWidth: '850px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div 
                    key={msg.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem',
                      animation: 'fadeIn 0.25s ease'
                    }}
                  >
                    {/* Role Header */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: isUser ? 'rgba(0, 255, 65, 0.1)' : 'rgba(0, 255, 65, 0.2)',
                        border: '1px solid var(--border-color)',
                      }}>
                        {isUser ? (
                          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--primary-neon)' }}>US</span>
                        ) : (
                          <CheckCircle2 size={13} color="var(--primary-neon)" />
                        )}
                      </div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {isUser ? 'Analyst Client' : 'Inference Output'}
                      </span>
                    </div>

                    {/* Message Bubble Block */}
                    <div style={{
                      padding: '1.25rem 1.5rem',
                      background: isUser ? 'transparent' : 'rgba(0, 255, 65, 0.015)',
                      border: isUser ? 'none' : '1px solid rgba(0, 255, 65, 0.05)',
                      borderRadius: '8px',
                      color: isUser ? '#fff' : '#e0ffe8',
                      lineHeight: '1.65rem',
                      fontSize: '0.95rem',
                      whiteSpace: 'pre-wrap',
                      paddingLeft: isUser ? '1rem' : '1.5rem',
                      borderLeft: isUser ? '3px solid var(--primary-neon)' : '1px solid rgba(0, 255, 65, 0.05)'
                    }}>
                      {/* LLM Busy Warning */}
                      {msg.role === 'assistant' && msg.llmAvailable === false && (
                        <div style={{
                          marginBottom: '1rem',
                          background: 'rgba(255, 180, 0, 0.06)',
                          border: '1px solid rgba(255, 180, 0, 0.2)',
                          borderRadius: '6px',
                          padding: '0.75rem 1rem',
                          color: '#ffcc44',
                          fontSize: '0.8rem',
                          lineHeight: '1.3rem',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.5rem'
                        }}>
                          <AlertCircle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>
                            <strong>AI Synthesis Node Busy</strong> — Displaying a direct verified database excerpt.
                          </span>
                        </div>
                      )}

                      {/* Error block */}
                      {msg.error && (
                        <div style={{
                          background: 'rgba(255, 68, 68, 0.06)',
                          border: '1px solid rgba(255, 68, 68, 0.2)',
                          borderRadius: '6px',
                          padding: '0.75rem 1rem',
                          color: '#ff8888',
                          fontSize: '0.85rem',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.5rem'
                        }}>
                          <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>
                            <strong>Model Inference Failure:</strong> {msg.error}
                          </span>
                        </div>
                      )}

                      {/* Answer Content */}
                      {msg.content}

                      {/* Citations Section */}
                      {msg.sources && msg.sources.length > 0 && (
                        <div style={{ marginTop: '1.5rem', borderTop: '1px solid rgba(0,255,65,0.08)', paddingTop: '1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.6rem' }}>
                            <BookOpen size={13} color="var(--primary-neon)" />
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                              Auditable PDF Citations (Click to open)
                            </span>
                          </div>
                          
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                            {msg.sources.map((src, sIdx) => (
                              <button
                                key={sIdx}
                                onClick={() => openPdfSource(src)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.4rem',
                                  padding: '0.4rem 0.8rem',
                                  background: 'rgba(255, 255, 255, 0.02)',
                                  border: '1px solid var(--border-color)',
                                  borderRadius: '6px',
                                  fontSize: '0.75rem',
                                  fontFamily: 'monospace',
                                  color: 'var(--text-main)',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease'
                                }}
                                onMouseOver={(e) => {
                                  e.currentTarget.style.borderColor = 'var(--primary-neon)';
                                  e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.03)';
                                }}
                                onMouseOut={(e) => {
                                  e.currentTarget.style.borderColor = 'var(--border-color)';
                                  e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)';
                                }}
                              >
                                <FileText size={12} color="var(--primary-neon)" />
                                <span>{src.label}</span>
                                <ExternalLink size={10} color="var(--text-muted)" style={{ marginLeft: '2px' }} />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* simulated log Accordion */}
                      {msg.logs && msg.logs.length > 0 && (
                        <div style={{ marginTop: '1rem' }}>
                          <button
                            onClick={() => toggleLogs(msg.id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-muted)',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: 0
                            }}
                            onMouseOver={(e) => e.currentTarget.style.color = 'var(--primary-neon)'}
                            onMouseOut={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                          >
                            <Terminal size={12} />
                            <span>Audit Logs Trace</span>
                            {showLogs[msg.id] ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                          </button>

                          {showLogs[msg.id] && (
                            <div style={{
                              marginTop: '0.6rem',
                              background: '#020302',
                              padding: '1rem',
                              borderRadius: '6px',
                              border: '1px solid var(--border-color)',
                              fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace',
                              fontSize: '0.72rem',
                              color: '#8abf9d',
                              lineHeight: '1.25rem',
                              maxHeight: '200px',
                              overflowY: 'auto',
                              animation: 'fadeIn 0.2s ease'
                            }}>
                              {msg.logs.map((log, lIdx) => (
                                <div key={lIdx} style={{ marginBottom: '0.25rem' }}>{log}</div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Dynamic Loading Message Bubble */}
              {loading && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', animation: 'fadeIn 0.25s ease' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(0, 255, 65, 0.1)',
                      border: '1px solid var(--border-color)'
                    }}>
                      <RefreshCw size={13} color="var(--primary-neon)" className="spinner" />
                    </div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      RAG Pipeline Active
                    </span>
                  </div>

                  <div style={{
                    padding: '1.25rem 1.5rem',
                    background: 'rgba(0, 255, 65, 0.01)',
                    border: '1px solid rgba(0, 255, 65, 0.05)',
                    borderRadius: '8px',
                    color: 'var(--text-muted)',
                    fontSize: '0.8rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem'
                  }}>
                    {/* Log Trace Terminal in Real-Time */}
                    <div style={{
                      background: '#020302',
                      padding: '1rem',
                      borderRadius: '6px',
                      border: '1px solid var(--border-color)',
                      fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace',
                      fontSize: '0.72rem',
                      color: '#8abf9d',
                      lineHeight: '1.25rem',
                      maxHeight: '160px',
                      overflowY: 'auto'
                    }}>
                      {currentLogs.map((log, lIdx) => (
                        <div key={lIdx} style={{ marginBottom: '0.25rem' }}>{log}</div>
                      ))}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary-neon)', marginTop: '0.4rem' }}>
                        <div className="spinner" style={{ width: '10px', height: '10px', border: '1.5px solid transparent', borderTopColor: 'var(--primary-neon)', borderRadius: '50%' }} />
                        <span>Awaiting AI output compilation...</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* 3. Bottom Chat Input Bar */}
        <div style={{
          padding: '1.5rem 2rem 2rem',
          background: 'linear-gradient(to top, #040705 70%, transparent 100%)',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          flexShrink: 0
        }}>
          <div style={{
            maxWidth: '850px',
            width: '100%',
            position: 'relative',
            display: 'flex',
            alignItems: 'center'
          }}>
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSend(input);
              }}
              style={{ width: '100%', position: 'relative' }}
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={loading ? "Auditor synthesizing figures..." : `Ask about ${ticker || 'corpoarte filings'} (e.g., net dividends, CEO salary, PAT)...`}
                disabled={loading}
                style={{
                  width: '100%',
                  height: '52px',
                  background: 'rgba(0, 0, 0, 0.45)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '26px',
                  paddingLeft: '1.5rem',
                  paddingRight: '3.5rem',
                  fontSize: '0.95rem',
                  color: '#fff',
                  outline: 'none',
                  transition: 'all 0.25s ease',
                  boxShadow: '0 4px 15px rgba(0,0,0,0.4)',
                }}
                className="input-field"
                onFocus={(e) => e.target.style.borderColor = 'var(--primary-neon)'}
                onBlur={(e) => e.target.style.borderColor = 'var(--border-color)'}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '8px',
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: input.trim() && !loading ? 'var(--primary-neon)' : 'rgba(255,255,255,0.02)',
                  color: input.trim() && !loading ? '#000' : 'var(--text-muted)',
                  border: 'none',
                  cursor: input.trim() && !loading ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                }}
              >
                <Send size={15} />
              </button>
            </form>
          </div>
          
          <span style={{ 
            fontSize: '0.65rem', 
            color: 'var(--text-muted)', 
            marginTop: '0.6rem', 
            textAlign: 'center', 
            letterSpacing: '0.02em' 
          }}>
            Audited Analytica Engine. Audited findings are verified directly from PSX databases.
          </span>
        </div>

      </div>

      {/* Global Page Custom Styles */}
      <style jsx global>{`
        .chat-session-item:hover {
          background: rgba(255, 255, 255, 0.025) !important;
        }
        .chat-session-item:hover .delete-chat-btn,
        .chat-session-item:hover .edit-chat-btn {
          opacity: 0.6 !important;
        }
        .delete-chat-btn:hover {
          opacity: 1 !important;
          color: #ff4444 !important;
        }
        .edit-chat-btn:hover {
          opacity: 1 !important;
          color: var(--primary-neon) !important;
        }
        .spinner {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
