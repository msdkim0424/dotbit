// Grade 1-2 writing screens without a pen: spelling a word (in boxes, on a line, or after a look), picking the
// right spelling, building a sentence, fixing one, and the missing word.
import React, { useEffect, useState } from "react";
import { Delete, Eye } from "lucide-react";
import { playTapSound } from "../../lib/sfx";
import { spokenWord } from "../contentWrite2";
import { diagnoseCloze, diagnoseFix, diagnoseSentence, diagnoseSpelling, fixTarget } from "../engineWrite2";
import { pause, say, saySound } from "../voice";
import { Answers, Board, Choice, Done, Gap, Passage, PictureKey, Speaker, Spelling } from "./parts";
import { canAnswer, useSayAfterAsk, useTogether, type Of, type TaskProps } from "./shared";

const ALPHABET = [..."abcdefghijklmnopqrstuvwxyz"];
const LONGEST = 9;

/** What says which word to spell: its picture, a phrase it belongs in, or a look at it before it is covered. */
function SpellCue({ item, phase, looking, onLook, onHear }: Pick<TaskProps<Of<"spell">>, "item" | "phase"> & {
  looking: boolean;
  onLook: () => void;
  onHear: () => void;
}) {
  const { word, lookMs } = item;
  if (lookMs > 0) {
    // Another look only after a try: the point is to hold the word in your head.
    const again = !looking && (phase === "retry" || phase === "final");
    return (
      <Board wide={[4.4, 1.5]} most={104} least={40}>
        <div className="plate word-plate" data-visible={looking} data-look={looking ? "showing" : "covered"}>
          <span aria-hidden={!looking}>{word.text}</span>
          <button type="button" className="lid" aria-label="Look again" disabled={!again} onClick={onLook}>{again && <Eye aria-hidden="true" />}</button>
        </div>
      </Board>
    );
  }
  if (word.picture) {
    return (
      <Board wide={[1, 1]} most={230} least={80}>
        <PictureKey picture={word.picture} label="Hear the word again" phase={phase} onTap={onHear} />
      </Board>
    );
  }
  const speaker = <Speaker label="Hear the word again" disabled={phase === "together"} onTap={onHear} />;
  if (!word.phrase) return <Board wide={[1, 1]} most={150} least={64}>{speaker}</Board>;
  const [before, after] = word.phrase.split(new RegExp(`\\b${word.text}\\b`));
  const across = word.phrase.length * 0.18;
  return (
    <Board wide={[1.4 + across, 1]} tall={[across, 1.6]} most={150} least={64}>
      {speaker}
      <p className="phrase">{before}<Gap room={word.text.length} />{after}</p>
    </Board>
  );
}

/**
 * Spell a word. Boxes: one box for each sound, filled from tiles. Line: letters on a line, then the check mark. Look,
 * cover, write: the word shows for a moment first.
 */
