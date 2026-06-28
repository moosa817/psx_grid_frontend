const getApiBaseUrl = () => {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined') {
    // Bypasses the 30-second Next.js rewrite proxy timeout by connecting directly to backend port 8002
    const host = window.location.hostname;
    return `http://${host}:8002/api/v1`;
  }
  return 'http://127.0.0.1:8002/api/v1';
};

export const API_BASE_URL = getApiBaseUrl();

export interface StockDetail {
  isin: string;
  symbol: string;
  company_name: string;
  industry?: string;
  is_suspended?: boolean;
  is_winding_up?: boolean;
  is_compliant?: boolean;
  shariah_compliant?: boolean;
  business_description?: string;
  website?: string;
  security_type?: string;
  latest_price?: number;
  latest_volume?: number;
  latest_trading_date?: string;
  auditor?: string;
  registrar?: string;
  fiscal_year_end?: string;
  ord_shares?: number;
  ff_based_shares?: number;
  ord_shares_mcap?: number;
  ff_based_mcap?: number;
  idx_wt_pct?: number;
  eps?: number;
  pe_ratio?: number;
  pb_ratio?: number;
  has_name_changed?: boolean;
  previous_names?: string;
  previous_symbols?: string;
}

export interface DailyPrice {
  id: number;
  isin: string;
  trading_date: string;
  price?: number;
  volume?: number;
  ff_based_shares?: number;
  ord_shares?: number;
  ff_based_mcap?: number;
  ord_shares_mcap?: number;
  idx_wt_pct?: number;
}

export interface StockOHLC {
  id: number;
  isin: string;
  trading_date: string;
  open_price?: number;
  high_price?: number;
  low_price?: number;
  close_price?: number;
  adjusted_price?: number;
  volume?: number;
}

export interface StockSplit {
  id: number;
  isin: string;
  split_date: string;
  new_shares: number;
  old_shares: number;
  ratio_str?: string;
}

export interface PipelineStatus {
  total_files: number;
  pending_count: number;
  processing_count: number;
  processed_count: number;
  failed_count: number;
  status_counts: Record<string, number>;
}

export interface FileTrackerItem {
  file_hash: string;
  file_path: string;
  status: string;
  is_scanned?: boolean;
  processed_at?: string;
  error_message?: string;
  is_text_based?: boolean;
}

export interface Announcement {
  id: number;
  announcement_date: string;
  announcement_time?: string;
  title: string;
  pdf_url?: string;
  image_url?: string;
  symbol?: string;
  company_name?: string;
  scraped_at?: string;
}

export interface FinancialReport {
  id: number;
  isin: string;
  report_type: string;
  period_end: string;
  fiscal_year?: number;
  title?: string;
  pdf_url?: string;
  scraped_at?: string;
  symbol?: string;
}

export interface IndexDetail {
  code: string;
  name: string;
  description?: string;
  last_scraped?: string;
  latest_value?: number;
  change?: number;
  pct_change?: number;
  volume?: number;
  trading_date?: string;
}

export interface IndexDailyData {
  id: number;
  index_code: string;
  trading_date: string;
  open_value?: number;
  high_value?: number;
  low_value?: number;
  close_value?: number;
  volume?: number;
}


