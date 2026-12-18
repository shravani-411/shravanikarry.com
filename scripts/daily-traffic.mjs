// Daily GA4 traffic report for shravanikarry.com. No dependencies.
// Env: GA_PROPERTY_ID, GA_ACCESS_TOKEN (analytics.readonly).
// Prints yesterday vs day before in Asia/Kolkata dates: visitors, views,
// avg session duration, sources. GA property reporting time zone must be
// India time so API dates match IST calendar days (fixed 2026-12-18 after
// Los Angeles reporting time made a morning run read an unfinished day as 0).
const propertyId = process.env.GA_PROPERTY_ID;
if (!propertyId || !process.env.GA_ACCESS_TOKEN) { console.error("Set GA_PROPERTY_ID and GA_ACCESS_TOKEN."); process.exit(1); }
const token = process.env.GA_ACCESS_TOKEN;
function istDate(daysAgo) {
  const nowIst = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  nowIst.setDate(nowIst.getDate() - daysAgo);
  const y = nowIst.getFullYear();
  const m = String(nowIst.getMonth() + 1).padStart(2, "0");
  const d = String(nowIst.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
const yesterday = istDate(1);
const dayBefore = istDate(2);
async function report(range, metrics, dimensions = [], limit = 10) {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ dateRanges: [range], metrics: metrics.map(name => ({ name })), dimensions: dimensions.map(name => ({ name })), limit }),
  });
  if (!res.ok) throw new Error(`runReport failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return (data.rows || []).map(r => ({ dims: (r.dimensionValues || []).map(d => d.value), vals: r.metricValues.map(m => Number(m.value)) }));
}
const metrics = ["activeUsers", "newUsers", "sessions", "screenPageViews", "averageSessionDuration", "engagementRate"];
const [cur, prev, sources, countries, regions, cities] = await Promise.all([
  report({ startDate: yesterday, endDate: yesterday }, metrics),
  report({ startDate: dayBefore, endDate: dayBefore }, metrics),
  report({ startDate: yesterday, endDate: yesterday }, ["sessions", "activeUsers"], ["sessionSourceMedium"], 8),
  report({ startDate: yesterday, endDate: yesterday }, ["activeUsers", "sessions", "screenPageViews"], ["country"], 8),
  report({ startDate: yesterday, endDate: yesterday }, ["activeUsers", "sessions", "screenPageViews"], ["region"], 12),
  report({ startDate: yesterday, endDate: yesterday }, ["activeUsers", "sessions", "screenPageViews"], ["city"], 12),
]);
const c = cur[0]?.vals || metrics.map(() => 0);
const p = prev[0]?.vals || metrics.map(() => 0);
const dur = v => `${Math.floor(v / 60)}m ${Math.round(v % 60)}s`;
const out = [
  `## Daily traffic: shravanikarry.com (${yesterday}, IST)`,
  ``,
  `| Metric | ${yesterday} | ${dayBefore} |`,
  `| --- | --- | --- |`,
  `| Visitors | ${Math.round(c[0])} | ${Math.round(p[0])} |`,
  `| New visitors | ${Math.round(c[1])} | ${Math.round(p[1])} |`,
  `| Sessions | ${Math.round(c[2])} | ${Math.round(p[2])} |`,
  `| Page views | ${Math.round(c[3])} | ${Math.round(p[3])} |`,
  `| Avg. time per session | ${dur(c[4])} | ${dur(p[4])} |`,
  `| Engagement rate | ${(c[5] * 100).toFixed(1)}% | ${(p[5] * 100).toFixed(1)}% |`,
  ``,
  `### Where visitors came from`,
  ...(sources.length ? sources.map(r => `- ${r.dims[0]}: ${r.vals[0]} sessions, ${r.vals[1]} visitors`) : ["- No data"]),
  ``,
  `### Countries`,
  ...(countries.length ? countries.map(r => `- ${r.dims[0]}: ${r.vals[0]} visitors, ${r.vals[1]} sessions, ${r.vals[2]} views`) : ["- No data"]),
  ``,
  `### Regions`,
  ...(regions.length ? regions.map(r => `- ${r.dims[0]}: ${r.vals[0]} visitors, ${r.vals[1]} sessions, ${r.vals[2]} views`) : ["- No data"]),
  ``,
  `### Cities`,
  ...(cities.length ? cities.map(r => `- ${r.dims[0]}: ${r.vals[0]} visitors, ${r.vals[1]} sessions, ${r.vals[2]} views`) : ["- No data"]),
];
console.log(out.join("\n"));
