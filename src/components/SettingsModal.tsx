import { X, Volume2, VolumeX, Trash2, Shield, Radio, Activity } from 'lucide-react';
import { ThemeConfig, UserSettings, AIDifficulty, ThemeId } from '../types';
import { playSound } from '../lib/audio';
import { THEMES } from '../lib/themes';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  updateSettings: (newSettings: Partial<UserSettings>) => void;
  theme: ThemeConfig;
  onResetData: () => void;
}

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  updateSettings,
  theme,
  onResetData,
}: SettingsModalProps) {
  if (!isOpen) return null;

  const handleToggleSound = () => {
    const nextVal = !settings.soundEnabled;
    updateSettings({ soundEnabled: nextVal });
    playSound('click', nextVal);
  };

  const handleToggleHum = () => {
    const nextVal = !settings.ambientHumEnabled;
    updateSettings({ ambientHumEnabled: nextVal });
    playSound('click', settings.soundEnabled);
  };

  const handleToggleGrid = () => {
    updateSettings({ gridLinesEnabled: !settings.gridLinesEnabled });
    playSound('click', settings.soundEnabled);
  };

  const handleToggleHaptic = () => {
    const nextVal = !settings.hapticFeedback;
    updateSettings({ hapticFeedback: nextVal });
    if (nextVal && navigator.vibrate) {
      navigator.vibrate(50);
    }
    playSound('click', settings.soundEnabled);
  };

  const handleSelectDifficulty = (diff: AIDifficulty) => {
    updateSettings({ aiDifficulty: diff });
    playSound('click', settings.soundEnabled);
  };

  const handleSelectTheme = (themeId: ThemeId) => {
    updateSettings({ activeTheme: themeId });
    playSound('click', settings.soundEnabled);
  };

  const confirmReset = () => {
    if (confirm("ARE YOU SURE YOU WANT TO FORMAT ALL GAME LOGS AND STATISTICS? THIS OPERATION IS IRREVERSIBLE.")) {
      onResetData();
      playSound('lose', settings.soundEnabled);
      alert("SYSTEM MEMORY FLUSHED.");
    }
  };

  return (
    <div 
      id="settings-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-black/60 transition-all duration-300"
      onClick={onClose}
    >
      <div 
        id="settings-modal-card"
        className="w-full max-w-md rounded-2xl border p-6 relative flex flex-col gap-6 shadow-[0_0_30px_rgba(0,0,0,0.5)] transition-all duration-300"
        style={{ 
          backgroundColor: theme.bgMedium,
          borderColor: theme.colorX + '30',
          boxShadow: `0 0 25px ${theme.colorX}15`
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
          <h2 className={`text-xl font-bold font-mono uppercase tracking-wider ${theme.textGlowXClass} ${theme.textXClass}`}>
            System Config
          </h2>
          <button 
            id="close-settings-btn"
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Audio Settings */}
        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold font-mono uppercase text-gray-400 tracking-widest">
            Audio Drivers
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <button
              id="setting-sound-fx-btn"
              onClick={handleToggleSound}
              className={`flex items-center justify-between p-3 rounded-xl border text-sm font-mono transition-all duration-300 ${
                settings.soundEnabled 
                  ? 'bg-white/5 text-white' 
                  : 'border-white/5 bg-transparent text-gray-500'
              }`}
              style={{ borderColor: settings.soundEnabled ? theme.colorX + '50' : 'rgba(255,255,255,0.05)' }}
            >
              <div className="flex items-center gap-2">
                {settings.soundEnabled ? <Volume2 size={16} className={theme.textXClass} /> : <VolumeX size={16} />}
                <span>SOUND FX</span>
              </div>
              <span className={`text-xs ${settings.soundEnabled ? theme.textXClass : 'text-gray-600'}`}>
                {settings.soundEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              id="setting-ambient-hum-btn"
              onClick={handleToggleHum}
              className={`flex items-center justify-between p-3 rounded-xl border text-sm font-mono transition-all duration-300 ${
                settings.ambientHumEnabled 
                  ? 'bg-white/5 text-white' 
                  : 'border-white/5 bg-transparent text-gray-500'
              }`}
              style={{ borderColor: settings.ambientHumEnabled ? theme.colorX + '50' : 'rgba(255,255,255,0.05)' }}
            >
              <div className="flex items-center gap-2">
                <Radio size={16} className={settings.ambientHumEnabled ? theme.textXClass : ''} />
                <span>AMBIENT HUM</span>
              </div>
              <span className={`text-xs ${settings.ambientHumEnabled ? theme.textXClass : 'text-gray-600'}`}>
                {settings.ambientHumEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>

        {/* AI Competency */}
        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold font-mono uppercase text-gray-400 tracking-widest">
            AI Core Competency
          </h3>
          <div className="grid grid-cols-3 gap-2 bg-black/30 p-1 rounded-xl">
            {(['EASY', 'MEDIUM', 'IMPOSSIBLE'] as AIDifficulty[]).map((diff) => {
              const isSelected = settings.aiDifficulty === diff;
              return (
                <button
                  key={diff}
                  id={`difficulty-${diff.toLowerCase()}-btn`}
                  onClick={() => handleSelectDifficulty(diff)}
                  className={`py-2 text-xs font-mono rounded-lg transition-all duration-300 ${
                    isSelected 
                      ? 'text-white shadow-sm' 
                      : 'text-gray-500 hover:text-gray-300'
                  }`}
                  style={{ 
                    backgroundColor: isSelected ? theme.bgLight : 'transparent',
                    boxShadow: isSelected ? `0 0 10px ${theme.colorX}15` : 'none',
                    color: isSelected ? theme.colorX : undefined
                  }}
                >
                  {diff}
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme Settings */}
        <div className="flex flex-col gap-4">
          <h3 className="text-xs font-semibold font-mono uppercase text-[#a1824a] tracking-wider">
            Theme Selection
          </h3>
          <div className="flex flex-wrap items-center justify-start gap-x-5 gap-y-4 pb-2">
            {(Object.keys(THEMES) as ThemeId[]).map((themeId) => {
              const item = THEMES[themeId];
              const isSelected = settings.activeTheme === themeId;
              
              // Custom gradient for preview circle matching the screenshot
              let previewGrad = '';
              let glowColor = '';
              if (themeId === 'BENTO_GRID') {
                previewGrad = 'linear-gradient(135deg, #3b82f6, #1e3a8a)';
                glowColor = 'rgba(59, 130, 246, 0.5)';
              } else if (themeId === 'GRID') {
                previewGrad = 'linear-gradient(135deg, #06b6d4, #f472b6)';
                glowColor = 'rgba(6, 182, 212, 0.5)';
              } else if (themeId === 'EMBER') {
                previewGrad = 'linear-gradient(135deg, #f59e0b, #d97706)';
                glowColor = 'rgba(245, 158, 11, 0.5)';
              } else if (themeId === 'FROST') {
                previewGrad = 'linear-gradient(135deg, #38bdf8, #1d4ed8)';
                glowColor = 'rgba(56, 189, 248, 0.5)';
              } else if (themeId === 'MOSS') {
                previewGrad = 'linear-gradient(135deg, #10b981, #fca5a5)';
                glowColor = 'rgba(16, 185, 129, 0.5)';
              } else if (themeId === 'QUARTZ') {
                previewGrad = 'linear-gradient(135deg, #dc2626, #ea580c)';
                glowColor = 'rgba(220, 38, 38, 0.6)';
              } else if (themeId === 'GRAPE') {
                previewGrad = 'linear-gradient(135deg, #a855f7, #34d399)';
                glowColor = 'rgba(168, 85, 247, 0.5)';
              } else if (themeId === 'WAVE') {
                previewGrad = 'linear-gradient(135deg, #d946ef, #06b6d4)';
                glowColor = 'rgba(217, 70, 239, 0.5)';
              } else if (themeId === 'FLASK') {
                previewGrad = 'linear-gradient(135deg, #a3e635, #eab308)';
                glowColor = 'rgba(163, 230, 53, 0.5)';
              } else if (themeId === 'SQL') {
                previewGrad = 'linear-gradient(135deg, #00f0ff, #8b5cf6)';
                glowColor = 'rgba(0, 240, 255, 0.5)';
              }

              return (
                <button
                  key={themeId}
                  id={`theme-select-${themeId.toLowerCase()}-btn`}
                  onClick={() => handleSelectTheme(themeId)}
                  className="flex flex-col items-center gap-2 group outline-none cursor-pointer"
                >
                  {/* Outer circle wrapper with active/hover outline */}
                  <div 
                    className="w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 p-[3px] bg-black/40 border border-white/5 group-hover:border-white/20"
                    style={{
                      borderColor: isSelected ? item.colorX : undefined,
                      boxShadow: isSelected ? `0 0 14px ${glowColor}` : undefined,
                      transform: isSelected ? 'scale(1.08)' : 'none',
                    }}
                  >
                    {/* Inner Black ring */}
                    <div className="w-full h-full rounded-full bg-[#0d1222] p-[3px] flex items-center justify-center">
                      {/* Gradient Circle itself */}
                      <div 
                        className="w-full h-full rounded-full transition-all duration-300"
                        style={{ background: previewGrad }}
                      />
                    </div>
                  </div>
                  {/* Theme text beneath */}
                  <span 
                    className={`text-[9px] font-mono tracking-widest font-bold uppercase transition-all duration-300 ${
                      isSelected ? '' : 'text-gray-500 group-hover:text-gray-300'
                    }`}
                    style={{
                      color: isSelected ? item.colorX : undefined,
                    }}
                  >
                    {item.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interface Settings */}
        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold font-mono uppercase text-gray-400 tracking-widest">
            Tactile & HUD
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <button
              id="setting-grid-lines-btn"
              onClick={handleToggleGrid}
              className={`flex items-center justify-between p-3 rounded-xl border text-sm font-mono transition-all duration-300 ${
                settings.gridLinesEnabled 
                  ? 'bg-white/5 text-white' 
                  : 'border-white/5 bg-transparent text-gray-500'
              }`}
              style={{ borderColor: settings.gridLinesEnabled ? theme.colorX + '50' : 'rgba(255,255,255,0.05)' }}
            >
              <div className="flex items-center gap-2">
                <Shield size={16} className={settings.gridLinesEnabled ? theme.textXClass : ''} />
                <span>HUD LINES</span>
              </div>
              <span className={`text-xs ${settings.gridLinesEnabled ? theme.textXClass : 'text-gray-600'}`}>
                {settings.gridLinesEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              id="setting-haptic-btn"
              onClick={handleToggleHaptic}
              className={`flex items-center justify-between p-3 rounded-xl border text-sm font-mono transition-all duration-300 ${
                settings.hapticFeedback 
                  ? 'bg-white/5 text-white' 
                  : 'border-white/5 bg-transparent text-gray-500'
              }`}
              style={{ borderColor: settings.hapticFeedback ? theme.colorX + '50' : 'rgba(255,255,255,0.05)' }}
            >
              <div className="flex items-center gap-2">
                <Activity size={16} className={settings.hapticFeedback ? theme.textXClass : ''} />
                <span>HAPTIC</span>
              </div>
              <span className={`text-xs ${settings.hapticFeedback ? theme.textXClass : 'text-gray-600'}`}>
                {settings.hapticFeedback ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
        </div>

        {/* Reset */}
        <button
          id="format-system-btn"
          onClick={confirmReset}
          className="mt-2 flex items-center justify-center gap-2 p-3 rounded-xl bg-red-950/20 hover:bg-red-950/40 text-red-400 border border-red-500/10 hover:border-red-500/30 text-xs font-mono uppercase tracking-wider transition-all duration-300"
        >
          <Trash2 size={14} />
          <span>FLUSH DATA MEMORY</span>
        </button>
      </div>
    </div>
  );
}