export function SpellTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"spell">>) {
  const { word, boxes, tiles, lookMs } = item;
  const chunks = word.graphemes ?? [...word.text];
  const empty: (string | null)[] = boxes ? chunks.map(() => null) : [];
  const [placed, setPlaced] = useState(empty);
  const [looking, setLooking] = useState(lookMs > 0);
  /** The box the buddy is filling. */
  const [at, setAt] = useState(-1);
  const [wrong, setWrong] = useState(false);
  const hear = () => void say(spokenWord(word));
  useSayAfterAsk(item, phase, hear, lookMs > 0 || placed.some(Boolean));

  useEffect(() => {
    if (!looking || phase === "together") return;
    const id = setTimeout(() => setLooking(false), lookMs);
    return () => clearTimeout(id);
  }, [looking, lookMs, phase]);
  useEffect(() => {
    if (phase === "final") setPlaced(empty);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useTogether(phase, async (live) => {
    setPlaced(empty);
    if (lookMs > 0) {
      setLooking(true);
      await pause(600);
    }
    for (let i = 0; i < chunks.length && live(); i++) {
      setAt(i);
      setPlaced(boxes ? chunks.map((c, j) => (j <= i ? c : null)) : chunks.slice(0, i + 1));
      // Words built one box for each sound are said sound by sound, others letter by letter.
      if (word.graphemes) await saySound(word.sounds[i], i);
      else {
        playTapSound(i);
        await pause(420);
      }
    }
    setAt(-1);
    if (live()) await say(word.text, { rate: 0.8 });
  }, () => {
    if (lookMs > 0) setLooking(false);
    onShown();
  });

  const open = canAnswer(phase) && !looking;
  const attempt = placed.join("");
  function check(text: string) {
    const d = diagnoseSpelling(word, text);
    setWrong(!d.correct);
    onAnswer(d);
  }
  function put(tile: string) {
    playTapSound(placed.filter(Boolean).length);
    if (!boxes) {
      if (placed.length < LONGEST) setPlaced([...placed, tile]);
      return;
    }
    const free = placed.indexOf(null);
    if (free === -1) return;
    const next = placed.map((x, i) => (i === free ? tile : x));
    setPlaced(next);
    if (!next.includes(null)) check(next.join(""));
  }

  const right = phase === "done" || undefined;
  const settle = { "data-wrong": wrong || undefined, onAnimationEnd: () => setWrong(false) };
  return (
    <>
      <SpellCue item={item} phase={phase} looking={looking} onLook={() => setLooking(true)} onHear={hear} />
      {boxes ? (
        <div className="letter-boxes" role="group" aria-label="One box for each sound" {...settle}>
          {placed.map((x, i) => (
            <button key={i} type="button" className="letter-box" data-box={i} data-full={!!x || undefined} data-lit={at === i || right} disabled={!open || !x}
              aria-label={x ? `Box ${i + 1}: ${x}. Tap to take it out` : `Box ${i + 1}, empty`}
              onClick={() => setPlaced(placed.map((y, j) => (j === i ? null : y)))}>
              {x}
            </button>
          ))}
        </div>
      ) : (
        <div className="letter-line" {...settle}>
          <p data-line={attempt} data-open={open || undefined} data-lit={right} style={{ "--len": Math.max(6, attempt.length) } as React.CSSProperties}
            aria-label={attempt ? `You wrote ${attempt}` : "Nothing written yet"}>{attempt}</p>
          <button type="button" className="key" aria-label="Take the last letter out" disabled={!open || !attempt} onClick={() => setPlaced(placed.slice(0, -1))}>
            <Delete aria-hidden="true" />
          </button>
          <Done disabled={!open || !attempt} onTap={() => check(attempt)} />
        </div>
      )}
      <div className="tiles" data-few={tiles ? "" : undefined} style={{ "--n": (tiles ?? ALPHABET).length } as React.CSSProperties}>
        {(tiles ?? ALPHABET).map((tile) => (
          <button key={tile} type="button" className="key" data-tile={tile} disabled={!open} aria-label={tile.length > 1 ? `Letters ${tile}` : `Letter ${tile}`}
            onClick={() => put(tile)}>
            {tile}
          </button>
        ))}
      </div>
    </>
  );
}

/** Which of these is spelled right? Each wrong one is a real slip: the short vowel, or a spelling that sounds right. */
export function PickSpellingTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"pick-spelling">>) {
  const { word, options } = item;
  const [at, setAt] = useState(-1);
  const [missed, setMissed] = useState(false);
  const showing = phase === "together" && at >= 0;
  const hear = () => void say(word.text);
  useSayAfterAsk(item, phase, hear, missed);

  useTogether(phase, async (live) => {
    for (let i = 0; i < word.text.length && live(); i++) {
      setAt(i);
      playTapSound(i);
      await pause(420);
    }
    if (live()) await say(word.text, { rate: 0.8 });
  }, () => {
    setAt(-1);
    onShown();
  });

  return (
    <>
      <Board wide={[1, 1]} most={280} least={96}>
        <PictureKey picture={word.picture!} label="Hear the word again" phase={phase} onTap={hear} />
      </Board>
      <Answers count={options.length} longest={Math.max(...options.map((o) => o.length))}>
        {options.map((o) => (
          <Choice key={o} value={o} label={`Spelled ${[...o].join(" ")}`} phase={phase} lit={showing && o === word.text}
            judge={() => diagnoseSpelling(word, o)}
            onAnswer={(d) => {
              if (!d.correct) setMissed(true);
              onAnswer(d);
            }}>
            <Spelling letters={[...o]} pale={(i) => showing && o === word.text && i > at} />
          </Choice>
        ))}
      </Answers>
    </>
  );
}

// ---------------------------------------------------------------------------
// Sentences
// ---------------------------------------------------------------------------

const wordLabel = (w: string) => (w === "." ? "Period" : `The word ${w}`);

/** Build a sentence from word tiles: tap a tile to add it, tap it on the line to take it back. */
export function SentenceTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"build-sentence">>) {
  const { words, tiles } = item;
  const [line, setLine] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    if (phase === "final") setLine([]);
  }, [phase]);
  useTogether(phase, async (live) => {
    setLine([]);
    const order: number[] = [];
    for (const w of words) order.push(tiles.findIndex((t, i) => t === w && !order.includes(i)));
    for (let n = 1; n <= order.length && live(); n++) {
      setLine(order.slice(0, n));
      playTapSound(n);
      await pause(550);
    }
  }, onShown);

  const open = canAnswer(phase);
  function add(i: number) {
    playTapSound(line.length);
    const next = [...line, i];
    setLine(next);
    if (next.length < words.length) return;
    const d = diagnoseSentence(item, next.map((j) => tiles[j]));
    setWrong(!d.correct);
    onAnswer(d);
  }
  return (
    <>
      <div className="board">
        <div className="sentence" role="group" aria-label="Your sentence" data-line={line.map((i) => tiles[i]).join(" ")} data-wrong={wrong || undefined}
          onAnimationEnd={() => setWrong(false)}>
          {line.map((i) => (
            <button key={i} type="button" className="key word" data-lit={phase === "done" || undefined} disabled={!open}
              aria-label={`${wordLabel(tiles[i])}: tap to take it back`} onClick={() => setLine(line.filter((j) => j !== i))}>
              {tiles[i]}
            </button>
          ))}
        </div>
      </div>
      <div className="words">
        {tiles.map((t, i) => (
          <button key={i} type="button" className="key word" data-tile={t} data-used={line.includes(i) || undefined} disabled={!open || line.includes(i)}
            aria-label={wordLabel(t)} onClick={() => add(i)}>
            {t}
          </button>
        ))}
      </div>
    </>
  );
}

