async function summarizeWithGemini(events, apiKey) {
  if (!apiKey || events.length === 0) {
    return events.map(e => ({
      ...e,
      summary: `${e.type} detected near coordinates (${e.lat.toFixed(2)}, ${e.lng.toFixed(2)}). Source: ${e.source}.`
    }));
  }

  try {
    const prompt = `You are an Earth event analyst. Given these natural disaster/event reports, provide a brief plain-English summary and severity assessment for each one. Return ONLY a valid JSON array where each object has "id" (matching the input), "summary" (1-2 sentence plain English description), and "severity" (one of: "high", "medium", "low").

Events:
${JSON.stringify(events.map(e => ({ id: e.id, title: e.title, type: e.type, lat: e.lat, lng: e.lng, date: e.date, source: e.source })), null, 2)}

Return ONLY the JSON array, no markdown, no explanation.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 4096
          }
        })
      }
    );

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('No JSON array found in Gemini response');

    const summaries = JSON.parse(jsonMatch[0]);
    const summaryMap = new Map(summaries.map(s => [s.id, s]));

    return events.map(e => {
      const geminiData = summaryMap.get(e.id);
      return {
        ...e,
        summary: geminiData?.summary || `${e.type} event: ${e.title}`,
        severity: geminiData?.severity || e.severity
      };
    });
  } catch (e) {
    console.error('Gemini summarization failed, using fallback:', e.message);
    return events.map(ev => ({
      ...ev,
      summary: `${ev.type} detected: ${ev.title}. Location: (${ev.lat.toFixed(2)}, ${ev.lng.toFixed(2)}). Source: ${ev.source}.`
    }));
  }
}

module.exports = { summarizeWithGemini };
