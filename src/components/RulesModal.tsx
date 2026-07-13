import { X, Cpu, Swords, Zap } from 'lucide-react';
import { ThemeConfig } from '../types';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeConfig;
}

export default function RulesModal({ isOpen, onClose, theme }: RulesModalProps) {
  if (!isOpen) return null;

  return (
    <div 
      id="rules-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-black/60 transition-all duration-300"
      onClick={onClose}
    >
      <div 
        id="rules-modal-card"
        className="w-full max-w-md rounded-2xl border p-6 relative flex flex-col gap-5 shadow-[0_0_30px_rgba(0,0,0,0.5)] transition-all duration-300"
        style={{ 
          backgroundColor: theme.bgMedium,
          borderColor: theme.colorX + '30',
          boxShadow: `0 0 25px ${theme.colorX}15`
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
          <h2 className={`text-lg font-bold font-mono uppercase tracking-wider ${theme.textGlowXClass} ${theme.textXClass}`}>
            Rules of Engagement
          </h2>
          <button 
            id="close-rules-btn"
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Core Rules List */}
        <div className="flex flex-col gap-4 text-sm leading-relaxed text-gray-300">
          <div className="flex gap-3 items-start">
            <div className={`p-2 rounded-lg bg-white/5 mt-0.5 ${theme.textXClass}`}>
              <Swords size={16} />
            </div>
            <div>
              <h4 className="font-mono font-bold text-gray-100 uppercase text-xs tracking-wider mb-1">
                Grid Synchronization
              </h4>
              <p className="text-xs text-gray-400">
                Two competitors input their coordinates on a 3x3 digital core. First player is mark <span className={`font-bold ${theme.textXClass}`}>X</span>, second competitor is mark <span className={`font-bold ${theme.textOClass}`}>O</span>.
              </p>
            </div>
          </div>

          <div className="flex gap-3 items-start">
            <div className={`p-2 rounded-lg bg-white/5 mt-0.5 ${theme.textOClass}`}>
              <Zap size={16} />
            </div>
            <div>
              <h4 className="font-mono font-bold text-gray-100 uppercase text-xs tracking-wider mb-1">
                Main Objective
              </h4>
              <p className="text-xs text-gray-400">
                Align 3 matching markers in a horizontal, vertical, or diagonal array to lock the board sector and score a victory.
              </p>
            </div>
          </div>

          <div className="flex gap-3 items-start">
            <div className={`p-2 rounded-lg bg-white/5 mt-0.5 text-purple-400`}>
              <Cpu size={16} />
            </div>
            <div>
              <h4 className="font-mono font-bold text-gray-100 uppercase text-xs tracking-wider mb-1">
                AI Strategic Core
              </h4>
              <p className="text-xs text-gray-400">
                Engage the AI training protocol. While <span className="text-emerald-400 font-semibold">Easy</span> or <span className="text-amber-400 font-semibold">Medium</span> modes may let you penetrate defenses, <span className="text-rose-400 font-semibold font-mono">Impossible Mode</span> deploys a recursive minimax network designed to block all winning routes!
              </p>
            </div>
          </div>
        </div>

        {/* Lore text block */}
        <div className="bg-black/30 p-4 rounded-xl border border-white/5 mt-2">
          <h4 className="text-xs font-mono font-bold text-gray-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
            System Status: Operational
          </h4>
          <p className="text-[11px] font-mono leading-relaxed text-gray-500">
            Players globally are utilizing the Executive Grid to sync tactical decisions. Your current local instance is secure and fully isolated. Keep your focus, make strategic alignments, and claim top ranking.
          </p>
        </div>

        {/* Start button */}
        <button
          id="close-rules-confirm-btn"
          onClick={onClose}
          className={`w-full py-3 rounded-xl font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 text-white ${theme.bgXClass}`}
          style={{
            backgroundColor: theme.colorX,
            boxShadow: `0 0 15px ${theme.colorX}50`,
            textShadow: '0 0 2px rgba(255,255,255,0.5)'
          }}
        >
          Acknowledge & Close
        </button>
      </div>
    </div>
  );
}
