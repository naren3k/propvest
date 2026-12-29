# Property Returns Lab

A browser-only financial planning dashboard for Danish home purchases versus renting and investing in shares.

## Run locally

Open `index.html` in a modern browser. No authentication, API keys, npm install, server, database, or build step is required. For optional local HTTP hosting:

```bash
python3 -m http.server 8080
```

Open http://localhost:8080.

## Deploy using GitHub Pages

1. Create a GitHub repository and upload the contents of this folder to its root, including the hidden `.nojekyll` file.
2. In your repository, open **Settings → Pages**.
3. Choose **Deploy from a branch**, select your default branch (usually `main`) and `/(root)`, and save.
4. Open the published URL displayed by GitHub once the deployment completes.

Alternatively, push the files using Git:

```bash
git init
git add .
git commit -m "Add property returns calculator"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

These commands assume you have already created an empty GitHub repository and authenticated your **Git push**. Visitors to a public GitHub Pages site do not need an app login.

## Source structure

- `index.html` — dashboard layout and calculation notes.
- `style.css` — responsive styling and charts.
- `model.js` — pure JavaScript property, amortization, rental and stock investment models.
- `app.js` — inputs, chart rendering, annual tabs, browser-local settings and CSV export.
- `.nojekyll` — serve static files directly with GitHub Pages.

The app uses no third-party JavaScript libraries or remote services. Financial assumptions are saved in the browser's local storage. The sources linked in the explanatory notes are external reference links only.

## Model assumptions

The included sample scenario assumes a Danish property purchase and two independent Aktiesparekonto accounts, with remaining money invested in ordinary direct shares. The tax model uses 2026 and 2027 statutory defaults, assumes 2027 limits remain constant in later years, and simplifies the timing of tax settlements. It excludes dividends, foreign currency gains, and special product-specific ETF taxation. Mortgage, investment return and fee inputs are estimates and can be changed.

The amounts in the defaults are illustrative and visible to anyone who can access the source code or published site. Replace the defaults in `model.js` if you prefer not to publish them.

This is a planning calculator, not a financial or tax assessment.
