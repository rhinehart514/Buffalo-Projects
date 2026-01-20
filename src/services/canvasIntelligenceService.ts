/**
 * Canvas Intelligence Service
 *
 * AI-powered analysis of Business Model Canvases for educator insights.
 * Uses Gemini to analyze coherence, depth, evolution, and flag concerns.
 *
 * Part of the Educator Platform (Jan 2026 Pivot).
 */

import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

import { db, requireFirestore } from "./firebase";

import type { CanvasBlockId, CanvasState, Workspace, Version } from "@/types";
import type {
  CanvasIntelligenceResult,
  CoherenceAnalysis,
  CoherenceRelationship,
  DepthAnalysis,
  EvolutionAnalysis,
  FlagAnalysis,
  AnalysisScores,
  EducatorSummary,
  StudentAnalysisSummary,
  CohortAnalytics,
  InterventionTrigger,
} from "@/types/canvasIntelligence";
import { logger } from "@/utils/logger";

// ============================================
// Configuration
// ============================================

const GEMINI_API_KEY = process.env["NEXT_PUBLIC_GEMINI_API_KEY"];
const GEMINI_MODEL = "gemini-2.0-flash";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// Coherence check relationships
const COHERENCE_RELATIONSHIPS: Array<{
  blocks: [CanvasBlockId, CanvasBlockId];
  description: string;
  weight: number;
}> = [
  {
    blocks: ["customerSegments", "channels"],
    description: "Do channels effectively reach the customer segments?",
    weight: 1.0,
  },
  {
    blocks: ["customerSegments", "valuePropositions"],
    description: "Does the value proposition address segment needs?",
    weight: 1.0,
  },
  {
    blocks: ["customerSegments", "revenueStreams"],
    description: "Can the segments afford and accept the pricing model?",
    weight: 0.9,
  },
  {
    blocks: ["valuePropositions", "channels"],
    description: "Do channels support delivering the value proposition?",
    weight: 0.8,
  },
  {
    blocks: ["keyPartners", "keyActivities"],
    description: "Do partners enable the key activities?",
    weight: 0.7,
  },
  {
    blocks: ["keyResources", "costStructure"],
    description: "Does cost structure reflect the required resources?",
    weight: 0.7,
  },
  {
    blocks: ["customerRelationships", "channels"],
    description: "Do relationship types match channel capabilities?",
    weight: 0.6,
  },
];

// ============================================
// Service Implementation
// ============================================

class CanvasIntelligenceService {
  private static instance: CanvasIntelligenceService;

  private constructor() {
    return;
  }

  static getInstance(): CanvasIntelligenceService {
    if (!CanvasIntelligenceService.instance) {
      CanvasIntelligenceService.instance = new CanvasIntelligenceService();
    }
    return CanvasIntelligenceService.instance;
  }

  // ============================================
  // Main Analysis Entry Point
  // ============================================

  /**
   * Run full analysis on a canvas
   */
  async analyzeCanvas(
    workspaceCode: string,
    includeEvolution: boolean = true,
  ): Promise<CanvasIntelligenceResult> {
    logger.info("Starting canvas analysis", {
      workspaceCode,
      includeEvolution,
    });

    // 1. Fetch workspace
    const workspace = await this.getWorkspace(workspaceCode);
    if (!workspace) {
      throw new Error(`Workspace not found: ${workspaceCode}`);
    }

    // 2. Run parallel analyses (coherence and depth use AI, flags is sync)
    const [coherence, depth] = await Promise.all([
      this.analyzeCoherence(workspace.bmcData),
      this.analyzeDepth(workspace.bmcData),
    ]);
    const flags = this.analyzeFlags(workspace.bmcData, workspace);

    // 3. Evolution analysis (requires history)
    let evolution: EvolutionAnalysis | null = null;
    if (includeEvolution && workspace.versions.length > 1) {
      evolution = this.analyzeEvolution(workspace);
    }

    // 4. Compute composite scores
    const scores = this.computeScores(coherence, depth, evolution, flags);

    // 5. Generate educator summary
    const summary = this.generateSummary(coherence, depth, evolution, flags);

    const result: CanvasIntelligenceResult = {
      workspaceCode,
      analyzedAt: new Date(),
      canvasVersion:
        workspace.versions.length > 0
          ? (workspace.versions.at(-1)?.id ?? "initial")
          : "initial",
      coherence,
      depth,
      evolution,
      flags,
      scores,
      summary,
    };

    // 6. Cache result
    await this.cacheAnalysis(workspaceCode, result);

    logger.info("Canvas analysis complete", {
      workspaceCode,
      overallScore: scores.overall,
    });

    return result;
  }

