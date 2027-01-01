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

        {/* Realistic gooey metaball filter for the Venom-like liquid pullback hover */}
        <filter id="venom-liquid-goo" x="-22%" y="-45%" width="144%" height="190%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6.2" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"
            result="goo"
          />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>
    </svg>
  );
}

const BLOB_SPECS = [
  { k: 340, d: 24, wScale: 1.0, hScale: 1.0, opacity: 0.96 },
  { k: 205, d: 18, wScale: 0.84, hScale: 0.86, opacity: 0.9 },
  { k: 132, d: 14, wScale: 0.68, hScale: 0.72, opacity: 0.85 },
  { k: 84, d: 11.2, wScale: 0.52, hScale: 0.58, opacity: 0.8 },
  { k: 54, d: 9.2, wScale: 0.38, hScale: 0.44, opacity: 0.76 },
  { k: 38, d: 7.8, wScale: 0.28, hScale: 0.34, opacity: 0.7 },
] as const;

interface LiquidNode {
  x: number;
  v: number;
  w: number;
  wv: number;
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
  const navRef = useRef<HTMLElement>(null);
  const waterRef = useRef<LiquidWaterHandle>(null);
  const blobRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const liquidLayerRef = useRef<HTMLDivElement | null>(null);
  const lastLinkPointerRef = useRef<{ x: number; t: number } | null>(null);
  const lastHoveredIdxRef = useRef<number | null>(null);
  const liquidTargetRef = useRef<{ active: boolean; x: number; w: number }>({
    active: false,
    x: 0,
    w: 76,
  });
  const liquidNodesRef = useRef<LiquidNode[]>(
    BLOB_SPECS.map(() => ({ x: 0, v: 0, w: 76, wv: 0 })),
  );
  const liquidAlphaRef = useRef(0);
  const liquidRafRef = useRef(0);
  const liquidLastTimeRef = useRef(0);
  const shouldReduce = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);

  const startLiquidLoop = () => {
    if (shouldReduce || liquidRafRef.current) return;
    liquidLastTimeRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - liquidLastTimeRef.current) / 1000, 0.032);
      liquidLastTimeRef.current = now;
      const target = liquidTargetRef.current;
      const nodes = liquidNodesRef.current;

      // Smooth fade in/out of the entire liquid cluster.
      const wantAlpha = target.active ? 1 : 0;
      const alphaRate = target.active ? 14 : 9.5;
      liquidAlphaRef.current += (wantAlpha - liquidAlphaRef.current) * Math.min(1, dt * alphaRate);
      if (liquidLayerRef.current) {
        liquidLayerRef.current.style.opacity = String(liquidAlphaRef.current);
      }

      let maxMotion = Math.abs(wantAlpha - liquidAlphaRef.current);
      const head = nodes[0];

      for (let i = 0; i < BLOB_SPECS.length; i++) {
        const spec = BLOB_SPECS[i];
        const node = nodes[i];
        // Head tracks target link; trailing nodes follow the leader like sticky water/Venom.
        const goalX = i === 0 ? target.x : nodes[i - 1].x;
        const goalW = target.w * spec.wScale;

        const fx = (goalX - node.x) * spec.k - node.v * spec.d;
        node.v += fx * dt;
        node.x += node.v * dt;

        const fw = (goalW - node.w) * (spec.k * 0.9) - node.wv * (spec.d * 0.95);
        node.wv += fw * dt;
        node.w = Math.max(12, node.w + node.wv * dt);

        maxMotion = Math.max(maxMotion, Math.abs(goalX - node.x), Math.abs(node.v) * 0.05);

        const el = blobRefs.current[i];
        if (!el) continue;

        // Volume-preserving liquid thinning: stretched tendrils narrow in the middle, then fatten on snap-back.
        const stretch = i === 0 ? Math.min(0.45, Math.abs(head.v) * 0.00055) : Math.min(1, Math.abs(node.x - head.x) / 95);
        const hScale =
          i === 0
            ? Math.max(0.76, 1 - stretch * 0.34)
            : Math.max(0.22, spec.hScale * (1 - stretch * 0.56));
        const wStretch = i === 0 ? node.w * (1 + stretch * 0.24) : node.w * (1 + stretch * 0.32);

        el.style.width = `${wStretch.toFixed(1)}px`;
        el.style.transform = `translate3d(${(node.x - wStretch * 0.5).toFixed(2)}px, -50%, 0) scaleY(${hScale.toFixed(3)})`;
      }

      // Crisp specular highlight riding strictly on the primary water head.
      if (sheenRef.current) {
        const speedStretch = Math.min(0.32, Math.abs(head.v) * 0.00048);
        const sheenW = head.w * (1 + speedStretch * 0.2);
        const sheenH = Math.max(0.8, 1 - speedStretch * 0.26);
        sheenRef.current.style.width = `${sheenW.toFixed(1)}px`;
        sheenRef.current.style.transform = `translate3d(${(head.x - sheenW * 0.5).toFixed(2)}px, -50%, 0) scaleY(${sheenH.toFixed(3)})`;
        sheenRef.current.style.opacity = String(liquidAlphaRef.current);
      }

      if (maxMotion > 0.08 || target.active) {
        liquidRafRef.current = window.requestAnimationFrame(step);
      } else {
        liquidRafRef.current = 0;
        if (liquidLayerRef.current) liquidLayerRef.current.style.opacity = '0';
        if (sheenRef.current) sheenRef.current.style.opacity = '0';
      }
    };

    liquidRafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (liquidRafRef.current) window.cancelAnimationFrame(liquidRafRef.current);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const moveLiquidToElement = (el: HTMLElement, snapIfHidden = false) => {
    if (!navRef.current) return;
    const navRect = navRef.current.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (!navRect.width || !elRect.width) return;

    const cx = elRect.left - navRect.left + elRect.width * 0.5;
    const w = elRect.width + 6;
    const wasHidden = !liquidTargetRef.current.active && liquidAlphaRef.current < 0.08;
    liquidTargetRef.current = { active: true, x: cx, w };

    if (snapIfHidden && wasHidden) {
      for (let i = 0; i < BLOB_SPECS.length; i++) {
        liquidNodesRef.current[i] = { x: cx, v: 0, w: w * BLOB_SPECS[i].wScale, wv: 0 };
      }
    }
    startLiquidLoop();
  };

  const handleLinkEnter = (id: string, e: PointerEvent<HTMLAnchorElement>) => {
    const prevNorm = lastLinkPointerRef.current?.x ?? null;
    const nextIdx = NAV_LINKS.findIndex((l) => l.id === id);
    const prevIdx = lastHoveredIdxRef.current;
    const dir =
      prevIdx !== null && nextIdx !== -1 && prevIdx !== nextIdx
        ? Math.sign(nextIdx - prevIdx)
        : 1;

    if (nextIdx !== -1) {
      moveLiquidToElement(e.currentTarget, true);
      lastHoveredIdxRef.current = nextIdx;
    } else {
      liquidTargetRef.current.active = false;
      startLiquidLoop();
    }

    if (shouldReduce || !pillRef.current) return;
    const pillRect = pillRef.current.getBoundingClientRect();
    const linkRect = e.currentTarget.getBoundingClientRect();
    const midNorm = (linkRect.left + linkRect.width * 0.5 - pillRect.left) / pillRect.width;
    const wakeDir = prevNorm !== null ? Math.sign(midNorm - prevNorm) || dir : dir;
    lastLinkPointerRef.current = { x: midNorm, t: performance.now() };

    // Synchronized pullback wave in the aquarium water below the link.
    if (prevNorm !== null && Math.abs(midNorm - prevNorm) > 0.02) {
      waterRef.current?.wake(prevNorm, wakeDir * 3.8, -0.58);
    }
    waterRef.current?.wake(midNorm, wakeDir * 3.0, 0.8);
  };

  const handleLinkMove = (e: PointerEvent<HTMLAnchorElement>) => {
    if (shouldReduce || !pillRef.current) return;
    const pillRect = pillRef.current.getBoundingClientRect();
    const nx = (e.clientX - pillRect.left) / pillRect.width;
    const ny = (e.clientY - pillRect.top) / pillRect.height;
    const now = performance.now();
    const prev = lastLinkPointerRef.current;
    waterRef.current?.setPointer(nx, ny);
    if (prev && now - prev.t > 16) {
      const vx = ((nx - prev.x) * pillRect.width) / Math.max(10, now - prev.t);
      if (Math.abs(vx) > 0.03) {
        waterRef.current?.wake(nx, vx * 5.6, -0.2);
      }
      lastLinkPointerRef.current = { x: nx, t: now };
    }
  };

  const handleLinkLeave = () => {
    if (shouldReduce) return;
    waterRef.current?.setPointer(null, null);
  };

  const handlePillLeave = () => {
    liquidTargetRef.current.active = false;
    startLiquidLoop();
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

          <nav ref={navRef} aria-label="Primary" className="relative z-10 hidden md:flex items-center gap-1.5">
            {/* Gooey Venom-like liquid metaball pullback layer (strictly behind crisp text) */}
            {!shouldReduce && (
              <>
                <div
                  ref={liquidLayerRef}
                  aria-hidden="true"
                  style={{ filter: 'url(#venom-liquid-goo)', opacity: 0 }}
                  className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-75"
                >
                  {BLOB_SPECS.map((spec, i) => (
                    <span
                      key={i}
                      ref={(el) => {
                        blobRefs.current[i] = el;
                      }}
                      style={{
                        opacity: spec.opacity,
                        background:
                          'radial-gradient(120% 110% at 50% 24%, rgba(120, 224, 255, 0.32) 0%, rgba(28, 146, 198, 0.38) 52%, rgba(8, 62, 98, 0.48) 100%)',
                      }}
                      className="absolute left-0 top-1/2 h-[38px] rounded-full will-change-transform"
                    />
                  ))}
                </div>

                {/* Un-blurred wet glass specular highlight tracking the leading droplet */}
                <span
                  ref={sheenRef}
                  aria-hidden="true"
                  style={{
                    opacity: 0,
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(180,238,255,0.04) 44%, rgba(40,185,235,0.14) 100%)',
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.44), inset 0 -1px 2px rgba(72,210,255,0.34), 0 4px 16px rgba(6,34,56,0.34)',
                  }}
                  className="pointer-events-none absolute left-0 top-1/2 z-[1] h-[38px] rounded-full border border-white/25 will-change-transform"
                />
              </>
            )}

            {NAV_LINKS.map((link, idx) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onPointerEnter={(e) => handleLinkEnter(link.id, e)}
                onPointerMove={handleLinkMove}
                onPointerLeave={handleLinkLeave}
                onFocus={(e) => moveLiquidToElement(e.currentTarget, true)}
                onBlur={() => {
                  liquidTargetRef.current.active = false;
                  startLiquidLoop();
                }}
                onClick={(e) => {
                  e.preventDefault();
                  handleClick(link.id);
                }}
                className="relative z-10 px-4 py-2 text-[0.9375rem] font-medium text-white hover:text-white rounded-full whitespace-nowrap"
              >
                <PastedTextAlgae label={link.label} variant={idx + 1} />
              </a>
            ))}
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
