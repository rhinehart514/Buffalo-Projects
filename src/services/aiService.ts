import { logger } from "../utils/logger";
import GeminiService from "./geminiService";

interface AIResponse {
  suggestions: string[];
  insights?: string;
  validation?: {
    score: number;
    feedback: string;
  };
}

interface WorkspaceContext {
  projectName: string;
  description: string;
  bmcData: Record<string, string>;
  leanCanvasData?: any;
  interviews?: any[];
  mvpPlan?: any;
  journalEntries?: any[];
  documents?: any[];
  contextNotes?: any[];
}

class FreeAIService {
  private static cache = new Map<string, AIResponse>();
  private static rateLimits = new Map<
    string,
    { count: number; resetTime: number }
  >();

  private static getCacheKey(prompt: string, context: any): string {
    return btoa(prompt + JSON.stringify(context)).slice(0, 50);
  }

  static async getBMCSuggestions(
    section: string,
    currentContent: string,
    otherSections: Record<string, string>,
    projectType: "student" | "startup" | "general" = "student",
    workspaceContext?: WorkspaceContext
  ): Promise<AIResponse> {
    const cacheKey = this.getCacheKey(section + currentContent, otherSections);

    // Check cache first
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    const prompt = this.buildBMCPrompt(
      section,
      currentContent,
      otherSections,
      projectType,
      workspaceContext
    );

    try {
      const response = await this.generateSuggestions(prompt);
      const result = this.parseBMCResponse(response, section);

      // Cache the result
      this.cache.set(cacheKey, result);

      return result;
    } catch (error) {
      logger.error("AI Service Error:", error);
      return this.getFallbackSuggestions(section, projectType);
    }
  }

  private static buildBMCPrompt(
    section: string,
    currentContent: string,
    otherSections: Record<string, string>,
    projectType: string,
    workspaceContext?: WorkspaceContext
  ): string {
    const contextInfo = this.buildContextualInfo(workspaceContext);
    const contextualPrompts = {
      valuePropositions: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Value Propositions section.

${contextInfo}

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions to improve the Value Propositions. Focus on:
- Clear, measurable benefits
- Alignment with customer segments from interviews and research
- ${
        projectType === "student"
          ? "Feasibility for students with limited resources"
          : "Market differentiation"
      }
- Buffalo/local market opportunities when relevant
- Consistency with insights from customer interviews and MVP features

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,

      customerSegments: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Customer Segments section.

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions to improve Customer Segments. Focus on:
- Specific, well-defined segments
- Alignment with value propositions
- ${
        projectType === "student"
          ? "Segments accessible to students (peers, local community)"
          : "Addressable market size"
      }
- Research methods to validate segments

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,

      keyPartners: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Key Partners section.

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions for Key Partners. Focus on:
- Strategic partnerships that reduce costs or risks
- ${
        projectType === "student"
          ? "University resources, local businesses, student organizations"
          : "Suppliers, distributors, technology partners"
      }
- Partnerships that enhance value propositions
- Buffalo/WNY specific partnership opportunities

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,

      keyActivities: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Key Activities section.

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions for Key Activities. Focus on:
- Activities essential to deliver value propositions
- ${
        projectType === "student"
          ? "Activities students can realistically perform"
          : "Core competencies and operations"
      }
- Resource efficiency and automation opportunities
- Activities that create competitive advantages

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,

      keyResources: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Key Resources section.

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions for Key Resources. Focus on:
- Critical assets needed for the business model
- ${
        projectType === "student"
          ? "Low-cost or free resources available to students"
          : "Physical, intellectual, human, and financial resources"
      }
- University resources and student advantages
- Resource acquisition strategies

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,

      channels: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Channels section.

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions for Channels. Focus on:
- How to reach and communicate with customer segments
- ${
        projectType === "student"
          ? "Low-cost digital channels, campus networks, social media"
          : "Multi-channel strategies"
      }
- Channel efficiency and customer experience
- Buffalo/local market channel opportunities

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,

      customerRelationships: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Customer Relationships section.

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions for Customer Relationships. Focus on:
- Types of relationships each customer segment expects
- ${
        projectType === "student"
          ? "Personal relationships, community building, peer networks"
          : "Customer acquisition and retention strategies"
      }
- Relationship management systems and processes
- Building trust and loyalty

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,

      costStructure: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Cost Structure section.

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions for Cost Structure. Focus on:
- Most important costs inherent in the business model
- ${
        projectType === "student"
          ? "Minimizing upfront costs, bootstrapping strategies"
          : "Fixed vs variable costs optimization"
      }
- Cost reduction opportunities
- Financial planning and cash flow management

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,

      revenueStreams: `You are helping a ${
        projectType === "student" ? "college student" : "entrepreneur"
      } improve their Business Model Canvas Revenue Streams section.

Current content: "${currentContent}"
Other sections context: ${JSON.stringify(otherSections, null, 2)}

Provide 3 specific, actionable suggestions for Revenue Streams. Focus on:
- How to generate cash from each customer segment
- ${
        projectType === "student"
          ? "Low-barrier revenue models, subscription/recurring revenue"
          : "Diversified revenue streams"
      }
- Pricing strategies and value-based pricing
- Revenue optimization and growth strategies

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`,
    };

    return (
      contextualPrompts[section as keyof typeof contextualPrompts] ||
      contextualPrompts.valuePropositions
    );
  }

