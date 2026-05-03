const fs = require("fs");
const path = require("path");
const { chromium, webkit } = require("playwright-core");
const { createObjectCsvWriter } = require("csv-writer");

const URLS_FILE_PATH = path.join(__dirname, "urls.txt");
const urls = fs.readFileSync(URLS_FILE_PATH, "utf-8")
  .split("\n")
  .map(line => line.trim())
  .filter(line => line.startsWith("http"));
const generateConsoleHtmlReport = require("./src/modules/console/generate-html-report");
const generateNetworkHtmlReport = require("./src/modules/network/generate-html-report");

const {
  addGroupedError,
  ensureDir,
  formatConsoleError,
  formatPageError,
  getDisplayUrl,
  getHumanReadableDateTime,
  getTimestamp,
  getUnreachableReason,
} = require("./src/shared/utils");

const { navigateWithFallback, scrollToPageEnd } = require("./src/shared/navigation");

const CONSOLE_REPORTS_DIR = path.join(__dirname, "reports", "console");
const NETWORK_REPORTS_DIR = path.join(__dirname, "reports", "network");

const NAVIGATION_TIMEOUT_MS = 25000;
const BROWSER_CHANNEL = "chrome";
const POST_LOAD_WAIT_MS = 2000;
const SLOW_REQUEST_THRESHOLD_MS = 2000;
const PENDING_REQUEST_GRACE_MS = 5000;

function formatNetworkIssueGroupKey(issue) {
  const methodPart = issue.method ? `${issue.method} ` : "";
  return `${issue.kind}: ${methodPart}${issue.url}${issue.statusText || ""}`;
}

function formatNetworkIssueDisplay(issue) {
  const durationPart =
    typeof issue.durationMs === "number" && issue.durationMs !== null
      ? ` | ${issue.durationMs}ms`
      : "";
  const methodPart = issue.method ? `${issue.method} ` : "";
  return `${issue.kind}: ${methodPart}${issue.url}${issue.statusText || ""}${durationPart}`;
}

function addNetworkIssue(groupedIssues, issue) {
  const groupKey = formatNetworkIssueGroupKey(issue);
  const displayStr = formatNetworkIssueDisplay(issue);
  const existing = groupedIssues.get(groupKey);
  
  if (existing) {
    existing.count += 1;
  } else {
    groupedIssues.set(groupKey, { count: 1, displayStr });
  }
}

function summarizeNetworkIssues(groupedIssues) {
  return [...groupedIssues.values()]
    .map(({ count, displayStr }) => `${count}x ${displayStr}`)
    .join("\n");
}

function summarizeBrowserErrors(browserLabel, groupedErrors) {
  return [...groupedErrors.entries()]
    .map(([error, count]) => `${count}x [${browserLabel}] ${error}`)
    .join("\n");
}

