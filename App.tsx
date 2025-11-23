import React, { useState, useCallback, useEffect } from 'react';
import { generateStencil } from './services/gemini';
import { ComparisonViewer } from './components/ComparisonViewer';

// --- Icons ---
const UploadIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
  </svg>
);

const SparklesIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path fillRule="evenodd" d="M9 4.5a.75.75 0 01.721.544l.813 2.846a3.75 3.75 0 002.576 2.576l2.846.813a.75.75 0 010 1.442l-2.846.813a3.75 3.75 0 00-2.576 2.576l-.813 2.846a.75.75 0 01-1.442 0l-.813-2.846a3.75 3.75 0 00-2.576-2.576l-2.846-.813a.75.75 0 010-1.442l2.846-.813a3.75 3.75 0 002.576-2.576l.813-2.846A.75.75 0 019 4.5zM6.97 15.03a.75.75 0 01.884.973l-.505 1.767a1.875 1.875 0 001.288 1.288l1.767.505a.75.75 0 01-.416 1.416l-1.766-.505a3.375 3.375 0 01-2.319-2.319l-.505-1.767a.75.75 0 01.572-.96zm9.97-9.97a.75.75 0 01.973.884l-.505 1.767a1.875 1.875 0 001.288 1.288l1.767.505a.75.75 0 01-.416 1.416l-1.766-.505a3.375 3.375 0 01-2.319-2.319l-.505-1.767a.75.75 0 01.572-.96z" clipRule="evenodd" />
  </svg>
);

const DownloadIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M12 12.75l-3-3m0 0l-3 3m3-3v7.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const TrashIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
);

const LoadingSpinner = () => (
  <svg className="animate-spin h-6 w-6 text-red-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
  </svg>
);

