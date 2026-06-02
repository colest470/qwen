import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useMemo } from 'react';
import { PageTransition } from './components/PageTransition';
import { Dock } from './components/layout/Dock';
import { Landing } from './views/Landing';
import { CanvasView } from './views/CanvasView';
import { ScriptStudio } from './views/ScriptStudio';
import { VideoGenMonitor } from './views/VideoGenMonitor';
import { EditorView } from './views/EditorView';

export default function App() {
  const location = useLocation();

  const dockItems = useMemo(
    () => [
      { to: '/canvas', label: 'Canvas', icon: 'orbit' as const },
      { to: '/studio', label: 'Studio', icon: 'script' as const },
      { to: '/monitor', label: 'Monitor', icon: 'pulse' as const },
      { to: '/editor', label: 'Editor', icon: 'cut' as const },
    ],
    []
  );

  return (
    <div className="min-h-screen bg-scanlines">
      <div className="relative z-10">
        <Routes location={location} key={location.pathname}>
          <Route
            path="/"
            element={
              <PageTransition>
                <Landing />
              </PageTransition>
            }
          />
          <Route path="/dashboard" element={<Navigate to="/canvas" replace />} />
          <Route
            path="/canvas"
            element={
              <PageTransition>
                <CanvasView />
              </PageTransition>
            }
          />
          <Route
            path="/studio"
            element={
              <PageTransition>
                <ScriptStudio />
              </PageTransition>
            }
          />
          <Route
            path="/monitor"
            element={
              <PageTransition>
                <VideoGenMonitor />
              </PageTransition>
            }
          />
          <Route
            path="/editor"
            element={
              <PageTransition>
                <EditorView />
              </PageTransition>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      <Dock items={dockItems} />
    </div>
  );
}

