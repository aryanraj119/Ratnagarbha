const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { fetchAllEvents } = require('./fetcher');
const { summarizeWithGemini } = require('./summarizer');

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes

// In-memory cache
let cachedAlerts = [];
let lastUpdated = null;

app.use(cors());

// Serve static frontend files from parent directory
app.use(express.static(path.join(__dirname, '..')));

// Single API endpoint
app.get('/api/alerts', (req, res) => {
  res.json({
    alerts: cachedAlerts,
    lastUpdated,
    count: cachedAlerts.length
  });
});

// Fetch, summarize, cache
async function refreshAlerts() {
  console.log(`[${new Date().toISOString()}] Refreshing alerts...`);
  try {
    const events = await fetchAllEvents();
    cachedAlerts = await summarizeWithGemini(events, GEMINI_API_KEY);
    lastUpdated = new Date().toISOString();
    console.log(`Cached ${cachedAlerts.length} alerts.`);
  } catch (e) {
    console.error('Failed to refresh alerts:', e.message);
  }
}

// Initial fetch on startup
refreshAlerts();

// Poll every 5 minutes
setInterval(refreshAlerts, POLL_INTERVAL);

app.listen(PORT, () => {
  console.log(`\n🌍 EarthWatch server running at http://localhost:${PORT}`);
  console.log(`   API endpoint: http://localhost:${PORT}/api/alerts`);
  console.log(`   Gemini API: ${GEMINI_API_KEY ? 'Configured ✓' : 'Not set (using fallback summaries)'}`);
  console.log(`   Polling every ${POLL_INTERVAL / 1000}s\n`);
});
