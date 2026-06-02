import { PropsWithChildren, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

export function PageTransition({ children }: PropsWithChildren) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const veilRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!wrapRef.current || !veilRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      tl.set(veilRef.current, { opacity: 1, clipPath: 'inset(0 0 0 0)', filter: 'blur(0px)' });
      tl.fromTo(
        wrapRef.current,
        { opacity: 0, y: 14, filter: 'blur(6px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.55, ease: 'power3.out' },
        0.1
      );
      tl.to(
        veilRef.current,
        {
          clipPath: 'inset(0 0 0 100%)',
          duration: 0.6,
          ease: 'expo.inOut',
        },
        0
      );
      tl.to(veilRef.current, { opacity: 0, duration: 0.01 }, '>-0.02');
    }, wrapRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={wrapRef} className="relative">
      <div
        ref={veilRef}
        className="pointer-events-none absolute inset-0 z-50"
        style={{
          background:
            'linear-gradient(90deg, rgba(157,78,221,0.22), rgba(0,180,216,0.12), rgba(255,46,166,0.18))',
          mixBlendMode: 'screen',
        }}
      />
      {children}
    </div>
  );
}

