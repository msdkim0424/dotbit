import React, { useEffect, useRef, useState } from "react";
import { DotPicture } from "../session/DotPicture";

const PICTURES: Record<string, string> = { sun: "☀️", frog: "🐸", hat: "🎩", dog: "🐶", bus: "🚌", fish: "🐟" };
/** A word to read, and the pictures to choose from. */
const ROUNDS = [
  { word: "frog", choices: ["sun", "frog", "hat"] },
  { word: "bus", choices: ["bus", "dog", "fish"] },
  { word: "sun", choices: ["hat", "fish", "sun"] },
  { word: "dog", choices: ["frog", "dog", "bus"] },
];

/** Read the word, choose its picture. */
export function ReadToy() {
  const [turn, setTurn] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  const timer = useRef(0);
  const { word, choices } = ROUNDS[turn % ROUNDS.length];
  useEffect(() => () => clearTimeout(timer.current), []);

  function choose(picture: string) {
    if (right) return;
    if (picture !== word) {
      setWrong([...wrong, picture]);
      return;
    }
    setRight(true);
    timer.current = window.setTimeout(() => {
      setTurn(turn + 1);
      setWrong([]);
      setRight(false);
    }, 1500);
  }

  return (
    <article className="k-toy k-read">
      <h2>Reading</h2>
      <p>From letter sounds to short stories.</p>
      <div className="k-word">{word}</div>
      <div className="k-pictures">
        {choices.map((picture) => (
          <button key={picture} type="button" className="key" onClick={() => choose(picture)} disabled={wrong.includes(picture)}
            data-out={wrong.includes(picture) || undefined} data-right={(right && picture === word) || undefined}>
            <DotPicture picture={PICTURES[picture]} label={picture} className="k-picture" />
          </button>
        ))}
      </div>
    </article>
  );
}
