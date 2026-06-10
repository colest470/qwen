import { createContext, useContext, useState, ReactNode } from 'react';

// Match the structural types we created earlier
interface DialogueLine { character: string; line: string; }
interface QwenScene { scene_number: number; visual_description: string; dialogue: DialogueLine[]; audio_cues: string[]; }

interface StudioContextType {
  prompt: string;
  setPrompt: (val: string) => void;
  scenes: QwenScene[];
  setScenes: (val: QwenScene[]) => void;
  scriptText: string;
  setScriptText: (val: string) => void;
}

const StudioContext = createContext<StudioContextType | undefined>(undefined);

export function StudioProvider({ children }: { children: ReactNode }) {
  const [prompt, setPrompt] = useState<string>('');
  const [scenes, setScenes] = useState<QwenScene[]>([]);
  const [scriptText, setScriptText] = useState<string>(''); // Holds our editable script view

  return (
    <StudioContext.Provider value={{ prompt, setPrompt, scenes, setScenes, scriptText, setScriptText }}>
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const context = useContext(StudioContext);
  if (!context) throw new Error('useStudio must be used within a StudioProvider');
  return context;
}