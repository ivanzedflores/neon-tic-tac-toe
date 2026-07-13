import { ThemeConfig, ThemeId } from '../types';

export const THEMES: Record<ThemeId, ThemeConfig> = {
  BENTO_GRID: {
    id: 'BENTO_GRID',
    name: 'Bento Grid',
    bgDark: '#0D1117',
    bgMedium: '#161B22',
    bgLight: '#21262D',
    borderClass: 'border-slate-800',
    
    colorX: '#3b82f6',
    textXClass: 'text-blue-400',
    textGlowXClass: 'text-glow-blue',
    bgXClass: 'bg-blue-600',
    shadowGlowXClass: 'shadow-glow-blue',
    
    colorO: '#64748b',
    textOClass: 'text-slate-400',
    textGlowOClass: 'text-glow-violet',
    bgOClass: 'bg-slate-600',
    shadowGlowOClass: 'shadow-glow-violet',

    accentTextClass: 'text-blue-400',
    accentBgClass: 'bg-blue-600',
    accentShadowClass: 'shadow-glow-blue',
    accentBorderClass: 'border-blue-500/20'
  },
  GRID: {
    id: 'GRID',
    name: 'Grid',
    bgDark: '#0A0F1D',
    bgMedium: '#0F172A',
    bgLight: '#1E293B',
    borderClass: 'border-slate-800',
    
    colorX: '#06b6d4',
    textXClass: 'text-cyan-400',
    textGlowXClass: 'text-glow-cyan',
    bgXClass: 'bg-cyan-600',
    shadowGlowXClass: 'shadow-glow-cyan',
    
    colorO: '#ec4899',
    textOClass: 'text-pink-400',
    textGlowOClass: 'text-glow-pink',
    bgOClass: 'bg-pink-600',
    shadowGlowOClass: 'shadow-glow-pink',

    accentTextClass: 'text-cyan-400',
    accentBgClass: 'bg-cyan-600',
    accentShadowClass: 'shadow-glow-cyan',
    accentBorderClass: 'border-cyan-500/20'
  },
  EMBER: {
    id: 'EMBER',
    name: 'Ember',
    bgDark: '#0F0A0A',
    bgMedium: '#1A1010',
    bgLight: '#2D1818',
    borderClass: 'border-red-950/40',
    
    colorX: '#f59e0b',
    textXClass: 'text-amber-400',
    textGlowXClass: 'text-glow-amber',
    bgXClass: 'bg-amber-600',
    shadowGlowXClass: 'shadow-glow-amber',
    
    colorO: '#f43f5e',
    textOClass: 'text-rose-400',
    textGlowOClass: 'text-glow-rose',
    bgOClass: 'bg-rose-600',
    shadowGlowOClass: 'shadow-glow-rose',

    accentTextClass: 'text-amber-400',
    accentBgClass: 'bg-amber-600',
    accentShadowClass: 'shadow-glow-amber',
    accentBorderClass: 'border-amber-500/20'
  },
  FROST: {
    id: 'FROST',
    name: 'Frost',
    bgDark: '#040A12',
    bgMedium: '#081524',
    bgLight: '#132B47',
    borderClass: 'border-sky-950/40',
    
    colorX: '#38bdf8',
    textXClass: 'text-sky-400',
    textGlowXClass: 'text-glow-sky',
    bgXClass: 'bg-sky-600',
    shadowGlowXClass: 'shadow-glow-sky',
    
    colorO: '#6366f1',
    textOClass: 'text-indigo-400',
    textGlowOClass: 'text-glow-indigo',
    bgOClass: 'bg-indigo-600',
    shadowGlowOClass: 'shadow-glow-indigo',

    accentTextClass: 'text-sky-400',
    accentBgClass: 'bg-sky-600',
    accentShadowClass: 'shadow-glow-sky',
    accentBorderClass: 'border-sky-500/20'
  },
  MOSS: {
    id: 'MOSS',
    name: 'Moss',
    bgDark: '#050C08',
    bgMedium: '#0C1A12',
    bgLight: '#183424',
    borderClass: 'border-emerald-950/40',
    
    colorX: '#10b981',
    textXClass: 'text-emerald-400',
    textGlowXClass: 'text-glow-emerald',
    bgXClass: 'bg-emerald-600',
    shadowGlowXClass: 'shadow-glow-emerald',
    
    colorO: '#14b8a6',
    textOClass: 'text-teal-400',
    textGlowOClass: 'text-glow-teal',
    bgOClass: 'bg-teal-600',
    shadowGlowOClass: 'shadow-glow-teal',

    accentTextClass: 'text-emerald-400',
    accentBgClass: 'bg-emerald-600',
    accentShadowClass: 'shadow-glow-emerald',
    accentBorderClass: 'border-emerald-500/20'
  },
  QUARTZ: {
    id: 'QUARTZ',
    name: 'Quartz',
    bgDark: '#0F0507',
    bgMedium: '#1D0A0F',
    bgLight: '#36121B',
    borderClass: 'border-rose-950/40',
    
    colorX: '#dc2626',
    textXClass: 'text-red-500',
    textGlowXClass: 'text-glow-red',
    bgXClass: 'bg-red-600',
    shadowGlowXClass: 'shadow-glow-red',
    
    colorO: '#f97316',
    textOClass: 'text-orange-500',
    textGlowOClass: 'text-glow-orange',
    bgOClass: 'bg-orange-600',
    shadowGlowOClass: 'shadow-glow-orange',

    accentTextClass: 'text-red-500',
    accentBgClass: 'bg-red-600',
    accentShadowClass: 'shadow-glow-red',
    accentBorderClass: 'border-red-500/20'
  },
  GRAPE: {
    id: 'GRAPE',
    name: 'Grape',
    bgDark: '#0B0614',
    bgMedium: '#160C24',
    bgLight: '#2A1844',
    borderClass: 'border-purple-950/40',
    
    colorX: '#a855f7',
    textXClass: 'text-purple-400',
    textGlowXClass: 'text-glow-purple',
    bgXClass: 'bg-purple-600',
    shadowGlowXClass: 'shadow-glow-purple',
    
    colorO: '#10b981',
    textOClass: 'text-emerald-400',
    textGlowOClass: 'text-glow-emerald',
    bgOClass: 'bg-emerald-600',
    shadowGlowOClass: 'shadow-glow-emerald',

    accentTextClass: 'text-purple-400',
    accentBgClass: 'bg-purple-600',
    accentShadowClass: 'shadow-glow-purple',
    accentBorderClass: 'border-purple-500/20'
  },
  WAVE: {
    id: 'WAVE',
    name: 'Wave',
    bgDark: '#050814',
    bgMedium: '#0B1126',
    bgLight: '#18234C',
    borderClass: 'border-blue-950/40',
    
    colorX: '#06b6d4',
    textXClass: 'text-cyan-400',
    textGlowXClass: 'text-glow-cyan',
    bgXClass: 'bg-cyan-600',
    shadowGlowXClass: 'shadow-glow-cyan',
    
    colorO: '#d946ef',
    textOClass: 'text-fuchsia-400',
    textGlowOClass: 'text-glow-fuchsia',
    bgOClass: 'bg-fuchsia-600',
    shadowGlowOClass: 'shadow-glow-fuchsia',

    accentTextClass: 'text-cyan-400',
    accentBgClass: 'bg-cyan-600',
    accentShadowClass: 'shadow-glow-cyan',
    accentBorderClass: 'border-cyan-500/20'
  },
  FLASK: {
    id: 'FLASK',
    name: 'Flask',
    bgDark: '#040D04',
    bgMedium: '#0A1C0E',
    bgLight: '#15381E',
    borderClass: 'border-lime-950/40',
    
    colorX: '#a3e635',
    textXClass: 'text-lime-400',
    textGlowXClass: 'text-glow-lime',
    bgXClass: 'bg-lime-600',
    shadowGlowXClass: 'shadow-glow-lime',
    
    colorO: '#eab308',
    textOClass: 'text-yellow-400',
    textGlowOClass: 'text-glow-yellow',
    bgOClass: 'bg-yellow-600',
    shadowGlowOClass: 'shadow-glow-yellow',

    accentTextClass: 'text-lime-400',
    accentBgClass: 'bg-lime-600',
    accentShadowClass: 'shadow-glow-lime',
    accentBorderClass: 'border-lime-500/20'
  },
  SQL: {
    id: 'SQL',
    name: 'SQL',
    bgDark: '#05050C',
    bgMedium: '#0D0E1C',
    bgLight: '#1A1D38',
    borderClass: 'border-indigo-950/40',
    
    colorX: '#00f0ff',
    textXClass: 'text-cyan-400',
    textGlowXClass: 'text-glow-cyan',
    bgXClass: 'bg-cyan-600',
    shadowGlowXClass: 'shadow-glow-cyan',
    
    colorO: '#8b5cf6',
    textOClass: 'text-violet-400',
    textGlowOClass: 'text-glow-violet',
    bgOClass: 'bg-violet-600',
    shadowGlowOClass: 'shadow-glow-violet',

    accentTextClass: 'text-cyan-400',
    accentBgClass: 'bg-cyan-600',
    accentShadowClass: 'shadow-glow-cyan',
    accentBorderClass: 'border-cyan-500/20'
  }
};
