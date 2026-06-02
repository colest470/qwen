import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

export function useGsapContext<T extends HTMLElement>() {
  const scope = useRef<T | null>(null);

  useLayoutEffect(() => {
    if (!scope.current) return;
    const ctx = gsap.context(() => {}, scope);
    return () => ctx.revert();
  }, []);

  return scope;
}