  // ============================================
  // Coherence Analysis
  // ============================================

  private async analyzeCoherence(
    bmcData: CanvasState,
  ): Promise<CoherenceAnalysis> {
    const relationships: CoherenceRelationship[] = [];
    const issues: CoherenceAnalysis["topIssues"] = [];

    for (const rel of COHERENCE_RELATIONSHIPS) {
      const [block1, block2] = rel.blocks;
      const content1 = bmcData[block1] || "";
      const content2 = bmcData[block2] || "";

      // Skip if either block is empty
      if (!content1.trim() || !content2.trim()) {
        relationships.push({
          blocks: rel.blocks,
          score: 0,
          status: "weak",
          issue: `One or both blocks are empty`,
        });
        continue;
      }

      const analysis = await this.checkCoherenceRelationship(
        block1,
        content1,
        block2,
        content2,
        rel.description,
      );

      relationships.push({
        blocks: rel.blocks,
        score: analysis.score,
        status: analysis.status,
        issue: analysis.issue,
        suggestion: analysis.suggestion,
      });

      if (analysis.status === "contradictory" || analysis.status === "weak") {
        issues.push({
          severity:
            analysis.status === "contradictory" ? "critical" : "warning",
          message:
            analysis.issue || `Misalignment between ${block1} and ${block2}`,
          affectedBlocks: rel.blocks,
          suggestion: analysis.suggestion,
        });
      }
    }

    // Calculate overall score
    const totalWeight = COHERENCE_RELATIONSHIPS.reduce(
      (sum, r) => sum + r.weight,
      0,
    );
    const weightedSum = relationships.reduce((sum, r, i) => {
      const weight = COHERENCE_RELATIONSHIPS[i]?.weight ?? 1;
      return sum + r.score * weight;
    }, 0);
    const overallScore = Math.round(weightedSum / totalWeight);

    return {
      overallScore,
      relationships,
      topIssues: issues
        .sort((a, b) => {
          const severityOrder = { critical: 0, warning: 1, suggestion: 2 };
          return severityOrder[a.severity] - severityOrder[b.severity];
        })
        .slice(0, 5),
    };
  }

  private async checkCoherenceRelationship(
    block1: CanvasBlockId,
    content1: string,
    block2: CanvasBlockId,
    content2: string,
    checkDescription: string,
  ): Promise<{
    score: number;
    status: CoherenceRelationship["status"];
    issue?: string;
    suggestion?: string;
  }> {
    const prompt = `You are analyzing a Business Model Canvas for logical coherence.

Block 1 - ${this.formatBlockName(block1)}:
"${content1}"

Block 2 - ${this.formatBlockName(block2)}:
"${content2}"

Analysis Question: ${checkDescription}

Analyze the logical alignment between these two blocks. Consider:
1. Do they tell a consistent story?
2. Are there any contradictions?
3. Does the content of one block support/enable the other?

Return ONLY a JSON object (no markdown, no explanation):
{
  "score": <number 0-100>,
  "status": "<strong|moderate|weak|contradictory>",
  "issue": "<string or null if no issue>",
  "suggestion": "<string or null if no suggestion>"
}`;

    try {
      const response = await this.callGemini(prompt);
      const parsed = JSON.parse(response) as {
        score: number;
        status: CoherenceRelationship["status"];
        issue?: string;
        suggestion?: string;
      };
      return parsed;
    } catch (error) {
      logger.error("Coherence check failed", { block1, block2, error });
      return {
        score: 50,
        status: "moderate",
        issue: "Unable to analyze relationship",
      };
    }
  }

