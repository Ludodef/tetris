export const COLS = 10;
export const ROWS = 20;
export const INITIAL_DROP_TIME = 800;
export const MIN_DROP_TIME = 100;
export const SPEED_INCREMENT = 0.9;

export type PieceType = 'I' | 'J' | 'L' | 'O' | 'S' | 'T' | 'Z';

export interface Piece {
  pos: { x: number; y: number };
  shape: number[][];
  color: string;
  type: PieceType;
}

export const PIECES: Record<PieceType, { shape: number[][]; color: string }> = {
  I: {
    shape: [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
    ],
    color: '#FFB7B2', // Pastel Pink
  },
  J: {
    shape: [
      [0, 1, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    color: '#FFDAC1', // Pastel Orange
  },
  L: {
    shape: [
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 1],
    ],
    color: '#E2F0CB', // Pastel Green
  },
  O: {
    shape: [
      [1, 1],
      [1, 1],
    ],
    color: '#B5EAD7', // Pastel Mint
  },
  S: {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    color: '#C7CEEA', // Pastel Blue
  },
  T: {
    shape: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    color: '#F3D1F4', // Pastel Purple
  },
  Z: {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    color: '#FFFFD1', // Pastel Yellow
  },
};

export const randomPiece = (): Piece => {
  const keys = Object.keys(PIECES) as PieceType[];
  const type = keys[Math.floor(Math.random() * keys.length)];
  const piece = PIECES[type];
  return {
    pos: { x: Math.floor(COLS / 2) - 1, y: 0 },
    shape: piece.shape,
    color: piece.color,
    type,
  };
};
