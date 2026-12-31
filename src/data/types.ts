export type ItemStatus = "Not Started" | "In Progress" | "Completed";
export type Tier = "Core" | "Stretch" | "Awareness" | string;

export interface TrackerSettings {
  startDate: string;
  weeks: number;
  hoursPerWeek: number;
  hoursPerDsa: number;
  hoursPerJavaProgram: number;
  hoursPerSqlQuery: number;
  hoursPerMachineCoding: number;
  mocksPlanned: number;
  hoursPerMock: number;
  jobSearchAdminHours: number;
  subtitle: string;
}

export interface PhaseInfo {
  name: string;
  weeks: string;
  focus: string;
  exitCriteria: string;
  keySheets: string[];
}

export interface WeekPlan {
  week: number;
  start: string;
  end: string;
  phase: string;
  theme: string;
  learn: string;
  build: string;
  practice: string;
  interviewActions: string;
  checkpoint: string;
  sheets: string[];
  status: ItemStatus;
  rating: number | null;
}

export interface WeeklyScorecardRow {
  week: number;
  plannedHrs: number;
  actualHrs: number | null;
  dsaPlanned: number;
  sqlSolvedManual: number | null;
  appsSent: number | null;
  referrals: number | null;
  mocksDone: number | null;
  reflection: string;
}

export interface SkillItem {
  id: string;
  num: number | string | null;
  title: string;
  tier: Tier;
  targetWeek: number | null;
  status: ItemStatus;
  confidence: number | null;
  notes: string;
  // concept fields
  subtopics?: string;
  priority?: string;
  interviewQuestions?: string;
  practiceTasks?: string;
  estHrs?: number;
  // practice fields
  category?: string;
  difficulty?: string;
  approach?: string;
}

export interface SkillSheet {
  key: string;
  index: number;
  name: string;
  shortTitle: string;
  priority: "Must" | "Should" | "Plus" | string;
  weeks: string;
  kind: "concept" | "practice";
  conceptPoints: number;
  qaCount: number;
  programCount: number;
  items: SkillItem[];
}

export interface MarketDataItem {
  num: number | string | null;
  category: string;
  finding: string;
  source: string;
  date: string;
  meaning: string;
  confidence: string;
  url: string | null;
}

export interface CompanyInterview {
  num: number | string | null;
  company: string;
  city: string;
  type: string;
  level: string;
  period: string;
  rounds: string;
  topics: string;
  prepSheets: string;
  source: string;
  url: string | null;
}

export interface InterviewMatrixRow {
  num: number | string | null;
  report: string;
  type: string;
  level: string;
  hits: Record<string, boolean>;
}

export interface TopicRankingItem {
  topic: string;
  all: number;
  services: number;
  productGcc: number;
}

export interface LldProblem {
  id: string;
  num: number | string | null;
  problem: string;
  reportedWhere: string;
  concepts: string;
  entities: string;
  followUps: string;
  tier: Tier;
  targetWeek: number | null;
  status: ItemStatus;
  attempt1: number | null;
  attempt2: number | null;
  notes: string;
}

export interface ProjectTask {
  id: string;
  num: number | string | null;
  task: string;
  category: string;
  week: number | null;
  estHrs: number;
  status: ItemStatus;
  evidence: string;
  notes: string;
}

export interface TargetCompany {
  id: string;
  num: number | string | null;
  company: string;
  city: string;
  type: string;
  tier: string;
  hiringNote: string;
  band: string;
  referralContact: string;
  stage: string;
  lastAction: string;
  notes: string;
}

export interface ApplicationEntry {
  id: string;
  company: string;
  role: string;
  city: string;
  source: string;
  dateApplied: string;
  referrer: string;
  stage: string;
  nextStep: string;
  nextStepDate: string;
  expectedCtc: number | null;
  offeredCtc: number | null;
  noticeNotes: string;
  notes: string;
  isExample?: boolean;
}

export interface MockInterview {
  id: string;
  date: string;
  type: string;
  partner: string;
  durationMin: number;
  topic: string;
  score: number | null;
  wentWell: string;
  gaps: string;
  actionItems: string;
  retestDate: string;
  isExample?: boolean;
}

export interface StarStory {
  id: string;
  num: number | string | null;
  prompt: string;
  whyAsked: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  keywords: string;
  rehearsed: boolean;
  notes: string;
  isExample?: boolean;
}

export interface OfferCriterion {
  key: string;
  label: string;
  weight: number;
}

export interface OfferSlot {
  id: string;
  slot: string;
  isExample?: boolean;
  company: string;
  city: string;
  role: string;
  fixed: number;
  variable: number;
  joiningBonus: number;
  esop: number;
  noticeBuyout: number;
  scores: Record<string, number>;
}

export interface OfferCompareState {
  criteria: OfferCriterion[];
  offers: OfferSlot[];
  note: string;
}

export interface ResourceItem {
  id: string;
  num: number | string | null;
  topic: string;
  resource: string;
  type: string;
  cost: string;
  priority: number | string | null;
  url: string | null;
  weeks: string;
  status: ItemStatus;
}

export interface TrackerState {
  settings: TrackerSettings;
  phases: PhaseInfo[];
  weeks: WeekPlan[];
  scorecard: WeeklyScorecardRow[];
  skills: SkillSheet[];
  marketData: MarketDataItem[];
  companyInterviews: CompanyInterview[];
  interviewMatrixCols: string[];
  interviewMatrix: InterviewMatrixRow[];
  topicRanking: TopicRankingItem[];
  lldProblems: LldProblem[];
  projectTasks: ProjectTask[];
  targetCompanies: TargetCompany[];
  applications: ApplicationEntry[];
  mockInterviews: MockInterview[];
  starStories: StarStory[];
  offerCompare: OfferCompareState;
  resources: ResourceItem[];
}

export type ActiveTab = "overview" | "plan" | "skills" | "practice" | "research" | "pipeline";
