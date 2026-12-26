// Grade 1-2 math: the things the buddy talks about. Short stories read aloud, shapes, coins and clock times.
//
// Stories are split into sentences on purpose: "6 birds sit in a tree." "3 fly away." "How many are still in the
// tree?" Each sentence repeats across many stories, so the recorded voice can play a story from its pieces.

/** join: some more come. separate: some go away. parts: two kinds together. compare: how many more one has. */
export type StoryKind = "join" | "separate" | "parts" | "compare";

export interface Story {
  id: string;
  kind: StoryKind;
  /** What the a things look like, and the b things for parts and compare. */
  picture: string;
  other?: string;
  /** Sentence one, with the first number. */
  start: (a: number) => string;
  /** Sentence two, with the second number. */
  change: (b: number) => string;
  question: string;
  /** Lowest level (1 to 3) the story is told at. */
  level: number;
}

const s = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const STORIES: Story[] = [
  {
    id: "birds-in", kind: "join", picture: "🐦", level: 1,
    start: (a) => `${a} birds sit in a tree.`,
    change: (b) => `${b} more ${s(b, "flies", "fly")} in.`,
    question: "How many birds are in the tree now?",
  },
  {
    id: "ducks-in", kind: "join", picture: "🦆", level: 1,
    start: (a) => `${a} ducks swim in the pond.`,
    change: (b) => `${b} more ${s(b, "jumps", "jump")} in.`,
    question: "How many ducks are in the pond now?",
  },
  {
    id: "birds-away", kind: "separate", picture: "🐦", level: 1,
    start: (a) => `${a} birds sit in a tree.`,
    change: (b) => `${b} ${s(b, "flies", "fly")} away.`,
    question: "How many birds are still in the tree?",
  },
  {
    id: "cookies", kind: "separate", picture: "🍪", level: 1,
    start: (a) => `There are ${a} cookies on the plate.`,
    change: (b) => `We eat ${b}.`,
    question: "How many cookies are left?",
  },
  {
    id: "balloons", kind: "separate", picture: "🎈", level: 2,
    start: (a) => `There are ${a} balloons at the party.`,
    change: (b) => `${b} ${s(b, "pops", "pop")}.`,
    question: "How many balloons are left?",
  },
  {
    id: "apples", kind: "parts", picture: "🍎", other: "🍏", level: 2,
    start: (a) => `${a} apples are red.`,
    change: (b) => `${b} ${s(b, "apple is", "apples are")} green.`,
    question: "How many apples are there altogether?",
  },
  {
    id: "fish", kind: "parts", picture: "🐠", other: "🐟", level: 2,
    start: (a) => `${a} yellow fish swim by.`,
    change: (b) => `Then ${b} blue fish swim by.`,
    question: "How many fish swam by altogether?",
  },
  {
    id: "shells", kind: "compare", picture: "🐚", other: "🐚", level: 3,
    start: (a) => `Mia finds ${a} shells.`,
    change: (b) => `Leo finds ${b} shells.`,
    question: "How many more shells does Mia have than Leo?",
  },
  {
    id: "stars", kind: "compare", picture: "⭐", other: "⭐", level: 3,
    start: (a) => `Mia gets ${a} stars.`,
    change: (b) => `Leo gets ${b} stars.`,
    question: "How many more stars does Mia have than Leo?",
  },
];

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

export type ShapeName = "circle" | "triangle" | "square" | "rectangle" | "pentagon" | "hexagon";

export const SIDES: Record<ShapeName, number> = { circle: 0, triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6 };

/** How a shape is drawn: turned (degrees) and squashed (1 is the usual picture). Squares and circles never squash. */
export interface ShapeLook {
  name: ShapeName;
  turn: number;
  stretch: number;
}

/** Shapes children mix up with each other. */
export const SHAPE_COUSINS: Partial<Record<ShapeName, ShapeName>> = {
  square: "rectangle",
  rectangle: "square",
  pentagon: "hexagon",
  hexagon: "pentagon",
};

export const FIRST_SHAPES: ShapeName[] = ["circle", "triangle", "square", "rectangle"];
export const ALL_SHAPES: ShapeName[] = [...FIRST_SHAPES, "pentagon", "hexagon"];
export const SIDED_SHAPES: ShapeName[] = ["triangle", "square", "rectangle", "pentagon", "hexagon"];

/** Corner points of a shape on a 100 by 100 board, or null for a circle. */
export function shapePoints(look: ShapeLook): [number, number][] | null {
  const { name, turn, stretch } = look;
  let pts: [number, number][];
  const ring = (n: number, start: number): [number, number][] =>
    Array.from({ length: n }, (_, i) => {
      const t = ((start + (360 / n) * i) * Math.PI) / 180;
      return [Math.cos(t), Math.sin(t)];
    });
  switch (name) {
    case "circle": return null;
    case "triangle": pts = ring(3, -90).map(([x, y]) => [x, y * 0.95 + 0.2]); break;
    case "square": pts = [[-0.72, -0.72], [0.72, -0.72], [0.72, 0.72], [-0.72, 0.72]]; break;
    case "rectangle": pts = [[-0.95, -0.55], [0.95, -0.55], [0.95, 0.55], [-0.95, 0.55]]; break;
    case "pentagon": pts = ring(5, -90); break;
    case "hexagon": pts = ring(6, 0); break;
  }
  const sx = name === "triangle" ? stretch : 1;
  const sy = name === "rectangle" ? stretch : 1;
  const t = (turn * Math.PI) / 180;
  return pts.map(([x, y]) => {
    const X = x * sx, Y = y * sy;
    return [50 + 42 * (X * Math.cos(t) - Y * Math.sin(t)), 50 + 42 * (X * Math.sin(t) + Y * Math.cos(t))];
  });
}

// ---------------------------------------------------------------------------
// Coins and clocks
// ---------------------------------------------------------------------------

export type CoinValue = 1 | 5 | 10;
export const COIN_NAMES: Record<CoinValue, string> = { 1: "penny", 5: "nickel", 10: "dime" };

/** "4:30" for half past 4, "12:00" for 12 o'clock. */
export const timeText = (hour: number, half: boolean) => `${hour}:${half ? "30" : "00"}`;
export const nextHour = (h: number) => (h % 12) + 1;
export const prevHour = (h: number) => ((h + 10) % 12) + 1;
