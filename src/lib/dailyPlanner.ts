import type { ActiveTab, ItemStatus, ResourceItem, TrackerState, WeekPlan } from "@/data/types";

export type StudySource = "skill" | "lld" | "project" | "star" | "action";
export type StudyLane = "revisit" | "concept" | "practice" | "dsa" | "career";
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
  // career / STAR / action details
  targetTab?: ActiveTab;
  actionLabel?: string;
  starFields?: { situation: string; task: string; action: string; result: string; keywords: string };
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
  weekMeta: WeekPlan | null;
  weekResources: ResourceItem[];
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

/** Matches Excel K_Resources `weeks` strings like "1-4", "4, 12", "All", "Gap-check, all", "9-15". */
export function resourceMatchesWeek(weeksStr: string, week: number): boolean {
  const s = (weeksStr || "").toLowerCase();
  if (!s) return false;
  if (s.includes("all")) return true;
  const parts = s.split(",").map((p) => p.trim());
  for (const p of parts) {
    const range = p.match(/(\d+)\s*-\s*(\d+)/);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      if (week >= a && week <= b) return true;
    } else {
      const single = p.match(/^(\d+)$/);
      if (single && Number(single[1]) === week) return true;
    }
  }
  return false;
}

const PRIORITY_RANK: Record<string, number> = { Must: 0, High: 0, Should: 1, Medium: 1, Plus: 2, Low: 2 };
const DIFF_RANK: Record<string, number> = { Easy: 0, Medium: 1, Hard: 2 };

function sortConcepts(items: StudyPackItem[]): StudyPackItem[] {
  return [...items].sort((a, b) => (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3));
}

function sortByDifficulty(items: StudyPackItem[]): StudyPackItem[] {
  return [...items].sort((a, b) => (DIFF_RANK[a.difficulty] ?? 1) - (DIFF_RANK[b.difficulty] ?? 1));
}

function detectActionTarget(text: string): { tab: ActiveTab; label: string } {
  const t = text.toLowerCase();
  if (t.includes("j_offer_compare") || t.includes("offer")) return { tab: "pipeline", label: "Open Offer Compare" };
  if (t.includes("f_target_companies")) return { tab: "pipeline", label: "Open Target Companies" };
  if (t.includes("g_applications") || t.includes("start applying") || t.includes("referral")) return { tab: "pipeline", label: "Open Applications" };
  if (t.includes("mock")) return { tab: "pipeline", label: "Open Mock Log" };
  if (t.includes("star") || t.includes("i_star_stories")) return { tab: "pipeline", label: "Open STAR Stories" };
  if (t.includes("b_how_companies_ask")) return { tab: "research", label: "Open Company Reports" };
  return { tab: "plan", label: "Open Week Plan" };
}

/**
 * Full-curriculum adaptive daily planner across ALL 16 weeks (W01-W16):
 *   - Concept / Theory sheets (19 sheets: Core + optional Stretch + optional Awareness; W16 theory always included)
 *   - Practice sheets (2_Java_Programs, 12_SQL_Queries)
 *   - DSA problems (4_DSA_Problems ordered Easy -> Medium -> Hard)
 *   - Machine Coding / LLD (D_Machine_Coding_LLD, 24 problems)
 *   - Flagship Project (E_Flagship_Project, 45 tasks)
 *   - STAR Stories (I_STAR_Stories, 8 behavioral stories mapped to Week 15)
 *   - Weekly Career & Interview Actions / Checkpoints (from 16_Week_Plan, W01-W16)
 *   - Matched Study Resources (from K_Resources per week)
 */
