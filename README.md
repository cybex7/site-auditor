# Site Auditor Suite

Site Auditor is a small Node.js audit suite that opens a list of websites with Playwright, waits for the page to settle, and exports browser-side findings as both CSV and HTML.

The project is designed for fast QA smoke-audits on real pages in headless Chrome. It currently produces two reports from shared browser data:

- `console` audit for JavaScript runtime errors and `console.error` messages
- `network` audit for failed requests, bad HTTP status responses, and slow requests

It helps answer questions like:

- Which URLs have client-side JavaScript errors?
- Which URLs are unreachable because of timeout or DNS issues?
- Which pages have failed or unhealthy network requests?
- What exact browser-side errors appeared for each page?

## Requirements

- Node.js 18+
- Google Chrome installed on the system

This project uses `playwright-core`, not the full `playwright` package, so it does not download bundled browsers. It uses your installed Chrome via `channel: "chrome"`.

## Setup

1. Install Node.js dependencies:

```bash
npm install
```

2. Download Playwright Browsers (WebKit/Chrome binaries):

```bash
npx playwright install webkit
```

_(Note: You can safely ignore the warning about installing `@playwright/test` during this step)._

3. **(Linux Only)** Install required host system dependencies for headless browsers. Playwright has a built-in command to automatically fetch exactly what your Linux distribution needs:

```bash
sudo npx playwright install-deps
```

## Usage

Update the URLs in [urls.txt](./urls.txt) (one URL per line), then run the audit:

```bash
npm run audit
```

`npm run audit` visits each URL once per required browser, collects browser events, and reuses that collected data for both console and network reports.

After the run finishes, open the generated HTML report for the module you ran:

```text
reports/console/<timestamp>/index.html
reports/network/<timestamp>/index.html
```

The CSV for the same run will be here:

```text
reports/console/<timestamp>/report.csv
reports/network/<timestamp>/report.csv
```

## How It Works

1. URLs are defined line by line in [urls.txt](./urls.txt).
2. The script launches system Chrome through `playwright-core` in headless mode.
3. The Chrome collector attaches console and network analyzers to the same page before navigation.
4. The console analyzer listens to:
   - `console` events with type `error`
   - `pageerror` events for uncaught runtime exceptions
5. The network analyzer listens to:
   - `requestfailed` events
   - `response` events with `4xx`/`5xx` statuses
   - slow requests that cross the configured threshold
   - unresolved pending requests after a grace period
6. Repeated issues are grouped to keep the output readable.
7. Each run creates dedicated report folders for the console and network outputs:

```text
reports/
  console/<timestamp>/
    index.html
    report.csv
  network/<timestamp>/
    index.html
    report.csv
```

## Architecture

```text
audit.js
src/
  collectors/
    browser-session.js
  analyzers/
    console.js
    network.js
  modules/
    console/generate-html-report.js
    network/generate-html-report.js
  shared/
    navigation.js
    utils.js
```

- `audit.js` owns the top-level URL loop, browser lifecycle, CSV writing, and HTML report generation.
- `src/collectors/browser-session.js` owns Playwright page setup, analyzer attachment, navigation, and page settling.
- `src/analyzers/console.js` summarizes console and page errors.
- `src/analyzers/network.js` summarizes failed, bad-status, slow, and pending requests.
- `src/modules/*/generate-html-report.js` render report HTML only.
- `src/shared/navigation.js` keeps navigation fallback and scrolling behavior centralized.

## Output

### Console Audit

The console CSV contains these columns:

- `URL`
- `Status`
- `Error Count`
- `Error Details`

The console HTML report includes:

- Summary cards for total URLs, success, fail, and unreachable
- A dedicated unreachable section at the top
- A wide table for scanning results quickly
- Error details rendered as separate visual blocks for easier reading

### Network Audit

The network CSV contains these columns:

- `URL`
- `Status`
- `Total Requests`
- `Failed Request Count`
- `Bad Status Count`
- `Slow Request Count`
- `Pending Request Count`
- `Issue Details`

The network HTML report includes:

- Summary cards for overall request health
- A dedicated unreachable section
- Per-page counts for failed, bad-status, and slow requests
- Pending request counts for requests that remain unresolved after the grace period
- Issue details rendered as separate blocks for faster triage

## Notes

- `Unreachable (Timeout)` does not always mean the site is fully down. Some pages keep network requests alive for ads, analytics, or polling, which can prevent strict `networkidle` from being reached.
- The script uses a fallback so pages that visibly load but never become fully idle are still audited when possible.
- Screenshot capture is currently disabled in code but kept as commented logic for future use.
- The network module currently treats requests slower than `2000ms` as slow requests.