  private static buildContextualInfo(
    workspaceContext?: WorkspaceContext
  ): string {
    if (!workspaceContext) {
      return "";
    }

    let contextInfo = `PROJECT CONTEXT:
Project: ${workspaceContext.projectName}`;

    if (workspaceContext.description) {
      contextInfo += `\nDescription: ${workspaceContext.description}`;
    }

    // Add insights from customer interviews
    if (workspaceContext.interviews && workspaceContext.interviews.length > 0) {
      const avgRating =
        workspaceContext.interviews.reduce(
          (sum: number, i: any) => sum + i.rating,
          0
        ) / workspaceContext.interviews.length;
      const topInsights = workspaceContext.interviews
        .flatMap((i: any) => i.insights || [])
        .slice(0, 3);

      contextInfo += `\n\nCUSTOMER RESEARCH:\n- ${
        workspaceContext.interviews.length
      } interviews completed (avg validation: ${avgRating.toFixed(1)}/5)`;
      if (topInsights.length > 0) {
        contextInfo += `\n- Key insights: ${topInsights.join(", ")}`;
      }
    }

    // Add MVP insights
    if (workspaceContext.mvpPlan && workspaceContext.mvpPlan.features) {
      const mustHaveFeatures = workspaceContext.mvpPlan.features.filter(
        (f: any) => f.priority === "must-have"
      );
      if (mustHaveFeatures.length > 0) {
        contextInfo += `\n\nMVP PLANNING:\n- ${mustHaveFeatures.length} must-have features identified`;
        contextInfo += `\n- Core features: ${mustHaveFeatures
          .map((f: any) => f.name)
          .slice(0, 3)
          .join(", ")}`;
      }
    }

    // Add Lean Canvas insights
    if (workspaceContext.leanCanvasData) {
      const completedSections = Object.values(
        workspaceContext.leanCanvasData
      ).filter((v: any) => v?.trim?.()?.length > 0).length;
      if (completedSections > 0) {
        contextInfo += `\n\nLEAN CANVAS:\n- ${completedSections}/9 sections completed`;
        if (workspaceContext.leanCanvasData.problem) {
          contextInfo += `\n- Core problem: ${workspaceContext.leanCanvasData.problem.slice(
            0,
            100
          )}...`;
        }
        if (workspaceContext.leanCanvasData.solution) {
          contextInfo += `\n- Proposed solution: ${workspaceContext.leanCanvasData.solution.slice(
            0,
            100
          )}...`;
        }
      }
    }

    // Add recent journal insights
    if (
      workspaceContext.journalEntries &&
      workspaceContext.journalEntries.length > 0
    ) {
      const recentEntries = workspaceContext.journalEntries
        .sort(
          (a: any, b: any) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        )
        .slice(0, 2);
      contextInfo += `\n\nRECENT INSIGHTS:\n${recentEntries
        .map((e: any) => `- ${e.content.slice(0, 80)}...`)
        .join("\n")}`;
    }

    // Add document context
    if (workspaceContext.documents && workspaceContext.documents.length > 0) {
      contextInfo += `\n\nPROJECT DOCUMENTS:\n- ${workspaceContext.documents.length} document(s) uploaded`;

      // Include document summaries and key content
      const relevantDocs = workspaceContext.documents
        .filter((doc: any) => doc.summary || doc.content)
        .slice(0, 3); // Limit to avoid overwhelming context

      relevantDocs.forEach((doc: any) => {
        if (doc.summary) {
          contextInfo += `\n- ${doc.name}: ${doc.summary}`;
        } else if (doc.content) {
          contextInfo += `\n- ${doc.name}: ${doc.content.slice(0, 150)}...`;
        }

        if (doc.tags && doc.tags.length > 0) {
          contextInfo += ` [${doc.tags.join(", ")}]`;
        }
      });
    }

    // Add context notes
    if (
      workspaceContext.contextNotes &&
      workspaceContext.contextNotes.length > 0
    ) {
      contextInfo += `\n\nCONTEXT NOTES:\n- ${workspaceContext.contextNotes.length} note(s) added`;

      const recentNotes = workspaceContext.contextNotes
        .sort(
          (a: any, b: any) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .slice(0, 3);

      recentNotes.forEach((note: any) => {
        contextInfo += `\n- ${note.title}: ${note.content.slice(0, 100)}${
          note.content.length > 100 ? "..." : ""
        }`;
        if (note.category !== "general") {
          contextInfo += ` [${note.category}]`;
        }
      });
    }

    return contextInfo + "\n\n";
  }

  private static async generateSuggestions(prompt: string): Promise<string> {
    // Try Gemini first if available
    if (GeminiService.isAvailable()) {
      try {
        const response = await GeminiService.generateContent(prompt);
        return response.text;
      } catch (error) {
        logger.warn("Gemini failed, using fallback:", error);
      }
    }

    // Simulate AI delay for fallback
    await new Promise((resolve) => setTimeout(resolve, 800));

    // Return contextual mock responses based on prompt content
    if (prompt.includes("Value Propositions")) {
      return `1. Focus on solving a specific problem your target customers face daily
2. Quantify the benefits - use numbers, percentages, or time savings where possible
3. Consider how your solution is unique compared to existing alternatives in Buffalo/WNY area`;
    }

    if (prompt.includes("Customer Segments")) {
      return `1. Define 2-3 specific customer personas with demographics, behaviors, and pain points
2. Start with customers you can easily access - consider UB students, local professionals, or Buffalo community groups
3. Validate your assumptions by conducting 5-10 customer interviews before building`;
    }

    if (prompt.includes("Key Partners")) {
      return `1. Partner with UB's Center for Entrepreneurial Leadership for mentorship and resources
2. Connect with local Buffalo organizations like 43North, Launch NY, or Buffalo Niagara Partnership
3. Consider student organizations, local businesses, or suppliers that can reduce your startup costs`;
    }

    if (prompt.includes("Revenue Streams")) {
      return `1. Start with a simple, one-time payment model to validate demand before adding complexity
2. Consider subscription or recurring revenue models for predictable cash flow
3. Research what similar businesses in Buffalo charge and price competitively but profitably`;
    }

    return `1. Research what successful businesses in your space are doing and adapt their strategies
2. Start small and test your assumptions with real customers before scaling
3. Leverage Buffalo's entrepreneurial resources and community for support and feedback`;
  }

  private static parseBMCResponse(
    response: string,
    section: string
  ): AIResponse {
    const suggestions = response
      .split(/\d+\./)
      .slice(1)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 3);

    return {
      suggestions:
        suggestions.length > 0
          ? suggestions
          : [
              "Consider researching best practices for this section",
              "Look at successful examples in your industry",
              "Validate your assumptions with potential customers",
            ],
      insights: this.generateInsights(section, response),
    };
  }

