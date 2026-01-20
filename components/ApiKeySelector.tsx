import React, { useState, useEffect } from 'react';

interface ApiKeySelectorProps {
  onKeySelected: () => void;
}

const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onKeySelected }) => {
  const [hasKey, setHasKey] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkKey = async () => {
    try {
      if (window.aistudio && window.aistudio.hasSelectedApiKey) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasKey(selected);
        if (selected) {
          onKeySelected();
        }
      }
    } catch (e) {
      console.error("Error checking API key", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkKey();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio && window.aistudio.openSelectKey) {
      await window.aistudio.openSelectKey();
      // Assume success after closing dialog, or re-check
      await checkKey();
    }
  };

  if (loading || hasKey) return null;

  return (
    <div className="glass-panel rounded-2xl p-6 md:p-8 mb-6 md:mb-10 text-center border border-zinc-800 relative overflow-hidden mx-2 md:mx-0">
      <div className="absolute top-0 right-0 w-32 h-32 md:w-40 md:h-40 bg-purple-600/20 blur-[50px] md:blur-[60px] rounded-full pointer-events-none"></div>
      
      <h3 className="text-xl md:text-2xl font-bold text-white mb-2">Unlock the Magic 🔐</h3>
      <p className="text-zinc-400 mb-6 text-sm max-w-md mx-auto leading-relaxed">
        We need a paid Google Cloud API key to generate these fire fits.
      </p>
      <button
        onClick={handleSelectKey}
        className="bg-lime-400 hover:bg-lime-500 text-black font-bold py-2.5 px-6 md:py-3 md:px-8 rounded-full transition-all hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(163,230,53,0.3)] text-sm md:text-base"
      >
        Connect API Key
      </button>
      <div className="mt-5 md:mt-6 text-xs text-zinc-500">
        <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="underline hover:text-lime-400 transition-colors">
          Billing Info
        </a>
      </div>
    </div>
  );
};

export default ApiKeySelector;