// One puzzle a friend gets wrong, on the friend's own page. It is judged by the app's own code (session/engine.ts), and
// Nora asks, helps and praises in the app's own words (session/lines.ts).
import React, { useEffect, useRef, useState } from "react";
import { LiveBuddy } from "../beads/LiveBuddy";
import { LISTEN_WORDS, type Word } from "../session/content";
import { DotPicture } from "../session/DotPicture";
import { answerOf, diagnoseAdd, diagnoseCount, diagnoseLetter, diagnoseRead, type Diagnosis, type Item, type Tap } from "../session/engine";
import { AFTER_HELP, askLine, hintLine, PRAISE } from "../session/lines";
import { Cup } from "../session/tasks/parts";
import { WOOL } from "./coat";
import type { HabitOf } from "./friends";

type Of<K extends Item["kind"]> = Extract<Item, { kind: K }>;
type Asked = Of<"count"> | Of<"add"> | Of<"letter"> | Of<"read">;
interface Round {
  item: Asked;
  answers: string[];
}

const word = (text: string): Word => LISTEN_WORDS.find((w) => w.text === text)!;
const count = (n: number, ...answers: number[]): Round => ({ item: { kind: "count", skill: "count", n }, answers: answers.map(String) });
const add = (a: number, b: number, ...answers: number[]): Round => ({ item: { kind: "add", skill: "add-cover", a, b }, answers: answers.map(String) });
const letter = (text: string): Round => ({ item: { kind: "letter", skill: "first-letter", word: word(text), options: ["b", "d"] }, answers: ["b", "d"] });
const read = (text: string, ...answers: string[]): Round => ({ item: { kind: "read", skill: "read-word", word: word(text), options: answers.map(word) }, answers });
/** One after another, and then from the start. The wrong answers are what this friend would say. */
const ROUNDS: Record<HabitOf, Round[]> = {
  hank: [add(5, 3, 3, 7, 8), add(4, 2, 5, 6, 7), add(6, 3, 3, 8, 9), add(5, 4, 8, 9, 10)],
  viv: [read("frog", "fish", "frog", "flag"), read("cat", "crab", "cup", "cat"), read("duck", "duck", "dog", "drum"), read("sun", "sock", "sun", "sled")],
  deb: [letter("dog"), letter("bus"), letter("bed"), letter("duck")],
  jeff: [count(6, 6, 7, 9), count(8, 7, 8, 10), count(5, 4, 5, 7), count(7, 6, 7, 9)],
};

function judge(item: Asked, answer: string, taps: Tap[], ms: number): Diagnosis {
  switch (item.kind) {
    case "count": return diagnoseCount(item.n, taps, Number(answer), ms);
    case "add": return diagnoseAdd({ ...item, covered: true }, taps, Number(answer), ms);
    case "letter": return diagnoseLetter(item.word, answer);
    case "read": return diagnoseRead(item.word, word(answer));
  }
}

export function Puzzle({ of }: { of: HabitOf }) {
  const [turn, setTurn] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  /** Her hint or her praise. Before that she asks. */
  const [said, setSaid] = useState("");
  const [right, setRight] = useState(false);
  const [taps, setTaps] = useState<Tap[]>([]);
  const began = useRef(performance.now());
  const timer = useRef(0);
  const { item, answers } = ROUNDS[of][turn % ROUNDS[of].length];
  useEffect(() => () => clearTimeout(timer.current), []);

  function begin() {
    setTaps([]);
    began.current = performance.now();
  }
  function choose(answer: string) {
    if (right) return;
    const { correct, finding } = judge(item, answer, taps, performance.now() - began.current);
    if (!correct) {
      setWrong([...wrong, answer]);
      setSaid(hintLine(finding, item));
      return begin();
    }
    setRight(true);
    setSaid(wrong.length ? AFTER_HELP[1] : PRAISE[finding]?.[0] ?? "You got it!");
    timer.current = window.setTimeout(() => {
      setTurn(turn + 1);
      setWrong([]);
      setSaid("");
      setRight(false);
      begin();
    }, 2400);
  }

  const beads = (group: Tap["group"], n: number) => (
    <div className="p-beads" role="group" aria-label="Beads to count">
      {Array.from({ length: n }, (_, index) => (
        <button key={index} type="button" className="bead" aria-label={`Bead ${index + 1}`}
          aria-pressed={taps.some((t) => t.group === group && t.index === index)} onClick={() => setTaps([...taps, { group, index }])} />
      ))}
    </div>
  );

  return (
    <div className="p">
      <LiveBuddy who="nora" wool={WOOL} mood={right ? "celebrating" : said ? "speaking" : "idle"} watch={{ x: 0.5, y: 0.4 }} />
      <p className="p-says" role="status">{said || askLine(item)}</p>
      <div className="p-show">
        {item.kind === "count" && beads("a", item.n)}
        {item.kind === "add" && <><Cup n={item.a} label={`${item.a} under the cup`} />{beads("b", item.b)}</>}
        {item.kind === "letter" && <DotPicture picture={item.word.picture} label={item.word.text} className="p-picture" />}
        {item.kind === "read" && <b>{item.word.text}</b>}
      </div>
      <div className="p-keys">
        {answers.map((answer) => (
          <button key={`${turn} ${answer}`} type="button" className="key" onClick={() => choose(answer)} disabled={wrong.includes(answer)}
            data-out={wrong.includes(answer) || undefined} data-right={(right && answer === String(answerOf(item))) || undefined}>
            {item.kind === "read" ? <DotPicture picture={word(answer).picture} label={answer} className="p-picture" /> : answer}
          </button>
        ))}
      </div>
    </div>
  );
}
