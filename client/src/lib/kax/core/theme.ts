export interface Theme {
  styleMode?: 'retro' | 'modern';
  cleanRounded?: boolean;
  borderDark: string;
  surfaceBase: string;
  surfaceRaised: string;
  surfaceSunken: string;
  surfaceTrack: string;
  surfaceHover: string;
  bevelLight: string;
  bevelShadow: string;
  menuBarBg: string;
  tabStripBg: string;
  activeTabBg: string;
  activeTabLight: string;
  activeTabText: string;
  inactiveTabBg: string;
  viewportBg: string;
  panelHeaderBg: string;
  menuHighlightBg: string;
  menuHighlightText: string;
  textPrimary: string;
  textInverse: string;
  textMuted: string;
  fontFamily: string;
  fontSize: number;
  menuBarHeight: number;
  tabBarHeight: number;
  toolBarHeight: number;
  toolStripWidth: number;
  splitterSize: number;
}

export const RETRO_THEME: Theme = {
  styleMode: 'retro',
  borderDark: '#141414',
  surfaceBase: '#c5c6c6',
  surfaceRaised: '#c5c6c6',
  surfaceSunken: '#8c8c8c',
  surfaceTrack: '#787878',
  surfaceHover: '#d6dadc',
  bevelLight: '#ffffff',
  bevelShadow: '#9c9e9f',
  menuBarBg: '#d3cbbd',
  tabStripBg: '#d3cbbd',
  activeTabBg: '#7d929e',
  activeTabLight: '#c9dae8',
  activeTabText: '#ffffff',
  inactiveTabBg: '#c5c6c6',
  viewportBg: '#655561',
  panelHeaderBg: '#7c909f',
  menuHighlightBg: '#7c909f',
  menuHighlightText: '#ffffff',
  textPrimary: '#000000',
  textInverse: '#ffffff',
  textMuted: '#968275',
  fontFamily: '"Consolas", "Courier New", monospace',
  fontSize: 11,
  menuBarHeight: 16,
  tabBarHeight: 17,
  toolBarHeight: 22,
  toolStripWidth: 24,
  splitterSize: 3,
};

export const MODERN_THEME: Theme = {
  styleMode: 'modern',
  borderDark: 'rgba(0, 0, 0, 0.12)',
  surfaceBase: '#e4dfd6',
  surfaceRaised: '#ebe7df',
  surfaceSunken: '#d3cbbd',
  surfaceTrack: '#c5c6c6',
  surfaceHover: '#cfd9e0',
  bevelLight: 'rgba(255, 255, 255, 0.4)',
  bevelShadow: 'rgba(0, 0, 0, 0.08)',
  menuBarBg: '#d3cbbd',
  tabStripBg: '#d3cbbd',
  activeTabBg: '#7d929e',
  activeTabLight: '#cfd9e0',
  activeTabText: '#ffffff',
  inactiveTabBg: '#c5c6c6',
  viewportBg: '#655561',
  panelHeaderBg: '#7c909f',
  menuHighlightBg: '#7c909f',
  menuHighlightText: '#ffffff',
  textPrimary: '#1a1c1e',
  textInverse: '#ffffff',
  textMuted: '#787166',
  fontFamily: '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
  fontSize: 11,
  menuBarHeight: 24,
  tabBarHeight: 24,
  toolBarHeight: 28,
  toolStripWidth: 30,
  splitterSize: 6,
};
