// Standalone preview for the Number Stairs game: open /stairs.html on the dev server.
// Not part of the app; the production build only bundles index.html.
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import type { SpeciesKey, TokenKey } from "./lib/supabase";
import { BuddyAvatar, SPECIES_META } from "./components/DotBitCreature";
import { NumberStairs } from "./components/NumberStairs";
import { stairsResultMessage } from "./lib/numberStairs";
import { Wordmark } from "./components/Wordmark";

const SPECIES: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];
const TOKENS: TokenKey[] = ["apple", "star", "dino", "rocket"];

function Preview() {
  const query = new URLSearchParams(window.location.search);
  const [species, setSpecies] = useState<SpeciesKey>(
    SPECIES.includes(query.get("species") as SpeciesKey) ? (query.get("species") as SpeciesKey) : "pip"
  );
  const [token, setToken] = useState<TokenKey>("apple");
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    document.documentElement.dataset.buddy = species;
  }, [species]);

  const say = (line: string) => setLog((prev) => [line, ...prev].slice(0, 6));

  return (
    <div className="min-h-dvh p-4 sm:p-6">
      <div className="max-w-[860px] mx-auto flex flex-col gap-4">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Wordmark />
          <span className="text-[15px] font-bold text-ink-2">Number Stairs preview</span>
          <div className="ml-auto flex items-center gap-1.5" role="group" aria-label="Buddy">
            {SPECIES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={species === s}
                title={SPECIES_META[s].label}
                onClick={() => setSpecies(s)}
                className={`rounded-[0.8rem] p-0.5 cursor-pointer ${species === s ? "ring-3 ring-ink" : ""}`}
              >
                <BuddyAvatar species={s} size={40} />
              </button>
            ))}
          </div>
          <div className="seg grid-cols-4" role="group" aria-label="Counters">
            {TOKENS.map((t) => (
              <button key={t} type="button" aria-pressed={token === t} onClick={() => setToken(t)} className="seg-item capitalize">
                {t}
              </button>
            ))}
          </div>
        </header>

        <NumberStairs
          key={species}
          species={species}
          token={token}
          storageKey={`dotbit:number-stairs:preview:${species}`}
          onGameOver={(r) => say(`Game over → buddy hears: “${stairsResultMessage(r)}”`)}
          onMilestone={(n) => say(`Milestone: ${n} steps`)}
          onExit={() => say("Exit pressed (the app will swap back to the math board)")}
        />

        <div className="card p-4 sm:p-5">
          <p className="text-[14px] font-extrabold text-ink-2">Events the app will receive</p>
          {log.length === 0 ? (
            <p className="mt-1 text-[16px] font-bold">Nothing yet. Play a round.</p>
          ) : (
            <ul className="mt-1 space-y-1 text-[16px] font-bold">
              {log.map((line, i) => (
                <li key={`${i}-${line}`}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Preview />
  </React.StrictMode>
);
