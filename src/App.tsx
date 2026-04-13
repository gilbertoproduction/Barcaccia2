/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  orderBy,
  limit,
  getDocs
} from 'firebase/firestore';
import { 
  signInAnonymously, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { ASSETS, Prediction, PredictionValue, UserProfile } from './types';
import { cn } from './lib/utils';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  History, 
  LayoutDashboard, 
  LogOut, 
  User as UserIcon,
  ChevronRight,
  Calendar,
  BarChart3,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';

// Mock accounts as requested
const VALID_ACCOUNTS: Record<string, string> = {
  'Filippo': 'Filippo',
  'Dave': 'Dave',
  'Simo': 'Simo',
  'Marco': 'Marco',
  'Pit': 'Pit'
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [view, setView] = useState<'dashboard' | 'archive'>('dashboard');
  
  // App state
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [myTodayPredictions, setMyTodayPredictions] = useState<Record<string, PredictionValue>>({});
  const [loading, setLoading] = useState(true);

  const todayStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthReady(true);
      if (!u) {
        setProfile(null);
        setPredictions([]);
      }
    });
    return () => unsubscribe();
  }, []);

  // Listen to all predictions for the archive and summary
  useEffect(() => {
    if (!user || !isAuthReady) return;

    const q = query(
      collection(db, 'predictions'),
      orderBy('timestamp', 'desc'),
      limit(500)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Prediction));
      setPredictions(data);
      
      // Extract my today's predictions
      const myToday = data.filter(p => p.userId === user.uid && p.date === todayStr);
      const myTodayMap: Record<string, PredictionValue> = {};
      myToday.forEach(p => {
        myTodayMap[p.assetId] = p.prediction;
      });
      setMyTodayPredictions(myTodayMap);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'predictions');
    });

    return () => unsubscribe();
  }, [user, isAuthReady, todayStr]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const username = formData.get('username') as string;
    const password = formData.get('password') as string;

    if (VALID_ACCOUNTS[username] === password) {
      // Since Firebase Auth is restricted in this project, we'll use a local session
      // but still use a consistent ID for Firestore paths.
      const localUid = `user_${username.toLowerCase()}`;
      
      setUser({ uid: localUid } as User);
      setProfile({
        uid: localUid,
        username,
        role: 'user'
      });
      setIsAuthReady(true);
      setLoginError(null);
      
      // Save session to localStorage to persist refresh
      localStorage.setItem('asset_predictor_user', JSON.stringify({
        uid: localUid,
        username,
        role: 'user'
      }));
    } else {
      setLoginError('Credenziali non valide');
    }
  };

  // Restore session on mount
  useEffect(() => {
    const saved = localStorage.getItem('asset_predictor_user');
    if (saved) {
      const data = JSON.parse(saved);
      setUser({ uid: data.uid } as User);
      setProfile(data);
    }
    setIsAuthReady(true);
  }, []);

  // Listen to all predictions for the archive and summary
  useEffect(() => {
    if (!profile || !isAuthReady) return;

    const q = query(
      collection(db, 'predictions'),
      orderBy('timestamp', 'desc'),
      limit(500)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Prediction));
      setPredictions(data);
      
      // Extract my today's predictions
      const myToday = data.filter(p => p.userId === profile.uid && p.date === todayStr);
      const myTodayMap: Record<string, PredictionValue> = {};
      myToday.forEach(p => {
        myTodayMap[p.assetId] = p.prediction;
      });
      setMyTodayPredictions(myTodayMap);
      setLoading(false);
    }, (error) => {
      console.error('Firestore sync error:', error);
      // If we get a permission error, we might need to adjust rules
    });

    return () => unsubscribe();
  }, [profile, isAuthReady, todayStr]);

  const handleVote = async (assetId: string, value: PredictionValue) => {
    if (!profile) return;
    if (myTodayPredictions[assetId]) return; // Already voted today

    try {
      await addDoc(collection(db, 'predictions'), {
        userId: profile.uid,
        username: profile.username,
        assetId,
        prediction: value,
        date: todayStr,
        timestamp: serverTimestamp()
      });
    } catch (err) {
      console.error('Vote error:', err);
    }
  };

  const handleLogout = () => {
    setUser(null);
    setProfile(null);
    localStorage.removeItem('asset_predictor_user');
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-[#141414] border border-[#222] rounded-2xl p-8 shadow-2xl"
        >
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center mb-4 border border-orange-500/20">
              <BarChart3 className="w-8 h-8 text-orange-500" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Asset Predictor</h1>
            <p className="text-gray-500 text-sm mt-1">Accedi per votare gli asset di oggi</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5 ml-1">Utente</label>
              <input 
                name="username"
                type="text" 
                required
                className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 transition-colors"
                placeholder="Inserisci il tuo nome"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5 ml-1">Password</label>
              <input 
                name="password"
                type="password" 
                required
                className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 transition-colors"
                placeholder="••••••••"
              />
            </div>
            {loginError && (
              <div className="flex items-center gap-2 text-red-500 text-sm bg-red-500/10 p-3 rounded-lg border border-red-500/20">
                <AlertCircle className="w-4 h-4" />
                {loginError}
              </div>
            )}
            <button 
              type="submit"
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-orange-500/20"
            >
              Entra
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#222]">
            <p className="text-center text-xs text-gray-600">
              Solo i membri autorizzati possono accedere.
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-orange-500/30">
      {/* Sidebar / Nav */}
      <nav className="fixed top-0 left-0 right-0 h-16 bg-[#141414]/80 backdrop-blur-xl border-b border-[#222] z-50 px-4 md:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight hidden sm:block">Asset Predictor</span>
        </div>

        <div className="flex items-center gap-2 bg-[#1a1a1a] p-1 rounded-xl border border-[#333]">
          <button 
            onClick={() => setView('dashboard')}
            className={cn(
              "flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
              view === 'dashboard' ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20" : "text-gray-400 hover:text-white"
            )}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span className="hidden xs:block">Vota</span>
          </button>
          <button 
            onClick={() => setView('archive')}
            className={cn(
              "flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
              view === 'archive' ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20" : "text-gray-400 hover:text-white"
            )}
          >
            <History className="w-4 h-4" />
            <span className="hidden xs:block">Archivio</span>
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#1a1a1a] border border-[#333] rounded-xl">
            <UserIcon className="w-4 h-4 text-orange-500" />
            <span className="text-sm font-medium">{profile.username}</span>
          </div>
          <button 
            onClick={handleLogout}
            className="p-2 text-gray-400 hover:text-red-500 transition-colors"
            title="Esci"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </nav>

      <main className="pt-24 pb-12 px-4 md:px-8 max-w-6xl mx-auto">
        <AnimatePresence mode="wait">
          {view === 'dashboard' ? (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-8"
            >
              <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight">Previsioni di Oggi</h2>
                  <p className="text-gray-500 flex items-center gap-2 mt-1">
                    <Calendar className="w-4 h-4" />
                    {format(new Date(), 'EEEE, d MMMM yyyy')}
                  </p>
                </div>
                <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl px-4 py-2 text-sm text-orange-500 font-medium">
                  {Object.keys(myTodayPredictions).length} / {ASSETS.length} Asset Votati
                </div>
              </header>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ASSETS.map((asset) => {
                  const myVote = myTodayPredictions[asset.id];
                  return (
                    <motion.div 
                      key={asset.id}
                      layout
                      className={cn(
                        "bg-[#141414] border rounded-2xl p-5 transition-all",
                        myVote ? "border-orange-500/30 opacity-75" : "border-[#222] hover:border-[#333]"
                      )}
                    >
                      <div className="flex justify-between items-start mb-6">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1 block">
                            {asset.category}
                          </span>
                          <h3 className="text-lg font-bold">{asset.name}</h3>
                          <p className="text-xs font-mono text-gray-400">{asset.symbol}</p>
                        </div>
                        {myVote && (
                          <div className={cn(
                            "px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider",
                            myVote === 'up' ? "bg-green-500/20 text-green-500" :
                            myVote === 'down' ? "bg-red-500/20 text-red-500" :
                            "bg-gray-500/20 text-gray-500"
                          )}>
                            Votato
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button 
                          disabled={!!myVote}
                          onClick={() => handleVote(asset.id, 'up')}
                          className={cn(
                            "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all",
                            myVote === 'up' ? "bg-green-500 border-green-500 text-white" : 
                            "bg-[#1a1a1a] border-[#333] text-gray-400 hover:border-green-500/50 hover:text-green-500 disabled:opacity-50 disabled:hover:border-[#333] disabled:hover:text-gray-400"
                          )}
                        >
                          <TrendingUp className="w-5 h-5" />
                          <span className="text-[10px] font-bold uppercase">Up</span>
                        </button>
                        <button 
                          disabled={!!myVote}
                          onClick={() => handleVote(asset.id, 'neutral')}
                          className={cn(
                            "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all",
                            myVote === 'neutral' ? "bg-gray-500 border-gray-500 text-white" : 
                            "bg-[#1a1a1a] border-[#333] text-gray-400 hover:border-gray-500/50 hover:text-gray-300 disabled:opacity-50 disabled:hover:border-[#333] disabled:hover:text-gray-400"
                          )}
                        >
                          <Minus className="w-5 h-5" />
                          <span className="text-[10px] font-bold uppercase">Flat</span>
                        </button>
                        <button 
                          disabled={!!myVote}
                          onClick={() => handleVote(asset.id, 'down')}
                          className={cn(
                            "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all",
                            myVote === 'down' ? "bg-red-500 border-red-500 text-white" : 
                            "bg-[#1a1a1a] border-[#333] text-gray-400 hover:border-red-500/50 hover:text-red-500 disabled:opacity-50 disabled:hover:border-[#333] disabled:hover:text-gray-400"
                          )}
                        >
                          <TrendingDown className="w-5 h-5" />
                          <span className="text-[10px] font-bold uppercase">Down</span>
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="archive"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <header>
                <h2 className="text-3xl font-bold tracking-tight">Archivio Storico</h2>
                <p className="text-gray-500 mt-1">Tutte le previsioni effettuate dai membri</p>
              </header>

              <div className="bg-[#141414] border border-[#222] rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#1a1a1a] border-b border-[#222]">
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">Data</th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">Membro</th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500">Asset</th>
                        <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-500 text-center">Voto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#222]">
                      {predictions.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-6 py-12 text-center text-gray-600">
                            Nessuna previsione trovata nell'archivio.
                          </td>
                        </tr>
                      ) : (
                        predictions.map((p) => {
                          const asset = ASSETS.find(a => a.id === p.assetId);
                          return (
                            <tr key={p.id} className="hover:bg-[#1a1a1a]/50 transition-colors">
                              <td className="px-6 py-4 text-sm font-mono text-gray-400">{p.date}</td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <div className="w-6 h-6 bg-orange-500/20 rounded flex items-center justify-center">
                                    <UserIcon className="w-3 h-3 text-orange-500" />
                                  </div>
                                  <span className="text-sm font-medium">{p.username}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex flex-col">
                                  <span className="text-sm font-bold">{asset?.name || p.assetId}</span>
                                  <span className="text-[10px] font-mono text-gray-500">{asset?.symbol}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex justify-center">
                                  <div className={cn(
                                    "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                                    p.prediction === 'up' ? "bg-green-500/10 text-green-500 border border-green-500/20" :
                                    p.prediction === 'down' ? "bg-red-500/10 text-red-500 border border-red-500/20" :
                                    "bg-gray-500/10 text-gray-400 border border-gray-500/20"
                                  )}>
                                    {p.prediction === 'up' ? <TrendingUp className="w-3 h-3" /> :
                                     p.prediction === 'down' ? <TrendingDown className="w-3 h-3" /> :
                                     <Minus className="w-3 h-3" />}
                                    {p.prediction}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer / Status */}
      <footer className="fixed bottom-0 left-0 right-0 h-10 bg-[#0a0a0a] border-t border-[#222] px-4 flex items-center justify-between text-[10px] text-gray-600 uppercase tracking-widest">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
            System Live
          </span>
          <span className="hidden sm:block">Database: {db.app.options.projectId}</span>
        </div>
        <div>
          © 2026 Asset Predictor
        </div>
      </footer>
    </div>
  );
}
