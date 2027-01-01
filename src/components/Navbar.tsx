import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { List, X } from '@phosphor-icons/react';
import { PROFILE } from '../data/portfolio';
import { LiquidWaterCanvas, type LiquidWaterHandle } from './LiquidWaterCanvas';

const NAV_LINKS = [
  { id: 'about', label: 'About' },
  { id: 'work', label: 'Work' },
  { id: 'experience', label: 'Experience' },
  { id: 'skills', label: 'Skills' },
  { id: 'contact', label: 'Contact' },
];

interface NavbarProps {
  onNavigate: (id: string) => void;
}

// Authentic multi-tone algae patina patches clipped strictly to letter edges & corners
const TEXT_ALGAE_MASKS: string[] = [
  // K A Pranav
  [
    'radial-gradient(ellipse 14% 62% at 6% 78%, #98c75e 0%, #4e8834 45%, #244a22 72%, rgba(20,44,18,0) 88%)',
    'radial-gradient(ellipse 10% 48% at 25% 20%, #7cb04b 0%, #3d6d2b 52%, rgba(22,48,20,0) 84%)',
    'radial-gradient(ellipse 14% 58% at 54% 82%, #a2cf65 0%, #588b35 44%, #6c7a32 68%, rgba(26,54,22,0) 88%)',
    'radial-gradient(ellipse 12% 52% at 88% 74%, #90c157 0%, #42762e 48%, rgba(24,50,22,0) 84%)',
  ].join(', '),
  // About
  [
    'radial-gradient(ellipse 22% 58% at 15% 80%, #9ac960 0%, #4d8733 46%, #244c22 72%, rgba(24,50,20,0) 88%)',
    'radial-gradient(ellipse 18% 48% at 84% 24%, #82b54d 0%, #3c6e2c 52%, rgba(22,48,20,0) 84%)',
  ].join(', '),
  // Work
  [
    'radial-gradient(ellipse 24% 54% at 17% 22%, #8ec055 0%, #41752e 48%, rgba(22,48,20,0) 84%)',
    'radial-gradient(ellipse 22% 60% at 83% 80%, #a2cf66 0%, #558834 45%, #697831 68%, rgba(26,54,22,0) 88%)',
  ].join(', '),
  // Experience
  [
    'radial-gradient(ellipse 14% 60% at 8% 78%, #98c75e 0%, #4b8432 46%, #234920 72%, rgba(24,52,22,0) 88%)',
    'radial-gradient(ellipse 12% 48% at 46% 22%, #7fb24c 0%, #3a6c2b 52%, rgba(22,46,20,0) 84%)',
    'radial-gradient(ellipse 14% 58% at 91% 76%, #a1ce65 0%, #4d8734 46%, rgba(26,54,22,0) 86%)',
  ].join(', '),
  // Skills
  [
    'radial-gradient(ellipse 22% 54% at 15% 24%, #8fc156 0%, #42762f 50%, rgba(22,48,20,0) 84%)',
    'radial-gradient(ellipse 22% 60% at 82% 80%, #a3d067 0%, #568935 44%, #6a7731 68%, rgba(26,54,22,0) 88%)',
  ].join(', '),
  // Contact
  [
    'radial-gradient(ellipse 20% 58% at 13% 80%, #99c85f 0%, #4b8432 46%, #244a22 72%, rgba(24,52,22,0) 88%)',
    'radial-gradient(ellipse 18% 48% at 54% 20%, #7eb14b 0%, #3a6b2a 52%, rgba(22,46,20,0) 84%)',
    'radial-gradient(ellipse 20% 54% at 88% 76%, #95c55b 0%, #487f31 48%, rgba(24,50,22,0) 84%)',
  ].join(', '),
];