async function auditChrome(browser, url) {
  const page = await browser.newPage();
  
  const consoleErrors = new Map();
  
  const requestTimings = new Map();
  const networkIssues = new Map();
  let totalRequests = 0;
  let failedRequestCount = 0;
  let badStatusCount = 0;
  let slowRequestCount = 0;
  let pendingRequestCount = 0;

  function markResolved(request) {
    requestTimings.delete(request);
  }

  // --- CONSOLE EVENTS ---
  page.on("console", (message) => {
    if (message.type() === "error") {
      addGroupedError(consoleErrors, formatConsoleError(message));
    }
  });

  page.on("pageerror", (error) => {
    addGroupedError(consoleErrors, formatPageError(error));
  });

  // --- NETWORK EVENTS ---
  page.on("request", (request) => {
    totalRequests += 1;
    requestTimings.set(request, {
      startedAt: Date.now(),
      method: request.method(),
      resourceType: request.resourceType(),
      url: request.url(),
    });
  });

  page.on("requestfailed", (request) => {
    const timing = requestTimings.get(request);
    const durationMs = typeof timing?.startedAt === "number" ? Date.now() - timing.startedAt : null;
    failedRequestCount += 1;
    addNetworkIssue(networkIssues, {
      kind: "Request failed",
      method: request.method(),
      url: request.url(),
      statusText: ` | ${request.failure()?.errorText || "Unknown failure"} | ${request.resourceType()}`,
      durationMs,
    });
    markResolved(request);
  });

  page.on("response", (response) => {
    const request = response.request();
    const timing = requestTimings.get(request);
    const durationMs = typeof timing?.startedAt === "number" ? Date.now() - timing.startedAt : null;
    const status = response.status();

    if (durationMs !== null && durationMs >= SLOW_REQUEST_THRESHOLD_MS) {
      slowRequestCount += 1;
      addNetworkIssue(networkIssues, {
        kind: "Slow request",
        method: request.method(),
        url: response.url(),
        statusText: ` | ${status} ${response.statusText()} | ${request.resourceType()}`,
        durationMs,
      });
    }

    if (status >= 400) {
      badStatusCount += 1;
      addNetworkIssue(networkIssues, {
        kind: "Bad status",
        method: request.method(),
        url: response.url(),
        statusText: ` | ${status} ${response.statusText()} | ${request.resourceType()}`,
        durationMs,
      });
    }
  });

  page.on("requestfinished", (request) => {
    markResolved(request);
  });

  try {
    await navigateWithFallback(page, url, NAVIGATION_TIMEOUT_MS);
    await scrollToPageEnd(page);
    await page.waitForTimeout(POST_LOAD_WAIT_MS);

    // Network grace period
    const pendingStart = Date.now();
    while (Date.now() - pendingStart < PENDING_REQUEST_GRACE_MS) {
      const activeRequests = Array.from(requestTimings.keys()).filter(
        (req) => req.resourceType() !== "websocket" && req.resourceType() !== "eventsource"
      );
      if (activeRequests.length === 0) break;
      await page.waitForTimeout(500);
    }

    for (const [, timing] of requestTimings.entries()) {
      const durationMs = Date.now() - timing.startedAt;
      pendingRequestCount += 1;
      if (durationMs >= SLOW_REQUEST_THRESHOLD_MS) {
        slowRequestCount += 1;
      }
      addNetworkIssue(networkIssues, {
        kind: "Unresolved Pending Request",
        method: timing.method,
        url: timing.url,
        statusText: ` | pending for ${durationMs}ms | ${timing.resourceType}`,
        durationMs: null,
      });
    }

    const hasNetIssues = failedRequestCount > 0 || badStatusCount > 0 || slowRequestCount > 0 || pendingRequestCount > 0;
    const consoleErrorCount = [...consoleErrors.values()].reduce((sum, count) => sum + count, 0);

    return {
      success: true,
      console: {
        errorCount: consoleErrorCount,
        details: consoleErrorCount > 0 ? summarizeBrowserErrors("Chrome", consoleErrors) : "",
      },
      network: {
        totalRequests,
        failedRequestCount,
        badStatusCount,
        slowRequestCount,
        pendingRequestCount,
        issueDetails: hasNetIssues ? summarizeNetworkIssues(networkIssues) : "",
        hasNetIssues
      }
    };

  } catch (error) {
    return {
      success: false,
      reason: getUnreachableReason(error),
      totalRequests,
      failedRequestCount,
      badStatusCount,
      slowRequestCount,
      pendingRequestCount,
    };
  } finally {
    await page.close();
  }
}

async function auditWebKit(browser, url) {
  const page = await browser.newPage();
  const consoleErrors = new Map();

  page.on("console", (message) => {
    if (message.type() === "error") {
      addGroupedError(consoleErrors, formatConsoleError(message));
    }
  });

  page.on("pageerror", (error) => {
    addGroupedError(consoleErrors, formatPageError(error));
  });

  try {
    await navigateWithFallback(page, url, NAVIGATION_TIMEOUT_MS);
    await scrollToPageEnd(page);
    await page.waitForTimeout(POST_LOAD_WAIT_MS);

    const errorCount = [...consoleErrors.values()].reduce((sum, count) => sum + count, 0);

    return {
      success: true,
      errorCount,
      details: errorCount > 0 ? summarizeBrowserErrors("Safari-like", consoleErrors) : "",
    };
  } catch (error) {
    return {
      success: false,
      reason: getUnreachableReason(error)
    };
  } finally {
    await page.close();
  }
}

async function auditUrl(chromeBrowser, webkitBrowser, url) {
  // Run both in parallel to save time
  const [chromeResult, webkitResult] = await Promise.all([
    auditChrome(chromeBrowser, url),
    webkitBrowser ? auditWebKit(webkitBrowser, url) : Promise.resolve(null),
  ]);

  // --- COMBINE CONSOLE RESULTS ---
  let consoleStatus = "Success";
  let totalConsoleErrors = 0;
  let consoleDetailsArray = [];
  
  if (!chromeResult.success && (!webkitResult || !webkitResult.success)) {
    consoleStatus = "Unreachable";
    consoleDetailsArray.push(`[Chrome] ${chromeResult.reason}`);
    if (webkitResult) consoleDetailsArray.push(`[Safari-like] ${webkitResult.reason}`);
  } else {
    if (chromeResult.success) {
      totalConsoleErrors += chromeResult.console.errorCount;
      if (chromeResult.console.details) consoleDetailsArray.push(chromeResult.console.details);
    } else {
      consoleDetailsArray.push(`[Chrome] Unreachable: ${chromeResult.reason}`);
    }
    
    if (webkitResult) {
      if (webkitResult.success) {
        totalConsoleErrors += webkitResult.errorCount;
        if (webkitResult.details) consoleDetailsArray.push(webkitResult.details);
      } else {
        consoleDetailsArray.push(`[Safari-like] Unreachable: ${webkitResult.reason}`);
      }
    }
    
    if (totalConsoleErrors > 0) {
      consoleStatus = "Fail";
    }
  }

  const finalConsoleResult = {
    URL: url,
    DisplayURL: getDisplayUrl(url),
    FullURL: url,
    Status: consoleStatus,
    "Error Count": totalConsoleErrors,
    "Error Details": consoleDetailsArray.join("\n"),
  };

  // --- COMBINE NETWORK RESULTS ---
  let finalNetworkResult;
  if (!chromeResult.success) {
    finalNetworkResult = {
      URL: url,
      DisplayURL: getDisplayUrl(url),
      FullURL: url,
      Status: "Unreachable",
      "Total Requests": chromeResult.totalRequests,
      "Failed Request Count": chromeResult.failedRequestCount,
      "Bad Status Count": chromeResult.badStatusCount,
      "Slow Request Count": chromeResult.slowRequestCount,
      "Pending Request Count": chromeResult.pendingRequestCount,
      "Issue Details": chromeResult.reason,
    };
  } else {
    finalNetworkResult = {
      URL: url,
      DisplayURL: getDisplayUrl(url),
      FullURL: url,
      Status: chromeResult.network.hasNetIssues ? "Fail" : "Success",
      "Total Requests": chromeResult.network.totalRequests,
      "Failed Request Count": chromeResult.network.failedRequestCount,
      "Bad Status Count": chromeResult.network.badStatusCount,
      "Slow Request Count": chromeResult.network.slowRequestCount,
      "Pending Request Count": chromeResult.network.pendingRequestCount,
      "Issue Details": chromeResult.network.issueDetails,
    };
  }

  return { finalConsoleResult, finalNetworkResult };
}

