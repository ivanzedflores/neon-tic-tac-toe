import React, { useEffect, useMemo, useState } from 'react';
import { Database, RefreshCw, Table, FileSpreadsheet } from 'lucide-react';
import { ThemeConfig } from '../types';
import { playSound } from '../lib/audio';

interface ApiDbTabProps {
  theme: ThemeConfig;
  soundEnabled: boolean;
}

export default function ApiDbTab({ theme, soundEnabled }: ApiDbTabProps) {
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{type:'success'|'error'|'info'; text:string} | null>(null);
  const [tables, setTables] = useState<Array<{name:string;columns:string[];rows:any[]}>>([]);
  const [activeTable, setActiveTable] = useState<string>('');
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [page, setPage] = useState<number>(1);

  const endpoints = useMemo(() => ([
    { name: 'matches', url: '/api/matches' },
    { name: 'leaderboard', url: '/api/leaderboard' },
    { name: 'players', url: '/api/players' },
    { name: 'scores', url: '/api/scores' }
  ]), []);

  useEffect(() => {
    if (alert) {
      const t = setTimeout(() => setAlert(null), 4000);
      return () => clearTimeout(t);
    }
  }, [alert]);

  const fetchTable = async (ep:{name:string;url:string}) => {
    const res = await fetch(ep.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const cols = Array.from(new Set(data.flatMap((r:any)=>Object.keys(r))));
    return { name: ep.name, columns: cols, rows: data };
  };

  const connectToBackend = async () => {
    setLoading(true);
    try {
      const loaded: Array<{name:string;columns:string[];rows:any[]}> = [];
      for (const ep of endpoints) {
        try {
          const t = await fetchTable(ep);
          loaded.push(t);
        } catch (e) {
          // skip missing endpoints
        }
      }
      if (loaded.length === 0) {
        setAlert({ type: 'error', text: 'No backend endpoints responded. Ensure Flask server is running.' });
      } else {
        setTables(loaded);
        setActiveTable(loaded[0].name);
        setAlert({ type: 'success', text: 'Loaded data from backend.' });
      }
    } catch (err:any) {
      setAlert({ type: 'error', text: String(err) });
    } finally {
      setLoading(false);
    }
  };

  const loadDemoData = () => {
    const matches = [
      { id:1, playerX:'Lead_Strategist', playerO:'Chief_Director', winner:'X', durationSecs:45, turnsCount:9, mode:'PVP', difficulty:null, date:'2026-07-10T12:00:00Z' },
      { id:2, playerX:'Lead_Strategist', playerO:'Stratos AI', winner:'O', durationSecs:32, turnsCount:8, mode:'AI', difficulty:'IMPOSSIBLE', date:'2026-07-11T14:30:00Z' }
    ];
    const leaderboard = [
      { name:'Lead_Strategist', games:4, wins:2, streak:1, winRate:50, lastUpdated:'2026-07-13T18:45:00Z' }
    ];
    const players = [{ id:1, name:'Lead_Strategist' }];
    const scores = [{ id:1, playerId:1, playerName:'Lead_Strategist', points:100, createdAt:'2026-07-13T18:45:00Z' }];
    const loaded = [
      { name: 'matches', columns: Object.keys(matches[0]), rows: matches },
      { name: 'leaderboard', columns: Object.keys(leaderboard[0]), rows: leaderboard },
      { name: 'players', columns: Object.keys(players[0]), rows: players },
      { name: 'scores', columns: Object.keys(scores[0]), rows: scores }
    ];
    setTables(loaded);
    setActiveTable(loaded[0].name);
    setAlert({ type: 'info', text: 'Loaded demo data.' });
  };

  const current = tables.find(t => t.name === activeTable);
  const totalCount = current ? current.rows.length : 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / rowsPerPage));
  const pageRows = current ? current.rows.slice((page-1)*rowsPerPage, page*rowsPerPage) : [];

  const exportCSV = (name:string, rows:any[]) => {
    if (rows.length === 0) return;
    playSound('click', soundEnabled);
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(','), ...rows.map(r=>headers.map(h=>String(r[h]??'')).map(v=>v.replace(/"/g,'""')).map(v=>v.includes(',')||v.includes('\n')||v.includes('"')?`"${v}"`:v).join(','))].join('\n');
    const url = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    const a = document.createElement('a'); a.href = url; a.download = `${name}_export.csv`; document.body.appendChild(a); a.click(); a.remove();
    setAlert({ type: 'success', text: 'CSV exported.' });
  };

  return (
    <div className="max-w-6xl mx-auto flex flex-col md:grid md:grid-cols-12 gap-6 pt-4 pb-24 px-4 min-h-[70vh]">
      {alert && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-md bg-black/70">{alert.text}</div>
      )}

      <div className="md:col-span-4 flex flex-col gap-4">
        <div className="rounded-xl border p-4 bg-black/40">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-mono font-bold">Database</div>
            <div className="text-xs text-slate-400">Tables: {tables.length}</div>
          </div>
          <button onClick={connectToBackend} disabled={loading} className="w-full py-2 mb-2 rounded bg-indigo-700 text-white">{loading? 'Connecting...':'Connect to Backend'}</button>
          <button onClick={loadDemoData} className="w-full py-2 rounded border mt-1">Load Demo Data</button>
        </div>

        <div className="rounded-xl border p-4 bg-black/40 flex-1 overflow-auto">
          <div className="text-[9px] font-mono uppercase text-slate-400 mb-2">Schema</div>
          {tables.length === 0 ? (
            <div className="text-sm text-slate-500">No tables loaded.</div>
          ) : (
            tables.map(t => (
              <button key={t.name} onClick={() => { setActiveTable(t.name); setPage(1); playSound('click', soundEnabled); }} className={`w-full text-left py-2 px-2 rounded ${activeTable===t.name? 'bg-white/5':''}`}>{t.name} <span className="text-xs text-slate-400">({t.rows.length})</span></button>
            ))
          )}
        </div>
      </div>

      <div className="md:col-span-8 flex flex-col gap-4">
        {!current ? (
          <div className="rounded-xl border p-6 bg-black/40 text-center">
            <Database size={36} className="mx-auto mb-4" />
            <div className="text-sm font-mono mb-2">API Database Viewer</div>
            <div className="text-xs text-slate-500">Connect to your Flask backend to view live data, or load demo data for a local preview.</div>
          </div>
        ) : (
          <div className="rounded-xl border p-4 bg-black/40">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-mono font-bold">{current.name}</div>
              <div className="flex items-center gap-2">
                <button onClick={() => exportCSV(current.name, pageRows)} className="text-xs px-2 py-1 border rounded">Export CSV</button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-sm">
                <thead>
                  <tr className="text-slate-400 text-xs">
                    {current.columns.map(col => <th key={col} className="px-3 py-2">{col}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length === 0 ? (
                    <tr><td colSpan={current.columns.length} className="py-6 text-center text-slate-500">No rows</td></tr>
                  ) : (
                    pageRows.map((r,ri)=>(
                      <tr key={ri} className="border-t border-white/5 hover:bg-white/2">
                        {current.columns.map(c=> <td key={c} className="px-3 py-2 truncate max-w-[220px]">{String(r[c] ?? '')}</td>)}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between mt-3 text-xs text-slate-400">
              <div>Showing {Math.min((page-1)*rowsPerPage+1, totalCount)} to {Math.min(page*rowsPerPage, totalCount)} of {totalCount}</div>
              <div className="flex items-center gap-2">
                <button onClick={()=> setPage(p=>Math.max(1,p-1))} disabled={page===1} className="px-2 py-1 border rounded">Prev</button>
                <div>Page {page} / {totalPages}</div>
                <button onClick={()=> setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages} className="px-2 py-1 border rounded">Next</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
