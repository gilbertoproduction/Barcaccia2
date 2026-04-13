export interface Asset {
  id: string;
  name: string;
  symbol: string;
  category: 'commodity' | 'crypto' | 'forex' | 'stock';
}

export const ASSETS: Asset[] = [
  { id: 'gold', name: 'Gold', symbol: 'XAU/USD', category: 'commodity' },
  { id: 'crude-oil', name: 'Crude Oil', symbol: 'WTI', category: 'commodity' },
  { id: 'natural-gas', name: 'Natural Gas', symbol: 'NG', category: 'commodity' },
  { id: 'bitcoin', name: 'Bitcoin', symbol: 'BTC', category: 'crypto' },
  { id: 'ethereum', name: 'Ethereum', symbol: 'ETH', category: 'crypto' },
  { id: 'eur-usd', name: 'Euro / US Dollar', symbol: 'EUR/USD', category: 'forex' },
  { id: 'gbp-usd', name: 'British Pound / US Dollar', symbol: 'GBP/USD', category: 'forex' },
  { id: 'usd-jpy', name: 'US Dollar / Japanese Yen', symbol: 'USD/JPY', category: 'forex' },
  { id: 's-p-500', name: 'S&P 500', symbol: 'SPX', category: 'stock' },
  { id: 'nasdaq-100', name: 'Nasdaq 100', symbol: 'NDX', category: 'stock' },
  { id: 'apple', name: 'Apple Inc.', symbol: 'AAPL', category: 'stock' },
  { id: 'tesla', name: 'Tesla Inc.', symbol: 'TSLA', category: 'stock' },
  { id: 'nvidia', name: 'NVIDIA Corp.', symbol: 'NVDA', category: 'stock' },
];

export type PredictionValue = 'up' | 'down' | 'neutral';

export interface Prediction {
  id?: string;
  userId: string;
  username: string;
  assetId: string;
  prediction: PredictionValue;
  date: string; // YYYY-MM-DD
  timestamp: any;
}

export interface UserProfile {
  uid: string;
  username: string;
  role: 'user' | 'admin';
}
