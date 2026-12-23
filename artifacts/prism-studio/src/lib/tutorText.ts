import type { MathPuzzle } from "./mathQuestions";

export const NEXT_PUZZLE = "Next puzzle";
export const HARDER_PUZZLE = "Make it a tiny bit harder";

export function requestedPuzzle(text: string, offeredNextPuzzle: boolean): "next" | "harder" | "easier" | null {
  const request = text.toLowerCase().replace(/[.!?,]+/g, "").replace(/\s+/g, " ").trim();
  const command = request
    .replace(/^please /, "")
    .replace(/ please$/, "")
    .replace(/^(?:can|could) (?:i|you|we) /, "")
    .replace(/^(?:let['’]?s|i want|i['’]?d like) /, "")
    .replace(/^(?:(?:give|show) me|try|have|do|get|start) /, "");
  const difficulty = /^(?:make (?:it|this) )?(?:a |an )?(?:tiny bit |little |bit )?(harder|easier)(?: (?:one|question|puzzle|problem))?$/.exec(command);
  if (difficulty) return difficulty[1] === "harder" ? "harder" : "easier";
  if (/^(?:the |a )?(?:next|new|another|one more)(?: (?:one|question|puzzle|problem))?$/.test(command)) {
    return "next";
  }
  if (offeredNextPuzzle && /^(?:yes|yeah|yep|sure|okay|ok|yes please|let['’]?s do it)$/.test(request)) {
    return "next";
  }
  return null;
}

export function nextPuzzlePrompt(puzzle: MathPuzzle): string {
  switch (puzzle.operator) {
    case "count":
      return "Here's your next puzzle! Tap each one on the board. How many do you see?";
    case "+":
      return `Here's your next puzzle! What is ${puzzle.leftCount} plus ${puzzle.rightCount}?`;
    case "-":
      return `Here's your next puzzle! Take away ${puzzle.rightCount} from ${puzzle.leftCount}. How many are left?`;
    case "compare":
      return "Here's your next puzzle! Which tower on the board has more? Pick Same if they match.";
  }
}

export function boardHint(puzzle: MathPuzzle): string {
  switch (puzzle.operator) {
    case "count":
      return "Try tapping each one only once. Say a number each time you tap.";
    case "+":
      return "Tap each one in the first group, then keep counting as you tap the second group.";
    case "-":
      return `Check that you took away ${puzzle.rightCount}. Then count only the ones you can still see.`;
    case "compare":
      return "Count the left tower, then count the right tower. Which number is bigger, or are they the same?";
  }
}

/** Tidy wording from the Edge Function before displaying or speaking it. */
const BUDDY_LABELS = ["Pip", "Mochi", "Bibo", "Lumi"];

export function polishTutorReply(text: string, buddyName: string, studentName = ""): string {
  let out = text;

  // "You spotted 1 apples" -> "You spotted 1 apple"
  out = out.replace(/\b(1|one) (apple|star|dinosaur|dino|rocket|dot)s\b/gi, "$1 $2");

  // Compare answers are words, not amounts: "You spotted right apples"
  out = out.replace(/\bspotted (left|right) (?:apple|star|dinosaur|dino|rocket|dot)s?\b/gi, "spotted that the $1 tower has more");
  out = out.replace(/\bspotted same (?:apple|star|dinosaur|dino|rocket|dot)s?\b/gi, "spotted that both towers are the same");

  // The buddy may have been renamed since a reply was written, and some replies
  // fall back to a stock buddy name. Always use the name the child chose.
  const name = buddyName.trim();
  if (name) {
    for (const label of BUDDY_LABELS) {
      if (label.toLowerCase() === name.toLowerCase()) continue;
      if (label.toLowerCase() === studentName.trim().toLowerCase()) continue;
      out = out.replace(new RegExp(`\\b${label}\\b`, "g"), name);
    }
  }
  return out;
}