// --- Main App Component ---
export default function App() {
  // --- State ---
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generationCount, setGenerationCount] = useState(0);

  // Comparison Viewer State (Lifted up)
  const [activeTool, setActiveTool] = useState<'pencil' | 'eraser' | 'pan' | null>('pan');
  const [zoom, setZoom] = useState(1);
  const [opacity, setOpacity] = useState(50);
  const [viewMode, setViewMode] = useState<'overlay' | 'split'>('split');
  const [isStencilOnTop, setIsStencilOnTop] = useState(false);

  // --- Handlers ---

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file.');
      return;
    }

    // Limit file size (e.g. 5MB) to avoid browser crashes
    if (file.size > 5 * 1024 * 1024) {
      setError('Image is too large. Please upload an image smaller than 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setOriginalImage(result);
      // Reset state for new image
      setHistory([]);
      setHistoryIndex(-1);
      setError(null);
      setZoom(1);
      setActiveTool('pan');
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateStencil = async () => {
    if (!originalImage) return;

    setIsGenerating(true);
    setError(null);

    try {
      const stencilBase64 = await generateStencil(originalImage);
      
      // Initialize history with the new stencil
      setHistory([stencilBase64]);
      setHistoryIndex(0);
      setGenerationCount(prev => prev + 1);
    } catch (err: any) {
      setError(err.message || 'Failed to generate stencil. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStencilUpdate = useCallback((newImage: string) => {
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      return [...newHistory, newImage];
    });
    setHistoryIndex(prev => prev + 1);
  }, [historyIndex]);

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      setHistoryIndex(prev => prev - 1);
    }
  }, [historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(prev => prev + 1);
    }
  }, [historyIndex, history.length]);

  const handleDownload = () => {
    const currentStencil = history[historyIndex];
    if (!currentStencil) return;

    const link = document.createElement('a');
    link.href = currentStencil;
    link.download = 'stencil-export.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleReset = () => {
      if(window.confirm("Are you sure you want to clear the canvas? All progress will be lost.")){
          setOriginalImage(null);
          setHistory([]);
          setHistoryIndex(-1);
          setZoom(1);
      }
  }

  // --- Render ---

  const currentStencil = history[historyIndex] || null;

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-white font-sans overflow-hidden">
      {/* Header */}
      <header className="flex-none h-16 border-b border-zinc-800 flex items-center justify-between px-6 bg-zinc-900/50 backdrop-blur-sm z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-red-600 to-purple-600 rounded-lg flex items-center justify-center">
             <SparklesIcon className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Stencil Studio <span className="text-red-500">AI</span></h1>
        </div>

        <div className="flex items-center gap-4">
           {originalImage && (
             <>
               <button 
                  onClick={handleReset}
                  className="p-2 text-zinc-400 hover:text-red-500 hover:bg-zinc-800 rounded-lg transition-colors"
                  title="Clear all"
               >
                 <TrashIcon className="w-5 h-5" />
               </button>
               
               <div className="h-6 w-px bg-zinc-800"></div>

               {!currentStencil && (
                   <button
                    onClick={handleGenerateStencil}
                    disabled={isGenerating}
                    className="flex items-center gap-2 bg-white text-black px-4 py-2 rounded-lg font-medium hover:bg-gray-100 disabled:opacity-50 transition-colors shadow-lg shadow-white/5"
                   >
                     {isGenerating ? <LoadingSpinner /> : <SparklesIcon className="w-4 h-4 text-purple-600" />}
                     {isGenerating ? 'Generating...' : 'Generate Stencil'}
                   </button>
               )}
               
               {currentStencil && (
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-red-500 transition-colors shadow-lg shadow-red-500/20"
                  >
                    <DownloadIcon className="w-4 h-4" />
                    Export
                  </button>
               )}
             </>
           )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow relative flex items-center justify-center bg-zinc-950">
        
        {/* Error Notification */}
        {error && (
            <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-red-500/10 border border-red-500/50 text-red-500 px-6 py-3 rounded-lg z-50 animate-in fade-in slide-in-from-top-4 flex items-center gap-3">
                <span className="text-xl">⚠️</span>
                {error}
                <button onClick={() => setError(null)} className="ml-4 opacity-50 hover:opacity-100 font-bold">✕</button>
            </div>
        )}

        {/* Empty State / Upload */}
        {!originalImage && (
          <div className="text-center p-12 max-w-lg mx-auto border-2 border-dashed border-zinc-800 rounded-3xl hover:border-zinc-700 hover:bg-zinc-900/30 transition-all cursor-pointer group relative">
             <input 
                type="file" 
                accept="image/*" 
                onChange={handleFileUpload} 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
             />
             <div className="flex flex-col items-center gap-4 pointer-events-none">
                <div className="w-20 h-20 bg-zinc-900 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <UploadIcon className="w-10 h-10 text-zinc-500 group-hover:text-white transition-colors" />
                </div>
                <div>
                    <h3 className="text-2xl font-bold text-white mb-2">Upload Photo</h3>
                    <p className="text-zinc-500 text-sm">Drag & drop or click to select a photo to transform.</p>
                </div>
                <div className="flex gap-2 text-xs text-zinc-600 mt-4">
                    <span className="bg-zinc-900 px-2 py-1 rounded">JPG</span>
                    <span className="bg-zinc-900 px-2 py-1 rounded">PNG</span>
                    <span className="bg-zinc-900 px-2 py-1 rounded">WEBP</span>
                </div>
             </div>
          </div>
        )}

        {/* Editor View */}
        {originalImage && currentStencil && (
           <ComparisonViewer
              originalImage={originalImage}
              stencilImage={currentStencil}
              // State lifting
              opacity={opacity}
              setOpacity={setOpacity}
              activeTool={activeTool}
              onToggleTool={setActiveTool}
              zoom={zoom}
              setZoom={setZoom}
              viewMode={viewMode}
              setViewMode={setViewMode}
              isStencilOnTop={isStencilOnTop}
              setIsStencilOnTop={setIsStencilOnTop}
              
              // Undo/Redo logic
              onStencilUpdate={handleStencilUpdate}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={historyIndex > 0}
              canRedo={historyIndex < history.length - 1}
              
              // Helper
              generationCount={generationCount}
           />
        )}
        
        {/* Loading Overlay */}
        {originalImage && !currentStencil && isGenerating && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm">
                <div className="relative">
                    <div className="absolute inset-0 bg-red-500 rounded-full blur-xl opacity-20 animate-pulse"></div>
                    <LoadingSpinner />
                </div>
                <p className="mt-4 text-zinc-400 animate-pulse font-medium">Analyzing shapes & creating lines...</p>
            </div>
        )}

        {/* Pre-generation preview (Just image) */}
        {originalImage && !currentStencil && !isGenerating && (
            <div className="w-full h-full flex items-center justify-center p-8">
                 <img src={originalImage} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl shadow-black" alt="Preview" />
                 
                 <div className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-md px-6 py-3 rounded-full text-zinc-300 text-sm border border-white/10">
                    Ready to generate. Click the button in the header.
                 </div>
            </div>
        )}

      </main>
    </div>
  );
}