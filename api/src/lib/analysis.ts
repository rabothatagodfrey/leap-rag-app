import { env } from "../env.js";
import { generateObject } from "ai";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { analyses, gaps } from "../db/schema.js";
import { getModel, modelLabel, modelOptions, modelReasoning } from "./ai.js";
import { extrasSchema, matchSchema, type Match, type Verdict } from "./analysis-schema.js";

const system = () => `Today's date is ${new Date().toISOString().slice(0, 10)}. Dates up to today are in the past or present, not typos.
You are an honest, practical career coach and recruiter based in South Africa.
You compare a candidate's resume with a job post.
Judge people the way a good recruiter does: by the work they have actually done and whether it adapts to the new job, not by matching keywords.
Rules:
- Only use facts that are in the resume. Never invent experience, skills, dates or qualifications.
- Be specific and brief. Plain English, no buzzwords.
- Understand South African context: NQF levels, matric, diplomas, learnerships, SETA programmes.
- Answer straight away with the JSON. Do not write out your thinking.`;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}\n[...]` : s);

/**
 * Fit score, chance of hearing back and a recommendation.
 * - Fit: from the requirement list. Must-haves count double nice-to-haves; match 1, partial 0.5, gap 0.
 * - Chance: the AI's recruiter-style judgement of how the candidate's real work experience
 *   adapts to the job (not keyword matching). Deal-breakers still apply on top: a missing one
 *   (location, licence, required degree...) caps it hard, a partial one lowers it.
 *   Older checks without that judgement fall back to a chance worked out from the fit.
 */
export function scoreMatch(match: Match): { score: number; chance: number; verdict: Verdict } {
  const weight = { must: 1, nice: 0.5 } as const;
  const value = { match: 1, partial: 0.5, gap: 0 } as const;
  let total = 0;
  let got = 0;
  for (const r of match.requirements) {
    total += weight[r.importance];
    got += weight[r.importance] * value[r.status];
  }
  const score = total ? Math.round((got / total) * 100) : 0;

  const blockers = match.requirements.filter((r) => r.dealBreaker && r.status === "gap").length;
  const partialBlockers = match.requirements.filter((r) => r.dealBreaker && r.status === "partial").length;
  const mustGaps = match.requirements.filter((r) => r.importance === "must" && r.status === "gap" && !r.dealBreaker).length;

  const judged = match.experience?.callbackChance;
  let chance: number;
  if (typeof judged === "number") {
    chance = Math.min(90, judged) - partialBlockers * 10;
  } else {
    chance = Math.min(90, score) - partialBlockers * 10;
    chance -= Math.max(0, mustGaps - 2) * 5; // many missing must-haves add up, even if learnable
  }
  if (blockers > 0) chance = Math.min(chance, 20 - (blockers - 1) * 5);
  chance = Math.max(5, Math.round(chance));

  const anyGaps = match.requirements.some((r) => r.status !== "match");
  const verdict: Verdict =
    blockers > 0 || chance < 35 ? "not_yet" : chance < 60 ? "worth_a_try" : anyGaps ? "apply_with_gaps" : "apply";
  return { score, chance, verdict };
}

async function runMatch(resume: string, job: string) {
  const { object } = await generateObject({
    model: getModel(),
    schema: matchSchema,
    system: system(),
    temperature: 0.1,
    // Room for the answer, plus thinking if the model does it anyway
    maxOutputTokens: 8000,
    providerOptions: modelOptions(),
    reasoning: modelReasoning(),
    prompt: `List the requirements in this job post (up to 12, most important first) and check each one against the resume.
- importance "must" for required items, "nice" for advantageous or nice-to-have items.
- status "match" if the resume clearly shows it, "partial" if it shows some of it, "gap" if it doesn't.
- Count real work that adapts, even when the words differ. Doing the same kind of work with a different tool (e.g. Excel reports for Power BI dashboards, MySQL for PostgreSQL) is at least "partial", and "match" when the work clearly covers what the job needs. Years in a related role count toward experience requirements.
- evidence: a few words from the resume, or what is missing.
- Include location / right to work as a requirement when the post states where the job is based and the resume shows the candidate is elsewhere.
- dealBreaker: true ONLY for things that usually get an application rejected at screening (location or right to work, a legally required licence or registration, an explicitly required degree, or experience far below the minimum). Skills and tools that can be learned are never deal-breakers.

Then assess the candidate's experience:
- workDone: what they have really done at work (tasks, tools, scale, industry, level).
- carriesOver: up to 5 things they did that would help in this job, even if the post names different tools or titles.
- callbackChance: as a recruiter, how likely they are to be contacted after applying (5 to 90). Base it mainly on whether their actual experience could do this job: similar work, similar level, transferable skills, how quickly they could close the gaps. Missing keywords alone should not lower it much. A missing deal-breaker means 20 or less. Be honest: most applications to a popular role do not get a reply, so 80+ is only for a very strong, direct fit.
- chanceReason: one or two sentences explaining that chance.

