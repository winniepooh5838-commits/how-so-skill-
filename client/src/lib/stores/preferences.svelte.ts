import { BOARD_THEMES, PIECE_STYLES, type BoardTheme, type PieceStyleId } from '../config';

class PreferencesStore {
  themeId = $state<string>('green');
  pieceStyle = $state<PieceStyleId>('main');
  soundEnabled = $state<boolean>(true);
  showCoordinates = $state<boolean>(true);

  constructor() {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('alyxia_theme');
      const savedPieceStyle = localStorage.getItem('alyxia_piece_style');
      const savedSound = localStorage.getItem('alyxia_sound');
      const savedCoords = localStorage.getItem('alyxia_coords');
      if (savedTheme && BOARD_THEMES.some((t) => t.id === savedTheme)) {
        this.themeId = savedTheme;
      }
      if (savedPieceStyle && PIECE_STYLES.some((p) => p.id === savedPieceStyle)) {
        this.pieceStyle = savedPieceStyle as PieceStyleId;
      }
      if (savedSound !== null) this.soundEnabled = savedSound === 'true';
      if (savedCoords !== null) this.showCoordinates = savedCoords === 'true';
    }
  }

  get theme(): BoardTheme {
    return BOARD_THEMES.find((t) => t.id === this.themeId) ?? BOARD_THEMES[0];
  }

  setTheme(id: string) {
    this.themeId = id;
    if (typeof window !== 'undefined') localStorage.setItem('alyxia_theme', id);
  }

  setPieceStyle(id: PieceStyleId) {
    this.pieceStyle = id;
    if (typeof window !== 'undefined') localStorage.setItem('alyxia_piece_style', id);
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    if (typeof window !== 'undefined') {
      localStorage.setItem('alyxia_sound', String(this.soundEnabled));
    }
  }

  toggleCoordinates() {
    this.showCoordinates = !this.showCoordinates;
    if (typeof window !== 'undefined') {
      localStorage.setItem('alyxia_coords', String(this.showCoordinates));
    }
  }
}

export const prefs = new PreferencesStore();