async function main() {
  const runTimestamp = getTimestamp();
  const runLabel = getHumanReadableDateTime();
  
  const consoleRunDir = path.join(CONSOLE_REPORTS_DIR, runTimestamp);
  const consoleCsvPath = path.join(consoleRunDir, "report.csv");
  const consoleHtmlPath = path.join(consoleRunDir, "index.html");
  
  const networkRunDir = path.join(NETWORK_REPORTS_DIR, runTimestamp);
  const networkCsvPath = path.join(networkRunDir, "report.csv");
  const networkHtmlPath = path.join(networkRunDir, "index.html");

  ensureDir(CONSOLE_REPORTS_DIR);
  ensureDir(consoleRunDir);
  ensureDir(NETWORK_REPORTS_DIR);
  ensureDir(networkRunDir);

  const consoleCsvWriter = createObjectCsvWriter({
    path: consoleCsvPath,
    header: [
      { id: "URL", title: "URL" },
      { id: "Status", title: "Status" },
      { id: "Error Count", title: "Error Count" },
      { id: "Error Details", title: "Error Details" },
    ],
  });

  const networkCsvWriter = createObjectCsvWriter({
    path: networkCsvPath,
    header: [
      { id: "URL", title: "URL" },
      { id: "Status", title: "Status" },
      { id: "Total Requests", title: "Total Requests" },
      { id: "Failed Request Count", title: "Failed Request Count" },
      { id: "Bad Status Count", title: "Bad Status Count" },
      { id: "Slow Request Count", title: "Slow Request Count" },
      { id: "Pending Request Count", title: "Pending Request Count" },
      { id: "Issue Details", title: "Issue Details" },
    ],
  });

  const chromeBrowser = await chromium.launch({
    headless: true,
    channel: BROWSER_CHANNEL,
  });

  let webkitBrowser = null;
  try {
    webkitBrowser = await webkit.launch({ headless: true });
  } catch (error) {
    console.warn("Safari-like audit skipped because Playwright WebKit is not available in this environment.");
  }

  try {
    const consoleResults = [];
    const networkResults = [];

    for (const [index, url] of urls.entries()) {
      console.log(`Auditing ${index + 1}/${urls.length}: ${url}`);
      const startTime = Date.now();
      
      const { finalConsoleResult, finalNetworkResult } = await auditUrl(chromeBrowser, webkitBrowser, url);
      
      consoleResults.push(finalConsoleResult);
      networkResults.push(finalNetworkResult);
      
      const duration = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`  -> Finished in ${duration}s`);
    }

    // Write Console reports
    await consoleCsvWriter.writeRecords(consoleResults);
    fs.writeFileSync(
      consoleHtmlPath,
      generateConsoleHtmlReport({ generatedAt: runLabel, results: consoleResults }),
      "utf8",
    );

    // Write Network reports
    await networkCsvWriter.writeRecords(networkResults);
    fs.writeFileSync(
      networkHtmlPath,
      generateNetworkHtmlReport({ generatedAt: runLabel, results: networkResults }),
      "utf8",
    );

    console.log(`\nReports generated successfully!`);
    console.log(`Console: ${consoleRunDir}`);
    console.log(`Network: ${networkRunDir}`);
  } finally {
    await chromeBrowser.close();
    if (webkitBrowser) {
      await webkitBrowser.close();
    }
  }
}

main().catch((error) => {
  console.error("Audit script failed:", error);
  process.exitCode = 1;
});
