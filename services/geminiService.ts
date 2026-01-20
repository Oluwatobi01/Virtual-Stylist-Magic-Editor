import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AnalysisResult, OutfitStyle } from "../types";

// Helper to get clean base64 string
const cleanBase64 = (dataUrl: string) => dataUrl.split(',')[1];

// We need to create the client dynamically to ensure we capture the selected API key
const getAiClient = () => {
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const analyzeClothingItem = async (base64Image: string): Promise<AnalysisResult> => {
  const ai = getAiClient();
  
  const prompt = `
    Analyze this clothing item. 
    Create 3 distinct outfit recommendations featuring this item, tailored for a trendy Gen Z aesthetic:
    1. Casual (Streetwear, Relaxed, Y2K vibes)
    2. Business (Smart Casual, Creative Professional, Boss energy)
    3. Night Out (Party, Glam, Statement pieces)
    
    For each style, provide a short visual description for a flat-lay image generation, and a list of key items.
    The description should be punchy and focused on the aesthetic.
  `;

  const responseSchema: Schema = {
    type: Type.OBJECT,
    properties: {
      outfits: {
        type: Type.OBJECT,
        properties: {
          casual: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING, description: "A visual description of the outfit flat-lay." },
              items: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["description", "items"]
          },
          business: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING, description: "A visual description of the outfit flat-lay." },
              items: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["description", "items"]
          },
          nightOut: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING, description: "A visual description of the outfit flat-lay." },
              items: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["description", "items"]
          }
        },
        required: ["casual", "business", "nightOut"]
      }
    },
    required: ["outfits"]
  };

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { mimeType: 'image/jpeg', data: cleanBase64(base64Image) } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: responseSchema,
      systemInstruction: "You are a trend-setting Gen Z fashion stylist. You know what's viral on TikTok and Pinterest.",
    }
  });

  const text = response.text;
  if (!text) throw new Error("No analysis returned");
  return JSON.parse(text) as AnalysisResult;
};

export const generateOutfitImage = async (
  originalImageBase64: string,
  style: OutfitStyle,
  description: string
): Promise<string> => {
  const ai = getAiClient();

  // Switching to gemini-2.5-flash-image to avoid 429 Resource Exhausted errors on Pro model
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        { 
          text: `Create a high-quality, trendy flat-lay fashion photography image. 
          Aesthetic: Clean, Pinterest-worthy, Gen Z style.
          Style Category: ${style}. 
          The outfit MUST include the item from the reference image provided.
          Description of the look: ${description}.
          Background: Neutral but textured (e.g., concrete, silk, or clean white studio), soft professional lighting.` 
        },
        // We pass the original item to guide the generation (multimodal prompt)
        { inlineData: { mimeType: 'image/jpeg', data: cleanBase64(originalImageBase64) } }
      ]
    },
    config: {
      imageConfig: {
        aspectRatio: '3:4', // Portrait mostly for fashion
      }
    }
  });

  // Extract image
  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  
  throw new Error("No image generated");
};

// The "Nano Banana" feature: Editing an existing image
export const editImage = async (
  imageBase64: string,
  prompt: string
): Promise<string> => {
  const ai = getAiClient();

  // Using gemini-2.5-flash-image (Nano Banana) for editing as requested
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        { inlineData: { mimeType: 'image/png', data: cleanBase64(imageBase64) } },
        { text: prompt }
      ]
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }

  throw new Error("Failed to edit image");
};