// One shared SVG filter bank for the entire navbar (zero duplicate hidden SVGs per link)
function SharedMossFilters() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="fixed pointer-events-none">
      <defs>
        {[0, 1, 2, 3, 4, 5].map((seedIdx) => (
          <filter
            key={seedIdx}
            id={`moss-patina-${seedIdx}`}
            x="-12%"
            y="-12%"
            width="124%"
            height="124%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.34"
              numOctaves="3"
              seed={seedIdx * 13 + 7}
              result="clumps"
            />
            <feTurbulence
              type="turbulence"
              baseFrequency="1.15"
              numOctaves="2"
              seed={seedIdx * 17 + 19}
              result="fibers"
            />
            <feComposite in="clumps" in2="fibers" operator="arithmetic" k1="0.8" k2="0.65" k3="0.35" k4="0" result="mossNoise" />
            <feColorMatrix
              in="mossNoise"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 4.0 -0.92"
              result="mossMask"
            />
            <feComposite in="SourceGraphic" in2="mossMask" operator="in" result="masked" />
            <feDisplacementMap in="masked" in2="clumps" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

// Tiny damp sea-moss specks clinging strictly to outer letter corners (clear of centers)
const TEXT_MOSS_SPECKS: Array<Array<{ x: number; y: number; w: number; h: number; r: number }>> = [
  [
    { x: 3, y: 76, w: 3.2, h: 2.1, r: -14 },
    { x: 25, y: 20, w: 2.6, h: 1.7, r: 10 },
    { x: 54, y: 80, w: 3.0, h: 1.9, r: 12 },
    { x: 96, y: 74, w: 3.0, h: 1.9, r: -10 },
  ],
  [
    { x: 5, y: 78, w: 2.8, h: 1.9, r: -12 },
    { x: 94, y: 24, w: 2.6, h: 1.7, r: 16 },
  ],
  [
    { x: 8, y: 22, w: 2.8, h: 1.9, r: 14 },
    { x: 91, y: 78, w: 2.8, h: 1.9, r: -12 },
  ],
  [
    { x: 4, y: 78, w: 2.8, h: 1.9, r: -10 },
    { x: 46, y: 20, w: 2.4, h: 1.6, r: 8 },
    { x: 96, y: 76, w: 2.8, h: 1.9, r: 12 },
  ],
  [
    { x: 6, y: 24, w: 2.6, h: 1.7, r: -14 },
    { x: 92, y: 78, w: 2.8, h: 1.9, r: 10 },
  ],
  [
    { x: 5, y: 78, w: 2.8, h: 1.9, r: -12 },
    { x: 95, y: 76, w: 2.8, h: 1.9, r: 14 },
  ],
];

function PastedTextAlgae({ label, variant }: { label: string; variant: number }) {
  const idx = variant % TEXT_ALGAE_MASKS.length;
  const mask = TEXT_ALGAE_MASKS[idx];
  const specks = TEXT_MOSS_SPECKS[idx];

  return (
    <span className="relative inline-block">
      {/* Crisp high-contrast white base text so every word stays instantly legible */}
      <span className="drop-shadow-[0_1px_2.5px_rgba(0,0,0,0.58)]">{label}</span>

      {/* Two-layer turbulence-displaced organic sea moss patina clipped to glyphs */}
      <span
        aria-hidden="true"
        style={{
          backgroundImage: mask,
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
          WebkitTextFillColor: 'transparent',
          filter: `url(#moss-patina-${idx})`,
        }}
        className="pointer-events-none select-none absolute inset-0 opacity-95"
      >
        {label}
      </span>

      {/* Tiny damp sea-moss specks clinging flush to outer letter corners */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0">
        {specks.map((sp, i) => (
          <span
            key={i}
            style={{
              left: `${sp.x}%`,
              top: `${sp.y}%`,
              width: `${sp.w}px`,
              height: `${sp.h}px`,
              transform: `translate(-50%, -50%) rotate(${sp.r}deg)`,
            }}
            className="absolute rounded-[58%_36%_62%_40%] bg-gradient-to-br from-[#a8cf68]/90 via-[#4d8533]/92 to-[#1f421f]/88"
          />
        ))}
      </span>
    </span>
  );
}

/**
 * Stationary crystal-clear glass navbar housing the single-layer ocean scene.
 * Water ripples respond gently when hovering nav items.
 */
export function Navbar({ onNavigate }: NavbarProps) {
  const pillRef = useRef<HTMLDivElement>(null);
  const waterRef = useRef<LiquidWaterHandle>(null);
  const lastLinkPointerRef = useRef<{ x: number; t: number } | null>(null);
  const lastHoveredIdxRef = useRef<number | null>(null);
  const shouldReduce = useReducedMotion();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pullback, setPullback] = useState<{ fromId: string; dir: number; seq: number } | null>(null);
  const [stretchSeq, setStretchSeq] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const handleLinkEnter = (id: string, e: PointerEvent<HTMLAnchorElement>) => {
    const prevId = hoveredId;
    const prevNorm = lastLinkPointerRef.current?.x ?? null;
    const nextIdx = NAV_LINKS.findIndex((l) => l.id === id);
    const prevIdx = lastHoveredIdxRef.current;
    const dir =
      prevIdx !== null && nextIdx !== -1 && prevIdx !== nextIdx
        ? Math.sign(nextIdx - prevIdx)
        : 1;

    setHoveredId(id);
    if (nextIdx !== -1) {
      if (prevId && prevId !== id && prevId !== 'brand') {
        setPullback((p) => ({ fromId: prevId, dir, seq: (p?.seq ?? 0) + 1 }));
        setStretchSeq((n) => n + 1);
      }
      lastHoveredIdxRef.current = nextIdx;
    }

    if (shouldReduce || !pillRef.current) return;
    const pillRect = pillRef.current.getBoundingClientRect();
    const linkRect = e.currentTarget.getBoundingClientRect();
    const midNorm = (linkRect.left + linkRect.width * 0.5 - pillRect.left) / pillRect.width;
    const wakeDir = prevNorm !== null ? Math.sign(midNorm - prevNorm) || dir : dir;
    lastLinkPointerRef.current = { x: midNorm, t: performance.now() };

    // Liquid pullback physics: draw water back from departing link and crest at new link.
    if (prevNorm !== null && Math.abs(midNorm - prevNorm) > 0.02) {
      waterRef.current?.wake(prevNorm, wakeDir * 3.4, -0.5);
    }
    waterRef.current?.wake(midNorm, wakeDir * 2.8, 0.72);
  };

  const handleLinkMove = (e: PointerEvent<HTMLAnchorElement>) => {
    if (shouldReduce || !pillRef.current) return;
    const pillRect = pillRef.current.getBoundingClientRect();
    const nx = (e.clientX - pillRect.left) / pillRect.width;
    const ny = (e.clientY - pillRect.top) / pillRect.height;
    const now = performance.now();
    const prev = lastLinkPointerRef.current;
    waterRef.current?.setPointer(nx, ny);
    if (prev && now - prev.t > 18) {
      const vx = ((nx - prev.x) * pillRect.width) / Math.max(10, now - prev.t);
      if (Math.abs(vx) > 0.03) {
        waterRef.current?.wake(nx, vx * 5.2, -0.18);
      }
      lastLinkPointerRef.current = { x: nx, t: now };
    }
  };

  const handleLinkLeave = () => {
    if (shouldReduce) return;
    waterRef.current?.setPointer(null, null);
  };

  const handlePillLeave = () => {
    setHoveredId(null);
    setPullback(null);
    lastHoveredIdxRef.current = null;
    lastLinkPointerRef.current = null;
    waterRef.current?.setPointer(null, null);
  };

  const handleWaterClick = (e: PointerEvent<HTMLDivElement>) => {
    if (shouldReduce || !pillRef.current) return;
    if ((e.target as HTMLElement).closest('a, button')) return;
    const pillRect = pillRef.current.getBoundingClientRect();
    if (pillRect.width === 0) return;
    const nx = (e.clientX - pillRect.left) / pillRect.width;
    waterRef.current?.splash(nx, 4.4, 6);
  };

  const handleClick = (id: string) => {
    setMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="absolute top-0 left-0 right-0 z-[70] px-4 sm:px-6 md:px-10 pt-4 md:pt-6 pointer-events-none">
      <SharedMossFilters />
      <a href="#main-content" className="skip-link visually-hidden pointer-events-auto">
        Skip to content
      </a>

      <div className="max-w-[1280px] mx-auto flex justify-center">
        <div
          ref={pillRef}
          onPointerDown={handleWaterClick}
          onPointerLeave={handlePillLeave}
          className="liquid-glass pointer-events-auto w-full md:w-auto min-w-0 md:min-w-[708px] h-16 px-5 sm:px-7 rounded-full flex items-center justify-between gap-7 md:gap-12 cursor-pointer"
        >
          <LiquidWaterCanvas ref={waterRef} />

          <a
            href="#top"
            onPointerEnter={(e) => handleLinkEnter('brand', e)}
            onPointerMove={handleLinkMove}
            onPointerLeave={handleLinkLeave}
            onClick={(e) => {
              e.preventDefault();
              handleClick('top');
            }}
            className="relative z-10 text-[1.0625rem] font-semibold tracking-[-0.02em] text-white whitespace-nowrap pl-1"
          >
            <PastedTextAlgae label={PROFILE.name} variant={0} />
          </a>

          <nav aria-label="Primary" className="relative z-10 hidden md:flex items-center gap-1.5">
            {NAV_LINKS.map((link, idx) => {
              const isHovered = hoveredId === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onPointerEnter={(e) => handleLinkEnter(link.id, e)}
                  onPointerMove={handleLinkMove}
                  onPointerLeave={handleLinkLeave}
                  onFocus={() => setHoveredId(link.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={(e) => {
                    e.preventDefault();
                    handleClick(link.id);
                  }}
                  className="relative px-4 py-2 text-[0.9375rem] font-medium text-white hover:text-white rounded-full whitespace-nowrap transition-transform duration-100 will-change-transform"
                >
                  {/* Trailing liquid pullback meniscus that snaps toward the next hovered link */}
                  <AnimatePresence>
                    {pullback && pullback.fromId === link.id && !shouldReduce && (
                      <motion.span
                        key={`pull-${pullback.seq}`}
                        initial={{ opacity: 0.52, scaleX: 1.05, scaleY: 0.94, x: 0 }}
                        animate={{
                          opacity: 0,
                          scaleX: 0.34,
                          scaleY: 0.72,
                          x: pullback.dir * 26,
                        }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none liquid-glass-droplet absolute inset-0 rounded-full -z-20"
                      />
                    )}
                  </AnimatePresence>

                  {/* Fast, fluid elastic droplet with horizontal surface-tension stretch */}
                  {isHovered && (
                    <motion.span
                      layoutId="liquid-droplet"
                      transition={{ type: 'spring', stiffness: 560, damping: 28, mass: 0.46 }}
                      className="liquid-glass-droplet absolute inset-0 rounded-full -z-10 will-change-transform"
                    >
                      {!shouldReduce && (
                        <motion.span
                          key={stretchSeq}
                          initial={{ scaleX: 1.24, scaleY: 0.88 }}
                          animate={{ scaleX: [1.24, 0.95, 1], scaleY: [0.88, 1.05, 1] }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-0 rounded-full bg-gradient-to-b from-white/18 via-transparent to-cyan-200/12"
                        />
                      )}
                    </motion.span>
                  )}
                  <span className="relative z-10">
                    <PastedTextAlgae label={link.label} variant={idx + 1} />
                  </span>
                </a>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            className="relative z-10 md:hidden inline-flex items-center justify-center w-11 h-11 rounded-full text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {menuOpen ? <X size={22} /> : <List size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            id="mobile-nav"
            aria-label="Mobile"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            className="md:hidden liquid-glass-menu pointer-events-auto mt-2.5 max-w-[1280px] mx-auto rounded-3xl px-5 py-2.5"
          >
            <div className="flex flex-col divide-y divide-white/12">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleClick(link.id);
                  }}
                  className="py-3 text-[0.9375rem] font-medium text-white/90 hover:text-white"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