  // ============================================
  // Depth Analysis
  // ============================================

  private async analyzeDepth(bmcData: CanvasState): Promise<DepthAnalysis> {
    const prompt = `You are analyzing a Business Model Canvas for depth of understanding.

Customer Segments:
"${bmcData.customerSegments || "(empty)"}"

Value Propositions:
"${bmcData.valuePropositions || "(empty)"}"

Customer Relationships:
"${bmcData.customerRelationships || "(empty)"}"

Key Activities:
"${bmcData.keyActivities || "(empty)"}"

Analyze the depth of customer understanding shown in this canvas.

Score each dimension 0-100:

1. SPECIFICITY: How specific and actionable are the segments?
   - 90-100: Named companies, exact titles, specific criteria
   - 70-89: Clear criteria, would know customer when you see them
   - 50-69: General industry/demographic, some criteria
   - 30-49: Broad categories, vague descriptions
   - 0-29: "Everyone", "businesses", undefined

2. CUSTOMER_EVIDENCE: How much customer evidence is present?
   - 90-100: Quotes, interview data, survey results cited
   - 70-89: References to customer conversations
   - 50-69: Some indication of customer contact
   - 30-49: Assumptions stated as assumptions
   - 0-29: Pure assumption presented as fact

3. COMPETITIVE_AWARENESS: How well do they understand alternatives?
   - 90-100: Specific competitors named with positioning
   - 70-89: Category alternatives acknowledged
   - 50-69: Generic "competition exists"
   - 30-49: Dismissive of competition
   - 0-29: Claims no competition exists

Return ONLY a JSON object (no markdown):
{
  "overallScore": <number 0-100>,
  "dimensions": {
    "specificity": {
      "score": <number>,
      "evidence": ["<quotes showing specificity>"],
      "genericStatements": ["<statements that need improvement>"]
    },
    "customerEvidence": {
      "score": <number>,
      "evidenceCited": ["<references to real customer data>"],
      "assumptionsMadeAsFact": ["<assumptions presented as facts>"]
    },
    "competitiveAwareness": {
      "score": <number>,
      "competitorsMentioned": ["<competitor names>"],
      "blindSpots": ["<areas where competition is ignored>"]
    }
  },
  "toDeepen": [
    {
      "block": "<block name>",
      "currentState": "<what they wrote>",
      "suggestion": "<how to improve>",
      "questionToAnswer": "<question that would deepen understanding>"
    }
  ]
}`;

    try {
      const response = await this.callGemini(prompt);
      const parsed = JSON.parse(response) as DepthAnalysis;
      return parsed;
    } catch (error) {
      logger.error("Depth analysis failed", { error });
      return {
        overallScore: 50,
        dimensions: {
          specificity: { score: 50, evidence: [], genericStatements: [] },
          customerEvidence: {
            score: 50,
            evidenceCited: [],
            assumptionsMadeAsFact: [],
          },
          competitiveAwareness: {
            score: 50,
            competitorsMentioned: [],
            blindSpots: [],
          },
        },
        toDeepen: [],
      };
    }
  }

  // ============================================
  // Evolution Analysis
  // ============================================

