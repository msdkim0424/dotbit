import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { BUDDY_GROUND, EVERYONE } from "../beads/buddy";
import { LiveBuddy } from "../beads/LiveBuddy";
import { SPECIES_META } from "../beads/species";
import { useGround } from "../lib/ground";
import type { SpeciesKey } from "../lib/types";
import type { Child } from "../session/store";
import { Hill } from "./Hill";

/** Long enough for real double names ("Maximilian-Alexander"). */
const NAME_MAX = 20;

/** Who plays: a name and a buddy. The same screen in the session and on the parent page. */
export function Setup({ title, action, start, header, notice, onDone, onBack }: {
  title: string;
  /** What the button says. */
  action: string;
  /** The child to change. */
  start?: Child | null;
  /** The site's header, where this is the first thing on a page. */
  header?: React.ReactNode;
  notice?: React.ReactNode;
  onDone: (child: Child) => void;
  onBack?: () => void;
}) {
  const [name, setName] = useState(start?.name ?? "");
  const [buddy, setBuddy] = useState<SpeciesKey>(start?.buddy ?? "bibo");
  useGround(BUDDY_GROUND[buddy]);
  const clean = name.trim().replace(/\s+/g, " ");
  return (
    <form className="scene setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (clean) onDone({ name: clean, buddy });
      }}>
      {header}
      {onBack && <button type="button" className="tool back" aria-label="Back" onClick={onBack}><ArrowLeft aria-hidden="true" /></button>}
      <h1>{title}</h1>
      {notice}
      <label>
        <span className="label">Child&apos;s first name</span>
        <input className="field" value={name} maxLength={NAME_MAX} autoComplete="off" autoCorrect="off" autoCapitalize="words"
          spellCheck={false} enterKeyHint="go" required onChange={(e) => setName(e.target.value.slice(0, NAME_MAX))} />
      </label>
      <fieldset className="buddies">
        <legend className="sr-only">Pick a buddy</legend>
        {EVERYONE.map((species) => (
          <button key={species} type="button" aria-pressed={buddy === species} onClick={() => setBuddy(species)}>
            <LiveBuddy species={species} mood={buddy === species ? "idle" : "asleep"} />
            <span>{SPECIES_META[species].label}</span>
          </button>
        ))}
        <Hill />
      </fieldset>
      <div className="on-hill"><button type="submit" className="key key-act go" disabled={!clean}>{action}</button></div>
    </form>
  );
}
