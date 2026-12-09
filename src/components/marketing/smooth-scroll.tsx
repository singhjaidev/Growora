'use client';

import { useEffect } from 'react';

const DAMPING = 6.0;
const WHEEL_MULTIPLIER = 1.15;
const STOP_EPSILON = 0.35;

function canScrollInternally(target: EventTarget | null, deltaY: number): boolean {
  let node = target instanceof Element ? target : null;
  while (node && node !== document.documentElement && node !== document.body) {
    if (node instanceof HTMLElement && node.scrollHeight > node.clientHeight + 1) {
      const style = window.getComputedStyle(node);
      const overflowY = style.overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
        const atTop = node.scrollTop <= 0;
        const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
        if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) {
          return true;
        }
      }
    }
    node = node.parentElement;
  }
  return false;
}

function normalizeDeltaY(event: WheelEvent): number {
  if (event.deltaMode === 1) return event.deltaY * 33;
  if (event.deltaMode === 2) return event.deltaY * window.innerHeight * 0.85;
  return event.deltaY;
}

export function SmoothScroll() {
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;

    let reduced = false;
    let rafId = 0;
    let lastTime = 0;
    let lastPath = window.location.pathname;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let lastAppliedY = window.scrollY;
    let maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    };

    const syncNow = () => {
      stopLoop();
      const y = window.scrollY;
      currentY = y;
      targetY = y;
      lastAppliedY = y;
    };

    const measure = () => {
      if (window.location.pathname !== lastPath) {
        lastPath = window.location.pathname;
        syncNow();
      }

      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      targetY = Math.max(0, Math.min(maxScroll, targetY));
      currentY = Math.max(0, Math.min(maxScroll, currentY));
    };

    const tick = (now: number) => {
      if (window.location.pathname !== lastPath) {
        lastPath = window.location.pathname;
        syncNow();
        return;
      }

      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60;
      lastTime = now;

      // If the browser or user moved scroll externally (scrollbar drag, anchor link), yield immediately
      if (Math.abs(window.scrollY - lastAppliedY) > 4) {
        syncNow();
        return;
      }

      const diff = targetY - currentY;
      if (Math.abs(diff) <= STOP_EPSILON) {
        currentY = targetY;
        lastAppliedY = targetY;
        window.scrollTo(0, targetY);
        rafId = 0;
        lastTime = 0;
        return;
      }

      const alpha = 1 - Math.exp(-DAMPING * dt);
      currentY += diff * alpha;
      lastAppliedY = currentY;
      window.scrollTo(0, currentY);
      rafId = requestAnimationFrame(tick);
    };

    const onWheel = (event: WheelEvent) => {
      if (
        reduced ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
        event.deltaY === 0
      ) {
        return;
      }
      if (document.querySelector('dialog[open]')) return;

      const delta = normalizeDeltaY(event);
      if (canScrollInternally(event.target, delta)) return;

      if (window.location.pathname !== lastPath) {
        lastPath = window.location.pathname;
        syncNow();
      }

      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (maxScroll <= 0) return;

      event.preventDefault();

      if (!rafId || Math.abs(window.scrollY - lastAppliedY) > 4) {
        currentY = window.scrollY;
        targetY = window.scrollY;
        lastAppliedY = window.scrollY;
      }

      targetY = Math.max(0, Math.min(maxScroll, targetY + delta * WHEEL_MULTIPLIER));

      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)
      ) {
        syncNow();
      }
    };

    const onMotionChange = () => {
      reduced = motion.matches;
      if (reduced) syncNow();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('touchstart', syncNow, { passive: true });
    window.addEventListener('mousedown', syncNow, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('hashchange', syncNow, { passive: true });
    motion.addEventListener('change', onMotionChange);

    return () => {
      stopLoop();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', measure);
      window.removeEventListener('touchstart', syncNow);
      window.removeEventListener('mousedown', syncNow);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', syncNow);
      motion.removeEventListener('change', onMotionChange);
    };
  }, []);

  return null;
}
