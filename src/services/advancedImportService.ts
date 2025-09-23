import { Workspace } from "../types";
import { logger } from "../utils/logger";
import AdvancedAIService, {
  AdvancedAnalysisRequest,
} from "./advancedAIService";
import FreeAIService from "./aiService";
import { ProjectService } from "./projectService";

export interface ImportProgress {
  stage:
    | "validation"
    | "fetching"
    | "analyzing"
    | "transforming"
    | "creating"
    | "complete";
  progress: number; // 0-100
  message: string;
  details?: string;
  warnings?: string[];
  errors?: string[];
}

export interface AdvancedImportSource {
  type:
    | "github"
    | "gitlab"
    | "bitbucket"
    | "website"
    | "notion"
    | "figma"
    | "pitch"
    | "video"
    | "pdf"
    | "linkedin"
    | "devpost"
    | "file";
  url?: string;
  file?: File;
  content?: string;
}

export interface DeepAnalysis {
  // Technical Analysis
  techStack: {
    languages: string[];
    frameworks: string[];
    databases: string[];
    tools: string[];
    confidence: number;
  };

  // Business Analysis
  _businessModel: {
    valueProposition: string;
    targetMarket: string;
    problemStatement: string;
    solution: string;
    competitiveAdvantage: string;
    revenueModel: string;
    confidence: number;
  };

  // Project Maturity
  maturity: {
    level: "concept" | "prototype" | "mvp" | "growth" | "scale";
    indicators: string[];
    nextSteps: string[];
    confidence: number;
  };

  // Market Intelligence
  market: {
    size: string;
    trends: string[];
    competitors: Array<{
      name: string;
      url?: string;
      differentiation: string;
    }>;
    opportunities: string[];
    confidence: number;
  };

  // Risk Assessment
  risks: {
    technical: string[];
    business: string[];
    market: string[];
    mitigation: Record<string, string>;
  };

  // Recommendations
  recommendations: {
    immediate: string[];
    shortTerm: string[];
    longTerm: string[];
    frameworks: string[];
  };
}

export interface EnhancedImportResult {
  workspace: Workspace;
  analysis: DeepAnalysis;
  insights: string[];
  actionItems: string[];
  confidence: number;
}

type ProgressCallback = (progress: ImportProgress) => void;

class AdvancedImportService {
  /**
   * Enhanced import with real-time progress and deep analysis
   */
  static async importWithProgress(
    source: AdvancedImportSource,
    onProgress: ProgressCallback,
    classCode?: string
  ): Promise<EnhancedImportResult | null> {
    try {
      // Stage 1: Validation
      onProgress({
        stage: "validation",
        progress: 10,
        message: "Validating import source...",
        details: "Checking source accessibility and format",
      });

      const validation = await this.validateSource(source);
      if (!validation.valid) {
        onProgress({
          stage: "validation",
          progress: 10,
          message: "Validation failed",
          errors: validation.errors,
        });
        return null;
      }

      // Stage 2: Fetching
      onProgress({
        stage: "fetching",
        progress: 25,
        message: "Fetching project data...",
        details: "Retrieving content from source",
      });

      const rawData = await this.fetchSourceData(source, onProgress);
      if (!rawData) {
        throw new Error("Failed to fetch source data");
      }

      // Stage 3: Analyzing
      onProgress({
        stage: "analyzing",
        progress: 50,
        message: "Analyzing project with AI...",
        details: "Extracting insights and business intelligence",
      });

      const analysis = await this.performDeepAnalysis(rawData, onProgress);

      // Stage 4: Transforming
      onProgress({
        stage: "transforming",
        progress: 75,
        message: "Transforming data...",
        details: "Converting analysis into workspace structure",
      });

      const transformedData = await this.transformToWorkspace(
        rawData,
        analysis
      );

      // Stage 5: Creating
      onProgress({
        stage: "creating",
        progress: 90,
        message: "Creating workspace...",
        details: "Setting up your project workspace",
      });

      const workspace = await this.createEnhancedWorkspace(
        transformedData,
        analysis,
        classCode
      );

      // Stage 6: Complete
      onProgress({
        stage: "complete",
        progress: 100,
        message: "Import complete!",
        details: "Your project is ready to explore",
      });

      return {
        workspace,
        analysis,
        insights: this.generateInsights(analysis),
        actionItems: this.generateActionItems(analysis),
        confidence: this.calculateOverallConfidence(analysis),
      };
    } catch (error) {
      logger.error("Advanced import failed:", error);
      onProgress({
        stage: "validation",
        progress: 0,
        message: "Import failed",
        errors: [error instanceof Error ? error.message : "Unknown error"],
      });
      return null;
    }
  }

