import type { Findings } from "./contracts";

export interface NlpQuestionMetric {
  questionId: string;
  lexicalSimilarity: number;
  semanticSimilarity: number | null;
  wordCount: number;
  completeness: string;
  conceptCoverage: { concept: string; status: string; evidence: string | null }[];
  limitations: string[];
}

export interface OverallAnalysisSummary {
  overallRelevancePercentage: number | null;
  overallRelevanceLabel: string;
  overallAccuracyPercentage: number | null;
  overallAccuracyLabel: string;
  overallCompletenessPercentage: number | null;
  questionsEvaluated: number;
  totalQuestions: number;
  objectivelyAssessableCount: number;
  questionsRequiringHumanReview: number;
  rubricVersion: string | null;
  assessmentStatus: string;
  lastGeneratedAt: string | null;
  limitations: string[];
}

function completenessToPercent(status: string): number {
  switch (status) {
    case "complete":
    case "detailed":
      return 100;
    case "partial":
    case "brief":
      return 50;
    case "incomplete":
    case "minimal":
      return 20;
    default:
      return 0;
  }
}

export function relevanceLabelFromPercent(pct: number | null): string {
  if (pct === null) return "Pending Evaluation";
  if (pct >= 80) return "High Relevance";
  if (pct >= 60) return "Relevant";
  if (pct >= 35) return "Partially Relevant";
  return "Low / Off-Topic";
}

export function computeOverallAnalysis(input: {
  status: string;
  generatedAt: Date | string | null;
  totalQuestions: number;
  findings?: Findings | null;
  nlp?: NlpQuestionMetric[] | null;
  rubricSnapshot?: { questionId: string; version: number }[] | null;
}): OverallAnalysisSummary {
  const rubricVersions = [...new Set((input.rubricSnapshot ?? []).map((r) => `v${r.version}`))];
  const rubricVersion = rubricVersions.length ? rubricVersions.join(", ") : null;
  const generatedIso =
    input.generatedAt instanceof Date ? input.generatedAt.toISOString() : input.generatedAt ?? null;

  if (input.findings?.questions?.length) {
    const qs = input.findings.questions;
    const relevanceAvg =
      qs.reduce((sum, q) => sum + Math.max(0, Math.min(4, q.relevanceScore ?? 0)) * 25, 0) / qs.length;
    const overallRelevancePercentage = Math.round(relevanceAvg);

    const assessable = qs.filter((q) => q.objectivelyAssessable && typeof q.accuracyScore === "number");
    const overallAccuracyPercentage = assessable.length
      ? Math.round(assessable.reduce((sum, q) => sum + (q.accuracyScore ?? 0), 0) / assessable.length)
      : null;
    const overallAccuracyLabel =
      overallAccuracyPercentage !== null
        ? `${overallAccuracyPercentage}% (${assessable.length}/${qs.length} objectively verifiable)`
        : "Not Applicable — Human Review Required";

    const overallCompletenessPercentage = Math.round(
      qs.reduce((sum, q) => sum + completenessToPercent(q.completenessStatus), 0) / qs.length,
    );

    const questionsRequiringHumanReview = qs.filter(
      (q) =>
        !q.objectivelyAssessable ||
        q.relevance === "insufficient_information" ||
        q.relevance === "off_topic" ||
        q.completenessStatus !== "complete" ||
        q.limitations.length > 0,
    ).length;

    const limitations = [...new Set([...(input.findings.summary.limitations ?? []), ...qs.flatMap((q) => q.limitations)])];

    return {
      overallRelevancePercentage,
      overallRelevanceLabel: relevanceLabelFromPercent(overallRelevancePercentage),
      overallAccuracyPercentage,
      overallAccuracyLabel,
      overallCompletenessPercentage,
      questionsEvaluated: qs.length,
      totalQuestions: input.totalQuestions || qs.length,
      objectivelyAssessableCount: assessable.length,
      questionsRequiringHumanReview,
      rubricVersion,
      assessmentStatus: input.status,
      lastGeneratedAt: generatedIso,
      limitations,
    };
  }

  const nlpRows = input.nlp ?? [];
  const overallCompletenessPercentage = nlpRows.length
    ? Math.round(nlpRows.reduce((sum, row) => sum + completenessToPercent(row.completeness), 0) / nlpRows.length)
    : null;
  const limitations = [...new Set(nlpRows.flatMap((row) => row.limitations ?? []))];

  return {
    overallRelevancePercentage: null,
    overallRelevanceLabel: input.status === "FAILED" ? "Evaluation Failed" : "Pending LLM Evaluation",
    overallAccuracyPercentage: null,
    overallAccuracyLabel: "Not Applicable — Human Review Required",
    overallCompletenessPercentage,
    questionsEvaluated: 0,
    totalQuestions: input.totalQuestions || nlpRows.length,
    objectivelyAssessableCount: 0,
    questionsRequiringHumanReview: input.totalQuestions || nlpRows.length,
    rubricVersion,
    assessmentStatus: input.status,
    lastGeneratedAt: generatedIso,
    limitations,
  };
}