JOB POST:
"""
${clip(job, 10_000)}
"""

RESUME:
"""
${clip(resume, 12_000)}
"""`,
  });
  return object;
}

async function runExtras(resume: string, match: Match) {
  const reqs = match.requirements
    .map((r) => `- [${r.status}] ${r.requirement} (${r.importance}) — ${r.evidence}`)
    .join("\n");
  const { object } = await generateObject({
    model: getModel(),
    schema: extrasSchema,
    system: system(),
    temperature: 0.3,
    maxOutputTokens: 9000,
    providerOptions: modelOptions(),
    reasoning: modelReasoning(),
    prompt: `The candidate is applying for: ${match.jobTitle}${match.company ? ` at ${match.company}` : ""}.
Requirement check:
${reqs}

Write:
1. resumeTips: up to 4 stronger ways to describe experience that IS in the resume, aimed at this job.
2. studyPlan: one item for each "gap" or "partial" requirement (most important first). Steps use well-known FREE resources by name (no links), e.g. freeCodeCamp, Khan Academy, Microsoft Learn, AWS Skill Builder, Google Digital Skills for Africa, YouTube channels. Keep weeks realistic.
3. interviewQuestions: 5 to 7 likely questions for this role, each with a hint for answering from the candidate's own experience.
4. askThem: 3 good questions the candidate can ask the interviewer.

RESUME:
"""
${clip(resume, 12_000)}
"""`,
  });
  return object;
}

function friendlyError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  // Full detail goes to the server log (Vercel: project → Logs) so we can see what really happened
  console.error("[analysis] failed:", msg, (err as { finishReason?: string })?.finishReason ?? "", err);
  if (/credit|insufficient|payment|402/i.test(msg)) {
    return "The AI service has run out of free credits for now. Try again later.";
  }
  if (/unauthori[sz]ed|unauthenticated|authentication|OIDC|api key|401|403/i.test(msg)) {
    return "The app couldn't sign in to the AI service. The site owner needs to check the AI Gateway setup.";
  }
  if (/rate limit|429|too many requests|quota|RESOURCE_EXHAUSTED/i.test(msg)) {
    return "The AI service is busy or has hit its free limit. Wait a minute and try again (if it keeps happening, the daily free limit is used up; it resets tomorrow).";
  }
  if (/ECONNREFUSED|fetch failed|Cannot connect/i.test(msg)) {
    return "Couldn't reach the AI model. If you're running locally, start LM Studio's server with the model loaded.";
  }
  const finish = (err as { finishReason?: string })?.finishReason;
  if (finish === "length") {
    return env.AI_PROVIDER === "lmstudio"
      ? "The AI model ran out of room before it finished. In LM Studio, turn off Thinking for the model (or raise its context length), then try again."
      : "The AI model ran out of room before it finished. Try again; if it keeps happening, the job post may be very long.";
  }
  if (/No object generated|could not parse|JSON/i.test(msg)) {
    return "The AI model gave an answer we couldn't read. Try again, or use a larger model.";
  }
  return "Something went wrong while checking this job. Try again.";
}

/** Runs both phases for an analysis row, saving progress as it goes. */
export async function runAnalysis(id: string, resumeText: string) {
  const [row] = await db.select().from(analyses).where(eq(analyses.id, id));
  if (!row) return;
  try {
    const match = await runMatch(resumeText, row.jobText);
    const { score, chance, verdict } = scoreMatch(match);
    await db
      .update(analyses)
      .set({
        status: "matched",
        jobTitle: match.jobTitle || row.jobTitle,
        company: match.company || row.company,
        score,
        chance,
        verdict,
        result: { match },
        model: modelLabel(),
        updatedAt: new Date(),
      })
      .where(eq(analyses.id, id));

    const gapRows = match.requirements
      .filter((r) => r.status !== "match")
      .map((r) => ({ analysisId: id, userId: row.userId, skill: r.requirement, severity: r.status }));
    if (gapRows.length) await db.insert(gaps).values(gapRows);

    const extras = await runExtras(resumeText, match);
    await db
      .update(analyses)
      .set({ status: "done", result: { match, extras }, updatedAt: new Date() })
      .where(eq(analyses.id, id));
  } catch (err) {
    console.error(`analysis ${id} failed`, err);
    const [current] = await db.select({ status: analyses.status }).from(analyses).where(eq(analyses.id, id));
    // If the match finished but the extras failed, keep the match and mark it done with a note
    await db
      .update(analyses)
      .set(
        current?.status === "matched"
          ? { status: "done", error: "We couldn't write the study plan and interview prep. Try re-checking.", updatedAt: new Date() }
          : { status: "failed", error: friendlyError(err), updatedAt: new Date() },
      )
      .where(eq(analyses.id, id));
  }
}
