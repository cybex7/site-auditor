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

function summarizeNetworkIssues(groupedIssues) {
  return [...groupedIssues.values()]
    .map(({ count, displayStr }) => `${count}x ${displayStr}`)
    .join("\n");
}

function createNetworkAnalyzer({
  slowRequestThresholdMs,
  pendingRequestGraceMs,
}) {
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

  function addNetworkIssue(issue) {
    const groupKey = formatNetworkIssueGroupKey(issue);
    const displayStr = formatNetworkIssueDisplay(issue);
    const existing = networkIssues.get(groupKey);

    if (existing) {
      existing.count += 1;
    } else {
      networkIssues.set(groupKey, { count: 1, displayStr });
    }
  }

  function attach(page) {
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
      const durationMs =
        typeof timing?.startedAt === "number" ? Date.now() - timing.startedAt : null;

      failedRequestCount += 1;
      addNetworkIssue({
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
      const durationMs =
        typeof timing?.startedAt === "number" ? Date.now() - timing.startedAt : null;
      const status = response.status();

      if (durationMs !== null && durationMs >= slowRequestThresholdMs) {
        slowRequestCount += 1;
        addNetworkIssue({
          kind: "Slow request",
          method: request.method(),
          url: response.url(),
          statusText: ` | ${status} ${response.statusText()} | ${request.resourceType()}`,
          durationMs,
        });
      }

      if (status >= 400) {
        badStatusCount += 1;
        addNetworkIssue({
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
  }

  async function waitForPendingRequests(page) {
    const pendingStart = Date.now();

    while (Date.now() - pendingStart < pendingRequestGraceMs) {
      const activeRequests = Array.from(requestTimings.keys()).filter(
        (request) =>
          request.resourceType() !== "websocket" &&
          request.resourceType() !== "eventsource",
      );

      if (activeRequests.length === 0) {
        break;
      }

      await page.waitForTimeout(500);
    }

    for (const [, timing] of requestTimings.entries()) {
      const durationMs = Date.now() - timing.startedAt;
      pendingRequestCount += 1;

      if (durationMs >= slowRequestThresholdMs) {
        slowRequestCount += 1;
      }

      addNetworkIssue({
        kind: "Unresolved Pending Request",
        method: timing.method,
        url: timing.url,
        statusText: ` | pending for ${durationMs}ms | ${timing.resourceType}`,
        durationMs: null,
      });
    }
  }

  function getResult() {
    const hasNetIssues =
      failedRequestCount > 0 ||
      badStatusCount > 0 ||
      slowRequestCount > 0 ||
      pendingRequestCount > 0;

    return {
      totalRequests,
      failedRequestCount,
      badStatusCount,
      slowRequestCount,
      pendingRequestCount,
      issueDetails: hasNetIssues ? summarizeNetworkIssues(networkIssues) : "",
      hasNetIssues,
    };
  }

  return {
    attach,
    getResult,
    waitForPendingRequests,
  };
}

module.exports = {
  createNetworkAnalyzer,
};
