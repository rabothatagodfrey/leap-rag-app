// Shapes returned by leap-api

export type Verdict = "apply" | "apply_with_gaps" | "worth_a_try" | "not_yet";
export type CheckStatus = "pending" | "matched" | "done" | "failed";
export type GapStatus = "not_started" | "learning" | "done";
export type ReqStatus = "match" | "partial" | "gap";

export type Resume = { id: string; name: string; isDefault: boolean; createdAt: string };

export type CheckSummary = {
  id: string;
  jobTitle: string | null;
  company: string | null;
  score: number | null;
  chance: number | null;
  verdict: Verdict | null;
  status: CheckStatus;
  createdAt: string;
};

export type Requirement = {
  requirement: string;
  importance: "must" | "nice";
  status: ReqStatus;
  evidence: string;
  dealBreaker?: boolean;
};

export type Experience = {
  workDone: string;
  carriesOver: { fromWork: string; forJob: string }[];
  callbackChance: number;
  chanceReason: string;
};
export type Match = {
  jobTitle: string;
  company: string;
  summary: string;
  outlook?: string;
  requirements: Requirement[];
  experience?: Experience;
};

export type Extras = {
  resumeTips: { before: string; after: string; why: string }[];
  studyPlan: {
    skill: string;
    why: string;
    weeks: number;
    steps: { title: string; type: "course" | "project" | "certificate" | "reading" | "practice"; resource: string }[];
  }[];
  interviewQuestions: { question: string; why: string; answerHint: string }[];
  askThem: string[];
};

export type Gap = { id: string; skill: string; severity: "gap" | "partial"; status: GapStatus };

export type Check = CheckSummary & {
  jobUrl: string | null;
  jobText: string;
  resumeId: string | null;
  result: { match?: Match; extras?: Extras } | null;
  error: string | null;
  model: string | null;
  gaps: Gap[];
};

export type Dashboard = {
  stats: { checks: number; avgScore: number | null; gapsClosed: number; gapsOpen: number; resumes: number };
  jobs: (CheckSummary & { gaps: Gap[] })[];
  skills: { skill: string; jobs: number; ids: string[]; status: GapStatus }[];
};
