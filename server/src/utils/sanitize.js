// Helpers to coerce AI output into the shapes our schemas and UI expect.

const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

// True if a set of scores was clearly given on a 0–100 scale instead of 0–10.
// Decided per group (not per value) so one stray 12 doesn't get read as 1.2.
const isOutOf100 = (values) => values.some((v) => Number(v) > 10);

// Score on a 0–10 scale with one decimal, clamped.
const score10 = (value, outOf100 = false) => {
  let n = Number(value);
  if (!Number.isFinite(n)) return 0;
  if (outOf100) n /= 10;
  return Math.round(clamp(n, 0, 10) * 10) / 10;
};

const score100 = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(clamp(n, 0, 100)) : 0;
};

const text = (value, max = 2000) => (typeof value === "string" ? value.trim().slice(0, max) : "");

const strings = (value, maxItems = 20) =>
  Array.isArray(value)
    ? value
        .map((v) => text(typeof v === "string" ? v : JSON.stringify(v), 500))
        .filter(Boolean)
        .slice(0, maxItems)
    : [];

const objects = (value, mapper, maxItems = 30) =>
  Array.isArray(value)
    ? value
        .filter((v) => v && typeof v === "object")
        .slice(0, maxItems)
        .map(mapper)
    : [];

module.exports = { isOutOf100, score10, score100, text, strings, objects };
