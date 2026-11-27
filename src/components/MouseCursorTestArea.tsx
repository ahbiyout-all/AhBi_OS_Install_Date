import React, { useState, useEffect, useRef } from 'react';
import { 
  MousePointer, 
  Hand, 
  HelpCircle, 
  Loader2, 
  Move, 
  XCircle, 
  Type, 
  Target,
  Sparkles,
  RefreshCw,
  Info,
  CheckCircle2,
  Lock
} from 'lucide-react';

interface MouseCursorTestAreaProps {
  lang: 'KO' | 'EN';
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
}

const LOCALIZED_TEXT = {
  KO: {
    title: '실시간 마우스 포인터 & 이벤트 테스터',
    subtitle: '마우스 이벤트 종류에 따라 자동으로 변경되는 시스템 포인터 모양과 브라우저 이벤트를 실시간으로 체험해 보세요.',
    schemeLabel: '마우스 포인터 스키마',
    eventLogLabel: '최근 마우스 이벤트 로그',
    activeCursor: '현재 활성화된 커서 스타일',
    resetLogs: '로그 초기화',
    liveFeedback: '실시간 이벤트 모니터',
    previewExplanation: '이 구역 내에서는 선택한 커서 스키마와 이벤트 종류에 따라 포인터 모양이 자동으로 변경됩니다.',
    zones: {
      default: {
        title: '기본 선택 (Default)',
        desc: '일반적인 개체 선택 시 활성화되는 기본 포인터입니다.',
        placeholder: '마우스 오버'
      },
      pointer: {
        title: '링크 선택 (Link)',
        desc: '링크, 버튼 또는 클릭 가능한 구성 요소 위에서 활성화됩니다.',
        placeholder: '손가락 호버'
      },
      help: {
        title: '도움말 선택 (Help)',
        desc: '컨텍스트 가이드 툴팁이 있는 설명 영역에서 활성화됩니다.',
        tooltipText: '가이드: 마우스 가속(정밀도 향상) 비활성화는 FPS 및 정밀 타겟 조작 시 일관된 이동 거리를 제공합니다.'
      },
      wait: {
        title: '대기 / 작업 중 (Busy)',
        desc: '시스템이 백그라운드 프로세스를 처리 중일 때 활성화됩니다.',
        btnStart: '임시 작업 실행',
        running: '작업 수행 중... (2.5초)',
        success: '완료!'
      },
      text: {
        title: '텍스트 선택 (Text)',
        desc: '문서 입력기나 편집 폼 등 텍스트 영역 위에서 활성화됩니다.',
        placeholder: '이곳에 테스트 글자를 입력해 보세요...'
      },
      notAllowed: {
        title: '선택 불가능 (Unavailable)',
        desc: '접근 권한이 없거나 잠겨 있는 비활성 개체 위에서 활성화됩니다.',
        placeholder: '권한 없음'
      },
      crosshair: {
        title: '정밀 선택 (Precision)',
        desc: '정밀 좌표 지정이나 그리기 작업 시 활성화되는 십자형 포인터입니다.',
        placeholder: '정밀 조준 구역'
      },
      drag: {
        title: '이동 및 드래그 (Move)',
        desc: '개체나 창을 드래그하거나 이동시킬 때 활성화되는 포인터입니다.',
        dragItem: '드래그 가능'
      }
    },
    schemes: {
      light: 'Windows 11 플루언트 화이트 (기본)',
      dark: 'Windows 11 옵시디언 블랙',
      neon: '게이밍 RGB 네온 글로우 (레인보우)',
      gold: '프리미엄 세레네 골드 (골드 메탈)',
      retro: 'Windows 95/98 클래식 레트로'
    },
    liveCoordinates: '정밀 추적 좌표',
    activeEvent: '감지된 최신 이벤트'
  },
  EN: {
    title: 'Mouse Pointer & Event Real-time Tester',
    subtitle: 'Interact with and test how system pointer shapes automatically adapt to different mouse event types in real time.',
    schemeLabel: 'Mouse Pointer Scheme',
    eventLogLabel: 'Recent Mouse Event Logs',
    activeCursor: 'Active Cursor Style',
    resetLogs: 'Clear Logs',
    liveFeedback: 'Live Event Monitor',
    previewExplanation: 'Within this playground, the cursor shape changes automatically based on the selected scheme and active event.',
    zones: {
      default: {
        title: 'Normal Select (Default)',
        desc: 'Standard pointer used for general item selection.',
        placeholder: 'Mouse hover'
      },
      pointer: {
        title: 'Link Select (Link)',
        desc: 'Activated on hover over links, buttons, or clickable components.',
        placeholder: 'Pointer hover'
      },
      help: {
        title: 'Help Select (Help)',
        desc: 'Activated when hovering over areas with informational helper guides.',
        tooltipText: 'Guide: Disabling mouse acceleration delivers more consistent raw cursor movement for precision.'
      },
      wait: {
        title: 'Working in Background (Busy)',
        desc: 'Activated when the system is processing background actions.',
        btnStart: 'Start Demo Task',
        running: 'Processing... (2.5s)',
        success: 'Done!'
      },
      text: {
        title: 'Text Select (Text)',
        desc: 'Activated when hovering over text fields or document inputs.',
        placeholder: 'Try typing some text here...'
      },
      notAllowed: {
        title: 'Unavailable (Locked)',
        desc: 'Activated when hovering over disabled elements or restricted paths.',
        placeholder: 'No Permission'
      },
      crosshair: {
        title: 'Precision Select (Precision)',
        desc: 'Crosshair pointer activated for pixel-precise selections and graphics.',
        placeholder: 'Precision Target Area'
      },
      drag: {
        title: 'Move & Drag (Move)',
        desc: 'Grab and move pointer activated when relocating containers or nodes.',
        dragItem: 'Drag me!'
      }
    },
    schemes: {
      light: 'Windows 11 Fluent White (Default)',
      dark: 'Windows 11 Obsidian Black',
      neon: 'Gaming RGB Neon Glow (Rainbow)',
      gold: 'Premium Serene Gold (Metallic)',
      retro: 'Windows 95/98 Classic Retro'
    },
    liveCoordinates: 'Live Tracking Coordinates',
    activeEvent: 'Latest Detected Event'
  }
};

