import type { Site } from "@/data/site";

type Demo = { id: string; name: string; site: Partial<Site> };
const qs = (...t: string[]) => t.map((text) => ({ text, link: "#workspace" }));

export const DEMOS: Demo[] = [
  { id: "editorial", name: "Ink / Paper", site: {} },
  {
    id: "paper",
    name: "Archival",
    site: {
      questions: qs("Need Java 21?", "Need 123 DSA?", "Need Spring Boot?", "Need a 2027 offer?"),
      answer: "Switch Goal.",
      colors: { bg: "#f5f2ea", ink: "#c8bfb2", paper: "#111111", tile: "#111111", bg2: "#111111" },
      wipe: false,
      font: "anton",
    },
  },
  {
    id: "crimson",
    name: "Crimson",
    site: {
      questions: qs("Need Java 21?", "Need 123 DSA?", "Need Spring Boot?", "Need a 2027 offer?"),
      answer: "Switch Goal.",
      colors: { bg: "#c81e1e", ink: "#4a0808", paper: "#f5f2ea", tile: "#111111", bg2: "#0b0b0b" },
      wipe: false,
      font: "archivo",
    },
  },
  {
    id: "mono",
    name: "Monochrome",
    site: {
      questions: qs("Need Java 21?", "Need 123 DSA?", "Need Spring Boot?", "Need a 2027 offer?"),
      answer: "Switch Goal.",
      colors: { bg: "#111111", ink: "#4a4a4a", paper: "#f5f2ea", tile: "#f5f2ea", bg2: "#f5f2ea" },
      wipe: false,
      font: "bricolage",
    },
  },
  {
    id: "ochre",
    name: "Ochre",
    site: {
      questions: qs("Need Java 21?", "Need 123 DSA?", "Need Spring Boot?", "Need a 2027 offer?"),
      answer: "Switch Goal.",
      colors: { bg: "#f5f2ea", ink: "#a68932", paper: "#111111", tile: "#a68932", bg2: "#111111" },
      wipe: false,
      font: "serif",
    },
  },
];

export const PRESETS = [
  { bg: "#0b0b0b", ink: "#111111", paper: "#f5f2ea", tile: "#c81e1e", bg2: "#f5f2ea" },
  { bg: "#f5f2ea", ink: "#c8bfb2", paper: "#111111", tile: "#111111", bg2: "#111111" },
  { bg: "#c81e1e", ink: "#4a0808", paper: "#f5f2ea", tile: "#111111", bg2: "#0b0b0b" },
  { bg: "#111111", ink: "#4a4a4a", paper: "#f5f2ea", tile: "#e8e2d6", bg2: "#e8e2d6" },
  { bg: "#2b2118", ink: "#6c584c", paper: "#f5f2ea", tile: "#a68932", bg2: "#f5f2ea" },
  { bg: "#0f3d2e", ink: "#082219", paper: "#f5f2ea", tile: "#c81e1e", bg2: "#f5f2ea" },
];
