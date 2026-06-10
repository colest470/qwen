import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PageTransition } from './components/PageTransition';
import { Dock } from './components/layout/Dock';
import { Landing } from './views/Landing';
import { CanvasView } from './views/CanvasView';
import { ScriptStudio } from './views/ScriptStudio';
import { VideoGenMonitor } from './views/VideoGenMonitor';
import { EditorView } from './views/EditorView';
import { StudioProvider } from './context/StudioContext';

export default function App() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-scanlines">
      <div className="relative z-10">
        <StudioProvider>
          <Routes location={location}>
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
            <Route
              path="/editor/:videoId"
              element={
                <PageTransition>
                  <EditorView />
                </PageTransition>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </StudioProvider>
      </div>

      <Dock />
    </div>
  );
}