const capitalised = (w: string) => w[0].toUpperCase() + w.slice(1);

/** One thing in the sentence is wrong. Tap it, or tap the end if it needs a period. */
export function FixSentenceTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"fix-sentence">>) {
  const { words, at } = item;
  const [fixed, setFixed] = useState(false);

  useEffect(() => {
    if (phase === "final") setFixed(false);
  }, [phase]);
  useTogether(phase, async (live) => {
    await pause(500);
    if (!live()) return;
    setFixed(true);
    playTapSound(4);
    await pause(1300);
  }, onShown);

  const body = words.filter((w) => !/^[.?!]$/.test(w));
  const stop = words.length > body.length ? words[words.length - 1] : fixed ? "." : "";
  const word = (target: string, label: string, mended: boolean, text: string) => (
    <Choice key={target} value={target} label={label} phase={phase} lit={fixed && mended} disabled={fixed} judge={() => diagnoseFix(item, target)}
      onAnswer={(d) => {
        if (d.correct) setFixed(true);
        onAnswer(d);
      }}
      className="word">
      {text}
    </Choice>
  );
  return (
    <div className="board">
      <div className="fix" role="group" aria-label="The sentence">
        {body.map((w, i) => {
          const shown = fixed && i === at ? capitalised(w) : w;
          return word(fixTarget(i, words), `The word ${shown}`, i === at, shown);
        })}
        {word(fixTarget(words.length, words), stop ? "The end of the sentence" : "The end of the sentence: nothing here", at === words.length, stop)}
      </div>
    </div>
  );
}

/** Pick the word that fills the gap. */
export function ClozeTask({ item, phase, onAnswer, onShown }: TaskProps<Of<"cloze">>) {
  const { text, answer, options } = item;
  const [filled, setFilled] = useState<string | null>(null);
  const [before, after] = text.split("___");

  useEffect(() => {
    if (phase === "final") setFilled(null);
  }, [phase]);
  useTogether(phase, async (live) => {
    await pause(500);
    if (!live()) return;
    setFilled(answer);
    playTapSound(4);
    await pause(1300);
  }, onShown);

  const longest = Math.max(...options.map((o) => o.length));
  return (
    <>
      <Passage length={text.length - 3 + longest} lines={2}>{before}<Gap room={longest}>{filled}</Gap>{after}</Passage>
      <Answers count={options.length} longest={longest}>
        {options.map((o) => (
          <Choice key={o} value={o} label={`The word ${o}`} phase={phase} disabled={!!filled} judge={() => diagnoseCloze(item, o)}
            onAnswer={(d) => {
              if (d.correct) setFilled(o);
              onAnswer(d);
            }}>
            {o}
          </Choice>
        ))}
      </Answers>
    </>
  );
}
