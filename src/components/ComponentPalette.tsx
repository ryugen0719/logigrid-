import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { GateType } from '../types/circuit';
import { GATE_DEFINITIONS, GATE_ORDER } from '../utils/gates';
import { GateSymbol } from './GateSymbol';

interface ComponentPaletteProps {
  onAddGate: (type: GateType) => void;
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

export function ComponentPalette({
  onAddGate,
  onDragStartGate,
  onPointerDropGate,
}: ComponentPaletteProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [dragGhost, setDragGhost] = useState<{
    type: GateType;
    x: number;
    y: number;
  } | null>(null);

  const dragRef = useRef<PointerDragState | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      drag.curX = e.clientX;
      drag.curY = e.clientY;

      // Only initiate drag-to-canvas when dragging distinctly upward (so horizontal scroll stays natural)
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
          containerRef.current?.getBoundingClientRect().top ?? window.innerHeight - 72;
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
          className="min-h-[44px] px-3.5 rounded-2xl bg-[#131822]/95 backdrop-blur-md border border-white/10 text-xs font-semibold text-slate-200 hover:text-white hover:bg-[#1A2130] flex items-center gap-2 shadow-xl transition-colors whitespace-nowrap"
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
        className="h-[72px] shrink-0 z-30 bg-[#131822]/95 backdrop-blur-md border-t border-white/10 px-2 sm:px-4 flex items-center gap-2"
      >
        <div className="flex-1 flex items-center sm:justify-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {GATE_ORDER.map((type, idx) => {
            const def = GATE_DEFINITIONS[type];
            const prevCategory =
              idx > 0 ? GATE_DEFINITIONS[GATE_ORDER[idx - 1]].category : def.category;
            const showDivider = idx > 0 && prevCategory !== def.category;

            return (
              <div key={type} className="flex items-center gap-1.5 shrink-0">
                {showDivider && (
                  <div className="w-px h-8 bg-white/10 mx-0.5 shrink-0" aria-hidden="true" />
                )}
                <button
                  type="button"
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
                    // Only trigger tap-to-place if not just finished dragging
                    if (!dragGhost) {
                      onAddGate(type);
                    }
                  }}
                  aria-label={`${def.label} を追加`}
                  title={`${def.japaneseName}: ${def.description}`}
                  className="min-h-[54px] min-w-[64px] px-2.5 sm:px-3 rounded-xl bg-[#1A2130] hover:bg-[#232C3F] active:scale-[0.97] border border-white/8 hover:border-sky-400/40 flex flex-col items-center justify-center gap-0.5 transition-all shrink-0 cursor-pointer"
                >
                  <GateSymbol
                    type={type}
                    width={28}
                    height={17}
                    className="w-7 h-[17px]"
                    strokeColor={
                      type === 'INPUT'
                        ? '#34D399'
                        : type === 'OUTPUT'
                          ? '#38BDF8'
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
          })}
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="部品パレットを折りたたむ"
          title="パレットを折りたたむ"
          className="min-h-[44px] min-w-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 shrink-0 transition-colors"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {/* Floating touch/pointer drag ghost */}
      {dragGhost && (
        <div
          style={{
            left: dragGhost.x,
            top: dragGhost.y,
            transform: 'translate(-50%, -50%)',
          }}
          className="pointer-events-none fixed z-50 px-4 py-2.5 rounded-xl bg-[#19202D]/95 border border-sky-400/60 shadow-2xl flex flex-col items-center gap-1"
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
