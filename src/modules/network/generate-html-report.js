const { escapeHtml, getStatusClass } = require("../../shared/utils");

function renderIssueDetails(details) {
  if (!details) {
    return '<div class="muted">No network issues</div>';
  }

  return details
    .split("\n")
    .map(
      (line) => `
        <div class="issue-line">
          <span class="issue-badge">!</span>
          <span class="issue-text">${escapeHtml(line)}</span>
        </div>
      `,
    )
    .join("");
}

function generateNetworkHtmlReport({ generatedAt, results }) {
  const totalCount = results.length;
  const successCount = results.filter((item) => item.Status === "Success").length;
  const failCount = results.filter((item) => item.Status === "Fail").length;
  const unreachableItems = results.filter((item) => item.Status === "Unreachable");
  const unreachableCount = unreachableItems.length;
  const totalFailedRequests = results.reduce(
    (sum, item) => sum + Number(item["Failed Request Count"] || 0),
    0,
  );
  const totalBadStatusRequests = results.reduce(
    (sum, item) => sum + Number(item["Bad Status Count"] || 0),
    0,
  );
  const totalPendingRequests = results.reduce(
    (sum, item) => sum + Number(item["Pending Request Count"] || 0),
    0,
  );

  const rows = results
    .map(
      (item, index) => `
        <tr class="summary-row" data-target="network-details-${index}">
          <td class="url-cell">
            <a href="${escapeHtml(item.FullURL)}" target="_blank" rel="noreferrer">
              ${escapeHtml(item.DisplayURL || item.URL)}
            </a>
          </td>
          <td><span class="status-pill ${getStatusClass(item.Status)}">${escapeHtml(item.Status)}</span></td>
          <td>${escapeHtml(item["Total Requests"])}</td>
          <td>${escapeHtml(item["Failed Request Count"])}</td>
          <td>${escapeHtml(item["Bad Status Count"])}</td>
          <td>${escapeHtml(item["Slow Request Count"])}</td>
          <td>${escapeHtml(item["Pending Request Count"])}</td>
          <td class="toggle-cell">
            <button
              class="toggle-button"
              type="button"
              data-target="network-details-${index}"
              aria-expanded="false"
            >
              Open
            </button>
          </td>
        </tr>
        <tr id="network-details-${index}" class="details-row" hidden>
          <td colspan="8" class="details-cell">${renderIssueDetails(item["Issue Details"])}</td>
        </tr>
      `,
    )
    .join("");

  const unreachableSection =
    unreachableItems.length > 0
      ? `
        <div class="highlight-panel">
          <div class="section-title">Unreachable URLs</div>
          <div class="highlight-list">
            ${unreachableItems
              .map(
                (item) => `
                  <div class="highlight-item highlight-item-warning">
                    <a href="${escapeHtml(item.FullURL)}" target="_blank" rel="noreferrer">${escapeHtml(item.DisplayURL || item.URL)}</a>
                    <span>${escapeHtml(item["Issue Details"])}</span>
                  </div>
                `,
              )
              .join("")}
          </div>
        </div>
      `
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Network Audit Report</title>
  <style>
    :root {
      --bg: #eef4f6;
      --panel: rgba(252, 255, 255, 0.96);
      --panel-strong: #ffffff;
      --text: #0f172a;
      --muted: #64748b;
      --line: rgba(148, 163, 184, 0.24);
      --shadow: 0 24px 60px rgba(15, 23, 42, 0.10);
      --success-bg: #e7f8ef;
      --success-text: #166534;
      --fail-bg: #fee2e2;
      --fail-text: #b91c1c;
      --unreachable-bg: #fff7e8;
      --unreachable-text: #b45309;
      --accent: #0369a1;
      --accent-soft: rgba(3, 105, 161, 0.08);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
      color: var(--text);
      background:
        radial-gradient(circle at top left, rgba(14, 165, 233, 0.16), transparent 30%),
        radial-gradient(circle at top right, rgba(56, 189, 248, 0.12), transparent 24%),
        linear-gradient(180deg, #f8fcfd 0%, var(--bg) 100%);
      min-height: 100vh;
      padding: 28px 16px 40px;
    }
    .wrap { max-width: 100%; margin: 0 auto; }
    .hero, .table-panel {
      background: linear-gradient(135deg, rgba(255,255,255,0.92), rgba(245,251,253,0.98));
      border: 1px solid rgba(14, 116, 144, 0.12);
      border-radius: 24px;
      box-shadow: var(--shadow);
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
    .card-total-urls .card-label { color: #0f4c75; }
    .card-success .card-label { color: var(--success-text); }
    .card-fail .card-label { color: var(--fail-text); }
    .card-unreachable .card-label { color: var(--unreachable-text); }
    .card-total-requests .card-label { color: #075985; }
    .card-failed-request-count .card-label { color: #991b1b; }
    .card-bad-status-count .card-label { color: #b45309; }
    .card-slow-request-count .card-label { color: #7c3aed; }
    .card-pending-request-count .card-label { color: #0f766e; }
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
      color: var(--accent);
    }
    .highlight-panel { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--line); }
    .highlight-list { display: grid; gap: 10px; }
    .highlight-item {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      padding: 12px 14px;
      border-radius: 14px;
      border: 1px solid var(--line);
    }
    .highlight-item-warning {
      background: var(--unreachable-bg);
      border-color: rgba(180, 83, 9, 0.16);
    }
    .highlight-item-warning span { color: var(--unreachable-text); }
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
      background: #f2fbff;
      box-shadow: 8px 0 18px rgba(148, 163, 184, 0.12);
    }
    tbody td {
      vertical-align: top;
      padding: 16px 14px;
      border-bottom: 1px solid var(--line);
      font-size: 14px;
      line-height: 1.6;
    }
    tbody tr.summary-row:nth-child(odd) td { background: rgba(255,255,255,0.42); }
    tbody tr.summary-row:hover td { background: var(--accent-soft); }
    .summary-row { cursor: pointer; }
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
    .url-cell { max-width: 280px; word-break: break-word; position: sticky; left: 0; z-index: 2; background: #ffffff; box-shadow: 8px 0 18px rgba(148, 163, 184, 0.12); }
    tbody tr.summary-row:hover .url-cell { background: #e8f7ff; }
    tbody tr.summary-row:nth-child(odd) .url-cell { background: #f8fcff; }
    .toggle-cell { width: 120px; }
    .details-row td {
      background: rgba(240, 249, 255, 0.8);
      padding-top: 0;
    }
    .details-cell { white-space: normal; word-break: break-word; padding-top: 14px; }
    .toggle-button {
      border: 1px solid rgba(3, 105, 161, 0.18);
      background: white;
      color: var(--accent);
      border-radius: 999px;
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .toggle-button:hover {
      background: rgba(3, 105, 161, 0.06);
    }
    .issue-line {
      display: grid;
      grid-template-columns: 22px 1fr;
      gap: 10px;
      align-items: start;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(2, 132, 199, 0.05);
      border: 1px solid rgba(2, 132, 199, 0.09);
    }
    .issue-line + .issue-line { margin-top: 10px; }
    .issue-badge {
      display: inline-flex;
      justify-content: center;
      align-items: center;
      width: 18px;
      height: 18px;
      border-radius: 999px;
      background: #0ea5e9;
      color: white;
      font-size: 12px;
      font-weight: 700;
      margin-top: 2px;
    }
    .issue-text {
      font-family: "Consolas", "Courier New", monospace;
      font-size: 13px;
      line-height: 1.7;
      color: #0f3b57;
      word-break: break-word;
    }
    .muted { color: var(--muted); }
  </style>
</head>
<body>
  <div class="wrap">
    <section class="hero">
      <h1>Network Audit Report</h1>
      <p class="subtitle">Generated at ${escapeHtml(generatedAt)} using Playwright with system Chrome.</p>
      <div class="stats">
        <div class="card card-total-urls"><div class="card-label"><span class="card-emoji">🌐</span><span>Total URLs</span></div><div class="card-value">${totalCount}</div></div>
        <div class="card card-success"><div class="card-label"><span class="card-emoji">✅</span><span>Success</span></div><div class="card-value">${successCount}</div></div>
        <div class="card card-fail"><div class="card-label"><span class="card-emoji">❌</span><span>Fail</span></div><div class="card-value">${failCount}</div></div>
        <div class="card card-unreachable"><div class="card-label"><span class="card-emoji">🚫</span><span>Unreachable</span></div><div class="card-value">${unreachableCount}</div></div>
        <div class="card card-total-requests"><div class="card-label"><span class="card-emoji">📦</span><span>Total Requests</span></div><div class="card-value">${results.reduce((sum, item) => sum + Number(item["Total Requests"] || 0), 0)}</div></div>
        <div class="card card-failed-request-count"><div class="card-label"><span class="card-emoji">💥</span><span>Failed Request Count</span></div><div class="card-value">${totalFailedRequests}</div></div>
        <div class="card card-bad-status-count"><div class="card-label"><span class="card-emoji">⚠️</span><span>Bad Status Count</span></div><div class="card-value">${totalBadStatusRequests}</div></div>
        <div class="card card-slow-request-count"><div class="card-label"><span class="card-emoji">🐢</span><span>Slow Request Count</span></div><div class="card-value">${results.reduce((sum, item) => sum + Number(item["Slow Request Count"] || 0), 0)}</div></div>
        <div class="card card-pending-request-count"><div class="card-label"><span class="card-emoji">⏳</span><span>Pending Request Count</span></div><div class="card-value">${totalPendingRequests}</div></div>
      </div>
      ${unreachableSection}
    </section>
    <section class="table-panel">
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>URL</th>
              <th>Status</th>
              <th>Total Requests</th>
              <th>Failed Requests</th>
              <th>Bad Status</th>
              <th>Slow Requests</th>
              <th>Pending Requests</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  </div>
  <script>
    const toggleNetworkDetails = (targetId) => {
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

        toggleNetworkDetails(summaryRow.dataset.target);
      });
    });

    document.querySelectorAll(".toggle-button").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleNetworkDetails(button.dataset.target);
      });
    });
  </script>
</body>
</html>`;
}

module.exports = generateNetworkHtmlReport;
