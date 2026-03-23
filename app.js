// ── EarthWatch Frontend — Globe + User Dashboard + Admin Dashboard ──

const API_URL = '/api/alerts';
const POLL_INTERVAL = 5 * 60 * 1000;

let globe;
let allAlerts = [];

// Severity config
const SEVERITY = {
  high:   { color: '#ef4444', label: 'HIGH',   icon: '🔴', radius: 0.8 },
  medium: { color: '#f59e0b', label: 'MEDIUM', icon: '🟠', radius: 0.5 },
  low:    { color: '#22c55e', label: 'LOW',    icon: '🟢', radius: 0.3 }
};


/* ═══════════════════════════════════════════
   NAV — smooth scroll + active highlight
   ═══════════════════════════════════════════ */

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth' });

  // Highlight nav
  document.querySelectorAll('nav a').forEach(a => a.classList.remove('active'));
  const link = document.querySelector(`nav a[href="#${id}"]`);
  if (link) link.classList.add('active');
}

// Update active nav item on scroll
function setupScrollSpy() {
  const sections = document.querySelectorAll('.section');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        document.querySelectorAll('nav a').forEach(a => a.classList.remove('active'));
        const link = document.querySelector(`nav a[href="#${id}"]`);
        if (link) link.classList.add('active');

        // Trigger animations is section is visible
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.15 });

  sections.forEach(s => observer.observe(s));
}


/* ═══════════════════════════════════════════
   GLOBE (HOME SECTION)
   ═══════════════════════════════════════════ */

