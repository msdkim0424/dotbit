// Sign-in emails, sent through Resend using the Replit connector (as FiveStudy does). Connect Resend to
// this Repl under Integrations; the connector's from address is used.
//
// Outside production, if Resend isn't connected, the link and code are written to the server log instead
// so sign-in can be tried in development.
import { Resend } from "resend";
import { logger } from "./logger";

async function credentials(): Promise<{ apiKey: string; from: string } | null> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const token = process.env.REPL_IDENTITY
    ? `repl ${process.env.REPL_IDENTITY}`
    : process.env.WEB_REPL_RENEWAL
      ? `depl ${process.env.WEB_REPL_RENEWAL}`
      : null;
  if (!hostname || !token) return null;
  const res = await fetch(`https://${hostname}/api/v2/connection?include_secrets=true&connector_names=resend`, {
    headers: { Accept: "application/json", "X-Replit-Token": token },
  });
  if (!res.ok) throw new Error(`Replit connectors answered ${res.status}`);
  const data = (await res.json()) as { items?: { settings?: { api_key?: string; from_email?: string } }[] };
  const settings = data.items?.[0]?.settings;
  if (!settings?.api_key) return null;
  const address = settings.from_email || "noreply@fivestudy.com";
  return { apiKey: settings.api_key, from: address.includes("<") ? address : `FiveStudy Kids <${address}>` };
}

export class EmailNotSetUp extends Error {}

export async function sendSignInEmail(to: string, { link, code, minutes }: { link: string; code: string; minutes: number }): Promise<void> {
  const creds = await credentials();
  if (!creds) {
    if (process.env.NODE_ENV !== "production") {
      logger.warn({ link, code }, "Resend isn't connected: sign-in link written here instead of emailed (development only)");
      return;
    }
    throw new EmailNotSetUp("Resend isn't connected to this app.");
  }
  const typed = `${code.slice(0, 3)} ${code.slice(3)}`;
  const text = [
    "Sign in to FiveStudy Kids:",
    "",
    link,
    "",
    `Or type this code in the app: ${typed}`,
    "",
    `Each works once, for the next ${minutes} minutes.`,
    "If you didn't ask for this, you can ignore this email.",
  ].join("\n");
  // The app's ink and round button (docs/DESIGN.md).
  const html = `<div style="font-family:system-ui,sans-serif;font-size:17px;line-height:1.5;color:#1b1c21">
<p style="margin:0 0 28px"><a href="${link}" style="display:inline-block;background:#1b1c21;color:#fff;padding:16px 28px;border-radius:18px;text-decoration:none;font-size:19px;font-weight:800">Sign in to FiveStudy Kids</a></p>
<p style="margin:0">Or type this code in the app:</p>
<p style="margin:0 0 28px;font-size:34px;font-weight:800;letter-spacing:3px">${typed}</p>
<p style="margin:0;color:#5b5e68;font-size:15px">Each works once, for the next ${minutes} minutes. If you didn't ask for this, you can ignore this email.</p>
</div>`;
  const { error } = await new Resend(creds.apiKey).emails.send({
    from: creds.from,
    to,
    subject: "Your FiveStudy Kids sign-in link",
    text,
    html,
  });
  if (error) throw new Error(`Resend: ${error.message}`);
}
