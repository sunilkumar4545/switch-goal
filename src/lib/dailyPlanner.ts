import type { ItemStatus, TrackerState } from "@/data/types";

export type StudySource = "skill" | "lld" | "project";
export type StudyLane = "concept" | "practice" | "dsa" | "revisit";
export type DayMode = "planned" | "on-track" | "adapted" | "recovery";

export interface StudyPackItem {
  uid: string;
  source: StudySource;
  lane: StudyLane;
  sheetKey?: string;
  sheetLabel: string;
  itemId: string;
  title: string;
  subtitle: string;
  tier: string;
  priority: string;
  difficulty: string;
  targetWeek: number;
  estHrs: number;
  status: ItemStatus;
  confidence: number | null;
  notes: string;
  // rich study card details
  subtopics?: string;
  interviewQuestions?: string;
  practiceTasks?: string;
  approach?: string;
  evidence?: string;
  // adaptive flags
  isCarryOver?: boolean;
  isRevisit?: boolean;
  originDay?: number;
}

export interface DailyPlan {
  day: number;
  week: number;
  dayInWeek: number;
  phase: string;
  weekTheme: string;
  mode: DayMode;
  reason: string;
  plannedHrs: number;
  completedHrs: number;
  totalItems: number;
  completedItems: number;
  inProgressItems: number;
  completionPct: number;
  carryOverCount: number;
  revisitCount: number;
  items: StudyPackItem[];
}