  private analyzeEvolution(workspace: Workspace): EvolutionAnalysis {
    const versions = workspace.versions || [];
    if (versions.length < 2) {
      return this.getEmptyEvolutionAnalysis();
    }

    // Calculate time span
    const timestamps = versions.map((v) => new Date(v.timestamp).getTime());
    const first = new Date(Math.min(...timestamps));
    const last = new Date(Math.max(...timestamps));
    const daySpan = Math.ceil(
      (last.getTime() - first.getTime()) / (1000 * 60 * 60 * 24),
    );

    // Detect pivots by comparing consecutive versions
    const pivots = this.detectPivots(versions);

    // Analyze edit patterns
    const editsPerDay = versions.length / Math.max(daySpan, 1);
    const pattern = this.categorizeEditPattern(versions);

    // Check for stagnation
    const daysSinceLastEdit = Math.ceil(
      (Date.now() - last.getTime()) / (1000 * 60 * 60 * 24),
    );

    // Check for last-minute rush
    const recentEdits = versions.filter((v) => {
      const editTime = new Date(v.timestamp).getTime();
      return Date.now() - editTime < 24 * 60 * 60 * 1000;
    });
    const percentLast24h = (recentEdits.length / versions.length) * 100;

    return {
      snapshotCount: versions.length,
      timeSpan: {
        first,
        last,
        activeDays: daySpan,
      },
      editVelocity: {
        editsPerDay,
        pattern,
      },
      blockChanges: this.analyzeBlockChanges(versions),
      pivots,
      qualityTrend: {
        coherenceTrend: [],
        depthTrend: [],
        direction: "stable",
      },
      stagnationRisk: {
        isStagnant: daysSinceLastEdit > 7,
        daysSinceSubstantiveEdit: daysSinceLastEdit,
        stuckBlocks: [],
      },
      lastMinuteRisk: {
        percentEditsLast24h: percentLast24h,
        percentEditsLastWeek: 0,
        isRushed: percentLast24h > 50,
      },
    };
  }

  private getEmptyEvolutionAnalysis(): EvolutionAnalysis {
    return {
      snapshotCount: 0,
      timeSpan: { first: new Date(), last: new Date(), activeDays: 0 },
      editVelocity: { editsPerDay: 0, pattern: "steady" },
      blockChanges: [],
      pivots: [],
      qualityTrend: { coherenceTrend: [], depthTrend: [], direction: "stable" },
      stagnationRisk: {
        isStagnant: false,
        daysSinceSubstantiveEdit: 0,
        stuckBlocks: [],
      },
      lastMinuteRisk: {
        percentEditsLast24h: 0,
        percentEditsLastWeek: 0,
        isRushed: false,
      },
    };
  }

  private categorizeEditPattern(
    versions: Version[],
  ): "steady" | "burst" | "declining" | "increasing" {
    if (versions.length < 3) {
      return "steady";
    }

    // Analyze distribution of edits over time
    const timestamps = versions
      .map((v) => new Date(v.timestamp).getTime())
      .sort();
    const gaps = timestamps.slice(1).map((t, i) => t - (timestamps[i] ?? 0));
    const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const variance =
      gaps.reduce((sum, g) => sum + Math.pow(g - avgGap, 2), 0) / gaps.length;
    const stdDev = Math.sqrt(variance);

    // High variance = burst pattern
    if (stdDev > avgGap * 1.5) {
      return "burst";
    }

    // Check trend
    const firstHalfGaps = gaps.slice(0, Math.floor(gaps.length / 2));
    const secondHalfGaps = gaps.slice(Math.floor(gaps.length / 2));
    const firstAvg =
      firstHalfGaps.reduce((a, b) => a + b, 0) / firstHalfGaps.length;
    const secondAvg =
      secondHalfGaps.reduce((a, b) => a + b, 0) / secondHalfGaps.length;

    if (secondAvg < firstAvg * 0.7) {
      return "increasing";
    }
    if (secondAvg > firstAvg * 1.5) {
      return "declining";
    }
    return "steady";
  }

