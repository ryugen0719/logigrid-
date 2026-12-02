import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, Trash2 } from 'lucide-react';
import type { CustomBlockLibraryItem, GateType } from '../types/circuit';
import { GATE_DEFINITIONS, GATE_ORDER } from '../utils/gates';
import { GateSymbol } from './GateSymbol';

type PaletteTab = 'all' | 'io' | 'basic' | 'advanced' | 'myic';

interface ComponentPaletteProps {
  customLibrary: CustomBlockLibraryItem[];
  onAddGate: (type: GateType) => void;
  onAddCustomBlock: (item: CustomBlockLibraryItem) => void;
  onDeleteCustomBlock: (blockId: string) => void;
  onDragStartGate: (type: GateType | null) => void;
  onPointerDropGate: (type: GateType, clientX: number, clientY: number) => void;
}

interface PointerDragState {
  type: GateType;
  pointerId: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  active: boolean;
}

const TABS: { id: PaletteTab; label: string }[] = [
  { id: 'all', label: 'すべて' },
  { id: 'io', label: '入出力' },
  { id: 'basic', label: '論理ゲート' },
  { id: 'advanced', label: '順序・演算' },
  { id: 'myic', label: 'マイIC' },
];

export function ComponentPalette({
  customLibrary,
  onAddGate,
  onAddCustomBlock,
  onDeleteCustomBlock,
  onDragStartGate,
  onPointerDropGate,
}: ComponentPaletteProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<PaletteTab>('all');
  const [dragGhost, setDragGhost] = useState<{
    type: GateType;
    x: number;
    y: number;
  } | null>(null);

  const dragRef = useRef<PointerDragState | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const visibleGates = useMemo(() => {
    if (activeTab === 'all') return GATE_ORDER;
    if (activeTab === 'io') {
      return GATE_ORDER.filter((t) => GATE_DEFINITIONS[t].category === 'io');
    }
    if (activeTab === 'basic') {
      return GATE_ORDER.filter(
        (t) =>
          GATE_DEFINITIONS[t].category === 'basic' ||
          GATE_DEFINITIONS[t].category === 'derived',
      );
    }
    if (activeTab === 'advanced') {
      return GATE_ORDER.filter((t) => GATE_DEFINITIONS[t].category === 'advanced');
    }
    return [];
  }, [activeTab]);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      drag.curX = e.clientX;
      drag.curY = e.clientY;

      if (!drag.active && dy < -20 && Math.abs(dy) > Math.abs(dx)) {
        drag.active = true;
        onDragStartGate(drag.type);
      }

      if (drag.active) {
        setDragGhost({ type: drag.type, x: e.clientX, y: e.clientY });
      }
    };

    const handleUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      dragRef.current = null;

      if (drag.active) {
        setDragGhost(null);
        onDragStartGate(null);
        const paletteTop =
          containerRef.current?.getBoundingClientRect().top ??
          window.innerHeight - 96;
        if (e.clientY < paletteTop) {
          onPointerDropGate(drag.type, e.clientX, e.clientY);
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [onDragStartGate, onPointerDropGate]);

  if (collapsed) {
    return (
      <div className="fixed left-3 bottom-3 z-30">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="部品パレットを開く"
          className="min-h-[42px] px-3.5 rounded-xl panel-glass border border-[#28364C] text-xs font-semibold text-slate-200 hover:text-white hover:border-sky-400/40 flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <ChevronUp className="w-4 h-4 text-sky-400" />
          <span>部品パレット</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        ref={containerRef}
        data-testid="component-palette"
        className="shrink-0 z-30 bg-[#0E131E] border-t border-[#1E293B] px-2 sm:px-4 pt-1.5 pb-2 flex flex-col gap-1.5"
      >
        {/* Top slim category switcher */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const badgeCount =
                tab.id === 'myic' && customLibrary.length > 0
                  ? ` (${customLibrary.length})`
                  : '';
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`palette-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {tab.label}
                  {badgeCount}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="部品パレットを折りたたむ"
            title="パレットを折りたたむ"
            className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 shrink-0 transition-colors cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        {/* Component strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-h-[58px]">
          {activeTab === 'myic' ? (
            customLibrary.length === 0 ? (
              <div className="w-full flex items-center justify-center gap-2 text-xs text-slate-400 py-2">
                <Cpu className="w-4 h-4 text-slate-500 shrink-0" />
                <span>
                  複数部品を「1ブロック化」→「マイICに保存」すると、ここから何度でも呼び出せます
                </span>
              </div>
            ) : (
              customLibrary.map((item) => (
                <div
                  key={item.id}
                  className="group relative flex items-center shrink-0 rounded-xl bg-[#151D2C] hover:bg-[#1D283C] border border-[#283750] hover:border-sky-400/45 transition-all"
                >
                  <button
                    type="button"
                    data-testid={`library-ic-${item.id}`}
                    onClick={() => onAddCustomBlock(item)}
                    title={item.memo || `${item.title} を配置`}
                    className="min-h-[54px] min-w-[96px] pl-3 pr-2 py-1.5 flex flex-col items-start justify-center gap-0.5 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span className="text-[11px] font-semibold text-slate-100 whitespace-nowrap max-w-[110px] truncate">
                        {item.title}
                      </span>
                    </div>
                    <span className="text-[9.5px] font-mono-tabular text-slate-400 whitespace-nowrap">
                      IN:{item.block.inputs.length} · OUT:{item.block.outputs.length} ·{' '}
                      {item.block.nodes.length}素子
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomBlock(item.id);
                    }}
                    aria-label={`${item.title} をライブラリから削除`}
                    title="ライブラリから削除"
                    className="h-8 w-7 mr-1 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )
          ) : (
            visibleGates.map((type, idx) => {
              const def = GATE_DEFINITIONS[type];
              const prevCategory =
                idx > 0
                  ? GATE_DEFINITIONS[visibleGates[idx - 1]].category
                  : def.category;
              const showDivider = activeTab === 'all' && idx > 0 && prevCategory !== def.category;

              return (
                <div key={type} className="flex items-center gap-1.5 shrink-0">
                  {showDivider && (
                    <div
                      className="w-px h-8 bg-[#223047] mx-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    data-testid={`palette-gate-${type}`}
                    onPointerDown={(e) => {
                      if (e.button !== 0 && e.pointerType === 'mouse') return;
                      dragRef.current = {
                        type,
                        pointerId: e.pointerId,
                        startX: e.clientX,
                        startY: e.clientY,
                        curX: e.clientX,
                        curY: e.clientY,
                        active: false,
                      };
                    }}
                    onClick={() => {
                      if (!dragGhost) {
                        onAddGate(type);
                      }
                    }}
                    aria-label={`${def.label} を追加`}
                    title={`${def.japaneseName}: ${def.description}`}
                    className="min-h-[54px] min-w-[68px] px-2.5 sm:px-3 rounded-xl bg-[#151D2C] hover:bg-[#1E293E] active:scale-[0.97] border border-[#253349] hover:border-sky-400/45 flex flex-col items-center justify-center gap-0.5 transition-all shrink-0 cursor-pointer"
                  >
                    <GateSymbol
                      type={type}
                      width={28}
                      height={17}
                      className="w-7 h-[17px]"
                      strokeColor={
                        type === 'INPUT' || type === 'CLOCK'
                          ? '#34D399'
                          : type === 'OUTPUT' || type === 'HEX7SEG'
                            ? '#38BDF8'
                            : def.category === 'advanced'
                              ? '#A78BFA'
                              : '#CBD5E1'
                      }
                    />
                    <span className="text-[10px] font-bold tracking-wider text-slate-200 font-mono-tabular whitespace-nowrap leading-none">
                      {def.label}
                    </span>
                    <span className="text-[9px] text-slate-400 whitespace-nowrap leading-none">
                      {def.shortHint}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Floating touch/pointer drag ghost */}
      {dragGhost && (
        <div
          style={{
            left: dragGhost.x,
            top: dragGhost.y,
            transform: 'translate(-50%, -50%)',
          }}
          className="pointer-events-none fixed z-50 px-4 py-2.5 rounded-xl panel-glass border border-sky-400/60 flex flex-col items-center gap-1"
        >
          <GateSymbol
            type={dragGhost.type}
            width={40}
            height={24}
            strokeColor="#38BDF8"
          />
          <span className="text-[10px] font-bold text-sky-200 font-mono-tabular">
            {GATE_DEFINITIONS[dragGhost.type].label}
          </span>
        </div>
      )}
    </>
  );
}
