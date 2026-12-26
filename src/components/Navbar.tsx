import { useEffect, useRef, useState, type MouseEvent } from 'react';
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

/**
 * Stationary, crystal-transparent liquid glass navbar containing continuous
 * autonomous fluid waves and ripples. Zero fog overlay on hover.
 */
export function Navbar({ onNavigate }: NavbarProps) {
  const pillRef = useRef<HTMLDivElement>(null);
  const waterRef = useRef<LiquidWaterHandle>(null);
  const lastPointerRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const shouldReduce = useReducedMotion();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const handlePointerMove = (e: MouseEvent<HTMLDivElement>) => {
    if (shouldReduce || !pillRef.current) return;
    const rect = pillRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const now = performance.now();
    const prev = lastPointerRef.current;

    if (prev && now - prev.t > 12) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      const speed = Math.min(4.8, Math.hypot(dx, dy) * 0.13);
      if (speed > 0.25) {
        const direction = dy >= 0 ? 1 : -1;
        waterRef.current?.splash(nx, speed * direction * 0.72, 5);
        // Push a slight traveling bow crest ahead of horizontal swipe
        if (Math.abs(dx) > 4) {
          const lead = nx + (dx > 0 ? 0.045 : -0.045);
          waterRef.current?.splash(lead, -Math.min(2.6, Math.abs(dx) * 0.08), 4);
        }
      }
      lastPointerRef.current = { x: e.clientX, y: e.clientY, t: now };
    } else if (!prev) {
      waterRef.current?.splash(nx, 2.4, 5);
      lastPointerRef.current = { x: e.clientX, y: e.clientY, t: now };
    }
  };

  const handlePointerDown = (e: MouseEvent<HTMLDivElement>) => {
    if (shouldReduce || !pillRef.current) return;
    const rect = pillRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    waterRef.current?.splash(nx, 4.2, 5);
  };

  const handlePointerLeave = () => {
    setHoveredId(null);
    lastPointerRef.current = null;
  };

  const handleLinkEnter = (id: string, e: MouseEvent<HTMLAnchorElement>) => {
    setHoveredId(id);
    if (shouldReduce || !pillRef.current) return;
    const pillRect = pillRef.current.getBoundingClientRect();
    const nx = (e.clientX - pillRect.left) / pillRect.width;
    waterRef.current?.splash(nx, 2.4, 4);
  };

  const handleClick = (id: string) => {
    setMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="absolute top-0 left-0 right-0 z-[70] px-4 sm:px-6 md:px-10 pt-4 md:pt-6 pointer-events-none">
      <a href="#main-content" className="skip-link visually-hidden pointer-events-auto">
        Skip to content
      </a>

      <div className="max-w-[1280px] mx-auto flex justify-center">
        <div
          ref={pillRef}
          onMouseMove={handlePointerMove}
          onMouseDown={handlePointerDown}
          onMouseLeave={handlePointerLeave}
          className="liquid-glass pointer-events-auto w-full md:w-auto min-w-0 md:min-w-[612px] h-14 px-4 sm:px-5 rounded-full flex items-center justify-between gap-6 md:gap-10"
        >
          <LiquidWaterCanvas ref={waterRef} />

          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleClick('top');
            }}
            className="relative z-10 text-[0.9375rem] font-semibold tracking-[-0.02em] text-white whitespace-nowrap pl-1"
          >
            {PROFILE.name}
          </a>

          <nav aria-label="Primary" className="relative z-10 hidden md:flex items-center gap-1">
            {NAV_LINKS.map((link) => {
              const isHovered = hoveredId === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onMouseEnter={(e) => handleLinkEnter(link.id, e)}
                  onFocus={() => setHoveredId(link.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={(e) => {
                    e.preventDefault();
                    handleClick(link.id);
                  }}
                  className="relative px-3.5 py-1.5 text-[0.84375rem] font-medium text-white/90 hover:text-white rounded-full whitespace-nowrap transition-colors duration-150"
                >
                  {isHovered && (
                    <motion.span
                      layoutId="liquid-droplet"
                      transition={{ type: 'spring', stiffness: 360, damping: 26, mass: 0.8 }}
                      className="liquid-glass-droplet absolute inset-0 rounded-full -z-10"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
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
            className="relative z-10 md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {menuOpen ? <X size={19} /> : <List size={19} />}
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
