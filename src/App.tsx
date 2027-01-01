import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import Lenis from 'lenis';
import { Toaster } from 'sonner';
import { About } from './components/About';
import { Contact } from './components/Contact';
import { Experience } from './components/Experience';
import { Hero } from './components/Hero';
import { LoadingScreen } from './components/LoadingScreen';
import { Navbar } from './components/Navbar';
import { Projects } from './components/Projects';
import { SkillsEducation } from './components/SkillsEducation';
import { ScrollProgressRail } from './components/MotionPrimitives';

const PortfolioAI = lazy(() =>
  import('./components/ai/PortfolioAI').then((mod) => ({ default: mod.PortfolioAI })),
);

export default function App() {
  const lenisRef = useRef<Lenis | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const handleLoadComplete = useCallback(() => setIsLoading(false), []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

    // Native hardware-accelerated momentum scroll on touch & reduced-motion devices
    if (prefersReduced || isCoarsePointer) return;

    const lenis = new Lenis({
      lerp: 0.115,
      wheelMultiplier: 0.96,
      smoothWheel: true,
      syncTouch: false,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    let isRunning = !document.hidden;
    const raf = (time: number) => {
      if (!isRunning) {
        rafId = 0;
        return;
      }
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    const startRaf = () => {
      if (!rafId && isRunning) rafId = requestAnimationFrame(raf);
    };
    const onVisibility = () => {
      isRunning = !document.hidden;
      if (isRunning) startRaf();
    };

    startRaf();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      isRunning = false;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isLoading) {
      root.style.overflow = 'hidden';
      lenisRef.current?.stop();
    } else {
      root.style.overflow = '';
      lenisRef.current?.start();
    }
    return () => {
      root.style.overflow = '';
    };
  }, [isLoading]);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, {
        duration: 1.15,
        easing: (t) => 1 - Math.pow(1 - t, 4),
      });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const scrollToY = useCallback((top: number) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(top, {
        duration: 0.85,
        easing: (t) => 1 - Math.pow(1 - t, 3.5),
      });
    } else {
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }, []);

  const handleBackToTop = useCallback(() => scrollToSection('top'), [scrollToSection]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen surface-dark text-[#f4f4f2]">
        <AnimatePresence>
          {isLoading && <LoadingScreen onComplete={handleLoadComplete} />}
        </AnimatePresence>

        <div aria-hidden="true" className="grain-overlay pointer-events-none fixed inset-0 z-[80]" />

        <Navbar onNavigate={scrollToSection} />

        <ScrollProgressRail onNavigate={scrollToSection} />

        <main id="main-content" tabIndex={-1} className="outline-none">
          <div id="top" className="scroll-mt-0">
            <Hero onNavigate={scrollToSection} ready={!isLoading} />
          </div>

          <div id="about" className="scroll-mt-0">
            <About />
          </div>

          <div id="work" className="scroll-mt-0">
            <Projects onScrollToY={scrollToY} />
          </div>

          <div id="experience" className="scroll-mt-0">
            <Experience />
          </div>

          <div id="skills" className="scroll-mt-0">
            <SkillsEducation />
          </div>

          <div id="contact" className="scroll-mt-0">
            <Contact onBackToTop={handleBackToTop} />
          </div>
        </main>

        <Toaster
          position="bottom-left"
          toastOptions={{
            style: {
              background: '#0f0f0f',
              color: '#f4f4f2',
              border: '1px solid rgba(255,255,255,0.14)',
              fontFamily: 'Archivo, system-ui, sans-serif',
              fontSize: '0.84375rem',
            },
          }}
        />

        {!isLoading && (
          <Suspense fallback={null}>
            <PortfolioAI onNavigate={scrollToSection} />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  );
}