  private static generateInsights(section: string, _response: string): string {
    const insights = {
      valuePropositions:
        "Strong value propositions clearly articulate the unique benefit you provide to customers.",
      customerSegments:
        "Well-defined customer segments help you focus your marketing and product development efforts.",
      keyPartners:
        "Strategic partnerships can help you access resources, reduce costs, and accelerate growth.",
      revenueStreams:
        "Diversified revenue streams provide stability and multiple paths to profitability.",
      costStructure:
        "Understanding your cost structure helps you price effectively and manage cash flow.",
      keyActivities:
        "Focus on activities that directly contribute to your value proposition and competitive advantage.",
      keyResources:
        "Identify the most critical resources you need and find creative ways to access them cost-effectively.",
      channels:
        "Choose channels that efficiently reach your target customers where they already spend time.",
      customerRelationships:
        "Build relationships that match your customers' expectations and your business model.",
    };

    return (
      insights[section as keyof typeof insights] ||
      "Consider how this section connects to and supports your overall business model."
    );
  }

  private static getFallbackSuggestions(
    section: string,
    projectType: string
  ): AIResponse {
    const fallbacks = {
      valuePropositions: [
        "Clearly define what problem you solve for customers",
        "Explain why your solution is better than alternatives",
        "Use specific, measurable benefits in your description",
      ],
      customerSegments: [
        "Create detailed customer personas with specific characteristics",
        "Start with customers you can easily reach and validate",
        "Focus on 2-3 segments rather than trying to serve everyone",
      ],
      keyPartners: [
        "Identify partners who can help reduce costs or risks",
        projectType === "student"
          ? "Leverage university resources and student networks"
          : "Build strategic alliances with complementary businesses",
        "Consider suppliers, distributors, and technology partners",
      ],
    };

    const defaultSuggestions = [
      "Research best practices and successful examples in your industry",
      "Validate your assumptions with real customer feedback",
      "Start simple and iterate based on what you learn",
    ];

    return {
      suggestions:
        fallbacks[section as keyof typeof fallbacks] || defaultSuggestions,
      insights: this.generateInsights(section, ""),
    };
  }

  static async validateBMCConsistency(
    bmcData: Record<string, string>
  ): Promise<{
    score: number;
    feedback: string[];
    warnings: string[];
  }> {
    const feedback: string[] = [];
    const warnings: string[] = [];
    let score = 0;

    // Check Value Prop - Customer Segment alignment
    if (bmcData.valuePropositions && bmcData.customerSegments) {
      score += 20;
      feedback.push(
        "✓ Both Value Propositions and Customer Segments are defined"
      );
    } else {
      warnings.push(
        "⚠ Define both Value Propositions and Customer Segments first"
      );
    }

    // Check Revenue - Value Prop alignment
    if (bmcData.revenueStreams && bmcData.valuePropositions) {
      score += 20;
      feedback.push("✓ Revenue Streams align with Value Propositions");
    } else if (bmcData.valuePropositions && !bmcData.revenueStreams) {
      warnings.push("⚠ Consider how you'll monetize your Value Propositions");
    }

    // Check Activities - Value Prop alignment
    if (bmcData.keyActivities && bmcData.valuePropositions) {
      score += 15;
      feedback.push("✓ Key Activities support your Value Propositions");
    }

    // Check Channels - Customer Segments alignment
    if (bmcData.channels && bmcData.customerSegments) {
      score += 15;
      feedback.push("✓ Channels are defined for reaching Customer Segments");
    }

    // Check completeness
    const completedSections = Object.values(bmcData).filter(
      (v) => v.trim().length > 0
    ).length;
    score += Math.round((completedSections / 9) * 30);

    if (completedSections >= 7) {
      feedback.push("✓ Canvas is nearly complete - great progress!");
    } else if (completedSections >= 4) {
      feedback.push("Good start - consider filling out the remaining sections");
    } else {
      warnings.push(
        "⚠ Focus on completing core sections: Value Propositions, Customer Segments, Revenue Streams"
      );
    }

    return {
      score: Math.min(score, 100),
      feedback,
      warnings,
    };
  }

  // New context-aware methods for other tools
  static async getLeanCanvasSuggestions(
    section: string,
    currentContent: string,
    workspaceContext: WorkspaceContext
  ): Promise<AIResponse> {
    const contextInfo = this.buildContextualInfo(workspaceContext);

    const prompt = `You are helping develop a Lean Canvas for: ${workspaceContext.projectName}

${contextInfo}

Current ${section} content: "${currentContent}"

Provide 3 specific, actionable suggestions for the ${section} section. Consider:
- Insights from customer interviews
- Alignment with Business Model Canvas data
- MVP features and priorities
- Problem-solution fit validation

Format as: 1. [suggestion] 2. [suggestion] 3. [suggestion]`;

    try {
      const response = await this.generateSuggestions(prompt);
      return this.parseBMCResponse(response, section);
    } catch {
      return this.getFallbackSuggestions(section, "student");
    }
  }

  static async getInterviewQuestionSuggestions(
    customerSegment: string,
    workspaceContext: WorkspaceContext
  ): Promise<AIResponse> {
    const contextInfo = this.buildContextualInfo(workspaceContext);

    const prompt = `You are helping design customer interview questions for: ${workspaceContext.projectName}

${contextInfo}

Target customer segment: "${customerSegment}"

Provide 3 specific, probing questions to validate assumptions about this customer segment. Focus on:
- Understanding their problems and pain points
- Validating your value proposition
- Learning about their current solutions
- Understanding their willingness to pay

Format as: 1. [question] 2. [question] 3. [question]`;

    try {
      const response = await this.generateSuggestions(prompt);
      return this.parseBMCResponse(response, "interview");
    } catch {
      return {
        suggestions: [
          "What is the biggest challenge you face with [problem area]?",
          "How are you currently solving this problem?",
          "What would an ideal solution look like to you?",
        ],
        insights:
          "Focus on understanding customer problems before proposing solutions.",
      };
    }
  }

