import { GoogleGenerativeAI } from "@google/generative-ai";

import { logger } from "../utils/logger";

import { getGeminiApiKey } from "@/utils/env";

const apiKey = getGeminiApiKey();
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

interface GeminiResponse {
  text: string;
  suggestions?: string[];
  insights?: string;
  confidence?: number;
}

interface ProjectContext {
  projectName?: string;
  description?: string;
  bmcData?: Record<string, unknown>;
  stage?: string;
  [key: string]: unknown;
}

export class GeminiService {
  private static model = genAI?.getGenerativeModel({ model: "gemini-pro" });
  private static cache = new Map<string, GeminiResponse>();
  private static requestCount = 0;
  private static resetTime = Date.now() + 60000;

  // Rate limiting
  private static async checkRateLimit(): Promise<boolean> {
    const now = Date.now();

    if (now > this.resetTime) {
      this.requestCount = 0;
      this.resetTime = now + 60000;
    }

    if (this.requestCount >= 60) {
      // Gemini free tier: 60 requests per minute
      const waitTime = this.resetTime - now;
      logger.warn(`Rate limit reached. Waiting ${waitTime}ms`);
      await new Promise((resolve) => setTimeout(resolve, waitTime));
      this.requestCount = 0;
      this.resetTime = Date.now() + 60000;
    }

    this.requestCount++;
    return true;
  }

  // Generate content with Gemini
  static async generateContent(
    prompt: string,
    useCache = true
  ): Promise<GeminiResponse> {
    // Check cache first
    if (useCache && this.cache.has(prompt)) {
      return this.cache.get(prompt)!;
    }

    // If no API key, return intelligent fallback
    if (!genAI || !this.model) {
      return this.getIntelligentFallback(prompt);
    }

    try {
      await this.checkRateLimit();

      const model = this.model;
      if (!model) {
        return this.getIntelligentFallback(prompt);
      }

      const result = await model.generateContent(prompt);
      const response = result.response;
      const text = response?.text() || "";

      const geminiResponse: GeminiResponse = {
        text,
        suggestions: this.extractSuggestions(text),
        insights: this.extractInsights(text),
        confidence: 0.85,
      };

      // Cache the response
      this.cache.set(prompt, geminiResponse);

      return geminiResponse;
    } catch (error) {
      logger.error("Gemini API error:", error);
      const fallback = this.getIntelligentFallback(prompt);
      this.cache.set(prompt, fallback);
      return fallback;
    }
  }

  // Extract suggestions from response text
  private static extractSuggestions(text: string): string[] {
    const suggestions: string[] = [];

    // Look for numbered lists
    const numberedMatches = text.match(/\d+\.\s*([^.]+)/g);
    if (numberedMatches) {
      numberedMatches.forEach((match) => {
        suggestions.push(match.replace(/^\d+\.\s*/, "").trim());
      });
    }

    // Look for bullet points
    const bulletMatches = text.match(/[•\-*]\s*([^•\-*\n]+)/g);
    if (bulletMatches) {
      bulletMatches.forEach((match) => {
        suggestions.push(match.replace(/^[•\-*]\s*/, "").trim());
      });
    }

    // If no structured suggestions found, split by sentences
    if (suggestions.length === 0) {
      const sentences = text
        .split(/[.!?]+/)
        .filter((s) => s.trim().length > 20);
      return sentences.slice(0, 3).map((s) => s.trim());
    }

    return suggestions.slice(0, 5);
  }

