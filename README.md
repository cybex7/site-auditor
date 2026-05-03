# Site Auditor Suite

Site Auditor is a small Node.js audit suite that opens a list of websites with Playwright, waits for the page to settle, and exports browser-side findings as both CSV and HTML.

The project is designed for fast QA smoke-audits on real pages in headless Chrome. It currently includes two separate modules:

- `console` audit for JavaScript runtime errors and `console.error` messages
- `network` audit for failed requests, bad HTTP status responses, and slow requests

It helps answer questions like:

- Which URLs have client-side JavaScript errors?
- Which URLs are unreachable because of timeout or DNS issues?
- Which pages have failed or unhealthy network requests?
- What exact browser-side errors appeared for each page?

## How It Works

1. URLs are defined line by line in [urls.txt](./urls.txt).
2. The script launches system Chrome through `playwright-core` in headless mode.
3. The console module listens to:
   - `console` events with type `error`
   - `pageerror` events for uncaught runtime exceptions
4. The network module listens to:
   - `requestfailed` events
   - `response` events with `4xx`/`5xx` statuses
   - slow requests that cross the configured threshold
5. Repeated issues are grouped to keep the output readable.
6. Each run creates a dedicated report folder for the selected module:

```text
reports/
  console/<timestamp>/
    index.html
    report.csv
  network/<timestamp>/
    index.html
    report.csv
```

## Project Structure

```text
.
├── audit.js
├── urls.txt
├── package.json
├── README.md
├── .gitignore
├── .prettierrc
├── LICENSE
└── src
    ├── modules
    │   ├── console
    │   │   └── generate-html-report.js
    │   └── network
    │       └── generate-html-report.js
    └── shared
        ├── navigation.js
        └── utils.js
```

## Requirements

- Node.js 18+
- Google Chrome installed on the system

This project uses `playwright-core`, not the full `playwright` package, so it does not download bundled browsers. It uses your installed Chrome via `channel: "chrome"`.

## Setup

1. Install Node.js dependencies:
```bash
npm install
```

2. Download Playwright WebKit binary (needed for Safari-like console audit):
```bash
npx playwright install webkit
```
*(Note: You can safely ignore the warning about installing `@playwright/test` during this step).*

3. **(Linux Only)** If you get an error about missing host system dependencies when running the audit, install them via apt:
```bash
sudo apt-get update && sudo apt-get install -y libevent-2.1-7t64 libgstreamer-plugins-bad1.0-0 libavif16
```

## Usage

Update the URLs in [urls.txt](./urls.txt) (one URL per line), then run the audit:

```bash
npm run audit
```

`npm run audit` runs both modules in sequence.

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
- `Issue Details`

The network HTML report includes:

- Summary cards for overall request health
- A dedicated unreachable section
- Per-page counts for failed, bad-status, and slow requests
- Issue details rendered as separate blocks for faster triage

## Notes

- `Unreachable (Timeout)` does not always mean the site is fully down. Some pages keep network requests alive for ads, analytics, or polling, which can prevent strict `networkidle` from being reached.
- The script uses a fallback so pages that visibly load but never become fully idle are still audited when possible.
- Screenshot capture is currently disabled in code but kept as commented logic for future use.
- The network module currently treats requests slower than `2000ms` as slow requests.
