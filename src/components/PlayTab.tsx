import { useState, useEffect, useRef, CSSProperties } from 'react';
import { motion } from 'motion/react';
import { User, Cpu, RotateCcw, Undo2, Award, Zap, ShieldAlert, BookOpen, LogOut } from 'lucide-react';
import { ThemeConfig, MatchMode, AIDifficulty, BoardState, Player, GameStats, MatchHistoryItem } from '../types';
import { playSound } from '../lib/audio';
import { saveMatchToCloud, createOnlineRoom, joinOnlineRoom, subscribeToRoom, updateRoom } from '../lib/firebase';

interface Particle {
  id: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  color: string;
  size: number;
  angle: number;
  speed: number;
  delay: number;
  shape: 'circle' | 'square' | 'ring';
}

interface PlayTabProps {
  theme: ThemeConfig;
  soundEnabled: boolean;
  userStats: GameStats;
  updateUserStats: (updater: (prev: GameStats) => GameStats) => void;
  playerXName: string;
  setPlayerXName: (name: string) => void;
  playerOName: string;
  setPlayerOName: (name: string) => void;
  addHistoryItem: (item: MatchHistoryItem) => void;
  onOpenRules: () => void;
  onOpenStatsDetails: (winner: 'X' | 'O' | 'DRAW', board: BoardState, turns: number, duration: number) => void;
}