  private detectPivots(versions: Version[]): EvolutionAnalysis["pivots"] {
    const pivots: EvolutionAnalysis["pivots"] = [];
    const pivotBlocks: CanvasBlockId[] = [
      "customerSegments",
      "valuePropositions",
      "revenueStreams",
    ];

    for (let i = 1; i < versions.length; i++) {
      const prev = versions[i - 1];
      const curr = versions[i];
      if (!prev || !curr) {
        continue;
      }

      const changedBlocks: CanvasBlockId[] = [];
      for (const block of pivotBlocks) {
        const prevContent = prev.bmcData?.[block] ?? "";
        const currContent = curr.bmcData?.[block] ?? "";

        // Simple change detection - significant length or content change
        const lengthChange = Math.abs(currContent.length - prevContent.length);
        const isSignificant =
          lengthChange > prevContent.length * 0.3 ||
          currContent !== prevContent;

        if (isSignificant && currContent !== prevContent) {
          changedBlocks.push(block);
        }
      }

      if (changedBlocks.length >= 2) {
        pivots.push({
          date: new Date(curr.timestamp),
          type: changedBlocks.includes("customerSegments")
            ? "customer"
            : "value_prop",
          magnitude: changedBlocks.length >= 3 ? "major" : "minor",
          interpretation: `Significant changes to ${changedBlocks.join(", ")}`,
          blocksAffected: changedBlocks,
        });
      }
    }

    return pivots;
  }

  private analyzeBlockChanges(
    versions: Version[],
  ): EvolutionAnalysis["blockChanges"] {
    const blocks: CanvasBlockId[] = [
      "keyPartners",
      "keyActivities",
      "valuePropositions",
      "customerRelationships",
      "customerSegments",
      "keyResources",
      "channels",
      "costStructure",
      "revenueStreams",
    ];

    return blocks.map((block) => {
      const changes = versions.filter((v, i) => {
        if (i === 0) {
          return false;
        }
        const prevVersion = versions[i - 1];
        if (!prevVersion) {
          return false;
        }
        return v.bmcData?.[block] !== prevVersion.bmcData?.[block];
      });

      return {
        block,
        changeCount: changes.length,
        netDirection: changes.length === 0 ? "unchanged" : "refined",
        significantChanges: [],
      };
    });
  }

  // ============================================
  // Flag Analysis
  // ============================================

  private analyzeFlags(
    bmcData: CanvasState,
    workspace: Workspace,
  ): FlagAnalysis {
    const flags: FlagAnalysis["flags"] = [];

    // Check for empty/minimal content
    const filledBlocks = Object.values(bmcData).filter(
      (v) => v && v.trim().length > 10,
    );
    if (filledBlocks.length < 5) {
      flags.push({
        type: "disconnected_blocks",
        severity: "warning",
        confidence: 0.9,
        evidence: `Only ${filledBlocks.length}/9 blocks have substantial content`,
        affectedBlocks: [],
        suggestion: "Fill in remaining blocks to create a complete canvas",
      });
    }

    // Check for last-minute edits
    const versions = workspace.versions || [];
    if (versions.length > 0) {
      const lastVersion = versions.at(-1);
      const hoursSinceCreation = workspace.createdAt
        ? (Date.now() - new Date(workspace.createdAt).getTime()) /
          (1000 * 60 * 60)
        : 0;

      // lastVersion check for TypeScript safety (used in calculating rush patterns)
      if (!lastVersion) {
        return { flags, overallRiskLevel: "low" };
      }

      const recentEdits = versions.filter((v) => {
        const editTime = new Date(v.timestamp).getTime();
        return Date.now() - editTime < 24 * 60 * 60 * 1000;
      });

      if (
        recentEdits.length / versions.length > 0.7 &&
        hoursSinceCreation > 72
      ) {
        flags.push({
          type: "last_minute_rush",
          severity: "warning",
          confidence: 0.8,
          evidence: `${Math.round((recentEdits.length / versions.length) * 100)}% of edits in last 24 hours`,
          affectedBlocks: [],
          suggestion: "Consider encouraging more consistent work patterns",
        });
      }
    }

    // Check for over-claiming (certainty without evidence)
    const overClaimingCheck = this.checkForOverClaiming(bmcData);
    if (overClaimingCheck) {
      flags.push(overClaimingCheck);
    }

    // Determine overall risk level
    const criticalFlags = flags.filter((f) => f.severity === "critical");
    const warningFlags = flags.filter((f) => f.severity === "warning");

    let overallRiskLevel: FlagAnalysis["overallRiskLevel"] = "low";
    if (criticalFlags.length > 0) {
      overallRiskLevel = "high";
    } else if (warningFlags.length >= 2) {
      overallRiskLevel = "moderate";
    }

    return { flags, overallRiskLevel };
  }