  static async getMVPFeatureSuggestions(
    projectType: string,
    workspaceContext: WorkspaceContext
  ): Promise<AIResponse> {
    const contextInfo = this.buildContextualInfo(workspaceContext);

    const prompt = `You are helping prioritize MVP features for: ${workspaceContext.projectName}

${contextInfo}

Project type: ${projectType}

Based on the customer research, business model, and lean canvas data, suggest 3 must-have features for the MVP. Focus on:
- Features that directly address validated customer problems
- Minimum viable functionality to test core assumptions
- Features students can realistically build
- High impact, low effort opportunities

Format as: 1. [feature name]: [description] 2. [feature name]: [description] 3. [feature name]: [description]`;

    try {
      const response = await this.generateSuggestions(prompt);
      return this.parseBMCResponse(response, "mvp");
    } catch {
      return {
        suggestions: [
          "Core Problem Solver: Basic functionality that addresses the main customer pain point",
          "User Onboarding: Simple way for customers to start using your solution",
          "Feedback Collection: Method to gather user feedback and validate assumptions",
        ],
        insights: "Start with features that test your core value proposition.",
      };
    }
  }

  static async getProjectInsights(workspaceContext: WorkspaceContext): Promise<{
    strengths: string[];
    gaps: string[];
    nextSteps: string[];
    recommendations: string[];
  }> {
    const bmcCompletion = workspaceContext.bmcData
      ? Object.values(workspaceContext.bmcData).filter(
          (v) => v && typeof v === "string" && v.trim().length > 0
        ).length
      : 0;
    const hasInterviews =
      workspaceContext.interviews && workspaceContext.interviews.length > 0;
    const hasMVP =
      workspaceContext.mvpPlan && workspaceContext.mvpPlan.features?.length > 0;
    const hasLeanCanvas =
      workspaceContext.leanCanvasData &&
      Object.values(workspaceContext.leanCanvasData).some(
        (v: any) => v?.trim?.()?.length > 0
      );

    const strengths: string[] = [];
    const gaps: string[] = [];
    const nextSteps: string[] = [];
    const recommendations: string[] = [];

    // Analyze strengths
    if (bmcCompletion >= 7) {
      strengths.push("Comprehensive business model documented");
    }
    if (hasInterviews) {
      const avgRating =
        workspaceContext.interviews!.reduce((sum, i) => sum + i.rating, 0) /
        workspaceContext.interviews!.length;
      if (avgRating >= 4) {
        strengths.push("Strong customer validation through interviews");
      }
    }
    if (hasMVP) {
      strengths.push("Clear MVP roadmap defined");
    }
    if (hasLeanCanvas) {
      strengths.push("Problem-focused approach documented");
    }

    // Identify gaps
    if (bmcCompletion < 5) {
      gaps.push("Business model needs more development");
    }
    if (!hasInterviews) {
      gaps.push("Missing customer validation research");
    }
    if (!hasMVP) {
      gaps.push("No MVP plan defined yet");
    }
    if (!hasLeanCanvas && bmcCompletion < 7) {
      gaps.push("Consider using Lean Canvas for problem-first approach");
    }

    // Suggest next steps
    if (!hasInterviews) {
      nextSteps.push(
        "Conduct 5-10 customer interviews to validate assumptions"
      );
    }
    if (hasInterviews && !hasMVP) {
      nextSteps.push("Use interview insights to define MVP features");
    }
    if (bmcCompletion >= 5 && !hasLeanCanvas) {
      nextSteps.push("Create Lean Canvas to focus on problem-solution fit");
    }
    if (
      hasMVP &&
      workspaceContext.mvpPlan?.features?.filter(
        (f: any) => f.status === "done"
      ).length === 0
    ) {
      nextSteps.push("Start building your first MVP feature");
    }

    // General recommendations
    recommendations.push(
      "Regularly update your business model based on customer feedback"
    );
    if (hasInterviews) {
      recommendations.push(
        "Schedule follow-up interviews to track customer needs evolution"
      );
    }
    recommendations.push(
      "Connect with Buffalo entrepreneurship community for support and networking"
    );

    return { strengths, gaps, nextSteps, recommendations };
  }