export default function PlayTab({
  theme,
  soundEnabled,
  userStats,
  updateUserStats,
  playerXName,
  setPlayerXName,
  playerOName,
  setPlayerOName,
  addHistoryItem,
  onOpenRules,
  onOpenStatsDetails,
}: PlayTabProps) {
  // Game screens: 'SETUP' | 'PLAYING'
  const [gameState, setGameState] = useState<'SETUP' | 'PLAYING'>('SETUP');
  
  // Game Setup State
  const [matchMode, setMatchMode] = useState<MatchMode>('AI');
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('IMPOSSIBLE');

  // Active Match State
  const [board, setBoard] = useState<BoardState>(Array(9).fill(null));
  const [turn, setTurn] = useState<Player>('X');
  const [isAiThinking, setIsAiThinking] = useState(false);
  
  // Match history list of moves for undo
  const [moveHistory, setMoveHistory] = useState<BoardState[]>([]);
  
  // Running score of current series session
  const [seriesScore, setSeriesScore] = useState({ X: 0, O: 0, draws: 0 });
  const [gameStartTime, setGameStartTime] = useState<number>(0);
  const [totalTurnTime, setTotalTurnTime] = useState(0);
  const [turnsCount, setTurnsCount] = useState(0);

  // Outcome Screen State
  const [showOutcome, setShowOutcome] = useState(false);
  const [matchWinner, setMatchWinner] = useState<Player | 'DRAW' | null>(null);
  const [winningLine, setWinningLine] = useState<number[] | null>(null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [autoPlayCountdown, setAutoPlayCountdown] = useState<number | null>(null);

  // Online Multiplayer State
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [isRoomCreator, setIsRoomCreator] = useState<boolean>(false);
  const [onlinePlayerRole, setOnlinePlayerRole] = useState<'X' | 'O' | null>(null);
  const [roomStatus, setRoomStatus] = useState<'WAITING' | 'PLAYING' | 'FINISHED' | 'ABANDONED' | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [rematchVoteX, setRematchVoteX] = useState<boolean>(false);
  const [rematchVoteO, setRematchVoteO] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const handleExitOnlineRoom = async () => {
    playSound('click', soundEnabled);
    if (roomCode) {
      try {
        await updateRoom(roomCode, { status: 'ABANDONED' });
      } catch (e) {
        console.error(e);
      }
    }
    setRoomCode(null);
    setIsRoomCreator(false);
    setOnlinePlayerRole(null);
    setRoomStatus(null);
    setGameState('SETUP');
    setShowOutcome(false);
    setAutoPlayCountdown(null);
  };

  const handleCreateRoom = async () => {
    if (!playerXName.trim()) {
      setPlayerXName('Lead_Strategist');
    }
    setIsConnecting(true);
    setOnlineError(null);
    try {
      const code = await createOnlineRoom(playerXName.trim() || 'Lead_Strategist');
      setRoomCode(code);
      setIsRoomCreator(true);
      setOnlinePlayerRole('X');
      setRoomStatus('WAITING');
    } catch (err: any) {
      setOnlineError("Failed to create room: " + err.message);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!joinCodeInput.trim()) return;
    if (!playerXName.trim()) {
      setPlayerXName('Lead_Strategist');
    }
    setIsConnecting(true);
    setOnlineError(null);
    try {
      const code = joinCodeInput.trim().toUpperCase();
      const roomData = await joinOnlineRoom(code, playerXName.trim() || 'Lead_Strategist');
      setRoomCode(code);
      setIsRoomCreator(false);
      setOnlinePlayerRole('O');
      setRoomStatus('PLAYING');
      setPlayerXName(roomData.hostName);
      setPlayerOName(playerXName.trim() || 'Lead_Strategist');
      setGameState('PLAYING');
      setGameStartTime(Date.now());
    } catch (err: any) {
      setOnlineError(err.message || "Failed to join room.");
    } finally {
      setIsConnecting(false);
    }
  };

  // Subscribe to real-time online game room updates
  useEffect(() => {
    if (matchMode !== 'ONLINE' || !roomCode) return;

    let previousBoard: BoardState = Array(9).fill(null);

    const unsubscribe = subscribeToRoom(
      roomCode,
      (roomData) => {
        if (!roomData) return;

        // Sync names
        if (roomData.hostName) {
          setPlayerXName(roomData.hostName);
          if (roomData.guestName) {
            setPlayerOName(roomData.guestName);
          }
        }

        // Sync state: board, turn, status
        setBoard(roomData.board);
        setTurn(roomData.turn);
        setRoomStatus(roomData.status);
        setRematchVoteX(roomData.rematchVoteX || false);
        setRematchVoteO(roomData.rematchVoteO || false);

        // Sync series scores
        setSeriesScore({
          X: roomData.seriesScoreX || 0,
          O: roomData.seriesScoreO || 0,
          draws: roomData.seriesScoreDraws || 0,
        });

        // Match start condition: transitioned from WAITING to PLAYING
        if (roomData.status === 'PLAYING' && gameState === 'SETUP') {
          setGameState('PLAYING');
          setGameStartTime(Date.now());
          playSound('click', soundEnabled);
        }

        // Handle moves sound playing
        const changedIndex = roomData.board.findIndex((cell: any, i: number) => cell !== previousBoard[i]);
        if (changedIndex !== -1 && roomData.board[changedIndex] !== null) {
          const movePlayer = roomData.board[changedIndex];
          playSound(movePlayer === 'X' ? 'click_x' : 'click_o', soundEnabled);
        }
        previousBoard = [...roomData.board];

        // Sync winner state and handle match over
        if (roomData.status === 'FINISHED' && roomData.winner) {
          if (!matchWinner) {
            setMatchWinner(roomData.winner);
            setWinningLine(roomData.winningLine || null);
            if (roomData.winner !== 'DRAW') {
              spawnExplosion(roomData.winner, roomData.winningLine);
            }
            // Win/Loss Audio
            if (roomData.winner === 'DRAW') {
              playSound('draw', soundEnabled);
            } else {
              const isMeWinner = (roomData.winner === 'X' && isRoomCreator) || (roomData.winner === 'O' && !isRoomCreator);
              playSound(isMeWinner ? 'win' : 'lose', soundEnabled);
            }

            // Update stats locally
            const duration = 5;
            const finalTurns = roomData.board.filter((c: any) => c !== null).length;
            updateUserStats(prev => {
              const isMeWinner = (roomData.winner === 'X' && isRoomCreator) || (roomData.winner === 'O' && !isRoomCreator);
              const isMeLoser = (roomData.winner === 'O' && isRoomCreator) || (roomData.winner === 'X' && !isRoomCreator);
              const isDraw = roomData.winner === 'DRAW';
              const nextStreak = isMeWinner ? prev.currentStreak + 1 : (isMeLoser ? 0 : prev.currentStreak);
              const maxStreak = Math.max(prev.maxStreak, nextStreak);
              return {
                gamesPlayed: prev.gamesPlayed + 1,
                winsX: prev.winsX + (isMeWinner ? 1 : 0),
                winsO: prev.winsO + (isMeLoser ? 1 : 0),
                draws: prev.draws + (isDraw ? 1 : 0),
                currentStreak: nextStreak,
                maxStreak: maxStreak,
                totalTurnTimeSecs: prev.totalTurnTimeSecs + duration,
                totalTurns: prev.totalTurns + finalTurns
              };
            });

            // Set countdown and show outcome
            setShowOutcome(true);
            setAutoPlayCountdown(10);
          }
        } else if (roomData.status === 'PLAYING') {
          // Reset conditions: transitioned back from FINISHED or WAITING
          if (matchWinner) {
            setMatchWinner(null);
            setWinningLine(null);
            setShowOutcome(false);
            setAutoPlayCountdown(null);
            setParticles([]);
          }
        } else if (roomData.status === 'ABANDONED') {
          setOnlineError("Opponent exited or disconnected.");
          handleExitOnlineRoom();
        }

        // Rematch logic trigger (if both voted, creator resets the board in Firestore)
        if (roomData.status === 'FINISHED' && roomData.rematchVoteX && roomData.rematchVoteO && isRoomCreator) {
          updateRoom(roomCode, {
            board: Array(9).fill(null),
            turn: 'X',
            status: 'PLAYING',
            winner: null,
            winningLine: null,
            rematchVoteX: false,
            rematchVoteO: false,
            autoPlayCountdown: null
          });
        }
      },
      (err) => {
        setOnlineError("Connection lost. Please try again.");
      }
    );

    return () => {
      unsubscribe();
    };
  }, [matchMode, roomCode, isRoomCreator, matchWinner, gameState, soundEnabled]);

  const spawnExplosion = (winner: Player, line: number[] | null = null) => {
    const colorPalette = winner === 'X'
      ? [theme.colorX, '#ffffff', theme.colorX + 'bb', '#93c5fd', '#3b82f6', '#06b6d4']
      : [theme.colorO, '#ffffff', theme.colorO + 'bb', '#fbcfe8', '#ec4899', '#f472b6'];

    const newParticles: Particle[] = [];
    let idCounter = 0;

    const addBurst = (sx: number, sy: number, count: number, forceMultiplier: number = 1.0) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (30 + Math.random() * 160) * forceMultiplier; // Distance to travel outwards
        const size = 3 + Math.random() * 8; // size in px
        const delay = Math.random() * 0.15; // staggered start for continuous burst feel
        const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
        const shapes: ('circle' | 'square' | 'ring')[] = ['circle', 'circle', 'square', 'ring'];
        const shape = shapes[Math.floor(Math.random() * shapes.length)];

        newParticles.push({
          id: Date.now() + idCounter++,
          startX: sx,
          startY: sy,
          x: Math.cos(angle) * speed,
          y: Math.sin(angle) * speed,
          color,
          size,
          angle,
          speed,
          delay,
          shape
        });
      }
    };

    // 1. Core explosion at the center of the grid (0,0)
    addBurst(0, 0, 45, 1.3);

    // 2. Extra bursts and shockwaves on each of the winning cells
    if (line && line.length > 0) {
      line.forEach((cellIdx) => {
        // Calculate offset relative to 3x3 grid center (0,0)
        const row = Math.floor(cellIdx / 3);
        const col = cellIdx % 3;
        const sx = (col - 1) * 96;
        const sy = (row - 1) * 96;

        // Small explosive burst at cell center
        addBurst(sx, sy, 18, 0.85);

        // Add an expanding shockwave ring
        newParticles.push({
          id: Date.now() + idCounter++,
          startX: sx,
          startY: sy,
          x: 0,
          y: 0,
          color: winner === 'X' ? theme.colorX : theme.colorO,
          size: 20,
          angle: 0,
          speed: 0,
          delay: 0,
          shape: 'ring'
        });
      });
    }

    setParticles(newParticles);
  };

  // Standard Winning Combinations
  const WINNING_COMBOS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
    [0, 4, 8], [2, 4, 6]             // Diagonals
  ];

  // Check board state for a win or draw
  const checkWinner = (currentBoard: BoardState): { winner: Player | 'DRAW' | null; line: number[] | null } => {
    for (const combo of WINNING_COMBOS) {
      const [a, b, c] = combo;
      if (currentBoard[a] && currentBoard[a] === currentBoard[b] && currentBoard[a] === currentBoard[c]) {
        return { winner: currentBoard[a] as Player, line: combo };
      }
    }
    
    if (currentBoard.every(cell => cell !== null)) {
      return { winner: 'DRAW', line: null };
    }
    
    return { winner: null, line: null };
  };

  // Start a fresh series match
  const handleStartMatch = () => {
    playSound('click', soundEnabled);
    
    // Set default name if empty
    if (!playerXName.trim()) setPlayerXName('Lead_Strategist');
    if (matchMode === 'AI') {
      setPlayerOName('Stratos AI');
    } else if (!playerOName.trim() || playerOName === 'Stratos AI') {
      setPlayerOName('Chief_Director');
    }

    setBoard(Array(9).fill(null));
    setTurn('X');
    setMoveHistory([]);
    setWinningLine(null);
    setMatchWinner(null);
    setShowOutcome(false);
    setTurnsCount(0);
    setGameState('PLAYING');
    setGameStartTime(Date.now());
    setParticles([]);
  };

  // Player clicks a grid cell
  const handleCellClick = (index: number) => {
    if (board[index] || matchWinner || isAiThinking) return;

    if (matchMode === 'ONLINE') {
      if (turn !== onlinePlayerRole) {
        // Not my turn
        return;
      }
      
      const newBoard = [...board];
      newBoard[index] = onlinePlayerRole;
      
      const outcome = checkWinner(newBoard);
      if (outcome.winner) {
        const winner = outcome.winner;
        const line = outcome.line;
        
        const nextXScore = seriesScore.X + (winner === 'X' ? 1 : 0);
        const nextOScore = seriesScore.O + (winner === 'O' ? 1 : 0);
        const nextDraws = seriesScore.draws + (winner === 'DRAW' ? 1 : 0);
        
        updateRoom(roomCode!, {
          board: newBoard,
          status: 'FINISHED',
          winner: winner,
          winningLine: line,
          seriesScoreX: nextXScore,
          seriesScoreO: nextOScore,
          seriesScoreDraws: nextDraws,
          rematchVoteX: false,
          rematchVoteO: false
        });
      } else {
        const nextTurn = turn === 'X' ? 'O' : 'X';
        updateRoom(roomCode!, {
          board: newBoard,
          turn: nextTurn
        });
      }
      return;
    }

    // Standard local play or user's turn in AI Match
    makeMove(index, turn);
  };

  // Place mark X or O on coordinates
  const makeMove = (index: number, player: Player) => {
    const newBoard = [...board];
    newBoard[index] = player;

    // Log board to move history
    setMoveHistory(prev => [...prev, board]);
    setBoard(newBoard);
    setTurnsCount(prev => prev + 1);

    // Audio tone cue
    playSound(player === 'X' ? 'click_x' : 'click_o', soundEnabled);

    // Evaluate state
    const outcome = checkWinner(newBoard);
    if (outcome.winner) {
      handleMatchOver(outcome.winner, outcome.line, newBoard);
    } else {
      // Toggle Turn
      setTurn(player === 'X' ? 'O' : 'X');
    }
  };

  // Handle game end state
  const handleMatchOver = (winner: Player | 'DRAW', line: number[] | null, finalBoard: BoardState) => {
    setMatchWinner(winner);
    setWinningLine(line);

    // Trigger particle explosion if winner is not DRAW
    if (winner !== 'DRAW') {
      spawnExplosion(winner, line);
    }

    // Increment local series points
    if (winner === 'X') {
      setSeriesScore(prev => ({ ...prev, X: prev.X + 1 }));
      playSound('win', soundEnabled);
    } else if (winner === 'O') {
      setSeriesScore(prev => ({ ...prev, O: prev.O + 1 }));
      playSound(matchMode === 'AI' ? 'lose' : 'win', soundEnabled); // lose if AI wins in AI mode
    } else {
      setSeriesScore(prev => ({ ...prev, draws: prev.draws + 1 }));
      playSound('draw', soundEnabled);
    }

    // Dynamic stats update
    const duration = Math.round((Date.now() - gameStartTime) / 1000);
    const finalTurns = finalBoard.filter(c => c !== null).length;

    // Calculate updated lifetime stats
    updateUserStats(prev => {
      const isXWinner = winner === 'X';
      const isOWinner = winner === 'O';
      const isDraw = winner === 'DRAW';

      const nextStreak = isXWinner ? prev.currentStreak + 1 : (isOWinner ? 0 : prev.currentStreak);
      const maxStreak = Math.max(prev.maxStreak, nextStreak);

      return {
        gamesPlayed: prev.gamesPlayed + 1,
        winsX: prev.winsX + (isXWinner ? 1 : 0),
        winsO: prev.winsO + (isOWinner ? 1 : 0),
        draws: prev.draws + (isDraw ? 1 : 0),
        currentStreak: nextStreak,
        maxStreak: maxStreak,
        totalTurnTimeSecs: prev.totalTurnTimeSecs + duration,
        totalTurns: prev.totalTurns + finalTurns
      };
    });

    // Write to Sector logs (History)
    const logItem: MatchHistoryItem = {
      id: Math.random().toString(36).substr(2, 9),
      playerX: playerXName || 'Lead_Strategist',
      playerO: matchMode === 'AI' ? `Stratos AI [${aiDifficulty}]` : playerOName,
      winner: winner,
      scoreX: seriesScore.X + (winner === 'X' ? 1 : 0),
      scoreO: seriesScore.O + (winner === 'O' ? 1 : 0),
      date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      durationSecs: duration,
      turnsCount: finalTurns,
      mode: matchMode,
      difficulty: matchMode === 'AI' ? aiDifficulty : undefined
    };
    addHistoryItem(logItem);
    
    // Save to the real Firestore cloud database asynchronously
    saveMatchToCloud({
      playerX: playerXName || 'Lead_Strategist',
      playerO: matchMode === 'AI' ? `Stratos AI [${aiDifficulty}]` : playerOName,
      winner: winner,
      durationSecs: duration,
      turnsCount: finalTurns,
      mode: matchMode,
      difficulty: matchMode === 'AI' ? aiDifficulty : undefined
    });

    // Stagger victory banner display
    setTimeout(() => {
      setShowOutcome(true);
      setAutoPlayCountdown(10);
    }, 1200);
  };

  // Undo / rewind a move
  const handleUndoMove = () => {
    if (moveHistory.length === 0 || matchWinner || isAiThinking) return;

    playSound('undo', soundEnabled);

    if (matchMode === 'AI') {
      // In AI mode, undoing needs to rewind BOTH user move AND AI move (total of 2 boards back)
      if (moveHistory.length >= 2) {
        const targetBoard = moveHistory[moveHistory.length - 2];
        setBoard(targetBoard);
        setMoveHistory(prev => prev.slice(0, -2));
        setTurnsCount(prev => prev - 2);
      } else {
        // Only 1 move made total, rewind to empty
        setBoard(Array(9).fill(null));
        setMoveHistory([]);
        setTurnsCount(0);
      }
      setTurn('X');
    } else {
      // PVP Mode: Rewind 1 move back
      const targetBoard = moveHistory[moveHistory.length - 1];
      setBoard(targetBoard);
      setMoveHistory(prev => prev.slice(0, -1));
      setTurnsCount(prev => prev - 1);
      setTurn(turn === 'X' ? 'O' : 'X');
    }
  };

  // Reset current 3x3 board cleanly
  const handleResetBoard = () => {
    playSound('click', soundEnabled);
    setAutoPlayCountdown(null);

    if (matchMode === 'ONLINE' && roomCode) {
      if (onlinePlayerRole === 'X') {
        updateRoom(roomCode, { rematchVoteX: true });
      } else {
        updateRoom(roomCode, { rematchVoteO: true });
      }
      return;
    }

    setBoard(Array(9).fill(null));
    setTurn('X');
    setMoveHistory([]);
    setWinningLine(null);
    setMatchWinner(null);
    setShowOutcome(false);
    setTurnsCount(0);
    setGameStartTime(Date.now());
    setParticles([]);
  };

  // Exit match to setup
  const handleExitToSetup = () => {
    playSound('click', soundEnabled);
    setAutoPlayCountdown(null);
    if (matchMode === 'ONLINE') {
      handleExitOnlineRoom();
    } else {
      setGameState('SETUP');
      setSeriesScore({ X: 0, O: 0, draws: 0 });
      setShowOutcome(false);
    }
  };

  // Cancel automatic rematch
  const handleCancelAutoPlay = () => {
    playSound('click', soundEnabled);
    setAutoPlayCountdown(null);
  };

  // Auto-play countdown effect
  useEffect(() => {
    if (autoPlayCountdown === null) return;

    if (autoPlayCountdown <= 0) {
      handleResetBoard();
      return;
    }

    const timer = setTimeout(() => {
      setAutoPlayCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearTimeout(timer);
  }, [autoPlayCountdown]);

  // Trigger AI Move cycle
  useEffect(() => {
    if (gameState !== 'PLAYING' || matchMode !== 'AI' || turn !== 'O' || matchWinner || isAiThinking) return;

    setIsAiThinking(true);

    // AI thinking pause
    const thinkTime = 400 + Math.random() * 400; // 400-800ms
    const timer = setTimeout(() => {
      const aiMoveIndex = computeAIMove();
      if (aiMoveIndex !== -1) {
        makeMove(aiMoveIndex, 'O');
      }
      setIsAiThinking(false);
    }, thinkTime);

    return () => clearTimeout(timer);
  }, [gameState, matchMode, turn, board, matchWinner]);

  // AI moves calculations
  const computeAIMove = (): number => {
    const emptyIndices = board.map((cell, idx) => (cell === null ? idx : null)).filter(idx => idx !== null) as number[];
    if (emptyIndices.length === 0) return -1;

    // Tiered Difficulty Calculations
    if (aiDifficulty === 'EASY') {
      // 80% random, 20% block/win attempt
      if (Math.random() > 0.2) {
        return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
      }
    } else if (aiDifficulty === 'MEDIUM') {
      // 40% random, 60% strategic minimax
      if (Math.random() > 0.6) {
        return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
      }
    }

    // AI Strategic Rules (Minimax - Perfect Play)
    // First, check if AI can win immediately on this turn
    for (const idx of emptyIndices) {
      const copy = [...board];
      copy[idx] = 'O';
      if (checkWinner(copy).winner === 'O') return idx;
    }

    // Second, block immediate player X threat
    for (const idx of emptyIndices) {
      const copy = [...board];
      copy[idx] = 'X';
      if (checkWinner(copy).winner === 'X') return idx;
    }

    // Otherwise, calculate minimax values for best move
    let bestScore = -Infinity;
    let bestMove = emptyIndices[0];

    for (const idx of emptyIndices) {
      const copy = [...board];
      copy[idx] = 'O';
      const score = minimax(copy, 0, false);
      if (score > bestScore) {
        bestScore = score;
        bestMove = idx;
      }
    }

    return bestMove;
  };

  // Recursive Minimax Algorithm
  const minimax = (tempBoard: BoardState, depth: number, isMaximizing: boolean): number => {
    const result = checkWinner(tempBoard).winner;
    
    if (result === 'O') return 10 - depth;
    if (result === 'X') return depth - 10;
    if (result === 'DRAW') return 0;

    const emptyIndices = tempBoard.map((cell, idx) => (cell === null ? idx : null)).filter(idx => idx !== null) as number[];

    if (isMaximizing) {
      let bestScore = -Infinity;
      for (const idx of emptyIndices) {
        const copy = [...tempBoard];
        copy[idx] = 'O';
        const score = minimax(copy, depth + 1, false);
        bestScore = Math.max(bestScore, score);
      }
      return bestScore;
    } else {
      let bestScore = Infinity;
      for (const idx of emptyIndices) {
        const copy = [...tempBoard];
        copy[idx] = 'X';
        const score = minimax(copy, depth + 1, true);
        bestScore = Math.min(bestScore, score);
      }
      return bestScore;
    }
  };

  return (
    <div id="play-tab-container" className="relative w-full max-w-md mx-auto px-4 pt-4 pb-24 min-h-[85vh]">
      
      {/* ======================================= */}
      {/* SCREEN 1: MATCH LOBBY SETUP             */}
      {/* ======================================= */}
      {gameState === 'SETUP' && (
        <div className="flex flex-col gap-5">
          {/* Join Match Card container */}
          <div 
            id="setup-match-card"
            className="rounded-3xl border p-6 flex flex-col gap-5 relative overflow-hidden transition-all duration-300 hover:scale-[1.01]"
            style={{ 
              backgroundColor: theme.bgMedium,
              borderColor: 'rgba(255,255,255,0.05)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
            }}
          >
            {/* Hologram lines overlay */}
            <div className="absolute inset-0 grid-overlay opacity-10 pointer-events-none" />

            {/* Title block */}
            <div className="flex flex-col items-center text-center relative z-10">
              <h1 className={`text-2xl font-bold font-mono uppercase tracking-wider ${theme.textGlowXClass} ${theme.textXClass}`}>
                {matchMode === 'ONLINE' ? 'Multiplayer Sector' : 'Join the Match'}
              </h1>
              <p className="text-xs text-gray-400 font-mono mt-1">
                {matchMode === 'ONLINE' ? 'Align beacons or link with other strategic players.' : 'Enter your credentials to begin the strategic match.'}
              </p>
            </div>

            {/* Mode Select toggle */}
            <div className="flex flex-col gap-2 relative z-10">
              <span className="text-[10px] font-mono uppercase font-bold text-gray-500 tracking-widest">
                Match Protocol
              </span>
              <div className="grid grid-cols-3 gap-1 bg-black/40 p-1 rounded-xl border border-white/5">
                <button
                  id="mode-pvp-btn"
                  onClick={() => {
                    setMatchMode('PVP');
                    playSound('click', soundEnabled);
                  }}
                  className={`py-2 text-[10px] font-mono rounded-lg transition-all duration-300 ${
                    matchMode === 'PVP' ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                  }`}
                  style={{ backgroundColor: matchMode === 'PVP' ? theme.bgLight : 'transparent', color: matchMode === 'PVP' ? theme.colorX : undefined }}
                >
                  LOCAL PVP
                </button>
                <button
                  id="mode-ai-btn"
                  onClick={() => {
                    setMatchMode('AI');
                    playSound('click', soundEnabled);
                  }}
                  className={`py-2 text-[10px] font-mono rounded-lg transition-all duration-300 ${
                    matchMode === 'AI' ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                  }`}
                  style={{ backgroundColor: matchMode === 'AI' ? theme.bgLight : 'transparent', color: matchMode === 'AI' ? theme.colorX : undefined }}
                >
                  AI MATCH
                </button>
                <button
                  id="mode-online-btn"
                  onClick={() => {
                    setMatchMode('ONLINE');
                    playSound('click', soundEnabled);
                  }}
                  className={`py-2 text-[10px] font-mono rounded-lg transition-all duration-300 ${
                    matchMode === 'ONLINE' ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                  }`}
                  style={{ backgroundColor: matchMode === 'ONLINE' ? theme.bgLight : 'transparent', color: matchMode === 'ONLINE' ? theme.colorX : undefined }}
                >
                  ONLINE PVP
                </button>
              </div>
            </div>

            {matchMode === 'ONLINE' ? (
              roomCode ? (
                /* ONLINE WAITING LOBBY SCREEN */
                <div className="flex flex-col gap-5 relative z-10">
                  <div className="flex flex-col items-center text-center">
                    <div className="w-12 h-12 rounded-full border border-indigo-500/20 bg-indigo-950/20 flex items-center justify-center text-indigo-400 animate-pulse mb-3">
                      <Zap className="animate-spin" size={24} />
                    </div>
                    <h2 className="text-xl font-bold font-mono uppercase tracking-wider text-indigo-400 text-glow-indigo">
                      LOBBY ESTABLISHED
                    </h2>
                    <p className="text-xs text-gray-400 font-mono mt-1">
                      Share the quantum room code below with your opponent.
                    </p>
                  </div>

                  <div className="bg-black/40 border border-white/5 rounded-2xl p-5 flex flex-col items-center gap-3">
                    <span className="text-[10px] font-mono uppercase text-gray-500 tracking-widest font-bold">
                      Room Access Code
                    </span>
                    <div className="text-3xl font-mono font-bold tracking-widest text-white select-all border-b border-indigo-500/20 pb-1.5 px-4">
                      {roomCode}
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(roomCode);
                        playSound('click', soundEnabled);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="text-[10px] font-mono uppercase text-indigo-400 hover:text-indigo-300 font-bold tracking-wider cursor-pointer border border-indigo-500/10 px-3 py-1 rounded-lg bg-indigo-950/10 hover:bg-indigo-950/25 transition-all"
                    >
                      {copied ? 'Copied!' : 'Copy Code'}
                    </button>
                  </div>

                  <div className="flex flex-col items-center gap-1.5 py-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-xs font-mono text-gray-300">HOST: <span className="text-emerald-400 font-bold">{playerXName}</span></span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                      <span className="text-xs font-mono text-gray-400">WAITING FOR GUEST TO ALIGN...</span>
                    </div>
                  </div>

                  <button
                    onClick={handleExitOnlineRoom}
                    className="w-full py-3 rounded-xl border border-red-500/10 hover:border-red-500/20 bg-red-950/10 hover:bg-red-950/25 text-red-400 hover:text-red-300 font-mono text-xs uppercase tracking-widest transition-all duration-300 cursor-pointer"
                  >
                    DESTRUCT ROOM / EXIT LOBBY
                  </button>
                </div>
              ) : (
                /* ONLINE HOST / JOIN INPUTS */
                <div className="flex flex-col gap-5 relative z-10">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-mono uppercase font-bold text-gray-500 tracking-widest">
                      Your Username
                    </span>
                    <div className="relative">
                      <input
                        id="online-username-input"
                        type="text"
                        maxLength={15}
                        placeholder="Lead_Strategist"
                        value={playerXName === 'Quantum_Player' ? 'Lead_Strategist' : playerXName}
                        onChange={(e) => setPlayerXName(e.target.value)}
                        onKeyDown={() => playSound('hover', soundEnabled)}
                        className="w-full bg-black/45 border border-white/5 focus:border-indigo-500/40 px-9 py-2.5 rounded-xl font-mono text-xs tracking-wider outline-none text-gray-200 placeholder-gray-600 transition-all duration-300"
                        style={{ borderColor: playerXName ? theme.colorX + '30' : undefined }}
                      />
                      <div className={`absolute left-3.5 top-3 ${theme.textXClass}`}>X</div>
                    </div>
                  </div>

                  {onlineError && (
                    <div className="p-3 rounded-xl border border-red-500/20 bg-red-950/10 text-red-400 font-mono text-center text-xs animate-pulse">
                      {onlineError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4">
                    {/* Option 1: Host */}
                    <div className="border border-white/5 bg-white/5 p-4 rounded-2xl flex flex-col gap-3">
                      <span className="text-xs font-mono font-bold text-gray-300 uppercase tracking-wider">Host a Match</span>
                      <p className="text-[10px] text-gray-400 font-mono leading-relaxed">
                        Generate a secure room code and invite a friend to play.
                      </p>
                      <button
                        onClick={handleCreateRoom}
                        disabled={isConnecting}
                        className="w-full py-2.5 rounded-xl font-bold font-mono text-xs uppercase text-white transition-all bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
                        style={{
                          boxShadow: `0 0 10px rgba(79, 70, 229, 0.4)`
                        }}
                      >
                        {isConnecting ? "GENERATING BEACON..." : "CREATE ONLINE ROOM"}
                      </button>
                    </div>

                    {/* Option 2: Join */}
                    <div className="border border-white/5 bg-white/5 p-4 rounded-2xl flex flex-col gap-3">
                      <span className="text-xs font-mono font-bold text-gray-300 uppercase tracking-wider">Join a Match</span>
                      <p className="text-[10px] text-gray-400 font-mono leading-relaxed">
                        Enter a 6-character room access code to join.
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="ENTER CODE"
                          value={joinCodeInput}
                          onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                          className="flex-1 bg-black/45 border border-white/5 px-4 py-2.5 rounded-xl font-mono text-center text-xs tracking-widest outline-none text-white focus:border-emerald-500/40 uppercase"
                        />
                        <button
                          onClick={handleJoinRoom}
                          disabled={isConnecting || joinCodeInput.trim().length !== 6}
                          className="px-4 py-2.5 rounded-xl font-bold font-mono text-xs uppercase text-white transition-all bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          style={{
                            boxShadow: joinCodeInput.trim().length === 6 ? `0 0 10px rgba(16, 185, 129, 0.4)` : 'none'
                          }}
                        >
                          {isConnecting ? "ALIGNING..." : "JOIN"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            ) : (
              <>
                {/* AI DIFFICULTY SELECTION (Only visible in AI Match mode) */}
                {matchMode === 'AI' && (
                  <div className="flex flex-col gap-2 relative z-10">
                    <span className="text-[10px] font-mono uppercase font-bold text-gray-500 tracking-widest">
                      AI Defense Level
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 bg-black/30 p-1 rounded-xl">
                      {(['EASY', 'MEDIUM', 'IMPOSSIBLE'] as AIDifficulty[]).map((diff) => {
                        const isSelected = aiDifficulty === diff;
                        return (
                          <button
                            key={diff}
                            id={`difficulty-select-${diff.toLowerCase()}`}
                            onClick={() => {
                              setAiDifficulty(diff);
                              playSound('click', soundEnabled);
                            }}
                            className={`py-1.5 text-[10px] font-mono rounded-lg transition-all duration-300 ${
                              isSelected ? 'text-white font-bold' : 'text-gray-500 hover:text-gray-300'
                            }`}
                            style={{
                              backgroundColor: isSelected ? theme.bgLight : 'transparent',
                              color: isSelected ? (diff === 'IMPOSSIBLE' ? '#ff007f' : theme.colorX) : undefined
                            }}
                          >
                            {diff}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Inputs */}
                <div className="flex flex-col gap-3 relative z-10">
                  {/* Player X Name */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-mono uppercase font-bold text-gray-500 tracking-widest">
                      Player X Username
                    </span>
                    <div className="relative">
                      <input
                        id="username-x-input"
                        type="text"
                        maxLength={15}
                        placeholder="Lead_Strategist"
                        value={playerXName === 'Quantum_Player' ? 'Lead_Strategist' : playerXName}
                        onChange={(e) => setPlayerXName(e.target.value)}
                        onKeyDown={() => playSound('hover', soundEnabled)}
                        className="w-full bg-black/45 border border-white/5 focus:border-indigo-500/40 px-9 py-2.5 rounded-xl font-mono text-xs tracking-wider outline-none text-gray-200 placeholder-gray-600 transition-all duration-300"
                        style={{ borderColor: playerXName ? theme.colorX + '30' : undefined }}
                      />
                      <div className={`absolute left-3.5 top-3 ${theme.textXClass}`}>X</div>
                    </div>
                  </div>

                  {/* Player O Name */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-mono uppercase font-bold text-gray-500 tracking-widest">
                      Player O Username
                    </span>
                    <div className="relative">
                      <input
                        id="username-o-input"
                        type="text"
                        maxLength={15}
                        placeholder={matchMode === 'AI' ? 'Stratos AI' : 'Chief_Director'}
                        value={matchMode === 'AI' ? 'Stratos AI' : playerOName === 'Cyber AI' || playerOName === 'Neon_Runner' ? 'Chief_Director' : playerOName}
                        disabled={matchMode === 'AI'}
                        onChange={(e) => setPlayerOName(e.target.value)}
                        onKeyDown={() => playSound('hover', soundEnabled)}
                        className={`w-full bg-black/45 border px-9 py-2.5 rounded-xl font-mono text-xs tracking-wider outline-none transition-all duration-300 ${
                          matchMode === 'AI' 
                            ? 'border-white/5 text-gray-500 cursor-not-allowed bg-black/20' 
                            : 'border-white/5 focus:border-emerald-500/40 text-gray-200'
                        }`}
                      />
                      <div className={`absolute left-3.5 top-3 ${matchMode === 'AI' ? 'text-gray-600' : theme.textOClass}`}>O</div>
                    </div>
                  </div>
                </div>

                {/* Launch button */}
                <button
                  id="start-match-btn"
                  onClick={handleStartMatch}
                  className={`w-full py-3.5 rounded-2xl font-bold font-mono text-sm tracking-widest uppercase text-white hover:opacity-95 transition-all duration-300 shadow-lg relative z-10 cursor-pointer ${theme.bgXClass}`}
                  style={{
                    backgroundColor: theme.colorX,
                    boxShadow: `0 0 15px ${theme.colorX}40`,
                    textShadow: '0 0 3px rgba(255,255,255,0.4)'
                  }}
                >
                  START MATCH
                </button>
              </>
            )}


          </div>


        </div>
      )}


      {/* ======================================= */}
      {/* SCREEN 2: ACTIVE MATCH BOARD            */}
      {/* ======================================= */}
      {gameState === 'PLAYING' && (
        <div className="flex flex-col gap-4">
          
          {/* Header Bar */}
          <div className="flex items-center justify-between px-1">
            {/* Status turn details */}
            <div className="flex flex-col items-start text-left">
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">
                CURRENT TURN
              </span>
              <h2 className={`text-lg font-bold font-mono uppercase tracking-wider ${
                matchWinner 
                  ? 'text-gray-400' 
                  : isAiThinking 
                    ? 'text-yellow-400' 
                    : turn === 'X' 
                      ? `${theme.textXClass} ${theme.textGlowXClass}` 
                      : `${theme.textOClass} ${theme.textGlowOClass}`
              }`}>
                {matchWinner 
                  ? 'Match Closed' 
                  : isAiThinking 
                    ? 'STRATOS AI THINKING...' 
                    : matchMode === 'ONLINE'
                      ? (turn === onlinePlayerRole ? `YOUR TURN (${onlinePlayerRole})` : `${turn === 'X' ? playerXName : playerOName}'S TURN`)
                      : `${turn === 'X' ? playerXName : playerOName}'s Turn`}
              </h2>
            </div>

            {/* Score box */}
            <div 
              className="rounded-xl border border-white/5 px-4 py-2 flex gap-4 font-mono bg-black/35 text-xs select-none shadow-md"
              style={{ borderColor: theme.colorX + '15' }}
            >
              <div className="flex flex-col items-center">
                <span className="text-gray-500 font-bold uppercase text-[9px] tracking-wider">
                  {matchMode === 'ONLINE' ? (isRoomCreator ? 'X (YOU)' : `X (${playerXName})`) : 'X (YOU)'}
                </span>
                <span className={`text-base font-bold ${theme.textXClass}`}>{seriesScore.X}</span>
              </div>
              <div className="w-px bg-white/10" />
              <div className="flex flex-col items-center">
                <span className="text-gray-500 font-bold uppercase text-[9px] tracking-wider">
                  {matchMode === 'ONLINE' ? (!isRoomCreator ? 'O (YOU)' : `O (${playerOName})`) : `O (${matchMode === 'AI' ? 'AI' : 'PVP'})`}
                </span>
                <span className={`text-base font-bold ${theme.textOClass}`}>{seriesScore.O}</span>
              </div>
            </div>
          </div>

          {matchMode === 'ONLINE' && roomCode && (
            <div className="flex items-center justify-between bg-black/40 border border-white/5 rounded-xl px-4 py-2 font-mono text-[10px] tracking-widest text-gray-400 select-none shadow-md">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                <span>ONLINE LINK ACTIVE</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500">ROOM:</span>
                <span className="text-white font-bold bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-500/20">{roomCode}</span>
              </div>
            </div>
          )}

          {/* Grid canvas board card container */}
          <div 
            id="tictactoe-grid-card"
            className="rounded-3xl border p-5 relative overflow-hidden flex items-center justify-center bg-black/20"
            style={{ 
              backgroundColor: theme.bgMedium,
              borderColor: 'rgba(255,255,255,0.05)',
              boxShadow: '0 10px 30px rgba(0,0,0,0.4)'
            }}
          >
            {/* Hologram grid overlay lines */}
            <div className="absolute inset-0 grid-overlay opacity-[0.08] pointer-events-none" />

            {/* Particle Explosion Layer */}
            {particles.length > 0 && (
              <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
                {particles.map((p) => {
                  let shapeClasses = '';
                  let shapeStyle: CSSProperties = {
                    width: p.size,
                    height: p.size,
                    backgroundColor: p.shape === 'ring' ? 'transparent' : p.color,
                    borderColor: p.shape === 'ring' ? p.color : undefined,
                    boxShadow: `0 0 ${p.size * 1.5}px ${p.color}`,
                  };

                  if (p.shape === 'circle') {
                    shapeClasses = 'rounded-full';
                  } else if (p.shape === 'square') {
                    shapeClasses = 'rounded-sm';
                  } else if (p.shape === 'ring') {
                    shapeClasses = 'rounded-full border';
                  }

                  return (
                    <motion.div
                      key={p.id}
                      initial={{ x: p.startX, y: p.startY, opacity: 1, scale: 1 }}
                      animate={
                        p.shape === 'ring' 
                          ? {
                              x: p.startX,
                              y: p.startY,
                              opacity: 0,
                              scale: [1, 5.5],
                              borderWidth: ['2px', '0.2px']
                            }
                          : { 
                              x: p.startX + p.x, 
                              y: p.startY + p.y, 
                              opacity: 0, 
                              scale: [1, 1.4, 0],
                              rotate: p.angle * (180 / Math.PI) * 4
                            }
                      }
                      transition={{ 
                        duration: p.shape === 'ring' ? 0.7 : 1.0 + Math.random() * 0.6, 
                        ease: p.shape === 'ring' ? "easeOut" : "easeOut",
                        delay: p.delay 
                      }}
                      className={`absolute ${shapeClasses}`}
                      style={shapeStyle}
                    />
                  );
                })}
              </div>
            )}

            {/* 3x3 Grid of buttons */}
            <div className="grid grid-cols-3 gap-3 w-full aspect-square max-w-[310px] relative z-10">
              {board.map((cell, idx) => {
                const isWinnerCell = winningLine?.includes(idx);
                
                return (
                  <button
                    key={idx}
                    id={`grid-cell-${idx}`}
                    onClick={() => handleCellClick(idx)}
                    onMouseEnter={() => !cell && !isAiThinking && !matchWinner && playSound('hover', soundEnabled)}
                    disabled={isAiThinking || matchWinner !== null}
                    className="w-full h-full rounded-2xl bg-black/30 border flex items-center justify-center transition-all duration-300 relative group overflow-hidden cursor-pointer"
                    style={{
                      borderColor: isWinnerCell 
                        ? (matchWinner === 'X' ? theme.colorX : theme.colorO) 
                        : 'rgba(255,255,255,0.03)',
                      boxShadow: isWinnerCell 
                        ? `0 0 15px ${matchWinner === 'X' ? theme.colorX : theme.colorO}40` 
                        : 'none',
                    }}
                  >
                    {/* Ghost indicator on hover */}
                    {!cell && !isAiThinking && !matchWinner && (
                      <div 
                        className={`absolute font-mono text-3xl font-extrabold opacity-0 group-hover:opacity-[0.08] transition-opacity duration-300 select-none ${
                          turn === 'X' ? theme.textXClass : theme.textOClass
                        }`}
                      >
                        {turn}
                      </div>
                    )}

                    {/* Laser line highlight for winning combination cells */}
                    {isWinnerCell && (
                      <div 
                        className={`absolute inset-0 laser-active opacity-10 rounded-2xl pointer-events-none`}
                        style={{ 
                          backgroundColor: matchWinner === 'X' ? theme.colorX : theme.colorO,
                          color: matchWinner === 'X' ? theme.colorX : theme.colorO
                        }}
                      />
                    )}

                    {/* Actual placed marks */}
                    {cell && (
                      <span 
                        className={`font-mono text-4xl font-black select-none tracking-tight leading-none animate-scale-up ${
                          cell === 'X' 
                            ? `${theme.textXClass} ${theme.textGlowXClass}` 
                            : `${theme.textOClass} ${theme.textGlowOClass}`
                        }`}
                      >
                        {cell}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Buttons below board */}
          <div className="flex gap-4 items-center justify-between px-1">
            {/* Exit/Reset Match */}
            <button
              id="exit-match-btn"
              onClick={handleExitToSetup}
              className="px-4 py-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white font-mono text-xs uppercase tracking-widest transition-all duration-300"
            >
              EXIT LOBBY
            </button>

            {/* Core Action Board Controls */}
            <div className="flex gap-3">
              {/* Undo move button (matching mockup) */}
              <button
                id="undo-move-btn"
                onClick={handleUndoMove}
                disabled={matchMode === 'ONLINE' || moveHistory.length === 0 || matchWinner !== null || isAiThinking}
                className={`p-3.5 rounded-xl border transition-all duration-300 flex items-center justify-center cursor-pointer ${
                  matchMode === 'ONLINE' || moveHistory.length === 0 || matchWinner !== null || isAiThinking
                    ? 'border-white/5 bg-transparent text-gray-700 cursor-not-allowed'
                    : 'border-white/5 hover:border-white/15 bg-black/25 text-gray-300 hover:text-white'
                }`}
                title={matchMode === 'ONLINE' ? 'Undo disabled in Online match' : undefined}
              >
                <Undo2 size={16} />
              </button>

              {/* Reset board button (matching mockup) */}
              <button
                id="reset-board-btn"
                onClick={handleResetBoard}
                disabled={matchMode === 'ONLINE' && ((onlinePlayerRole === 'X' && rematchVoteX) || (onlinePlayerRole === 'O' && rematchVoteO))}
                className={`px-6 py-3.5 rounded-xl font-bold font-mono text-xs tracking-wider uppercase text-white transition-all duration-300 shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${theme.bgXClass}`}
                style={{
                  backgroundColor: theme.colorX,
                  boxShadow: `0 0 12px ${theme.colorX}30`
                }}
              >
                <RotateCcw size={13} />
                {matchMode === 'ONLINE' 
                  ? ((onlinePlayerRole === 'X' ? rematchVoteX : rematchVoteO) ? 'VOTED' : 'REMATCH')
                  : 'RESET BOARD'}
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ======================================= */}
      {/* OVERLAY MODAL: MATCH OUTCOME            */}
      {/* ======================================= */}
      {showOutcome && (
        <div 
          id="outcome-overlay-back"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-black/75 transition-all duration-500 animate-fade-in"
        >
          <div 
            id="outcome-card-box"
            className="w-full max-w-sm rounded-3xl border p-6 flex flex-col items-center text-center gap-5 relative overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.6)]"
            style={{ 
              backgroundColor: theme.bgMedium,
              borderColor: 'rgba(255,255,255,0.05)',
              boxShadow: `0 0 30px ${matchWinner === 'X' ? theme.colorX : matchWinner === 'O' ? theme.colorO : '#aa55ff'}15`
            }}
          >
            {/* Trophy circle icon container */}
            <div 
              className="w-14 h-14 rounded-full border flex items-center justify-center bg-black/40 relative shadow-inner"
              style={{ 
                borderColor: matchWinner === 'X' ? theme.colorX + '50' : matchWinner === 'O' ? theme.colorO + '50' : '#aa55ff50',
                boxShadow: `0 0 12px ${matchWinner === 'X' ? theme.colorX : matchWinner === 'O' ? theme.colorO : '#aa55ff'}15`
              }}
            >
              <Award 
                size={24} 
                className={matchWinner === 'X' ? theme.textXClass : matchWinner === 'O' ? theme.textOClass : 'text-purple-400'} 
              />
            </div>

            {/* Results Title block */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">
                MATCH OUTCOME
              </span>
              
              <h2 className={`text-2xl font-bold font-mono uppercase tracking-wider animate-pulse ${
                matchWinner === 'X' 
                  ? `${theme.textXClass} ${theme.textGlowXClass}` 
                  : matchWinner === 'O' 
                    ? `${theme.textOClass} ${theme.textGlowOClass}` 
                    : 'text-purple-400 text-glow-violet'
              }`}>
                {matchWinner === 'DRAW' 
                  ? 'Equalized Core' 
                  : `${matchWinner === 'X' ? playerXName : playerOName} Wins!`}
              </h2>
              
              <p className="text-xs font-mono text-gray-400 mt-1">
                Final Series Score: <span className="text-white font-bold">{seriesScore.X} - {seriesScore.O}</span>
              </p>

              {matchMode === 'ONLINE' && (
                <div className="text-[10px] font-mono text-center text-gray-400 mt-2 flex flex-col gap-1.5 items-center bg-black/25 py-2 px-4 rounded-xl border border-white/5 w-full">
                  <span className="uppercase tracking-widest text-indigo-400 font-bold">Rematch Alignments</span>
                  <div className="flex gap-4">
                    <span>Host (X): <span className={rematchVoteX ? "text-emerald-400 font-bold" : "text-gray-600 animate-pulse"}>{rematchVoteX ? "ALIGN" : "WAIT"}</span></span>
                    <span>Guest (O): <span className={rematchVoteO ? "text-emerald-400 font-bold" : "text-gray-600 animate-pulse"}>{rematchVoteO ? "ALIGN" : "WAIT"}</span></span>
                  </div>
                </div>
              )}
            </div>

            {/* Core Action button triggers */}
            <div className="flex flex-col gap-2.5 w-full mt-2">
              <button
                id="outcome-restart-btn"
                onClick={handleResetBoard}
                className={`w-full py-3 rounded-xl font-bold font-mono text-xs tracking-widest uppercase text-white hover:opacity-95 transition-all duration-300 shadow-md ${theme.bgXClass} flex items-center justify-center gap-1.5`}
                style={{
                  backgroundColor: theme.colorX,
                  boxShadow: `0 0 12px ${theme.colorX}45`,
                  textShadow: '0 0 2px rgba(255,255,255,0.4)'
                }}
              >
                PLAY AGAIN / RESET GAME {autoPlayCountdown !== null ? `(${autoPlayCountdown}S)` : ''}
              </button>

              {autoPlayCountdown !== null && (
                <button
                  id="outcome-cancel-autoplay-btn"
                  onClick={handleCancelAutoPlay}
                  className="w-full py-1.5 rounded-lg border border-red-500/10 bg-red-500/5 hover:bg-red-500/10 text-red-400 hover:text-red-300 font-mono text-[10px] uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span className="relative flex h-1.5 w-1.5 mr-1">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-500" />
                  </span>
                  CANCEL AUTO-PLAY
                </button>
              )}

              <button
                id="outcome-view-stats-btn"
                onClick={() => {
                  onOpenStatsDetails(matchWinner!, board, turnsCount, Math.round((Date.now() - gameStartTime) / 1000));
                }}
                className="w-full py-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white font-mono text-xs uppercase tracking-widest transition-all duration-300"
              >
                View Detailed Stats
              </button>

              <button
                id="outcome-exit-lobby-btn"
                onClick={handleExitToSetup}
                className="w-full py-2.5 rounded-xl border border-red-500/10 hover:border-red-500/20 bg-red-950/10 hover:bg-red-950/25 text-red-400 hover:text-red-300 font-mono text-xs uppercase tracking-widest transition-all duration-300 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut size={13} />
                Exit Lobby / Game
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