async function request<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    next: { revalidate: 10 }, // Cache for 10 seconds
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${path}: ${res.statusText}`);
  }
  return res.json();
}

export const api = {
  getStocks: (search?: string, industry?: string, limit = 100, offset = 0) => {
    let query = `?limit=${limit}&offset=${offset}`;
    if (search) query += `&search=${encodeURIComponent(search)}`;
    if (industry) query += `&industry=${encodeURIComponent(industry)}`;
    return request<StockDetail[]>(`/stocks/${query}`);
  },

  getIndustries: () => {
    return request<string[]>('/stocks/industries');
  },

  getStock: (symbol: string) => {
    return request<StockDetail>(`/stocks/${symbol}`);
  },

  getStockPrices: (symbol: string, limit = 3500) => {
    return request<DailyPrice[]>(`/stocks/${symbol}/prices?limit=${limit}`);
  },

  getStockOHLC: (symbol: string, limit = 3500) => {
    return request<StockOHLC[]>(`/stocks/${symbol}/ohlc?limit=${limit}`);
  },

  getStockSplits: (symbol: string) => {
    return request<StockSplit[]>(`/stocks/${symbol}/splits`);
  },

  getPipelineStatus: () => {
    return request<PipelineStatus>('/pipeline/status');
  },

  getRecentPipelineFiles: (limit = 20) => {
    return request<FileTrackerItem[]>(`/pipeline/recent?limit=${limit}`);
  },

  getAnnouncements: (symbol?: string, search?: string, limit = 50, offset = 0) => {
    let query = `?limit=${limit}&offset=${offset}`;
    if (symbol) query += `&symbol=${encodeURIComponent(symbol)}`;
    if (search) query += `&search=${encodeURIComponent(search)}`;
    return request<Announcement[]>(`/announcements/${query}`);
  },

  getReports: (symbol?: string, reportType?: string, limit = 50, offset = 0) => {
    let query = `?limit=${limit}&offset=${offset}`;
    if (symbol) query += `&symbol=${encodeURIComponent(symbol)}`;
    if (reportType) query += `&report_type=${encodeURIComponent(reportType)}`;
    return request<FinancialReport[]>(`/reports/${query}`);
  },

  getIndices: () => {
    return request<IndexDetail[]>('/indices');
  },

  getIndexHistory: (code: string, limit = 10000) => {
    return request<IndexDailyData[]>(`/indices/${code}/history?limit=${limit}`);
  },

  getKse100Weights: () => {
    return request<KSE100WeightsResponse>('/indices/kse100/weights');
  },

  getIndexWeights: (code: string) => {
    return request<KSE100WeightsResponse>(`/indices/${code.toLowerCase()}/weights`);
  },

  queryAI: (question: string, ticker?: string) => {
    const url = `${API_BASE_URL}/ai/query`;
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ question, ticker }),
    }).then(async res => {
      if (!res.ok) {
        // Try to extract the detail message from the JSON error response
        let errorDetail = res.statusText;
        try {
          const errorBody = await res.json();
          if (errorBody.detail) {
            errorDetail = errorBody.detail;
          }
        } catch {
          // If we can't parse JSON, use status text
        }
        throw new Error(errorDetail);
      }
      return res.json() as Promise<{ answer: string; sources: AISource[]; llm_available: boolean }>;
    });
  },

  generateCode: (prompt: string) => {
    const url = `${API_BASE_URL}/ai/generate-code`;
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt }),
    }).then(async res => {
      if (!res.ok) {
        let errorDetail = res.statusText;
        try {
          const errorBody = await res.json();
          if (errorBody.detail) {
            errorDetail = errorBody.detail;
          }
        } catch {
          // If we can't parse JSON, use status text
        }
        throw new Error(errorDetail);
      }
      return res.json() as Promise<{ code: string }>;
    });
  },

  getFinancialExtractions: (symbol: string) => {
    return request<FinancialExtraction[]>(`/stocks/${symbol.toUpperCase()}/financials`);
  },
};

export interface AISource {
  label: string;
  file_name: string;
  pdf_url: string | null;
  page: number | null;
}

export interface FinancialExtraction {
  id: number;
  ticker: string;
  period: string;
  fiscal_year: number | null;
  report_type: string | null;
  is_consolidated: boolean;
  markup_earned: number | null;
  markup_expensed: number | null;
  net_markup_income: number | null;
  non_markup_income: number | null;
  total_income: number | null;
  operating_expenses: number | null;
  profit_before_tax: number | null;
  profit_after_tax: number | null;
  eps_basic: number | null;
  eps_diluted: number | null;
  
  revenue: number | null;
  cost_of_sales: number | null;
  gross_profit: number | null;
  finance_cost: number | null;
  operating_profit: number | null;
  
  total_assets: number | null;
  total_liabilities: number | null;
  total_deposits: number | null;
  total_advances: number | null;
  total_investments: number | null;
  shareholders_equity: number | null;
  
  cash_flow_operating: number | null;
  cash_flow_investing: number | null;
  cash_flow_financing: number | null;
  
  source_file: string | null;
  source_page: string | null;
  source_page_cash_flow: string | null;
  report_link: string | null;
  extracted_at: string | null;
  details?: Record<string, number | null> | null;
}

export interface KSE100SectorWeight {
  industry: string;
  weight_pct: number;
  ff_mcap: number;
}

export interface KSE100Constituent {
  symbol: string;
  company_name: string;
  industry: string;
  ff_based_mcap: number;
  price: number;
  weight_pct: number;
}

export interface KSE100WeightsResponse {
  trading_date: string;
  sectors: KSE100SectorWeight[];
  constituents: KSE100Constituent[];
}


