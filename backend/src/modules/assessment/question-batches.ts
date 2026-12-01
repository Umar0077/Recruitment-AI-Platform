import { createHash } from "node:crypto";
import { FINDINGS_SCHEMA, PROMPT_VERSION, validateFindings, validateSchema, type Findings, type QuestionFinding, type Rubric } from "./contracts";

export interface BatchInput {
  questionId: string; sessionQuestionId: string; answerId: string;
  question: string; category: string; answer: string; referenceVersion: string;
  rubric: { rubricId: string; version: number; content: Rubric };
}
export interface Checkpoint {
  inputHash: string; source: BatchInput; finding: QuestionFinding; requestId: string;
}
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)]));
  return value;
}
export function inputHash(input: BatchInput, model: string) {
  return createHash("sha256").update(JSON.stringify(canonical({ input, model, promptVersion: PROMPT_VERSION }))).digest("hex");
}
export function combineFindings(questions: QuestionFinding[]): Findings {
  return { questions, summary: {
    observedStrengths: [...new Set(questions.flatMap(q => q.strengths.map(o => o.observation)))],
    areasForHRReview: [...new Set(questions.flatMap(q => q.reviewPoints.map(o => o.observation)))],
    limitations: [...new Set(questions.flatMap(q => q.limitations))], requiresHumanReview: true,
  } };
}
// Keep the full report's historical validation contract. New requests ask for one
// finding only; the summary is assembled from validated observations, without another call.
export const QUESTION_SCHEMA = structuredClone(FINDINGS_SCHEMA.properties!.questions.items!);
for (const [key, schema] of Object.entries(QUESTION_SCHEMA.properties!)) {
  if (schema.type === "array") schema.maxItems = ["observedConcepts", "missingKeyPoints"].includes(key) ? 10 : key === "reviewPoints" ? 5 : 3;
}
export function validateQuestion(value: unknown, input: BatchInput): QuestionFinding {
  // Validate structure before reading arrays in combineFindings.
  validateSchema(value, QUESTION_SCHEMA);
  const emptySummary = { observedStrengths: [], areasForHRReview: [], limitations: [], requiresHumanReview: true };
  return validateFindings({ questions: [value], summary: emptySummary }, [input]).questions[0]!;
}
export function restoreCheckpoints(value: unknown, inputs: BatchInput[], model: string): Checkpoint[] {
  const checkpoints = (value as { checkpoints?: Checkpoint[] } | null)?.checkpoints ?? [];
  if (!Array.isArray(checkpoints)) throw new Error("CHECKPOINT_INPUT_CHANGED");
  const seen = new Set<string>();
  return checkpoints.map(checkpoint => {
    const input = inputs.find(i => i.questionId === checkpoint.source?.questionId);
    if (!input || seen.has(input.questionId)) throw new Error("CHECKPOINT_INPUT_CHANGED");
    const expected = inputHash(input, model);
    // JSONB reorders object keys. Accept the initial insertion-order fingerprint
    // only if it matches the current exact input AND canonical stored source.
    const legacy = createHash("sha256").update(JSON.stringify({ input, model, promptVersion: PROMPT_VERSION })).digest("hex");
    if ((checkpoint.inputHash !== expected && checkpoint.inputHash !== legacy) || expected !== inputHash(checkpoint.source, model)) throw new Error("CHECKPOINT_INPUT_CHANGED");
    validateQuestion(checkpoint.finding, input);
    seen.add(input.questionId);
    return { ...checkpoint, inputHash: expected };
  });
}
export function compactQuestion(input: BatchInput) {
  const { questionId, question, category, answer, rubric } = input;
  // NLP remains stored in PostgreSQL; lexical diagnostics are not factual evidence.
  return { questionId, question, category, answer, rubric: rubric.content };
}