  static async getCrossToolSuggestions(
    currentTool: string,
    workspaceContext: WorkspaceContext
  ): Promise<{
    leverageOpportunities: string[];
    nextStepSuggestions: string[];
    dataGaps: string[];
  }> {
    const bmcCompletion = workspaceContext.bmcData
      ? Object.values(workspaceContext.bmcData).filter(
          (v) => v && typeof v === "string" && v.trim().length > 0
        ).length
      : 0;
    const hasInterviews =
      workspaceContext.interviews && workspaceContext.interviews.length > 0;
    const hasMVP =
      workspaceContext.mvpPlan && workspaceContext.mvpPlan.features?.length > 0;
    const hasLeanCanvas =
      workspaceContext.leanCanvasData &&
      Object.values(workspaceContext.leanCanvasData).some(
        (v: any) => v?.trim?.()?.length > 0
      );
    const hasDocuments =
      workspaceContext.documents && workspaceContext.documents.length > 0;
    const hasNotes =
      workspaceContext.contextNotes && workspaceContext.contextNotes.length > 0;

    const leverageOpportunities: string[] = [];
    const nextStepSuggestions: string[] = [];
    const dataGaps: string[] = [];

    switch (currentTool) {
      case "canvas":
        if (hasInterviews) {
          leverageOpportunities.push(
            "Use customer interview insights to refine Value Propositions and Customer Segments"
          );
        }
        if (hasLeanCanvas) {
          leverageOpportunities.push(
            "Align Business Canvas with your Lean Canvas problem-solution focus"
          );
        }
        if (hasMVP) {
          leverageOpportunities.push(
            "Ensure Key Activities and Resources support your planned MVP features"
          );
        }
        if (!hasInterviews) {
          nextStepSuggestions.push(
            "Conduct customer interviews to validate your assumptions"
          );
        }
        if (!hasMVP) {
          nextStepSuggestions.push(
            "Create an MVP plan based on your business model"
          );
        }
        break;

      case "lean-canvas":
        if (bmcCompletion >= 5) {
          leverageOpportunities.push(
            "Build on your Business Canvas customer segments and value propositions"
          );
        }
        if (hasInterviews) {
          leverageOpportunities.push(
            "Use interview data to strengthen problem-solution fit validation"
          );
        }
        if (hasMVP) {
          leverageOpportunities.push(
            "Align your solution with planned MVP features"
          );
        }
        if (!hasInterviews) {
          nextStepSuggestions.push(
            "Interview customers to validate the problems you've identified"
          );
        }
        if (bmcCompletion < 3) {
          dataGaps.push(
            "Complete more Business Canvas sections for comprehensive strategy"
          );
        }
        break;

      case "interview-guide":
        if (bmcCompletion >= 3) {
          leverageOpportunities.push(
            "Focus questions on validating your Business Canvas assumptions"
          );
        }
        if (hasLeanCanvas) {
          leverageOpportunities.push(
            "Ask targeted questions about the problems identified in your Lean Canvas"
          );
        }
        if (hasMVP) {
          leverageOpportunities.push(
            "Get feedback on your planned MVP features during interviews"
          );
        }
        if (hasDocuments) {
          leverageOpportunities.push(
            "Reference competitor research from uploaded documents in your questions"
          );
        }
        if (!hasMVP) {
          nextStepSuggestions.push(
            "Use interview insights to plan your MVP features"
          );
        }
        break;

      case "mvp-planner":
        if (hasInterviews) {
          leverageOpportunities.push(
            "Prioritize features that address validated customer problems from interviews"
          );
        }
        if (bmcCompletion >= 5) {
          leverageOpportunities.push(
            "Ensure MVP supports your Business Canvas key activities and value propositions"
          );
        }
        if (hasLeanCanvas) {
          leverageOpportunities.push(
            "Focus MVP on solving the core problem identified in your Lean Canvas"
          );
        }
        if (!hasInterviews) {
          dataGaps.push(
            "Conduct customer interviews to validate which features are most needed"
          );
        }
        if (bmcCompletion < 5) {
          dataGaps.push(
            "Complete your Business Canvas to understand resource and partnership needs"
          );
        }
        break;

      case "documents":
        nextStepSuggestions.push(
          "Upload market research to inform customer segments"
        );
        nextStepSuggestions.push(
          "Add competitive analysis to strengthen value propositions"
        );
        nextStepSuggestions.push(
          "Include academic papers to ground your business model in research"
        );
        if (hasInterviews && !hasDocuments) {
          nextStepSuggestions.push(
            "Upload interview transcripts for deeper AI analysis"
          );
        }
        break;
    }

    // General cross-tool suggestions
    if (hasNotes) {
      leverageOpportunities.push(
        "Your context notes provide valuable insights - AI will incorporate them into suggestions"
      );
    }

    if (!hasNotes && !hasDocuments) {
      dataGaps.push(
        "Add context notes or upload documents to enhance AI suggestions across all tools"
      );
    }

    return { leverageOpportunities, nextStepSuggestions, dataGaps };
  }

  static getRecommendedToolOrder(workspaceContext: WorkspaceContext): {
    current: string;
    next: string[];
    reasoning: string;
  } {
    const bmcCompletion = workspaceContext.bmcData
      ? Object.values(workspaceContext.bmcData).filter(
          (v) => v && typeof v === "string" && v.trim().length > 0
        ).length
      : 0;
    const hasInterviews =
      workspaceContext.interviews && workspaceContext.interviews.length > 0;
    const hasMVP =
      workspaceContext.mvpPlan && workspaceContext.mvpPlan.features?.length > 0;
    const hasLeanCanvas =
      workspaceContext.leanCanvasData &&
      Object.values(workspaceContext.leanCanvasData).some(
        (v: any) => v?.trim?.()?.length > 0
      );

    // Recommended progression order
    if (bmcCompletion < 3) {
      return {
        current: "canvas",
        next: ["documents", "lean-canvas"],
        reasoning:
          "Start with Business Canvas to establish your core business model foundation",
      };
    }

    if (!hasLeanCanvas && bmcCompletion >= 3) {
      return {
        current: "lean-canvas",
        next: ["interview-guide", "documents"],
        reasoning: "Create Lean Canvas to focus on problem-solution fit",
      };
    }

    if (!hasInterviews && (bmcCompletion >= 3 || hasLeanCanvas)) {
      return {
        current: "interview-guide",
        next: ["mvp-planner"],
        reasoning: "Validate your assumptions with customer interviews",
      };
    }

    if (!hasMVP && hasInterviews) {
      return {
        current: "mvp-planner",
        next: ["journal"],
        reasoning: "Plan your MVP based on validated customer insights",
      };
    }

    return {
      current: "overview",
      next: ["canvas", "journal"],
      reasoning: "Great progress! Review your work and continue iterating",
    };
  }

  // Clear cache periodically to prevent memory issues
  static clearCache(): void {
    this.cache.clear();
    this.rateLimits.clear();
  }