  private checkForOverClaiming(
    bmcData: CanvasState,
  ): FlagAnalysis["flags"][0] | null {
    const valueProps = bmcData.valuePropositions || "";

    // Simple heuristic: look for absolute claims without evidence
    const overClaimPatterns = [
      /\b(only|best|first|revolutionary|disruptive|unique)\b/i,
      /\b(everyone|all customers|everybody)\b/i,
      /\bno competition\b/i,
      /\b(guaranteed|always|never fails)\b/i,
    ];

    const matches = overClaimPatterns.filter((p) => p.test(valueProps));
    if (matches.length >= 2) {
      return {
        type: "over_claiming",
        severity: "info",
        confidence: 0.7,
        evidence: "Value proposition contains multiple absolute claims",
        affectedBlocks: ["valuePropositions"],
        suggestion: "Consider adding evidence or qualifying claims",
      };
    }

    return null;
  }

  // ============================================
  // Scoring & Summary
  // ============================================

  private computeScores(
    coherence: CoherenceAnalysis,
    depth: DepthAnalysis,
    evolution: EvolutionAnalysis | null,
    flags: FlagAnalysis,
  ): AnalysisScores {
    // Weight the components
    const weights = {
      coherence: 0.35,
      depth: 0.4,
      evolution: 0.15,
      flagPenalty: 0.1,
    };

    const evolutionScore = evolution
      ? Math.max(
          0,
          100 -
            (evolution.stagnationRisk.isStagnant ? 30 : 0) -
            (evolution.lastMinuteRisk.isRushed ? 20 : 0),
        )
      : 70;

    const flagPenalty = flags.flags.reduce((penalty, flag) => {
      if (flag.severity === "critical") {
        return penalty + 15;
      }
      if (flag.severity === "warning") {
        return penalty + 5;
      }
      return penalty + 2;
    }, 0);

    const overall = Math.round(
      coherence.overallScore * weights.coherence +
        depth.overallScore * weights.depth +
        evolutionScore * weights.evolution -
        flagPenalty * weights.flagPenalty,
    );

    // Determine trend
    let trend: AnalysisScores["trend"] = "stable";
    if (evolution) {
      if (evolution.qualityTrend.direction === "improving") {
        trend = "improving";
      } else if (evolution.qualityTrend.direction === "declining") {
        trend = "declining";
      }
    }

    return {
      overall: Math.max(0, Math.min(100, overall)),
      coherence: coherence.overallScore,
      depth: depth.overallScore,
      evolution: evolutionScore,
      trend,
    };
  }

