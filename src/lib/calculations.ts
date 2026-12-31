import type { OfferSlot, SkillSheet, TrackerState } from "@/data/types";

const DAY_MS = 86400000;

export function parseIsoDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatShortDate(iso: string): string {
  if (!iso) return "—";
  const d = parseIsoDate(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
}

export function addDaysIso(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getSkillStats(skill: SkillSheet) {
  const coreItems = skill.items.filter((i) => i.tier === "Core");
  const coreDone = coreItems.filter((i) => i.status === "Completed").length;
  const totalDone = skill.items.filter((i) => i.status === "Completed").length;
  const inProgress = skill.items.filter((i) => i.status === "In Progress").length;
  const revisit = skill.items.filter((i) => i.confidence !== null && i.confidence !== undefined && i.confidence <= 2).length;
  const corePct = coreItems.length > 0 ? coreDone / coreItems.length : 0;
  return {
    total: skill.items.length,
    totalDone,
    inProgress,
    coreTotal: coreItems.length,
    coreDone,
    corePct,
    revisit,
  };
}

export function computeOverviewMetrics(state: TrackerState) {
  const { settings } = state;
  const start = parseIsoDate(settings.startDate);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetOfferDate = addDaysIso(settings.startDate, settings.weeks * 7 - 1);
  const targetDateObj = parseIsoDate(targetOfferDate);
  const daysToOffer = Math.round((targetDateObj.getTime() - today.getTime()) / DAY_MS);

  let currentWeek = 0;
  if (today >= start) {
    const diffDays = Math.floor((today.getTime() - start.getTime()) / DAY_MS);
    currentWeek = Math.min(settings.weeks, Math.floor(diffDays / 7) + 1);
  }

  // Hours calculations (same Excel formulas as Overview R9:R19)
  let conceptCoreHrs = 0;
  let dsaCoreCount = 0;
  let javaCoreCount = 0;
  let sqlCoreCount = 0;
  let totalCoreItems = 0;
  let totalCoreDone = 0;
  let topicsToRevisit = 0;

  for (const sk of state.skills) {
    const st = getSkillStats(sk);
    totalCoreItems += st.coreTotal;
    totalCoreDone += st.coreDone;
    topicsToRevisit += st.revisit;

    for (const item of sk.items) {
      if (item.tier === "Core") {
        if (sk.kind === "concept") conceptCoreHrs += item.estHrs || 0;
        else if (sk.key === "4_DSA_Problems") dsaCoreCount++;
        else if (sk.key === "2_Java_Programs") javaCoreCount++;
        else if (sk.key === "12_SQL_Queries") sqlCoreCount++;
      }
    }
  }

  const lldCore = state.lldProblems.filter((p) => p.tier === "Core");
  const lldCoreDone = lldCore.filter((p) => p.status === "Completed").length;
  const projTotal = state.projectTasks.length;
  const projDone = state.projectTasks.filter((t) => t.status === "Completed").length;
  const projHrs = state.projectTasks.reduce((acc, t) => acc + (Number(t.estHrs) || 0), 0);

  const planTotalItems = totalCoreItems + lldCore.length + projTotal;
  const planTotalDone = totalCoreDone + lldCoreDone + projDone;
  const overallProgress = planTotalItems > 0 ? planTotalDone / planTotalItems : 0;

  const dsaHrs = dsaCoreCount * settings.hoursPerDsa;
  const javaHrs = javaCoreCount * settings.hoursPerJavaProgram;
  const sqlHrs = sqlCoreCount * settings.hoursPerSqlQuery;
  const lldHrs = lldCore.length * settings.hoursPerMachineCoding;
  const mockHrs = settings.mocksPlanned * settings.hoursPerMock;
  const adminHrs = settings.jobSearchAdminHours;

  const totalRequiredHrs = conceptCoreHrs + dsaHrs + javaHrs + sqlHrs + lldHrs + projHrs + mockHrs + adminHrs;
  const totalAvailableHrs = settings.weeks * settings.hoursPerWeek;
  const bufferHrs = totalAvailableHrs - totalRequiredHrs;
  const hrsPerWeekNeeded = settings.weeks > 0 ? totalRequiredHrs / settings.weeks : 0;

  const hoursLogged = state.scorecard.reduce((acc, r) => acc + (Number(r.actualHrs) || 0), 0);

  // Pipeline counts (excluding example row)
  const realApps = state.applications.filter((a) => !a.isExample);
  const interviewStages = new Set(["OA", "Tech R1", "Tech R2", "Machine coding", "HLD", "Hiring manager", "HR"]);
  const appsCount = realApps.length;
  const interviewsCount = realApps.filter((a) => interviewStages.has(a.stage)).length;
  const offersCount = realApps.filter((a) => a.stage === "Offer").length;

  const realMocks = state.mockInterviews.filter((m) => !m.isExample);
  const realStars = state.starStories.filter((s) => !s.isExample);
  const starsReady = realStars.filter((s) => s.rehearsed).length;

  // Week-by-week items due/done
  const weekStats = state.weeks.map((wk, idx) => {
    const startIso = addDaysIso(settings.startDate, idx * 7);
    const endIso = addDaysIso(settings.startDate, idx * 7 + 6);
    let due = 0;
    let done = 0;
    let dsaSolvedThisWeek = 0;
    for (const sk of state.skills) {
      for (const item of sk.items) {
        if (item.targetWeek === wk.week && item.tier === "Core") {
          due++;
          if (item.status === "Completed") done++;
          if (sk.key === "4_DSA_Problems" && item.status === "Completed") dsaSolvedThisWeek++;
        }
      }
    }
    for (const p of lldCore) {
      if (p.targetWeek === wk.week) {
        due++;
        if (p.status === "Completed") done++;
      }
    }
    for (const t of state.projectTasks) {
      if (t.week === wk.week) {
        due++;
        if (t.status === "Completed") done++;
      }
    }
    return {
      ...wk,
      start: startIso,
      end: endIso,
      due,
      done,
      pct: due > 0 ? done / due : 0,
      dsaSolvedThisWeek,
    };
  });

  // Phase progress
  const phaseStats = state.phases.map((ph) => {
    const [aStr, bStr] = ph.weeks.split("-");
    const lo = Number(aStr);
    const hi = Number(bStr || aStr);
    const phWeeks = weekStats.filter((w) => w.week >= lo && w.week <= hi);
    const weeksDone = phWeeks.filter((w) => w.status === "Completed").length;
    const due = phWeeks.reduce((s, w) => s + w.due, 0);
    const done = phWeeks.reduce((s, w) => s + w.done, 0);
    return { ...ph, weeksDone, weeksTotal: phWeeks.length, progress: due > 0 ? done / due : 0, due, done };
  });

  // Scorecard with cumulative DSA
  let cumTarget = 0;
  let cumSolved = 0;
  const scorecardComputed = state.scorecard.map((row, idx) => {
    const ws = weekStats[idx];
    const dsaSolved = ws ? ws.dsaSolvedThisWeek : 0;
    cumTarget += Number(row.dsaPlanned) || 0;
    cumSolved += dsaSolved;
    const sqlAuto = state.skills
      .find((s) => s.key === "12_SQL_Queries")
      ?.items.filter((i) => i.tier === "Core" && i.targetWeek === row.week && i.status === "Completed").length ?? 0;
    const actualHrs = Number(row.actualHrs) || 0;
    const plannedHrs = Number(row.plannedHrs) || settings.hoursPerWeek;
    return {
      ...row,
      start: ws?.start ?? "",
      end: ws?.end ?? "",
      theme: ws?.theme ?? "",
      plannedHrs,
      hoursPct: plannedHrs > 0 ? actualHrs / plannedHrs : 0,
      dsaSolved,
      dsaCumTarget: cumTarget,
      dsaCumSolved: cumSolved,
      sqlSolved: row.sqlSolvedManual !== null && row.sqlSolvedManual !== undefined ? row.sqlSolvedManual : sqlAuto,
    };
  });

  return {
    targetOfferDate,
    daysToOffer,
    currentWeek,
    planTotalItems,
    planTotalDone,
    overallProgress,
    hoursLogged,
    totalAvailableHrs,
    totalRequiredHrs,
    bufferHrs,
    hrsPerWeekNeeded,
    hoursBreakdown: { conceptCoreHrs, dsaHrs, javaHrs, sqlHrs, lldHrs, projHrs, mockHrs, adminHrs },
    counts: {
      dsaCoreCount,
      javaCoreCount,
      sqlCoreCount,
      lldCoreTotal: lldCore.length,
      lldCoreDone,
      projTotal,
      projDone,
      appsCount,
      interviewsCount,
      offersCount,
      mocksDone: realMocks.length,
      starsReady,
      starsTotal: realStars.length,
      topicsToRevisit,
    },
    weekStats,
    phaseStats,
    scorecardComputed,
  };
}

export function computeOfferTotals(offer: OfferSlot, criteria: { key: string; weight: number }[]) {
  const fixed = Number(offer.fixed) || 0;
  const variable = Number(offer.variable) || 0;
  const joining = Number(offer.joiningBonus) || 0;
  const esop = Number(offer.esop) || 0;
  const buyout = Number(offer.noticeBuyout) || 0;
  const year1Total = fixed + variable + joining + esop + buyout;
  const steadyState = fixed + variable + esop;
  const totalWeight = criteria.reduce((s, c) => s + (Number(c.weight) || 0), 0);
  const weightedFit =
    totalWeight > 0
      ? criteria.reduce((s, c) => s + (Number(offer.scores[c.key]) || 0) * (Number(c.weight) || 0), 0) / totalWeight
      : 0;
  return { year1Total, steadyState, weightedFit };
}
