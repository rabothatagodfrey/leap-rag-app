import { env } from "../env.js";
import { generateObject } from "ai";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { analyses, gaps } from "../db/schema.js";
import { getModel, modelLabel, modelOptions, modelReasoning } from "./ai.js";
import { extrasSchema, matchSchema, type Breakdown, type Match, type Verdict } from "./analysis-schema.js";

const system = () => `Today's date is ${new Date().toISOString().slice(0, 10)}. Dates up to today are in the past or present, not typos.
You are an honest, practical career coach and recruiter based in South Africa.
You compare a candidate's resume with a job post.
Judge people the way a good recruiter does: by the skills they can prove, the results they achieved and the work they have done, not by matching keywords.
Rules:
- Only use facts that are in the resume. Never invent experience, skills, dates or qualifications.
- Be specific and brief. Plain English, no buzzwords.
- Understand South African context: NQF levels, matric, diplomas, learnerships, SETA programmes.
- Answer straight away with the JSON. Do not write out your thinking.`;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}\n[...]` : s);

/**
 * Fit score, chance of hearing back and a recommendation. The AI only grades the evidence;
 * the numbers are worked out here, so the same grades always give the same answer.
 * - Fit (the ring): requirement by requirement. Must-haves count double; match 1, partial 0.5, gap 0.
 * - Skills (50% of the chance): each skill the job asks for, by how strong the proof is:
 *   proven 1, used 0.8, listed only 0.4, missing 0.
 * - Experience (30%) and impact (20%): the AI's 0 to 4 rating on a fixed scale.
 * - Chance = 90% of the weighted total (nobody is ever certain of a reply), then deal-breakers:
 *   a missing one (location, licence, required degree...) caps it at 20, a partial one takes 10 off.
 */
const WEIGHTS = { skills: 0.5, experience: 0.3, impact: 0.2 } as const;
const PROOF = { proven: 1, used: 0.8, listed: 0.4, missing: 0 } as const;
const IMPORTANCE = { must: 1, nice: 0.5 } as const;
const STATUS = { match: 1, partial: 0.5, gap: 0 } as const;

export function scoreMatch(match: Match): { score: number; chance: number; verdict: Verdict; breakdown: Breakdown } {
  const pct = (got: number, total: number) => (total ? Math.round((got / total) * 100) : 0);
  let total = 0;
  let got = 0;
  for (const r of match.requirements) {
    total += IMPORTANCE[r.importance];
    got += IMPORTANCE[r.importance] * STATUS[r.status];
  }
  const score = pct(got, total);

  // Skills: the job's skill requirements, graded by proof. If the post lists no skills, use the fit.
  const skillReqs = match.requirements.filter((r) => r.kind === "skill");
  let skills = score;
  if (skillReqs.length) {
    let t = 0;
    let g = 0;
    for (const r of skillReqs) {
      t += IMPORTANCE[r.importance];
      g += IMPORTANCE[r.importance] * PROOF[r.proof];
    }
    skills = pct(g, t);
  }
  const breakdown: Breakdown = {
    skills,
    experience: Math.round((match.experience.level / 4) * 100),
    impact: Math.round((match.impact.level / 4) * 100),
  };

  const blockers = match.requirements.filter((r) => r.dealBreaker && r.status === "gap").length;
  const partialBlockers = match.requirements.filter((r) => r.dealBreaker && r.status === "partial").length;

  const weighted =
    breakdown.skills * WEIGHTS.skills + breakdown.experience * WEIGHTS.experience + breakdown.impact * WEIGHTS.impact;
  let chance = weighted * 0.9 - partialBlockers * 10;
  if (blockers > 0) chance = Math.min(chance, 20 - (blockers - 1) * 5);
  chance = Math.max(5, Math.round(chance));

  const anyGaps = match.requirements.some((r) => r.status !== "match");
  const verdict: Verdict =
    blockers > 0 || chance < 35 ? "not_yet" : chance < 60 ? "worth_a_try" : anyGaps ? "apply_with_gaps" : "apply";
  return { score, chance, verdict, breakdown };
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
- kind: "skill" for skills, tools and abilities; "experience" for years or type of role; "qualification" for degrees, diplomas, certificates and licences; "other" for location, right to work, travel and the like.
- importance "must" for required items, "nice" for advantageous or nice-to-have items.
- status "match" if the resume clearly shows it, "partial" if it shows some of it, "gap" if it doesn't.
- proof, how strong the evidence is: "proven" = used at work with a stated result (a number, outcome or improvement); "used" = used at work or in real projects, but no result given; "listed" = only named in a skills list, a course or the summary; "missing" = not there. For non-skills, use "proven" or "used" when met, "listed" when only claimed, "missing" when not met.
- Count real work that adapts, even when the words differ: the same kind of work with a different tool (Excel reports for Power BI dashboards, MySQL for PostgreSQL) is at least "partial", and "match" when the work clearly covers what the job needs.
- evidence: a few words from the resume, or what is missing.
- Include location / right to work as a requirement when the post states where the job is based and the resume shows the candidate is elsewhere.
- dealBreaker: true ONLY for things that usually get an application rejected at screening (location or right to work, a legally required licence or registration, an explicitly required degree, or experience far below the minimum). Skills and tools that can be learned are never deal-breakers.

Then rate, on the fixed scales:
- experience.level (0 to 4): how relevant their roles, years, level and industry are to this job. 0 none, 1 loosely related, 2 related but below the level or years asked, 3 similar work at the level asked, 4 same work above the level asked. Add a one-sentence reason and up to 4 things they did that carry over to this job.
- impact.level (0 to 4): the results in the resume. 0 only duties, 1 vague claims, 2 a few concrete outcomes, 3 several measurable results, 4 strong measurable results that matter for this job. Add a one-sentence reason and the strongest results (a few words each).
Be strict and consistent: rate only what is written in the resume.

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
    .map((r) => `- [${r.status}, proof: ${r.proof}] ${r.requirement} (${r.importance}) — ${r.evidence}`)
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
1. resume: how to make the resume stand out for THIS job. Only use facts in the resume; never invent numbers, skills or employers.
   - summary: a 2 to 3 line profile for the top of the resume, aimed at this job.
   - bullets: up to 5 lines from the resume rewritten to lead with the skill and the result. Prefer skills with proof "listed" or "used", so they show real use and results. If a number would help but the resume has none, say what to add in addNumber.
   - keywords: up to 8 words from the job post for skills the candidate really has but names differently. Never list skills they lack.
   - layout: up to 4 changes to order, length or sections for this job.
   - local: South African tips that apply to this resume (e.g. remove the ID number, add a driver's licence if the job needs travel, state the NQF level). Empty if none apply.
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
    const { score, chance, verdict, breakdown } = scoreMatch(match);
    await db
      .update(analyses)
      .set({
        status: "matched",
        jobTitle: match.jobTitle || row.jobTitle,
        company: match.company || row.company,
        score,
        chance,
        verdict,
        result: { match, breakdown },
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
      .set({ status: "done", result: { match, breakdown, extras }, updatedAt: new Date() })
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