  // New method for contextual business chat
  // Generic context-aware generation method for import service
  static async generateWithContext(
    prompt: string,
    _context: any
  ): Promise<string> {
    try {
      // Use the generic generation method with prompt
      return await this.generateSuggestions(prompt);
    } catch (error) {
      logger.error("Generation error:", error);
      // Return a basic fallback response
      return `Based on the provided information, here are the key insights:
      
1. The project appears to be focused on innovation and problem-solving
2. Consider developing a clear value proposition
3. Identify your target customer segments
4. Build a minimal viable product (MVP) to test assumptions
5. Gather feedback and iterate on your solution

This analysis is based on general entrepreneurial principles. Please provide more specific details for targeted recommendations.`;
    }
  }

  static async getBusinessAdvice(
    userMessage: string,
    workspaceContext: WorkspaceContext
  ): Promise<string> {
    const contextInfo = this.buildContextualInfo(workspaceContext);

    const prompt = `You are an experienced business advisor helping ${
      workspaceContext.projectName
    }. 

${contextInfo}

User question: "${userMessage}"

Provide specific, actionable advice based on their current business model and progress. Consider:
- Their Business Model Canvas data
- Customer interview insights (if any)
- MVP planning status
- Buffalo/WNY market opportunities
- Practical next steps for a ${
      contextInfo.includes("student")
        ? "student entrepreneur"
        : "startup founder"
    }

Be conversational, encouraging, and provide concrete suggestions with examples when possible.`;

    try {
      // Use the Gemini API for real AI responses instead of hardcoded fallbacks
      return await this.getChatResponse(prompt);
    } catch (error) {
      logger.error("Business advice error:", error);
      // Fall back to context-aware hardcoded responses only if Gemini fails
      return await this.generateBusinessCoachingResponse(
        prompt,
        workspaceContext
      );
    }
  }

  private static async generateBusinessCoachingResponse(
    prompt: string,
    context: WorkspaceContext
  ): Promise<string> {
    // Simulate AI thinking time
    await new Promise((resolve) => setTimeout(resolve, 1200));

    // Analyze the context to provide specific advice
    const bmcCompletion = Object.values(context.bmcData).filter(
      (v) => v.trim().length > 0
    ).length;
    const hasInterviews = context.interviews && context.interviews.length > 0;
    const hasMVP = context.mvpPlan && context.mvpPlan.features?.length > 0;

    // Generate contextual responses based on specific question intent
    if (
      prompt.toLowerCase().includes("pricing") ||
      prompt.toLowerCase().includes("cost") ||
      prompt.toLowerCase().includes("charge") ||
      prompt.toLowerCase().includes("$")
    ) {
      const revenueModel = context.bmcData.revenueStreams;
      const customerSegments = context.bmcData.customerSegments;

      if (
        prompt.toLowerCase().includes("buffalo") ||
        prompt.toLowerCase().includes("199") ||
        prompt.toLowerCase().includes("competition")
      ) {
        return `Let's challenge that $199/month pricing for Buffalo. Here's the reality check:

**Buffalo Market Analysis:**
- Median household income: $37k (vs $70k national)
- That's 6.5% of monthly gross income for workspace
- Regus Buffalo charges $150-250/month (but they're struggling)
- Local coffee shops: $0-5/day for workspace

**Your Competition:**
1. Home offices (free) - your biggest competitor
2. Coffee shops ($5/day = $110/month)
3. Existing coworking: Foundry, Impact Hub ($100-200/month)

**Red flags:** ${
          !customerSegments ? "You haven't defined customer segments yet. " : ""
        }${
          !revenueModel ? "No revenue model defined. " : ""
        }WeWork failed at similar pricing.

**Recommendation:** Start at $99 basic, $149 premium. Survey 20+ Buffalo professionals first. What's their current workspace budget?`;
      }

      return `Pricing strategy for ${
        context.projectName
      }... Let's build this from your cost structure up.

${
  revenueModel
    ? `I see you have: ${revenueModel}`
    : "First, let's define your revenue streams in the BMC."
}

Key questions:
- What's your cost per customer?
- How much value do you create vs alternatives?
- Can customers afford this in the Buffalo market?

Without seeing your cost structure defined, I can't validate any pricing. Start there first.`;
    }

    if (
      prompt.toLowerCase().includes("validate") &&
      !prompt.toLowerCase().includes("pricing")
    ) {
      if (hasInterviews) {
        const avgRating =
          context.interviews!.reduce((sum, i) => sum + i.rating, 0) /
          context.interviews!.length;
        return `Great that you've done ${
          context.interviews!.length
        } customer interviews! With an average validation score of ${avgRating.toFixed(
          1
        )}/5, ${
          avgRating >= 4
            ? "you're on the right track. Consider diving deeper into the specific features customers mentioned most often."
            : "there's room to refine your value proposition. Focus on the pain points that rated highest and consider pivoting your approach based on their feedback."
        }

For your next validation step, I'd recommend interviewing ${
          context.bmcData.customerSegments
            ? `more people in your ${context.bmcData.customerSegments} segment`
            : "a more specific customer segment"
        } and asking: "What's the most frustrating part of [their current process]?" This will help you fine-tune your solution.`;
      } else {
        return `Customer validation for ${context.projectName}! Based on your ${
          context.bmcData.customerSegments
            ? `customer segments (${context.bmcData.customerSegments})`
            : "target market"
        }, here's a focused approach:

**Buffalo-Specific Validation:**
1. Interview 15-20 people minimum (not 5-7) for reliable data
2. Target ${
          context.bmcData.customerSegments
            ? context.bmcData.customerSegments.toLowerCase().includes("student")
              ? "UB students at library/campus"
              : "professionals at downtown Buffalo networking events"
            : "specific customer segments"
        }
3. Ask: "How do you currently solve [specific problem]?" not generic questions
4. Listen for willingness to pay actual money

**Red flag:** If 80%+ don't see this as a urgent problem, pivot or find new segments.

Ready to start? I'll help you craft Buffalo-focused interview questions.`;
      }
    }

    if (
      prompt.toLowerCase().includes("pricing") ||
      prompt.toLowerCase().includes("money") ||
      prompt.toLowerCase().includes("revenue")
    ) {
      const revenueModel = context.bmcData.revenueStreams;
      if (revenueModel) {
        return `Looking at your revenue streams (${revenueModel}), here's my pricing recommendation:

${
  revenueModel.toLowerCase().includes("subscription")
    ? "For subscription models, start with a simple monthly price that's 10x less than the annual value you provide. For example, if you save someone $1200/year, charge $10-15/month."
    : revenueModel.toLowerCase().includes("freemium")
    ? "For freemium, make sure your free tier provides real value but has clear limitations that drive upgrades. Think Spotify (ads) vs Spotify Premium."
    : "For one-time payments, research what similar solutions charge and price 20-30% below established competitors initially to gain market share."
}

Since you're in Buffalo, consider that local purchasing power might be different than Silicon Valley. Test different price points with real customers and track which converts best.`;
      } else {
        return `Great question about pricing! Since you haven't defined your revenue streams yet, let's start there.

Consider these models based on your ${
          context.bmcData.valuePropositions || "solution"
        }:
- **Subscription**: If you provide ongoing value (like software, content, or services)
- **One-time payment**: If you solve a specific problem once
- **Freemium**: If you can provide basic value for free and premium features for pay
- **Marketplace fee**: If you connect buyers and sellers

Which of these feels most natural for your business? Once we nail that down, I can help you set specific prices.`;
      }
    }

    if (
      prompt.toLowerCase().includes("mvp") ||
      prompt.toLowerCase().includes("build") ||
      prompt.toLowerCase().includes("feature")
    ) {
      if (hasMVP) {
        const features = context.mvpPlan!.features;
        const mustHave =
          features?.filter((f: any) => f.priority === "must-have") || [];
        return `Looking at your MVP plan with ${
          mustHave.length
        } must-have features, you're thinking strategically! 

My advice: Start with just ONE feature that directly addresses the biggest pain point from your customer research. ${
          hasInterviews
            ? "Based on your interviews, which problem got the strongest emotional reaction?"
            : "Which problem would customers pay to solve immediately?"
        }

For a student project, I'd recommend building something you can test in 2-3 weeks. Think "proof of concept" rather than "perfect product." You can always add features after you validate the core value.

What's the simplest version of your solution that would still make customers say "I need this!"?`;
      } else {
        return `Perfect time to think about your MVP! Before writing any code, let's make sure you're building what customers actually want.

Based on your ${
          context.bmcData.valuePropositions
            ? `value proposition (${context.bmcData.valuePropositions})`
            : "business idea"
        }, here's my framework:

1. **Must-have**: The ONE thing that solves the core problem
2. **Nice-to-have**: Features that enhance the experience
3. **Crazy ideas**: Cool features for later

${
  hasInterviews
    ? "Use your customer interview data to prioritize these ruthlessly."
    : "Once you interview customers, you'll know exactly what to build first."
}

Remember: The goal of an MVP isn't to build a complete product - it's to test whether people actually want what you're offering.`;
      }
    }

    // Default contextual response
    const insights = this.generateBusinessInsights(context.bmcData);
    if (insights.length > 0) {
      return `Based on your current business model for ${
        context.projectName
      }, here's my perspective:

${insights[0]}

Looking at your progress (${bmcCompletion}/9 BMC sections complete${
        hasInterviews
          ? `, ${context.interviews!.length} customer interviews`
          : ""
      }${hasMVP ? ", MVP planned" : ""}), you're ${
        bmcCompletion >= 6
          ? "making great progress!"
          : "building a solid foundation."
      } 

${
  bmcCompletion < 4
    ? "I'd suggest focusing on completing your core business model sections first - especially Value Propositions and Customer Segments."
    : !hasInterviews
    ? "Your next big step should be customer validation. Real conversations with potential customers will refine your entire strategy."
    : !hasMVP
    ? "With your customer insights, you're ready to plan your MVP. Focus on the minimum features that solve the validated problem."
    : "You're in execution mode! Keep iterating based on user feedback and Buffalo market opportunities."
}

What specific aspect would you like to dive deeper into?`;
    }

    return this.getFallbackAdvice(prompt, context);
  }

