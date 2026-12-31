import type { PendulumOptions } from "@/lib/pendulum/engine";
import type { FontKey } from "@/data/fonts";

export type Site = PendulumOptions & {
  title: string;
  description: string;
  brand: string;
  brandSub: string;
  cta: { label: string; href: string };
  tagline: string;
  link: { label: string; href: string };
  font: FontKey;
};

/**
 * Switch Goal — configured with the exact Maison Lune (Fashion) Pendulum look:
 * matte black #111111, condensed Anton, muted grey swinging questions,
 * crisp off-white #f5f2ea answer, and glossy bone #e8e2d6 3D tile with black "SG".
 */
export const SITE: Site = {
  title: "Switch Goal — 2027 Backend Job-Switch Tracker",
  description: "16-week structured roadmap for Java 21, Spring Boot, PostgreSQL, Redis, Kafka, AWS, and System Design.",

  brand: "switch",
  brandSub: "goal",
  cta: { label: "Open tracker", href: "#workspace" },

  questions: [
    {
      text: "Need Java 21?",
      link: "#skills/1_Java_Core",
      colors: { bg: "#111111", ink: "#5a5a5a", paper: "#f5f2ea", tile: "#e8e2d6", bg2: "#e8e2d6" },
    },
    {
      text: "Need DSA?",
      link: "#skills/4_DSA_Problems",
      colors: { bg: "#f1e4d3", ink: "#c49a72", paper: "#2a1a10", tile: "#2a1a10", bg2: "#2a1a10" },
    },
    {
      text: "Need Spring?",
      link: "#skills/6_Spring_Boot",
      colors: { bg: "#8f1d1d", ink: "#d69e9e", paper: "#f8f2ea", tile: "#f8f2ea", bg2: "#111111" },
    },
    {
      text: "Need HLD?",
      link: "#skills/16_System_Design",
      colors: { bg: "#0f2e22", ink: "#688f7b", paper: "#f3ede0", tile: "#e8dcc4", bg2: "#f3ede0" },
    },
    {
      text: "Ready to switch?",
      link: "#pipeline",
      colors: { bg: "#f3eee6", ink: "#c8bfb2", paper: "#1b1a18", tile: "#1b1a18", bg2: "#1b1a18" },
    },
  ],
  answer: "Switch Goal.",
  answerLink: "#workspace",

  tagline: "Java 21 · Spring Boot · PostgreSQL · Redis · Kafka · AWS",
  link: { label: "switchgoal · 16-week tracker", href: "#workspace" },

  colors: { bg: "#111111", ink: "#5a5a5a", paper: "#f5f2ea", tile: "#e8e2d6", bg2: "#e8e2d6" },
  wipe: false,
  font: "anton",
  uppercase: true,
  letters: "SG",
  logo: "",
  speed: 1,
  tileScale: 1.15,
};
