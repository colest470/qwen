import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PageTransition } from './components/PageTransition';
import { Dock } from './components/layout/Dock';
import { Landing } from './views/Landing';
import { CanvasView } from './views/CanvasView';
import { ScriptStudio } from './views/ScriptStudio';
import { VideoGenMonitor } from './views/VideoGenMonitor';
import { EditorView } from './views/EditorView';
import { Editor } from './views/Edit';
import { StudioProvider } from './context/StudioContext';

export default function App() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-scanlines">
      <div className="relative z-10">
        <StudioProvider>
          <PageTransition>
            <Routes location={location}>
              <Route path="/" element={<Landing />} />
              <Route path="/dashboard" element={<Navigate to="/canvas" replace />} />
              <Route path="/canvas" element={<CanvasView />} />
              <Route path="/canvas/:id" element={<CanvasView />} />
              <Route path="/studio" element={<ScriptStudio />} />
              <Route path="/monitor" element={<VideoGenMonitor />} />
              <Route path="/editor" element={<Editor />} />
              <Route path="/editor/:videoId" element={<EditorView />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </PageTransition>
        </StudioProvider>
      </div>

      <Dock />
    </div>
  );
}

