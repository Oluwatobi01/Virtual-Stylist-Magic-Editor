export enum OutfitStyle {
  CASUAL = 'Casual',
  BUSINESS = 'Business',
  NIGHT_OUT = 'Night Out'
}

export interface GeneratedOutfit {
  id: string;
  style: OutfitStyle;
  description: string;
  imageUrl?: string;
  items: string[];
  error?: string;
}

export interface AnalysisResult {
  outfits: {
    casual: { description: string; items: string[] };
    business: { description: string; items: string[] };
    nightOut: { description: string; items: string[] };
  };
}

export interface LoadingState {
  isLoading: boolean;
  message: string;
}

// Augment window for AI Studio key selection
declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    aistudio?: AIStudio;
  }
}