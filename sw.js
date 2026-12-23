// Simple per-IP rate limiter (persists across warm serverless invocations)
const rateLimit = new Map();

const ALLOWED_ORIGINS = [
  'https://' + 'lifeos-swart-omega.vercel.app',
  'https://' + 'belgarath555.github.io'
];

export default async function handler(req, res) {
  const origin = req.headers.origin;

  // 1. Lock CORS strictly to your Vercel and GitHub Pages apps
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Block requests coming from unauthorized external websites
  if (origin && !ALLOWED_ORIGINS.includes(origin)) {
    return res.status(403).json({ error: 'Unauthorized origin' });
  }

  // 2. Per-IP Rate Limit (Max 15 requests per minute per user)
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxRequests = 15;

  const entry = rateLimit.get(ip) || { count: 0, startTime: now };
  if (now - entry.startTime > windowMs) {
    entry.count = 1;
    entry.startTime = now;
  } else {
    entry.count += 1;
  }
  rateLimit.set(ip, entry);

  if (entry.count > maxRequests) {
    return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
  }

  try {
    const { model, messages, max_tokens } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Missing messages array' });
    }

    // 3. Cap output tokens so nobody can send huge prompts to drain credits
    const safeMaxTokens = Math.min(Number(max_tokens) || 500, 800);

    const lightchainUrl = 'https://' + 'chat-api.mainnet.' + 'lightchain.ai/v1/chat/completions';

    const response = await fetch(lightchainUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.LIGHTCHAIN_API_KEY}`
      },
      body: JSON.stringify({
        model: model || 'llama3-8b',
        messages,
        max_tokens: safeMaxTokens
      })
    });

    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (error) {
    return res.status(500).json({ error: 'Proxy server error', details: error.message });
  }
}
