import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Play, RotateCcw, Pause, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Send, User } from 'lucide-react';
import { COLS, ROWS, INITIAL_DROP_TIME, MIN_DROP_TIME, SPEED_INCREMENT, PIECES, randomPiece, Piece, PieceType } from './constants';
import { useInterval } from './hooks/useInterval';
import { Block } from './components/Block';
import { db, auth } from './firebase';
import { collection, addDoc, query, orderBy, limit, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';

type BoardCell = { color: string; type: PieceType } | null;
type Board = BoardCell[][];

interface HighScore {
  id: string;
  playerName: string;
  score: number;
  level: number;
  photoURL?: string;
}

const createEmptyBoard = (): Board => 
  Array.from({ length: ROWS }, () => Array(COLS).fill(null));

export default function App() {
  const [board, setBoard] = useState<Board>(createEmptyBoard());
  const [activePiece, setActivePiece] = useState<Piece | null>(null);
  const [nextPiece, setNextPiece] = useState<Piece>(randomPiece());
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [dropTime, setDropTime] = useState<number | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [leaderboard, setLeaderboard] = useState<HighScore[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const gameBoardRef = useRef<HTMLDivElement>(null);

  // Auth and Leaderboard
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        setPlayerName(u.displayName || '');
        setAuthError(null);
      }
    });
    
    const q = query(collection(db, 'leaderboard'), orderBy('score', 'desc'), limit(10));
    const unsubscribeLeaderboard = onSnapshot(q, (snapshot) => {
      const scores: HighScore[] = [];
      snapshot.forEach((doc) => {
        scores.push({ id: doc.id, ...doc.data() } as HighScore);
      });
      setLeaderboard(scores);
    }, (error) => {
      console.error("Leaderboard error:", error);
    });

    return () => {
      unsubscribeAuth();
      unsubscribeLeaderboard();
    };
  }, []);

  const login = async () => {
    const provider = new GoogleAuthProvider();
    setAuthError(null);
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login failed:", error);
      if (error.code === 'auth/unauthorized-domain') {
        setAuthError("Dominio non autorizzato! Aggiungi 'localhost' nella console Firebase.");
      } else if (error.code === 'auth/popup-closed-by-user') {
        setAuthError("Accesso annullato (popup chiuso).");
      } else {
        setAuthError("Errore di accesso. Riprova!");
      }
    }
  };

  const submitScore = async () => {
    if (!user || !playerName.trim() || isSubmitting || hasSubmitted) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'leaderboard'), {
        playerName: playerName.trim(),
        score,
        level,
        createdAt: serverTimestamp(),
        uid: user.uid,
        photoURL: user.photoURL
      });
      setHasSubmitted(true);
    } catch (error) {
      console.error("Error submitting score:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const spawnPiece = useCallback(() => {
    const piece = nextPiece;
    setActivePiece(piece);
    setNextPiece(randomPiece());

    // Check game over
    if (checkCollision(piece.pos.x, piece.pos.y, piece.shape, board)) {
      setGameOver(true);
      setDropTime(null);
    }
  }, [nextPiece, board]);

  const startGame = () => {
    setBoard(createEmptyBoard());
    setScore(0);
    setLevel(1);
    setGameOver(false);
    setIsPaused(false);
    setHasSubmitted(false);
    setDropTime(INITIAL_DROP_TIME);
    spawnPiece();
  };

  const checkCollision = (x: number, y: number, shape: number[][], currentBoard: Board) => {
    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col] !== 0) {
          const newX = x + col;
          const newY = y + row;
          if (
            newX < 0 || 
            newX >= COLS || 
            newY >= ROWS ||
            (newY >= 0 && currentBoard[newY][newX] !== null)
          ) {
            return true;
          }
        }
      }
    }
    return false;
  };

  const rotate = (shape: number[][]) => {
    const newShape = shape[0].map((_, index) => 
      shape.map(col => col[index]).reverse()
    );
    return newShape;
  };

  const movePiece = (dirX: number, dirY: number) => {
    if (!activePiece || gameOver || isPaused) return;

    if (!checkCollision(activePiece.pos.x + dirX, activePiece.pos.y + dirY, activePiece.shape, board)) {
      setActivePiece({
        ...activePiece,
        pos: { x: activePiece.pos.x + dirX, y: activePiece.pos.y + dirY }
      });
      return true;
    }
    return false;
  };

  const rotatePiece = () => {
    if (!activePiece || gameOver || isPaused) return;
    const rotatedShape = rotate(activePiece.shape);
    if (!checkCollision(activePiece.pos.x, activePiece.pos.y, rotatedShape, board)) {
      setActivePiece({ ...activePiece, shape: rotatedShape });
    }
  };

  const lockPiece = useCallback((pieceToLock?: Piece) => {
    const piece = pieceToLock || activePiece;
    if (!piece) return;

    setBoard(prevBoard => {
      const newBoard = prevBoard.map(row => [...row]);
      piece.shape.forEach((row, y) => {
        row.forEach((value, x) => {
          if (value !== 0) {
            const boardX = piece.pos.x + x;
            const boardY = piece.pos.y + y;
            if (boardY >= 0 && boardY < ROWS && boardX >= 0 && boardX < COLS) {
              newBoard[boardY][boardX] = { color: piece.color, type: piece.type };
            }
          }
        });
      });

      // Clear lines
      let linesCleared = 0;
      const filteredBoard = newBoard.filter(row => {
        const isFull = row.every(cell => cell !== null);
        if (isFull) linesCleared++;
        return !isFull;
      });

      while (filteredBoard.length < ROWS) {
        filteredBoard.unshift(Array(COLS).fill(null));
      }

      if (linesCleared > 0) {
        const points = [0, 100, 300, 500, 800][linesCleared] * level;
        setScore(s => {
          const newScore = s + points;
          if (newScore > level * 1000) {
            setLevel(l => l + 1);
            setDropTime(dt => Math.max(MIN_DROP_TIME, (dt || INITIAL_DROP_TIME) * SPEED_INCREMENT));
          }
          return newScore;
        });
      }

      return filteredBoard;
    });

    spawnPiece();
  }, [activePiece, level, spawnPiece]);

  const drop = () => {
    if (!activePiece || gameOver || isPaused) return;

    if (!movePiece(0, 1)) {
      // Piece landed
      lockPiece();
    }
  };

  const hardDrop = () => {
    if (!activePiece || gameOver || isPaused) return;
    let currentY = activePiece.pos.y;
    while (!checkCollision(activePiece.pos.x, currentY + 1, activePiece.shape, board)) {
      currentY++;
    }
    const finalPiece = { ...activePiece, pos: { ...activePiece.pos, y: currentY } };
    setActivePiece(finalPiece);
    lockPiece(finalPiece);
  };

  useInterval(() => {
    drop();
  }, dropTime);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameOver) return;
      
      switch (e.key) {
        case 'ArrowLeft':
          movePiece(-1, 0);
          break;
        case 'ArrowRight':
          movePiece(1, 0);
          break;
        case 'ArrowDown':
          drop();
          break;
        case 'ArrowUp':
          rotatePiece();
          break;
        case ' ':
          e.preventDefault();
          hardDrop();
          break;
        case 'p':
        case 'P':
          setIsPaused(prev => !prev);
          setDropTime(prev => prev === null ? (INITIAL_DROP_TIME * Math.pow(SPEED_INCREMENT, level - 1)) : null);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePiece, gameOver, isPaused, level]);

  // Ghost piece calculation
  const getGhostPos = () => {
    if (!activePiece) return null;
    let ghostY = activePiece.pos.y;
    while (!checkCollision(activePiece.pos.x, ghostY + 1, activePiece.shape, board)) {
      ghostY++;
    }
    return ghostY;
  };

  const ghostY = getGhostPos();

  return (
    <div className="min-h-screen bg-[#FFF0F5] font-sans text-gray-800 flex flex-col items-center justify-center p-4 overflow-hidden">
      {/* Background Sparkles/Clouds */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        {[...Array(20)].map((_, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0.1, scale: 0.5 }}
            animate={{ 
              opacity: [0.1, 0.3, 0.1],
              scale: [0.5, 0.8, 0.5],
              x: [Math.random() * 100 + '%', Math.random() * 100 + '%'],
              y: [Math.random() * 100 + '%', Math.random() * 100 + '%']
            }}
            transition={{ duration: 10 + Math.random() * 20, repeat: Infinity }}
            className="absolute w-12 h-12 bg-white rounded-full blur-xl"
          />
        ))}
      </div>

      <div className="relative z-10 flex flex-col md:flex-row gap-8 items-start max-w-4xl w-full">
        {/* Left Panel: Stats */}
        <div className="flex flex-col gap-4 w-full md:w-48 order-2 md:order-1">
          <div className="bg-white/80 backdrop-blur-sm p-4 rounded-3xl shadow-lg border-4 border-pink-200">
            <div className="flex items-center gap-2 mb-2 text-pink-500 font-bold uppercase tracking-wider text-xs">
              <Trophy size={16} />
              Score
            </div>
            <div className="text-3xl font-black text-pink-600 tabular-nums">
              {score.toLocaleString()}
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm p-4 rounded-3xl shadow-lg border-4 border-pink-200">
            <div className="flex items-center gap-2 mb-2 text-pink-500 font-bold uppercase tracking-wider text-xs">
              Level
            </div>
            <div className="text-3xl font-black text-pink-600">
              {level}
            </div>
          </div>

          <div className="hidden md:flex flex-col gap-2 mt-4">
            <div className="text-[10px] font-bold text-pink-400 uppercase tracking-widest text-center">Controls</div>
            <div className="grid grid-cols-2 gap-2 text-[10px] font-medium text-gray-500">
              <div className="bg-white/50 p-2 rounded-xl text-center">← / → Move</div>
              <div className="bg-white/50 p-2 rounded-xl text-center">↑ Rotate</div>
              <div className="bg-white/50 p-2 rounded-xl text-center">↓ Soft Drop</div>
              <div className="bg-white/50 p-2 rounded-xl text-center">Space Hard</div>
            </div>
          </div>
        </div>

        {/* Center: Game Board */}
        <div className="relative order-1 md:order-2 mx-auto">
          <div 
            ref={gameBoardRef}
            className="bg-white/40 backdrop-blur-md rounded-[2rem] p-3 shadow-2xl border-8 border-white relative overflow-hidden"
            style={{ width: 'min(90vw, 320px)', aspectRatio: '10/20' }}
          >
            {/* Grid Background */}
            <div className="absolute inset-0 grid grid-cols-10 grid-rows-20 gap-px p-3 opacity-20">
              {[...Array(200)].map((_, i) => (
                <div key={i} className="border border-pink-200 rounded-sm" />
              ))}
            </div>

            {/* Board Content */}
            <div className="relative w-full h-full grid grid-cols-10 grid-rows-20 gap-px">
              {board.map((row, y) => 
                row.map((cell, x) => (
                  <div key={`${y}-${x}`} className="relative">
                    {cell && <Block color={cell.color} type={cell.type} />}
                  </div>
                ))
              )}

              {/* Active Piece */}
              {activePiece && activePiece.shape.map((row, y) => 
                row.map((value, x) => {
                  if (value === 0) return null;
                  const boardX = activePiece.pos.x + x;
                  const boardY = activePiece.pos.y + y;
                  if (boardY < 0) return null;
                  return (
                    <div 
                      key={`active-${y}-${x}`} 
                      className="absolute"
                      style={{ 
                        width: '10%', 
                        height: '5%', 
                        left: `${boardX * 10}%`, 
                        top: `${boardY * 5}%` 
                      }}
                    >
                      <Block color={activePiece.color} type={activePiece.type} />
                    </div>
                  );
                })
              )}

              {/* Ghost Piece */}
              {activePiece && ghostY !== null && activePiece.shape.map((row, y) => 
                row.map((value, x) => {
                  if (value === 0) return null;
                  const boardX = activePiece.pos.x + x;
                  const boardY = ghostY + y;
                  if (boardY < 0) return null;
                  return (
                    <div 
                      key={`ghost-${y}-${x}`} 
                      className="absolute"
                      style={{ 
                        width: '10%', 
                        height: '5%', 
                        left: `${boardX * 10}%`, 
                        top: `${boardY * 5}%` 
                      }}
                    >
                      <Block color={activePiece.color} isGhost />
                    </div>
                  );
                })
              )}
            </div>

            {/* Overlays */}
            <AnimatePresence>
              {!dropTime && !gameOver && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-pink-500/20 backdrop-blur-sm flex items-center justify-center z-20"
                >
                  <button 
                    onClick={startGame}
                    className="bg-white text-pink-500 px-8 py-4 rounded-full font-black text-xl shadow-xl hover:scale-110 transition-transform flex items-center gap-2 border-4 border-pink-200"
                  >
                    <Play fill="currentColor" />
                    START!
                  </button>
                </motion.div>
              )}

              {gameOver && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute inset-0 bg-white/95 backdrop-blur-md flex flex-col items-center justify-center z-30 p-6 text-center overflow-y-auto"
                >
                  <div className="text-4xl font-black text-pink-600 mb-1">GAME OVER</div>
                  
                  <div className="bg-pink-50 p-4 rounded-2xl mb-4 w-full border-2 border-pink-100">
                    <div className="text-[10px] text-pink-400 uppercase font-bold mb-1">Final Score</div>
                    <div className="text-3xl font-black text-pink-600">{score.toLocaleString()}</div>
                  </div>

                  {!user ? (
                    <div className="w-full mb-6">
                      <p className="text-xs text-gray-500 mb-3">Login with Google to save your score!</p>
                      {authError && (
                        <div className="text-[10px] text-red-400 mb-2 font-bold bg-red-50 p-2 rounded-lg border border-red-100">
                          {authError}
                        </div>
                      )}
                      <button 
                        onClick={login}
                        className="w-full bg-white border-2 border-pink-200 text-pink-500 py-2 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-pink-50 transition-colors"
                      >
                        <User size={18} />
                        Login with Google
                      </button>
                    </div>
                  ) : !hasSubmitted ? (
                    <div className="w-full mb-6">
                      <div className="text-xs text-gray-500 mb-2 font-bold uppercase">Submit to Leaderboard</div>
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          placeholder="Your Name"
                          value={playerName}
                          onChange={(e) => setPlayerName(e.target.value.slice(0, 20))}
                          className="flex-1 bg-white border-2 border-pink-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-pink-400"
                        />
                        <button 
                          onClick={submitScore}
                          disabled={!playerName.trim() || isSubmitting}
                          className="bg-pink-500 text-white p-2 rounded-xl disabled:opacity-50"
                        >
                          <Send size={20} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-green-500 font-bold text-sm mb-6 flex items-center gap-1">
                      Score submitted! ✨
                    </div>
                  )}

                  <button 
                    onClick={startGame}
                    className="bg-pink-500 text-white px-8 py-3 rounded-full font-black text-lg shadow-xl hover:scale-105 transition-transform flex items-center gap-2 mb-4"
                  >
                    <RotateCcw size={20} />
                    TRY AGAIN
                  </button>

                  <div className="w-full">
                    <div className="text-[10px] text-pink-400 uppercase font-bold mb-2">Top 3 Scores</div>
                    <div className="flex flex-col gap-1">
                      {leaderboard.slice(0, 3).map((entry, i) => (
                        <div key={entry.id} className="flex justify-between text-xs bg-pink-50/50 p-2 rounded-lg">
                          <span className="font-bold text-gray-600">{i+1}. {entry.playerName}</span>
                          <span className="font-black text-pink-500">{entry.score.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {isPaused && !gameOver && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 bg-white/60 backdrop-blur-sm flex flex-col items-center justify-center z-20"
                >
                  <div className="text-4xl font-black text-pink-500 mb-6">PAUSED</div>
                  <button 
                    onClick={() => {
                      setIsPaused(false);
                      setDropTime(INITIAL_DROP_TIME * Math.pow(SPEED_INCREMENT, level - 1));
                    }}
                    className="bg-white text-pink-500 p-6 rounded-full shadow-2xl hover:scale-110 transition-transform border-4 border-pink-200"
                  >
                    <Play size={32} fill="currentColor" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Panel: Next Piece & Controls */}
        <div className="flex flex-col gap-4 w-full md:w-48 order-3">
          <div className="bg-white/80 backdrop-blur-sm p-4 rounded-3xl shadow-lg border-4 border-pink-200">
            <div className="text-pink-500 font-bold uppercase tracking-wider text-xs mb-4 text-center">Next Piece</div>
            <div className="h-24 flex items-center justify-center">
              <div className="relative w-16 h-16">
                {nextPiece.shape.map((row, y) => 
                  row.map((value, x) => {
                    if (value === 0) return null;
                    return (
                      <div 
                        key={`next-${y}-${x}`} 
                        className="absolute"
                        style={{ 
                          width: '25%', 
                          height: '25%', 
                          left: `${x * 25}%`, 
                          top: `${y * 25}%` 
                        }}
                      >
                        <Block color={nextPiece.color} type={nextPiece.type} />
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm p-4 rounded-3xl shadow-lg border-4 border-pink-200">
            <div className="text-pink-500 font-bold uppercase tracking-wider text-xs mb-3 text-center">Leaderboard</div>
            <div className="flex flex-col gap-2">
              {leaderboard.slice(0, 5).map((entry, i) => (
                <div key={entry.id} className="flex items-center justify-between text-[10px] border-b border-pink-50 pb-1 last:border-0">
                  <div className="flex items-center gap-1 truncate max-w-[100px]">
                    <span className="font-bold text-gray-400">{i+1}.</span>
                    {entry.photoURL && (
                      <img src={entry.photoURL} alt="" className="w-4 h-4 rounded-full" referrerPolicy="no-referrer" />
                    )}
                    <span className="font-bold text-gray-600 truncate">{entry.playerName}</span>
                  </div>
                  <span className="font-black text-pink-500">{entry.score.toLocaleString()}</span>
                </div>
              ))}
              {leaderboard.length === 0 && <div className="text-[10px] text-gray-400 text-center italic">No scores yet!</div>}
            </div>
          </div>

          <div className="flex flex-row md:flex-col gap-2">
            <button 
              onClick={() => setIsPaused(prev => !prev)}
              className="flex-1 bg-white/80 backdrop-blur-sm p-4 rounded-2xl shadow-md border-2 border-pink-100 text-pink-500 hover:bg-pink-50 transition-colors flex items-center justify-center gap-2 font-bold"
            >
              {isPaused ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
            <button 
              onClick={startGame}
              className="flex-1 bg-white/80 backdrop-blur-sm p-4 rounded-2xl shadow-md border-2 border-pink-100 text-pink-500 hover:bg-pink-50 transition-colors flex items-center justify-center gap-2 font-bold"
            >
              <RotateCcw size={20} />
              Reset
            </button>
          </div>

          {/* Mobile Controls */}
          <div className="md:hidden grid grid-cols-3 gap-2 mt-4">
            <div />
            <button onClick={() => rotatePiece()} className="bg-white p-4 rounded-2xl shadow-md text-pink-500 flex justify-center"><ArrowUp /></button>
            <div />
            <button onClick={() => movePiece(-1, 0)} className="bg-white p-4 rounded-2xl shadow-md text-pink-500 flex justify-center"><ArrowLeft /></button>
            <button onClick={() => drop()} className="bg-white p-4 rounded-2xl shadow-md text-pink-500 flex justify-center"><ArrowDown /></button>
            <button onClick={() => movePiece(1, 0)} className="bg-white p-4 rounded-2xl shadow-md text-pink-500 flex justify-center"><ArrowRight /></button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-12 text-pink-300 font-medium text-sm tracking-widest uppercase flex items-center gap-2">
        Made with <motion.span animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 2 }}>💖</motion.span> for Kawaii Gamers
      </div>
    </div>
  );
}
