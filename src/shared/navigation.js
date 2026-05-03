async function navigateWithFallback(page, url, timeoutMs) {
  try {
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: timeoutMs,
    });
    return;
  } catch (error) {
    const isTimeout = (error?.message || "").toLowerCase().includes("timeout");
    const currentUrl = page.url();

    if (isTimeout && currentUrl && currentUrl !== "about:blank") {
      await page
        .waitForLoadState("domcontentloaded", {
          timeout: Math.min(5000, timeoutMs),
        })
        .catch(() => {});
      return;
    }

    throw error;
  }
}

async function scrollToPageEnd(page) {
  let previousHeight = -1;

  for (let step = 0; step < 15; step += 1) {
    const currentHeight = await page.evaluate(() => document.body.scrollHeight);

    await page.evaluate(() => {
      window.scrollBy({ top: window.innerHeight, behavior: "instant" });
    });
    await page.waitForTimeout(200);

    if (currentHeight === previousHeight) {
      break;
    }

    previousHeight = currentHeight;
  }

  await page.evaluate(() => {
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
  });
  await page.waitForTimeout(400);
}

module.exports = {
  navigateWithFallback,
  scrollToPageEnd,
};
