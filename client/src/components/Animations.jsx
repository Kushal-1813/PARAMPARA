import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useScroll,
  useSpring,
} from 'framer-motion';

/**
 * Crisp 2px top scroll progress bar matching the brand blue.
 */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <motion.div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 2,
        transformOrigin: '0%',
        scaleX,
        background: 'var(--brand-primary)',
        zIndex: 120,
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    />
  );
}

/**
 * Snappy, grounded headline reveal (subtle slide + fade, no slow gimmick stagger).
 */
export function AnimatedHeadline({ text, className = 'page-heading', as = 'h1' }) {
  const Tag = motion[as] || motion.h1;

  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      {text}
    </Tag>
  );
}

/**
 * Clean viewport-safe entrance reveal wrapper.
 */
export function Reveal({ children, delay = 0, y = 10, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.28, delay: Math.min(delay, 0.16), ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Grounded hover-lift card surface (replaces flashy 3D tilt wobble).
 */
export function TiltCard({ children, className = 'card', style = {}, ...rest }) {
  return (
    <motion.div
      className={className}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      style={style}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/**
 * Tactile interactive button.
 */
export function PopButton({
  children,
  className = 'btn btn-primary',
  type = 'button',
  onClick,
  disabled,
  ...rest
}) {
  return (
    <motion.button
      type={type}
      className={className}
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

/**
 * Crisp animated number counter.
 */
export function CountUp({ to = 0, duration = 0.45, suffix = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const target = Number(to) || 0;
    const startTime = performance.now();
    let frameId;

    const tick = (now) => {
      const elapsed = (now - startTime) / (duration * 1000);
      if (elapsed >= 1) {
        setDisplay(target);
        return;
      }
      const eased = 1 - (1 - elapsed) ** 3;
      setDisplay(Math.round(target * eased));
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [inView, to, duration]);

  return (
    <span ref={ref}>
      {display}
      {suffix}
    </span>
  );
}

/**
 * Fast, crisp page transition wrapper used inside AnimatePresence.
 */
export function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      style={{ display: 'flex', flexDirection: 'column', gap: 24 }}
    >
      {children}
    </motion.div>
  );
}