  private generateSummary(
    coherence: CoherenceAnalysis,
    depth: DepthAnalysis,
    evolution: EvolutionAnalysis | null,
    flags: FlagAnalysis,
  ): EducatorSummary {
    const strengths: string[] = [];
    const concerns: string[] = [];
    const suggestedQuestions: string[] = [];

    // Identify strengths
    if (coherence.overallScore >= 80) {
      strengths.push("Strong logical coherence across canvas blocks");
    }
    if (depth.dimensions.specificity.score >= 70) {
      strengths.push("Well-defined customer segments");
    }
    if (depth.dimensions.customerEvidence.score >= 70) {
      strengths.push("Good evidence of customer research");
    }
    if (evolution && evolution.pivots.length > 0) {
      strengths.push(
        `Shows iterative thinking (${evolution.pivots.length} pivot(s) detected)`,
      );
    }

    // Identify concerns
    coherence.topIssues.slice(0, 2).forEach((issue) => {
      concerns.push(issue.message);
    });
    if (depth.dimensions.customerEvidence.score < 50) {
      concerns.push("Limited evidence of customer validation");
    }
    if (evolution?.stagnationRisk.isStagnant) {
      concerns.push(
        `No substantive edits in ${evolution.stagnationRisk.daysSinceSubstantiveEdit} days`,
      );
    }
    flags.flags
      .filter((f) => f.severity !== "info")
      .forEach((flag) => {
        concerns.push(flag.evidence);
      });

    // Generate suggested questions
    depth.toDeepen.slice(0, 3).forEach((item) => {
      suggestedQuestions.push(item.questionToAnswer);
    });
    if (suggestedQuestions.length === 0) {
      suggestedQuestions.push(
        "What surprised you most from customer conversations?",
      );
      suggestedQuestions.push(
        "Who are the three most important customers to reach first?",
      );
    }

    // Determine priority level
    let priorityLevel: EducatorSummary["priorityLevel"] = "on_track";
    if (flags.overallRiskLevel === "high" || concerns.length >= 3) {
      priorityLevel = "intervene";
    } else if (flags.overallRiskLevel === "moderate" || concerns.length >= 2) {
      priorityLevel = "monitor";
    }

    return {
      strengths: strengths.slice(0, 4),
      concerns: concerns.slice(0, 4),
      suggestedQuestions: suggestedQuestions.slice(0, 3),
      priorityLevel,
    };
  }

  // ============================================
  // Utility Methods
  // ============================================

  private async getWorkspace(workspaceCode: string): Promise<Workspace | null> {
    if (!db) {
      return null;
    }
    const docRef = doc(db, "workspaces", workspaceCode);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) {
      return null;
    }
    return docSnap.data() as Workspace;
  }

  private async cacheAnalysis(
    workspaceCode: string,
    result: CanvasIntelligenceResult,
  ): Promise<void> {
    const firestore = requireFirestore();
    await setDoc(doc(firestore, "canvasAnalyses", workspaceCode), {
      ...result,
      analyzedAt: serverTimestamp(),
    });
  }

  private formatBlockName(block: CanvasBlockId): string {
    const names: Record<CanvasBlockId, string> = {
      keyPartners: "Key Partners",
      keyActivities: "Key Activities",
      valuePropositions: "Value Propositions",
      customerRelationships: "Customer Relationships",
      customerSegments: "Customer Segments",
      keyResources: "Key Resources",
      channels: "Channels",
      costStructure: "Cost Structure",
      revenueStreams: "Revenue Streams",
    };
    return names[block] || block;
  }

  private async callGemini(prompt: string): Promise<string> {
    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY not configured");
    }

    const response = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.statusText}`);
    }

    interface GeminiResponse {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
          }>;
        };
      }>;
    }

    const data = (await response.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error("No response from Gemini");
    }

    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return jsonMatch?.[0] ?? text;
  }

  // ============================================
  // Cohort-Level Methods
  // ============================================

  /**
   * Get analysis summaries for all students in a workspace
   */
  getCohortAnalyses(edWorkspaceCode: string): StudentAnalysisSummary[] {
    // TODO: Implement cohort-level analysis fetching
    logger.info("getCohortAnalyses not yet implemented", { edWorkspaceCode });
    return [];
  }

  /**
   * Generate intervention triggers for a cohort
   */
  generateInterventionTriggers(edWorkspaceCode: string): InterventionTrigger[] {
    // TODO: Implement intervention trigger generation
    logger.info("generateInterventionTriggers not yet implemented", {
      edWorkspaceCode,
    });
    return [];
  }

  /**
   * Get cohort-wide analytics
   */
  getCohortAnalytics(edWorkspaceCode: string): CohortAnalytics | null {
    // TODO: Implement cohort analytics
    logger.info("getCohortAnalytics not yet implemented", { edWorkspaceCode });
    return null;
  }
}

export const canvasIntelligenceService =
  CanvasIntelligenceService.getInstance();
