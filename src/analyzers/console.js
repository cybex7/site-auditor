const {
  addGroupedError,
  formatConsoleError,
  formatPageError,
} = require("../shared/utils");

function summarizeBrowserErrors(browserLabel, groupedErrors) {
  return [...groupedErrors.entries()]
    .map(([error, count]) => `${count}x [${browserLabel}] ${error}`)
    .join("\n");
}

function createConsoleAnalyzer(browserLabel) {
  const consoleErrors = new Map();

  function attach(page) {
    page.on("console", (message) => {
      if (message.type() === "error") {
        addGroupedError(consoleErrors, formatConsoleError(message));
      }
    });

    page.on("pageerror", (error) => {
      addGroupedError(consoleErrors, formatPageError(error));
    });
  }

  function getResult() {
    const errorCount = [...consoleErrors.values()].reduce((sum, count) => sum + count, 0);

    return {
      errorCount,
      details: errorCount > 0 ? summarizeBrowserErrors(browserLabel, consoleErrors) : "",
    };
  }

  return {
    attach,
    getResult,
  };
}

module.exports = {
  createConsoleAnalyzer,
};
