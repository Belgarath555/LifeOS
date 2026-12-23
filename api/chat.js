let dailyCount = 0;
let currentDay = new Date().toDateString();
const DAILY_LIMIT = 50;

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', 'https://belgarath555.github.io');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const today = new Date().toDateString();
  if (today !== currentDay) { currentDay = today; dailyCount = 0; }
  if (dailyCount >= DAILY_LIMIT) {
    return res.status(429).json({ error: 'Daily demo credit limit reached.' });
  }
  dailyCount++;

  const upstream = await fetch('https://chat-api.mainnet.lightchain.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.LIGHTCHAIN_API_KEY}`
    },
    body: JSON.stringify(req.body)
  });

  const data = await upstream.text();
  res.status(upstream.status).setHeader('Content-Type', 'application/json').send(data);
}
