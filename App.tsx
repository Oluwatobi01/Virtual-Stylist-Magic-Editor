import React, { useState, useRef, useEffect } from 'react';
import { analyzeClothingItem, generateOutfitImage, editImage } from './services/geminiService';
import { OutfitStyle, GeneratedOutfit, LoadingState } from './types';
import LoadingOverlay from './components/LoadingOverlay';
import ApiKeySelector from './components/ApiKeySelector';

const REMIX_IDEAS = [
  "Add a leather jacket 🧥",
  "Make it 90s vintage 📼",
  "Add chunky sneakers 👟",
  "Cyberpunk background 🌃",
  "Add gold jewelry ✨",
  "Swap to a tote bag 👜",
  "Sketch style ✏️",
  "Sunset lighting 🌅"
];

const App: React.FC = () => {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [outfits, setOutfits] = useState<GeneratedOutfit[]>([]);
  const [loading, setLoading] = useState<LoadingState>({ isLoading: false, message: '' });
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(null);
  const [previewOutfit, setPreviewOutfit] = useState<GeneratedOutfit | null>(null);
  const [editPrompt, setEditPrompt] = useState('');
  const [apiKeyReady, setApiKeyReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      setOriginalImage(reader.result as string);
      setOutfits([]);
      setSelectedOutfitId(null);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (e.clipboardData?.files?.length) {
        const file = e.clipboardData.files[0];
        if (file.type.startsWith('image/')) {
           processFile(file);
        }
      }
    };
    
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      processFile(file);
    }
  };

  // Helper delay to avoid rate limits
  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const handleGenerateOutfits = async () => {
    if (!originalImage) return;

    setLoading({ isLoading: true, message: 'Checking the vibe...' });

    try {
      // Step 1: Analyze
      const analysis = await analyzeClothingItem(originalImage);

      const newOutfits: GeneratedOutfit[] = [
        {
          id: 'casual',
          style: OutfitStyle.CASUAL,
          description: analysis.outfits.casual.description,
          items: analysis.outfits.casual.items,
        },
        {
          id: 'business',
          style: OutfitStyle.BUSINESS,
          description: analysis.outfits.business.description,
          items: analysis.outfits.business.items,
        },
        {
          id: 'nightout',
          style: OutfitStyle.NIGHT_OUT,
          description: analysis.outfits.nightOut.description,
          items: analysis.outfits.nightOut.items,
        }
      ];

      setOutfits(newOutfits);

      // Step 2: Generate Images Sequentially with delays
      const loadingMessages = ["Cooking up the Street fit...", "Designing the Boss look...", "Getting Party ready..."];
      
      for (let i = 0; i < newOutfits.length; i++) {
        const outfit = newOutfits[i];
        setLoading({ isLoading: true, message: loadingMessages[i] || `Styling ${outfit.style}...` });
        
        try {
          const imageUrl = await generateOutfitImage(originalImage, outfit.style, outfit.description);
          setOutfits(prev => prev.map(o => o.id === outfit.id ? { ...o, imageUrl } : o));
        } catch (error) {
          console.error(`Failed to generate image for ${outfit.style}`, error);
          setOutfits(prev => prev.map(o => o.id === outfit.id ? { ...o, error: "Failed to generate look." } : o));
        }
        
        // Add a small delay between requests to be kind to the API quota
        if (i < newOutfits.length - 1) {
          await delay(1000); 
        }
      }

    } catch (error) {
      console.error(error);
      alert("Vibe check failed. Try again.");
    } finally {
      setLoading({ isLoading: false, message: '' });
    }
  };

  const retryOutfitGeneration = async (outfitId: string) => {
    const outfit = outfits.find(o => o.id === outfitId);
    if (!outfit || !originalImage) return;

    // Reset state for this outfit
    setOutfits(prev => prev.map(o => o.id === outfitId ? { ...o, imageUrl: undefined, error: undefined } : o));
    
    try {
      const imageUrl = await generateOutfitImage(originalImage, outfit.style, outfit.description);
      setOutfits(prev => prev.map(o => o.id === outfitId ? { ...o, imageUrl } : o));
    } catch (error) {
      setOutfits(prev => prev.map(o => o.id === outfitId ? { ...o, error: "Retry failed." } : o));
    }
  };

  const handleEditImage = async () => {
    const activeImage = getActiveImage();
    if (!activeImage || !editPrompt.trim()) return;

    setLoading({ isLoading: true, message: 'Remixing your look...' });
    try {
      const newImageUrl = await editImage(activeImage, editPrompt);
      
      if (selectedOutfitId) {
        setOutfits(prev => prev.map(o => o.id === selectedOutfitId ? { ...o, imageUrl: newImageUrl } : o));
      } else {
        setOriginalImage(newImageUrl);
      }
      setEditPrompt('');
    } catch (error) {
      console.error(error);
      alert("Remix failed.");
    } finally {
      setLoading({ isLoading: false, message: '' });
    }
  };

  const getActiveImage = () => {
    if (selectedOutfitId) {
      return outfits.find(o => o.id === selectedOutfitId)?.imageUrl || null;
    }
    return originalImage;
  };

  const downloadImage = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const shareImage = async (dataUrl: string, title: string) => {
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], "outfit.png", { type: blob.type });
      
      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'My AI Outfit',
          text: `Check out this ${title} look created with Virtual Stylist!`,
          files: [file],
        });
      } else {
        // Fallback for desktop or non-supported browsers
        downloadImage(dataUrl, `stylist-ai-${title.toLowerCase().replace(' ', '-')}.png`);
      }
    } catch (error) {
      console.error("Error sharing:", error);
    }
  };

  const reset = () => {
    setOriginalImage(null);
    setOutfits([]);
    setSelectedOutfitId(null);
    setPreviewOutfit(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Helper to map style enum to Gen Z display names
  const getStyleDisplayName = (style: OutfitStyle) => {
    switch(style) {
      case OutfitStyle.CASUAL: return "Street / Chill";
      case OutfitStyle.BUSINESS: return "CEO Mode";
      case OutfitStyle.NIGHT_OUT: return "After Hours";
      default: return style;
    }
  };

  const getStyleColor = (style: OutfitStyle) => {
    switch(style) {
      case OutfitStyle.CASUAL: return "text-lime-400";
      case OutfitStyle.BUSINESS: return "text-cyan-400";
      case OutfitStyle.NIGHT_OUT: return "text-fuchsia-400";
      default: return "text-white";
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 pb-20 overflow-x-hidden selection:bg-lime-400 selection:text-black">
      {/* Background Gradients */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
         <div className="absolute top-[-10%] left-[-10%] w-[300px] h-[300px] md:w-[500px] md:h-[500px] bg-purple-900/20 blur-[80px] md:blur-[100px] rounded-full"></div>
         <div className="absolute bottom-[-10%] right-[-10%] w-[300px] h-[300px] md:w-[500px] md:h-[500px] bg-lime-900/10 blur-[80px] md:blur-[100px] rounded-full"></div>
      </div>

      {loading.isLoading && <LoadingOverlay message={loading.message} />}

      {/* Header */}
      <header className="glass-panel sticky top-2 z-30 mx-2 mt-2 md:mx-4 md:mt-4 rounded-xl md:rounded-2xl border-zinc-800">
        <div className="max-w-6xl mx-auto px-4 py-3 md:px-6 md:py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-gradient-to-br from-lime-400 to-green-600 rounded-lg md:rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(163,230,53,0.4)]">
              <span className="text-black font-black text-lg md:text-xl">S</span>
            </div>
            <h1 className="text-lg md:text-xl font-black tracking-tight text-white">STYLIST <span className="text-lime-400 hidden sm:inline">AI</span></h1>
          </div>
          {originalImage && (
            <button 
              onClick={reset}
              className="px-3 py-1.5 md:px-4 md:py-2 rounded-full border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500 hover:bg-zinc-800 transition-all text-xs md:text-sm font-medium"
            >
              Start Fresh ↺
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 md:py-12">
        
        {!apiKeyReady && (
          <ApiKeySelector onKeySelected={() => setApiKeyReady(true)} />
        )}

        {/* Upload Section */}
        {!originalImage && (
          <div className={`transition-all duration-700 ease-out transform ${apiKeyReady ? 'opacity-100 translate-y-0' : 'opacity-50 translate-y-4 pointer-events-none'}`}>
            <div className="max-w-xl mx-auto mt-4 md:mt-8 text-center">
              <span className="inline-block px-3 py-1 md:px-4 md:py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-lime-400 text-[10px] md:text-xs font-bold uppercase tracking-widest mb-4 md:mb-6">
                ✨ The ultimate fit check
              </span>
              <h2 className="text-4xl sm:text-5xl md:text-6xl font-black text-white mb-4 md:mb-6 leading-tight">
                Style it.<br/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-lime-400 to-emerald-400">Don't stress it.</span>
              </h2>
              <p className="text-zinc-400 text-base md:text-lg mb-8 md:mb-10 max-w-sm mx-auto leading-relaxed px-2">
                Upload that one tricky piece and let AI curate your entire rotation.
              </p>
              
              <div 
                className={`group relative border-2 border-dashed rounded-[2rem] p-8 sm:p-12 md:p-16 transition-all cursor-pointer overflow-hidden mx-2 md:mx-0 ${
                  isDragging 
                    ? 'border-lime-400 bg-zinc-900 scale-[1.02] shadow-[0_0_30px_rgba(163,230,53,0.15)]' 
                    : 'border-zinc-800 hover:border-lime-400/50 hover:bg-zinc-900/50'
                }`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-lime-400/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                
                <div className="relative z-10 flex flex-col items-center">
                    <div className={`w-16 h-16 md:w-20 md:h-20 bg-zinc-900 border transition-all duration-300 rounded-2xl flex items-center justify-center mb-4 md:mb-6 ${
                      isDragging 
                        ? 'border-lime-400 scale-110 shadow-[0_0_30px_rgba(163,230,53,0.2)]' 
                        : 'border-zinc-800 group-hover:border-lime-400 group-hover:scale-110 group-hover:shadow-[0_0_30px_rgba(163,230,53,0.2)]'
                    }`}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`w-6 h-6 md:w-8 md:h-8 transition-colors ${isDragging ? 'text-lime-400' : 'text-zinc-400 group-hover:text-lime-400'}`}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                    </svg>
                    </div>
                    <p className="font-bold text-white text-base md:text-lg">Drop your fit pic here</p>
                    <p className="text-zinc-500 mt-2 text-xs md:text-sm font-medium">JPG or PNG • Max 10MB</p>
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleFileUpload}
                />
              </div>
            </div>
          </div>
        )}

        {originalImage && outfits.length === 0 && (
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row gap-8 md:gap-12 items-center justify-center mt-6 md:mt-8 animate-fade-in">
            <div className="w-full md:w-1/2 px-4 md:px-0">
              <div className="relative rounded-3xl overflow-hidden aspect-[3/4] group border border-zinc-800 shadow-2xl">
                <img src={originalImage} alt="Uploaded item" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                <div className="absolute bottom-6 left-6">
                    <span className="bg-black/50 backdrop-blur border border-white/10 text-white text-xs px-3 py-1 rounded-full">Original Item</span>
                </div>
              </div>
            </div>
            <div className="w-full md:w-1/2 text-center md:text-left px-4 md:px-0">
              <h2 className="text-3xl md:text-4xl font-black text-white mb-4">That's a vibe. 🔥</h2>
              <p className="text-zinc-400 text-base md:text-lg mb-8 leading-relaxed">
                We're about to generate 3 complete looks specifically for this piece. Sit tight.
              </p>
              <button
                onClick={handleGenerateOutfits}
                className="w-full md:w-auto bg-lime-400 hover:bg-lime-500 text-black font-bold text-lg py-4 px-10 rounded-full shadow-[0_0_20px_rgba(163,230,53,0.3)] hover:shadow-[0_0_40px_rgba(163,230,53,0.5)] transition-all transform hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-3"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                  <path fillRule="evenodd" d="M9 4.5a.75.75 0 01.721.544l.813 2.846a3.75 3.75 0 002.576 2.576l2.846.813a.75.75 0 010 1.442l-2.846.813a3.75 3.75 0 00-2.576 2.576l-.813 2.846a.75.75 0 01-1.442 0l-.813-2.846a3.75 3.75 0 00-2.576-2.576l-2.846-.813a.75.75 0 010-1.442l2.846-.813a3.75 3.75 0 002.576-2.576l.813-2.846A.75.75 0 019 4.5zM9 15a.75.75 0 01.75.75v1.5h1.5a.75.75 0 010 1.5h-1.5v1.5a.75.75 0 01-1.5 0v-1.5h-1.5a.75.75 0 010-1.5h1.5v-1.5A.75.75 0 019 15z" clipRule="evenodd" />
                </svg>
                Generate The Drip
              </button>
            </div>
          </div>
        )}

        {/* Results Section */}
        {outfits.length > 0 && (
          <div className="space-y-8 md:space-y-16 mt-8">
            <div className="text-center px-4">
                <h2 className="text-3xl md:text-5xl font-black text-white mb-2 md:mb-4">Your Rotation</h2>
                <p className="text-zinc-400 text-sm md:text-base">Select a look to remix it.</p>
            </div>
            
            {/* Horizontal Scroll Snap Carousel for Mobile */}
            <div className="flex md:grid md:grid-cols-3 gap-4 md:gap-8 overflow-x-auto snap-x snap-mandatory pb-8 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar">
              {outfits.map((outfit) => (
                <div 
                  key={outfit.id} 
                  className={`min-w-[85vw] md:min-w-0 snap-center group relative bg-zinc-900 rounded-3xl overflow-hidden transition-all duration-500 ${selectedOutfitId === outfit.id ? 'ring-2 ring-lime-400 scale-[1.02] shadow-[0_0_30px_rgba(163,230,53,0.15)]' : 'hover:scale-[1.02] hover:bg-zinc-800'}`}
                  onClick={() => !outfit.error && setSelectedOutfitId(outfit.id === selectedOutfitId ? null : outfit.id)}
                >
                  <div className="relative aspect-[3/4] bg-zinc-800 cursor-pointer overflow-hidden">
                    {outfit.error ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 gap-3 bg-zinc-900/90 z-20">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-red-400">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                            </svg>
                            <span className="text-zinc-400 text-xs text-center px-4">{outfit.error}</span>
                            <button 
                                onClick={(e) => { e.stopPropagation(); retryOutfitGeneration(outfit.id); }}
                                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-full border border-zinc-700 transition-colors"
                            >
                                Try Again
                            </button>
                        </div>
                    ) : outfit.imageUrl ? (
                      <>
                        <img src={outfit.imageUrl} alt={outfit.style} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                        {/* Zoom Button */}
                        <div className="absolute top-4 right-4 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                                onClick={(e) => { e.stopPropagation(); setPreviewOutfit(outfit); }}
                                className="bg-black/50 hover:bg-black/70 text-white p-2 rounded-full backdrop-blur-sm border border-white/20"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                                </svg>
                            </button>
                        </div>
                      </>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 gap-2">
                        <div className="w-8 h-8 border-2 border-zinc-600 rounded-full border-t-lime-400 animate-spin"></div>
                        <span className="text-xs font-mono uppercase">Rendering...</span>
                      </div>
                    )}
                    
                    {/* Style Badge */}
                    <div className="absolute top-4 left-4 z-10">
                        <span className={`bg-black/70 backdrop-blur-md border border-white/10 px-3 py-1 md:px-4 md:py-1.5 rounded-full text-[10px] md:text-xs font-bold uppercase tracking-widest shadow-xl ${getStyleColor(outfit.style)}`}>
                            {getStyleDisplayName(outfit.style)}
                        </span>
                    </div>

                    {/* Gradient overlay on hover */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity pointer-events-none"></div>
                  </div>
                  
                  <div className="p-5 md:p-6 relative z-10 -mt-16 md:-mt-20 bg-gradient-to-t from-zinc-900 via-zinc-900 to-transparent pt-16 md:pt-20">
                    <p className="text-sm text-zinc-300 leading-relaxed mb-4 md:mb-6 font-light line-clamp-3">{outfit.description}</p>
                    
                    <div className="space-y-2 md:space-y-3">
                      <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Essentials</h4>
                      <div className="flex flex-wrap gap-2">
                        {outfit.items.map((item, i) => (
                          <span key={i} className="inline-block bg-zinc-800 border border-zinc-700 text-zinc-300 text-[10px] md:text-[11px] font-medium px-2 py-1 md:px-3 md:py-1.5 rounded-lg">
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Editor Panel */}
            <div className="max-w-4xl mx-auto px-2 md:px-0">
               <div className="glass-panel rounded-3xl p-1 relative group">
                 {/* Neon Glow effect behind */}
                 <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 to-pink-600 rounded-3xl blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
                 
                 <div className="relative bg-zinc-900 rounded-[1.3rem] p-6 md:p-10 border border-zinc-800">
                    <div className="flex flex-col gap-4 md:gap-6">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg text-white">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 md:w-5 md:h-5">
                                    <path fillRule="evenodd" d="M10.5 3.75a6.75 6.75 0 100 13.5 6.75 6.75 0 000-13.5zM2.25 10.5a8.25 8.25 0 1114.59 5.28l4.69 4.69a.75.75 0 11-1.06 1.06l-4.69-4.69A8.25 8.25 0 012.25 10.5z" clipRule="evenodd" />
                                </svg>
                            </div>
                            <h3 className="text-xl md:text-2xl font-black text-white">REMIX STATION</h3>
                        </div>

                        <div className="flex flex-col gap-6">
                            <div className="flex-1">
                                <p className="text-zinc-400 text-sm mb-4">
                                    {selectedOutfitId 
                                    ? `Current vibe: ${getStyleDisplayName(outfits.find(o => o.id === selectedOutfitId)?.style!)}.` 
                                    : "Editing the original upload."} 
                                    <span className="text-zinc-600 block mt-1">Select a suggestion or type your own.</span>
                                </p>

                                {/* Quick Prompt Chips */}
                                <div className="flex flex-wrap gap-2 mb-4">
                                    {REMIX_IDEAS.map((idea, i) => (
                                        <button 
                                            key={i} 
                                            onClick={() => setEditPrompt(idea)}
                                            className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-full text-xs text-zinc-300 transition-all hover:border-lime-400/50 hover:text-white"
                                        >
                                            {idea}
                                        </button>
                                    ))}
                                </div>
                                
                                <div className="relative group/input">
                                    <input
                                    type="text"
                                    value={editPrompt}
                                    onChange={(e) => setEditPrompt(e.target.value)}
                                    placeholder="Type your prompt here..."
                                    className="w-full bg-black/50 border border-zinc-700 rounded-2xl px-4 py-3 md:px-6 md:py-4 pr-12 md:pr-14 text-sm md:text-base text-white placeholder-zinc-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                                    onKeyDown={(e) => e.key === 'Enter' && handleEditImage()}
                                    />
                                    <button 
                                    onClick={handleEditImage}
                                    disabled={!editPrompt.trim()}
                                    className="absolute right-2 top-2 bottom-2 aspect-square bg-white text-black rounded-xl hover:bg-zinc-200 disabled:opacity-30 disabled:hover:bg-white transition-colors flex items-center justify-center"
                                    >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 md:w-5 md:h-5">
                                        <path d="M21.731 2.269a2.625 2.625 0 00-3.712 0l-1.157 1.157 3.712 3.712 1.157-1.157a2.625 2.625 0 000-3.712zM19.513 8.199l-3.712-3.712-12.15 12.15a5.25 5.25 0 00-1.32 2.214l-.8 2.685a.75.75 0 00.933.933l2.685-.8a5.25 5.25 0 002.214-1.32L19.513 8.2z" />
                                    </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                 </div>
               </div>
            </div>
          </div>
        )}
      </main>

      {/* Full Screen Image Modal */}
      {previewOutfit && previewOutfit.imageUrl && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl animate-fade-in">
              <div className="absolute top-4 right-4 flex gap-4">
                  <button 
                      onClick={() => setPreviewOutfit(null)}
                      className="text-zinc-400 hover:text-white transition-colors"
                  >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                  </button>
              </div>
              <div className="max-w-4xl max-h-full flex flex-col items-center">
                  <img src={previewOutfit.imageUrl} alt={previewOutfit.style} className="max-h-[80vh] w-auto object-contain rounded-lg shadow-2xl mb-6" />
                  
                  <div className="flex gap-4">
                      <button 
                          onClick={() => downloadImage(previewOutfit.imageUrl!, `stylist-ai-${previewOutfit.style.toLowerCase()}.png`)}
                          className="flex items-center gap-2 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full font-medium transition-colors border border-zinc-700"
                      >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M7.5 12l4.5 4.5m0 0l4.5-4.5M12 15V3" />
                          </svg>
                          Download
                      </button>
                      
                      <button 
                          onClick={() => shareImage(previewOutfit.imageUrl!, previewOutfit.style)}
                          className="flex items-center gap-2 px-6 py-3 bg-lime-400 hover:bg-lime-500 text-black rounded-full font-bold transition-colors shadow-lg hover:shadow-lime-400/20"
                      >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
                          </svg>
                          Share
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;