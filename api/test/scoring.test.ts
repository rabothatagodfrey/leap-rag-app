import { describe, expect, it } from "vitest";
import { scoreMatch } from "../src/lib/analysis.js";
import type { Match } from "../src/lib/analysis-schema.js";

type Proof = "proven" | "used" | "listed" | "missing";
const req = (
  kind: "skill" | "experience" | "qualification" | "other",
  importance: "must" | "nice",
  status: "match" | "partial" | "gap",
  proof: Proof,
  dealBreaker = false,
) => ({ requirement: "x", kind, importance, status, proof, evidence: "", dealBreaker });
const match = (requirements: ReturnType<typeof req>[], experience: number, impact: number): Match => ({
  jobTitle: "",
  company: "",
  summary: "",
  outlook: "",
  requirements,
  experience: { level: experience, reason: "", carriesOver: [] },
  impact: { level: impact, reason: "", examples: [] },
});

describe("callback chance: skills 50%, experience 30%, results 20%", () => {
  it("gives the maximum of 90 for a perfect fit", () => {
    const r = scoreMatch(match([req("skill", "must", "match", "proven")], 4, 4));
    expect(r).toMatchObject({ score: 100, chance: 90, verdict: "apply", breakdown: { skills: 100, experience: 100, impact: 100 } });
  });

  it("counts skills only listed on the resume for less than skills used at work", () => {
    const listed = scoreMatch(match([req("skill", "must", "match", "listed"), req("skill", "must", "match", "listed")], 3, 1));
    const used = scoreMatch(match([req("skill", "must", "match", "used"), req("skill", "must", "match", "used")], 3, 1));
    expect(listed.breakdown.skills).toBe(40);
    expect(used.breakdown.skills).toBe(80);
    expect(listed.chance).toBe(43);
    expect(used.chance).toBe(61);
    expect(listed.verdict).toBe("worth_a_try");
  });

  it("caps the chance at 20 when a deal-breaker (e.g. location) is missing", () => {
    const r = scoreMatch(match([req("skill", "must", "match", "proven"), req("other", "must", "gap", "missing", true)], 4, 3));
    expect(r.chance).toBe(20);
    expect(r.verdict).toBe("not_yet");
  });

  it("takes 10 off for a partly met deal-breaker", () => {
    const base = scoreMatch(match([req("skill", "must", "match", "proven")], 3, 3)).chance;
    const partial = scoreMatch(
      match([req("skill", "must", "match", "proven"), req("qualification", "must", "partial", "listed", true)], 3, 3),
    ).chance;
    expect(partial).toBe(base - 10);
  });

  it("never goes below 5", () => {
    expect(scoreMatch(match([req("skill", "must", "gap", "missing")], 0, 0)).chance).toBe(5);
  });

  it("weighs nice-to-haves at half a must-have", () => {
    const r = scoreMatch(match([req("skill", "must", "gap", "missing"), req("skill", "nice", "match", "proven")], 0, 0));
    expect(r.score).toBe(33); // 0.5 of 1.5
    expect(r.breakdown.skills).toBe(33);
    expect(r.chance).toBe(15); // 33 × 50% × 90%
  });

  it("gives the same answer for the same grades", () => {
    const m = match([req("skill", "must", "partial", "used"), req("experience", "must", "match", "used")], 2, 2);
    expect(scoreMatch(m)).toEqual(scoreMatch(m));
  });
});
