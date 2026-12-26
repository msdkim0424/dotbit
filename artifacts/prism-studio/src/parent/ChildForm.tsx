import React, { useState } from "react";
import { BuddyAvatar, SPECIES_META } from "../components/DotBitCreature";
import type { SpeciesKey } from "../lib/supabase";
import type { ChildProfile } from "./account";

const SPECIES: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];

/** Add a child, or change a child's name and buddy. */
export function ChildForm({
  start,
  onSave,
  onCancel,
}: {
  start?: ChildProfile;
  onSave: (c: { name: string; buddy: SpeciesKey; id?: string }) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(start?.name ?? "");
  const [buddy, setBuddy] = useState<SpeciesKey>(start?.buddy ?? "pip");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim() || busy) return;
        setBusy(true);
        setError("");
        try {
          await onSave({ id: start?.id, name: name.trim(), buddy });
        } catch {
          setError("That didn't save. Check your connection and try again.");
          setBusy(false);
        }
      }}
    >
      <label>
        <span className="label">Child&apos;s first name</span>
        <input className="field" value={name} maxLength={20} autoComplete="off" autoFocus={!start}
          onChange={(e) => setName(e.target.value)} />
      </label>
      <fieldset>
        <legend className="label">Their buddy</legend>
        <div className="grid grid-cols-4 gap-2">
          {SPECIES.map((s) => (
            <button key={s} type="button" aria-pressed={buddy === s} onClick={() => setBuddy(s)}
              className={`flex flex-col items-center gap-1.5 rounded-[1.25rem] p-2 cursor-pointer text-[15px] font-extrabold ${
                buddy === s ? "bg-mist shadow-[inset_0_0_0_3px_var(--color-ink)]" : ""
              }`}>
              <BuddyAvatar species={s} size={60} />
              {SPECIES_META[s].label}
            </button>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-[15px] font-bold text-coral-edge">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={!name.trim() || busy} className="key key-brand h-13 px-6 text-[17px] min-h-12">
          {start ? "Save" : "Add child"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="key key-white h-13 px-6 text-[17px] min-h-12">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