type SchemeId = 'light' | 'dark' | 'neon' | 'gold' | 'retro';

export const MouseCursorTestArea: React.FC<MouseCursorTestAreaProps> = ({ lang, addLog }) => {
  const t = LOCALIZED_TEXT[lang];
  const [selectedScheme, setSelectedScheme] = useState<SchemeId>('light');
  const [activeCursor, setActiveCursor] = useState<string>('default');
  const [lastEvent, setLastEvent] = useState<string>('none');
  const [eventLogs, setEventLogs] = useState<{ id: string; time: string; type: string; details: string }[]>([]);
  
  // Coordinates for crosshair zone
  const [coords, setCoords] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isInsideCrosshair, setIsInsideCrosshair] = useState(false);
  const crosshairRef = useRef<HTMLDivElement>(null);

  // Busy/Loading state simulation
  const [isSimulatingBusy, setIsSimulatingBusy] = useState(false);
  const [busyProgress, setBusyProgress] = useState(0);

  // Drag state simulation
  const dragContainerRef = useRef<HTMLDivElement>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 40, y: 40 }); // Percentage pos
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Custom visual cursor state
  const playgroundRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: -100, y: -100 });
  const [isInsidePlayground, setIsInsidePlayground] = useState(false);

  // Log events helper
  const logEvent = (type: string, details: string) => {
    setLastEvent(type);
    const now = new Date();
    const timeString = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');
    setEventLogs(prev => [
      { id: Math.random().toString(), time: timeString, type, details },
      ...prev.slice(0, 14) // Keep last 15 logs
    ]);
  };

  // Log simulation to core app logs
  const handleStartBusySimulation = () => {
    if (isSimulatingBusy) return;
    setIsSimulatingBusy(true);
    setBusyProgress(0);
    logEvent('onClick', 'Started 2.5s system execution background simulation');
    addLog(lang === 'KO' ? '마우스 포인터 테스트: 대기 상태(Busy) 시뮬레이션 개시' : 'Mouse pointer test: Started Working/Busy state simulation', 'info');
    
    const interval = setInterval(() => {
      setBusyProgress(p => {
        if (p >= 100) {
          clearInterval(interval);
          setIsSimulatingBusy(false);
          addLog(lang === 'KO' ? '마우스 포인터 테스트: 대기 상태(Busy) 완료' : 'Mouse pointer test: Busy simulation completed', 'success');
          return 100;
        }
        return p + 10;
      });
    }, 250);
  };

  // Crosshair coordinates tracker
  const handleCrosshairMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!crosshairRef.current) return;
    const rect = crosshairRef.current.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    setCoords({ x, y });
    if (!isInsideCrosshair) {
      setIsInsideCrosshair(true);
      logEvent('onMouseEnter', 'Entered Precision Target zone');
    }
    if (Math.random() < 0.1) { // Throttle logs to prevent spamming
      logEvent('onMouseMove', `Moving coordinates X: ${x}px, Y: ${y}px`);
    }
  };

  // Drag and drop mechanics inside bounded box
  const handleDragStart = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!dragContainerRef.current) return;
    setIsDragging(true);
    const rect = e.currentTarget.getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left - rect.width / 2,
      y: e.clientY - rect.top - rect.height / 2
    });
    logEvent('onMouseDown', 'Start drag-and-drop node');
  };

  useEffect(() => {
    const handleGlobalMove = (e: MouseEvent) => {
      if (!isDragging || !dragContainerRef.current) return;
      const rect = dragContainerRef.current.getBoundingClientRect();
      
      // Calculate position relative to container bounds in percentages
      let x = ((e.clientX - rect.left - dragOffset.x) / rect.width) * 100;
      let y = ((e.clientY - rect.top - dragOffset.y) / rect.height) * 100;

      // Restrict within boundary
      x = Math.max(10, Math.min(90, x));
      y = Math.max(10, Math.min(90, y));

      setDragPos({ x, y });
      
      if (Math.random() < 0.1) {
        logEvent('onMouseMove / Dragging', `Repositioning drag handle to X: ${Math.round(x)}%, Y: ${Math.round(y)}%`);
      }
    };

    const handleGlobalUp = () => {
      if (isDragging) {
        setIsDragging(false);
        logEvent('onMouseUp', 'Released drag-and-drop node');
      }
    };

    window.addEventListener('mousemove', handleGlobalMove);
    window.addEventListener('mouseup', handleGlobalUp);
    return () => {
      window.removeEventListener('mousemove', handleGlobalMove);
      window.removeEventListener('mouseup', handleGlobalUp);
    };
  }, [isDragging, dragOffset]);

  // Track playground coordinate for custom theme cursors (Simulated pointer layer)
  const handlePlaygroundMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!playgroundRef.current) return;
    const rect = playgroundRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
  };

  // Generate cursor preview render (SVG nodes) based on scheme
  const getCustomCursorSVG = (type: string) => {
    const fillColors: Record<SchemeId, string> = {
      light: '#ffffff',
      dark: '#0f172a',
      neon: '#ec4899',
      gold: '#f59e0b',
      retro: '#d1d5db'
    };
    const strokeColors: Record<SchemeId, string> = {
      light: '#000000',
      dark: '#ffffff',
      neon: '#3b82f6',
      gold: '#fffbeb',
      retro: '#000000'
    };

    const fill = fillColors[selectedScheme];
    const stroke = strokeColors[selectedScheme];
    const isNeon = selectedScheme === 'neon';
    const isGold = selectedScheme === 'gold';
    const isRetro = selectedScheme === 'retro';

    let filter = '';
    if (isNeon) filter = 'drop-shadow(0 0 4px rgba(236, 72, 153, 0.8)) drop-shadow(0 0 8px rgba(59, 130, 246, 0.6))';
    else if (isGold) filter = 'drop-shadow(0 0 3px rgba(245, 158, 11, 0.6))';
    else if (!isRetro) filter = 'drop-shadow(0 2px 3px rgba(0,0,0,0.4))';

    const renderArrow = () => {
      if (isRetro) {
        return (
          <path 
            d="M 0,0 L 0,16 L 4,12 L 8,19 L 10,18 L 6,11 L 11,11 Z" 
            fill={fill} 
            stroke={stroke} 
            strokeWidth="1.5" 
            strokeLinejoin="miter" 
          />
        );
      }
      return (
        <path 
          d="M2.5 1.5V17.5L7.25 12.75L12 17.5L13.5 16L8.75 11.25L14 11.25L2.5 1.5Z" 
          fill={fill} 
          stroke={stroke} 
          strokeWidth="1.5" 
          strokeLinejoin="round" 
        />
      );
    };

    const renderHelp = () => {
      return (
        <g>
          {renderArrow()}
          <text x="14" y="24" fontSize="13" fontWeight="900" fill={isNeon ? '#10b981' : isGold ? '#fbbf24' : stroke} filter={filter}>?</text>
        </g>
      );
    };

    const renderWait = () => {
      return (
        <g className="animate-spin" style={{ transformOrigin: '12px 12px' }}>
          <circle cx="12" cy="12" r="8" fill="none" stroke={stroke} strokeWidth="2" strokeDasharray="16 12" />
          <circle cx="12" cy="12" r="5" fill="none" stroke={isNeon ? '#10b981' : isGold ? '#fbbf24' : stroke} strokeWidth="1.5" />
        </g>
      );
    };

    const renderPointer = () => {
      return (
        <g transform="translate(1,1)">
          <path 
            d="M10 5V1.5C10 .7 9.3 0 8.5 0S7 .7 7 1.5V9.5H5.5V4C5.5 3.2 4.8 2.5 4 2.5S2.5 3.2 2.5 4V11.5H1.5C.7 11.5 0 12.2 0 13C0 16 2.5 19 6 19H11.5C12.8 19 14 17.8 14 16.5V9.5C14 8.7 13.3 8 12.5 8S11 8.7 11 9.5V8.5C11 7.7 10.3 7 9.5 7" 
            fill={fill} 
            stroke={stroke} 
            strokeWidth="1.5" 
            strokeLinejoin="round" 
          />
        </g>
      );
    };

    const renderCrosshair = () => {
      return (
        <g>
          <line x1="12" y1="2" x2="12" y2="22" stroke={isNeon ? '#10b981' : isGold ? '#fbbf24' : stroke} strokeWidth="1.5" />
          <line x1="2" y1="12" x2="22" y2="12" stroke={isNeon ? '#10b981' : isGold ? '#fbbf24' : stroke} strokeWidth="1.5" />
          <circle cx="12" cy="12" r="3" fill="none" stroke={stroke} strokeWidth="1" />
        </g>
      );
    };

    const renderText = () => {
      return (
        <g>
          <line x1="8" y1="3" x2="16" y2="3" stroke={stroke} strokeWidth="1.5" />
          <line x1="12" y1="3" x2="12" y2="21" stroke={isNeon ? '#10b981' : isGold ? '#fbbf24' : stroke} strokeWidth="1.5" />
          <line x1="8" y1="21" x2="16" y2="21" stroke={stroke} strokeWidth="1.5" />
        </g>
      );
    };

    const renderNotAllowed = () => {
      return (
        <g>
          {renderArrow()}
          <g transform="translate(12,12)">
            <circle cx="6" cy="6" r="6" fill="none" stroke="#ef4444" strokeWidth="2" />
            <line x1="1.5" y1="1.5" x2="10.5" y2="10.5" stroke="#ef4444" strokeWidth="2" />
          </g>
        </g>
      );
    };

    const renderDrag = () => {
      return (
        <g>
          <path d="M12 2L9 5H15L12 2ZM12 22L9 19H15L12 22ZM2 12L5 9V15L2 12ZM22 12L19 9V15L22 12Z" fill={isNeon ? '#ec4899' : fill} stroke={stroke} strokeWidth="1" />
          <circle cx="12" cy="12" r="2.5" fill={isNeon ? '#3b82f6' : stroke} />
        </g>
      );
    };

    return (
      <svg 
        width="28" 
        height="28" 
        viewBox="0 0 28 28" 
        style={{ filter }}
        className="transition-transform duration-150"
      >
        {type === 'default' && renderArrow()}
        {type === 'pointer' && renderPointer()}
        {type === 'help' && renderHelp()}
        {type === 'wait' && renderWait()}
        {type === 'text' && renderText()}
        {type === 'not-allowed' && renderNotAllowed()}
        {type === 'crosshair' && renderCrosshair()}
        {type === 'drag' && renderDrag()}
      </svg>
    );
  };

  // Cursor CSS styles configuration based on scheme & hover zone
  const getCursorStyle = (zoneType: string) => {
    if (isSimulatingBusy) return 'cursor-wait';
    
    switch (zoneType) {
      case 'default': return 'cursor-default';
      case 'pointer': return 'cursor-pointer';
      case 'help': return 'cursor-help';
      case 'wait': return 'cursor-wait';
      case 'text': return 'cursor-text';
      case 'not-allowed': return 'cursor-not-allowed';
      case 'crosshair': return 'cursor-crosshair';
      case 'drag': return isDragging ? 'cursor-grabbing' : 'cursor-grab';
      default: return 'cursor-default';
    }
  };

  return (
    <div className="w-full flex flex-col gap-6 p-6 theme-card border rounded-3xl mt-4 animate-winpe-zoom">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-2xl text-orange-400">
            <MousePointer className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-tight flex items-center gap-2">
              {t.title}
              <span className="text-[8px] font-black bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded-full border border-orange-500/30">
                ACTIVE LABS
              </span>
            </h3>
            <p className="text-[10px] text-slate-400 font-medium mt-0.5 max-w-xl leading-relaxed">
              {t.subtitle}
            </p>
          </div>
        </div>
        
        {/* Clear Logs Button */}
        <button 
          onClick={() => {
            setEventLogs([]);
            logEvent('onClear', 'Reset event logs terminal');
          }}
          className="px-4 py-2 bg-slate-800/60 hover:bg-slate-700/80 border border-slate-700 rounded-xl text-[9px] font-black uppercase tracking-wider text-slate-300 hover:text-white transition-all flex items-center gap-2 self-start md:self-center"
        >
          <RefreshCw className="w-3 h-3" /> {t.resetLogs}
        </button>
      </div>

      {/* Pointer Theme Scheme Selector */}
      <div className="flex flex-col gap-2">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-orange-400" /> {t.schemeLabel}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {(Object.keys(t.schemes) as SchemeId[]).map((schemeId) => (
            <button
              key={schemeId}
              onClick={() => {
                setSelectedScheme(schemeId);
                logEvent('onSchemeChange', `Switched pointer scheme to [${schemeId.toUpperCase()}]`);
                addLog(lang === 'KO' ? `마우스 포인터 스키마 변경: ${t.schemes[schemeId]}` : `Mouse pointer scheme changed: ${t.schemes[schemeId]}`, 'info');
              }}
              className={`px-3 py-2.5 rounded-xl border text-[10px] font-bold uppercase tracking-tight text-center transition-all ${
                selectedScheme === schemeId
                  ? 'bg-orange-500/10 border-orange-500 text-orange-400 shadow-[0_4px_12px_rgba(249,115,22,0.15)] scale-[1.02]'
                  : 'bg-slate-800/20 border-slate-700/60 text-slate-400 hover:text-white hover:border-slate-500 hover:bg-slate-800/40'
              }`}
            >
              {t.schemes[schemeId]}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Sandbox Grid */}
      <div 
        ref={playgroundRef}
        onMouseMove={handlePlaygroundMove}
        onMouseEnter={() => setIsInsidePlayground(true)}
        onMouseLeave={() => {
          setIsInsidePlayground(false);
          setActiveCursor('default');
        }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 relative select-none"
      >
        {/* Interactive Zones */}

        {/* 1. Default Zone */}
        <div 
          onMouseEnter={() => {
            setActiveCursor('default');
            logEvent('onMouseEnter', 'Entered Default Select zone');
          }}
          onMouseLeave={() => logEvent('onMouseLeave', 'Left Default Select zone')}
          onMouseDown={() => logEvent('onMouseDown', 'Clicked inside Default Select zone')}
          onMouseUp={() => logEvent('onMouseUp', 'Released click inside Default Select zone')}
          className={`p-4 rounded-2xl border bg-slate-900/30 hover:bg-slate-900/50 border-white/5 hover:border-orange-500/20 transition-all flex flex-col justify-between min-h-[140px] relative overflow-hidden group ${getCursorStyle('default')}`}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{t.zones.default.title}</span>
            <div className="opacity-40 group-hover:opacity-100 group-hover:scale-115 transition-all text-slate-500 group-hover:text-orange-400">
              {getCustomCursorSVG('default')}
            </div>
          </div>
          <p className="text-[9px] text-slate-500 font-medium leading-relaxed my-2">{t.zones.default.desc}</p>
          <div className="text-[8px] font-bold uppercase tracking-wider text-slate-500 bg-white/5 py-1 px-2.5 rounded-lg border border-white/5 text-center">
            {t.zones.default.placeholder}
          </div>
        </div>

        {/* 2. Link Selection Zone */}
        <div 
          onMouseEnter={() => {
            setActiveCursor('pointer');
            logEvent('onMouseEnter', 'Entered Link Select hover zone');
          }}
          onMouseLeave={() => logEvent('onMouseLeave', 'Left Link Select hover zone')}
          onMouseDown={() => logEvent('onMouseDown', 'Activated Link mouse button down (Click)')}
          onMouseUp={() => logEvent('onMouseUp', 'Triggered link click action successfully')}
          className={`p-4 rounded-2xl border bg-slate-900/30 hover:bg-orange-500/5 border-white/5 hover:border-orange-500/30 transition-all flex flex-col justify-between min-h-[140px] relative overflow-hidden group ${getCursorStyle('pointer')}`}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{t.zones.pointer.title}</span>
            <div className="opacity-40 group-hover:opacity-100 group-hover:scale-115 transition-all text-slate-500 group-hover:text-orange-400">
              {getCustomCursorSVG('pointer')}
            </div>
          </div>
          <p className="text-[9px] text-slate-500 font-medium leading-relaxed my-2">{t.zones.pointer.desc}</p>
          <div className="w-full py-1 bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 rounded-lg text-center text-[8px] font-black text-orange-400 uppercase tracking-widest transition-all hover:scale-[1.03]">
            {t.zones.pointer.placeholder}
          </div>
        </div>

        {/* 3. Help Selection Zone */}
        <div 
          onMouseEnter={() => {
            setActiveCursor('help');
            logEvent('onMouseEnter', 'Entered Help Context hover zone');
          }}
          onMouseLeave={() => logEvent('onMouseLeave', 'Left Help Context hover zone')}
          className={`p-4 rounded-2xl border bg-slate-900/30 hover:bg-slate-900/50 border-white/5 hover:border-orange-500/20 transition-all flex flex-col justify-between min-h-[140px] relative overflow-hidden group ${getCursorStyle('help')}`}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{t.zones.help.title}</span>
            <div className="opacity-40 group-hover:opacity-100 group-hover:scale-115 transition-all text-slate-500 group-hover:text-orange-400">
              {getCustomCursorSVG('help')}
            </div>
          </div>
          <p className="text-[9px] text-slate-500 font-medium leading-relaxed my-2">{t.zones.help.desc}</p>
          
          {/* Floating Tooltip Reveal on Hover */}
          <div className="relative w-full">
            <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 absolute bottom-0 left-0 right-0 bg-slate-950/95 border border-slate-700/60 p-2 rounded-xl shadow-2xl z-30 flex gap-1.5 items-start">
              <Info className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" />
              <span className="text-[7px] text-slate-300 font-bold uppercase leading-normal tracking-wide">
                {t.zones.help.tooltipText}
              </span>
            </div>
            <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider text-center py-1 bg-white/5 border border-white/5 rounded-lg group-hover:text-orange-400 transition-colors">
              HOVER FOR HELP
            </div>
          </div>
        </div>

        {/* 4. Wait/Busy Background Zone */}
        <div 
          onMouseEnter={() => {
            setActiveCursor('wait');
            logEvent('onMouseEnter', 'Entered Busy Wait simulation zone');
          }}
          onMouseLeave={() => logEvent('onMouseLeave', 'Left Busy Wait simulation zone')}
          className={`p-4 rounded-2xl border bg-slate-900/30 hover:bg-slate-900/50 border-white/5 hover:border-orange-500/20 transition-all flex flex-col justify-between min-h-[140px] relative overflow-hidden group ${getCursorStyle('wait')}`}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{t.zones.wait.title}</span>
            <div className="opacity-40 group-hover:opacity-100 group-hover:scale-115 transition-all text-slate-500 group-hover:text-orange-400">
              {getCustomCursorSVG('wait')}
            </div>
          </div>
          <p className="text-[9px] text-slate-500 font-medium leading-relaxed my-2">{t.zones.wait.desc}</p>
          
          {isSimulatingBusy ? (
            <div className="flex flex-col gap-1.5 w-full">
              <div className="flex justify-between items-center text-[7px] font-black text-orange-400 uppercase tracking-widest">
                <span className="flex items-center gap-1"><Loader2 className="w-2.5 h-2.5 animate-spin" /> {t.zones.wait.running}</span>
                <span>{busyProgress}%</span>
              </div>
              <div className="w-full bg-slate-850 h-1 rounded-full overflow-hidden border border-white/5">
                <div className="bg-orange-500 h-full transition-all duration-300" style={{ width: `${busyProgress}%` }} />
              </div>
            </div>
          ) : (
            <button
              onClick={handleStartBusySimulation}
              className={`w-full py-1 text-center text-[8px] font-black uppercase tracking-widest transition-all hover:scale-105 ${getCursorStyle('pointer')} ${
                busyProgress === 100 
                  ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:border-orange-500/30'
              } border rounded-lg`}
            >
              {busyProgress === 100 ? (
                <span className="flex items-center justify-center gap-1"><CheckCircle2 className="w-2.5 h-2.5" /> {t.zones.wait.success}</span>
              ) : t.zones.wait.btnStart}
            </button>
          )}
        </div>

        {/* 5. Text Selector Input Zone */}
        <div 
          onMouseEnter={() => {
            setActiveCursor('text');
            logEvent('onMouseEnter', 'Entered Text Input selection zone');
          }}
          onMouseLeave={() => logEvent('onMouseLeave', 'Left Text Input selection zone')}
          className={`p-4 rounded-2xl border bg-slate-900/30 hover:bg-slate-900/50 border-white/5 hover:border-orange-500/20 transition-all flex flex-col justify-between min-h-[140px] relative overflow-hidden group ${getCursorStyle('text')}`}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{t.zones.text.title}</span>
            <div className="opacity-40 group-hover:opacity-100 group-hover:scale-115 transition-all text-slate-500 group-hover:text-orange-400">
              {getCustomCursorSVG('text')}
            </div>
          </div>
          <p className="text-[9px] text-slate-500 font-medium leading-relaxed my-2">{t.zones.text.desc}</p>
          <input
            type="text"
            placeholder={t.zones.text.placeholder}
            onFocus={() => logEvent('onFocus', 'Focused text input field')}
            onChange={(e) => logEvent('onChange', `Typed content: "${e.target.value}"`)}
            className={`w-full bg-slate-950/80 border border-slate-700/60 rounded-lg px-2.5 py-1 text-[8px] font-bold text-white focus:outline-none focus:border-orange-500/50 ${getCursorStyle('text')}`}
          />
        </div>

        {/* 6. Precision Coordinates Zone (Crosshair) */}
        <div 
          ref={crosshairRef}
          onMouseMove={handleCrosshairMove}
          onMouseLeave={() => {
            setIsInsideCrosshair(false);
            logEvent('onMouseLeave', 'Left Precision Target zone');
          }}
          onMouseEnter={() => {
            setActiveCursor('crosshair');
          }}
          className={`p-4 rounded-2xl border bg-slate-900/30 hover:bg-slate-900/50 border-white/5 hover:border-orange-500/20 transition-all flex flex-col justify-between min-h-[140px] relative overflow-hidden group ${getCursorStyle('crosshair')}`}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{t.zones.crosshair.title}</span>
            <div className="opacity-40 group-hover:opacity-100 group-hover:scale-115 transition-all text-slate-500 group-hover:text-orange-400">
              {getCustomCursorSVG('crosshair')}
            </div>
          </div>
          <p className="text-[9px] text-slate-500 font-medium leading-relaxed my-2">{t.zones.crosshair.desc}</p>
          
          <div className="w-full flex flex-col justify-center items-center py-1 bg-slate-950/60 border border-white/5 rounded-lg text-center relative h-8">
            {isInsideCrosshair ? (
              <span className="text-[8px] font-mono font-bold text-emerald-400 animate-pulse">
                X: {coords.x}px | Y: {coords.y}px
              </span>
            ) : (
              <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider">
                {t.zones.crosshair.placeholder}
              </span>
            )}
            
            {/* Fine coordinate guidelines inside the crosshair card on hover */}
            {isInsideCrosshair && (
              <>
                <div className="absolute top-0 bottom-0 border-l border-emerald-500/20" style={{ left: `${(coords.x / 180) * 100}%` }} />
                <div className="absolute left-0 right-0 border-t border-emerald-500/20" style={{ top: `${(coords.y / 140) * 100}%` }} />
              </>
            )}
          </div>
        </div>

        {/* 7. Not Allowed / Restricted Zone */}
        <div 
          onMouseEnter={() => {
            setActiveCursor('not-allowed');
            logEvent('onMouseEnter', 'Entered Restricted Zone hover');
          }}
          onMouseLeave={() => logEvent('onMouseLeave', 'Left Restricted Zone hover')}
          className={`p-4 rounded-2xl border bg-slate-900/30 hover:bg-rose-950/5 border-white/5 hover:border-rose-500/20 transition-all flex flex-col justify-between min-h-[140px] relative overflow-hidden group ${getCursorStyle('not-allowed')}`}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{t.zones.notAllowed.title}</span>
            <div className="opacity-40 group-hover:opacity-100 group-hover:scale-115 transition-all text-rose-500">
              {getCustomCursorSVG('not-allowed')}
            </div>
          </div>
          <p className="text-[9px] text-slate-500 font-medium leading-relaxed my-2">{t.zones.notAllowed.desc}</p>
          <div className="w-full py-1 bg-rose-950/40 border border-rose-900/40 rounded-lg text-center text-[8px] font-black text-rose-500 uppercase tracking-widest flex items-center justify-center gap-1.5">
            <Lock className="w-2.5 h-2.5" /> {t.zones.notAllowed.placeholder}
          </div>
        </div>

        {/* 8. Move and Drag Zone */}
        <div 
          ref={dragContainerRef}
          onMouseEnter={() => {
            setActiveCursor('drag');
            logEvent('onMouseEnter', 'Entered Move & Drag playground zone');
          }}
          onMouseLeave={() => logEvent('onMouseLeave', 'Left Move & Drag playground zone')}
          className={`p-4 rounded-2xl border bg-slate-900/30 hover:bg-slate-900/50 border-white/5 hover:border-orange-500/20 transition-all flex flex-col justify-between min-h-[140px] relative overflow-hidden group ${getCursorStyle('drag')}`}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{t.zones.drag.title}</span>
            <div className="opacity-40 group-hover:opacity-100 group-hover:scale-115 transition-all text-slate-500 group-hover:text-orange-400">
              {getCustomCursorSVG('drag')}
            </div>
          </div>
          <p className="text-[9px] text-slate-500 font-medium leading-relaxed my-2">{t.zones.drag.desc}</p>
          
          <div className="relative w-full h-12 bg-slate-950/40 border border-white/5 rounded-xl overflow-hidden">
            <div 
              onMouseDown={handleDragStart}
              className={`absolute p-1.5 bg-orange-500/10 border border-orange-500/30 text-orange-400 hover:text-orange-300 rounded-lg text-[7px] font-black uppercase tracking-wider select-none flex items-center gap-1 transition-shadow shadow-md hover:bg-orange-500/20 ${getCursorStyle('drag')}`}
              style={{ 
                left: `${dragPos.x}%`, 
                top: `${dragPos.y}%`, 
                transform: 'translate(-50%, -50%)',
                boxShadow: isDragging ? '0 0 10px rgba(249,115,22,0.4)' : 'none'
              }}
            >
              <Move className="w-2.5 h-2.5" /> {t.zones.drag.dragItem}
            </div>
          </div>
        </div>
      </div>

      {/* Live Event Monitoring & Log Terminal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 border-t border-white/5 pt-4">
        {/* Dynamic State Info */}
        <div className="lg:col-span-1 bg-slate-900/40 border border-white/5 p-4 rounded-2xl flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-3">
              {t.liveFeedback}
            </span>
            <div className="space-y-3">
              <div>
                <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">{t.activeCursor}</span>
                <div className="flex items-center gap-2 mt-1 bg-slate-950/80 px-3 py-2 rounded-xl border border-white/5">
                  {getCustomCursorSVG(activeCursor)}
                  <span className="font-mono text-[10px] text-orange-400 font-semibold uppercase">
                    cursor-{activeCursor === 'drag' && isDragging ? 'grabbing' : activeCursor === 'drag' ? 'grab' : activeCursor}
                  </span>
                </div>
              </div>
              
              <div>
                <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">{t.activeEvent}</span>
                <div className="mt-1 bg-slate-950/80 px-3 py-1.5 rounded-xl border border-white/5 font-mono text-[9px] text-emerald-400 font-semibold flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                  {lastEvent}
                </div>
              </div>
            </div>
          </div>
          <p className="text-[8px] text-slate-500 font-bold mt-4 leading-normal uppercase">
            {t.previewExplanation}
          </p>
        </div>

        {/* Live Logs Terminal Terminal */}
        <div className="lg:col-span-2 bg-slate-950 border border-white/5 rounded-2xl p-4 font-mono text-[10px] leading-relaxed text-slate-400 min-h-[140px] flex flex-col justify-between relative group overflow-hidden">
          {/* Subtle Grid overlay for terminal aesthetic */}
          <div className="absolute inset-0 opacity-[0.015] pointer-events-none bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:20px_20px]" />
          
          <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2 relative z-10">
            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">
              {t.eventLogLabel}
            </span>
            <span className="text-[8px] font-bold text-indigo-400/80 uppercase">
              KERNEL MOUSE EVENT POOL
            </span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[100px] space-y-1 custom-scrollbar relative z-10 pr-2">
            {eventLogs.length === 0 ? (
              <div className="h-full flex items-center justify-center italic text-slate-600 select-none py-6">
                [ No mouse interaction detected yet - hover elements above to trigger hardware events ]
              </div>
            ) : (
              eventLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 hover:bg-white/5 py-0.5 px-1 rounded transition-colors">
                  <span className="text-slate-600 shrink-0">[{log.time}]</span>
                  <span className="text-amber-500 shrink-0 font-bold">{log.type}</span>
                  <span className="text-slate-300 word-break-all font-medium">{log.details}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
