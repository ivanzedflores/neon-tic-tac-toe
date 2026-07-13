import { useState, useMemo, useEffect } from 'react';
import { Search, Zap, Crown, Award } from 'lucide-react';
import { ThemeConfig, LeaderboardItem, GameStats } from '../types';
import { playSound } from '../lib/audio';
import { getCloudLeaderboard } from '../lib/firebase';

interface RankTabProps {
  theme: ThemeConfig;
  soundEnabled: boolean;
  userStats: GameStats;
  userXName: string;
}

export default function RankTab({ theme, soundEnabled, userStats, userXName }: RankTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [dbRankings, setDbRankings] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load real-time standings from the cloud
  useEffect(() => {
    let active = true;
    async function loadLeaderboard() {
      try {
        const cloudData = await getCloudLeaderboard();
        if (active) {
          setDbRankings(cloudData);
          setIsLoading(false);
        }
      } catch (error) {
        console.error("Error loading cloud leaderboard:", error);
        if (active) setIsLoading(false);
      }
    }
    loadLeaderboard();
    return () => { active = false; };
  }, [userStats]);

  // Dynamic ranking integration for the user
  const leaderboardData = useMemo(() => {
    // Map entries from Firestore
    const mapped = dbRankings.map((item): LeaderboardItem => ({
      rank: 1, // calculated below
      name: item.name || 'Lead_Strategist',
      winRate: item.winRate || 0,
      wins: item.wins || 0,
      games: item.games || 0,
      streak: item.streak || 0,
      isUser: (item.name || '').toLowerCase() === userXName.toLowerCase()
    }));

    const userInDb = mapped.some(item => item.isUser);
    const combined = [...mapped];

    // If local user has games played but is not yet reflected in Firestore query state, add them
    if (!userInDb && userStats.gamesPlayed > 0) {
      combined.push({
        rank: 1,
        name: userXName || 'Lead_Strategist',
        winRate: userStats.gamesPlayed > 0 ? Math.round((userStats.winsX / userStats.gamesPlayed) * 100) : 0,
        wins: userStats.winsX,
        games: userStats.gamesPlayed,
        streak: userStats.currentStreak,
        isUser: true
      });
    }

    // Sort by wins desc, then winRate desc
    combined.sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.winRate - a.winRate;
    });

    // Re-assign rank numbers based on sorting index
    return combined.map((item, idx) => ({
      ...item,
      rank: idx + 1
    }));
  }, [dbRankings, userStats, userXName]);

  // Filter rankings based on search
  const filteredData = useMemo(() => {
    return leaderboardData.filter(item => 
      item.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [leaderboardData, searchQuery]);

  // Best statistics
  const userRankPosition = useMemo(() => {
    const found = leaderboardData.find(item => item.isUser);
    return found ? found.rank : 1;
  }, [leaderboardData]);

  const userWinRatePercent = useMemo(() => {
    const found = leaderboardData.find(item => item.isUser);
    return found ? found.winRate : 0;
  }, [leaderboardData]);

  return (
    <div 
      id="rank-tab-container"
      className="max-w-xl mx-auto flex flex-col gap-5 pt-4 pb-24 px-4 min-h-[80vh]"
    >
      {/* Leaderboard Card Container */}
      <div 
        id="leaderboard-card-box"
        className="rounded-2xl border flex flex-col overflow-hidden"
        style={{ 
          backgroundColor: theme.bgMedium,
          borderColor: 'rgba(255,255,255,0.05)',
          boxShadow: `0 10px 30px rgba(0,0,0,0.3)`
        }}
      >
        {/* Header and Search */}
        <div className="p-4 border-b flex flex-col gap-3" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
          <div>
            <h2 className="text-sm font-mono font-bold uppercase tracking-widest text-gray-100">
              EXECUTIVE LEADERBOARD
            </h2>
            <p className="text-[10px] font-mono text-gray-500 uppercase tracking-wider mt-0.5">
              Real-time user ranking cycles
            </p>
          </div>

          {/* Search bar */}
          <div className="relative">
            <input
              id="leaderboard-search"
              type="text"
              placeholder="SEARCH EXECUTIVE ALIASES..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={() => playSound('hover', soundEnabled)}
              className="w-full bg-black/45 border border-white/5 hover:border-white/15 px-9 py-2.5 rounded-xl font-mono text-xs tracking-wider outline-none text-gray-100 placeholder-gray-600 transition-all duration-300"
              style={{
                borderColor: searchQuery ? theme.colorX + '40' : undefined
              }}
            />
            <Search size={14} className="absolute left-3 top-3.5 text-gray-600" />
            {searchQuery && (
              <button
                id="clear-search-btn"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-3 text-xs font-mono font-bold text-gray-500 hover:text-white"
              >
                ESC
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Leaderboard Area */}
        <div className="flex flex-col overflow-y-auto max-h-[580px] divide-y divide-white/[0.02]">
          {isLoading ? (
            <div className="p-12 text-center flex flex-col items-center justify-center gap-2 font-mono">
              <span className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: theme.colorX, borderTopColor: 'transparent' }} />
              <span className="text-gray-500 text-[10px] uppercase tracking-widest mt-1">
                Updating Standings...
              </span>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center justify-center gap-2">
              <span className="text-gray-600 font-mono text-xs uppercase tracking-widest">
                No Listings Found
              </span>
              <span className="text-[10px] font-mono text-gray-700">
                Search query returned 0 matches
              </span>
            </div>
          ) : (
            filteredData.map((item) => {
              const isCurrentUser = item.isUser;
              
              return (
                <div
                  key={item.name}
                  id={`leaderboard-row-${item.rank}`}
                  className={`flex items-center justify-between p-3.5 px-4 font-mono transition-all duration-300 ${
                    isCurrentUser 
                      ? 'bg-white/[0.02] border-y relative overflow-hidden' 
                      : 'hover:bg-white/[0.01]'
                  }`}
                  style={{ borderColor: isCurrentUser ? theme.colorX + '15' : undefined }}
                >
                  {/* Highlight bar for user */}
                  {isCurrentUser && (
                    <div className="absolute left-0 top-0 bottom-0 w-1" style={{ backgroundColor: theme.colorX }} />
                  )}

                  <div className="flex items-center gap-3">
                    {/* Position */}
                    <div className="w-6 flex items-center justify-center">
                      {item.rank === 1 ? (
                        <Crown size={15} className="text-yellow-400 filter drop-shadow-[0_0_4px_rgba(250,204,21,0.5)]" />
                      ) : item.rank === 2 ? (
                        <Award size={15} className="text-slate-300" />
                      ) : item.rank === 3 ? (
                        <Award size={15} className="text-amber-600" />
                      ) : (
                        <span className="text-xs font-bold text-gray-600">{item.rank}</span>
                      )}
                    </div>

                    {/* Hacker Details */}
                    <div className="flex flex-col text-left">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs font-bold ${
                          isCurrentUser ? `${theme.textXClass} font-semibold ${theme.textGlowXClass}` : 'text-gray-200'
                        }`}>
                          {item.name}
                        </span>
                        {isCurrentUser && (
                          <span 
                            className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-white/5 border"
                            style={{ color: theme.colorX, borderColor: theme.colorX + '30' }}
                          >
                            YOU
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] text-gray-600 font-medium">
                        STREAK: {item.streak} wins
                      </span>
                    </div>
                  </div>

                  {/* Telemetry/Stats on right */}
                  <div className="flex items-center gap-6">
                    {/* Wins count */}
                    <div className="flex flex-col items-end">
                      <span className="text-xs font-bold text-gray-300">
                        {item.wins} <span className="text-[9px] text-gray-600 font-medium">W</span>
                      </span>
                      <span className="text-[9px] text-gray-600">
                        {item.games} TOTAL
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
