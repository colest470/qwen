import { useEffect } from 'react';

type MagneticOpts = {
  strength?: number;
  scale?: number;
};

export function useMagnetic(el: HTMLElement | null, opts: MagneticOpts = {}) {
  const { strength = 18, scale = 1.02 } = opts;

  useEffect(() => {
    if (!el) return;
    let raf = 0;

    const onMove = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = ev.clientX - cx;
      const dy = ev.clientY - cy;
      const nx = dx / Math.max(1, rect.width / 2);
      const ny = dy / Math.max(1, rect.height / 2);

      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.transform = `translate3d(${nx * strength}px, ${ny * strength}px, 0) scale(${scale})`;
      });
    };

    const onLeave = () => {
      cancelAnimationFrame(raf);
      el.style.transform = 'translate3d(0,0,0) scale(1)';
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, [el, strength, scale]);
}

