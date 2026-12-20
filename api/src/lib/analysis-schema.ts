import { z } from "zod";

/** Phase 1: what the job asks for, and how the resume measures up. */
export const matchSchema = z.object({
  jobTitle: z.string().describe("The job title from the post"),
  company: z.string().describe("The hiring company, or an empty string if not stated"),
  summary: z.string().describe("Two short sentences on how well the resume fits this job"),
  outlook: z
    .string()
    .describe(
      "One or two sentences: would a recruiter shortlist this resume, and what most affects that? Mention any deal-breaker such as location or right to work, a required licence, or a required degree.",
    ),
  requirements: z
    .array(
      z.object({
        requirement: z.string().describe("One requirement from the job post, short, e.g. 'SQL, 2+ years'"),
        importance: z.enum(["must", "nice"]).describe("must = required, nice = advantageous / nice to have"),
        status: z.enum(["match", "partial", "gap"]),
        evidence: z
          .string()
          .describe("What in the resume shows this, in a few words. For a gap, say what is missing."),
        dealBreaker: z
          .boolean()
          .describe(
            "true only if NOT meeting this would usually get an application rejected at screening: location or right to work, a legally required licence or registration, an explicitly required degree, or experience far below the minimum. Learnable skills and tools are false.",
          ),
      }),
    )
    .min(1)
    .max(12),
  experience: z
    .object({
      workDone: z
        .string()
        .describe(
          "Two sentences on what the candidate has actually done at work: kinds of tasks, tools, scale, industry and level of responsibility. Facts from the resume only.",
        ),
      carriesOver: z
        .array(
          z.object({
            fromWork: z.string().describe("Something the candidate actually did, in a few words, e.g. 'Built Excel stock reports for 12 stores'"),
            forJob: z.string().describe("The part of the new job it prepares them for, in a few words"),
          }),
        )
        .max(5)
        .describe("Experience that adapts to this job, even where the job post uses different words or tools. Empty if nothing carries over."),
      callbackChance: z
        .number()
        .int()
        .min(5)
        .max(90)
        .describe(
          "As a recruiter: the chance (5 to 90) that this candidate would be contacted after applying, judged mainly on whether their real work experience could do this job — level, kind of work, industry, transferable skills — not on matching keywords. A missing deal-breaker means 20 or less.",
        ),
      chanceReason: z.string().describe("One or two sentences explaining the chance, based on their experience"),
    })
    .describe("How the candidate's real work experience adapts to this job"),
});

/** Phase 2: what to do next. */
export const extrasSchema = z.object({
  resumeTips: z
    .array(
      z.object({
        before: z.string().describe("A short phrase from the resume, or the area it covers"),
        after: z.string().describe("A stronger way to say it, using only facts in the resume"),
        why: z.string().describe("One short reason"),
      }),
    )
    .max(4),
  studyPlan: z
    .array(
      z.object({
        skill: z.string().describe("The missing or partial requirement"),
        why: z.string().describe("Why it matters for this job, one sentence"),
        weeks: z.number().int().min(1).max(12).describe("Realistic weeks to get job-ready"),
        steps: z
          .array(
            z.object({
              title: z.string(),
              type: z.enum(["course", "project", "certificate", "reading", "practice"]),
              resource: z.string().describe("Name of a well-known free resource. No URLs."),
            }),
          )
          .min(1)
          .max(3),
      }),
    )
    .max(6),
  interviewQuestions: z
    .array(
      z.object({
        question: z.string(),
        why: z.string().describe("Why they would ask it, one sentence"),
        answerHint: z.string().describe("How to answer using the candidate's own experience"),
      }),
    )
    .min(3)
    .max(8),
  askThem: z.array(z.string()).min(2).max(4).describe("Good questions to ask the interviewer"),
});

export type Match = z.infer<typeof matchSchema>;
export type Extras = z.infer<typeof extrasSchema>;
export type AnalysisResult = { match?: Match; extras?: Extras };
export type Verdict = "apply" | "apply_with_gaps" | "worth_a_try" | "not_yet";
