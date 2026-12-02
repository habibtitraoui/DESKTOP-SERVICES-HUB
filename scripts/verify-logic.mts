/**
 * Dependency-free checks for the security-critical, pure parts of the app.
 *
 *   npm run verify
 *
 * Covers the URL rules from §16.1, the CSV/JSON import parsing from §12.4 and
 * the form schemas from §5/§6. These run without a database or a server, so
 * they are fast enough to run before every commit.
 */
import assert from "node:assert/strict";

const { validateUrl, normalizeUrl, safeHref, parseCsv, toCsv, csvSafe, faviconUrlFor, hostnameOf } =
  await import("../src/lib/url.ts");
const { parseTags, websiteSchema, categorySchema, loginSchema, setupSchema } = await import(
  "../src/lib/validation.ts"
);
const { initialsOf, hashString } = await import("../src/lib/utils.ts");
const { shade, readableOn, gradientFor, hexToRgb } = await import("../src/lib/color.ts");

let passed = 0;
let failed = 0;

function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  ✗ ${name}\n      ${(error as Error).message}`);
  }
}

console.log("\nURL validation (§16.1)");

check("rejects javascript: URLs", () => {
  const result = validateUrl("javascript:alert(document.cookie)");
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /not allowed/i);
});

check("rejects obfuscated javascript: URLs", () => {
  assert.equal(validateUrl("JaVaScRiPt:alert(1)").ok, false);
  assert.equal(validateUrl("  javascript:alert(1)").ok, false);
  assert.equal(normalizeUrl("java\tscript:alert(1)"), null);
});

check("rejects data:, file:, vbscript: and other schemes", () => {
  for (const bad of [
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "vbscript:msgbox(1)",
    "blob:https://example.com/abc",
    "ftp://example.com/file",
    "chrome://settings",
    "intent://scan/#Intent;scheme=zxing;end",
  ]) {
    assert.equal(validateUrl(bad).ok, false, `should reject ${bad}`);
  }
});

check("rejects URLs with embedded credentials", () => {
  assert.equal(validateUrl("https://user:secret@example.com").ok, false);
});

check("rejects empty, malformed and host-only values", () => {
  assert.equal(validateUrl("").ok, false);
  assert.equal(validateUrl("not a url").ok, false);
  assert.equal(validateUrl("http://").ok, false);
  assert.equal(validateUrl("localhost").ok, false);
});

check("accepts https and http, normalising the result", () => {
  const https = validateUrl("https://example.com/path?q=1");
  assert.equal(https.ok, true);
  if (https.ok) assert.equal(https.value, "https://example.com/path?q=1");

  const http = validateUrl("http://example.com");
  assert.equal(http.ok, true);
  if (http.ok) {
    assert.equal(http.value, "http://example.com/");
    assert.ok(http.warning, "http should carry a downgrade warning");
  }
});

check("adds https:// when the scheme is omitted", () => {
  const result = validateUrl("example.com/appointments");
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.value, "https://example.com/appointments");
});

check("safeHref refuses anything that is not http(s)", () => {
  assert.equal(safeHref("https://example.com"), "https://example.com/");
  assert.equal(safeHref("javascript:alert(1)"), null);
  assert.equal(safeHref(null), null);
  assert.equal(safeHref("not a url"), null);
});

check("favicon URL points at the site itself, never a third party", () => {
  assert.equal(faviconUrlFor("https://example.com/deep/path"), "https://example.com/favicon.ico");
  assert.equal(faviconUrlFor("javascript:alert(1)"), null);
});

console.log("\nCSV / JSON import (§12.4)");

check("CSV round-trips quotes, commas and newlines", () => {
  const csv = toCsv(
    ["name", "description"],
    [["Acme, Inc.", 'He said "hi"\nthen left'], ["Plain", "Simple"]],
  );
  const rows = parseCsv(csv);
  assert.equal(rows[0][0], "name");
  assert.equal(rows[1][0], "Acme, Inc.");
  assert.equal(rows[1][1], 'He said "hi"\nthen left');
  assert.equal(rows[2][1], "Simple");
});

check("CSV cells are guarded against formula injection", () => {
  assert.equal(csvSafe("=cmd|' /C calc'!A0"), "'=cmd|' /C calc'!A0");
  assert.equal(csvSafe("+1+1"), "'+1+1");
  assert.equal(csvSafe("-2"), "'-2");
  assert.equal(csvSafe("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(csvSafe("safe value"), "safe value");
  assert.equal(csvSafe(42), "42");
});

check("parseCsv tolerates CRLF and a trailing newline", () => {
  const rows = parseCsv("a,b\r\n1,2\r\n");
  assert.deepEqual(rows, [
    ["a", "b"],
    ["1", "2"],
  ]);
});

check("parseTags trims, strips #, de-duplicates case-insensitively and caps length", () => {
  assert.deepEqual(parseTags("France, visa , #France ,APPOINTMENT"), ["France", "visa", "APPOINTMENT"]);
  assert.deepEqual(parseTags(["a", "A", " b "]), ["a", "b"]);
  assert.deepEqual(parseTags(""), []);
  assert.deepEqual(parseTags(null), []);
  assert.equal(parseTags(Array.from({ length: 40 }, (_, i) => `t${i}`)).length, 20);
});

console.log("\nForm schemas (§5, §6, §3)");

check("websiteSchema rejects a javascript: URL with a readable message", () => {
  const result = websiteSchema.safeParse({
    name: "Evil",
    url: "javascript:alert(1)",
    categoryId: "",
    isFavorite: false,
    isActive: true,
    sortOrder: 0,
  });
  assert.equal(result.success, false);
  if (!result.success) assert.match(result.error.issues[0].message, /valid http/i);
});

check("websiteSchema rejects a duplicate-prone empty name and over-long fields", () => {
  assert.equal(
    websiteSchema.safeParse({ name: "", url: "https://example.com", categoryId: "", isFavorite: false, isActive: true, sortOrder: 0 })
      .success,
    false,
  );
  assert.equal(
    websiteSchema.safeParse({ name: "x".repeat(200), url: "https://example.com", categoryId: "", isFavorite: false, isActive: true, sortOrder: 0 })
      .success,
    false,
  );
});

check("websiteSchema rejects a non-UUID categoryId", () => {
  const result = websiteSchema.safeParse({
    name: "Ok",
    url: "https://example.com",
    categoryId: "not-a-uuid",
    isFavorite: false,
    isActive: true,
    sortOrder: 0,
  });
  assert.equal(result.success, false);
});

check("websiteSchema accepts a complete valid record and coerces sortOrder", () => {
  const result = websiteSchema.safeParse({
    name: "Visa France Appointment",
    url: "example.com",
    description: "Official platform.",
    categoryId: "",
    tags: "France, Visa",
    isFavorite: true,
    isActive: true,
    sortOrder: "7",
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.sortOrder, 7);
    assert.deepEqual(parseTags(result.data.tags), ["France", "Visa"]);
  }
});

check("categorySchema validates the colour format", () => {
  const base = { name: "Visa & Travel", description: "", icon: "", sortOrder: 0, isActive: true };
  assert.equal(categorySchema.safeParse({ ...base, color: "#0d9488" }).success, true);
  assert.equal(categorySchema.safeParse({ ...base, color: "teal" }).success, false);
  assert.equal(categorySchema.safeParse({ ...base, color: "" }).success, true);
});

check("loginSchema requires both fields and reports a friendly message", () => {
  const empty = loginSchema.safeParse({});
  assert.equal(empty.success, false);
  if (!empty.success) {
    assert.equal(empty.error.issues[0].message, "Enter your username or email.");
  }
  assert.equal(loginSchema.safeParse({ identifier: "admin", password: "secret" }).success, true);
});

check("setupSchema enforces password strength and confirmation", () => {
  const weak = setupSchema.safeParse({
    username: "admin",
    email: "a@b.co",
    password: "short1",
    confirmPassword: "short1",
  });
  assert.equal(weak.success, false);

  const mismatch = setupSchema.safeParse({
    username: "admin",
    email: "a@b.co",
    password: "longenough1",
    confirmPassword: "different1",
  });
  assert.equal(mismatch.success, false);
  if (!mismatch.success) assert.equal(mismatch.error.issues[0].message, "Passwords do not match.");

  const badEmail = setupSchema.safeParse({
    username: "admin",
    email: "nope",
    password: "longenough1",
    confirmPassword: "longenough1",
  });
  assert.equal(badEmail.success, false);

  const badUsername = setupSchema.safeParse({
    username: "ad min!",
    email: "a@b.co",
    password: "longenough1",
    confirmPassword: "longenough1",
  });
  assert.equal(badUsername.success, false);

  assert.equal(
    setupSchema.safeParse({
      username: "admin",
      email: "a@b.co",
      password: "longenough1",
      confirmPassword: "longenough1",
    }).success,
    true,
  );
});

console.log("\nPresentation helpers");

check("initialsOf handles single, multi-word and punctuation-heavy names", () => {
  assert.equal(initialsOf("France-Visas"), "FV");
  assert.equal(initialsOf("Doctolib"), "DO");
  assert.equal(initialsOf("  Service-Public.fr  "), "SP");
  assert.equal(initialsOf("///"), "?");
  assert.equal(initialsOf(""), "?");
});

check("hashString is stable across runs", () => {
  assert.equal(hashString("France-Visas"), hashString("France-Visas"));
  assert.notEqual(hashString("a"), hashString("b"));
});

check("colour helpers produce valid output and readable text", () => {
  assert.deepEqual(hexToRgb("#0d9488"), { r: 13, g: 148, b: 136 });
  assert.deepEqual(hexToRgb("#fff"), { r: 255, g: 255, b: 255 });
  assert.equal(hexToRgb("nope"), null);
  assert.match(shade("#0d9488", -0.3), /^#[0-9a-f]{6}$/);
  assert.equal(readableOn("#0d9488"), "#ffffff");
  assert.equal(readableOn("#fde68a"), "#0f172a");
  assert.match(gradientFor("#0d9488", "x"), /^linear-gradient/);
  assert.match(gradientFor(null, "anything"), /^linear-gradient/);
});

check("hostnameOf strips www and survives invalid input", () => {
  assert.equal(hostnameOf("https://www.example.com/path"), "example.com");
  assert.equal(hostnameOf("not a url"), "not a url");
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
