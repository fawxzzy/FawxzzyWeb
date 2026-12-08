import { escapeHtml } from "../auth-send-email/render.mjs";

/**
 * Renders one Mazer Help notification for the owner.
 *
 * Everything that comes from the database row is treated as untrusted (the
 * message and the email address are typed by players, guests included):
 *  - the subject is built ONLY from validated enums and integers and the
 *    reference code, never from the message or the email;
 *  - Reply-To is set only when the typed address passes a strict single-line
 *    check; otherwise it is omitted and the body says so;
 *  - the HTML part escapes every dynamic value, builds no link and loads no
 *    image; the text part carries the same fields.
 */

export const MAX_MESSAGE_CHARS = 4_000;

const CATEGORY_LABELS = { bug: "Bug", question: "Question", idea: "Idea", other: "Message" };
const PLATFORM_LABELS = { ios: "iOS", android: "Android", desktop: "Desktop", other: "Other" };
const REF_CODE = /^MZ-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIEWPORT = /^[0-9]{2,5}x[0-9]{2,5}$/;
const GAME_MODE = /^[a-z][a-z0-9_]{0,31}$/;
const BUILD_ID = /^[A-Za-z0-9._+-]{1,64}$/;
// Stricter than the table CHECK: the CHECK still admits quotes, commas and angle brackets.
const REPLY_ADDRESS = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export class RowError extends Error {
  constructor(message) {
    super(message);
    this.name = "RowError";
  }
}

export function isReplyAddress(value) {
  return typeof value === "string" && value.length <= 254 && REPLY_ADDRESS.test(value);
}

function pick(map, key) {
  return typeof key === "string" && Object.hasOwn(map, key) ? key : null;
}

function level(value) {
  return Number.isInteger(value) && value >= 0 && value <= 1_000_000 ? value : null;
}

/** Strip control characters except newline and tab; normalise line endings; cap the length. */
export function cleanMessage(value) {
  const text = String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u2028\u2029]/g, "");
  const chars = Array.from(text.trim());
  return chars.length > MAX_MESSAGE_CHARS ? `${chars.slice(0, MAX_MESSAGE_CHARS).join("")}\n[message shortened]` : chars.join("");
}

/** One display line from stored text: control characters and line breaks removed. */
function oneLine(value, maxChars = 254) {
  return Array.from(String(value ?? "").replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, " ")).slice(0, maxChars).join("").trim();
}

function formatTime(createdAt) {
  const date = new Date(createdAt);
  if (typeof createdAt !== "string" || Number.isNaN(date.getTime())) return { newYork: "unknown", utc: "unknown" };
  const newYork = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
  return { newYork, utc: `${date.toISOString().slice(0, 16).replace("T", " ")} UTC` };
}

/**
 * Turn the claimed row into display-safe fields. Throws RowError only when the
 * row cannot be sent at all (no usable reference code or message).
 */
export function normaliseRow(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) throw new RowError("row missing");
  if (typeof row.ref_code !== "string" || !REF_CODE.test(row.ref_code)) throw new RowError("reference code invalid");
  const message = cleanMessage(row.message);
  if (!message) throw new RowError("message empty");
  const categoryKey = pick(CATEGORY_LABELS, row.category) ?? "other";
  const signedIn = row.signed_in === true;
  return {
    ref: row.ref_code,
    message,
    categoryKey,
    categoryLabel: CATEGORY_LABELS[categoryKey],
    contactEmail: oneLine(row.contact_email),
    replyTo: isReplyAddress(row.contact_email) ? row.contact_email : null,
    signedIn,
    userId: signedIn && typeof row.user_id === "string" && UUID.test(row.user_id) ? row.user_id.toLowerCase() : null,
    level: level(row.player_level),
    gameMode: typeof row.game_mode === "string" && GAME_MODE.test(row.game_mode) ? row.game_mode : null,
    build: typeof row.build_id === "string" && BUILD_ID.test(row.build_id) ? row.build_id : null,
    platform: PLATFORM_LABELS[pick(PLATFORM_LABELS, row.platform)] ?? null,
    standalone: row.standalone === true ? "Installed app" : row.standalone === false ? "Browser tab" : null,
    viewport: typeof row.viewport === "string" && VIEWPORT.test(row.viewport) ? row.viewport.replace("x", " x ") : null,
    time: formatTime(row.created_at),
  };
}

export function renderHelpEmail(row, { to }) {
  const view = normaliseRow(row);
  const subject = `[Mazer Help] ${view.categoryLabel} · L${view.level ?? "?"} · ${view.ref}`;
  const unknown = "not given";

  const replyLine = view.replyTo ? view.contactEmail : `${view.contactEmail || unknown} (not usable as Reply-To; copy it)`;
  const fields = [
    ["Reply email", replyLine],
    ["Category", view.categoryLabel],
    ["Player", view.signedIn ? `Signed in${view.userId ? ` (user id ${view.userId})` : ""}` : "Guest"],
    ["Level", view.level === null ? unknown : String(view.level)],
    ["Game mode", view.gameMode ?? unknown],
    ["Build", view.build ?? unknown],
    ["Platform", view.platform ?? unknown],
    ["Installed app or browser tab", view.standalone ?? unknown],
    ["Screen size", view.viewport ?? unknown],
    ["Sent (New York)", view.time.newYork],
    ["Sent (UTC)", view.time.utc],
    ["Reference", view.ref],
  ];
  const footer = "Reply to this email to answer the player.";

  const text = [
    "Message:",
    view.message,
    "",
    ...fields.map(([label, value]) => `${label}: ${value}`),
    "",
    footer,
    "",
  ].join("\n");

  const messageHtml = escapeHtml(view.message).replace(/\n/g, "<br>");
  const rows = fields
    .map(
      ([label, value]) =>
        `<tr><td style="padding:3px 14px 3px 0;color:#555555;vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td><td style="padding:3px 0;color:#111111;">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:16px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:22px;color:#111111;">
<p style="margin:0 0 6px 0;color:#555555;font-size:13px;">Message</p>
<div style="margin:0 0 18px 0;padding:12px 14px;border:1px solid #dddddd;border-radius:8px;background:#fafafa;">${messageHtml}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="font-size:14px;line-height:20px;">${rows}</table>
<p style="margin:18px 0 0 0;color:#555555;font-size:13px;">${escapeHtml(footer)}</p>
</body></html>`;

  return { to, subject, text, html, replyTo: view.replyTo ?? undefined };
}