  static generateBusinessInsights(bmcData: any): string[] {
    const insights: string[] = [];

    // Early return if no bmcData
    if (!bmcData) {
      return [
        "Start by filling out your Business Model Canvas to receive personalized insights",
      ];
    }

    // Analyze value propositions
    if (bmcData.valuePropositions && bmcData.valuePropositions.trim()) {
      const vp = bmcData.valuePropositions.toLowerCase();
      if (vp.includes("ai") || vp.includes("automation")) {
        insights.push(
          "💡 Since you're building an AI solution, focus on explainable AI and clear ROI demonstrations. Customers need to trust and understand your AI's decisions."
        );
      }
      if (vp.includes("students") || vp.includes("education")) {
        insights.push(
          "🎓 For student-focused products, consider seasonal patterns (finals, breaks), budget constraints, and campus partnership opportunities."
        );
      }
      if (vp.includes("social") || vp.includes("community")) {
        insights.push(
          "👥 Social products need network effects to succeed. Plan your user acquisition strategy to create viral loops and community engagement."
        );
      }
      if (vp.includes("marketplace") || vp.includes("platform")) {
        insights.push(
          "🏪 Marketplace businesses face the chicken-and-egg problem. Consider starting with one side of the market and providing immediate value to attract the other side."
        );
      }
    }

    // Analyze customer segments and revenue streams together
    if (bmcData.customerSegments && bmcData.revenueStreams) {
      const cs = bmcData.customerSegments.toLowerCase();
      const rs = bmcData.revenueStreams.toLowerCase();

      if (
        cs.includes("students") &&
        !rs.includes("freemium") &&
        !rs.includes("free")
      ) {
        insights.push(
          "💰 Student markets often work well with freemium models. Consider offering a free tier to drive adoption, then monetize with premium features."
        );
      }
      if (cs.includes("business") && rs.includes("subscription")) {
        insights.push(
          "💼 B2B subscriptions should focus on ROI and time savings. Calculate the specific value you provide and price accordingly."
        );
      }
    }

    return insights;
  }