  /**
   * Validate import source
   */
  private static async validateSource(source: AdvancedImportSource): Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (source.type === "file" && source.file) {
      // File validation
      const maxSize = 50 * 1024 * 1024; // 50MB
      if (source.file.size > maxSize) {
        errors.push(
          `File size (${(source.file.size / 1024 / 1024).toFixed(
            1
          )}MB) exceeds 50MB limit`
        );
      }

      const allowedTypes = [".pdf", ".zip", ".json", ".md", ".txt", ".csv"];
      const fileExt = "." + source.file.name.split(".").pop()?.toLowerCase();
      if (!allowedTypes.includes(fileExt)) {
        errors.push(`File type ${fileExt} not supported`);
      }
    } else if (source.url) {
      // URL validation
      try {
        const url = new URL(source.url);

        // Check if URL is reachable (basic check)
        if (!["http:", "https:"].includes(url.protocol)) {
          errors.push("URL must use HTTP or HTTPS protocol");
        }

        // Domain-specific validation
        if (source.type === "github" && !url.hostname.includes("github.com")) {
          errors.push("GitHub URLs must be from github.com domain");
        }
      } catch {
        errors.push("Invalid URL format");
      }
    } else {
      errors.push("Missing source URL or file");
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Fetch data from source with progress updates
   */
  private static async fetchSourceData(
    source: AdvancedImportSource,
    onProgress: ProgressCallback
  ): Promise<any> {
    switch (source.type) {
      case "github":
        return this.fetchGitHubData(source.url!, onProgress);
      case "website":
        return this.fetchWebsiteData(source.url!, onProgress);
      case "file":
        return this.processFileData(source.file!, onProgress);
      default:
        return this.fetchGenericUrlData(source.url!, onProgress);
    }
  }

  /**
   * Enhanced GitHub data fetching
   */
  private static async fetchGitHubData(
    url: string,
    onProgress: ProgressCallback
  ): Promise<any> {
    const urlParts = url.replace("https://github.com/", "").split("/");
    const [owner, repo] = urlParts;

    const data: any = { type: "github", url, owner, repo };

    // Fetch repository info
    onProgress({
      stage: "fetching",
      progress: 30,
      message: "Fetching repository information...",
      details: `Loading ${owner}/${repo} details`,
    });

    const repoResponse = await fetch(
      `https://api.github.com/repos/${owner}/${repo}`
    );
    if (repoResponse.ok) {
      data.repository = await repoResponse.json();
    }

    // Fetch README
    onProgress({
      stage: "fetching",
      progress: 35,
      message: "Fetching documentation...",
      details: "Loading README and documentation",
    });

    try {
      const readmeResponse = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/readme`
      );
      if (readmeResponse.ok) {
        const readmeData = await readmeResponse.json();
        data.readme = atob(readmeData.content);
      }
    } catch {
      // README is optional
    }

    // Fetch languages
    onProgress({
      stage: "fetching",
      progress: 40,
      message: "Analyzing tech stack...",
      details: "Detecting programming languages",
    });

    try {
      const langResponse = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/languages`
      );
      if (langResponse.ok) {
        data.languages = await langResponse.json();
      }
    } catch {
      data.languages = {};
    }

    // Fetch contributors
    onProgress({
      stage: "fetching",
      progress: 45,
      message: "Loading team information...",
      details: "Fetching contributor data",
    });

    try {
      const contributorsResponse = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contributors`
      );
      if (contributorsResponse.ok) {
        data.contributors = await contributorsResponse.json();
      }
    } catch {
      data.contributors = [];
    }

    return data;
  }

  /**
   * Website data fetching with content analysis
   */
  private static async fetchWebsiteData(
    url: string,
    onProgress: ProgressCallback
  ): Promise<any> {
    onProgress({
      stage: "fetching",
      progress: 35,
      message: "Analyzing website...",
      details: "Extracting metadata and content",
    });

    // Note: In a real implementation, you'd need a backend service to fetch website content
    // due to CORS restrictions. For now, we'll return structured data for the URL.

    return {
      type: "website",
      url,
      domain: new URL(url).hostname,
      // Placeholder - in production this would include scraped content
      meta: {
        title: "Website Project",
        description: "Imported from website",
        keywords: [],
      },
    };
  }

  /**
   * File processing with format detection
   */
  private static async processFileData(
    file: File,
    onProgress: ProgressCallback
  ): Promise<any> {
    const fileExt = "." + file.name.split(".").pop()?.toLowerCase();

    onProgress({
      stage: "fetching",
      progress: 35,
      message: "Processing file...",
      details: `Reading ${fileExt} file content`,
    });

    const data: any = {
      type: "file",
      filename: file.name,
      size: file.size,
      extension: fileExt,
    };

    if (fileExt === ".json") {
      try {
        const content = await file.text();
        data.content = JSON.parse(content);
      } catch {
        data.error = "Invalid JSON format";
      }
    } else if ([".md", ".txt"].includes(fileExt)) {
      data.content = await file.text();
    } else if (fileExt === ".pdf") {
      // PDF processing would require a PDF.js integration
      data.content = "PDF content processing not implemented in demo";
    }

    return data;
  }

  /**
   * Generic URL data fetching
   */
  private static async fetchGenericUrlData(
    url: string,
    onProgress: ProgressCallback
  ): Promise<any> {
    onProgress({
      stage: "fetching",
      progress: 35,
      message: "Fetching URL data...",
      details: "Loading content from URL",
    });

    return {
      type: "generic",
      url,
      domain: new URL(url).hostname,
    };
  }

  /**
   * Perform deep AI analysis using advanced Gemini intelligence
   */
  private static async performDeepAnalysis(
    rawData: any,
    onProgress: ProgressCallback
  ): Promise<DeepAnalysis> {
    onProgress({
      stage: "analyzing",
      progress: 50,
      message: "Initializing AI analysis...",
      details: "Preparing advanced analysis frameworks",
    });

    // Get immediate insights first for fast feedback
    const immediateInsights = await AdvancedAIService.generateImmediateInsights(
      rawData
    );

    onProgress({
      stage: "analyzing",
      progress: 55,
      message: "Analyzing technical architecture...",
      details: "AI is examining your tech stack and implementation patterns",
      warnings: immediateInsights.warnings.slice(0, 2),
    });

    // Enhanced technical analysis using advanced AI
    const techStack = await this.analyzeAdvancedTechStack(rawData, onProgress);

    onProgress({
      stage: "analyzing",
      progress: 60,
      message: "Evaluating business strategy...",
      details:
        "Deep learning analysis of market position and value proposition",
    });

    // Advanced business model analysis
    const _businessModel = await this.analyzeAdvancedBusinessModel(
      rawData,
      onProgress
    );

    onProgress({
      stage: "analyzing",
      progress: 65,
      message: "Conducting competitive intelligence...",
      details: "AI researching competitive landscape and market opportunities",
    });

    // Market and competitive analysis
    const market = await this.analyzeAdvancedMarket(rawData, onProgress);

    onProgress({
      stage: "analyzing",
      progress: 70,
      message: "Assessing project maturity...",
      details: "Determining development stage and growth indicators",
    });

    // Enhanced maturity analysis
    const maturity = await this.analyzeAdvancedMaturity(rawData, onProgress);

    onProgress({
      stage: "analyzing",
      progress: 72,
      message: "Generating strategic recommendations...",
      details: "AI synthesizing insights into actionable strategies",
    });

    return {
      techStack,
      _businessModel,
      maturity,
      market,
      risks: await this.assessAdvancedRisks(
        rawData,
        techStack,
        _businessModel,
        maturity
      ),
      recommendations: await this.generateAdvancedRecommendations(
        rawData,
        techStack,
        _businessModel,
        maturity,
        market,
        immediateInsights
      ),
    };
  }

  /**
   * Enhanced technical stack analysis using advanced AI
   */
  private static async analyzeAdvancedTechStack(
    rawData: any,
    _onProgress: ProgressCallback
  ): Promise<DeepAnalysis["techStack"]> {
    try {
      const analysisRequest: AdvancedAnalysisRequest = {
        type: "technical_assessment",
        data: rawData,
        context: {
          industry: "Technology",
          stage: "Early stage",
        },
      };

      const result = await AdvancedAIService.analyzeProject(analysisRequest);
      const analysis = result.analysis as any; // Type assertion for technical analysis

      // Convert to expected format with enhanced data
      return {
        languages: analysis.languages || this.extractBasicLanguages(rawData),
        frameworks:
          analysis.frameworks?.map((fw: any) => fw.name) ||
          this.extractBasicFrameworks(rawData),
        databases: analysis.databases || this.extractBasicDatabases(rawData),
        tools: analysis.tools || this.extractBasicTools(rawData),
        confidence: result.confidence,
      };
    } catch (error) {
      logger.warn("Advanced tech analysis failed, using fallback:", error);
      return this.analyzeTechStack(rawData);
    }
  }

  /**
   * Advanced business model analysis using AI intelligence
   */
  private static async analyzeAdvancedBusinessModel(
    rawData: any,
    _onProgress: ProgressCallback
  ): Promise<DeepAnalysis["_businessModel"]> {
    try {
      const analysisRequest: AdvancedAnalysisRequest = {
        type: "business_strategy",
        data: rawData,
        context: {
          industry: this.inferIndustry(rawData),
          stage: "Early stage",
          geography: "North America",
        },
      };

      const result = await AdvancedAIService.analyzeProject(analysisRequest);
      const analysis = result.analysis as any;

      return {
        valueProposition: analysis.valueProposition?.clarity
          ? `AI-analyzed value proposition with ${analysis.valueProposition.clarity}% clarity score`
          : this.extractBasicValue(rawData),
        targetMarket:
          analysis._businessModel?.type || this.inferTargetMarket(rawData),
        problemStatement: this.extractProblemStatement(rawData),
        solution: this.extractSolutionApproach(rawData),
        competitiveAdvantage: this.extractCompetitiveAdvantage(rawData),
        revenueModel:
          analysis.financialProjections?.revenueModel ||
          "Revenue model analysis needed",
        confidence: result.confidence,
      };
    } catch (error) {
      logger.warn("Advanced business analysis failed, using fallback:", error);
      return this.analyzeBusinessModel(rawData);
    }
  }

  /**
   * Advanced market analysis using competitive intelligence
   */
  private static async analyzeAdvancedMarket(
    rawData: any,
    _onProgress: ProgressCallback
  ): Promise<DeepAnalysis["market"]> {
    try {
      const analysisRequest: AdvancedAnalysisRequest = {
        type: "market_intelligence",
        data: rawData,
        context: {
          industry: this.inferIndustry(rawData),
          geography: "North America",
          timeline: "2024-2026",
        },
      };

      const result = await AdvancedAIService.analyzeProject(analysisRequest);
      const analysis = result.analysis as any;

      return {
        size: analysis.marketSize?.total || "Market size analysis in progress",
        trends: analysis.trends?.map((t: any) => t.trend) || [
          "Digital transformation",
          "Remote work adoption",
        ],
        competitors: analysis.directCompetitors?.map((c: any) => ({
          name: c.name,
          url: c.url,
          differentiation: c.differentiation,
        })) || [
          {
            name: "Competitive analysis in progress",
            differentiation: "Analysis pending",
          },
        ],
        opportunities: analysis.opportunities?.map(
          (o: any) => o.opportunity
        ) || ["Market gap analysis in progress"],
        confidence: result.confidence,
      };
    } catch (error) {
      logger.warn("Advanced market analysis failed, using fallback:", error);
      return this.analyzeMarket(rawData);
    }
  }

  /**
   * Enhanced maturity analysis
   */
  private static async analyzeAdvancedMaturity(
    rawData: any,
    _onProgress: ProgressCallback
  ): Promise<DeepAnalysis["maturity"]> {
    try {
      // Use existing maturity logic enhanced with AI insights
      const basicMaturity = await this.analyzeMaturity(rawData);

      // Get additional insights from AI
      const immediateInsights =
        await AdvancedAIService.generateImmediateInsights(rawData);

      return {
        ...basicMaturity,
        nextSteps: [
          ...basicMaturity.nextSteps,
          ...immediateInsights.actionItems.slice(0, 2),
        ],
      };
    } catch (error) {
      logger.warn("Advanced maturity analysis failed, using fallback:", error);
      return this.analyzeMaturity(rawData);
    }
  }

  /**
   * Advanced risk assessment using AI
   */
  private static async assessAdvancedRisks(
    rawData: any,
    techStack: DeepAnalysis["techStack"],
    _businessModel: DeepAnalysis["_businessModel"],
    maturity: DeepAnalysis["maturity"]
  ): Promise<DeepAnalysis["risks"]> {
    try {
      const analysisRequest: AdvancedAnalysisRequest = {
        type: "risk_analysis",
        data: { rawData, techStack, _businessModel, maturity },
        context: {
          industry: this.inferIndustry(rawData),
          stage: maturity.level,
          geography: "North America",
        },
      };

      const result = await AdvancedAIService.analyzeProject(analysisRequest);
      const analysis = result.analysis as any;

      return {
        technical: analysis.technical?.map((r: any) => r.risk) || [
          "Technical feasibility validation needed",
        ],
        business: analysis.business?.map((r: any) => r.risk) || [
          "Market validation required",
        ],
        market: analysis.market?.map((r: any) => r.risk) || [
          "Competitive positioning analysis needed",
        ],
        mitigation:
          analysis.technical?.reduce((acc: any, r: any) => {
            acc[r.risk] = r.mitigation;
            return acc;
          }, {}) || {},
      };
    } catch (error) {
      logger.warn("Advanced risk analysis failed, using fallback:", error);
      return this.assessRisks(rawData, techStack, _businessModel, maturity);
    }
  }

  /**
   * Generate advanced AI-powered recommendations
   */
  private static async generateAdvancedRecommendations(
    rawData: any,
    techStack: DeepAnalysis["techStack"],
    _businessModel: DeepAnalysis["_businessModel"],
    maturity: DeepAnalysis["maturity"],
    market: DeepAnalysis["market"],
    immediateInsights: any
  ): Promise<DeepAnalysis["recommendations"]> {
    try {
      // Combine basic recommendations with AI insights
      const basicRecs = this.generateRecommendations(
        rawData,
        techStack,
        _businessModel,
        maturity,
        market
      );

      return {
        immediate: [
          ...immediateInsights.actionItems.slice(0, 2),
          ...basicRecs.immediate.slice(0, 1),
        ],
        shortTerm: [
          ...immediateInsights.opportunities.slice(0, 1),
          ...basicRecs.shortTerm.slice(0, 2),
        ],
        longTerm: basicRecs.longTerm,
        frameworks: [
          ...basicRecs.frameworks,
          "AI-Enhanced Business Analysis",
          "Competitive Intelligence Dashboard",
        ],
      };
    } catch (error) {
      logger.warn("Advanced recommendations failed, using fallback:", error);
      return this.generateRecommendations(
        rawData,
        techStack,
        _businessModel,
        maturity,
        market
      );
    }
  }

  // Helper methods for enhanced analysis
  private static inferIndustry(rawData: any): string {
    const content = (rawData.readme || rawData.content || "").toLowerCase();

    if (
      content.includes("ai") ||
      content.includes("machine learning") ||
      content.includes("ml")
    ) {
      return "Artificial Intelligence";
    }
    if (
      content.includes("fintech") ||
      content.includes("financial") ||
      content.includes("banking")
    ) {
      return "Financial Technology";
    }
    if (
      content.includes("health") ||
      content.includes("medical") ||
      content.includes("healthcare")
    ) {
      return "Healthcare Technology";
    }
    if (
      content.includes("education") ||
      content.includes("learning") ||
      content.includes("edtech")
    ) {
      return "Education Technology";
    }

    return "Technology";
  }

  private static extractBasicLanguages(rawData: any): string[] {
    const languages: string[] = [];

    if (rawData.type === "github" && rawData.languages) {
      languages.push(...Object.keys(rawData.languages));
    }

    return languages.slice(0, 5);
  }

  private static extractBasicFrameworks(rawData: any): string[] {
    const frameworks: string[] = [];
    const content = (rawData.readme || "").toLowerCase();

    const commonFrameworks = [
      "react",
      "vue",
      "angular",
      "express",
      "django",
      "flask",
      "spring",
    ];
    commonFrameworks.forEach((fw) => {
      if (content.includes(fw)) {
        frameworks.push(fw.charAt(0).toUpperCase() + fw.slice(1));
      }
    });

    return frameworks.slice(0, 5);
  }

  private static extractBasicDatabases(rawData: any): string[] {
    const databases: string[] = [];
    const content = (rawData.readme || "").toLowerCase();

    const commonDbs = ["postgresql", "mysql", "mongodb", "redis", "sqlite"];
    commonDbs.forEach((db) => {
      if (content.includes(db)) {
        databases.push(db.charAt(0).toUpperCase() + db.slice(1));
      }
    });

    return databases.slice(0, 3);
  }

  private static extractBasicTools(rawData: any): string[] {
    const tools: string[] = [];
    const content = (rawData.readme || "").toLowerCase();

    const commonTools = ["docker", "kubernetes", "aws", "vercel", "netlify"];
    commonTools.forEach((tool) => {
      if (content.includes(tool)) {
        tools.push(tool.charAt(0).toUpperCase() + tool.slice(1));
      }
    });

    return tools.slice(0, 5);
  }

  private static extractBasicValue(rawData: any): string {
    const description =
      rawData.repository?.description || rawData.content || "";
    return description.substring(0, 200) || "Value proposition analysis needed";
  }

  private static inferTargetMarket(rawData: any): string {
    const content = (rawData.readme || rawData.content || "").toLowerCase();

    if (content.includes("developer") || content.includes("programmer")) {
      return "Software developers and programmers";
    }
    if (content.includes("business") || content.includes("enterprise")) {
      return "Business professionals and enterprises";
    }
    if (content.includes("student") || content.includes("education")) {
      return "Students and educational institutions";
    }

    return "Technology users and early adopters";
  }

  private static extractProblemStatement(rawData: any): string {
    const content = rawData.readme || rawData.content || "";

    // Look for problem-related sections
    const problemPatterns = [
      /problem[s]?[:]\s*(.*?)(?:\n|\.|$)/i,
      /why.*?[:]\s*(.*?)(?:\n|\.|$)/i,
      /challenge[s]?[:]\s*(.*?)(?:\n|\.|$)/i,
    ];

    for (const pattern of problemPatterns) {
      const match = content.match(pattern);
      if (match && match[1]) {
        return match[1].trim().substring(0, 200);
      }
    }

    return "Problem statement analysis needed";
  }

  private static extractSolutionApproach(rawData: any): string {
    const content = rawData.readme || rawData.content || "";

    // Look for solution-related sections
    const solutionPatterns = [
      /solution[:]\s*(.*?)(?:\n|\.|$)/i,
      /how[:]\s*(.*?)(?:\n|\.|$)/i,
      /approach[:]\s*(.*?)(?:\n|\.|$)/i,
    ];

    for (const pattern of solutionPatterns) {
      const match = content.match(pattern);
      if (match && match[1]) {
        return match[1].trim().substring(0, 200);
      }
    }

    return "Solution approach analysis needed";
  }

  private static extractCompetitiveAdvantage(rawData: any): string {
    const content = rawData.readme || rawData.content || "";

    // Look for advantage-related content
    if (
      content.toLowerCase().includes("unique") ||
      content.toLowerCase().includes("innovative")
    ) {
      return "Innovative approach with unique features";
    }
    if (
      content.toLowerCase().includes("fast") ||
      content.toLowerCase().includes("performance")
    ) {
      return "Performance and speed advantages";
    }
    if (
      content.toLowerCase().includes("open source") ||
      content.toLowerCase().includes("free")
    ) {
      return "Open source and accessibility advantages";
    }

    return "Competitive advantage analysis needed";
  }

  /**
   * Basic technical stack analysis (fallback)
   */
  private static async analyzeTechStack(
    rawData: any
  ): Promise<DeepAnalysis["techStack"]> {
    const languages: string[] = [];
    const frameworks: string[] = [];
    const databases: string[] = [];
    const tools: string[] = [];

    if (rawData.type === "github" && rawData.languages) {
      languages.push(...Object.keys(rawData.languages));

      // Framework detection based on common patterns
      const content = (rawData.readme || "").toLowerCase();

      if (content.includes("react") || content.includes("jsx")) {
        frameworks.push("React");
      }
      if (content.includes("vue") || content.includes("vue.js")) {
        frameworks.push("Vue.js");
      }
      if (content.includes("angular")) {
        frameworks.push("Angular");
      }
      if (content.includes("express") || content.includes("node")) {
        frameworks.push("Node.js/Express");
      }
      if (content.includes("django") || content.includes("flask")) {
        frameworks.push(content.includes("django") ? "Django" : "Flask");
      }

      // Database detection
      if (content.includes("postgresql") || content.includes("postgres")) {
        databases.push("PostgreSQL");
      }
      if (content.includes("mongodb") || content.includes("mongo")) {
        databases.push("MongoDB");
      }
      if (content.includes("mysql")) {
        databases.push("MySQL");
      }
      if (content.includes("redis")) {
        databases.push("Redis");
      }

      // Tools detection
      if (content.includes("docker")) {
        tools.push("Docker");
      }
      if (content.includes("kubernetes") || content.includes("k8s")) {
        tools.push("Kubernetes");
      }
      if (content.includes("aws") || content.includes("amazon web services")) {
        tools.push("AWS");
      }
      if (content.includes("vercel") || content.includes("netlify")) {
        tools.push(content.includes("vercel") ? "Vercel" : "Netlify");
      }
    }

    return {
      languages,
      frameworks,
      databases,
      tools,
      confidence: languages.length > 0 ? 80 : 40,
    };
  }

  /**
   * Analyze business model
   */
  private static async analyzeBusinessModel(
    rawData: any
  ): Promise<DeepAnalysis["_businessModel"]> {
    const content = rawData.readme || rawData.content || "";

    // Use AI to extract business model components
    const prompt = `Analyze this project and extract business model components:

    Content: ${content.substring(0, 2000)}

    Extract:
    1. Value proposition (what unique value does this provide?)
    2. Target market (who are the users/customers?)
    3. Problem statement (what problem does this solve?)
    4. Solution approach (how does it solve the problem?)
    5. Competitive advantage (what makes this unique?)
    6. Revenue model (how could this make money?)

    Format as JSON with clear, concise answers.`;

    try {
      const analysis = await FreeAIService.generateWithContext(prompt, {});

      // Parse AI response (simplified - in production you'd use structured output)
      return {
        valueProposition:
          this.extractFromAI(analysis, "value proposition") ||
          "Unique solution for users",
        targetMarket:
          this.extractFromAI(analysis, "target market") || "Technology users",
        problemStatement:
          this.extractFromAI(analysis, "problem") ||
          "User pain point addressed",
        solution:
          this.extractFromAI(analysis, "solution") ||
          "Technical solution approach",
        competitiveAdvantage:
          this.extractFromAI(analysis, "advantage") || "Unique features",
        revenueModel:
          this.extractFromAI(analysis, "revenue") || "SaaS or service model",
        confidence: content.length > 100 ? 70 : 30,
      };
    } catch {
      return {
        valueProposition: "Technology solution",
        targetMarket: "Users seeking efficiency",
        problemStatement: "Common user challenges",
        solution: "Software-based approach",
        competitiveAdvantage: "Technical implementation",
        revenueModel: "Software licensing",
        confidence: 20,
      };
    }
  }

  /**
   * Analyze project maturity
   */
  private static async analyzeMaturity(
    rawData: any
  ): Promise<DeepAnalysis["maturity"]> {
    const indicators: string[] = [];
    let level: DeepAnalysis["maturity"]["level"] = "concept";

    if (rawData.type === "github") {
      const repo = rawData.repository;
      const hasReadme = !!rawData.readme;
      const hasLicense = !!repo?.license;
      const stars = repo?.stargazers_count || 0;
      const forks = repo?.forks_count || 0;
      const contributors = rawData.contributors?.length || 0;

      if (hasReadme) {
        indicators.push("Has documentation");
      }
      if (hasLicense) {
        indicators.push("Open source license");
      }
      if (stars > 10) {
        indicators.push(`${stars} GitHub stars`);
      }
      if (forks > 5) {
        indicators.push(`${forks} forks`);
      }
      if (contributors > 3) {
        indicators.push(`${contributors} contributors`);
      }
      if (repo?.homepage) {
        indicators.push("Live deployment");
      }

      // Determine maturity level
      const maturityScore =
        (hasReadme ? 10 : 0) +
        (hasLicense ? 10 : 0) +
        (stars > 10 ? 20 : stars > 1 ? 10 : 0) +
        (forks > 5 ? 15 : forks > 1 ? 5 : 0) +
        (contributors > 3 ? 15 : contributors > 1 ? 5 : 0) +
        (repo?.homepage ? 20 : 0);

      if (maturityScore >= 60) {
        level = "scale";
      } else if (maturityScore >= 40) {
        level = "growth";
      } else if (maturityScore >= 20) {
        level = "mvp";
      } else if (maturityScore >= 10) {
        level = "prototype";
      } else {
        level = "concept";
      }
    }

    const nextSteps = this.generateNextSteps(level, indicators);

    return {
      level,
      indicators,
      nextSteps,
      confidence: indicators.length > 0 ? 80 : 40,
    };
  }

  /**
   * Analyze market landscape
   */
  private static async analyzeMarket(
    _rawData: any
  ): Promise<DeepAnalysis["market"]> {
    // Simplified market analysis - in production this would integrate with market research APIs
    return {
      size: "Medium to large addressable market",
      trends: ["Digital transformation", "Remote work", "Automation"],
      competitors: [
        {
          name: "Similar solutions in market",
          differentiation: "Unique approach or features",
        },
      ],
      opportunities: [
        "Market gap identified",
        "Growing demand",
        "Technology advancement",
      ],
      confidence: 40,
    };
  }

  /**
   * Assess risks
   */
  private static assessRisks(
    _rawData: any,
    techStack: DeepAnalysis["techStack"],
    _businessModel: DeepAnalysis["_businessModel"],
    maturity: DeepAnalysis["maturity"]
  ): DeepAnalysis["risks"] {
    const technical: string[] = [];
    const business: string[] = [];
    const market: string[] = [];
    const mitigation: Record<string, string> = {};

    // Technical risks
    if (techStack.languages.length > 5) {
      technical.push("Complex tech stack may increase maintenance overhead");
      mitigation["complex_stack"] =
        "Focus on core technologies, consider consolidation";
    }

    if (maturity.level === "concept") {
      technical.push("Early stage - technical feasibility unproven");
      mitigation["early_stage"] = "Build MVP to validate technical approach";
    }

    // Business risks
    if (_businessModel.confidence < 50) {
      business.push("Business model unclear or unvalidated");
      mitigation["unclear_model"] =
        "Conduct customer interviews and market research";
    }

    // Market risks
    market.push("Competition from established players");
    mitigation["competition"] =
      "Focus on unique value proposition and target niche";

    return { technical, business, market, mitigation };
  }

  /**
   * Generate recommendations
   */
  private static generateRecommendations(
    _rawData: any,
    _techStack: DeepAnalysis["techStack"],
    __businessModel: DeepAnalysis["_businessModel"],
    maturity: DeepAnalysis["maturity"],
    _market: DeepAnalysis["market"]
  ): DeepAnalysis["recommendations"] {
    const immediate: string[] = [];
    const shortTerm: string[] = [];
    const longTerm: string[] = [];
    const frameworks: string[] = [];

    // Immediate actions based on maturity
    if (maturity.level === "concept") {
      immediate.push("Define minimum viable product (MVP)");
      immediate.push("Validate core assumptions with potential users");
      frameworks.push("Lean Canvas");
    } else if (maturity.level === "prototype") {
      immediate.push("Gather user feedback on current implementation");
      immediate.push("Document product roadmap");
      frameworks.push("Business Model Canvas");
    } else {
      immediate.push("Analyze user metrics and growth patterns");
      immediate.push("Optimize conversion funnel");
      frameworks.push("Growth Strategy Canvas");
    }

    // Short-term based on business model clarity
    if (__businessModel.confidence < 50) {
      shortTerm.push("Conduct customer development interviews");
      shortTerm.push("Test different value propositions");
    } else {
      shortTerm.push("Develop go-to-market strategy");
      shortTerm.push("Build partnerships and distribution channels");
    }

    // Long-term based on market position
    longTerm.push("Scale operations and team");
    longTerm.push("Explore adjacent market opportunities");
    longTerm.push("Consider strategic partnerships or funding");

    return { immediate, shortTerm, longTerm, frameworks };
  }

  /**
   * Transform raw data to workspace structure
   */
  private static async transformToWorkspace(
    rawData: any,
    analysis: DeepAnalysis
  ): Promise<any> {
    const name =
      rawData.repository?.name ||
      rawData.filename ||
      rawData.domain ||
      "Imported Project";

    const description =
      rawData.repository?.description ||
      analysis._businessModel.valueProposition ||
      "Imported project workspace";

    return {
      name: name.replace(/[-_]/g, " "),
      description,
      url: rawData.url || rawData.repository?.homepage,
      techStack: [
        ...analysis.techStack.languages,
        ...analysis.techStack.frameworks,
      ],
      rawData,
      analysis,
    };
  }

  /**
   * Create enhanced workspace with analysis
   */
  private static async createEnhancedWorkspace(
    data: any,
    analysis: DeepAnalysis,
    classCode?: string
  ): Promise<Workspace> {
    const workspace = await ProjectService.createWorkspace(
      data.name,
      data.description,
      classCode
    );

    // Pre-populate BMC with analysis
    workspace.bmcData.valuePropositions =
      analysis._businessModel.valueProposition;
    workspace.bmcData.customerSegments = analysis._businessModel.targetMarket;
    workspace.bmcData.revenueStreams = analysis._businessModel.revenueModel;

    // Add analysis as context notes
    workspace.contextNotes.push({
      id: "tech_analysis_" + Date.now(),
      title: "Technical Analysis",
      content: JSON.stringify(analysis.techStack, null, 2),
      category: "technical",
      createdAt: new Date().toISOString(),
      tags: ["ai-analysis", "tech-stack"],
    });

    workspace.contextNotes.push({
      id: "business_analysis_" + Date.now(),
      title: "Business Model Analysis",
      content: JSON.stringify(analysis._businessModel, null, 2),
      category: "strategy",
      createdAt: new Date().toISOString(),
      tags: ["ai-analysis", "business-model"],
    });

    workspace.contextNotes.push({
      id: "recommendations_" + Date.now(),
      title: "AI Recommendations",
      content: JSON.stringify(analysis.recommendations, null, 2),
      category: "strategy",
      createdAt: new Date().toISOString(),
      tags: ["ai-analysis", "recommendations"],
    });

    // Add risks assessment
    workspace.contextNotes.push({
      id: "risks_" + Date.now(),
      title: "Risk Assessment",
      content: JSON.stringify(analysis.risks, null, 2),
      category: "strategy",
      createdAt: new Date().toISOString(),
      tags: ["ai-analysis", "risks"],
    });

    // Set public link if available
    if (data.url) {
      workspace.publicLink = data.url;
    }

    // Add import journal entry with insights
    workspace.journal.push({
      id: "import_" + Date.now(),
      timestamp: new Date().toISOString(),
      content:
        `🚀 **Advanced Import Complete!**\n\n` +
        `**Project Maturity:** ${analysis.maturity.level}\n` +
        `**Confidence Score:** ${this.calculateOverallConfidence(
          analysis
        )}%\n\n` +
        `**Key Insights:**\n` +
        `• ${analysis.techStack.languages.length} technologies detected\n` +
        `• ${analysis.maturity.indicators.length} maturity indicators\n` +
        `• ${analysis.recommendations.immediate.length} immediate action items\n\n` +
        `**Next Steps:**\n` +
        analysis.recommendations.immediate
          .map((item) => `• ${item}`)
          .join("\n"),
    });

    ProjectService.saveWorkspace(workspace);
    return workspace;
  }

  // Helper methods
  private static extractFromAI(content: string, field: string): string {
    const regex = new RegExp(`${field}:?\\s*(.+)`, "i");
    const match = content.match(regex);
    return match ? match[1].trim() : "";
  }

  private static generateInsights(analysis: DeepAnalysis): string[] {
    const insights: string[] = [];

    if (analysis.techStack.confidence > 70) {
      insights.push(
        `Strong technical foundation with ${analysis.techStack.languages.length} core technologies`
      );
    }

    if (analysis.maturity.level === "scale") {
      insights.push(
        "Project shows strong market traction and community engagement"
      );
    }

    if (analysis._businessModel.confidence > 60) {
      insights.push("Clear business model with defined value proposition");
    }

    return insights;
  }

  private static generateActionItems(analysis: DeepAnalysis): string[] {
    return [
      ...analysis.recommendations.immediate,
      ...analysis.recommendations.shortTerm.slice(0, 2),
    ];
  }

  private static calculateOverallConfidence(analysis: DeepAnalysis): number {
    const scores = [
      analysis.techStack.confidence,
      analysis._businessModel.confidence,
      analysis.maturity.confidence,
      analysis.market.confidence,
    ];

    return Math.round(
      scores.reduce((sum, score) => sum + score, 0) / scores.length
    );
  }

  private static generateNextSteps(
    level: string,
    _indicators: string[]
  ): string[] {
    const steps: string[] = [];

    switch (level) {
      case "concept":
        steps.push("Create detailed product specification");
        steps.push("Build minimum viable prototype");
        steps.push("Validate core assumptions");
        break;
      case "prototype":
        steps.push("Gather user feedback");
        steps.push("Refine core features");
        steps.push("Plan market entry strategy");
        break;
      case "mvp":
        steps.push("Scale user acquisition");
        steps.push("Optimize product-market fit");
        steps.push("Build sustainable business model");
        break;
      case "growth":
        steps.push("Expand market reach");
        steps.push("Optimize operations");
        steps.push("Consider strategic partnerships");
        break;
      case "scale":
        steps.push("International expansion");
        steps.push("Platform diversification");
        steps.push("Strategic investments");
        break;
    }

    return steps;
  }
}

export default AdvancedImportService;
