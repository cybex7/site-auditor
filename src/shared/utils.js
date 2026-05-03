const fs = require("fs");

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function sanitizeFilename(value) {
  return value.replace(/[^a-z0-9.-]/gi, "_");
}

function getTimestamp(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${year}${month}${day}-${hours}${minutes}${seconds}`;
}

function getHumanReadableDateTime(date = new Date()) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(",", " -");
}

function getDomainFromUrl(rawUrl) {
  try {
    const hostname = new URL(rawUrl).hostname || "unknown-domain";
    return sanitizeFilename(hostname.replace(/^www\./i, ""));
  } catch {
    return sanitizeFilename(rawUrl);
  }
}

function getDisplayUrl(rawUrl) {
  try {
    const parsedUrl = new URL(rawUrl);
    const hostname = (parsedUrl.hostname || "unknown-domain").replace(
      /^www\./i,
      "",
    );
    const afterDomain = `${parsedUrl.pathname || ""}${parsedUrl.search || ""}${parsedUrl.hash || ""}`;
    return `${hostname}${afterDomain.slice(0, 5)}`;
  } catch {
    return rawUrl;
  }
}

function formatConsoleError(message) {
  const location = message.location();
  const text = message.text().trim() || "Unknown console error";
  const parts = [text];

  if (
    location &&
    (location.url || location.lineNumber || location.columnNumber)
  ) {
    const line =
      typeof location.lineNumber === "number" ? location.lineNumber : "?";
    const column =
      typeof location.columnNumber === "number" ? location.columnNumber : "?";
    parts.push(`Source: ${location.url || "unknown"}:${line}:${column}`);
  }

  return parts.join(" | ");
}

function summarizeErrors(groupedErrors) {
  return [...groupedErrors.entries()]
    .map(([error, count]) => `${count}x ${error}`)
    .join("\n");
}

function addGroupedError(groupedErrors, errorText) {
  groupedErrors.set(errorText, (groupedErrors.get(errorText) || 0) + 1);
}

function formatPageError(error) {
  const message = error?.message?.trim() || String(error);
  const stackLine = error?.stack?.split("\n")[1]?.trim();
  return stackLine ? `${message} | ${stackLine}` : message;
}

function getUnreachableReason(error) {
  const message = error?.message || String(error);
  const normalized = message.toLowerCase();

  if (
    normalized.includes("net::err_name_not_resolved") ||
    normalized.includes("net::err_dns") ||
    normalized.includes("dns")
  ) {
    return "Unreachable (DNS error)";
  }

  if (normalized.includes("timeout")) {
    return "Unreachable (Timeout)";
  }

  return `Unreachable (${message.split("\n")[0]})`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getStatusClass(status) {
  if (status === "Fail") {
    return "status-fail";
  }

  if (status === "Unreachable") {
    return "status-unreachable";
  }

  return "status-success";
}

module.exports = {
  addGroupedError,
  ensureDir,
  escapeHtml,
  formatConsoleError,
  formatPageError,
  getDisplayUrl,
  getDomainFromUrl,
  getHumanReadableDateTime,
  getStatusClass,
  getTimestamp,
  getUnreachableReason,
  sanitizeFilename,
  summarizeErrors,
};