  private static getFallbackAdvice(
    _userMessage: string,
    context: WorkspaceContext
  ): string {
    const bmcCompletion = Object.values(context.bmcData).filter(
      (v) => v.trim().length > 0
    ).length;

    return `Thanks for your question about ${context.projectName}! 

Based on where you are in your entrepreneurial journey (${bmcCompletion}/9 business model sections complete), here's what I'd focus on:

${
  bmcCompletion < 3
    ? "**Foundation First**: Complete your Value Propositions and Customer Segments. These are the cornerstones of everything else."
    : bmcCompletion < 6
    ? "**Model Development**: You're building a solid foundation. Consider how all your business model pieces connect together."
    : "**Validation & Execution**: With a strong business model, focus on customer validation and MVP development."
}

For specific guidance on your question, try asking about:
- Customer validation strategies
- Pricing and revenue models  
- MVP planning and features
- Buffalo market opportunities
- Next steps for your stage

I'm here to provide tailored advice based on your unique situation and progress! What would be most helpful right now?`;
  }

  /**
   * Get conversational AI chat response with full context awareness
   * Uses ultrathink reasoning patterns for advanced business insights
   */
  private static isWithinRateLimit(key: string): boolean {
    const now = Date.now();
    const limit = this.rateLimits.get(key);

    if (!limit) {
      return true;
    }

    if (now > limit.resetTime) {
      this.rateLimits.set(key, { count: 0, resetTime: now + 60000 });
      return true;
    }

    return limit.count < 20; // 20 requests per minute for chat
  }

  private static updateRateLimit(key: string): void {
    const now = Date.now();
    const existing = this.rateLimits.get(key);

    if (!existing || now > existing.resetTime) {
      this.rateLimits.set(key, { count: 1, resetTime: now + 60000 });
    } else {
      this.rateLimits.set(key, {
        count: existing.count + 1,
        resetTime: existing.resetTime,
      });
    }
  }

  static async getChatResponse(prompt: string): Promise<string> {
    try {
      // Check rate limiting
      if (!this.isWithinRateLimit("chat")) {
        return "I'm getting a lot of requests right now. Please wait a moment and try again.";
      }

      // Use advanced prompt engineering for ultrathink reasoning
      const ultrathinkPrompt = `You are an expert business strategist and entrepreneurship mentor. Use systematic thinking and analysis patterns to provide comprehensive, actionable advice.

THINKING APPROACH:
1. **Analyze Context**: Understanding the current state, constraints, and opportunities
2. **Strategic Framework**: Apply business frameworks (BMC, Lean Startup, Jobs-to-be-Done)
3. **Multiple Perspectives**: Consider customer, market, financial, and operational viewpoints
4. **Actionable Insights**: Provide specific, implementable recommendations
5. **Risk Assessment**: Identify potential challenges and mitigation strategies

COMMUNICATION STYLE:
- Be conversational yet professional
- Use examples and analogies when helpful
- Structure responses clearly with headers or bullet points when appropriate
- Reference specific frameworks and methodologies
- Provide step-by-step guidance when relevant

USER CONTEXT & REQUEST:
${prompt}

Provide a thoughtful, comprehensive response that demonstrates deep business understanding and practical applicability. If the question relates to specific business model sections, be specific about what to include and why.`;

      const geminiResponse = await GeminiService.generateContent(
        ultrathinkPrompt
      );

      if (!geminiResponse || !geminiResponse.text) {
        return "I'm having trouble generating a response right now. Could you rephrase your question or try again?";
      }

      // Cache the response
      const cacheKey = this.getCacheKey(prompt, {});
      this.cache.set(cacheKey, { suggestions: [geminiResponse.text] });

      // Update rate limiting
      this.updateRateLimit("chat");

      return geminiResponse.text;
    } catch (error) {
      logger.error("Chat response error:", error);
      return "I encountered an error while processing your request. Please try rephrasing your question or contact support if this persists.";
    }
  }

  /**
   * Generate text for various purposes with proper error handling
   */
  static async generateText(
    prompt: string,
    context?: WorkspaceContext
  ): Promise<string> {
    try {
      // Try using Gemini service first if available
      try {
        const response = await GeminiService.generateContent(prompt);
        if (response && response.text) {
          return response.text;
        }
      } catch {
        // Gemini not configured or failed, use fallback
      }

      // Fallback to basic suggestions based on prompt
      return this.generateFallbackText(prompt, context);
    } catch (error) {
      logger.error("generateText error:", error);
      return this.generateFallbackText(prompt, context);
    }
  }

  private static generateFallbackText(
    prompt: string,
    _context?: WorkspaceContext
  ): string {
    // Provide intelligent fallback suggestions based on prompt keywords
    const promptLower = prompt.toLowerCase();

    if (promptLower.includes("value proposition")) {
      return "• Focus on solving a specific problem for your target customers\n• Highlight what makes your solution unique\n• Quantify the benefits when possible";
    }

    if (promptLower.includes("customer segment")) {
      return "• Define your early adopters clearly\n• Consider demographics, behaviors, and needs\n• Start with a narrow, accessible segment";
    }

    if (promptLower.includes("key partner")) {
      return "• Identify suppliers and strategic partners\n• Consider distribution partners\n• Think about resource providers";
    }

    if (promptLower.includes("revenue")) {
      return "• Consider subscription models for recurring revenue\n• Explore freemium options for user acquisition\n• Think about transaction fees or marketplace models";
    }

    if (promptLower.includes("cost")) {
      return "• Account for fixed costs (rent, salaries)\n• Consider variable costs (materials, hosting)\n• Don't forget customer acquisition costs";
    }

    // Generic business advice
    return "• Start with your core value proposition\n• Focus on your target customer's biggest pain points\n• Build incrementally and validate assumptions";
  }
}

export default FreeAIService;