export function formatHrs(hrs: number): string {
  if (hrs <= 0) return "0m";
  const totalMins = Math.round(hrs * 60);
  if (totalMins < 60) return `${totalMins}m`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const PRIORITY_RANK: Record<string, number> = { Must: 0, High: 0, Should: 1, Medium: 1, Plus: 2, Low: 2 };
const DIFF_RANK: Record<string, number> = { Easy: 0, Medium: 1, Hard: 2 };

function sortConcepts(items: StudyPackItem[]): StudyPackItem[] {
  return [...items].sort((a, b) => {
    const pa = PRIORITY_RANK[a.priority] ?? 3;
    const pb = PRIORITY_RANK[b.priority] ?? 3;
    if (pa !== pb) return pa - pb;
    return 0;
  });
}

function sortByDifficulty(items: StudyPackItem[]): StudyPackItem[] {
  return [...items].sort((a, b) => {
    const da = DIFF_RANK[a.difficulty] ?? 1;
    const db = DIFF_RANK[b.difficulty] ?? 1;
    if (da !== db) return da - db;
    return 0;
  });
}

/**
 * Generates an adaptive day-by-day parallel learning plan across all 16 weeks.
 *
 * Each day targets `dailyHours` (default 3.0 hrs) mixing:
 *   - Concept lane (~45-50%): core modules from that week (Must -> Should -> Plus)
 *   - Practice lane (~25-30%): Java programs, SQL queries, LLD drills, or Flagship Project tasks
 *   - DSA lane (~25%): pattern-wise DSA problems ordered Easy -> Medium -> Hard
 *
 * Adaptation rule (evaluated sequentially from Day N -> Day N+1):
 *   - >= 85% done -> Day N+1 stays ON-TRACK (optimal parallel pack)
 *   - 50%-84% done -> Day N+1 ADAPTS (unfinished items from Day N carry over first, trimming extras to stay <= dailyHours)
 *   - >0% and <50% done (started but behind) -> Day N+1 switches to RECOVERY (prioritizes unfinished core + 1 easy DSA win)
 *   - Any completed/in-progress item with confidence <= 2 is surfaced as a REVISIT slot in the next day.
 */
export function buildAdaptiveDailyPlan(
  state: TrackerState,
  dailyHours: number,
  includeStretch: boolean
): DailyPlan[] {
  const { settings } = state;
  const maxWeek = Math.max(15, settings.weeks);
  const weekMeta = new Map(state.weeks.map((w) => [w.week, w]));

  // Bucket all eligible items by week and parallel lane
  const conceptsByW = new Map<number, StudyPackItem[]>();
  const practiceByW = new Map<number, StudyPackItem[]>();
  const dsaByW = new Map<number, StudyPackItem[]>();
  const allRevisitPool: StudyPackItem[] = [];

  const pushTo = (map: Map<number, StudyPackItem[]>, w: number, item: StudyPackItem) => {
    if (!map.has(w)) map.set(w, []);
    map.get(w)!.push(item);
  };

  for (const sk of state.skills) {
    for (const it of sk.items) {
      const eligible = it.tier === "Core" || (includeStretch && it.tier === "Stretch");
      if (!eligible) continue;
      const w = Math.max(1, Math.min(maxWeek, it.targetWeek || 1));

      if (sk.key === "4_DSA_Problems") {
        const entry: StudyPackItem = {
          uid: `skill:${sk.key}:${it.id}`,
          source: "skill",
          lane: "dsa",
          sheetKey: sk.key,
          sheetLabel: "DSA Problems",
          itemId: it.id,
          title: it.title,
          subtitle: it.category || "DSA",
          tier: it.tier,
          priority: it.difficulty === "Easy" ? "Must" : "Should",
          difficulty: it.difficulty || "Medium",
          targetWeek: w,
          estHrs: settings.hoursPerDsa || 0.5,
          status: it.status,
          confidence: it.confidence,
          notes: it.notes,
          approach: it.approach,
        };
        pushTo(dsaByW, w, entry);
        if (it.confidence !== null && it.confidence !== undefined && it.confidence <= 2) {
          allRevisitPool.push({ ...entry, lane: "revisit", isRevisit: true, estHrs: 0.25 });
        }
      } else if (sk.kind === "practice") {
        const isJava = sk.key === "2_Java_Programs";
        const entry: StudyPackItem = {
          uid: `skill:${sk.key}:${it.id}`,
          source: "skill",
          lane: "practice",
          sheetKey: sk.key,
          sheetLabel: isJava ? "Java Programs" : "SQL Queries",
          itemId: it.id,
          title: it.title,
          subtitle: it.category || "Practice",
          tier: it.tier,
          priority: it.difficulty === "Easy" ? "Must" : "Should",
          difficulty: it.difficulty || "Easy",
          targetWeek: w,
          estHrs: isJava ? settings.hoursPerJavaProgram || 0.25 : settings.hoursPerSqlQuery || 0.2,
          status: it.status,
          confidence: it.confidence,
          notes: it.notes,
          approach: it.approach,
        };
        pushTo(practiceByW, w, entry);
        if (it.confidence !== null && it.confidence !== undefined && it.confidence <= 2) {
          allRevisitPool.push({ ...entry, lane: "revisit", isRevisit: true, estHrs: 0.2 });
        }
      } else {
        const entry: StudyPackItem = {
          uid: `skill:${sk.key}:${it.id}`,
          source: "skill",
          lane: "concept",
          sheetKey: sk.key,
          sheetLabel: sk.name.split(" (")[0],
          itemId: it.id,
          title: it.title,
          subtitle: sk.shortTitle.replace(/^\d+\.\s*/, ""),
          tier: it.tier,
          priority: it.priority || "Must",
          difficulty: it.priority || "Must",
          targetWeek: w,
          estHrs: Math.max(0.5, Number(it.estHrs) || 1.0),
          status: it.status,
          confidence: it.confidence,
          notes: it.notes,
          subtopics: it.subtopics,
          interviewQuestions: it.interviewQuestions,
          practiceTasks: it.practiceTasks,
        };
        pushTo(conceptsByW, w, entry);
        if (it.confidence !== null && it.confidence !== undefined && it.confidence <= 2) {
          allRevisitPool.push({ ...entry, lane: "revisit", isRevisit: true, estHrs: 0.3 });
        }
      }
    }
  }

  for (const p of state.lldProblems) {
    const eligible = p.tier === "Core" || (includeStretch && p.tier === "Stretch");
    if (!eligible) continue;
    const w = Math.max(1, Math.min(maxWeek, p.targetWeek || 8));
    pushTo(practiceByW, w, {
      uid: `lld:${p.id}`,
      source: "lld",
      lane: "practice",
      sheetLabel: "Machine Coding / LLD",
      itemId: p.id,
      title: p.problem,
      subtitle: p.reportedWhere || "LLD",
      tier: p.tier,
      priority: "Must",
      difficulty: "Medium",
      targetWeek: w,
      estHrs: settings.hoursPerMachineCoding || 2.0,
      status: p.status,
      confidence: null,
      notes: p.notes,
      subtopics: p.concepts,
      interviewQuestions: p.followUps,
      practiceTasks: p.entities,
    });
  }

  for (const t of state.projectTasks) {
    const w = Math.max(1, Math.min(maxWeek, t.week || 1));
    pushTo(practiceByW, w, {
      uid: `project:${t.id}`,
      source: "project",
      lane: "practice",
      sheetLabel: "Flagship Project",
      itemId: t.id,
      title: t.task,
      subtitle: t.category || "Build",
      tier: "Core",
      priority: "Should",
      difficulty: "Medium",
      targetWeek: w,
      estHrs: Math.max(0.5, Math.min(2.0, Number(t.estHrs) || 1.0)),
      status: t.status,
      confidence: null,
      notes: t.notes,
      evidence: t.evidence,
    });
  }

  // First create balanced static base days per week (round-robin parallel packing)
  const baseDays: { week: number; dayInWeek: number; items: StudyPackItem[] }[] = [];

  for (let w = 1; w <= maxWeek; w++) {
    const cQ = sortConcepts(conceptsByW.get(w) ?? []);
    const pQ = sortByDifficulty(practiceByW.get(w) ?? []);
    const dQ = sortByDifficulty(dsaByW.get(w) ?? []);
    if (cQ.length === 0 && pQ.length === 0 && dQ.length === 0) continue;

    // Pack into ~dailyHours chunks mixing Concept + Practice + DSA on every single day
    let ci = 0, pi = 0, di = 0;
    let dayInWeek = 1;
    const safetyMax = 20;

    while ((ci < cQ.length || pi < pQ.length || di < dQ.length) && dayInWeek <= safetyMax) {
      const bucket: StudyPackItem[] = [];
      let hrs = 0;

      // Slot 1: Concept (up to ~55% of day)
      if (ci < cQ.length) {
        bucket.push(cQ[ci]);
        hrs += cQ[ci].estHrs;
        ci++;
      }

      // Slot 2: Easy/sequential DSA (at least 1 problem daily if available)
      if (di < dQ.length && (hrs + dQ[di].estHrs <= dailyHours + 0.35 || bucket.length === 0)) {
        bucket.push(dQ[di]);
        hrs += dQ[di].estHrs;
        di++;
      }

      // Slot 3: Parallel foundation practice (Java program / SQL / Project / LLD)
      while (pi < pQ.length && hrs + pQ[pi].estHrs <= dailyHours + 0.25) {
        bucket.push(pQ[pi]);
        hrs += pQ[pi].estHrs;
        pi++;
      }

      // Top up remaining room with another easy DSA problem or second concept/practice
      while (di < dQ.length && hrs + dQ[di].estHrs <= dailyHours + 0.2) {
        bucket.push(dQ[di]);
        hrs += dQ[di].estHrs;
        di++;
      }
      if (hrs < dailyHours - 0.5 && ci < cQ.length && hrs + cQ[ci].estHrs <= dailyHours + 0.35) {
        bucket.push(cQ[ci]);
        hrs += cQ[ci].estHrs;
        ci++;
      }
      // Guarantee progress if a single large item exceeded budget
      if (bucket.length === 0) {
        if (pi < pQ.length) { bucket.push(pQ[pi]); pi++; }
        else if (di < dQ.length) { bucket.push(dQ[di]); di++; }
        else if (ci < cQ.length) { bucket.push(cQ[ci]); ci++; }
      }

      baseDays.push({ week: w, dayInWeek, items: bucket });
      dayInWeek++;
    }
  }

  // Pass 2: Evaluate each day sequentially to adapt Day N+1 based on Day N's completion %
  const plans: DailyPlan[] = [];
  const usedRevisitUids = new Set<string>();
  let pendingCarry: StudyPackItem[] = [];
  let prevDayPct: number | null = null;
  let prevDayStarted = false;
  let prevDayNum = 0;

  for (let idx = 0; idx < baseDays.length; idx++) {
    const bd = baseDays[idx];
    const dayNum = idx + 1;
    const wm = weekMeta.get(bd.week);
    const seen = new Set<string>();
    const finalItems: StudyPackItem[] = [];
    let hrs = 0;
    let carryOverCount = 0;
    let revisitCount = 0;

    // Determine adaptive mode for this day from previous day's progress
    let mode: DayMode = "planned";
    let reason = `Optimal parallel pack (${formatHrs(dailyHours)} target): theory + hands-on practice + Easy→Medium DSA.`;

    if (idx > 0 && prevDayPct !== null) {
      if (prevDayPct >= 85) {
        mode = "on-track";
        reason = `Day ${prevDayNum} is ${prevDayPct}% complete — full parallel pack unlocked and ready.`;
      } else if (prevDayStarted && prevDayPct >= 50) {
        mode = "adapted";
        reason = `Day ${prevDayNum} is ${prevDayPct}% complete — ${pendingCarry.length} unfinished item(s) carried forward; extras trimmed to keep today ≤ ${formatHrs(dailyHours)}.`;
      } else if (prevDayStarted && prevDayPct < 50) {
        mode = "recovery";
        reason = `Day ${prevDayNum} is ${prevDayPct}% complete — Recovery Pack prioritizes unfinished core fundamentals + 1 easy DSA win before adding heavy theory.`;
      } else {
        mode = "planned";
        reason = `Complete Day ${prevDayNum} first — this pack will automatically adapt to your completion %.`;
      }
    }

    // 1. Add up to 1 low-confidence revisit item from earlier sessions
    if (mode !== "planned" && allRevisitPool.length > 0) {
      const rv = allRevisitPool.find((x) => !usedRevisitUids.has(x.uid) && x.status !== "Completed");
      if (rv) {
        usedRevisitUids.add(rv.uid);
        finalItems.push(rv);
        seen.add(rv.uid);
        hrs += rv.estHrs;
        revisitCount++;
      }
    }

    // 2. If previous day was started & incomplete (<85%), prioritize carry-over items first!
    if ((mode === "adapted" || mode === "recovery") && pendingCarry.length > 0) {
      for (const co of pendingCarry) {
        if (seen.has(co.uid)) continue;
        if (hrs + co.estHrs <= dailyHours + 0.35 || finalItems.length < 2) {
          finalItems.push({ ...co, isCarryOver: true, originDay: co.originDay ?? prevDayNum });
          seen.add(co.uid);
          hrs += co.estHrs;
          carryOverCount++;
        }
      }
    }

    // 3. Fill remaining budget from this day's optimal base pack
    const candidates =
      mode === "recovery"
        ? [...bd.items].sort((a, b) => (a.lane === "dsa" && a.difficulty === "Easy" ? -1 : b.lane === "dsa" && b.difficulty === "Easy" ? 1 : 0))
        : bd.items;

    for (const item of candidates) {
      if (seen.has(item.uid)) continue;
      if (mode === "recovery" && finalItems.length >= 2 && item.lane === "concept") continue; // don't pile heavy theory on recovery days
      if (hrs + item.estHrs <= dailyHours + 0.35 || finalItems.length === 0) {
        finalItems.push(item);
        seen.add(item.uid);
        hrs += item.estHrs;
      }
    }

    // Compute live completion stats for THIS day
    const completedItems = finalItems.filter((i) => i.status === "Completed").length;
    const inProgressItems = finalItems.filter((i) => i.status === "In Progress").length;
    const completedHrs = finalItems.filter((i) => i.status === "Completed").reduce((s, i) => s + i.estHrs, 0);
    const plannedHrs = finalItems.reduce((s, i) => s + i.estHrs, 0);
    const completionPct = plannedHrs > 0 ? Math.round((completedHrs / plannedHrs) * 100) : 0;

    plans.push({
      day: dayNum,
      week: bd.week,
      dayInWeek: bd.dayInWeek,
      phase: wm?.phase ?? `Week ${bd.week}`,
      weekTheme: wm?.theme ?? "",
      mode,
      reason,
      plannedHrs,
      completedHrs,
      totalItems: finalItems.length,
      completedItems,
      inProgressItems,
      completionPct,
      carryOverCount,
      revisitCount,
      items: finalItems,
    });

    // Update carry-over state for Day N+1
    prevDayPct = completionPct;
    prevDayStarted = completedItems > 0 || inProgressItems > 0;
    prevDayNum = dayNum;
    pendingCarry = prevDayStarted && completionPct < 85
      ? finalItems.filter((i) => i.status !== "Completed" && !i.isRevisit)
      : [];
  }

  return plans;
}
