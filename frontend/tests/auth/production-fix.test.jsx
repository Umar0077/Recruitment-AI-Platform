import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/auth-provider", () => ({
  useAuth: () => ({ profile: { permissions: ["interviews:review", "assessments:read"], roles: ["HR_MANAGER"], isStaff: true } }),
}));
vi.mock("@/lib/api/client", () => ({
  apiRequest: vi.fn().mockResolvedValue({ data: { recordings: [] } }),
}));

import { AssessmentAnalysis } from "@/components/api/admin/assessment-analysis";

afterEach(() => {
  cleanup();
});

describe("AssessmentAnalysis Overall & Question-Wise Evaluation", () => {
  it("renders Overall Interview Answer Analysis and marks subjective questions as Not Applicable / Human Review Required", () => {
    const report = {
      id: "rep-1",
      sessionId: "iv-1",
      version: 1,
      status: "COMPLETED",
      phase: "HUMAN_REVIEW_REQUIRED",
      isSample: false,
      generatedAt: "2026-11-27T12:00:00Z",
      createdAt: "2026-11-27T11:50:00Z",
      summary: "Evidence-based observations require human review.",
      notice: null,
      model: "approved/model",
      criteria: [],
      observations: [],
      overallAnalysis: {
        overallRelevancePercentage: 88,
        overallRelevanceLabel: "High Relevance",
        overallAccuracyPercentage: null,
        overallAccuracyLabel: "Not Applicable — Human Review Required",
        overallCompletenessPercentage: 75,
        questionsEvaluated: 2,
        totalQuestions: 2,
        objectivelyAssessableCount: 0,
        questionsRequiringHumanReview: 2,
        rubricVersion: "v1",
        assessmentStatus: "COMPLETED",
        lastGeneratedAt: "2026-11-27T12:00:00Z",
        limitations: [],
      },
      findings: {
        questions: [
          {
            questionId: "FE-001",
            relevance: "highly_relevant",
            relevanceScore: 4,
            objectivelyAssessable: false,
            accuracyStatus: "not_objectively_verifiable",
            accuracyScore: null,
            completenessStatus: "complete",
            observedConcepts: ["FE campaign experience"],
            missingKeyPoints: [],
            strengths: [{ observation: "Clear campaign history", evidence: "I worked 2 years on FE" }],
            reviewPoints: [],
            suggestedFollowUps: ["Verify previous employer campaign metrics."],
            limitations: ["Self-reported experience is not independently verified."],
          },
          {
            questionId: "FE-003",
            relevance: "relevant",
            relevanceScore: 3,
            objectivelyAssessable: false,
            accuracyStatus: "not_objectively_verifiable",
            accuracyScore: null,
            completenessStatus: "partial",
            observedConcepts: ["Trust building"],
            missingKeyPoints: ["Explicit confirmation step before closing"],
            strengths: [{ observation: "Listens to customer concern", evidence: "I ask why they hesitate" }],
            reviewPoints: [],
            suggestedFollowUps: [],
            limitations: [],
          },
        ],
        summary: {
          observedStrengths: ["Clear campaign history", "Listens to customer concern"],
          areasForHRReview: [],
          limitations: ["Self-reported experience is not independently verified."],
          requiresHumanReview: true,
        },
      },
    };

    const interview = {
      interviewId: "iv-1",
      applicationId: "app-1",
      reference: "INT-11111111",
      status: "SUBMITTED",
      candidateTrack: "EXPERIENCED_FE_CLOSER",
      jobRole: { id: "r-1", code: "FE-CLOSER", title: "FE Closer", track: "EXPERIENCED_FE_CLOSER" },
      questionSetVersion: "HR-FE-V1",
      totalQuestions: 2,
      completedQuestions: 2,
      nextQuestion: null,
      startedAt: "2026-11-27T11:40:00Z",
      submittedAt: "2026-11-27T11:49:00Z",
      completedAt: "2026-11-27T11:49:00Z",
      expiresAt: "2026-11-29T11:40:00Z",
      remainingSeconds: 0,
      lastActivityAt: null,
      confirmedAnswers: [],
      candidate: { id: "c-1", fullName: "Fictional Candidate", category: "EXPERIENCED_FE_CLOSER" },
      invitedAt: "2026-11-27T11:00:00Z",
      isSample: false,
      questions: [
        { code: "FE-001", position: 1, category: "Experience", text: "Tell us about your FE experience.", responseSeconds: 90, answer: { transcript: "I worked 2 years on FE.", source: "SPEECH_TO_TEXT", responseDurationSec: 40, confirmedAt: "2026-11-27T11:45:00Z", questionTextSnapshot: "Tell us about your FE experience." } },
        { code: "FE-003", position: 2, category: "Objection Handling", text: "How do you handle trust objections?", responseSeconds: 90, answer: { transcript: "I ask why they hesitate.", source: "SPEECH_TO_TEXT", responseDurationSec: 30, confirmedAt: "2026-11-27T11:48:00Z", questionTextSnapshot: "How do you handle trust objections?" } },
      ],
    };

    render(<AssessmentAnalysis report={report} interview={interview} refresh={vi.fn()} />);

    expect(screen.getByRole("heading", { name: /Overall Interview Answer Analysis/i })).toBeTruthy();
    expect(screen.getByText(/88% · High Relevance/i)).toBeTruthy();
    expect(screen.getByText(/Not Applicable — Human Review Required/i)).toBeTruthy();
    expect(screen.getByText(/Explicit confirmation step before closing/i)).toBeTruthy();
    expect(screen.getByText(/Verify previous employer campaign metrics/i)).toBeTruthy();
  });
});