function initGlobe() {
  const container = document.getElementById('globe-container');

  globe = Globe()
    .globeImageUrl('//unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
    .bumpImageUrl('//unpkg.com/three-globe/example/img/earth-topology.png')
    .backgroundImageUrl('//unpkg.com/three-globe/example/img/night-sky.png')
    .showAtmosphere(true)
    .atmosphereColor('#3a86ff')
    .atmosphereAltitude(0.2)
    .pointLat('lat')
    .pointLng('lng')
    .pointColor('color')
    .pointAltitude('alt')
    .pointRadius('radius')
    .pointLabel(d => `
      <div style="font-family:Inter,sans-serif; background:rgba(10,15,20,0.9); padding:10px 14px; border-radius:10px; border:1px solid rgba(255,255,255,0.1); max-width:260px;">
        <span style="display:inline-block; font-size:0.6rem; font-weight:700; letter-spacing:1px; padding:2px 8px; border-radius:4px; color:#fff; background:${d.color}; margin-bottom:4px;">${SEVERITY[d.severity]?.label || 'MEDIUM'}</span>
        <div style="font-size:0.85rem; font-weight:600; color:#fff; margin:4px 0;">${d.title}</div>
        <div style="font-size:0.72rem; color:rgba(255,255,255,0.55); line-height:1.4;">${d.summary || ''}</div>
        <div style="font-size:0.65rem; color:rgba(255,255,255,0.3); margin-top:4px;">${d.source} • ${new Date(d.date).toLocaleDateString()}</div>
      </div>
    `)
    .ringsData([])
    .ringLat('lat')
    .ringLng('lng')
    .ringColor(() => t => `rgba(239, 68, 68, ${1 - t})`)
    .ringMaxRadius(4)
    .ringPropagationSpeed(2)
    .ringRepeatPeriod(1200)
    (container);

  resizeGlobe();

  globe.controls().autoRotate = true;
  globe.controls().autoRotateSpeed = 0.5;
  globe.controls().enableZoom = true;

  let resumeTimeout;
  container.addEventListener('mousedown', () => {
    globe.controls().autoRotate = false;
    clearTimeout(resumeTimeout);
  });
  container.addEventListener('mouseup', () => {
    resumeTimeout = setTimeout(() => {
      globe.controls().autoRotate = true;
    }, 5000);
  });
}

function resizeGlobe() {
  const container = document.getElementById('globe-container');
  if (globe && container) {
    globe.width(container.clientWidth);
    globe.height(container.clientHeight);
  }
}

window.addEventListener('resize', resizeGlobe);


/* ═══════════════════════════════════════════
   HOME — Alert Sidebar
   ═══════════════════════════════════════════ */

function renderHomeAlerts(alerts) {
  const pointData = alerts
    .filter(a => a.lat && a.lng)
    .map(a => {
      const sev = SEVERITY[a.severity] || SEVERITY.medium;
      return { ...a, color: sev.color, alt: sev.radius * 0.06, radius: sev.radius };
    });

  globe.pointsData(pointData);
  globe.ringsData(pointData.filter(a => a.severity === 'high'));

  const sidebar = document.getElementById('alert-list');
  if (!sidebar) return;

  if (alerts.length === 0) {
    sidebar.innerHTML = '<div class="alert-empty">No active alerts. The planet is calm. 🌍</div>';
    return;
  }

  const order = { high: 0, medium: 1, low: 2 };
  const sorted = [...alerts].sort((a, b) => (order[a.severity] ?? 1) - (order[b.severity] ?? 1));

  sidebar.innerHTML = sorted.map(alert => {
    const sev = SEVERITY[alert.severity] || SEVERITY.medium;
    const hasCoords = alert.lat != null && alert.lng != null;
    const clickAttr = hasCoords
      ? `onclick="window.flyTo(${alert.lat}, ${alert.lng}, this)"`
      : '';
    return `
      <div class="alert-card" ${clickAttr} style="${hasCoords ? 'cursor:pointer' : 'cursor:default'}">
        <div class="alert-card-header">
          <span class="alert-badge" style="background:${sev.color}">${sev.icon} ${sev.label}</span>
          <span class="alert-source">${alert.source}</span>
        </div>
        <h4 class="alert-title">${alert.title}</h4>
        <p class="alert-summary">${alert.summary || ''}</p>
        <span class="alert-date">${new Date(alert.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
      </div>
    `;
  }).join('');

  const counter = document.getElementById('alert-count');
  if (counter) counter.textContent = `${alerts.length} Active Alert${alerts.length !== 1 ? 's' : ''}`;
}

window.flyTo = function(lat, lng, cardEl) {
  if (!globe || lat == null || lng == null) return;
  document.querySelectorAll('.alert-card.active').forEach(el => el.classList.remove('active'));
  if (cardEl) cardEl.classList.add('active');
  globe.pointOfView({ lat, lng, altitude: 1.5 }, 1500);
  globe.controls().autoRotate = false;
  setTimeout(() => { globe.controls().autoRotate = true; }, 8000);
};


/* ═══════════════════════════════════════════
   USER DASHBOARD — Stats, Filters, Grid
   ═══════════════════════════════════════════ */

function updateUserStats(alerts) {
  const high = alerts.filter(a => a.severity === 'high').length;
  const medium = alerts.filter(a => a.severity === 'medium').length;
  const low = alerts.filter(a => a.severity === 'low').length;

  setText('u-total', alerts.length);
  setText('u-high', high);
  setText('u-medium', medium);
  setText('u-low', low);
}

function renderUserGrid(alerts) {
  const grid = document.getElementById('user-alert-grid');
  if (!grid) return;

  if (alerts.length === 0) {
    grid.innerHTML = '<div class="alert-empty" style="grid-column:1/-1;">No alerts match your filters.</div>';
    return;
  }

  const order = { high: 0, medium: 1, low: 2 };
  const sorted = [...alerts].sort((a, b) => (order[a.severity] ?? 1) - (order[b.severity] ?? 1));

  grid.innerHTML = sorted.map(alert => {
    const sev = SEVERITY[alert.severity] || SEVERITY.medium;
    const coords = (alert.lat != null && alert.lng != null)
      ? `${alert.lat.toFixed(2)}°, ${alert.lng.toFixed(2)}°`
      : '—';
    return `
      <div class="user-alert-card">
        <div class="alert-card-header">
          <span class="alert-badge" style="background:${sev.color}">${sev.icon} ${sev.label}</span>
          <span class="alert-source">${alert.source}</span>
        </div>
        <h4 class="alert-title">${alert.title}</h4>
        <p class="alert-summary">${alert.summary || ''}</p>
        <div class="alert-meta">
          <span class="alert-date">${new Date(alert.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
          <span class="alert-coords">${coords}</span>
        </div>
      </div>
    `;
  }).join('');
}

function applyUserFilters() {
  const sev = document.getElementById('filter-severity')?.value || 'all';
  const src = document.getElementById('filter-source')?.value || 'all';
  const search = (document.getElementById('filter-search')?.value || '').toLowerCase();

  let filtered = allAlerts;

  if (sev !== 'all') filtered = filtered.filter(a => a.severity === sev);
  if (src !== 'all') filtered = filtered.filter(a => a.source === src);
  if (search) filtered = filtered.filter(a =>
    (a.title || '').toLowerCase().includes(search) ||
    (a.summary || '').toLowerCase().includes(search)
  );

  renderUserGrid(filtered);
}

function setupUserFilters() {
  ['filter-severity', 'filter-source'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', applyUserFilters);
  });
  document.getElementById('filter-search')?.addEventListener('input', applyUserFilters);
  document.getElementById('filter-reset')?.addEventListener('click', () => {
    document.getElementById('filter-severity').value = 'all';
    document.getElementById('filter-source').value = 'all';
    document.getElementById('filter-search').value = '';
    applyUserFilters();
  });
}


