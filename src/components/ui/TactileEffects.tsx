'use client';

import React, { useEffect, useRef, useState } from 'react';

/* -------------------------------------------------------------------------- */
/* 1. AuroraBackdrop (React Bits-inspired type-reactive ambient curtain)      */
/* -------------------------------------------------------------------------- */
interface AuroraBackdropProps {
  colors?: string[];
  className?: string;
}

export function AuroraBackdrop({
  colors = ['#ef4444', '#6366f1', '#38bdf8'],
  className = '',
}: AuroraBackdropProps) {
  const c1 = colors[0] || '#ef4444';
  const c2 = colors[1] || colors[0] || '#6366f1';
  const c3 = colors[2] || colors[1] || '#38bdf8';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden opacity-45 blur-3xl ${className}`}
    >
      <div
        className="h-full w-full"
        style={{
          animation: 'pokei-aurora-drift 14s ease-in-out infinite',
          background: `
            radial-gradient(42% 85% at 22% 10%, ${c1}55 0%, transparent 72%),
            radial-gradient(45% 80% at 55% 0%, ${c2}44 0%, transparent 70%),
            radial-gradient(40% 75% at 84% 18%, ${c3}44 0%, transparent 72%)
          `,
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. SpotlightCard (React Bits Spotlight + Supahero/TeamBuilder radial glow) */
/* -------------------------------------------------------------------------- */
interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  accentColor?: string;
  children: React.ReactNode;
}

export function SpotlightCard({
  accentColor = '#ef4444',
  className = '',
  children,
  onMouseMove,
  onMouseLeave,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (rect) {
      setPos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      });
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    setPos((prev) => ({ ...prev, active: false }));
    onMouseLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative overflow-hidden ${className}`}
      {...rest}
    >
      {/* Subtle always-on type floor glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(120% 75% at 50% 115%, ${accentColor}24 0%, transparent 65%)`,
        }}
      />
      {/* Cursor spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(190px circle at ${pos.x}px ${pos.y}px, ${accentColor}26, transparent 70%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. TiltedHoloCard (Tilted Card + Holo foil glare for Pokédex cards)        */
/* -------------------------------------------------------------------------- */
interface TiltedHoloCardProps {
  accentColor?: string;
  secondaryColor?: string;
  holoActive?: boolean;
  flipped?: boolean;
  className?: string;
  front: React.ReactNode;
  back?: React.ReactNode;
}

export function TiltedHoloCard({
  accentColor = '#ef4444',
  secondaryColor,
  holoActive = false,
  flipped = false,
  className = '',
  front,
  back,
}: TiltedHoloCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 9;
    const rx = (0.5 - py) * 7;
    setTilt({
      rx,
      ry,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      hovering: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });
  };

  const c2 = secondaryColor || accentColor;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative [perspective:1200px] ${className}`}
    >
      <div
        className="relative overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-950/95 shadow-2xl transition-transform duration-200 ease-out will-change-transform"
        style={{
          transform: tilt.hovering
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : 'rotateX(0deg) rotateY(0deg)',
          borderColor: holoActive ? `${accentColor}70` : tilt.hovering ? `${accentColor}55` : undefined,
        }}
      >
        {/* Dynamic holographic foil + specular glare */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
          style={{
            opacity: holoActive ? (tilt.hovering ? 0.34 : 0.16) : tilt.hovering ? 0.14 : 0,
            mixBlendMode: 'screen',
            background: holoActive
              ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55) 0%, transparent 45%),
                 linear-gradient(125deg, ${accentColor}55 0%, #facc1544 28%, #34d39944 52%, #38bdf855 76%, ${c2}55 100%)`
              : `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.45) 0%, transparent 52%),
                 linear-gradient(135deg, ${accentColor}30 0%, transparent 55%, ${c2}30 100%)`,
          }}
        />

        {/* Subtle bottom type aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background: `radial-gradient(95% 65% at 50% 108%, ${accentColor}1f 0%, transparent 65%)`,
          }}
        />

        <div className="relative z-10">{flipped && back ? back : front}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. ClickSpark (React Bits-inspired particle burst on button click)         */
/* -------------------------------------------------------------------------- */
interface Spark {
  id: number;
  x: number;
  y: number;
  color: string;
}

interface ClickSparkProps {
  color?: string;
  children: React.ReactNode;
  className?: string;
}

export function ClickSpark({ color = '#ef4444', children, className = '' }: ClickSparkProps) {
  const [sparks, setSparks] = useState<Spark[]>([]);
  const nextId = useRef(0);

  const triggerSpark = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX ? e.clientX - rect.left : rect.width / 2;
    const y = e.clientY ? e.clientY - rect.top : rect.height / 2;
    const id = nextId.current++;
    setSparks((prev) => [...prev, { id, x, y, color }]);
    setTimeout(() => {
      setSparks((prev) => prev.filter((s) => s.id !== id));
    }, 520);
  };

  return (
    <div onClick={triggerSpark} className={`relative inline-flex ${className}`}>
      {children}
      {sparks.map((spark) => (
        <span
          key={spark.id}
          aria-hidden="true"
          className="pointer-events-none absolute z-30"
          style={{ left: spark.x, top: spark.y }}
        >
          {Array.from({ length: 8 }).map((_, idx) => {
            const angle = idx * 45;
            return (
              <span
                key={idx}
                className="absolute block h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: spark.color,
                  boxShadow: `0 0 8px ${spark.color}`,
                  transform: `rotate(${angle}deg) translateY(-18px) scale(0.4)`,
                  opacity: 0,
                  animation: 'pokei-spark-out 480ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                  ['--spark-angle' as string]: `${angle}deg`,
                }}
              />
            );
          })}
        </span>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. DecryptedText (Rotom-Dex scramble reveal for IDs / stats / scanners)    */
/* -------------------------------------------------------------------------- */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#';

interface DecryptedTextProps {
  text: string;
  className?: string;
  speedMs?: number;
}

export function DecryptedText({ text, className = '', speedMs = 28 }: DecryptedTextProps) {
  const [display, setDisplay] = useState(text);
  const [triggerCount, setTriggerCount] = useState(0);

  useEffect(() => {
    let frame = 0;
    const totalFrames = Math.max(8, text.length + 4);
    const id = setInterval(() => {
      frame++;
      const resolved = Math.floor((frame / totalFrames) * text.length);
      const next = text
        .split('')
        .map((ch, idx) => {
          if (ch === ' ') return ' ';
          if (idx < resolved) return ch;
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        })
        .join('');
      setDisplay(next);
      if (frame >= totalFrames) {
        setDisplay(text);
        clearInterval(id);
      }
    }, speedMs);

    return () => clearInterval(id);
  }, [text, speedMs, triggerCount]);

  return (
    <span
      onMouseEnter={() => setTriggerCount((c) => c + 1)}
      className={className}
    >
      {display}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. ShinyText (Specular sweep status text)                                  */
/* -------------------------------------------------------------------------- */
export function ShinyText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <span className={`pokei-shiny-text ${className}`}>{children}</span>;
}
