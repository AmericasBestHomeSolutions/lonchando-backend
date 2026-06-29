// ─────────────────────────────────────────────────────────────────────────────
// LONCHANDO LEAD ENGINE — BACKEND
// Holds the Anthropic API key safely (server-side) and runs the AI deal math.
// The live engine on GitHub Pages calls this instead of calling Anthropic directly.
// ─────────────────────────────────────────────────────────────────────────────

const express = require("express");
const app = express();

app.use(express.json({ limit: "1mb" }));

// ── WHO IS ALLOWED TO CALL THIS BACKEND ──────────────────────────────────────
// Only your live engine (and your own computer, for testing) may use it.
const ALLOWED_ORIGINS = [
  "https://americasbesthomesolutions.github.io", // your live engine
  "http://localhost:5500",                       // local testing (optional)
  "http://127.0.0.1:5500"                         // local testing (optional)
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// ── CONFIG ───────────────────────────────────────────────────────────────────
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY; // set this in Railway, never in code
const MODEL = "claude-sonnet-4-6";                       // good balance of quality + cost

// ── HELPER: call Claude once, return the text it wrote ────────────────────────
async function callClaude(prompt, maxTokens) {
  if (!ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set on the server.");
  }
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await r.json();
  if (data.error) throw new Error(data.error.message || "Anthropic API error");
  return (data.content || []).find(b => b.type === "text")?.text || "";
}

// ── HEALTH CHECK ──────────────────────────────────────────────────────────────
// Visiting the Railway URL in a browser hits this. Confirms the server is alive
// and whether the API key got picked up — WITHOUT ever exposing the key.
app.get("/", (req, res) => {
  res.json({
    ok: true,
    service: "lonchando-lead-engine-backend",
    keyConfigured: !!ANTHROPIC_API_KEY,
    model: MODEL
  });
});

// ── /api/analyze ──────────────────────────────────────────────────────────────
// Receives one lead, returns the full AI deal analysis as clean JSON.
app.post("/api/analyze", async (req, res) => {
  try {
    const lead = req.body || {};
    const prompt =
`You are a slow flip real estate expert. Return ONLY raw JSON (no markdown).
Property: ${lead.address || "Unknown"}, ${lead.city}, ${lead.state}
Price: $${lead.price} | ${lead.beds}bd/${lead.baths}ba | Sqft: ${lead.sqft || "?"} | Stated Rent: $${lead.rent || "?"}/mo
Model: Acquire via private money/seller finance, resell to tenant-buyer on installment contract or wholesale to slow flip community for $5k-$10k spread.
Return: {"estimatedRent":<number>,"rentConfidence":"HIGH"|"MEDIUM"|"LOW","dealScore":<0-100>,"dealVerdict":"HOT"|"WARM"|"COLD","cashMAO":<number>,"creativeMAO":<number>,"wholesaleMAO":<number>,"tenantBuyerPrice":<number>,"tenantBuyerMonthly":<number>,"recommendedStrategy":"KEEP"|"WHOLESALE"|"BOTH"|"PASS","arv":<number>,"rehabEstimate":<number>,"marketInsights":"<2 sentences>","riskFactors":["<r1>","<r2>","<r3>"],"negotiationTips":["<t1>","<t2>"],"recommendation":"<2-3 sentences>"}`;

    const text = await callClaude(prompt, 800);
    const json = JSON.parse(text.replace(/```json|```/g, "").trim());
    res.json(json);
  } catch (e) {
    console.error("analyze error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── /api/offer-letter ─────────────────────────────────────────────────────────
// Receives a lead + the chosen financing scenario, returns the letter text.
app.post("/api/offer-letter", async (req, res) => {
  try {
    const b = req.body || {};
    const f$ = n => n == null ? "—" : "$" + Math.round(n).toLocaleString();
    const prompt =
`Write a professional offer letter from a real estate investor to a listing agent. Seller finance offer. Under 170 words. Plain text only. Sign from "The Lonchando Acquisitions Team".
Property: ${b.address}, ${b.city}, ${b.state} — Listed ${f$(b.price)}
Offer: ${b.scenarioLabel} | Price: ${f$(b.offerPrice)} | Down: ${f$(b.down)} | Monthly: ${f$(b.monthly)}/mo | Term: ${b.term}mo | Cash backup: ${f$(b.cashMAO)}`;

    const letter = await callClaude(prompt, 350);
    res.json({ letter });
  } catch (e) {
    console.error("offer-letter error:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── START ──────────────────────────────────────────────────────────────────────
// Railway gives the app a port through process.env.PORT — you MUST use it.
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Lonchando backend running on port " + PORT));
