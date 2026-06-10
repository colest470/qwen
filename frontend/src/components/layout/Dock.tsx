import { useNavigate, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { Film, Orbit, PencilLine, SlidersHorizontal, Waves } from 'lucide-react';
import { useMemo } from 'react';

type IconKey = 'orbit' | 'script' | 'pulse' | 'cut';

const iconFor = (key: IconKey) => {
  switch (key) {
    case 'orbit':
      return Orbit;
    case 'script':
      return PencilLine;
    case 'pulse':
      return Waves;
    case 'cut':
      return SlidersHorizontal;
    default:
      return Film;
  }
};

const dockItems = [
  { to: '/canvas', label: 'Canvas', icon: 'orbit' as const },
  { to: '/studio', label: 'Studio', icon: 'script' as const },
  { to: '/monitor', label: 'Monitor', icon: 'pulse' as const },
  { to: '/editor', label: 'Editor', icon: 'cut' as const },
];

export function Dock() {
  const navigate = useNavigate();
  const location = useLocation();

  const isLanding = useMemo(() => location.pathname === '/', [location.pathname]);
  if (isLanding) return null;

  const handleNavigation = (to: string) => {
    navigate(to);
  };

  return (
    <>
      {/* Mobile / tablet: floating dock */}
      <div className="fixed bottom-4 left-1/2 z-40 w-[min(520px,calc(100%-1.5rem))] -translate-x-1/2 xl:hidden">
        <div className="rounded-2xl bg-white/6 p-2 shadow-glass ring-1 ring-white/10 backdrop-blur-xl">
          <div className="grid grid-cols-4 gap-2">
            {dockItems.map((it) => {
              const Icon = iconFor(it.icon);
              const isActive = location.pathname === it.to;
              
              return (
                <div
                  key={it.to}
                  onClick={() => handleNavigation(it.to)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      handleNavigation(it.to);
                    }
                  }}
                  className={clsx(
                    'group relative flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs',
                    'ring-1 ring-transparent transition cursor-pointer',
                    isActive
                      ? 'bg-gradient-to-b from-white/10 to-white/5 text-text-primary ring-white/14'
                      : 'text-text-secondary hover:bg-white/6 hover:text-text-primary'
                  )}
                >
                  <Icon className="h-5 w-5 opacity-90" />
                  <span className="font-medium">{it.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Desktop: left rail */}
      <aside className="fixed left-4 top-1/2 z-40 hidden -translate-y-1/2 xl:block">
        <div className="w-[86px] rounded-3xl bg-white/6 p-2 shadow-glass ring-1 ring-white/10 backdrop-blur-xl">
          <div className="flex flex-col gap-2">
            {dockItems.map((it) => {
              const Icon = iconFor(it.icon);
              const isActive = location.pathname === it.to;
              
              return (
                <div
                  key={it.to}
                  onClick={() => handleNavigation(it.to)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      handleNavigation(it.to);
                    }
                  }}
                  className={clsx(
                    'group relative flex flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3 text-[11px]',
                    'transition w-full cursor-pointer',
                    isActive
                      ? 'bg-gradient-to-b from-white/10 to-white/5 text-text-primary'
                      : 'text-text-secondary hover:bg-white/6 hover:text-text-primary'
                  )}
                >
                  <Icon className="h-5 w-5 opacity-90" />
                  <span className="font-medium">{it.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </>
  );
}