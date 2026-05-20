const { createConsoleAnalyzer } = require("../analyzers/console");
const { createNetworkAnalyzer } = require("../analyzers/network");
const { navigateWithFallback, scrollToPageEnd } = require("../shared/navigation");
const { getUnreachableReason } = require("../shared/utils");

async function settlePage(page, url, navigationTimeoutMs, postLoadWaitMs) {
  await navigateWithFallback(page, url, navigationTimeoutMs);
  await scrollToPageEnd(page);
  await page.waitForTimeout(postLoadWaitMs);
}

async function collectChromeAuditData(browser, url, options) {
  const page = await browser.newPage();
  const consoleAnalyzer = createConsoleAnalyzer("Chrome");
  const networkAnalyzer = createNetworkAnalyzer({
    slowRequestThresholdMs: options.slowRequestThresholdMs,
    pendingRequestGraceMs: options.pendingRequestGraceMs,
  });

  consoleAnalyzer.attach(page);
  networkAnalyzer.attach(page);

  try {
    await settlePage(page, url, options.navigationTimeoutMs, options.postLoadWaitMs);
    await networkAnalyzer.waitForPendingRequests(page);

    return {
      success: true,
      console: consoleAnalyzer.getResult(),
      network: networkAnalyzer.getResult(),
    };
  } catch (error) {
    return {
      success: false,
      reason: getUnreachableReason(error),
      network: networkAnalyzer.getResult(),
    };
  } finally {
    await page.close();
  }
}

async function collectConsoleAuditData(browser, url, options) {
  const page = await browser.newPage();
  const consoleAnalyzer = createConsoleAnalyzer(options.browserLabel);

  consoleAnalyzer.attach(page);

  try {
    await settlePage(page, url, options.navigationTimeoutMs, options.postLoadWaitMs);

    return {
      success: true,
      console: consoleAnalyzer.getResult(),
    };
  } catch (error) {
    return {
      success: false,
      reason: getUnreachableReason(error),
    };
  } finally {
    await page.close();
  }
}

module.exports = {
  collectChromeAuditData,
  collectConsoleAuditData,
};
