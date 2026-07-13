export type ThemeId = 'BENTO_GRID' | 'GRID' | 'EMBER' | 'FROST' | 'MOSS' | 'QUARTZ' | 'GRAPE' | 'WAVE' | 'FLASK' | 'SQL';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  bgDark: string;
  bgMedium: string;
  bgLight: string;
  borderClass: string;
  
  // Colors for Player X
  colorX: string;           // hex for programmatic canvas/audio if needed
  textXClass: string;       // e.g. "text-neon-cyan"
  textGlowXClass: string;   // e.g. "text-glow-cyan"
  bgXClass: string;         // e.g. "bg-neon-cyan"
  shadowGlowXClass: string; // e.g. "shadow-glow-cyan"
  
  // Colors for Player O
  colorO: string;
  textOClass: string;
  textGlowOClass: string;
  bgOClass: string;
  shadowGlowOClass: string;

  // General theme accent
  accentTextClass: string;
  accentBgClass: string;
  accentShadowClass: string;
  accentBorderClass: string;
}

export type Player = 'X' | 'O';
export type CellValue = Player | null;
export type BoardState = CellValue[];

export type MatchMode = 'PVP' | 'AI' | 'ONLINE';
export type AIDifficulty = 'EASY' | 'MEDIUM' | 'IMPOSSIBLE';

export interface GameStats {
  gamesPlayed: number;
  winsX: number;
  winsO: number;
  draws: number;
  currentStreak: number;
  maxStreak: number;
  totalTurnTimeSecs: number;
  totalTurns: number;
}

export interface MatchHistoryItem {
  id: string;
  playerX: string;
  playerO: string;
  winner: 'X' | 'O' | 'DRAW';
  scoreX: number;
  scoreO: number;
  date: string;
  durationSecs: number;
  turnsCount: number;
  mode: MatchMode;
  difficulty?: AIDifficulty;
}

export interface LeaderboardItem {
  rank: number;
  name: string;
  winRate: number;
  wins: number;
  games: number;
  streak: number;
  isUser?: boolean;
}

export interface UserSettings {
  soundEnabled: boolean;
  ambientHumEnabled: boolean;
  aiDifficulty: AIDifficulty;
  gridLinesEnabled: boolean;
  hapticFeedback: boolean;
  activeTheme: ThemeId;
}
