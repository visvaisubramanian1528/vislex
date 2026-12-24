// This function runs on Vercel's server, never in the browser.
// The API key lives only in an environment variable here — it is
// never sent to, or visible from, the client.
//
// Hardened proxy: instead of forwarding whatever the browser sends, it
// rebuilds the request from an allowlist, so this endpoint can only be used
// for what Vislex itself does (not as a free general-purpose Claude API).

// ── Settings you may want to tune ──
const ALLOWED_MODEL = 'claude-sonnet-5-5';   // forced, whatever the browser asks for
const MAX_TOKENS_CAP = 8000;                 // clamp for max_tokens
const MAX_WEB_SEARCHES = 5;                  // clamp for web_search max_uses
const MAX_MESSAGES = 100;                    // Cicero keeps at most 40 + the doc; generous headroom
const MAX_SYSTEM_CHARS = 400000;
// Turn off up-front thinking so behavior/cost stay like the old model and
// max_tokens isn't eaten by thinking. Set to false to use the model default.
const DISABLE_UPFRONT_THINKING = true;

// ── Simple in-memory rate limiter ──
// Note on limits: this Map only persists for the lifetime of one warm
// serverless instance. Vercel can spin up multiple instances under load,
// and a cold start resets this to empty. So this is NOT a perfectly
// airtight global limit — a determined attacker spread across many
// instances could still get around it. What it DOES reliably stop is the
// common case: a script hammering the endpoint from one place, which is
// exactly the cheap, likely abuse path for a public link with no login.
// A fully robust limit would need a shared store (e.g. Upstash Redis) —
// worth adding later if usage patterns ever show it's needed.
const requestLog = new Map(); // ip -> array of timestamps (ms)
const WINDOW_MS = 60 * 1000;   // 1 minute window
const MAX_PER_WINDOW = 8;      // max requests per IP per minute

function isRateLimited(ip) {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) || []).filter(t => now - t < WINDOW_MS);
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  // Prevent unbounded memory growth from many distinct IPs over time
  if (requestLog.size > 5000) requestLog.clear();
  return timestamps.length > MAX_PER_WINDOW;
}

const MAX_BODY_BYTES = 2 * 1024 * 1024; // ~2MB — comfortably covers full long-form contracts (Cicero re-sends the whole doc each turn) while still well under Claude's actual context window

// Only same-site browser requests: the Origin's host must equal this
// deployment's own host (production, a preview URL, or localhost).
// Note: this blocks other websites from using your endpoint from a browser;
// it cannot stop a script that fakes the Origin header (the rate limit,
// size caps and spend limit cover that case).
function originAllowed(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch (e) {
    return false;
  }
}

// Build the request we actually send to Anthropic from allowed pieces only.
// Returns { body } or { error }.
function buildUpstreamBody(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Invalid request.' };

  const { messages, system, tools } = input;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return { error: 'Invalid messages.' };
  }
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) return { error: 'Invalid message role.' };
    if (typeof m.content !== 'string' && !Array.isArray(m.content)) return { error: 'Invalid message content.' };
  }
  // The conversation must end with a user turn (newer models reject a prefilled assistant turn).
  if (messages[messages.length - 1].role !== 'user') return { error: 'Conversation must end with a user message.' };

  let maxTokens = Number(input.max_tokens);
  if (!Number.isFinite(maxTokens) || maxTokens < 1) maxTokens = 1024;
  maxTokens = Math.min(Math.floor(maxTokens), MAX_TOKENS_CAP);

  const body = { model: ALLOWED_MODEL, max_tokens: maxTokens, messages };

  if (system !== undefined) {
    if (typeof system !== 'string' || system.length > MAX_SYSTEM_CHARS) return { error: 'Invalid system prompt.' };
    body.system = system;
  }

  if (tools !== undefined) {
    if (!Array.isArray(tools) || tools.length > 1) return { error: 'Invalid tools.' };
    if (tools.length === 1) {
      const t = tools[0];
      // The only tool Vislex uses is the built-in web search.
      if (!t || t.type !== 'web_search_20250305' || t.name !== 'web_search') return { error: 'Tool not allowed.' };
      const asked = Number(t.max_uses);
      const uses = Number.isFinite(asked) && asked > 0 ? Math.min(Math.floor(asked), MAX_WEB_SEARCHES) : MAX_WEB_SEARCHES;
      body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: uses }];
    }
  }

  if (DISABLE_UPFRONT_THINKING) body.thinking = { type: 'between_tools' };

  // Anything else the browser sent (temperature, top_p, tool_choice, stream, metadata…) is dropped on purpose.
  return { body };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!originAllowed(req)) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }

  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  if (isRateLimited(ip)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    return;
  }

  const bodySize = Buffer.byteLength(JSON.stringify(req.body || {}), 'utf8');
  if (bodySize > MAX_BODY_BYTES) {
    res.status(413).json({ error: 'Request too large.' });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'Server misconfigured: ANTHROPIC_API_KEY is not set' });
    return;
  }

  const built = buildUpstreamBody(req.body);
  if (built.error) {
    res.status(400).json({ error: built.error });
    return;
  }

  try {
    // Request bodies and responses are never logged here (they can contain user documents).
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(built.body)
    });

    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    res.status(502).json({ error: 'The AI service could not be reached. Please try again.' });
  }
};

module.exports.buildUpstreamBody = buildUpstreamBody; // exported for testing