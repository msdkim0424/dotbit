// A picture of Nora in the beads a child picked, for a parent to send to someone. It says how many nights, never whose.
import { stillPose } from "../beads/acting";
import { BUDDY_GROUND } from "../beads/buddy";
import { castBeads, sleepers } from "../beads/cast";
import { beadReady, INK, paintBeads } from "../beads/paint";
import { COLS, ROWS } from "../beads/pose";
import { beadsOf, flock } from "../beads/wool";
import type { StoredChild } from "../session/store";

const W = 1080;
const H = 1350;

export async function noraPicture({ nights, wool, buddy }: Pick<StoredChild, "nights" | "wool" | "buddy">): Promise<File> {
  const icon = new Image();
  icon.src = `${import.meta.env.BASE_URL}icon-192.png`;
  await Promise.all([beadReady(), icon.decode(), ...[800, 600].map((weight) => document.fonts.load(`${weight} 60px Gabarito`))]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const write = (text: string, x: number, y: number, size: number, weight = 600) => {
    ctx.font = `${weight} ${size}px Gabarito`;
    ctx.letterSpacing = `${-size * 0.015}px`;
    ctx.fillText(text, x, y);
  };

  ctx.fillStyle = BUDDY_GROUND[buddy];
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, 1100);
  ctx.quadraticCurveTo(W / 2, 920, W, 1100);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.fill();

  const n = nights.length;
  const { wool: beads, lambs } = flock(beadsOf(nights, wool));
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  write(`${n} night${n === 1 ? "" : "s"}`, W / 2, 208, 190, 800);
  write(n === 1 ? "Nora's first bead." : `A bead for each one${lambs.length ? `, and ${lambs.length === 1 ? "a lamb" : `${lambs.length} lambs`}` : ""}.`, W / 2, 292, 50);

  const wide = 730;
  const floor = 1056;
  const pose = stillPose({ mood: "asleep", snore: 2.7 });
  const friends = sleepers(n, buddy).map((species) => ({ species, pose: stillPose({ mood: "asleep", snore: 0 }) }));
  const asleep = lambs.map((coat) => ({ wool: coat, pose: stillPose({ mood: "asleep", snore: 0 }) }));
  paintBeads(ctx, castBeads("nora", (W - wide) / 2, floor - (wide * ROWS) / COLS, wide, pose, beads, friends, undefined, asleep));

  ctx.fillStyle = INK;
  ctx.font = "800 58px Gabarito";
  ctx.letterSpacing = "-1px";
  const name = ctx.measureText("FiveStudy Kids").width;
  const left = (W - name - 92) / 2;
  ctx.drawImage(icon, left, 1132, 74, 74);
  write("FiveStudy Kids", left + 92 + name / 2, 1189, 58, 800);
  write("Ten minutes of math, reading and writing a night", W / 2, 1254, 38);
  write("kids.fivestudy.com", W / 2, 1306, 38);

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("No picture");
  return new File([blob], `nora-${n}-night${n === 1 ? "" : "s"}.png`, { type: "image/png" });
}

/** Phones and tablets have a sheet to send a picture with. Everywhere else it is saved. */
export function canSend(): boolean {
  try {
    return navigator.canShare?.({ files: [new File([""], "nora.png", { type: "image/png" })] }) ?? false;
  } catch {
    return false;
  }
}

export async function sendPicture(picture: File) {
  if (canSend()) {
    try {
      return await navigator.share({ files: [picture] });
    } catch (e) {
      // They closed the sheet.
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(picture);
  link.download = picture.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
