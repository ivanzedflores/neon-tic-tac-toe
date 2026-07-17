import React, { useState, useEffect, useMemo } from 'react';
import { 
  Database, Upload, Play, Trash2, Download, Table, HelpCircle, 
  RefreshCw, Code, LineChart, FileText, ChevronRight, ChevronDown, 
  Check, AlertCircle, Eye, EyeOff, History, Sparkles, Terminal, FileSpreadsheet
} from 'lucide-react';
import { ThemeConfig } from '../types';
import { playSound } from '../lib/audio';

interface SqliteTabProps {
  theme: ThemeConfig;
  soundEnabled: boolean;
}

interface TableColumn {
  cid: number;
  name: string;
  type: string;
  notnull: number;
  dflt_value: any;
  pk: number;
}

interface TableInfo {
  name: string;
  rowCount: number;
  columns: TableColumn[];
  ddl: string;
}

interface QueryResult {
  columns: string[];
  rows: Record<string, any>[];
  execTimeMs: number;
  error?: string;
}

export default function SqliteTab({ theme, soundEnabled }: SqliteTabProps) {
  // SQLite WASM State
  const [SQL, setSQL] = useState<any>(null);
  const [isLoadingSqlJs, setIsLoadingSqlJs] = useState(false);
  const [sqlError, setSqlError] = useState<string | null>(null);
  
  // Database State
  const [db, setDb] = useState<any>(null);
  const [dbName, setDbName] = useState<string>('');
  const [dbSize, setDbSize] = useState<number>(0);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [activeTable, setActiveTable] = useState<string>('');
  
  // Navigation & Sub-tabs State
  const [activeSubTab, setActiveSubTab] = useState<'BROWSE' | 'CONSOLE' | 'CHARTS' | 'DDL'>('BROWSE');
  
  // Data Explorer State
  const [browsePage, setBrowsePage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [browseSortCol, setBrowseSortCol] = useState<string>('');
  const [browseSortDir, setBrowseSortDir] = useState<'ASC' | 'DESC'>('ASC');
  const [browseSearchQuery, setBrowseSearchQuery] = useState<string>('');
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({});
  const [isColumnDropdownOpen, setIsColumnDropdownOpen] = useState<boolean>(false);
  
  // SQL Console State
  const [sqlQuery, setSqlQuery] = useState<string>('SELECT * FROM matches LIMIT 50;');
  const [consoleResult, setConsoleResult] = useState<QueryResult | null>(null);
  const [queryHistory, setQueryHistory] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('NEON_SQLITE_HISTORY_V1');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  
  // Charts / Visualization State
  const [chartXCol, setChartXCol] = useState<string>('');
  const [chartYCol, setChartYCol] = useState<string>('');
  const [chartType, setChartType] = useState<'BAR' | 'LINE'>('BAR');
  
  // Global messages
  const [alert, setAlert] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Auto-clear alerts
  useEffect(() => {
    if (alert) {
      const timer = setTimeout(() => setAlert(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [alert]);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('NEON_SQLITE_HISTORY_V1', JSON.stringify(queryHistory));
    } catch (e) {}
  }, [queryHistory]);

  // No client-side SQL engine — this view will fetch data from backend APIs or load demo data on user action.
  useEffect(() => {
    // intentionally left blank
  }, []);


  // When active table changes, reset page and column visibilities
  useEffect(() => {
    if (activeTable) {
      setBrowsePage(1);
      setBrowseSortCol('');
      setBrowseSortDir('ASC');
      setBrowseSearchQuery('');
      
      const tInfo = tables.find(t => t.name === activeTable);
      if (tInfo) {
        const cols: Record<string, boolean> = {};
        tInfo.columns.forEach(c => {
          cols[c.name] = true;
        });
        setVisibleColumns(cols);
      }
    }
  }, [activeTable, tables]);

  // Helper: execute query on database and return headers & rows with timing
  const runDbQuery = (queryText: string): QueryResult => {
    if (!db) throw new Error('No database loaded');
    const start = performance.now();
    try {
      const res = db.exec(queryText);
      const end = performance.now();
      const elapsed = parseFloat((end - start).toFixed(2));

      if (res.length === 0) {
        return { columns: [], rows: [], execTimeMs: elapsed };
      }

      const columns = res[0].columns;
      const rows = res[0].values.map((rowArr: any[]) => {
        const rowObj: Record<string, any> = {};
        columns.forEach((col: string, idx: number) => {
          rowObj[col] = rowArr[idx];
        });
        return rowObj;
      });

      return { columns, rows, execTimeMs: elapsed };
    } catch (err: any) {
      const end = performance.now();
      return { 
        columns: [], 
        rows: [], 
        execTimeMs: parseFloat((end - start).toFixed(2)),
        error: err.message || String(err)
      };
    }
  };

  // Populate metadata (tables list, column details, row counts, DDL)
  const refreshMetadata = (currentDb: any) => {
    if (!currentDb) return;
    try {
      // 1. Get all tables (except sqlite system tables)
      const tablesRes = currentDb.exec(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name NOT LIKE 'sqlite_%' 
        ORDER BY name
      `);

      if (tablesRes.length === 0) {
        setTables([]);
        setActiveTable('');
        return;
      }

      const tableNames = tablesRes[0].values.map((v: any[]) => v[0] as string);
      const parsedTables: TableInfo[] = [];

      tableNames.forEach((name: string) => {
        // Get row count
        let rowCount = 0;
        try {
          const countRes = currentDb.exec(`SELECT COUNT(*) FROM \`${name}\``);
          if (countRes.length > 0 && countRes[0].values.length > 0) {
            rowCount = countRes[0].values[0][0] as number;
          }
        } catch (e) {}

        // Get columns info
        const cols: TableColumn[] = [];
        try {
          const infoRes = currentDb.exec(`PRAGMA table_info(\`${name}\`)`);
          if (infoRes.length > 0) {
            const columnsList = infoRes[0].columns;
            const values = infoRes[0].values;

            const nameIdx = columnsList.indexOf('name');
            const typeIdx = columnsList.indexOf('type');
            const notnullIdx = columnsList.indexOf('notnull');
            const dfltIdx = columnsList.indexOf('dflt_value');
            const pkIdx = columnsList.indexOf('pk');
            const cidIdx = columnsList.indexOf('cid');

            values.forEach((v: any[]) => {
              cols.push({
                cid: cidIdx !== -1 ? v[cidIdx] : 0,
                name: nameIdx !== -1 ? v[nameIdx] : '',
                type: typeIdx !== -1 ? v[typeIdx] : 'TEXT',
                notnull: notnullIdx !== -1 ? v[notnullIdx] : 0,
                dflt_value: dfltIdx !== -1 ? v[dfltIdx] : null,
                pk: pkIdx !== -1 ? v[pkIdx] : 0,
              });
            });
          }
        } catch (e) {}

        // Get table DDL
        let ddl = '';
        try {
          const ddlRes = currentDb.exec(`SELECT sql FROM sqlite_master WHERE type='table' AND name='${name}'`);
          if (ddlRes.length > 0 && ddlRes[0].values.length > 0) {
            ddl = ddlRes[0].values[0][0] as string;
          }
        } catch (e) {}

        parsedTables.push({
          name,
          rowCount,
          columns: cols,
          ddl
        });
      });

      setTables(parsedTables);
      
      // Select a table if none selected
      if (parsedTables.length > 0) {
        if (!activeTable || !parsedTables.some(t => t.name === activeTable)) {
          setActiveTable(parsedTables[0].name);
        }
      } else {
        setActiveTable('');
      }
    } catch (err: any) {
      console.error(err);
      setAlert({ type: 'error', text: `Failed to inspect database tables: ${err.message}` });
    }
  };

  // Load a bundled database file from the app public path, fallback to in-memory mock
  const loadBundledDatabase = async (url = '/tictactoe.db') => {
    if (!SQL) {
      setAlert({ type: 'error', text: 'SQLite engine not initialized yet.' });
      return;
    }

    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buf = await resp.arrayBuffer();
      const u8arr = new Uint8Array(buf);
      const newDb = new SQL.Database(u8arr);
      setDb(newDb);
      setDbName(url.split('/').pop() || 'bundled.db');
      setDbSize(u8arr.length);
      refreshMetadata(newDb);
      setConsoleResult(null);
      playSound('click', soundEnabled);
      setAlert({ type: 'success', text: `Bundled database loaded from ${url}` });
    } catch (err: any) {
      // If bundled DB not found, fallback to creating an in-memory mock DB
      setAlert({ type: 'info', text: 'Bundled DB not found — loading in-memory demo DB.' });
      loadMockDatabase();
    }
  };

  // Generate mock Tic-Tac-Toe DB in browser memory
  const loadMockDatabase = () => {
    if (!SQL) return;
    try {
      const mockDb = new SQL.Database();
      
      mockDb.run(`
        CREATE TABLE matches (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          player_x TEXT NOT NULL,
          player_o TEXT NOT NULL,
          winner TEXT NOT NULL,
          duration_secs INTEGER NOT NULL,
          turns_count INTEGER NOT NULL,
          mode TEXT NOT NULL,
          difficulty TEXT,
          created_at TEXT NOT NULL
        )
      `);
      
      mockDb.run(`
        CREATE TABLE leaderboard (
          name TEXT PRIMARY KEY,
          games INTEGER NOT NULL DEFAULT 0,
          wins INTEGER NOT NULL DEFAULT 0,
          streak INTEGER NOT NULL DEFAULT 0,
          win_rate INTEGER NOT NULL DEFAULT 0,
          last_updated TEXT NOT NULL
        )
      `);
      
      mockDb.run(`
        CREATE TABLE rooms (
          room_code TEXT PRIMARY KEY,
          host_name TEXT NOT NULL,
          guest_name TEXT,
          status TEXT NOT NULL,
          board TEXT,
          turn TEXT,
          last_updated TEXT NOT NULL
        )
      `);

      mockDb.run(`
        INSERT INTO matches (player_x, player_o, winner, duration_secs, turns_count, mode, difficulty, created_at) VALUES
        ('Lead_Strategist', 'Chief_Director', 'X', 45, 9, 'PVP', NULL, '2026-07-10T12:00:00Z'),
        ('Lead_Strategist', 'Stratos AI', 'O', 32, 8, 'AI', 'IMPOSSIBLE', '2026-07-11T14:30:00Z'),
        ('Cyber_Samurai', 'Chief_Director', 'DRAW', 60, 9, 'PVP', NULL, '2026-07-12T09:15:00Z'),
        ('Lead_Strategist', 'Cyber_Samurai', 'X', 55, 7, 'PVP', NULL, '2026-07-13T18:45:00Z'),
        ('Quantum_Coder', 'Stratos AI', 'X', 28, 5, 'AI', 'EASY', '2026-07-14T08:20:00Z'),
        ('Cyber_Samurai', 'Stratos AI', 'O', 40, 9, 'AI', 'IMPOSSIBLE', '2026-07-14T08:35:00Z')
      `);

      mockDb.run(`
        INSERT INTO leaderboard (name, games, wins, streak, win_rate, last_updated) VALUES
        ('Lead_Strategist', 4, 2, 1, 50, '2026-07-13T18:45:00Z'),
        ('Chief_Director', 2, 0, 0, 0, '2026-07-12T09:15:00Z'),
        ('Cyber_Samurai', 3, 0, 0, 0, '2026-07-14T08:35:00Z'),
        ('Quantum_Coder', 1, 1, 1, 100, '2026-07-14T08:20:00Z'),
        ('Stratos AI', 3, 2, 1, 67, '2026-07-14T08:35:00Z')
      `);

      mockDb.run(`
        INSERT INTO rooms (room_code, host_name, guest_name, status, board, turn, last_updated) VALUES
        ('NEONX1', 'Lead_Strategist', 'Chief_Director', 'FINISHED', '["X","O","X","O","X","O","X",null,null]', 'O', '2026-07-10T12:00:00Z'),
        ('CYBER8', 'Cyber_Samurai', NULL, 'WAITING', '[null,null,null,null,null,null,null,null,null]', 'X', '2026-07-14T08:00:00Z'),
        ('QUANT5', 'Quantum_Coder', 'Stratos AI', 'PLAYING', '["X",null,null,null,"O",null,null,null,null]', 'X', '2026-07-14T08:38:00Z')
      `);

      setDb(mockDb);
      setDbName('in_memory_tictactoe.db');
      setDbSize(28672); // 28 KB
      refreshMetadata(mockDb);
      setConsoleResult(null);
      setAlert({ type: 'info', text: 'Loaded in-memory Tic-Tac-Toe database!' });
    } catch (e: any) {
      setAlert({ type: 'error', text: `Failed to create mock database: ${e.message}` });
    }
  };

  // Run Custom SQL Console query
  const handleExecuteConsole = () => {
    if (!db || !sqlQuery.trim()) return;
    playSound('click', soundEnabled);
    
    const result = runDbQuery(sqlQuery);
    setConsoleResult(result);

    if (!result.error) {
      // Add to history
      setQueryHistory(prev => {
        const filtered = prev.filter(q => q.trim() !== sqlQuery.trim());
        return [sqlQuery, ...filtered].slice(0, 20); // Keep top 20 queries
      });
      // Refresh database tables schema and row counts because the query might modify database (e.g. UPDATE, INSERT, ALTER)
      refreshMetadata(db);
    }
  };

  // Keyboard shortcut to execute: Ctrl/Cmd + Enter
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleExecuteConsole();
    }
  };

  // Export current active table browser rows to CSV
  const handleExportCSV = (tableName: string, rowsToExport: Record<string, any>[]) => {
    if (rowsToExport.length === 0) return;
    playSound('click', soundEnabled);

    const headers = Object.keys(rowsToExport[0]);
    const csvRows = [
      headers.join(','), // CSV header
      ...rowsToExport.map(row => 
        headers.map(fieldName => {
          const val = row[fieldName];
          const stringVal = val === null ? '' : String(val);
          // Escape quotes
          const escaped = stringVal.replace(/"/g, '""');
          return escaped.includes(',') || escaped.includes('\n') || escaped.includes('"') 
            ? `"${escaped}"` 
            : escaped;
        }).join(',')
      )
    ];

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${tableName}_export.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download entire modified database binary file
  const handleDownloadDatabase = () => {
    if (!db) return;
    playSound('click', soundEnabled);

    try {
      const binaryArr = db.export();
      const blob = new Blob([binaryArr], { type: 'application/x-sqlite3' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = dbName || 'database.db';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setAlert({ type: 'success', text: 'Database file downloaded successfully!' });
    } catch (err: any) {
      setAlert({ type: 'error', text: `Failed to export database: ${err.message}` });
    }
  };

  // Query table data browser with sorting, searching and pagination
  const activeTableInfo = useMemo(() => {
    return tables.find(t => t.name === activeTable);
  }, [activeTable, tables]);

  const tableDataResult = useMemo((): QueryResult & { totalCount: number } => {
    if (!db || !activeTable) return { columns: [], rows: [], execTimeMs: 0, totalCount: 0 };

    // 1. Get total matching count
    let totalCount = 0;
    let whereClause = '';
    
    // Build search where clause
    if (browseSearchQuery.trim() && activeTableInfo) {
      const escapedQuery = browseSearchQuery.replace(/'/g, "''");
      const filterConditions = activeTableInfo.columns.map(col => {
        // Only search text-like fields or all with CAST
        return `CAST(\`${col.name}\` AS TEXT) LIKE '%${escapedQuery}%'`;
      });
      if (filterConditions.length > 0) {
        whereClause = ` WHERE ${filterConditions.join(' OR ')}`;
      }
    }

    try {
      const countRes = db.exec(`SELECT COUNT(*) FROM \`${activeTable}\`${whereClause}`);
      if (countRes.length > 0 && countRes[0].values.length > 0) {
        totalCount = countRes[0].values[0][0] as number;
      }
    } catch (e) {}

    // 2. Build select query with sorting & pagination
    let orderClause = '';
    if (browseSortCol) {
      orderClause = ` ORDER BY \`${browseSortCol}\` ${browseSortDir}`;
    }

    const limitVal = rowsPerPage;
    const offsetVal = (browsePage - 1) * rowsPerPage;
    const selectQuery = `SELECT * FROM \`${activeTable}\`${whereClause}${orderClause} LIMIT ${limitVal} OFFSET ${offsetVal}`;

    const queryResult = runDbQuery(selectQuery);
    return {
      ...queryResult,
      totalCount
    };
  }, [db, activeTable, browsePage, rowsPerPage, browseSortCol, browseSortDir, browseSearchQuery, activeTableInfo]);

  // Chart detection
  const chartOptions = useMemo(() => {
    const data = consoleResult || tableDataResult;
    if (!data || data.rows.length === 0) return { columns: [], numericColumns: [], categoricalColumns: [] };
    
    const columns = data.columns;
    const numericColumns: string[] = [];
    const categoricalColumns: string[] = [];
    
    // Look at first row to guess types
    const firstRow = data.rows[0];
    columns.forEach(col => {
      const val = firstRow[col];
      if (typeof val === 'number') {
        numericColumns.push(col);
      } else {
        categoricalColumns.push(col);
      }
    });

    return {
      columns,
      numericColumns,
      categoricalColumns
    };
  }, [consoleResult, tableDataResult]);

  // Set default chart columns when options update
  useEffect(() => {
    if (chartOptions.numericColumns.length > 0 && !chartYCol) {
      setChartYCol(chartOptions.numericColumns[0]);
    }
    if (chartOptions.categoricalColumns.length > 0 && !chartXCol) {
      setChartXCol(chartOptions.categoricalColumns[0]);
    } else if (chartOptions.columns.length > 0 && !chartXCol) {
      setChartXCol(chartOptions.columns[0]);
    }
  }, [chartOptions]);

  // Chart data calculations
  const chartData = useMemo(() => {
    const data = consoleResult || tableDataResult;
    if (!data || data.rows.length === 0 || !chartXCol || !chartYCol) return [];

    // Group or just display first 15 records
    const limitedRows = data.rows.slice(0, 15);
    return limitedRows.map(row => ({
      x: String(row[chartXCol] !== null ? row[chartXCol] : 'NULL'),
      y: Number(row[chartYCol] || 0)
    }));
  }, [consoleResult, tableDataResult, chartXCol, chartYCol]);

  // SVG Chart rendering math
  const svgChartDimensions = { width: 600, height: 320, padding: 45 };
  const chartMaxY = useMemo(() => {
    if (chartData.length === 0) return 10;
    const maxVal = Math.max(...chartData.map(d => d.y));
    return maxVal === 0 ? 10 : maxVal * 1.15; // 15% padding at top
  }, [chartData]);

  return (
    <div 
      id="sqlite-tab-container"
      className="max-w-6xl mx-auto flex flex-col md:grid md:grid-cols-12 gap-6 pt-4 pb-24 px-4 min-h-[85vh] items-stretch font-sans"
    >
      {/* Alert Overlay */}
      {alert && (
        <div 
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3.5 rounded-xl border backdrop-blur-md shadow-2xl transition-all duration-300 animate-slide-up ${
            alert.type === 'success' 
              ? 'bg-emerald-950/80 border-emerald-500/30 text-emerald-300 shadow-emerald-500/10' 
              : alert.type === 'error'
              ? 'bg-red-950/80 border-red-500/30 text-red-300 shadow-red-500/10'
              : 'bg-indigo-950/80 border-indigo-500/30 text-indigo-300 shadow-indigo-500/10'
          }`}
        >
          <AlertCircle size={18} />
          <span className="text-xs font-mono tracking-wider font-semibold">{alert.text}</span>
        </div>
      )}

      {/* LEFT SIDEBAR: Database Info & Schema Browser (Span 4 of 12) */}
      <div className="flex flex-col gap-5 md:col-span-4 h-full">
        {/* Bundled DB Loader Card (uploads removed) */}
        <div 
          className="rounded-2xl border p-5 bg-black/40 border-white/5 backdrop-blur-md flex flex-col gap-4 relative overflow-hidden transition-all duration-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold flex items-center gap-1.5">
              <Database size={12} style={{ color: theme.colorX }} />
              Database Engine
            </span>
            {isLoadingSqlJs && (
              <RefreshCw size={12} className="animate-spin text-slate-500" />
            )}
          </div>

          {/* Load bundled DB button (fetches /tictactoe.db). If not found, falls back to demo DB. */}
          <div className="flex flex-col gap-2">
            <button
              onClick={() => loadBundledDatabase()}
              disabled={!SQL}
              className="w-full flex items-center justify-center gap-2 py-3 px-3 rounded-xl border text-[10px] font-mono font-bold uppercase tracking-wider transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white/5"
              style={{ 
                borderColor: `${theme.colorX}30`, 
                color: theme.colorX,
                textShadow: `0 0 8px ${theme.colorX}20` 
              }}
            >
              <Database size={14} />
              LOAD BUNDLED DB
            </button>

            <div className="text-[9px] font-mono text-slate-500">
              Loads <span className="font-bold">/tictactoe.db</span> from the app public folder. If not present, an in-memory demo DB will be loaded instead.
            </div>
          </div>

          {/* Quick-load Local Mock DB */}
          <button
            onClick={loadMockDatabase}
            disabled={!SQL}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-[10px] font-mono font-bold uppercase tracking-wider transition-all duration-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white/5"
            style={{ 
              borderColor: `${theme.colorX}30`, 
              color: theme.colorX,
              textShadow: `0 0 8px ${theme.colorX}20` 
            }}
          >
            <Sparkles size={12} />
            LOAD MOCK TIC-TAC-TOE DB
          </button>
        </div>

        {/* Database Metadata Summary & Schema */}
        {db && (
          <div className="rounded-2xl border p-5 bg-black/40 border-white/5 backdrop-blur-md flex flex-col gap-4 flex-1 overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <div className="flex flex-col overflow-hidden">
                <span className="text-xs font-mono font-bold truncate text-slate-200" title={dbName}>
                  {dbName}
                </span>
                <span className="text-[9px] font-mono text-slate-500">
                  Size: {(dbSize / 1024).toFixed(1)} KB
                </span>
              </div>
              <button
                onClick={handleDownloadDatabase}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 transition-all animate-none flex items-center justify-center cursor-pointer"
                title="Download Modified Database"
              >
                <Download size={14} />
              </button>
            </div>

            {/* Tables List */}
            <div className="flex-1 overflow-y-auto pr-1 no-scrollbar flex flex-col gap-2">
              <span className="text-[9px] font-mono uppercase tracking-widest text-slate-500 font-bold mb-1">
                Schema Tables ({tables.length})
              </span>

              {tables.length === 0 ? (
                <div className="text-center py-6 text-slate-500 font-mono text-xs">
                  No tables found in database.
                </div>
              ) : (
                tables.map(table => {
                  const isSelected = activeTable === table.name;
                  return (
                    <div 
                      key={table.name}
                      className={`flex flex-col rounded-xl border transition-all duration-300 overflow-hidden ${
                        isSelected 
                          ? 'bg-white/[0.03] border-white/10 shadow-glow-cyan' 
                          : 'border-white/5 hover:border-white/10 bg-white/[0.005]'
                      }`}
                    >
                      <button
                        onClick={() => {
                          setActiveTable(table.name);
                          playSound('click', soundEnabled);
                        }}
                        className="flex items-center justify-between px-3.5 py-3 text-left w-full cursor-pointer hover:bg-white/[0.01]"
                      >
                        <div className="flex items-center gap-2 overflow-hidden">
                          <Table size={13} style={{ color: isSelected ? theme.colorX : '#94a3b8' }} />
                          <span className={`text-xs font-mono font-bold truncate ${isSelected ? 'text-white' : 'text-slate-400'}`}>
                            {table.name}
                          </span>
                        </div>
                        <span className="text-[9px] font-mono bg-black/40 text-slate-500 px-1.5 py-0.5 rounded border border-white/5">
                          {table.rowCount} rows
                        </span>
                      </button>

                      {/* Columns list (always expand details of active table) */}
                      {isSelected && (
                        <div className="px-3.5 pb-3 border-t border-white/5 pt-2 flex flex-col gap-1.5 bg-black/20">
                          {table.columns.map(col => (
                            <div key={col.name} className="flex items-center justify-between text-[10px] font-mono">
                              <div className="flex items-center gap-1.5 overflow-hidden text-slate-300">
                                <span className="text-slate-500">•</span>
                                <span className="font-semibold truncate" title={col.name}>{col.name}</span>
                                {col.pk === 1 && (
                                  <span className="text-[8px] px-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-black">
                                    PK
                                  </span>
                                )}
                              </div>
                              <span className="text-[9px] text-slate-500 uppercase">{col.type}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT CONTENT PANEL: Main Views & Terminals (Span 8 of 12) */}
      <div className="flex flex-col gap-5 md:col-span-8 h-full">
        {!db ? (
          /* Empty State Welcome Screen */
          <div className="rounded-2xl border border-white/5 bg-black/40 backdrop-blur-md p-10 flex flex-col items-center justify-center text-center gap-6 min-h-[60vh] relative overflow-hidden">
            <div className="absolute inset-0 grid-overlay opacity-15 pointer-events-none" />
            
            <div 
              className="w-16 h-16 rounded-full flex items-center justify-center border animate-pulse"
              style={{ 
                borderColor: `${theme.colorX}40`,
                boxShadow: `0 0 20px ${theme.colorX}20`,
                backgroundColor: `${theme.colorX}08`
              }}
            >
              <Database size={30} style={{ color: theme.colorX }} />
            </div>

            <div className="flex flex-col gap-2 max-w-md">
              <h2 className="text-lg font-mono font-black uppercase tracking-wider text-slate-200">
                SQLITE CYBER VIEWER
              </h2>
              <p className="text-xs text-slate-400 font-mono leading-relaxed">
                Connect and query local SQLite files. Run analytical queries, examine table layouts, or view data distributions on beautiful graphs, fully client-side inside WebAssembly sandbox.
              </p>
            </div>

            <button
              onClick={loadMockDatabase}
              className="flex items-center gap-2 py-3 px-6 rounded-xl border text-xs font-mono font-bold uppercase tracking-wider transition-all duration-300 cursor-pointer shadow-lg hover:scale-[1.02]"
              style={{
                backgroundColor: `${theme.colorX}10`,
                borderColor: theme.colorX,
                color: theme.colorX,
                boxShadow: `0 4px 15px ${theme.colorX}15`
              }}
            >
              <Sparkles size={14} />
              Quickstart with Mock Database
            </button>
          </div>
        ) : (
          /* Main Database Explorer interface */
          <div className="rounded-2xl border border-white/5 bg-black/40 backdrop-blur-md flex flex-col flex-1 overflow-hidden min-h-[70vh]">
            
            {/* Horizontal Sub-tabs Navigation */}
            <div className="flex items-center justify-between border-b border-white/5 px-4 bg-black/20">
              <div className="flex items-center gap-1 overflow-x-auto py-2.5">
                {[
                  { id: 'BROWSE' as const, label: 'Data Explorer', icon: Table },
                  { id: 'CONSOLE' as const, label: 'SQL Console', icon: Terminal },
                  { id: 'CHARTS' as const, label: 'Visualizer', icon: LineChart },
                  { id: 'DDL' as const, label: 'DDL Schema', icon: Code }
                ].map(subTab => {
                  const Icon = subTab.icon;
                  const isActive = activeSubTab === subTab.id;
                  return (
                    <button
                      key={subTab.id}
                      onClick={() => {
                        setActiveSubTab(subTab.id);
                        playSound('click', soundEnabled);
                      }}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all duration-300 cursor-pointer border ${
                        isActive 
                          ? 'text-white border-white/10' 
                          : 'text-slate-500 border-transparent hover:text-slate-300'
                      }`}
                      style={{
                        backgroundColor: isActive ? `${theme.colorX}12` : 'transparent',
                        borderColor: isActive ? `${theme.colorX}30` : 'transparent'
                      }}
                    >
                      <Icon size={12} style={{ color: isActive ? theme.colorX : undefined }} />
                      {subTab.label}
                    </button>
                  );
                })}
              </div>

              {activeSubTab === 'BROWSE' && activeTable && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleExportCSV(activeTable, tableDataResult.rows)}
                    className="flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider bg-white/5 hover:bg-white/10 text-slate-300 px-2.5 py-1 rounded-md border border-white/5 transition-all cursor-pointer"
                  >
                    <FileSpreadsheet size={11} />
                    Export CSV
                  </button>
                </div>
              )}
            </div>

            {/* Sub-tab Panels */}
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
              
              {/* TAB 1: DATA EXPLORER / TABLE BROWSER */}
              {activeSubTab === 'BROWSE' && (
                <div className="flex flex-col gap-4 flex-1">
                  {/* Search and Filters */}
                  <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                    <div className="relative w-full sm:max-w-xs">
                      <input 
                        type="text"
                        value={browseSearchQuery}
                        onChange={(e) => {
                          setBrowseSearchQuery(e.target.value);
                          setBrowsePage(1);
                        }}
                        placeholder="Filter rows..."
                        className="w-full text-xs bg-black/60 border border-white/5 rounded-xl py-2.5 pl-9 pr-4 text-white focus:outline-none focus:border-white/20 font-mono"
                      />
                      <Table size={13} className="absolute left-3.5 top-3.5 text-slate-500" />
                    </div>

                    {/* Column Toggles */}
                    <div className="relative">
                      <button
                        onClick={() => setIsColumnDropdownOpen(!isColumnDropdownOpen)}
                        className="flex items-center gap-1.5 py-2 px-3 rounded-xl border border-white/5 bg-black/40 hover:bg-black/60 font-mono text-[10px] font-bold text-slate-400 hover:text-white transition-all cursor-pointer"
                      >
                        <Eye size={12} />
                        Columns Toggle
                      </button>

                      {isColumnDropdownOpen && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setIsColumnDropdownOpen(false)} />
                          <div className="absolute right-0 mt-2 z-20 w-44 rounded-xl border border-white/10 bg-slate-950 p-2.5 shadow-2xl flex flex-col gap-1.5">
                            <span className="text-[8px] font-mono text-slate-500 font-bold uppercase tracking-wider border-b border-white/5 pb-1 mb-1">
                              Visible Columns
                            </span>
                            {activeTableInfo?.columns.map(col => (
                              <label 
                                key={col.name} 
                                className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white cursor-pointer py-0.5"
                              >
                                <input 
                                  type="checkbox"
                                  checked={!!visibleColumns[col.name]}
                                  onChange={() => {
                                    setVisibleColumns(prev => ({
                                      ...prev,
                                      [col.name]: !prev[col.name]
                                    }));
                                  }}
                                  className="accent-cyan-500 rounded border-white/10 bg-black/50"
                                />
                                <span className="truncate">{col.name}</span>
                              </label>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Spreadsheet Grid */}
                  <div className="border border-white/5 rounded-xl overflow-hidden bg-black/20 flex-1 flex flex-col">
                    <div className="overflow-x-auto w-full max-h-[400px]">
                      <table className="w-full text-left border-collapse font-mono text-[11px]">
                        <thead>
                          <tr className="border-b border-white/10 bg-white/[0.02]">
                            {tableDataResult.columns
                              .filter(col => visibleColumns[col])
                              .map(col => (
                                <th 
                                  key={col} 
                                  onClick={() => {
                                    if (browseSortCol === col) {
                                      setBrowseSortDir(prev => prev === 'ASC' ? 'DESC' : 'ASC');
                                    } else {
                                      setBrowseSortCol(col);
                                      setBrowseSortDir('ASC');
                                    }
                                  }}
                                  className="px-4 py-3 font-semibold text-slate-400 hover:text-white cursor-pointer select-none truncate hover:bg-white/[0.02] border-r border-white/5"
                                >
                                  <div className="flex items-center gap-1.5">
                                    {col}
                                    {browseSortCol === col && (
                                      <span className="text-[8px] font-black" style={{ color: theme.colorX }}>
                                        {browseSortDir === 'ASC' ? '▲' : '▼'}
                                      </span>
                                    )}
                                  </div>
                                </th>
                              ))}
                          </tr>
                        </thead>
                        <tbody>
                          {tableDataResult.rows.length === 0 ? (
                            <tr>
                              <td 
                                colSpan={tableDataResult.columns.filter(col => visibleColumns[col]).length}
                                className="text-center py-10 text-slate-500 text-xs italic"
                              >
                                No matching records found.
                              </td>
                            </tr>
                          ) : (
                            tableDataResult.rows.map((row, rIdx) => (
                              <tr 
                                key={rIdx} 
                                className="border-b border-white/5 hover:bg-white/[0.01] transition-colors"
                              >
                                {tableDataResult.columns
                                  .filter(col => visibleColumns[col])
                                  .map(col => {
                                    const val = row[col];
                                    const renderedVal = val === null ? (
                                      <span className="text-slate-600 font-semibold select-none">NULL</span>
                                    ) : typeof val === 'object' ? (
                                      JSON.stringify(val)
                                    ) : (
                                      String(val)
                                    );
                                    return (
                                      <td key={col} className="px-4 py-2.5 truncate max-w-[200px] border-r border-white/5 text-slate-300">
                                        {renderedVal}
                                      </td>
                                    );
                                  })}
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Grid Pagination Footer */}
                    {tableDataResult.totalCount > 0 && (
                      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between border-t border-white/5 px-4 py-3 bg-black/40">
                        <div className="text-[10px] text-slate-500 font-mono">
                          Showing <span className="font-bold text-slate-300">{Math.min((browsePage - 1) * rowsPerPage + 1, tableDataResult.totalCount)}</span> to <span className="font-bold text-slate-300">{Math.min(browsePage * rowsPerPage, tableDataResult.totalCount)}</span> of <span className="font-bold text-slate-300">{tableDataResult.totalCount}</span> entries
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            disabled={browsePage === 1}
                            onClick={() => { setBrowsePage(prev => prev - 1); playSound('click', soundEnabled); }}
                            className="px-2 py-1 border border-white/5 rounded bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 text-[10px] font-bold uppercase transition-all cursor-pointer"
                          >
                            Prev
                          </button>
                          
                          <span className="text-[10px] text-slate-400 font-semibold px-2">
                            Page {browsePage} of {Math.ceil(tableDataResult.totalCount / rowsPerPage) || 1}
                          </span>

                          <button
                            disabled={browsePage >= Math.ceil(tableDataResult.totalCount / rowsPerPage)}
                            onClick={() => { setBrowsePage(prev => prev + 1); playSound('click', soundEnabled); }}
                            className="px-2 py-1 border border-white/5 rounded bg-white/5 text-slate-400 hover:text-white disabled:opacity-30 disabled:hover:text-slate-400 text-[10px] font-bold uppercase transition-all cursor-pointer"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: SQL CONSOLE */}
              {activeSubTab === 'CONSOLE' && (
                <div className="flex flex-col gap-4 flex-1">
                  
                  {/* Editor Top Bar Controls */}
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                    <span className="text-[9px] font-mono text-slate-500 font-bold uppercase tracking-wider">
                      Write queries. Use Ctrl + Enter to run.
                    </span>

                    {/* Pre-defined templates select */}
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">Templates:</span>
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            setSqlQuery(e.target.value);
                            playSound('click', soundEnabled);
                          }
                        }}
                        className="bg-black/60 border border-white/5 rounded-xl px-3 py-2 text-xs font-mono text-slate-300 w-full sm:w-60 focus:outline-none focus:border-white/20"
                      >
                        <option value="">Select query snippet...</option>
                        {tables.some(t => t.name === 'matches') && (
                          <>
                            <option value="SELECT * FROM matches ORDER BY created_at DESC LIMIT 20;">View Recent Matches</option>
                            <option value="SELECT winner, COUNT(*) as count FROM matches GROUP BY winner ORDER BY count DESC;">Games Won by Player ID</option>
                            <option value="SELECT mode, AVG(duration_secs) as avg_duration, AVG(turns_count) as avg_turns FROM matches GROUP BY mode;">Game Length and Turns by Mode</option>
                          </>
                        )}
                        {tables.some(t => t.name === 'leaderboard') && (
                          <>
                            <option value="SELECT * FROM leaderboard ORDER BY wins DESC, win_rate DESC LIMIT 10;">Top Leaderboard Stats</option>
                            <option value="SELECT name, streak FROM leaderboard ORDER BY streak DESC LIMIT 5;">Best Current Win Streaks</option>
                          </>
                        )}
                        {tables.some(t => t.name === 'rooms') && (
                          <option value="SELECT status, COUNT(*) FROM rooms GROUP BY status;">Multiplayer Room States</option>
                        )}
                        <option value="SELECT name FROM sqlite_master WHERE type='table';">Show Database Schema Tables</option>
                        <option value="SELECT sqlite_version();">Get SQLite Core Version</option>
                      </select>
                    </div>
                  </div>

                  {/* Terminal Textarea Code Editor */}
                  <div className="relative rounded-xl border border-white/5 overflow-hidden bg-black/40">
                    {/* Glowing indicator line */}
                    <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: `linear-gradient(90deg, ${theme.colorX}, transparent)` }} />
                    
                    <textarea
                      value={sqlQuery}
                      onChange={(e) => setSqlQuery(e.target.value)}
                      onKeyDown={handleKeyDown}
                      spellCheck={false}
                      className="w-full h-36 bg-black/30 text-white font-mono text-xs p-4 focus:outline-none leading-relaxed select-text placeholder-slate-700 block"
                    />

                    {/* Run command button */}
                    <div className="flex items-center justify-between px-4 py-2 bg-black/60 border-t border-white/5">
                      <div className="text-[10px] font-mono text-slate-500 flex items-center gap-1.5 select-none">
                        <Terminal size={11} />
                        READY
                      </div>
                      
                      <button
                        onClick={handleExecuteConsole}
                        className="flex items-center gap-1.5 py-1.5 px-4 rounded-lg font-mono text-[10px] font-bold uppercase tracking-wider transition-all duration-300 hover:scale-[1.02] cursor-pointer"
                        style={{
                          backgroundColor: `${theme.colorX}15`,
                          borderColor: theme.colorX,
                          borderWidth: '1px',
                          color: theme.colorX,
                          boxShadow: `0 0 10px ${theme.colorX}20`
                        }}
                      >
                        <Play size={10} />
                        Execute
                      </button>
                    </div>
                  </div>

                  {/* Query Execution Status Panel */}
                  {consoleResult && (
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-500 border-b border-white/5 pb-2">
                        <span>CONSOLE RUN STATISTICS</span>
                        <span className="flex items-center gap-3">
                          <span>TIME: <span className="text-slate-300 font-semibold">{consoleResult.execTimeMs} ms</span></span>
                          {!consoleResult.error && (
                            <span>ROWS: <span className="text-slate-300 font-semibold">{consoleResult.rows.length}</span></span>
                          )}
                        </span>
                      </div>

                      {consoleResult.error ? (
                        /* SQL Error Message styling */
                        <div className="rounded-xl border border-red-950 bg-red-950/20 text-red-400 p-4 font-mono text-xs flex gap-2 items-start">
                          <AlertCircle size={14} className="shrink-0 mt-0.5" />
                          <div className="flex flex-col gap-1">
                            <span className="font-bold">SQLITE EXCEPTION:</span>
                            <span className="text-red-300 select-text leading-relaxed">{consoleResult.error}</span>
                          </div>
                        </div>
                      ) : (
                        /* SQL Result grid view */
                        <div className="border border-white/5 rounded-xl overflow-hidden bg-black/20 flex flex-col">
                          <div className="overflow-x-auto w-full max-h-[300px]">
                            <table className="w-full text-left border-collapse font-mono text-[11px]">
                              <thead>
                                <tr className="border-b border-white/10 bg-white/[0.02]">
                                  {consoleResult.columns.map(col => (
                                    <th key={col} className="px-4 py-2.5 font-semibold text-slate-400 border-r border-white/5 truncate bg-black/40">
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {consoleResult.rows.length === 0 ? (
                                  <tr>
                                    <td 
                                      colSpan={consoleResult.columns.length || 1}
                                      className="text-center py-8 text-slate-500 text-xs italic"
                                    >
                                      Query finished with zero rows returned.
                                    </td>
                                  </tr>
                                ) : (
                                  consoleResult.rows.map((row, rIdx) => (
                                    <tr 
                                      key={rIdx} 
                                      className="border-b border-white/5 hover:bg-white/[0.01] transition-colors"
                                    >
                                      {consoleResult.columns.map(col => {
                                        const val = row[col];
                                        return (
                                          <td key={col} className="px-4 py-2 border-r border-white/5 text-slate-300 truncate max-w-[200px]">
                                            {val === null ? (
                                              <span className="text-slate-600 font-semibold select-none">NULL</span>
                                            ) : typeof val === 'object' ? (
                                              JSON.stringify(val)
                                            ) : (
                                              String(val)
                                            )}
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Query History list */}
                  {queryHistory.length > 0 && (
                    <div className="flex flex-col gap-2 pt-2">
                      <span className="text-[9px] font-mono text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1.5 select-none">
                        <History size={10} />
                        Query Terminal History
                      </span>
                      <div className="flex flex-col gap-1.5">
                        {queryHistory.slice(0, 5).map((q, idx) => (
                          <div 
                            key={idx}
                            onClick={() => {
                              setSqlQuery(q);
                              playSound('click', soundEnabled);
                            }}
                            className="text-[10px] font-mono text-slate-400 bg-white/[0.01] border border-white/5 hover:bg-white/[0.03] hover:text-white px-3 py-2 rounded-lg cursor-pointer truncate"
                          >
                            {q}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: VISUALIZATIONS CHARTS */}
              {activeSubTab === 'CHARTS' && (
                <div className="flex flex-col gap-4 flex-1">
                  
                  {/* Select Axis fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-white/5 pb-4">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider">
                        X-Axis (Label Column)
                      </span>
                      <select
                        value={chartXCol}
                        onChange={(e) => setChartXCol(e.target.value)}
                        className="bg-black/60 border border-white/5 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-300 focus:outline-none focus:border-white/20"
                      >
                        <option value="">Select column...</option>
                        {chartOptions.columns.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider">
                        Y-Axis (Value Column)
                      </span>
                      <select
                        value={chartYCol}
                        onChange={(e) => setChartYCol(e.target.value)}
                        className="bg-black/60 border border-white/5 rounded-xl px-3 py-2.5 text-xs font-mono text-slate-300 focus:outline-none focus:border-white/20"
                      >
                        <option value="">Select column...</option>
                        {chartOptions.numericColumns.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider">
                        Chart Preset Style
                      </span>
                      <div className="flex border border-white/5 rounded-xl p-1 bg-black/60">
                        <button
                          onClick={() => setChartType('BAR')}
                          className={`flex-1 py-1.5 text-center text-xs font-mono font-semibold rounded-lg uppercase transition-all cursor-pointer ${
                            chartType === 'BAR' ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          Bar
                        </button>
                        <button
                          onClick={() => setChartType('LINE')}
                          className={`flex-1 py-1.5 text-center text-xs font-mono font-semibold rounded-lg uppercase transition-all cursor-pointer ${
                            chartType === 'LINE' ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          Line
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* SVG Chart display */}
                  {chartData.length === 0 ? (
                    <div className="text-center py-20 text-slate-500 font-mono text-xs italic">
                      Please run a query returning numeric data, then configure your X and Y axes above.
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-black/20 border border-white/5 overflow-hidden">
                      <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-widest mb-4">
                        Graph Output: {chartYCol} vs {chartXCol} (showing top 15 records)
                      </span>
                      
                      {/* Responsive SVG Canvas */}
                      <svg 
                        viewBox={`0 0 ${svgChartDimensions.width} ${svgChartDimensions.height}`} 
                        className="w-full max-w-xl h-auto select-none"
                      >
                        {/* Define gradients and glow filters */}
                        <defs>
                          <linearGradient id="neonGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor={theme.colorX} stopOpacity="1" />
                            <stop offset="100%" stopColor={theme.colorX} stopOpacity="0.2" />
                          </linearGradient>
                          <filter id="glow" x="-10%" y="-10%" width="120%" height="120%">
                            <feGaussianBlur stdDeviation="3" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>

                        {/* Grid lines */}
                        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                          const yPos = svgChartDimensions.padding + ratio * (svgChartDimensions.height - svgChartDimensions.padding * 2);
                          const gridVal = (chartMaxY - (ratio * chartMaxY)).toFixed(0);
                          return (
                            <g key={idx} className="opacity-15">
                              <line 
                                x1={svgChartDimensions.padding} 
                                y1={yPos} 
                                x2={svgChartDimensions.width - svgChartDimensions.padding} 
                                y2={yPos} 
                                stroke="#ffffff" 
                                strokeWidth="0.5" 
                                strokeDasharray="3"
                              />
                              <text 
                                x={svgChartDimensions.padding - 8} 
                                y={yPos + 4} 
                                textAnchor="end" 
                                fill="#ffffff" 
                                fontSize="9" 
                                fontFamily="monospace"
                              >
                                {gridVal}
                              </text>
                            </g>
                          );
                        })}

                        {/* X-axis labels and graphics */}
                        {chartData.map((d, idx) => {
                          const numItems = chartData.length;
                          const usableWidth = svgChartDimensions.width - svgChartDimensions.padding * 2;
                          const barSpacing = usableWidth / numItems;
                          const xPos = svgChartDimensions.padding + idx * barSpacing + barSpacing / 2;
                          
                          // heights
                          const innerHeight = svgChartDimensions.height - svgChartDimensions.padding * 2;
                          const itemHeight = (d.y / chartMaxY) * innerHeight;
                          const yPos = svgChartDimensions.height - svgChartDimensions.padding - itemHeight;
                          const barWidth = Math.max(12, barSpacing * 0.55);

                          return (
                            <g key={idx} className="group">
                              {chartType === 'BAR' ? (
                                /* BAR CHART RENDER */
                                <>
                                  <rect
                                    x={xPos - barWidth / 2}
                                    y={yPos}
                                    width={barWidth}
                                    height={Math.max(1, itemHeight)}
                                    fill="url(#neonGradient)"
                                    stroke={theme.colorX}
                                    strokeWidth="1.5"
                                    filter="url(#glow)"
                                    rx="2"
                                    className="transition-all duration-300 hover:opacity-80"
                                  />
                                  <text
                                    x={xPos}
                                    y={yPos - 6}
                                    textAnchor="middle"
                                    fill="#ffffff"
                                    fontSize="8"
                                    fontFamily="monospace"
                                    fontWeight="bold"
                                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                                  >
                                    {d.y.toFixed(0)}
                                  </text>
                                </>
                              ) : (
                                /* LINE CHART RENDER */
                                <>
                                  <circle
                                    cx={xPos}
                                    cy={yPos}
                                    r="4"
                                    fill={theme.colorX}
                                    stroke="#ffffff"
                                    strokeWidth="1"
                                    filter="url(#glow)"
                                  />
                                  {idx < numItems - 1 && (() => {
                                    const nextD = chartData[idx + 1];
                                    const nextX = svgChartDimensions.padding + (idx + 1) * barSpacing + barSpacing / 2;
                                    const nextHeight = (nextD.y / chartMaxY) * innerHeight;
                                    const nextY = svgChartDimensions.height - svgChartDimensions.padding - nextHeight;
                                    return (
                                      <line
                                        x1={xPos}
                                        y1={yPos}
                                        x2={nextX}
                                        y2={nextY}
                                        stroke={theme.colorX}
                                        strokeWidth="2.5"
                                        filter="url(#glow)"
                                        className="opacity-75"
                                      />
                                    );
                                  })()}
                                </>
                              )}

                              {/* Label rotated or standard */}
                              <text
                                x={xPos}
                                y={svgChartDimensions.height - svgChartDimensions.padding + 14}
                                textAnchor="middle"
                                fill="#94a3b8"
                                fontSize="7.5"
                                fontFamily="monospace"
                                transform={`rotate(-15, ${xPos}, ${svgChartDimensions.height - svgChartDimensions.padding + 14})`}
                                className="truncate"
                              >
                                {d.x.length > 10 ? `${d.x.substring(0, 8)}..` : d.x}
                              </text>
                            </g>
                          );
                        })}

                        {/* Chart Borders */}
                        <line 
                          x1={svgChartDimensions.padding} 
                          y1={svgChartDimensions.height - svgChartDimensions.padding} 
                          x2={svgChartDimensions.width - svgChartDimensions.padding} 
                          y2={svgChartDimensions.height - svgChartDimensions.padding} 
                          stroke="#ffffff" 
                          strokeOpacity="0.2" 
                          strokeWidth="1"
                        />
                        <line 
                          x1={svgChartDimensions.padding} 
                          y1={svgChartDimensions.padding} 
                          x2={svgChartDimensions.padding} 
                          y2={svgChartDimensions.height - svgChartDimensions.padding} 
                          stroke="#ffffff" 
                          strokeOpacity="0.2" 
                          strokeWidth="1"
                        />
                      </svg>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: SCHEMA DDL */}
              {activeSubTab === 'DDL' && (
                <div className="flex flex-col gap-4 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">
                      Database Table SQL Definition SQL
                    </span>
                    {activeTableInfo?.ddl && (
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(activeTableInfo.ddl);
                          playSound('click', soundEnabled);
                          setAlert({ type: 'success', text: 'DDL copied to clipboard!' });
                        }}
                        className="text-[10px] font-mono text-cyan-400 font-bold uppercase tracking-wider bg-cyan-950/20 border border-cyan-500/30 px-3 py-1 rounded-lg transition-all cursor-pointer"
                      >
                        Copy SQL
                      </button>
                    )}
                  </div>

                  <div className="rounded-xl border border-white/5 bg-black/40 p-4 overflow-x-auto min-h-[150px]">
                    {activeTableInfo?.ddl ? (
                      <pre className="text-xs font-mono text-slate-300 select-text leading-relaxed whitespace-pre-wrap">
                        {activeTableInfo.ddl}
                      </pre>
                    ) : (
                      <div className="text-center py-10 text-slate-500 font-mono text-xs italic">
                        No table structure information available.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>
        )}
      </div>

    </div>
  );
}
