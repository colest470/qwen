import type React from 'react';
import { forwardRef, useEffect, useRef } from 'react';
import { useMagnetic } from '../../hooks/useMagnetic';
import clsx from 'clsx';

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  glow?: 'purple' | 'blue';
};

export const MagneticButton = forwardRef<HTMLButtonElement, Props>(function MagneticButton(
  { className, glow = 'purple', ...props },
  ref
) {
  const innerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!ref) return;
    if (typeof ref === 'function') ref(innerRef.current);
    else (ref as React.MutableRefObject<HTMLButtonElement | null>).current = innerRef.current;
  }, [ref]);

  useMagnetic(innerRef.current, { strength: 16, scale: 1.03 });

  return (
    <button
      ref={innerRef}
      className={clsx(
        'group relative inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 font-medium',
        'bg-white/5 text-text-primary ring-1 ring-white/10 backdrop-blur-md transition',
        'hover:bg-white/7 hover:ring-white/20 active:scale-[0.99]',
        glow === 'purple' ? 'shadow-glowPurple' : 'shadow-glowBlue',
        className
      )}
      {...props}
    />
  );
});

