import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Activity, Play, Square, Globe, Activity as JitterIcon } from 'lucide-react';
import { systemApi } from '@/services/systemApi';

interface NetworkLatencyDiagnosticProps {
  lang: 'KO' | 'EN';
  addLog: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const DEFAULT_TARGETS = [
  { name: 'Google DNS', address: '8.8.8.8' },
  { name: 'Cloudflare', address: '1.1.1.1' },
  { name: 'Gateway', address: '192.168.0.1' },
  { name: 'Localhost', address: '127.0.0.1' },
];

export const NetworkLatencyDiagnostic: React.FC<NetworkLatencyDiagnosticProps> = ({ lang, addLog }) => {
  const [target, setTarget] = useState('8.8.8.8');
  const [isPinging, setIsPinging] = useState(false);
  const [history, setHistory] = useState<number[]>([]);
  const [stats, setStats] = useState({ min: 0, max: 0, avg: 0, last: 0, jitter: 0 });
  const pingRef = useRef<NodeJS.Timeout | null>(null);
  const historyLimit = 40;

  const updateStats = useCallback((data: number[]) => {
    const validData = data.filter(v => v >= 0);
    if (validData.length === 0) return;

    const min = Math.min(...validData);
    const max = Math.max(...validData);
    const avg = Math.round(validData.reduce((a, b) => a + b, 0) / validData.length);
    const last = validData[validData.length - 1];
    
    let jitter = 0;
    if (validData.length > 1) {
      const diffs = [];
      for (let i = 1; i < validData.length; i++) {
        diffs.push(Math.abs(validData[i] - validData[i-1]));
      }
      jitter = Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length);
    }

    setStats({ min, max, avg, last, jitter });
  }, []);

  const performPing = useCallback(async () => {
    try {
      // Test-Connection is more structured for numeric output
      const psScript = `(Test-Connection -ComputerName ${target} -Count 1 -ErrorAction SilentlyContinue).ResponseTime`;
      const res = await systemApi.runPowerShell(psScript, 'NetworkPing');
      
      let latency = -1;
      if (res.success && res.output) {
        const val = parseInt(res.output.trim());
        if (!isNaN(val)) latency = val;
      }

      // If latency is still -1, try fallback parsing of standard ping
      if (latency === -1) {
        const pingFallback = await systemApi.runPowerShell(`ping ${target} -n 1`, 'NetworkPingFallback');
        if (pingFallback.success && pingFallback.output) {
          const match = pingFallback.output.match(/time[=<](\d+)ms/i);
          if (match) latency = parseInt(match[1]);
        }
      }

      setHistory(prev => {
        const next = [...prev, latency].slice(-historyLimit);
        updateStats(next);
        return next;
      });
    } catch (e) {
      console.error("Ping error", e);
      setHistory(prev => [...prev, -1].slice(-historyLimit));
    }
  }, [target, updateStats]);

  useEffect(() => {
    if (isPinging) {
      const interval = setInterval(performPing, 2000);
      pingRef.current = interval;
      // Initial ping
      performPing();
    } else {
      if (pingRef.current) clearInterval(pingRef.current);
    }
    return () => {
      if (pingRef.current) clearInterval(pingRef.current);
    };
  }, [isPinging, performPing]);

  const togglePing = () => {
    if (!isPinging) {
      setHistory([]);
      setStats({ min: 0, max: 0, avg: 0, last: 0, jitter: 0 });
      addLog(lang === 'KO' ? `${target} 실시간 지연시간 진단 개시` : `Starting real-time latency diagnostic for ${target}`, 'info');
    } else {
      addLog(lang === 'KO' ? `진단 세션 종료` : `Stopping diagnostic session`, 'info');
    }
    setIsPinging(!isPinging);
  };

