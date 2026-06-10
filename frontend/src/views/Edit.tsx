import { useEffect } from "react";

export function EditorView() {
    useEffect(() => {
        (async () => {
            try {
                const response = await fetch('/api/video-jobs/all');
                if (!response.ok) {
                    console.error('Failed to fetch video jobs:', response.statusText);
                    return;
                }
                const data = await response.json();
                console.log('Video jobs data:', data);
            } catch(error) {
                console.error('Error occurred while fetching video jobs:', error);
            }
        })();
    })

  return (
    <div className="flex h-screen items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800 text-white">
      <h1 className="text-4xl font-bold">Editor View</h1>
    </div>
  );
}