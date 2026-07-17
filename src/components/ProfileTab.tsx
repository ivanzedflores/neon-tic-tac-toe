import { useState, useEffect, useMemo } from 'react';
import { User, Shield, Terminal, Zap, Flame, Award, Gamepad, Calendar, Clock, RotateCcw } from 'lucide-react';
import { ThemeConfig, GameStats, MatchHistoryItem } from '../types';
import { playSound } from '../lib/audio';
import { getCloudMatches } from '../lib/firebase';

interface ProfileTabProps {
  theme: ThemeConfig;
  soundEnabled: boolean;
  userStats: GameStats;
  userXName: string;
  setUserXName: (name: string) => void;
  history: MatchHistoryItem[];
  onClearHistory: () => void;
}

// Custom cyberpunk character avatars
const AVATARS = [
  { id: 'strategist', name: 'CHIEF_STRATEGIST', icon: Terminal, color: 'text-indigo-400' },
  { id: 'director', name: 'SYSTEM_DIRECTOR', icon: Shield, color: 'text-emerald-400' },
  { id: 'analyst', name: 'MARKET_ANALYST', icon: Flame, color: 'text-amber-400' },
  { id: 'engineer', name: 'QUANTUM_ENGINEER', icon: User, color: 'text-sky-400' },
];