  const renderChart = () => {
    if (history.length === 0) {
      return (
        <div className="h-40 flex items-center justify-center border border-dashed border-white/10 rounded-3xl bg-slate-950/40">
          <div className="flex flex-col items-center gap-3">
            <Activity className="w-6 h-6 text-slate-700 animate-pulse" />
            <span className="text-[10px] text-slate-600 font-bold uppercase tracking-[0.2em]">
              {lang === 'KO' ? '네트워크 스트림 대기 중...' : 'Waiting for network stream...'}
            </span>
          </div>
        </div>
      );
    }

    const width = 600;
    const height = 160;
    const padding = 20;
    const chartHeight = height - padding * 2;
    const chartWidth = width - padding * 2;
    
    const validData = history.filter(v => v >= 0);
    const maxValue = Math.max(80, ...validData) * 1.3;
    
    const points = history.map((val, i) => {
      const x = padding + (i / (historyLimit - 1)) * chartWidth;
      const y = val < 0 ? height - padding : height - padding - (val / maxValue) * chartHeight;
      return `${x},${y}`;
    }).join(' ');

    return (
      <div className="relative group bg-slate-950/50 rounded-3xl border border-white/5 p-4 overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 overflow-visible preserve-3d">
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((p) => {
             const y = padding + (1-p) * chartHeight;
             return (
               <React.Fragment key={p}>
                 <line x1={padding} y1={y} x2={width-padding} y2={y} stroke="currentColor" className="text-white/5" strokeWidth="1" strokeDasharray="4" />
                 <text x={padding - 5} y={y} className="text-[8px] fill-slate-700 font-mono text-right" dominantBaseline="middle" textAnchor="end">
                   {Math.round(maxValue * p)}
                 </text>
               </React.Fragment>
             );
          })}
          
          {/* Main path with glow */}
          <polyline
            fill="none"
            stroke="url(#lineGradient)"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="filter drop-shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all duration-700"
            points={points}
          />
          
          {/* Gradient Fill */}
          <path
            d={`M ${padding},${height-padding} L ${points} L ${padding + ((history.length - 1) / (historyLimit - 1)) * chartWidth},${height-padding} Z`}
            fill="url(#areaGradient)"
            className="transition-all duration-700"
          />

          <defs>
            <linearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
            <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Current cursor indicator */}
          {history.length > 0 && history[history.length - 1] >= 0 && (
            <g className="animate-in fade-in zoom-in duration-300">
               <circle
                 cx={padding + ((history.length - 1) / (historyLimit - 1)) * chartWidth}
                 cy={height - padding - (history[history.length - 1] / maxValue) * chartHeight}
                 r="4"
                 className="fill-white"
               />
               <circle
                 cx={padding + ((history.length - 1) / (historyLimit - 1)) * chartWidth}
                 cy={height - padding - (history[history.length - 1] / maxValue) * chartHeight}
                 r="8"
                 className="fill-indigo-500/30 animate-ping"
               />
            </g>
          )}
        </svg>
      </div>
    );
  };

  return (
    <div className="bg-slate-900/60 dark:bg-black/60 border border-white/10 rounded-[32px] p-8 space-y-8 backdrop-blur-3xl shadow-2xl relative overflow-hidden group">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-indigo-500/5 blur-[100px] rounded-full pointer-events-none" />
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="p-4 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl shadow-xl shadow-indigo-500/20 text-white">
              <Activity className={`w-6 h-6 ${isPinging ? 'animate-pulse' : ''}`} />
            </div>
            {isPinging && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
            )}
          </div>
          <div>
            <h3 className="text-xl font-black text-white tracking-tight">
              {lang === 'KO' ? '네트워크 지연시간 정밀 진단' : 'Network Latency Diagnostic'}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="px-2 py-0.5 bg-indigo-500/10 border border-indigo-500/20 rounded-md text-[9px] font-black text-indigo-400 uppercase tracking-widest">ICMP ENGINE</span>
              <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded-md text-[9px] font-black text-emerald-400 uppercase tracking-widest">REAL-TIME</span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={togglePing}
            className={`group relative flex items-center gap-3 px-8 py-3.5 rounded-2xl text-sm font-black transition-all duration-500 transform active:scale-95 ${
              isPinging
                ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-2xl shadow-rose-600/30'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-2xl shadow-indigo-600/30'
            }`}
          >
            {isPinging ? (
              <><Square className="w-4 h-4 fill-current group-hover:scale-110 transition-transform" /> {lang === 'KO' ? '진단 중단' : 'STOP PING'}</>
            ) : (
              <><Play className="w-4 h-4 fill-current ml-0.5 group-hover:translate-x-0.5 transition-transform" /> {lang === 'KO' ? '진단 시작' : 'START PING'}</>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 relative z-10">
        {/* Configuration Panel */}
        <div className="xl:col-span-4 space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-2">
              {lang === 'KO' ? '진단 대상 설정' : 'TARGET CONFIGURATION'}
            </label>
            <div className="relative group">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-600 group-focus-within:text-indigo-400 transition-colors">
                <Globe className="w-full h-full" />
              </div>
              <input
                type="text"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                disabled={isPinging}
                className="w-full pl-12 pr-4 py-4 bg-black/40 border border-white/10 rounded-2xl text-base text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all disabled:opacity-50 font-mono shadow-inner"
                placeholder="e.g. 8.8.8.8"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {DEFAULT_TARGETS.map((t) => (
              <button
                key={t.address}
                onClick={() => setTarget(t.address)}
                disabled={isPinging}
                className={`flex flex-col p-4 rounded-2xl border transition-all text-left relative overflow-hidden group ${
                  target === t.address
                    ? 'bg-indigo-600/20 border-indigo-500/50 text-white shadow-xl shadow-indigo-500/10'
                    : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                }`}
              >
                <div className="text-[9px] font-black uppercase tracking-widest opacity-60 mb-1">{t.name}</div>
                <div className="text-xs font-mono font-bold">{t.address}</div>
                {target === t.address && (
                  <div className="absolute -right-2 -bottom-2 opacity-10">
                    <Globe className="w-12 h-12" />
                  </div>
                )}
              </button>
            ))}
          </div>

          <div className="p-6 bg-slate-950/40 rounded-3xl border border-white/5 space-y-4">
             <div className="flex items-center gap-3">
                <JitterIcon className="w-4 h-4 text-purple-400" />
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{lang === 'KO' ? '지터 및 안정성' : 'JITTER & STABILITY'}</span>
             </div>
             <div className="space-y-3">
                <div className="flex justify-between items-end">
                   <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{lang === 'KO' ? '현재 변동폭' : 'CURR VARIATION'}</span>
                   <span className="text-sm font-mono font-black text-white">{stats.jitter}ms</span>
                </div>
                <div className="h-1.5 bg-black/40 rounded-full overflow-hidden">
                   <div 
                     className="h-full bg-gradient-to-r from-indigo-500 to-purple-600 transition-all duration-500" 
                     style={{ width: `${Math.min(100, (stats.jitter / 20) * 100)}%` }}
                   />
                </div>
                <p className="text-[9px] text-slate-600 leading-relaxed italic">
                  {lang === 'KO' 
                    ? '* 지터값이 5ms 미만이면 스트리밍 및 게이밍에 매우 안정적인 상태입니다.' 
                    : '* Jitter < 5ms is considered highly stable for gaming and streaming.'}
                </p>
             </div>
          </div>
        </div>

        {/* Visualization & Stats */}
        <div className="xl:col-span-8 space-y-8">
           <div className="space-y-4">
              <div className="flex items-center justify-between px-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">
                  {lang === 'KO' ? '실시간 지연시간 그래프 (ms)' : 'REAL-TIME LATENCY STREAM (ms)'}
                </label>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-500" />
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">LATENCY</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">LOSS</span>
                  </div>
                </div>
              </div>
              {renderChart()}
           </div>

           <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: lang === 'KO' ? '최신' : 'CURRENT', val: stats.last, color: 'text-indigo-400', suffix: 'ms' },
                { label: lang === 'KO' ? '최저' : 'MINIMUM', val: stats.min, color: 'text-emerald-400', suffix: 'ms' },
                { label: lang === 'KO' ? '최고' : 'MAXIMUM', val: stats.max, color: 'text-rose-400', suffix: 'ms' },
                { label: lang === 'KO' ? '평균' : 'AVERAGE', val: stats.avg, color: 'text-amber-400', suffix: 'ms' },
              ].map((s, i) => (
                <div key={i} className="group p-5 bg-slate-950/50 border border-white/5 rounded-3xl hover:border-white/10 transition-all duration-300 shadow-lg">
                  <div className="text-[10px] text-slate-500 font-black tracking-widest mb-2 group-hover:text-slate-400 transition-colors">{s.label}</div>
                  <div className={`text-2xl font-mono font-black ${s.color} tracking-tighter`}>
                    {s.val}{s.suffix}
                  </div>
                </div>
              ))}
           </div>
        </div>
      </div>
    </div>
  );
};
