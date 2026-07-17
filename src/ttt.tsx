/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Settings, ShieldAlert, Palette, BookOpen, Grid3X3, BarChart3, User, Database } from 'lucide-react';
import { THEMES } from './lib/themes';
import { playSound, setAmbientHum } from './lib/audio';
import { UserSettings, GameStats, MatchHistoryItem, BoardState, ThemeConfig, ThemeId } from './types';

// Import our custom modular views
import PlayTab from './components/PlayTab';
import RankTab from './components/RankTab';
import ProfileTab from './components/ProfileTab';
import ApiDbTab from './components/ApiDbTab';
import SettingsModal from './components/SettingsModal';
import RulesModal from './components/RulesModal';
import StatsDetailsModal from './components/StatsDetailsModal';

// Storage Key Constants
const SETTINGS_KEY = 'NEON_TTT_SETTINGS_V1';
const STATS_KEY = 'NEON_TTT_STATS_V1';
const HISTORY_KEY = 'NEON_TTT_HISTORY_V1';
const USERNAME_KEY = 'NEON_TTT_USERNAME_V1';

export default function App() {
    // Global View Navigation State
    const [activeTab, setActiveTab] = useState<'PLAY' | 'RANK' | 'PROFILE' | 'SQLITE'>('PLAY');

    // Modals Open/Close States
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isRulesOpen, setIsRulesOpen] = useState(false);
    const [isStatsDetailsOpen, setIsStatsDetailsOpen] = useState(false);
    const [isThemeQuickOpen, setIsThemeQuickOpen] = useState(false);
    const [activeStatsDetails, setActiveStatsDetails] = useState<{
        winner: 'X' | 'O' | 'DRAW';
        board: BoardState;
        turns: number;
        duration: number;
    } | null>(null);

    // App User settings (with safe localStorage fallback)
    const [settings, setSettings] = useState<UserSettings>(() => {
        try {
            const stored = localStorage.getItem(SETTINGS_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed && THEMES[parsed.activeTheme as ThemeId]) {
                    return parsed;
                }
            }
        } catch (e) { }
        return {
            soundEnabled: true,
            ambientHumEnabled: false,
            aiDifficulty: 'IMPOSSIBLE',
            gridLinesEnabled: true,
            hapticFeedback: true,
            activeTheme: 'BENTO_GRID',
        };
    });

    // User Profile Name State
    const [userXName, setUserXName] = useState<string>(() => {
        try {
            const stored = localStorage.getItem(USERNAME_KEY);
            if (stored) return stored;
        } catch (e) { }
        return 'Lead_Strategist';
    });

    // Competitor name (defaults to O)
    const [playerOName, setPlayerOName] = useState<string>('Chief_Director');

    // User Lifetime Statistics Database
    const [lifetimeStats, setLifetimeStats] = useState<GameStats>(() => {
        try {
            const stored = localStorage.getItem(STATS_KEY);
            if (stored) return JSON.parse(stored);
        } catch (e) { }
        return {
            gamesPlayed: 0,
            winsX: 0,
            winsO: 0,
            draws: 0,
            currentStreak: 0,
            maxStreak: 0,
            totalTurnTimeSecs: 0,
            totalTurns: 0,
        };
    });

    // User Sector logs (Match History) database
    const [matchHistory, setMatchHistory] = useState<MatchHistoryItem[]>(() => {
        try {
            const stored = localStorage.getItem(HISTORY_KEY);
            if (stored) return JSON.parse(stored);
        } catch (e) { }
        return [];
    });

    // Sync settings modifications to persistent store
    useEffect(() => {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) { }
    }, [settings]);

    // Sync stats modifications to persistent store
    useEffect(() => {
        try {
            localStorage.setItem(STATS_KEY, JSON.stringify(lifetimeStats));
        } catch (e) { }
    }, [lifetimeStats]);

    // Sync match history modifications to persistent store
    useEffect(() => {
        try {
            localStorage.setItem(HISTORY_KEY, JSON.stringify(matchHistory));
        } catch (e) { }
    }, [matchHistory]);

    // Sync name modification to persistent store
    useEffect(() => {
        try {
            localStorage.setItem(USERNAME_KEY, userXName);
        } catch (e) { }
    }, [userXName]);

    // Manage Background Ambient Hum engine loop
    useEffect(() => {
        setAmbientHum(settings.ambientHumEnabled);
    }, [settings.ambientHumEnabled]);

    // General settings update proxy
    const updateSettings = (newSettings: Partial<UserSettings>) => {
        setSettings(prev => ({ ...prev, ...newSettings }));
    };

    // Add match log helper
    const addHistoryItem = (item: MatchHistoryItem) => {
        setMatchHistory(prev => [item, ...prev].slice(0, 50)); // limit to last 50 logs
    };

    // Clear log history
    const handleClearHistory = () => {
        setMatchHistory([]);
    };

    // Hard Reset global app storage logs
    const handleResetAllData = () => {
        setLifetimeStats({
            gamesPlayed: 0,
            winsX: 0,
            winsO: 0,
            draws: 0,
            currentStreak: 0,
            maxStreak: 0,
            totalTurnTimeSecs: 0,
            totalTurns: 0,
        });
        setMatchHistory([]);
        setUserXName('Lead_Strategist');
        setSettings({
            soundEnabled: true,
            ambientHumEnabled: false,
            aiDifficulty: 'IMPOSSIBLE',
            gridLinesEnabled: true,
            hapticFeedback: true,
            activeTheme: 'BENTO_GRID',
        });
    };

    const handleOpenStatsDetails = (winner: 'X' | 'O' | 'DRAW', board: BoardState, turns: number, duration: number) => {
        setActiveStatsDetails({ winner, board, turns, duration });
        setIsStatsDetailsOpen(true);
    };

    // Derive active theme config details
    const theme: ThemeConfig = THEMES[settings.activeTheme] || THEMES.BENTO_GRID;

    return (
        <div
            id="app-viewport"
            className="min-h-screen relative flex flex-col overflow-x-hidden transition-all duration-500 pb-safe"
            style={{
                backgroundColor: theme.bgDark,
                color: '#f3f4f6'
            }}
        >
            {/* Background neon grid lines (toggled via HUD settings) */}
            {settings.gridLinesEnabled && (
                <div className="absolute inset-0 grid-overlay opacity-25 pointer-events-none" />
            )}

            {/* Dynamic ambient color radial lights */}
            <div
                className="absolute top-0 left-1/4 w-[350px] h-[350px] rounded-full blur-[140px] opacity-[0.06] pointer-events-none transition-all duration-1000"
                style={{ backgroundColor: theme.colorX }}
            />
            <div
                className="absolute bottom-1/4 right-1/4 w-[350px] h-[350px] rounded-full blur-[140px] opacity-[0.06] pointer-events-none transition-all duration-1000"
                style={{ backgroundColor: theme.colorO }}
            />

            {/* ======================================= */}
            {/* HEADER SECTION                          */}
            {/* ======================================= */}
            <header
                id="app-header"
                className="sticky top-0 z-40 border-b border-white/5 px-4 sm:px-5 py-3 sm:py-4 flex items-center justify-between backdrop-blur-md gap-2"
                style={{ backgroundColor: `${theme.bgDark}80` }}
            >
                {/* Left Glowing Brand Title (Responsive: full on sm+, compact on mobile) */}
                <div
                    className="flex flex-col items-start select-none cursor-pointer"
                    onClick={() => {
                        setActiveTab('PLAY');
                        playSound('click', settings.soundEnabled);
                    }}
                >
                    <h1 className={`text-sm sm:text-md font-mono font-black tracking-widest uppercase transition-all duration-300 ${theme.textXClass} ${theme.textGlowXClass} hidden xs:block`}>
                        Neon Tic-Tac-Toe
                    </h1>
                    <h1 className={`text-sm font-mono font-black tracking-widest uppercase transition-all duration-300 ${theme.textXClass} ${theme.textGlowXClass} xs:hidden`}>
                        TIC-TAC-TOE
                    </h1>
                </div>

                {/* Center: Inline Navigation Tabs */}
                <div className="flex items-center bg-black/40 border border-white/5 p-1 rounded-xl">
                    {[
                        { id: 'PLAY' as const, label: 'Play', icon: Grid3X3 },
                        { id: 'RANK' as const, label: 'Rank', icon: BarChart3 },
                        { id: 'PROFILE' as const, label: 'Profile', icon: User },
                    ].map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                id={`header-tab-${tab.id.toLowerCase()}`}
                                onClick={() => {
                                    if (activeTab !== tab.id) {
                                        playSound('click', settings.soundEnabled);
                                        setActiveTab(tab.id);
                                    }
                                }}
                                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-mono font-bold tracking-wider uppercase transition-all duration-300 ${isActive
                                        ? `text-white ${theme.textGlowXClass}`
                                        : 'text-gray-400 hover:text-white'
                                    }`}
                                style={{
                                    backgroundColor: isActive ? `${theme.colorX}15` : 'transparent',
                                    borderColor: isActive ? `${theme.colorX}30` : 'transparent',
                                    borderWidth: '1px',
                                    borderStyle: 'solid',
                                }}
                            >
                                <Icon size={13} style={{ color: isActive ? theme.colorX : undefined }} />
                                <span className="hidden xxs:inline">{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Right Action buttons */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                        id="header-themes-btn"
                        onClick={() => {
                            setIsThemeQuickOpen(!isThemeQuickOpen);
                            playSound('click', settings.soundEnabled);
                        }}
                        className="p-1.5 rounded-lg transition-all duration-300 relative group flex items-center justify-center hover:bg-white/5"
                        style={{
                            color: isThemeQuickOpen ? theme.colorX : '#94a3b8',
                            backgroundColor: isThemeQuickOpen ? 'rgba(255,255,255,0.05)' : 'transparent'
                        }}
                        title="Themes Selection"
                    >
                        <Palette size={18} className="sm:w-[20px] sm:h-[20px]" />
                        {/* Soft glowing active indicator dot */}
                        <span
                            className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full border border-black animate-pulse"
                            style={{ backgroundColor: theme.colorX }}
                        />
                    </button>

                    <button
                        id="header-rules-btn"
                        onClick={() => {
                            setIsRulesOpen(true);
                            playSound('click', settings.soundEnabled);
                        }}
                        className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition-all flex items-center justify-center"
                        title="Rules of Play"
                    >
                        <BookOpen size={18} className="sm:w-[20px] sm:h-[20px]" />
                    </button>

                    <button
                        id="header-settings-btn"
                        onClick={() => {
                            setIsSettingsOpen(true);
                            playSound('click', settings.soundEnabled);
                        }}
                        className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5 transition-all flex items-center justify-center"
                        title="Settings"
                    >
                        <Settings size={18} className="sm:w-[20px] sm:h-[20px]" />
                    </button>
                </div>
            </header>

            {/* ======================================= */}
            {/* QUICK THEME SELECTOR PANEL              */}
            {/* ======================================= */}
            {isThemeQuickOpen && (
                <div
                    id="quick-theme-panel"
                    className="border-b border-white/5 py-4 px-5 transition-all duration-300 animate-fade-in relative z-30"
                    style={{ backgroundColor: `${theme.bgMedium}dd` }}
                >
                    <div className="max-w-md mx-auto">
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-[10px] font-mono uppercase tracking-widest text-[#a1824a] font-bold">
                                Theme Selection
                            </span>
                            <button
                                onClick={() => {
                                    setIsThemeQuickOpen(false);
                                    playSound('click', settings.soundEnabled);
                                }}
                                className="text-gray-500 hover:text-gray-300 text-[10px] font-mono tracking-wider uppercase"
                            >
                                Close
                            </button>
                        </div>

                        <div className="flex items-center justify-start gap-x-5 gap-y-4 overflow-x-auto pb-1 no-scrollbar scroll-smooth">
                            {(Object.keys(THEMES) as ThemeId[]).map((themeId) => {
                                const item = THEMES[themeId];
                                const isSelected = settings.activeTheme === themeId;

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
                                }

                                return (
                                    <button
                                        key={themeId}
                                        id={`quick-theme-btn-${themeId.toLowerCase()}`}
                                        onClick={() => {
                                            updateSettings({ activeTheme: themeId });
                                            playSound('click', settings.soundEnabled);
                                        }}
                                        className="flex flex-col items-center gap-1.5 outline-none cursor-pointer flex-shrink-0 group"
                                    >
                                        {/* Outer circle wrapper with active/hover outline */}
                                        <div
                                            className="w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 p-[3px] bg-black/40 border border-white/5 group-hover:border-white/20"
                                            style={{
                                                borderColor: isSelected ? item.colorX : undefined,
                                                boxShadow: isSelected ? `0 0 12px ${glowColor}` : undefined,
                                                transform: isSelected ? 'scale(1.08)' : 'none',
                                            }}
                                        >
                                            {/* Inner Black ring */}
                                            <div className="w-full h-full rounded-full bg-[#0d1222] p-[2.5px] flex items-center justify-center">
                                                {/* Gradient Circle itself */}
                                                <div
                                                    className="w-full h-full rounded-full transition-all duration-300"
                                                    style={{ background: previewGrad }}
                                                />
                                            </div>
                                        </div>
                                        {/* Theme text beneath */}
                                        <span
                                            className={`text-[8px] font-mono tracking-wider font-bold uppercase transition-all duration-300 ${isSelected ? '' : 'text-gray-500 group-hover:text-gray-300'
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
                </div>
            )}

            {/* ======================================= */}
            {/* MAIN LAYOUT NAVIGATION CONTAINER        */}
            {/* ======================================= */}
            <main id="app-main-content" className="flex-1 w-full relative z-10 py-2">
                {activeTab === 'PLAY' && (
                    <PlayTab
                        theme={theme}
                        soundEnabled={settings.soundEnabled}
                        userStats={lifetimeStats}
                        updateUserStats={setLifetimeStats}
                        playerXName={userXName}
                        setPlayerXName={setUserXName}
                        playerOName={playerOName}
                        setPlayerOName={setPlayerOName}
                        addHistoryItem={addHistoryItem}
                        onOpenRules={() => setIsRulesOpen(true)}
                        onOpenStatsDetails={handleOpenStatsDetails}
                    />
                )}

                {activeTab === 'RANK' && (
                    <RankTab
                        theme={theme}
                        soundEnabled={settings.soundEnabled}
                        userStats={lifetimeStats}
                        userXName={userXName}
                    />
                )}

                {activeTab === 'PROFILE' && (
                    <ProfileTab
                        theme={theme}
                        soundEnabled={settings.soundEnabled}
                        userStats={lifetimeStats}
                        userXName={userXName}
                        setUserXName={setUserXName}
                        history={matchHistory}
                        onClearHistory={handleClearHistory}
                    />
                )}

            </main>

            {/* Watermark Footer */}
            <footer id="app-watermark" className="w-full py-6 flex items-center justify-center gap-2 opacity-35 hover:opacity-80 transition-opacity duration-300 pointer-events-none select-none mt-auto">
                <span className="font-mono text-[9px] uppercase tracking-[0.25em] text-gray-500">
                    DEVELOPER
                </span>
                <span
                    className="font-mono text-[10px] font-bold tracking-[0.2em] px-2 py-0.5 rounded-md bg-white/5 border border-white/5"
                    style={{
                        color: theme.colorX,
                        textShadow: `0 0 8px ${theme.colorX}50`,
                        borderColor: `${theme.colorX}20`
                    }}
                >
                    @ZICF
                </span>
            </footer>

            {/* ======================================= */}
            {/* OVERLAY MODALS POPUPS                   */}
            {/* ======================================= */}
            <SettingsModal
                isOpen={isSettingsOpen}
                onClose={() => {
                    setIsSettingsOpen(false);
                    playSound('click', settings.soundEnabled);
                }}
                settings={settings}
                updateSettings={updateSettings}
                theme={theme}
                onResetData={handleResetAllData}
            />

            <RulesModal
                isOpen={isRulesOpen}
                onClose={() => {
                    setIsRulesOpen(false);
                    playSound('click', settings.soundEnabled);
                }}
                theme={theme}
            />

            {activeStatsDetails && (
                <StatsDetailsModal
                    isOpen={isStatsDetailsOpen}
                    onClose={() => {
                        setIsStatsDetailsOpen(false);
                        playSound('click', settings.soundEnabled);
                    }}
                    theme={theme}
                    winner={activeStatsDetails.winner}
                    turnsCount={activeStatsDetails.turns}
                    durationSecs={activeStatsDetails.duration}
                    boardState={activeStatsDetails.board}
                    playerXName={userXName}
                    playerOName={matchHistory[0]?.playerO || 'Stratos AI'}
                />
            )}

        </div>
    );
}