export function buildAdaptiveDailyPlan(
  state: TrackerState,
  dailyHours: number,
  includeStretch: boolean,
  includeAwareness = false
): DailyPlan[] {
  const { settings } = state;
  const maxWeek = Math.max(16, settings.weeks);
  const weekMeta = new Map(state.weeks.map((w) => [w.week, w]));

  const conceptsByW = new Map<number, StudyPackItem[]>();
  const practiceByW = new Map<number, StudyPackItem[]>();
  const dsaByW = new Map<number, StudyPackItem[]>();
  const careerByW = new Map<number, StudyPackItem[]>();
  const allRevisitPool: StudyPackItem[] = [];

  const pushTo = (map: Map<number, StudyPackItem[]>, w: number, item: StudyPackItem) => {
    if (!map.has(w)) map.set(w, []);
    map.get(w)!.push(item);
  };

  // 1. All 22 Skill Sheets (Concepts/Theory + Java Programs + DSA + SQL)
  for (const sk of state.skills) {
    for (const it of sk.items) {
      const w = Math.max(1, Math.min(maxWeek, it.targetWeek || 1));
      const forceW16 = w === 16; // Week 16 only has Awareness/Stretch modules in Excel — always include so W16 is rich
      const eligible =
        it.tier === "Core" ||
        forceW16 ||
        (includeStretch && it.tier === "Stretch") ||
        (includeAwareness && it.tier === "Awareness");
      if (!eligible) continue;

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

  // 2. Machine Coding / LLD (24 problems)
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

  // 3. Flagship Project Tasks (45 tasks)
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

  // 4. STAR Stories (all 8 real prompts mapped into Week 15 — Behavioural sprint!)
  for (const st of state.starStories) {
    if (st.isExample) continue;
    pushTo(careerByW, 15, {
      uid: `star:${st.id}`,
      source: "star",
      lane: "career",
      sheetLabel: "STAR Story",
      itemId: st.id,
      title: st.prompt,
      subtitle: st.whyAsked,
      tier: "Core",
      priority: "Must",
      difficulty: "Medium",
      targetWeek: 15,
      estHrs: 0.5,
      status: st.rehearsed ? "Completed" : st.situation || st.action ? "In Progress" : "Not Started",
      confidence: null,
      notes: st.notes,
      starFields: {
        situation: st.situation,
        task: st.task,
        action: st.action,
        result: st.result,
        keywords: st.keywords,
      },
      targetTab: "pipeline",
      actionLabel: "Open STAR Stories",
    });
  }

  // 5. Weekly Career / Interview Action & Phase Checkpoint from 16_Week_Plan (ALL 16 weeks!)
  for (const wk of state.weeks) {
    if (wk.interviewActions) {
      const target = detectActionTarget(wk.interviewActions);
      pushTo(careerByW, wk.week, {
        uid: `action:w${wk.week}`,
        source: "action",
        lane: "career",
        sheetLabel: `W${wk.week} Interview Action`,
        itemId: `w${wk.week}-action`,
        title: wk.interviewActions,
        subtitle: `Checkpoint: ${wk.checkpoint}`,
        tier: "Core",
        priority: "Must",
        difficulty: "Medium",
        targetWeek: wk.week,
        estHrs: wk.week === 16 ? 1.5 : 0.5,
        status: wk.status,
        confidence: null,
        notes: "",
        targetTab: target.tab,
        actionLabel: target.label,
      });
    }
    if (wk.week === 16) {
      // Populate Week 16 with explicit non-coding offer/negotiation/handover study blocks from 16_Week_Plan!
      const w16Blocks = [
        {
          id: "w16-offer-eval",
          title: "Offer evaluation & total comp breakdown (Fixed, Variable, ESOP, Buyout)",
          sub: "Use J_Offer_Compare to compare Year-1 vs steady-state CTC and weighted fit score.",
          tab: "pipeline" as ActiveTab,
          label: "Open Offer Compare",
          hrs: 1.0,
        },
        {
          id: "w16-negotiation",
          title: "Negotiation levers & written script rehearsal",
          sub: "Joining bonus, notice-period buyout, variable %, early review cycle, relocation, WFH days.",
          tab: "pipeline" as ActiveTab,
          label: "Open Offer Compare",
          hrs: 1.0,
        },
        {
          id: "w16-bgv-handover",
          title: "Background-check readiness & resignation / handover plan",
          sub: "Payslips, relieving letter dates, Form 16, project handover doc, and active loop follow-ups.",
          tab: "pipeline" as ActiveTab,
          label: "Open Applications",
          hrs: 1.0,
        },
      ];
      for (const b of w16Blocks) {
        pushTo(careerByW, 16, {
          uid: `action:${b.id}`,
          source: "action",
          lane: "career",
          sheetLabel: "Week 16 · Offers & Exit",
          itemId: b.id,
          title: b.title,
          subtitle: b.sub,
          tier: "Core",
          priority: "Must",
          difficulty: "Easy",
          targetWeek: 16,
          estHrs: b.hrs,
          status: wk.status,
          confidence: null,
          notes: "",
          targetTab: b.tab,
          actionLabel: b.label,
        });
      }
    }
  }

  // Pack balanced base days across Weeks 1-16
  const baseDays: { week: number; dayInWeek: number; items: StudyPackItem[] }[] = [];

  for (let w = 1; w <= maxWeek; w++) {
    const cQ = sortConcepts(conceptsByW.get(w) ?? []);
    const pQ = sortByDifficulty(practiceByW.get(w) ?? []);
    const dQ = sortByDifficulty(dsaByW.get(w) ?? []);
    const kQ = careerByW.get(w) ?? [];
    if (cQ.length === 0 && pQ.length === 0 && dQ.length === 0 && kQ.length === 0) continue;

    let ci = 0, pi = 0, di = 0, ki = 0;
    let dayInWeek = 1;
    const safetyMax = 24;

    while ((ci < cQ.length || pi < pQ.length || di < dQ.length || ki < kQ.length) && dayInWeek <= safetyMax) {
      const bucket: StudyPackItem[] = [];
      let hrs = 0;

      // Slot 1: Concept / Theory (core priority first)
      if (ci < cQ.length) {
        bucket.push(cQ[ci]);
        hrs += cQ[ci].estHrs;
        ci++;
      }

      // Slot 2: DSA problem (Easy -> Medium -> Hard)
      if (di < dQ.length && (hrs + dQ[di].estHrs <= dailyHours + 0.35 || bucket.length === 0)) {
        bucket.push(dQ[di]);
        hrs += dQ[di].estHrs;
        di++;
      }

      // Slot 3: Hands-on Practice (Java / SQL / LLD / Flagship Project)
      while (pi < pQ.length && hrs + pQ[pi].estHrs <= dailyHours + 0.5) {
        bucket.push(pQ[pi]);
        hrs += pQ[pi].estHrs;
        pi++;
      }

      // Slot 4: Career / STAR / Interview Action (sprinkle 1-2 per day on W15/W16, or 1 on day 1 of week)
      if (ki < kQ.length && (dayInWeek === 1 || w >= 15 || ci >= cQ.length)) {
        while (ki < kQ.length && (hrs + kQ[ki].estHrs <= dailyHours + 0.5 || bucket.length === 0)) {
          bucket.push(kQ[ki]);
          hrs += kQ[ki].estHrs;
          ki++;
          if (w < 15) break;
        }
      }

      // Top up remaining room so days feel balanced (~2.75h-3.4h) without tiny leftover days
      while (di < dQ.length && hrs + dQ[di].estHrs <= dailyHours + 0.4) {
        bucket.push(dQ[di]);
        hrs += dQ[di].estHrs;
        di++;
      }
      if (hrs < dailyHours - 0.3 && ci < cQ.length && hrs + cQ[ci].estHrs <= dailyHours + 0.55) {
        bucket.push(cQ[ci]);
        hrs += cQ[ci].estHrs;
        ci++;
      }
      if (bucket.length === 0) {
        if (ki < kQ.length) { bucket.push(kQ[ki]); ki++; }
        else if (pi < pQ.length) { bucket.push(pQ[pi]); pi++; }
        else if (di < dQ.length) { bucket.push(dQ[di]); di++; }
        else if (ci < cQ.length) { bucket.push(cQ[ci]); ci++; }
      }

      // Merge a tiny trailing remainder (<1h) back into previous day of the same week
      const bucketHrs = bucket.reduce((s, it) => s + it.estHrs, 0);
      const prev = baseDays[baseDays.length - 1];
      if (
        prev &&
        prev.week === w &&
        ci >= cQ.length &&
        pi >= pQ.length &&
        di >= dQ.length &&
        ki >= kQ.length &&
        bucketHrs < 1.0
      ) {
        prev.items.push(...bucket);
      } else {
        baseDays.push({ week: w, dayInWeek, items: bucket });
        dayInWeek++;
      }
    }
  }

  // Pass 2: Adaptive sequencing Day N -> Day N+1
  const plans: DailyPlan[] = [];
  const usedRevisitUids = new Set<string>();
  let pendingCarry: StudyPackItem[] = [];
  let prevDayPct: number | null = null;
  let prevDayStarted = false;
  let prevDayNum = 0;

  for (let idx = 0; idx < baseDays.length; idx++) {
    const bd = baseDays[idx];
    const dayNum = idx + 1;
    const wm = weekMeta.get(bd.week) ?? null;
    const weekResources = state.resources.filter((r) => resourceMatchesWeek(r.weeks, bd.week));
    const seen = new Set<string>();
    const finalItems: StudyPackItem[] = [];
    let hrs = 0;
    let carryOverCount = 0;
    let revisitCount = 0;

    let mode: DayMode = "planned";
    let reason = `Optimal parallel pack (${formatHrs(dailyHours)} target): theory + hands-on practice + DSA + weekly action.`;

    if (idx > 0 && prevDayPct !== null) {
      if (prevDayPct >= 85) {
        mode = "on-track";
        reason = `Day ${prevDayNum} is ${prevDayPct}% complete — full parallel pack unlocked and ready.`;
      } else if (prevDayStarted && prevDayPct >= 50) {
        mode = "adapted";
        reason = `Day ${prevDayNum} is ${prevDayPct}% complete — ${pendingCarry.length} unfinished item(s) carried over; extras trimmed to stay ≤ ${formatHrs(dailyHours)}.`;
      } else if (prevDayStarted && prevDayPct < 50) {
        mode = "recovery";
        reason = `Day ${prevDayNum} is ${prevDayPct}% complete — Recovery Pack prioritizes unfinished core fundamentals + 1 easy momentum win.`;
      } else {
        mode = "planned";
        reason = `Complete Day ${prevDayNum} first — this pack will automatically adapt to your completion %.`;
      }
    }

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

    const candidates =
      mode === "recovery"
        ? [...bd.items].sort((a, b) => (a.lane === "dsa" && a.difficulty === "Easy" ? -1 : b.lane === "dsa" && b.difficulty === "Easy" ? 1 : 0))
        : bd.items;

    for (const item of candidates) {
      if (seen.has(item.uid)) continue;
      if (mode === "recovery" && finalItems.length >= 2 && item.lane === "concept") continue;
      if (hrs + item.estHrs <= dailyHours + 0.35 || finalItems.length === 0) {
        finalItems.push(item);
        seen.add(item.uid);
        hrs += item.estHrs;
      }
    }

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
      weekMeta: wm,
      weekResources,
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

    prevDayPct = completionPct;
    prevDayStarted = completedItems > 0 || inProgressItems > 0;
    prevDayNum = dayNum;
    pendingCarry = prevDayStarted && completionPct < 85
      ? finalItems.filter((i) => i.status !== "Completed" && !i.isRevisit)
      : [];
  }

  return plans;
}
