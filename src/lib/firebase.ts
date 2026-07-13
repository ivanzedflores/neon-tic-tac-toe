import { initializeApp, getApp, getApps } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  getDocs, 
  doc, 
  getDoc,
  setDoc, 
  query, 
  orderBy, 
  limit, 
  runTransaction,
  serverTimestamp,
  onSnapshot,
  updateDoc
} from 'firebase/firestore';

// Credentials derived from firebase-applet-config.json
const firebaseConfig = {
  apiKey: "AIzaSyDITW51C2i8sHAmdHmG67S9sB4B55AGTbE",
  authDomain: "dauntless-idea-qttsj.firebaseapp.com",
  projectId: "dauntless-idea-qttsj",
  storageBucket: "dauntless-idea-qttsj.firebasestorage.app",
  messagingSenderId: "564707420171",
  appId: "1:564707420171:web:0f2e10f7d32186ea767f0e"
};

const DATABASE_ID = "ai-studio-neontictactoe-1fce1550-0375-42a5-9969-4499263872b8";

let app;
let db: any = null;

try {
  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApp();
  }
  // Initialize firestore with the custom named database ID
  db = getFirestore(app, DATABASE_ID);
} catch (error) {
  console.error("Firebase initialization failed:", error);
}

export { db };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Saves a finished match to the cloud database and updates leaderboard stats for human players.
 */
