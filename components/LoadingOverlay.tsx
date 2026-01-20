import React from 'react';

interface LoadingOverlayProps {
  message: string;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message }) => {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 transition-opacity duration-300">
      <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl shadow-2xl flex flex-col items-center max-w-sm w-full mx-4 relative overflow-hidden">
        {/* Glow effect */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-1 bg-lime-400 blur-[20px] rounded-full"></div>
        
        <div className="relative w-16 h-16 mb-6">
          <div className="absolute top-0 left-0 w-full h-full border-4 border-zinc-800 rounded-full"></div>
          <div className="absolute top-0 left-0 w-full h-full border-4 border-lime-400 rounded-full border-t-transparent animate-spin"></div>
        </div>
        <p className="text-white font-semibold text-center tracking-wide">{message}</p>
        <p className="text-zinc-500 text-xs mt-2 uppercase tracking-widest">AI Working Magic ✨</p>
      </div>
    </div>
  );
};

export default LoadingOverlay;