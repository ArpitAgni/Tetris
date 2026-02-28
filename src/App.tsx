import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Play, RotateCcw, Pause, ArrowLeft, ArrowRight, ArrowDown, ArrowUp } from 'lucide-react';

// --- Constants & Types ---
const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;

type TetrominoType = 'I' | 'J' | 'L' | 'O' | 'S' | 'T' | 'Z';

interface Tetromino {
  shape: number[][];
  color: string;
}

const TETROMINOES: Record<TetrominoType, Tetromino> = {
  I: { shape: [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]], color: 'bg-cyan-400' },
  J: { shape: [[1,0,0], [1,1,1], [0,0,0]], color: 'bg-blue-500' },
  L: { shape: [[0,0,1], [1,1,1], [0,0,0]], color: 'bg-orange-500' },
  O: { shape: [[1,1], [1,1]], color: 'bg-yellow-400' },
  S: { shape: [[0,1,1], [1,1,0], [0,0,0]], color: 'bg-green-500' },
  T: { shape: [[0,1,0], [1,1,1], [0,0,0]], color: 'bg-purple-500' },
  Z: { shape: [[1,1,0], [0,1,1], [0,0,0]], color: 'bg-red-500' },
};

const TETROMINO_KEYS = Object.keys(TETROMINOES) as TetrominoType[];

type BoardCell = {
  value: number;
  color: string;
};

type BoardState = BoardCell[][];

const createEmptyBoard = (): BoardState =>
  Array.from({ length: BOARD_HEIGHT }, () =>
    Array.from({ length: BOARD_WIDTH }, () => ({ value: 0, color: 'bg-zinc-900' }))
  );

const randomTetromino = () => {
  const key = TETROMINO_KEYS[Math.floor(Math.random() * TETROMINO_KEYS.length)];
  return TETROMINOES[key];
};

// --- Custom Hooks ---
function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (delay !== null) {
      const id = setInterval(() => savedCallback.current(), delay);
      return () => clearInterval(id);
    }
  }, [delay]);
}

