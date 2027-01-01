import React, { useEffect, useRef, useState } from "react";

type Place = [x: number, y: number];

// Loose places that never overlap, in percent of the space for the beads.
const PLACES: Place[] = [[12, 25], [37, 19], [62, 29], [87, 21], [14, 76], [39, 81], [63, 73], [88, 79]];
const first = PLACES.slice(0, 7);

/** The same beads lined up in rows of five. */
const inRows = (n: number, i: number): Place => {
  const rows = Math.ceil(n / 5);
  return [16 + (i % 5) * 17, rows === 1 ? 50 : 27 + Math.floor(i / 5) * 46];
};

/** How many beads? Touch them to count, then choose the number. */
export function CountToy() {
  const [places, setPlaces] = useState(first);
  const [counted, setCounted] = useState<number[]>([0, 1, 2]);
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const timers = useRef<number[]>([]);
  const n = places.length;
  const from = n === 8 ? 6 : n - 1;

  const stop = () => timers.current.forEach(clearTimeout);
  const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
  useEffect(() => stop, []);

  function choose(answer: number) {
    if (right) return;
    stop();
    if (answer === n) {
      setCounted(places.map((_, i) => i));
      setRight(true);
      later(2000, () => {
        const next = [4, 5, 6, 7, 8].filter((k) => k !== n)[Math.floor(Math.random() * 4)];
        const skip = Math.floor(Math.random() * PLACES.length);
        setPlaces(Array.from({ length: next }, (_, i) => PLACES[(i * 3 + skip) % PLACES.length]));
        setCounted([]);
        setWrong([]);
        setRight(false);
      });
      return;
    }
    // Not that many: count them together, one at a time.
    setWrong([...wrong, answer]);
    setCounted([]);
    for (let i = 0; i < n; i++) later(500 + i * 260, () => setCounted((c) => [...c, i]));
  }

  return (
    <article className="k-toy k-math">
      <h2>Math</h2>
      <p>From counting to two-digit addition.</p>
      <div className="k-beads" role="group" aria-label="Beads to count" data-right={right || undefined}>
        {places.map((loose, i) => {
          const [x, y] = right ? inRows(n, i) : loose;
          return (
            <span key={i} style={{ transform: `translate(${x}%, ${y}%)`, transitionDelay: `${i * 28}ms` }}>
              <button type="button" className="bead" aria-pressed={counted.includes(i)} aria-label={`Bead ${i + 1}`}
                onClick={() => setCounted((c) => (c.includes(i) ? c : [...c, i]))} />
            </span>
          );
        })}
      </div>
      <div className="k-keys">
        {[from, from + 1, from + 2].map((k) => (
          <button key={k} type="button" className="key" onClick={() => choose(k)} disabled={wrong.includes(k)}
            data-out={wrong.includes(k) || undefined} data-right={(right && k === n) || undefined}>
            {k}
          </button>
        ))}
      </div>
    </article>
  );
}