/* ═══════════════════════════════════════════
   ADMIN DASHBOARD — Cards, Charts, Table
   ═══════════════════════════════════════════ */

let chartSeverity = null;
let chartSources = null;
let chartTimeline = null;

function updateAdminCards(alerts, lastUpdated) {
  const high = alerts.filter(a => a.severity === 'high').length;
  const sources = new Set(alerts.map(a => a.source)).size;

  setText('a-total', alerts.length);
  setText('a-high', high);
  setText('a-sources', sources);
  setText('a-updated', lastUpdated
    ? new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '—'
  );
}

function buildCharts(alerts) {
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: 'rgba(255,255,255,0.6)', font: { size: 11, family: 'Inter' } }
      }
    }
  };

  // — Severity Doughnut —
  const sevCounts = { high: 0, medium: 0, low: 0 };
  alerts.forEach(a => { if (sevCounts[a.severity] !== undefined) sevCounts[a.severity]++; });

  const ctxSev = document.getElementById('chart-severity')?.getContext('2d');
  if (ctxSev) {
    if (chartSeverity) chartSeverity.destroy();
    chartSeverity = new Chart(ctxSev, {
      type: 'doughnut',
      data: {
        labels: ['High', 'Medium', 'Low'],
        datasets: [{
          data: [sevCounts.high, sevCounts.medium, sevCounts.low],
          backgroundColor: ['#ef4444', '#f59e0b', '#22c55e'],
          borderWidth: 0
        }]
      },
      options: {
        ...chartOptions,
        cutout: '65%',
        plugins: {
          ...chartOptions.plugins,
          legend: { position: 'bottom', labels: { color: 'rgba(255,255,255,0.6)', padding: 16, font: { size: 11, family: 'Inter' } } }
        }
      }
    });
  }

  // — Source Bar Chart —
  const srcMap = {};
  alerts.forEach(a => { srcMap[a.source] = (srcMap[a.source] || 0) + 1; });

  const ctxSrc = document.getElementById('chart-sources')?.getContext('2d');
  if (ctxSrc) {
    if (chartSources) chartSources.destroy();
    chartSources = new Chart(ctxSrc, {
      type: 'bar',
      data: {
        labels: Object.keys(srcMap),
        datasets: [{
          label: 'Events',
          data: Object.values(srcMap),
          backgroundColor: ['#3b82f6', '#8b5cf6', '#06b6d4', '#ec4899'],
          borderRadius: 8,
          barThickness: 40
        }]
      },
      options: {
        ...chartOptions,
        scales: {
          x: { ticks: { color: 'rgba(255,255,255,0.5)', font: { size: 11 } }, grid: { display: false } },
          y: { ticks: { color: 'rgba(255,255,255,0.4)', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
        },
        plugins: { ...chartOptions.plugins, legend: { display: false } }
      }
    });
  }

  // — Timeline (last 7 days) —
  const today = new Date();
  const days = [];
  const dayCounts = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const dateStr = d.toISOString().slice(0, 10);
    days.push(label);
    dayCounts.push(alerts.filter(a => a.date && a.date.slice(0, 10) === dateStr).length);
  }

  const ctxTime = document.getElementById('chart-timeline')?.getContext('2d');
  if (ctxTime) {
    if (chartTimeline) chartTimeline.destroy();
    chartTimeline = new Chart(ctxTime, {
      type: 'line',
      data: {
        labels: days,
        datasets: [{
          label: 'Events',
          data: dayCounts,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#3b82f6',
          pointRadius: 4,
          pointHoverRadius: 6,
          borderWidth: 2
        }]
      },
      options: {
        ...chartOptions,
        scales: {
          x: { ticks: { color: 'rgba(255,255,255,0.5)', font: { size: 10 } }, grid: { display: false } },
          y: { ticks: { color: 'rgba(255,255,255,0.4)', font: { size: 10 }, stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
        },
        plugins: { ...chartOptions.plugins, legend: { display: false } }
      }
    });
  }
}

function renderAdminTable(alerts) {
  const tbody = document.getElementById('admin-table-body');
  const countEl = document.getElementById('table-count');
  if (!tbody) return;

  if (countEl) countEl.textContent = `${alerts.length} event${alerts.length !== 1 ? 's' : ''}`;

  if (alerts.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="table-empty">No events found</td></tr>';
    return;
  }

  const order = { high: 0, medium: 1, low: 2 };
  const sorted = [...alerts].sort((a, b) => (order[a.severity] ?? 1) - (order[b.severity] ?? 1));

  tbody.innerHTML = sorted.map(alert => {
    const sev = SEVERITY[alert.severity] || SEVERITY.medium;
    const coords = (alert.lat != null && alert.lng != null)
      ? `${alert.lat.toFixed(2)}°, ${alert.lng.toFixed(2)}°`
      : '—';
    return `
      <tr>
        <td><span class="table-badge" style="background:${sev.color}">${sev.icon} ${sev.label}</span></td>
        <td class="table-title" title="${(alert.title || '').replace(/"/g, '&quot;')}">${alert.title}</td>
        <td>${alert.source}</td>
        <td style="font-family:'Courier New',monospace; font-size:0.72rem; color:rgba(255,255,255,0.45);">${coords}</td>
        <td>${new Date(alert.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
      </tr>
    `;
  }).join('');
}


/* ═══════════════════════════════════════════
   DATA FETCH + DISTRIBUTE
   ═══════════════════════════════════════════ */

async function fetchAlerts() {
  const status = document.getElementById('fetch-status');
  try {
    if (status) status.textContent = 'Updating...';
    const res = await fetch(API_URL);
    const data = await res.json();
    allAlerts = data.alerts || [];

    // Home section
    renderHomeAlerts(allAlerts);

    // User Dashboard
    updateUserStats(allAlerts);
    applyUserFilters();

    // Admin Dashboard
    updateAdminCards(allAlerts, data.lastUpdated);
    buildCharts(allAlerts);
    renderAdminTable(allAlerts);

    // Update system status
    setText('sys-api', 'Healthy');
    setText('sys-cache', 'Active');
    setText('sys-gemini', 'Connected');

    if (status && data.lastUpdated) {
      const t = new Date(data.lastUpdated).toLocaleTimeString();
      status.textContent = `Last updated: ${t}`;
    }
  } catch (e) {
    console.error('Failed to fetch alerts:', e);
    if (status) status.textContent = 'Connection error — retrying...';
    setText('sys-api', 'Error');
  }
}


/* ═══════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════ */

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}


/* ═══════════════════════════════════════════
   BOOT
   ═══════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  initGlobe();
  setupUserFilters();
  setupScrollSpy();
  fetchAlerts();
  setInterval(fetchAlerts, POLL_INTERVAL);

  // Mark home as visible immediately
  document.getElementById('home')?.classList.add('visible');
});