export default function ProfileTab({
  theme,
  soundEnabled,
  userStats,
  userXName,
  setUserXName,
  history,
  onClearHistory,
}: ProfileTabProps) {
  const [activeAvatarIdx, setActiveAvatarIdx] = useState(0);
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(userXName);
  const [cloudHistory, setCloudHistory] = useState<MatchHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load real-time logs from cloud
  useEffect(() => {
    let active = true;
    async function fetchMatches() {
      try {
        const matches = await getCloudMatches();
        if (active) {
          const formatted: MatchHistoryItem[] = matches.map((m: any) => ({
            id: m.id || Math.random().toString(),
            playerX: m.playerX || 'Lead_Strategist',
            playerO: m.playerO || 'Chief_Director',
            winner: m.winner,
            scoreX: m.scoreX || 0,
            scoreO: m.scoreO || 0,
            date: m.date ? new Date(m.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '',
            durationSecs: m.durationSecs || 0,
            turnsCount: m.turnsCount || 0,
            mode: m.mode || 'AI',
            difficulty: m.difficulty
          }));
          setCloudHistory(formatted);
          setIsLoading(false);
        }
      } catch (error) {
        console.error("Error fetching cloud matches:", error);
        if (active) setIsLoading(false);
      }
    }
    fetchMatches();
    return () => { active = false; };
  }, [history]); // Reload when local history additions happen

  const handleAvatarClick = (idx: number) => {
    setActiveAvatarIdx(idx);
    playSound('click', soundEnabled);
  };

  const handleSaveName = () => {
    const trimmed = tempName.trim();
    if (trimmed) {
      setUserXName(trimmed);
      setIsEditingName(false);
      playSound('click', soundEnabled);
    }
  };

  const activeAvatar = AVATARS[activeAvatarIdx];
  const AvatarIcon = activeAvatar.icon;

  const localHistory = history;
  const shouldShowCloudNotice = cloudHistory.length > 0 && localHistory.length === 0;

  const getUserOutcome = (item: MatchHistoryItem) => {
    const isPlayerX = item.playerX === userXName;
    const isPlayerO = item.playerO === userXName;

    if (!isPlayerX && !isPlayerO) return 'UNKNOWN';
    if (item.winner === 'DRAW') return 'TIE';
    if ((item.winner === 'X' && isPlayerX) || (item.winner === 'O' && isPlayerO)) {
      return 'WIN';
    }
    return 'LOSS';
  };

  const totalMatches = userStats.gamesPlayed;
  const totalWins = userStats.winsX;
  const totalLosses = userStats.winsO;
  const totalTies = userStats.draws;
  const totalWinRate = totalMatches > 0 ? Math.round((userStats.winsX / totalMatches) * 100) : 0;

  const modeStats = useMemo(() => {
    const stats = {
      PVP: { games: 0, wins: 0, ties: 0, losses: 0 },
      ONLINE: { games: 0, wins: 0, ties: 0, losses: 0 },
      AI: { games: 0, wins: 0, ties: 0, losses: 0 },
    } as const;

    localHistory.forEach((item) => {
      const result = getUserOutcome(item);
      if (result === 'UNKNOWN') return;
      const bucket = stats[item.mode];
      bucket.games += 1;
      if (result === 'WIN') bucket.wins += 1;
      if (result === 'TIE') bucket.ties += 1;
      if (result === 'LOSS') bucket.losses += 1;
    });

    return stats;
  }, [localHistory, userXName]);

  const formatWinRate = (wins: number, games: number) => games > 0 ? Math.round((wins / games) * 100) : 0;

  const averageTurns = userStats.totalTurns > 0 
    ? (userStats.totalTurns / userStats.gamesPlayed).toFixed(1) 
    : '0';

  return (
    <div 
      id="profile-tab-container"
      className="max-w-4xl mx-auto flex flex-col md:grid md:grid-cols-12 gap-6 pt-4 pb-24 px-4 min-h-[80vh] items-start"
    >
      {/* Left Column: Identity and Bento stats (Span 7 out of 12) */}
      <div className="flex flex-col gap-5 w-full md:col-span-7">
        {/* Profile Header Card */}
        <div 
          id="profile-identity-card"
          className="rounded-2xl border p-5 flex flex-col gap-4 relative overflow-hidden"
          style={{ 
            backgroundColor: theme.bgMedium,
            borderColor: 'rgba(255,255,255,0.05)',
            boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
          }}
        >
          {/* Subtle grid accent background */}
          <div className="absolute inset-0 grid-overlay opacity-15 pointer-events-none" />

          <div className="flex items-center gap-4 relative z-10">
            {/* Avatar frame */}
            <div 
              className="w-16 h-16 rounded-2xl border flex items-center justify-center relative overflow-hidden bg-black/40"
              style={{ borderColor: theme.colorX + '30' }}
            >
              <AvatarIcon size={32} className={activeAvatar.color} />
              <div className="absolute bottom-0 inset-x-0 bg-black/60 text-[8px] font-mono text-center text-gray-500 py-0.5 uppercase tracking-wider">
                {activeAvatar.id}
              </div>
            </div>

            {/* User details */}
            <div className="flex-1 flex flex-col gap-1.5">
              {isEditingName ? (
                <div className="flex items-center gap-2">
                  <input
                    id="username-edit-input"
                    type="text"
                    maxLength={15}
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    className="bg-black/45 border px-2 py-1 rounded-lg font-mono text-xs text-white outline-none w-32"
                    style={{ borderColor: theme.colorX + '50' }}
                  />
                  <button
                    id="save-username-btn"
                    onClick={handleSaveName}
                    className="px-2 py-1 text-white font-mono font-bold text-[10px] rounded hover:opacity-90"
                    style={{ backgroundColor: theme.colorX }}
                  >
                    SAVE
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className={`text-md font-mono font-bold text-gray-100 ${theme.textGlowXClass}`}>
                    {userXName}
                  </span>
                  <button
                    id="edit-username-btn"
                    onClick={() => {
                      setTempName(userXName);
                      setIsEditingName(true);
                      playSound('click', soundEnabled);
                    }}
                    className="text-[9px] font-mono text-gray-500 hover:text-white uppercase tracking-wider bg-white/5 px-2 py-0.5 rounded border border-white/5"
                  >
                    Edit
                  </button>
                </div>
              )}
              <span className="text-[9px] font-mono text-gray-500 uppercase tracking-widest flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                AUTHENTICATED SYSTEM DELEGATE
              </span>
            </div>
          </div>

          {/* Avatar customizer row */}
          <div className="flex flex-col gap-2 relative z-10 border-t pt-3 border-white/5">
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-widest">
              Select Holographic Avatar
            </span>
            <div className="flex gap-2">
              {AVATARS.map((av, idx) => {
                const Icon = av.icon;
                const isSelected = activeAvatarIdx === idx;
                return (
                  <button
                    key={av.id}
                    id={`avatar-option-${av.id}`}
                    onClick={() => handleAvatarClick(idx)}
                    className="p-2.5 rounded-xl border flex items-center justify-center transition-all duration-300 hover:bg-white/5 relative bg-black/25"
                    style={{
                      borderColor: isSelected ? theme.colorX : 'rgba(255,255,255,0.04)',
                      boxShadow: isSelected ? `0 0 10px ${theme.colorX}20` : 'none',
                    }}
                  >
                    <Icon size={16} className={av.color} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bento Stats Grid */}
        <div id="stats-bento-grid" className="grid grid-cols-2 gap-3 w-full">
          {/* Game matches played */}
          <div 
            className="bg-black/15 border border-white/5 p-4 rounded-2xl flex flex-col gap-1 hover:border-white/10 transition-colors"
            style={{ backgroundColor: theme.bgMedium }}
          >
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider flex items-center gap-1">
              <Gamepad size={12} className={theme.textXClass} />
              Matches Played
            </span>
            <span className="text-2xl font-mono font-bold text-gray-200">
              {totalMatches}
            </span>
          </div>

          {/* Win Rate */}
          <div 
            className="bg-black/15 border border-white/5 p-4 rounded-2xl flex flex-col gap-1 hover:border-white/10 transition-colors"
            style={{ backgroundColor: theme.bgMedium }}
          >
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider flex items-center gap-1">
              <Award size={12} className={theme.textOClass} />
              Win Ratio
            </span>
            <span className="text-2xl font-mono font-bold text-gray-200">
              {totalWinRate}%
            </span>
          </div>

          {/* Win count */}
          <div 
            className="bg-black/15 border border-white/5 p-3 rounded-2xl flex flex-col gap-0.5 hover:border-white/10 transition-colors"
            style={{ backgroundColor: theme.bgMedium }}
          >
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">
              Total Victories (Wins)
            </span>
            <span className={`text-lg font-mono font-bold ${theme.textXClass}`}>
              {totalWins}
            </span>
          </div>

          {/* Losses */}
          <div 
            className="bg-black/15 border border-white/5 p-3 rounded-2xl flex flex-col gap-0.5 hover:border-white/10 transition-colors"
            style={{ backgroundColor: theme.bgMedium }}
          >
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">
              Defeats (Losses)
            </span>
            <span className="text-lg font-mono font-bold text-red-500">
              {totalLosses}
            </span>
          </div>

          {/* Current / Max Streak */}
          <div 
            className="bg-black/15 border border-white/5 p-3 rounded-2xl flex flex-col gap-0.5 hover:border-white/10 transition-colors col-span-2"
            style={{ backgroundColor: theme.bgMedium }}
          >
            <div className="flex justify-between items-center">
              <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider flex items-center gap-1">
                <Zap size={11} className="text-yellow-400" />
                Node Streak Cycles
              </span>
              <span className="text-[9px] font-mono text-gray-600">
                CURRENT: {userStats.currentStreak}
              </span>
            </div>
            <span className="text-md font-mono font-bold text-yellow-400">
              MAX COMPATIBILITY: {userStats.maxStreak} wins
            </span>
          </div>

          {/* Match Mode Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full col-span-2">
            {[
              { label: 'Local PVP', stats: modeStats.PVP },
              { label: 'Online PVP', stats: modeStats.ONLINE },
              { label: 'AI Matches', stats: modeStats.AI },
            ].map((mode) => (
              <div
                key={mode.label}
                className="bg-black/15 border border-white/5 p-4 rounded-2xl flex flex-col gap-2 hover:border-white/10 transition-colors"
                style={{ backgroundColor: theme.bgMedium }}
              >
                <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider flex items-center gap-1">
                  <Gamepad size={12} className={theme.textXClass} />
                  {mode.label}
                </span>
                <span className="text-2xl font-mono font-bold text-gray-200">
                  {mode.stats.games}
                </span>
                <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider">
                  Win Rate {formatWinRate(mode.stats.wins, mode.stats.games)}%
                </span>
                <div className="flex items-center justify-between text-[10px] font-mono text-gray-500">
                  <span>Wins {mode.stats.wins}</span>
                  <span>Ties {mode.stats.ties}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: Match History Log Card (Span 5 out of 12) */}
      <div 
        id="match-history-card-box"
        className="rounded-2xl border flex flex-col overflow-hidden w-full md:col-span-5 h-full"
        style={{ 
          backgroundColor: theme.bgMedium,
          borderColor: 'rgba(255,255,255,0.05)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
        }}
      >
        <div className="p-4 border-b flex justify-between items-center" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
          <div>
            <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-gray-100">
              Executive Match History
            </h3>
            <p className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mt-0.5">
              Logs of past tactical matches
            </p>
          </div>
          {localHistory.length > 0 && (
            <button
              id="clear-logs-btn"
              onClick={() => {
                if (confirm("CONFIRM DATABASE HISTORY PURGE?")) {
                  onClearHistory();
                  setCloudHistory([]);
                  playSound('lose', soundEnabled);
                }
              }}
              className="text-[9px] font-mono text-red-400 border border-red-500/10 hover:border-red-500/30 hover:bg-red-950/20 px-2 py-1 rounded transition-all duration-300 flex items-center gap-1"
            >
              <RotateCcw size={10} />
              FLUSH
            </button>
          )}
        </div>

        {/* History List - Height Maximized to fit side-by-side layout perfectly */}
        <div className="flex flex-col divide-y divide-white/[0.02] max-h-[460px] overflow-y-auto">
          {isLoading ? (
            <div className="p-8 text-center flex flex-col items-center justify-center gap-1.5 font-mono">
              <span className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: theme.colorX, borderTopColor: 'transparent' }} />
              <span className="text-gray-500 text-[10px] uppercase tracking-widest mt-1">
                Reading Cloud Databases...
              </span>
            </div>
          ) : localHistory.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center justify-center gap-1">
              <span className="text-gray-600 font-mono text-xs uppercase tracking-widest">
                No past runs found
              </span>
              <span className="text-[9px] font-mono text-gray-700">
                Execute matches to compile telemetry data
              </span>
            </div>
          ) : (
            localHistory.map((game) => {
              const userWonX = game.winner === 'X';
              const userLostO = game.winner === 'O';
              
              return (
                <div 
                  key={game.id}
                  id={`history-row-${game.id}`}
                  className="p-3.5 flex items-center justify-between font-mono hover:bg-white/[0.01] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {/* Status Dot icon */}
                    <div className="flex items-center">
                      {userWonX ? (
                        <div className={`w-2 h-2 rounded-full ${theme.bgXClass} shadow-[0_0_6px_${theme.colorX}]`} />
                      ) : userLostO ? (
                        <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.7)]" />
                      ) : (
                        <div className="w-2 h-2 rounded-full bg-purple-400 shadow-[0_0_6px_rgba(192,132,252,0.7)]" />
                      )}
                    </div>

                    {/* Combat Details */}
                    <div className="flex flex-col text-left">
                      <span className="text-xs font-bold text-gray-200">
                        vs {game.playerO}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[9px] text-gray-600 font-medium">
                        <span className="uppercase">{game.mode}</span>
                        {game.difficulty && <span>[{game.difficulty}]</span>}
                        <span>•</span>
                        <span>{game.turnsCount} turns</span>
                      </div>
                    </div>
                  </div>

                  {/* Outcome and duration */}
                  <div className="flex flex-col items-end">
                    <span className={`text-xs font-bold ${
                      userWonX ? theme.textXClass : userLostO ? 'text-red-400' : 'text-purple-400'
                    }`}>
                      {userWonX ? 'VICTORY' : userLostO ? 'DEFEAT' : 'TIE'}
                    </span>
                    <span className="text-[9px] text-gray-600 flex items-center gap-1 mt-0.5">
                      <Clock size={10} />
                      {game.durationSecs}s
                    </span>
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
