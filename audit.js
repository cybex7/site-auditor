const fs = require("fs");
const path = require("path");
const { chromium, webkit } = require("playwright-core");
const { createObjectCsvWriter } = require("csv-writer");

const URLS_FILE_PATH = path.join(__dirname, "urls.txt");
const urls = fs
  .readFileSync(URLS_FILE_PATH, "utf-8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line.startsWith("http"));
const generateConsoleHtmlReport = require("./src/modules/console/generate-html-report");
const generateNetworkHtmlReport = require("./src/modules/network/generate-html-report");
const {
  collectChromeAuditData,
  collectConsoleAuditData,
} = require("./src/collectors/browser-session");

const {
  ensureDir,
  getDisplayUrl,
  getHumanReadableDateTime,
  getTimestamp,
} = require("./src/shared/utils");

const CONSOLE_REPORTS_DIR = path.join(__dirname, "reports", "console");
const NETWORK_REPORTS_DIR = path.join(__dirname, "reports", "network");

const NAVIGATION_TIMEOUT_MS = 25000;
const BROWSER_CHANNEL = "chrome";
const POST_LOAD_WAIT_MS = 2000;
const SLOW_REQUEST_THRESHOLD_MS = 2000;
const PENDING_REQUEST_GRACE_MS = 5000;

async function auditUrl(chromeBrowser, webkitBrowser, url) {
  const collectionOptions = {
    navigationTimeoutMs: NAVIGATION_TIMEOUT_MS,
    postLoadWaitMs: POST_LOAD_WAIT_MS,
    slowRequestThresholdMs: SLOW_REQUEST_THRESHOLD_MS,
    pendingRequestGraceMs: PENDING_REQUEST_GRACE_MS,
  };

  const [chromeResult, webkitResult] = await Promise.all([
    collectChromeAuditData(chromeBrowser, url, collectionOptions),
    webkitBrowser
      ? collectConsoleAuditData(webkitBrowser, url, {
          ...collectionOptions,
          browserLabel: "Safari-like",
        })
      : Promise.resolve(null),
  ]);

  let consoleStatus = "Success";
  let totalConsoleErrors = 0;
  const consoleDetailsArray = [];

  if (!chromeResult.success && (!webkitResult || !webkitResult.success)) {
    consoleStatus = "Unreachable";
    consoleDetailsArray.push(`[Chrome] ${chromeResult.reason}`);
    if (webkitResult) {
      consoleDetailsArray.push(`[Safari-like] ${webkitResult.reason}`);
    }
  } else {
    if (chromeResult.success) {
      totalConsoleErrors += chromeResult.console.errorCount;
      if (chromeResult.console.details) {
        consoleDetailsArray.push(chromeResult.console.details);
      }
    } else {
      consoleDetailsArray.push(`[Chrome] Unreachable: ${chromeResult.reason}`);
    }

    if (webkitResult) {
      if (webkitResult.success) {
        totalConsoleErrors += webkitResult.console.errorCount;
        if (webkitResult.console.details) {
          consoleDetailsArray.push(webkitResult.console.details);
        }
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

  let finalNetworkResult;
  if (!chromeResult.success) {
    finalNetworkResult = {
      URL: url,
      DisplayURL: getDisplayUrl(url),
      FullURL: url,
      Status: "Unreachable",
      "Total Requests": chromeResult.network.totalRequests,
      "Failed Request Count": chromeResult.network.failedRequestCount,
      "Bad Status Count": chromeResult.network.badStatusCount,
      "Slow Request Count": chromeResult.network.slowRequestCount,
      "Pending Request Count": chromeResult.network.pendingRequestCount,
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
