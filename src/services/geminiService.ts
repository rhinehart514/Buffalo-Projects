
import { GoogleGenAI, Chat } from "@google/genai";
import type { CanvasState } from '../types/index';

if (!process.env.API_KEY) {
  console.error("API_KEY environment variable not set.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

export const analyzeCanvas = async (projectDescription: string, canvasState: CanvasState): Promise<string> => {
  const prompt = `
    Act as an expert business consultant and startup mentor.
    Analyze the following Business Model Canvas for a project described as: "${projectDescription}".

    Here is the data from their canvas:
    - Key Partners: ${canvasState.keyPartners || 'Not provided'}
    - Key Activities: ${canvasState.keyActivities || 'Not provided'}
    - Key Resources: ${canvasState.keyResources || 'Not provided'}
    - Value Propositions: ${canvasState.valuePropositions || 'Not provided'}
    - Customer Relationships: ${canvasState.customerRelationships || 'Not provided'}
    - Channels: ${canvasState.channels || 'Not provided'}
    - Customer Segments: ${canvasState.customerSegments || 'Not provided'}
    - Cost Structure: ${canvasState.costStructure || 'Not provided'}
    - Revenue Streams: ${canvasState.revenueStreams || 'Not provided'}

    Please provide a comprehensive analysis covering the following points in markdown format:
    1.  **Overall Cohesion:** How well do the different parts of the canvas fit together?
    2.  **Strengths:** What are the strongest points of this business model?
    3.  **Weaknesses & Risks:** Identify potential weaknesses, inconsistencies, or risks.
    4.  **Opportunities:** Suggest potential opportunities for improvement or expansion.
    5.  **Actionable Feedback:** Provide 3-5 concrete, actionable steps the user should consider next.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Error analyzing canvas:", error);
    return "An error occurred while analyzing the canvas. Please check the console for details.";
  }
};

export const createAiChat = (): Chat => {
  return ai.chats.create({
    model: 'gemini-2.5-flash',
    config: {
      systemInstruction: 'You are a friendly and encouraging business coach and startup mentor. Your goal is to help users think through their business ideas using the Business Model Canvas framework. Keep your answers concise and helpful.',
    },
  });
};

export const sendChatMessage = async (chat: Chat, message: string): Promise<string> => {
  try {
    const response = await chat.sendMessage({ message });
    return response.text;
  } catch (error) {
    console.error("Error sending chat message:", error);
    return "I'm sorry, I encountered an error. Please try again.";
  }
};
