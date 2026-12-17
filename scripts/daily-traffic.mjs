// Daily GA4 traffic report for shravanikarry.com. No dependencies.
// Env: GA_PROPERTY_ID, GA_ACCESS_TOKEN (analytics.readonly).
// Prints yesterday vs day before: visitors, views, avg session duration, sources.
const propertyId = process.env.GA_PROPERTY_ID;
if (!propertyId || !process.env.GA_ACCESS_TOKEN) { console.error("Set GA_PROPERTY_ID and GA_ACCESS_TOKEN."); process.exit(1); }
const token = process.env.GA_ACCESS_TOKEN;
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
const [cur, prev, sources, countries] = await Promise.all([
  report({ startDate: "yesterday", endDate: "yesterday" }, metrics),
  report({ startDate: "2daysAgo", endDate: "2daysAgo" }, metrics),
  report({ startDate: "yesterday", endDate: "yesterday" }, ["sessions", "activeUsers"], ["sessionSourceMedium"], 8),
  report({ startDate: "yesterday", endDate: "yesterday" }, ["activeUsers"], ["country"], 8),
]);
const c = cur[0]?.vals || metrics.map(() => 0);
const p = prev[0]?.vals || metrics.map(() => 0);
const dur = v => `${Math.floor(v / 60)}m ${Math.round(v % 60)}s`;
const out = [
  `## Daily traffic: shravanikarry.com (yesterday)`,
  ``,
  `| Metric | Yesterday | Day before |`,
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
  ...(countries.length ? countries.map(r => `- ${r.dims[0]}: ${r.vals[0]} visitors`) : ["- No data"]),
];
console.log(out.join("\n"));
