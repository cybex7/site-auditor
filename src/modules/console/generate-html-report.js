const { escapeHtml, getStatusClass } = require("../../shared/utils");

function renderErrorDetails(details) {
  if (!details) {
    return '<div class="muted">No errors</div>';
  }

  return details
    .split("\n")
    .map(
      (line) => {
        const browserMatch = line.match(/^(\d+x )?\[(.+?)\]\s(.*)$/);
        const prefix = browserMatch?.[1] || "";
        const browserLabel = browserMatch?.[2] || "";
        const errorText = browserMatch?.[3] || line;

        return `
        <div class="error-line">
          <span class="error-bullet"></span>
          <span class="error-text">
            ${
              browserLabel
                ? `<span class="browser-badge">${escapeHtml(`${prefix}[${browserLabel}]`)}</span>`
                : ""
            }
            <span>${escapeHtml(browserLabel ? errorText : line)}</span>
          </span>
        </div>
      `;
      },
    )
    .join("");
}

function generateConsoleHtmlReport({ generatedAt, results }) {
  const totalCount = results.length;
  const successCount = results.filter((item) => item.Status === "Success").length;
  const failCount = results.filter((item) => item.Status === "Fail").length;
  const unreachableItems = results.filter((item) => item.Status === "Unreachable");
  const unreachableCount = unreachableItems.length;
  const totalErrorCount = results.reduce(
    (sum, item) => sum + Number(item["Error Count"] || 0),
    0,
  );

  const rows = results
    .map(
      (item, index) => `
        <tr class="summary-row" data-target="console-details-${index}">
          <td class="url-cell">
            <a href="${escapeHtml(item.FullURL)}" target="_blank" rel="noreferrer">
              ${escapeHtml(item.DisplayURL || item.URL)}
            </a>
          </td>
          <td>
            <span class="status-pill ${getStatusClass(item.Status)}">
              ${escapeHtml(item.Status)}
            </span>
          </td>
          <td>${escapeHtml(item["Error Count"])}</td>
          <td class="toggle-cell">
            <button
              class="toggle-button"
              type="button"
              data-target="console-details-${index}"
              aria-expanded="false"
            >
              Open
            </button>
          </td>
        </tr>
        <tr id="console-details-${index}" class="details-row" hidden>
          <td colspan="4" class="details-cell">${renderErrorDetails(item["Error Details"])}</td>
        </tr>
      `,
    )
    .join("");

  const unreachableSection =
    unreachableItems.length > 0
      ? `
        <div class="unreachable-summary">
          <div class="section-title">Unreachable URLs</div>
          <div class="unreachable-list">
            ${unreachableItems
              .map(
                (item) => `
                  <div class="unreachable-item">
                    <a href="${escapeHtml(item.FullURL)}" target="_blank" rel="noreferrer">
                      ${escapeHtml(item.DisplayURL || item.URL)}
                    </a>
                    <span>${escapeHtml(item["Error Details"])}</span>
                  </div>
                `,
              )
              .join("")}
          </div>
        </div>
      `
      : `
        <div class="unreachable-summary">
          <div class="section-title">Unreachable URLs</div>
          <div class="muted">No unreachable pages in this run.</div>
        </div>
      `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Console Audit Report</title>
  <style>
    :root {
      --bg: #f5efe6;
      --panel: rgba(255, 252, 247, 0.95);
      --panel-strong: #fffdf9;
      --text: #1f2937;
      --muted: #6b7280;
      --line: rgba(148, 163, 184, 0.26);
      --shadow: 0 24px 60px rgba(113, 63, 18, 0.12);
      --success-bg: #e8f7ec;
      --success-text: #166534;
      --fail-bg: #fde8e8;
      --fail-text: #b42318;
      --unreachable-bg: #fff1db;
      --unreachable-text: #b45309;
      --accent: #c2410c;
      --accent-soft: rgba(194, 65, 12, 0.08);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
      color: var(--text);
      background:
        radial-gradient(circle at top left, rgba(251, 191, 36, 0.22), transparent 30%),
        radial-gradient(circle at top right, rgba(249, 115, 22, 0.14), transparent 24%),
        linear-gradient(180deg, #faf5ec 0%, var(--bg) 100%);
      min-height: 100vh;
      padding: 28px 16px 40px;
    }
    .wrap { max-width: 100%; margin: 0 auto; }
    .hero, .table-panel {
      background: linear-gradient(135deg, rgba(255,255,255,0.88), rgba(255,248,240,0.98));
      border: 1px solid rgba(194, 65, 12, 0.12);
      border-radius: 24px;
      box-shadow: var(--shadow);
      backdrop-filter: blur(10px);
    }
    .hero { padding: 28px; }
    h1 { margin: 0 0 10px; font-size: 32px; line-height: 1.1; letter-spacing: -0.03em; }
    .subtitle { margin: 0; color: var(--muted); font-size: 15px; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 14px;
      margin-top: 24px;
    }
    .card {
      background: var(--panel-strong);
      border: 1px solid var(--line);
      border-radius: 18px;
      padding: 18px;
    }
    .card-label {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      margin-bottom: 6px;
      font-weight: 600;
    }
    .card-value { font-size: 30px; font-weight: 700; }
    .card-total .card-label { color: #92400e; }
    .card-success .card-label { color: var(--success-text); }
    .card-fail .card-label { color: var(--fail-text); }
    .card-unreachable .card-label { color: var(--unreachable-text); }
    .card-error-count .card-label { color: #7f1d1d; }
    .card-emoji {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
    }
    .section-title {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-bottom: 12px;
      color: var(--unreachable-text);
    }
    .unreachable-summary { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--line); }
    .unreachable-list { display: grid; gap: 10px; }
    .unreachable-item {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      padding: 12px 14px;
      border-radius: 14px;
      background: rgba(255, 241, 219, 0.7);
      border: 1px solid rgba(180, 83, 9, 0.16);
    }
    .unreachable-item span { color: var(--unreachable-text); }
    .table-panel { margin-top: 22px; padding: 18px; overflow: hidden; }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    thead th {
      text-align: left;
      font-size: 12px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
      padding: 16px 14px;
      border-bottom: 1px solid var(--line);
    }
    thead th:first-child {
      position: sticky;
      left: 0;
      z-index: 4;
      background: #fff8f1;
      box-shadow: 8px 0 18px rgba(148, 163, 184, 0.12);
    }
    tbody td {
      vertical-align: top;
      padding: 16px 14px;
      border-bottom: 1px solid var(--line);
      font-size: 14px;
      line-height: 1.6;
    }
    tbody tr.summary-row:nth-child(odd) td { background: rgba(255, 255, 255, 0.34); }
    tbody tr.summary-row:hover td { background: var(--accent-soft); }
    .summary-row { cursor: pointer; }
    tbody tr:last-child td { border-bottom: none; }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .status-pill {
      display: inline-flex;
      align-items: center;
      border-radius: 999px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.02em;
    }
    .status-success { background: var(--success-bg); color: var(--success-text); }
    .status-fail { background: var(--fail-bg); color: var(--fail-text); }
    .status-unreachable { background: var(--unreachable-bg); color: var(--unreachable-text); }
    .url-cell { max-width: 280px; word-break: break-word; position: sticky; left: 0; z-index: 2; background: #fffdf9; box-shadow: 8px 0 18px rgba(148, 163, 184, 0.12); }
    tbody tr.summary-row:hover .url-cell { background: #fef0e5; }
    tbody tr.summary-row:nth-child(odd) .url-cell { background: #fffaf4; }
    .toggle-cell { width: 120px; }
    .details-row td {
      background: rgba(255, 248, 240, 0.72);
      padding-top: 0;
    }
    .details-cell { white-space: normal; word-break: break-word; padding-top: 14px; }
    .toggle-button {
      border: 1px solid rgba(194, 65, 12, 0.18);
      background: white;
      color: var(--accent);
      border-radius: 999px;
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .toggle-button:hover {
      background: rgba(194, 65, 12, 0.06);
    }
    .error-line {
      display: grid;
      grid-template-columns: 12px 1fr;
      gap: 10px;
      align-items: start;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(180, 35, 24, 0.05);
      border: 1px solid rgba(180, 35, 24, 0.08);
    }
    .error-line + .error-line { margin-top: 10px; }
    .error-bullet {
      width: 8px;
      height: 8px;
      margin-top: 7px;
      border-radius: 999px;
      background: var(--fail-text);
      box-shadow: 0 0 0 4px rgba(180, 35, 24, 0.12);
    }
    .error-text {
      font-family: "Consolas", "Courier New", monospace;
      font-size: 13px;
      line-height: 1.7;
      color: #7f1d1d;
    }
    .browser-badge {
      display: inline-flex;
      align-items: center;
      border-radius: 999px;
      padding: 2px 8px;
      margin-right: 8px;
      margin-bottom: 4px;
      background: rgba(194, 65, 12, 0.10);
      color: #9a3412;
      font-size: 12px;
      font-weight: 700;
      font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
    }
    .muted { color: var(--muted); }
  </style>
</head>
<body>
  <div class="wrap">
    <section class="hero">
      <h1>Console Audit Report</h1>
      <p class="subtitle">Generated at ${escapeHtml(generatedAt)} using Playwright (Chrome & Safari-like).</p>
      <div class="stats">
        <div class="card card-total"><div class="card-label"><span class="card-emoji">🌐</span><span>Total URLs</span></div><div class="card-value">${totalCount}</div></div>
        <div class="card card-success"><div class="card-label"><span class="card-emoji">✅</span><span>Success</span></div><div class="card-value">${successCount}</div></div>
        <div class="card card-fail"><div class="card-label"><span class="card-emoji">❌</span><span>Fail</span></div><div class="card-value">${failCount}</div></div>
        <div class="card card-unreachable"><div class="card-label"><span class="card-emoji">🚫</span><span>Unreachable</span></div><div class="card-value">${unreachableCount}</div></div>
        <div class="card card-error-count"><div class="card-label"><span class="card-emoji">🐞</span><span>Error Count</span></div><div class="card-value">${totalErrorCount}</div></div>
      </div>
      ${unreachableSection}
    </section>
    <section class="table-panel">
      <div class="table-scroll">
        <table>
          <thead>
            <tr><th>URL</th><th>Status</th><th>Error Count</th><th>Details</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  </div>
  <script>
    const toggleConsoleDetails = (targetId) => {
      const row = document.getElementById(targetId);
      const button = document.querySelector('.toggle-button[data-target="' + targetId + '"]');
      const isOpen = !row.hasAttribute("hidden");

      if (isOpen) {
        row.setAttribute("hidden", "");
        button.textContent = "Open";
        button.setAttribute("aria-expanded", "false");
      } else {
        row.removeAttribute("hidden");
        button.textContent = "Collapse";
        button.setAttribute("aria-expanded", "true");
      }
    };

    document.querySelectorAll(".summary-row").forEach((summaryRow) => {
      summaryRow.addEventListener("click", (event) => {
        if (event.target.closest("a")) {
          return;
        }

        toggleConsoleDetails(summaryRow.dataset.target);
      });
    });

    document.querySelectorAll(".toggle-button").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleConsoleDetails(button.dataset.target);
      });
    });
  </script>
</body>
</html>`;
}

module.exports = generateConsoleHtmlReport;
