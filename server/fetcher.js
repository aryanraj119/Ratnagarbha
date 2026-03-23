const EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=20';
const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson';
const GDACS_URL = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?alertlevel=green;orange;red&eventlist=EQ,TC,FL,VO,DR&fromDate=';

function getGDACSFromDate() {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().split('T')[0];
}

async function fetchEONET() {
  try {
    const res = await fetch(EONET_URL);
    const data = await res.json();
    return (data.events || []).map(ev => ({
      id: `eonet-${ev.id}`,
      title: ev.title,
      type: (ev.categories?.[0]?.title) || 'Natural Event',
      severity: 'medium',
      lat: ev.geometry?.[0]?.coordinates?.[1] ?? 0,
      lng: ev.geometry?.[0]?.coordinates?.[0] ?? 0,
      date: ev.geometry?.[0]?.date || new Date().toISOString(),
      source: 'NASA EONET'
    }));
  } catch (e) {
    console.error('EONET fetch failed:', e.message);
    return [];
  }
}

async function fetchUSGS() {
  try {
    const res = await fetch(USGS_URL);
    const data = await res.json();
    return (data.features || []).map(f => {
      const mag = f.properties.mag || 0;
      let severity = 'low';
      if (mag >= 6) severity = 'high';
      else if (mag >= 4.5) severity = 'medium';
      return {
        id: `usgs-${f.id}`,
        title: f.properties.title || `M${mag} Earthquake`,
        type: 'Earthquake',
        severity,
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0],
        date: new Date(f.properties.time).toISOString(),
        source: 'USGS'
      };
    });
  } catch (e) {
    console.error('USGS fetch failed:', e.message);
    return [];
  }
}

async function fetchGDACS() {
  try {
    const url = GDACS_URL + getGDACSFromDate();
    const res = await fetch(url, {
      headers: { 'Accept': 'application/json' }
    });
    const data = await res.json();
    const items = data.features || [];
    return items.slice(0, 20).map((f, i) => {
      const p = f.properties || {};
      const severityMap = { Red: 'high', Orange: 'medium', Green: 'low' };
      return {
        id: `gdacs-${p.eventid || i}`,
        title: p.name || p.eventtype || 'Disaster Alert',
        type: p.eventtype || 'Disaster',
        severity: severityMap[p.alertlevel] || 'medium',
        lat: f.geometry?.coordinates?.[1] ?? (p.lat || 0),
        lng: f.geometry?.coordinates?.[0] ?? (p.lon || 0),
        date: p.fromdate || new Date().toISOString(),
        source: 'GDACS'
      };
    });
  } catch (e) {
    console.error('GDACS fetch failed:', e.message);
    return [];
  }
}

async function fetchAllEvents() {
  const [eonet, usgs, gdacs] = await Promise.all([
    fetchEONET(),
    fetchUSGS(),
    fetchGDACS()
  ]);
  console.log(`Fetched: EONET=${eonet.length}, USGS=${usgs.length}, GDACS=${gdacs.length}`);
  return [...eonet, ...usgs, ...gdacs];
}

module.exports = { fetchAllEvents };
