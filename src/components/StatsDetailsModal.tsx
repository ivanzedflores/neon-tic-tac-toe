import { X, Clock, Eye, ShieldCheck, Zap, Activity, Grid3X3 } from 'lucide-react';
import { ThemeConfig } from '../types';

interface StatsDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeConfig;
  winner: 'X' | 'O' | 'DRAW';
  turnsCount: number;
  durationSecs: number;
  boardState: ('X' | 'O' | null)[];
  playerXName: string;
  playerOName: string;
}

export default function StatsDetailsModal({
  isOpen,
  onClose,
  theme,
  winner,
  turnsCount,
  durationSecs,
  boardState,
  playerXName,
  playerOName,
}: StatsDetailsModalProps) {
  if (!isOpen) return null;

  // Derive metrics
  const xCount = boardState.filter(c => c === 'X').length;
  const oCount = boardState.filter(c => c === 'O').length;
  const boardDensity = Math.round((turnsCount / 9) * 100);
  
  // Strategy rating helper
  const getStrategyRating = () => {
    if (winner === 'DRAW') return 'Tactical Standpoint';
    if (winner === 'X') {
      if (turnsCount <= 5) return 'Blitz Dominator';
      if (turnsCount >= 8) return 'Endurance Master';
      return 'Surgical Exploiter';
    } else {
      if (turnsCount <= 6) return 'Counter Exploiter';
      return 'Adaptive Defender';
    }
  };

  const avgTimePerTurn = turnsCount > 0 ? (durationSecs / turnsCount).toFixed(1) : '0';

  return (
    <div 
      id="stats-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-black/65 transition-all duration-300"
      onClick={onClose}
    >
      <div 
        id="stats-modal-card"
        className="w-full max-w-sm rounded-2xl border p-6 relative flex flex-col gap-5 shadow-[0_0_30px_rgba(0,0,0,0.6)] transition-all duration-300"
        style={{ 
          backgroundColor: theme.bgMedium,
          borderColor: theme.colorX + '30',
          boxShadow: `0 0 25px ${theme.colorX}15`
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
          <h2 className={`text-md font-bold font-mono uppercase tracking-wider ${theme.textGlowXClass} ${theme.textXClass} flex items-center gap-2`}>
            <Activity size={16} />
            Telemetry Logs
          </h2>
          <button 
            id="close-stats-btn"
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Strategy Badge */}
        <div className="flex flex-col items-center py-2 bg-black/30 rounded-xl border border-white/5 gap-1">
          <span className="text-[10px] font-mono uppercase tracking-widest text-gray-500">
            STRATEGIC EVALUATION
          </span>
          <span className={`text-sm font-mono font-bold uppercase tracking-wider ${
            winner === 'X' ? theme.textXClass : winner === 'O' ? theme.textOClass : 'text-purple-400'
          }`}>
            {getStrategyRating()}
          </span>
        </div>

        {/* Telemetry Bento Layout */}
        <div className="grid grid-cols-2 gap-3">
          {/* Box 1: Turn count */}
          <div className="bg-black/20 p-3 rounded-xl border border-white/5 flex flex-col gap-1">
            <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <Zap size={11} className={theme.textXClass} />
              Cycles (Turns)
            </span>
            <span className="text-xl font-mono font-bold text-gray-100">
              {turnsCount} <span className="text-xs text-gray-500 font-normal">moves</span>
            </span>
          </div>

          {/* Box 2: Time */}
          <div className="bg-black/20 p-3 rounded-xl border border-white/5 flex flex-col gap-1">
            <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <Clock size={11} className={theme.textOClass} />
              Duration
            </span>
            <span className="text-xl font-mono font-bold text-gray-100">
              {durationSecs}s
            </span>
          </div>

          {/* Box 3: Board Density */}
          <div className="bg-black/20 p-3 rounded-xl border border-white/5 flex flex-col gap-1">
            <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <Grid3X3 size={11} className="text-purple-400" />
              Grid Density
            </span>
            <span className="text-xl font-mono font-bold text-gray-100">
              {boardDensity}%
            </span>
          </div>

          {/* Box 4: Average Turn Time */}
          <div className="bg-black/20 p-3 rounded-xl border border-white/5 flex flex-col gap-1">
            <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <Eye size={11} className="text-green-400" />
              Tempo
            </span>
            <span className="text-xl font-mono font-bold text-gray-100">
              {avgTimePerTurn}s <span className="text-[10px] text-gray-500 font-normal">/ move</span>
            </span>
          </div>
        </div>

        {/* Node Distribution */}
        <div className="flex flex-col gap-2 bg-black/20 p-4 rounded-xl border border-white/5">
          <span className="text-[10px] font-mono text-gray-400 uppercase tracking-wider">
            Sector Node Distribution
          </span>
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-gray-300">
            <div className="flex-1 flex flex-col gap-1">
              <div className="flex justify-between">
                <span>{playerXName} (X)</span>
                <span className={theme.textXClass}>{xCount} nodes</span>
              </div>
              <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                <div className={`h-full ${theme.bgXClass}`} style={{ width: `${(xCount / 9) * 100}%` }} />
              </div>
            </div>
            <div className="flex-1 flex flex-col gap-1">
              <div className="flex justify-between">
                <span>{playerOName} (O)</span>
                <span className={theme.textOClass}>{oCount} nodes</span>
              </div>
              <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                <div className={`h-full ${theme.bgOClass}`} style={{ width: `${(oCount / 9) * 100}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Footer/Outcome Status */}
        <div className="flex items-center justify-center gap-2 mt-1">
          <ShieldCheck size={16} className={theme.textXClass} />
          <span className="text-xs font-mono text-gray-500 uppercase tracking-wider">
            TELEMETRY SIGNATURE: SECURE
          </span>
        </div>
      </div>
    </div>
  );
}
