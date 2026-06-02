type ScrambleOpts = {
  chars?: string;
  speed?: number; // lower = faster
};

export function scrambleTo(el: HTMLElement, text: string, opts: ScrambleOpts = {}) {
  const chars = opts.chars ?? '█▓▒░<>/\\—_+=*#@!?';
  const speed = opts.speed ?? 1.15;

  const from = el.textContent ?? '';
  const maxLen = Math.max(from.length, text.length);

  const queue = Array.from({ length: maxLen }).map((_, i) => {
    const start = Math.floor(Math.random() * 12);
    const end = start + Math.floor(8 + Math.random() * 18);
    return { i, start, end };
  });

  let frame = 0;
  let raf = 0;

  const update = () => {
    let out = '';
    let complete = 0;

    for (const q of queue) {
      const fromC = from[q.i] ?? '';
      const toC = text[q.i] ?? '';

      if (frame >= q.end) {
        complete++;
        out += toC;
      } else if (frame >= q.start) {
        const c = chars[Math.floor(Math.random() * chars.length)];
        out += c;
      } else {
        out += fromC;
      }
    }

    el.textContent = out;

    if (complete === queue.length) {
      cancelAnimationFrame(raf);
      return;
    }

    frame += speed;
    raf = requestAnimationFrame(update);
  };

  raf = requestAnimationFrame(update);
  return () => cancelAnimationFrame(raf);
}

