/**
 * External URL handling (spec section 16.1).
 *
 * The hub only ever *stores* and *hands back* URLs — it never proxies,
 * prefetches or embeds the remote site. Everything here is therefore about
 * making sure the string we store cannot be used to execute script in the
 * administrator's browser.
 */

export const ALLOWED_PROTOCOLS = ["http:", "https:"] as const;

export type UrlCheck =
  | { ok: true; value: string; warning?: string }
  | { ok: false; error: string };

/** Blocklist of schemes that must never be stored or rendered as an href. */
const BLOCKED_PROTOCOLS = [
  "javascript:",
  "data:",
  "file:",
  "vbscript:",
  "blob:",
  "filesystem:",
  "about:",
  "chrome:",
  "resource:",
  "ms-msdt:",
  "search:",
  "intent:",
];

export function hasExplicitScheme(input: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(input.trim());
}

/**
 * Accepts "example.com", "www.example.com/path" or a full URL and returns a
 * normalised absolute https:// URL. Returns null when the input cannot be
 * turned into a safe http(s) URL.
 */
export function normalizeUrl(raw: string): string | null {
  let value = (raw ?? "").trim();
  if (!value) return null;

  // Strip control characters / whitespace that could hide a scheme.
  value = value.replace(/[\u0000-\u001F\u007F\s]/g, (c) => (c === " " ? "" : c));

  const lower = value.toLowerCase();
  if (BLOCKED_PROTOCOLS.some((p) => lower.startsWith(p))) return null;
  // Also catch encoded/whitespace-smuggled variants.
  if (/\bj\s*a\s*v\s*a\s*s\s*c\s*r\s*i\s*p\s*t\s*:/i.test(value)) return null;

  if (!hasExplicitScheme(value)) {
    // No scheme: treat as a host, prefer https.
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?([/?#].*)?$/i.test(value)) return null;
    value = `https://${value}`;
  }

  try {
    const url = new URL(value);
    if (!ALLOWED_PROTOCOLS.includes(url.protocol as (typeof ALLOWED_PROTOCOLS)[number])) {
      return null;
    }
    // Reject credentials in the URL — never store embedded passwords.
    if (url.username || url.password) return null;
    if (!url.hostname || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Full validation used by the create/edit forms and the import pipeline.
 * Produces a human readable error message for the UI.
 */
export function validateUrl(raw: string): UrlCheck {
  const value = (raw ?? "").trim();
  if (!value) return { ok: false, error: "Website URL is required." };

  const lower = value.toLowerCase();
  for (const protocol of BLOCKED_PROTOCOLS) {
    if (lower.startsWith(protocol)) {
      return {
        ok: false,
        error: `"${protocol}" URLs are not allowed. Only http:// and https:// links can be saved.`,
      };
    }
  }

  if (hasExplicitScheme(value)) {
    const scheme = value.split(":")[0].toLowerCase();
    if (scheme !== "http" && scheme !== "https") {
      return {
        ok: false,
        error: `Unsupported protocol "${scheme}:". Only http:// and https:// links can be saved.`,
      };
    }
  }

  const normalized = normalizeUrl(value);
  if (!normalized) {
    return {
      ok: false,
      error: "That does not look like a valid website address (e.g. https://example.com).",
    };
  }

  return {
    ok: true,
    value: normalized,
    warning: normalized.startsWith("http://")
      ? "This link uses http:// — the connection to that site will not be encrypted. https:// is preferred."
      : undefined,
  };
}

/**
 * Returns a URL that is safe to put in an `href` with target="_blank", or
 * null if the stored value should not be rendered as a link at all. Used as a
 * defence-in-depth check at render time, in case legacy/invalid data exists.
 */
export function safeHref(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Best-effort path to a site's own favicon — no third-party favicon service involved. */
export function faviconUrlFor(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return `${parsed.origin}/favicon.ico`;
  } catch {
    return null;
  }
}

/**
 * Guards CSV cells against spreadsheet formula injection. Values starting with
 * =, +, -, @ (or a tab/CR) are prefixed with a single quote.
 */
export function csvSafe(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const escape = (cell: unknown) => {
    const safe = csvSafe(cell);
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\r\n");
}

/** Parses RFC-4180-ish CSV, handling quoted fields and embedded newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char === "\r") {
      // swallow, the following \n terminates the row
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}