  // Extract key insights
  private static extractInsights(text: string): string {
    // Look for key phrases
    const insightPhrases = [
      /key insight[s]?:?\s*([^.]+)/i,
      /important[ly]?:?\s*([^.]+)/i,
      /note:?\s*([^.]+)/i,
      /remember:?\s*([^.]+)/i,
    ];

    for (const pattern of insightPhrases) {
      const match = text.match(pattern);
      if (match && typeof match[1] === 'string') {
        return match[1].trim();
      }
    }

    // Return first meaningful sentence as insight
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 30);
    return (
      sentences[0]?.trim() ||
      "Consider iterating based on feedback and market validation."
    );
  }

  // Business Model Canvas specific prompts
  static async getBMCSuggestions(
    section: string,
    currentContent: string,
    otherSections: Record<string, string>,
    projectContext?: ProjectContext
  ): Promise<GeminiResponse> {
    const prompt = `As a business advisor helping with a Business Model Canvas, provide suggestions for the ${section} section.

Current content: "${currentContent}"

Other sections for context:
${Object.entries(otherSections)
  .map(([key, value]) => `${key}: ${value || "Not filled"}`)
  .join("\n")}

Project context: ${projectContext?.projectName || "Startup project"}
${
  projectContext?.description
    ? `Description: ${projectContext.description}`
    : ""
}

Provide 3 specific, actionable suggestions to improve the ${section} section. Focus on:
- Practical implementation
- Clear value creation
- Market validation
- Competitive advantage

Format your response as:
1. [First suggestion]
2. [Second suggestion]
3. [Third suggestion]

Key insight: [One sentence summary of most important consideration]`;

    return this.generateContent(prompt);
  }

  // Customer interview questions
  static async getInterviewQuestions(
    customerSegment: string,
    projectContext?: ProjectContext
  ): Promise<GeminiResponse> {
    const prompt = `Generate customer interview questions for validating a business idea.

Target customer segment: "${customerSegment}"
Project: ${projectContext?.projectName || "New venture"}
${
  projectContext?.description
    ? `Description: ${projectContext.description}`
    : ""
}

Create 5 open-ended questions that will help validate:
- Problem existence and severity
- Current solutions and pain points
- Willingness to pay
- Decision-making process
- Feature priorities

Format as:
1. [Question]
2. [Question]
3. [Question]
4. [Question]
5. [Question]

Key insight: What's the most critical assumption to validate?`;

    return this.generateContent(prompt);
  }

  // MVP feature suggestions
  static async getMVPSuggestions(
    projectType: string,
    projectContext?: ProjectContext
  ): Promise<GeminiResponse> {
    const prompt = `Suggest MVP features for a ${projectType} project.

Project: ${projectContext?.projectName || "Startup"}
${
  projectContext?.description
    ? `Description: ${projectContext.description}`
    : ""
}
${(() => {
  const vp = projectContext?.bmcData?.['valuePropositions'];
  return typeof vp === 'string' && vp.trim().length > 0
    ? `Value Proposition: ${vp}`
    : "";
})()}

Recommend 3-5 must-have features for an MVP that:
- Solve the core problem
- Can be built quickly (2-4 weeks)
- Provide immediate value
- Enable learning from users

Format as:
1. [Feature name]: [Brief description and why it's essential]
2. [Feature name]: [Brief description and why it's essential]
3. [Feature name]: [Brief description and why it's essential]

Key insight: What's the riskiest assumption this MVP should test?`;

    return this.generateContent(prompt);
  }

  // Business coaching and advice
  static async getBusinessAdvice(
    question: string,
    projectContext?: ProjectContext
  ): Promise<GeminiResponse> {
    const prompt = `As an experienced business advisor, answer this question:

"${question}"

Context:
- Project: ${projectContext?.projectName || "Startup venture"}
- Description: ${projectContext?.description || "Not specified"}
- Stage: ${projectContext?.stage || "Early stage"}
- Value Proposition: ${(() => {
      const vp = projectContext?.bmcData?.['valuePropositions'];
      return typeof vp === 'string' && vp.trim().length > 0 ? vp : 'In development';
    })()}
- Customer Segments: ${(() => {
      const cs = projectContext?.bmcData?.['customerSegments'];
      return typeof cs === 'string' && cs.trim().length > 0 ? cs : 'Being identified';
    })()}

Provide:
1. Direct answer to the question
2. 2-3 actionable next steps
3. Common pitfalls to avoid
4. Success metrics to track

Be specific, practical, and encouraging. Focus on execution.`;

    return this.generateContent(prompt);
  }

  // Intelligent fallback when API is not available
  private static getIntelligentFallback(prompt: string): GeminiResponse {
    const promptLower = prompt.toLowerCase();

    // Determine context from prompt
    if (promptLower.includes("value proposition")) {
      return {
        text: "Focus on clearly articulating the unique value you provide. Consider: What specific problem do you solve? How is your solution 10x better than alternatives? What measurable benefits do customers gain?",
        suggestions: [
          "Quantify the value - use specific numbers, time saved, or costs reduced",
          "Interview 5 customers to validate that this problem is worth solving",
          "Create a one-sentence value prop using: We help [customer] achieve [outcome] by [unique approach]",
        ],
        insights:
          "The best value propositions focus on outcomes, not features.",
        confidence: 0.7,
      };
    }

    if (promptLower.includes("customer") && promptLower.includes("segment")) {
      return {
        text: "Define your customer segments with precision. Start narrow and expand. Consider demographics, behaviors, and specific pain points.",
        suggestions: [
          "Create 2-3 detailed customer personas with names, goals, and frustrations",
          "Identify the segment with the most urgent problem and highest willingness to pay",
          "Map where these customers currently look for solutions",
        ],
        insights:
          "Better to delight 100 customers than to mildly please 10,000.",
        confidence: 0.7,
      };
    }

    if (promptLower.includes("revenue") || promptLower.includes("pricing")) {
      return {
        text: "Design revenue streams that align with customer value perception and buying behavior. Test pricing early and often.",
        suggestions: [
          "Research what customers currently pay for alternative solutions",
          "Start with value-based pricing: charge 10-20% of the value you create",
          "Consider subscription models for recurring value, one-time for single problems",
        ],
        insights: "Price based on value delivered, not cost to produce.",
        confidence: 0.7,
      };
    }

    if (promptLower.includes("mvp") || promptLower.includes("feature")) {
      return {
        text: "Build the simplest version that solves the core problem. Every feature should directly address validated customer pain points.",
        suggestions: [
          "List all features, then cut 80% - keep only what's essential for the core value prop",
          "Build one feature that works perfectly rather than five that work poorly",
          "Launch in 2-4 weeks with manual processes before automating",
        ],
        insights:
          "If you're not embarrassed by your MVP, you launched too late.",
        confidence: 0.7,
      };
    }

    if (promptLower.includes("interview") || promptLower.includes("validate")) {
      return {
        text: "Customer validation is crucial. Talk to customers about their problems, not your solution. Listen more than you speak.",
        suggestions: [
          'Ask "Tell me about the last time you faced [problem]" to get specific stories',
          "Use the Mom Test: ask questions that even your mom couldn't lie about",
          "Focus on past behavior and current pain, not future intentions",
        ],
        insights:
          "Customers often don't know what they want, but they always know their problems.",
        confidence: 0.7,
      };
    }

    // Generic business advice fallback
    return {
      text: "Focus on validated learning and rapid iteration. Every assumption is a risk until proven with real customer behavior.",
      suggestions: [
        "Identify your riskiest assumption and test it this week",
        "Talk to 5 potential customers before building anything",
        "Measure progress by learning velocity, not feature count",
      ],
      insights:
        "Success comes from solving real problems for real people who will really pay.",
      confidence: 0.6,
    };
  }

  // Clear cache periodically
  static clearCache(): void {
    this.cache.clear();
  }

  // Check if service is available
  static isAvailable(): boolean {
    return !!genAI && !!this.model;
  }
}

export default GeminiService;
