import { useCallback, useEffect, useRef, useState } from 'react';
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
import { StackedSection, notifyStackScroll } from './components/StackedSection';

export default function App() {
  const lenisRef = useRef<Lenis | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const handleLoadComplete = useCallback(() => setIsLoading(false), []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      window.addEventListener('scroll', notifyStackScroll, { passive: true });
      return () => window.removeEventListener('scroll', notifyStackScroll);
    }

    const lenis = new Lenis({
      lerp: 0.072,
      wheelMultiplier: 0.92,
      smoothWheel: true,
      syncTouch: false,
    });
    lenisRef.current = lenis;
    lenis.on('scroll', notifyStackScroll);

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.off('scroll', notifyStackScroll);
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
      notifyStackScroll();
    }
    return () => {
      root.style.overflow = '';
    };
  }, [isLoading]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, {
        duration: 1.25,
        easing: (t) => 1 - Math.pow(1 - t, 4),
      });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[var(--color-gallery)] text-[var(--color-ink)]">
        <AnimatePresence>
          {isLoading && <LoadingScreen onComplete={handleLoadComplete} />}
        </AnimatePresence>

        <Navbar onNavigate={scrollToSection} />

        <main id="main-content" tabIndex={-1} className="outline-none">
          <StackedSection id="top" zIndex={10} tone="dark" isFirst>
            <Hero onNavigate={scrollToSection} />
          </StackedSection>

          <StackedSection id="about" zIndex={20} tone="white">
            <About />
          </StackedSection>

          <StackedSection id="work" zIndex={30} tone="dark">
            <Projects />
          </StackedSection>

          <StackedSection id="experience" zIndex={40} tone="stone">
            <Experience />
          </StackedSection>

          <StackedSection id="skills" zIndex={50} tone="white">
            <SkillsEducation />
          </StackedSection>

          <StackedSection id="contact" zIndex={60} tone="dark" isLast>
            <Contact onBackToTop={() => scrollToSection('top')} />
          </StackedSection>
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
      </div>
    </MotionConfig>
  );
}
