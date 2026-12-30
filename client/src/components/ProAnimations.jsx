import React, { useId, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';

/**
 * Crisp fade-and-settle reveal (clean, readable, zero blurry gimmick).
 */
export function BlurReveal({ children, delay = 0, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: Math.min(delay, 0.12), ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Subtle scroll-linked scale container.
 */
export function ScrollZoom({ children, className = '', minScale = 0.98, maxScale = 1 }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [minScale, maxScale, minScale]);

  return (
    <motion.div ref={ref} className={className} style={{ scale, overflow: 'hidden' }}>
      {children}
    </motion.div>
  );
}

/**
 * Clean, readable subheading entrance.
 */
export function ScrollText({ text = '', className = 'page-subheading' }) {
  return (
    <motion.p
      className={className}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
    >
      {text}
    </motion.p>
  );
}

/**
 * Button with crisp pointer-origin ripple feedback.
 */
export function RippleButton({
  children,
  className = 'btn btn-primary',
  type = 'button',
  onClick,
  disabled,
  ...rest
}) {
  const [ripples, setRipples] = useState([]);

  const handleClick = (e) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.3;
    const id = `${Date.now()}-${Math.random()}`;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    setRipples((prev) => [...prev, { id, x, y, size }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 540);
    if (onClick) onClick(e);
  };

  return (
    <button
      type={type}
      className={`${className} ripple-host`}
      onClick={handleClick}
      disabled={disabled}
      {...rest}
    >
      {children}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="ripple-wave"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
          aria-hidden="true"
        />
      ))}
    </button>
  );
}

/**
 * Smooth sliding-pill tab bar powered by Framer Motion layoutId.
 */
export function SlidingTabs({ tabs = [], active, onChange, className = 'sliding-tabs' }) {
  const groupId = useId();

  return (
    <div className={className} role="tablist">
      {tabs.map((tab) => {
        const value = typeof tab === 'string' ? tab : tab.value;
        const label = typeof tab === 'string' ? tab : tab.label;
        const isActive = active === value;

        return (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`sliding-tab-btn ${isActive ? 'active' : ''}`}
            onClick={() => onChange(value)}
          >
            {isActive && (
              <motion.span
                layoutId={`sliding-pill-${groupId}`}
                className="sliding-tab-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
              />
            )}
            <span className="sliding-tab-label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Crisp staggered grid renderer.
 */
export function StaggerGrid({ items = [], render, className = 'project-grid' }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.05 }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.04 } },
      }}
    >
      {items.map((item, idx) => (
        <motion.div
          key={item?._id || item?.id || idx}
          variants={{
            hidden: { opacity: 0, y: 10 },
            visible: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
            },
          }}
        >
          {render(item, idx)}
        </motion.div>
      ))}
    </motion.div>
  );
}
