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
      colors: { bg: "#0b0c10", ink: "#4a4f5e", paper: "#f2f4f8", tile: "#e23636", bg2: "#e23636" },
    },
    {
      text: "Need DSA?",
      link: "#skills/4_DSA_Problems",
      colors: { bg: "#b81d24", ink: "#e8a8ab", paper: "#f8f4f0", tile: "#0b0c10", bg2: "#0b0c10" },
    },
    {
      text: "Need Spring?",
      link: "#skills/6_Spring_Boot",
      colors: { bg: "#14171f", ink: "#565d70", paper: "#d4af37", tile: "#d4af37", bg2: "#d4af37" },
    },
    {
      text: "Need HLD?",
      link: "#skills/16_System_Design",
      colors: { bg: "#112236", ink: "#5c7694", paper: "#f2f4f8", tile: "#d9dee8", bg2: "#d9dee8" },
    },
    {
      text: "Ready to switch?",
      link: "#pipeline",
      colors: { bg: "#260b0e", ink: "#7c474c", paper: "#f3ece1", tile: "#e23636", bg2: "#e23636" },
    },
  ],
  answer: "Switch Goal.",
  answerLink: "#workspace",

  tagline: "Java 21 · Spring Boot · PostgreSQL · Redis · Kafka · AWS",
  link: { label: "switchgoal · 16-week tracker", href: "#workspace" },

  colors: { bg: "#0b0c10", ink: "#4a4f5e", paper: "#f2f4f8", tile: "#e23636", bg2: "#e23636" },
  wipe: false,
  font: "anton",
  uppercase: true,
  letters: "SG",
  logo: "",
  speed: 1,
  tileScale: 1.15,
};