// --- Main Component ---
export default function App() {
  const [board, setBoard] = useState<BoardState>(createEmptyBoard());
  const [player, setPlayer] = useState({
    pos: { x: 0, y: 0 },
    tetromino: TETROMINOES.I,
  });
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [lines, setLines] = useState(0);
  const [dropTime, setDropTime] = useState<number | null>(null);
  const [gameStarted, setGameStarted] = useState(false);

  const checkCollision = (
    playerPos: { x: number; y: number },
    tetromino: Tetromino,
    boardState: BoardState,
    moveX: number,
    moveY: number
  ) => {
    for (let y = 0; y < tetromino.shape.length; y += 1) {
      for (let x = 0; x < tetromino.shape[y].length; x += 1) {
        if (tetromino.shape[y][x] !== 0) {
          if (
            !boardState[y + playerPos.y + moveY] ||
            !boardState[y + playerPos.y + moveY][x + playerPos.x + moveX] ||
            boardState[y + playerPos.y + moveY][x + playerPos.x + moveX].value !== 0
          ) {
            return true;
          }
        }
      }
    }
    return false;
  };

  const updatePlayerPos = ({ x, y }: { x: number; y: number }) => {
    setPlayer((prev) => ({
      ...prev,
      pos: { x: prev.pos.x + x, y: prev.pos.y + y },
    }));
  };

  const resetPlayer = useCallback(() => {
    setPlayer({
      pos: { x: BOARD_WIDTH / 2 - 2, y: 0 },
      tetromino: randomTetromino(),
    });
  }, []);

  const rotate = (matrix: number[][], dir: number) => {
    const rotatedTetro = matrix.map((_, index) =>
      matrix.map((col) => col[index])
    );
    if (dir > 0) return rotatedTetro.map((row) => row.reverse());
    return rotatedTetro.reverse();
  };

  const playerRotate = (dir: number) => {
    const clonedPlayer = JSON.parse(JSON.stringify(player));
    clonedPlayer.tetromino.shape = rotate(clonedPlayer.tetromino.shape, dir);

    const pos = clonedPlayer.pos.x;
    let offset = 1;
    while (checkCollision(clonedPlayer.pos, clonedPlayer.tetromino, board, 0, 0)) {
      clonedPlayer.pos.x += offset;
      offset = -(offset + (offset > 0 ? 1 : -1));
      if (offset > clonedPlayer.tetromino.shape[0].length) {
        rotate(clonedPlayer.tetromino.shape, -dir);
        clonedPlayer.pos.x = pos;
        return;
      }
    }
    setPlayer(clonedPlayer);
  };

  const drop = () => {
    if (!checkCollision(player.pos, player.tetromino, board, 0, 1)) {
      updatePlayerPos({ x: 0, y: 1 });
    } else {
      if (player.pos.y < 1) {
        setGameOver(true);
        setDropTime(null);
        return;
      }
      
      // Merge piece to board
      const newBoard = board.map(row => [...row]);
      player.tetromino.shape.forEach((row, y) => {
        row.forEach((value, x) => {
          if (value !== 0) {
            const boardY = y + player.pos.y;
            const boardX = x + player.pos.x;
            if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
              newBoard[boardY][boardX] = {
                value: 1,
                color: player.tetromino.color,
              };
            }
          }
        });
      });

      // Sweep rows
      let linesCleared = 0;
      const sweptBoard = newBoard.reduce((ack, row) => {
        if (row.findIndex((cell) => cell.value === 0) === -1) {
          linesCleared += 1;
          ack.unshift(new Array(BOARD_WIDTH).fill({ value: 0, color: 'bg-zinc-900' }));
          return ack;
        }
        ack.push(row);
        return ack;
      }, [] as BoardState);

      if (linesCleared > 0) {
        setScore((prev) => prev + [40, 100, 300, 1200][linesCleared - 1] * level);
        setLines((prev) => {
          const newLines = prev + linesCleared;
          if (newLines > level * 10) {
            setLevel((l) => l + 1);
            setDropTime(1000 / (level + 1) + 200);
          }
          return newLines;
        });
      }

      setBoard(sweptBoard);
      resetPlayer();
    }
  };

  const dropPlayer = () => {
    setDropTime(null);
    drop();
  };

  const movePlayer = (dir: number) => {
    if (!checkCollision(player.pos, player.tetromino, board, dir, 0)) {
      updatePlayerPos({ x: dir, y: 0 });
    }
  };

  useInterval(() => {
    drop();
  }, dropTime);

  useEffect(() => {
    const move = (e: KeyboardEvent) => {
      if (!gameOver && !isPaused && gameStarted) {
        if (e.keyCode === 37) {
          movePlayer(-1);
        } else if (e.keyCode === 39) {
          movePlayer(1);
        } else if (e.keyCode === 40) {
          dropPlayer();
        } else if (e.keyCode === 38) {
          playerRotate(1);
        }
      }
    };

    const keyUp = (e: KeyboardEvent) => {
      if (!gameOver && !isPaused && gameStarted) {
        if (e.keyCode === 40) {
          setDropTime(1000 / (level + 1) + 200);
        }
      }
    };

    window.addEventListener('keydown', move);
    window.addEventListener('keyup', keyUp);
    return () => {
      window.removeEventListener('keydown', move);
      window.removeEventListener('keyup', keyUp);
    };
  }, [player, board, gameOver, isPaused, gameStarted, level, dropTime]);

  const startGame = () => {
    setBoard(createEmptyBoard());
    setDropTime(1000);
    resetPlayer();
    setGameOver(false);
    setIsPaused(false);
    setScore(0);
    setLevel(1);
    setLines(0);
    setGameStarted(true);
  };

  const pauseGame = () => {
    if (gameOver || !gameStarted) return;
    if (isPaused) {
      setIsPaused(false);
      setDropTime(1000 / (level + 1) + 200);
    } else {
      setIsPaused(true);
      setDropTime(null);
    }
  };

  // Render board with current player piece overlay
  const renderBoard = () => {
    const displayBoard = board.map(row => [...row]);
    
    if (gameStarted && !gameOver) {
      player.tetromino.shape.forEach((row, y) => {
        row.forEach((value, x) => {
          if (value !== 0) {
            const boardY = y + player.pos.y;
            const boardX = x + player.pos.x;
            if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
              displayBoard[boardY][boardX] = {
                value: 1,
                color: player.tetromino.color,
              };
            }
          }
        });
      });
    }

    return displayBoard;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center font-sans p-4">
      <div className="max-w-4xl w-full flex flex-col md:flex-row gap-8 items-center md:items-start justify-center">
        
        {/* Left Panel - Stats */}
        <div className="flex flex-col gap-4 w-full md:w-48 order-2 md:order-1">
          <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 shadow-lg">
            <h2 className="text-zinc-400 text-xs uppercase tracking-wider font-semibold mb-1">Score</h2>
            <p className="text-2xl font-mono text-emerald-400">{score}</p>
          </div>
          <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 shadow-lg">
            <h2 className="text-zinc-400 text-xs uppercase tracking-wider font-semibold mb-1">Level</h2>
            <p className="text-2xl font-mono text-cyan-400">{level}</p>
          </div>
          <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 shadow-lg">
            <h2 className="text-zinc-400 text-xs uppercase tracking-wider font-semibold mb-1">Lines</h2>
            <p className="text-2xl font-mono text-purple-400">{lines}</p>
          </div>
          
          <div className="mt-4 flex flex-col gap-2">
            <button
              onClick={startGame}
              className="flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold py-3 px-4 rounded-xl transition-colors"
            >
              {gameOver || !gameStarted ? <Play size={18} /> : <RotateCcw size={18} />}
              {gameOver || !gameStarted ? 'Start Game' : 'Restart'}
            </button>
            
            <button
              onClick={pauseGame}
              disabled={!gameStarted || gameOver}
              className="flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-100 font-bold py-3 px-4 rounded-xl transition-colors"
            >
              {isPaused ? <Play size={18} /> : <Pause size={18} />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Center - Game Board */}
        <div className="relative order-1 md:order-2">
          <div 
            className="bg-zinc-900 p-2 rounded-xl border-2 border-zinc-800 shadow-2xl"
            style={{
              display: 'grid',
              gridTemplateRows: `repeat(${BOARD_HEIGHT}, minmax(0, 1fr))`,
              gridTemplateColumns: `repeat(${BOARD_WIDTH}, minmax(0, 1fr))`,
              gap: '1px',
              width: 'min(80vw, 300px)',
              height: 'min(160vw, 600px)',
            }}
          >
            {renderBoard().map((row, y) =>
              row.map((cell, x) => (
                <div
                  key={`${y}-${x}`}
                  className={`w-full h-full rounded-sm ${cell.color} ${cell.value ? 'shadow-[inset_0_0_8px_rgba(0,0,0,0.3)]' : ''}`}
                />
              ))
            )}
          </div>

          {/* Overlays */}
          {gameOver && (
            <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center z-10">
              <h2 className="text-4xl font-black text-red-500 mb-2">GAME OVER</h2>
              <p className="text-zinc-300 mb-6">Final Score: {score}</p>
              <button
                onClick={startGame}
                className="bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold py-2 px-6 rounded-lg transition-colors"
              >
                Play Again
              </button>
            </div>
          )}
          
          {isPaused && !gameOver && (
            <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm rounded-xl flex items-center justify-center z-10">
              <h2 className="text-3xl font-bold tracking-widest text-zinc-100">PAUSED</h2>
            </div>
          )}
          
          {!gameStarted && !gameOver && (
            <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center z-10 p-6 text-center">
              <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-4">
                TETRIS
              </h1>
              <p className="text-zinc-400 text-sm mb-6">
                Use arrow keys to move and rotate.<br/>
                Up arrow to rotate.<br/>
                Down arrow to drop faster.
              </p>
              <button
                onClick={startGame}
                className="bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold py-3 px-8 rounded-xl transition-colors shadow-lg shadow-emerald-500/20"
              >
                Start Playing
              </button>
            </div>
          )}
        </div>

        {/* Right Panel / Mobile Controls */}
        <div className="flex flex-col gap-4 w-full md:w-48 order-3">
          <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 shadow-lg hidden md:block">
            <h2 className="text-zinc-400 text-xs uppercase tracking-wider font-semibold mb-3">Controls</h2>
            <div className="space-y-2 text-sm text-zinc-300">
              <div className="flex justify-between"><span>← →</span><span>Move</span></div>
              <div className="flex justify-between"><span>↑</span><span>Rotate</span></div>
              <div className="flex justify-between"><span>↓</span><span>Drop</span></div>
            </div>
          </div>

          {/* Mobile On-screen Controls */}
          <div className="md:hidden grid grid-cols-3 gap-2 mt-4 max-w-[250px] mx-auto w-full">
            <div />
            <button 
              className="bg-zinc-800 active:bg-zinc-700 p-4 rounded-xl flex items-center justify-center"
              onClick={() => playerRotate(1)}
            >
              <ArrowUp size={24} />
            </button>
            <div />
            <button 
              className="bg-zinc-800 active:bg-zinc-700 p-4 rounded-xl flex items-center justify-center"
              onClick={() => movePlayer(-1)}
            >
              <ArrowLeft size={24} />
            </button>
            <button 
              className="bg-zinc-800 active:bg-zinc-700 p-4 rounded-xl flex items-center justify-center"
              onClick={dropPlayer}
            >
              <ArrowDown size={24} />
            </button>
            <button 
              className="bg-zinc-800 active:bg-zinc-700 p-4 rounded-xl flex items-center justify-center"
              onClick={() => movePlayer(1)}
            >
              <ArrowRight size={24} />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