export async function saveMatchToCloud(match: {
  playerX: string;
  playerO: string;
  winner: 'X' | 'O' | 'DRAW';
  durationSecs: number;
  turnsCount: number;
  mode: 'PVP' | 'AI';
  difficulty?: string;
}) {
  if (!db) return;

  const path = 'matches';
  try {
    const matchesCol = collection(db, path);
    await addDoc(matchesCol, {
      ...match,
      timestamp: serverTimestamp(),
      date: new Date().toISOString()
    });

    // Update leaderboard stats for playerX (human)
    if (match.playerX && match.playerX.trim()) {
      await updatePlayerLeaderboardStats(match.playerX.trim(), match.winner === 'X', match.winner === 'O', match.winner === 'DRAW');
    }

    // Update leaderboard stats for playerO (human - only in PVP or if not an AI)
    if (match.mode === 'PVP' && match.playerO && match.playerO.trim()) {
      await updatePlayerLeaderboardStats(match.playerO.trim(), match.winner === 'O', match.winner === 'X', match.winner === 'DRAW');
    }
  } catch (error) {
    console.error("Failed to save match to cloud:", error);
    const isPermissionError = error instanceof Error && error.message.toLowerCase().includes('permission');
    if (isPermissionError) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

/**
 * Transactional updates to leaderboard statistics for a given player alias.
 */
async function updatePlayerLeaderboardStats(
  playerName: string, 
  isWin: boolean, 
  isLoss: boolean,
  isDraw: boolean
) {
  if (!db) return;
  const path = `leaderboard/${playerName.toLowerCase()}`;
  const playerDocRef = doc(db, 'leaderboard', playerName.toLowerCase());

  try {
    await runTransaction(db, async (transaction) => {
      const sfDoc = await transaction.get(playerDocRef);
      
      let games = 0;
      let wins = 0;
      let streak = 0;

      if (sfDoc.exists()) {
        const data = sfDoc.data();
        games = data.games || 0;
        wins = data.wins || 0;
        streak = data.streak || 0;
      }

      games += 1;
      if (isWin) {
        wins += 1;
        streak += 1;
      } else if (isLoss) {
        streak = 0;
      } // on draw, streak is unchanged

      const winRate = Math.round((wins / games) * 100);

      transaction.set(playerDocRef, {
        name: playerName,
        games,
        wins,
        streak,
        winRate,
        lastUpdated: serverTimestamp()
      }, { merge: true });
    });
  } catch (error) {
    console.error(`Failed to update leaderboard transaction for ${playerName}:`, error);
    const isPermissionError = error instanceof Error && error.message.toLowerCase().includes('permission');
    if (isPermissionError) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

/**
 * Fetches the active top leaderboard entries from the real Firestore database.
 */
export async function getCloudLeaderboard(): Promise<any[]> {
  if (!db) return [];

  const path = 'leaderboard';
  try {
    const leaderboardCol = collection(db, path);
    const q = query(leaderboardCol, orderBy('wins', 'desc'), orderBy('winRate', 'desc'), limit(50));
    const querySnapshot = await getDocs(q);
    
    const list: any[] = [];
    querySnapshot.forEach((docSnap) => {
      list.push(docSnap.data());
    });
    return list;
  } catch (error) {
    console.error("Failed to fetch cloud leaderboard:", error);
    const isPermissionError = error instanceof Error && error.message.toLowerCase().includes('permission');
    if (isPermissionError) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    return [];
  }
}

/**
 * Fetches the raw match logs from the real Firestore database.
 */
export async function getCloudMatches(): Promise<any[]> {
  if (!db) return [];

  const path = 'matches';
  try {
    const matchesCol = collection(db, path);
    const q = query(matchesCol, orderBy('timestamp', 'desc'), limit(50));
    const querySnapshot = await getDocs(q);

    const list: any[] = [];
    querySnapshot.forEach((docSnap) => {
      list.push({
        id: docSnap.id,
        ...docSnap.data()
      });
    });
    return list;
  } catch (error) {
    console.error("Failed to fetch cloud matches:", error);
    const isPermissionError = error instanceof Error && error.message.toLowerCase().includes('permission');
    if (isPermissionError) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    return [];
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function createOnlineRoom(hostName: string): Promise<string> {
  if (!db) throw new Error("Firebase not initialized");
  const roomCode = generateRoomCode();
  const roomDocRef = doc(db, 'rooms', roomCode);

  await setDoc(roomDocRef, {
    roomCode,
    hostName,
    guestName: null,
    status: 'WAITING',
    board: Array(9).fill(null),
    turn: 'X',
    playerX: hostName,
    playerO: null,
    seriesScoreX: 0,
    seriesScoreO: 0,
    seriesScoreDraws: 0,
    winner: null,
    winningLine: null,
    autoPlayCountdown: null,
    rematchVoteX: false,
    rematchVoteO: false,
    exitLobbyX: false,
    exitLobbyO: false,
    lastUpdated: serverTimestamp()
  });

  return roomCode;
}

export async function joinOnlineRoom(roomCode: string, guestName: string): Promise<any> {
  if (!db) throw new Error("Firebase not initialized");
  const cleanCode = roomCode.trim().toUpperCase();
  const roomDocRef = doc(db, 'rooms', cleanCode);
  const docSnap = await getDoc(roomDocRef);

  if (!docSnap.exists()) {
    throw new Error("Room not found. Please double-check the code.");
  }

  const data = docSnap.data();
  if (data.status !== 'WAITING') {
    throw new Error("This room is already full or has completed.");
  }

  const updatedData = {
    guestName,
    playerO: guestName,
    status: 'PLAYING',
    lastUpdated: serverTimestamp()
  };

  await setDoc(roomDocRef, updatedData, { merge: true });
  return { ...data, ...updatedData };
}

export function subscribeToRoom(roomCode: string, callback: (roomData: any) => void, onError?: (err: any) => void) {
  if (!db) return () => {};
  const roomDocRef = doc(db, 'rooms', roomCode.toUpperCase());
  return onSnapshot(roomDocRef, (docSnap) => {
    if (docSnap.exists()) {
      callback(docSnap.data());
    }
  }, (err) => {
    console.error("Room subscription error:", err);
    if (onError) onError(err);
  });
}

export async function updateRoom(roomCode: string, fields: Partial<any>) {
  if (!db) return;
  const roomDocRef = doc(db, 'rooms', roomCode.toUpperCase());
  await setDoc(roomDocRef, {
    ...fields,
    lastUpdated: serverTimestamp()
  }, { merge: true });
}

