import type { InterviewConsent } from "@prisma/client";
import { requireRecordingConsent, RECORDING_CONSENT_VERSION } from "../../src/modules/recordings/consent";
const valid = { id: "current", sessionId: "session", candidateId: "candidate", policyReference: "policy", consentVersion: RECORDING_CONSENT_VERSION, screenGranted: true, microphoneGranted: true, cameraGranted: true, withdrawnAt: null, alternativeRequestedAt: null } as InterviewConsent;
describe("server recording consent authority", () => {
  it("accepts only the candidate/session/current policy record", () => expect(requireRecordingConsent(valid,"session","candidate","policy",true,"current")).toBe(valid));
  it.each([null, {...valid,withdrawnAt:new Date()}, {...valid,sessionId:"wrong"}, {...valid,candidateId:"wrong"}, {...valid,policyReference:"old"}, {...valid,consentVersion:"old"}, {...valid,screenGranted:false}, {...valid,microphoneGranted:false}, {...valid,cameraGranted:false}, {...valid,alternativeRequestedAt:new Date()}])("rejects missing, withdrawn, mismatched and incomplete consent", consent => expect(()=>requireRecordingConsent(consent,"session","candidate","policy",true,"current")).toThrow(/Review recording consent/));
  it("rejects a stale ID even when a fresh valid record exists",()=>expect(()=>requireRecordingConsent(valid,"session","candidate","policy",true,"old")).toThrow());
  it("accepts fresh re-consent without reviving withdrawn history",()=>expect(requireRecordingConsent({...valid,id:"new"},"session","candidate","policy",true,"new").id).toBe("new"));
});
