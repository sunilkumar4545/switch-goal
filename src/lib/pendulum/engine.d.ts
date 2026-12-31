export type PendulumQuestion = string | { text: string; link?: string; colors?: Partial<PendulumColors> };

export type PendulumColors = {
  /** the page */
  bg: string;
  /** the question */
  ink: string;
  /** the answer */
  paper: string;
  /** the tile */
  tile: string;
  /** the second background the cord reveals when `wipe` is on */
  bg2: string;
};

export type PendulumOptions = {
  questions: PendulumQuestion[];
  answer: string;
  answerLink?: string;
  colors: PendulumColors;
  wipe?: boolean;
  speed?: number;
  tileScale?: number;
  letters?: string;
  logo?: string;
  uppercase?: boolean;
};

export type Pendulum = {
  update(next: Partial<Omit<PendulumOptions, "colors">> & { colors?: Partial<PendulumColors> }): void;
  destroy(): void;
};

export const DEFAULTS: PendulumOptions;
export function createPendulum(el: HTMLElement, options?: Partial<PendulumOptions>): Pendulum;
