# Lonchando Lead Engine — Backend

Holds the Anthropic API key safely and runs the AI deal analysis for the
Lonchando Lead Engine. The live engine (on GitHub Pages) calls this server
instead of calling Anthropic directly, so the key never sits in the browser.

## Routes
- `GET  /`                 → health check (confirms server is alive + key is set)
- `POST /api/analyze`      → returns AI deal analysis for one lead
- `POST /api/offer-letter` → returns a seller-finance offer letter

## Required environment variable
- `ANTHROPIC_API_KEY` — your Anthropic API key. Set it in Railway → Variables.
  Never put it in the code.

## Run locally (optional)
```
npm install
ANTHROPIC_API_KEY=sk-ant-xxxx npm start
```
Then open http://localhost:3000
