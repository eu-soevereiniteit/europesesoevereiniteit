// Maakt feed.xml (RSS 2.0) uit news.js. Gebruik: node build_feed.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SITE = process.env.SITE_URL || "https://eu-soevereiniteit.github.io/europesesoevereiniteit/";
const dir = __dirname;
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(dir, "news.js"), "utf8"), ctx);
const N = ctx.window.NEWS;
if (!N || !Array.isArray(N.items)) throw new Error("news.js bevat geen window.NEWS.items");

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rfc = iso => new Date(iso + "T07:00:00+01:00").toUTCString();

const items = [...N.items].sort((a, b) => b.date.localeCompare(a.date)).map(i => `
    <item>
      <title>${esc((i.partner ? "[Partner] " : "") + i.title)}</title>
      <link>${esc(i.url)}</link>
      <guid isPermaLink="false">${esc(i.url)}</guid>
      <pubDate>${rfc(i.date)}</pubDate>
      <category>${esc(i.cat)}</category>
      <description>${esc(i.summary + " (Bron: " + i.source + ")")}</description>
    </item>`).join("");

// Partner van de week: elke maandag een ander (echt, geen voorbeeld) partner-item, duidelijk gelabeld.
let partnerItem = "";
try {
  const pctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(dir, "partners.js"), "utf8"), pctx);
  const real = (pctx.window.PARTNERS?.items || []).filter(p => !p.example && /^https:\/\//.test(p.url || ""));
  if (real.length) {
    const now = new Date();
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
    const week = Math.floor(monday.getTime() / (7 * 864e5));
    const p = real[week % real.length];
    const ymd = monday.toISOString().slice(0, 10);
    partnerItem = `
    <item>
      <title>${esc("Partner: " + p.name + " – " + p.area)}</title>
      <link>${esc(p.url)}</link>
      <guid isPermaLink="false">${esc("partner-" + ymd + "-" + p.url)}</guid>
      <pubDate>${rfc(ymd)}</pubDate>
      <category>Partner</category>
      <description>${esc(p.text + " (Partner: deze aanbieder werkt samen met de makers van deze nieuwsdienst.)")}</description>
    </item>`;
  }
} catch (e) { /* geen partners.js: geen partnerplek */ }

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Europese soevereiniteit nieuws</title>
    <link>${SITE}</link>
    <atom:link href="${SITE}feed.xml" rel="self" type="application/rss+xml"/>
    <description>${esc(N.summary || "Dagelijks nieuws over Europese soevereiniteit.")}</description>
    <language>nl</language>
    <lastBuildDate>${new Date(N.updated || Date.now()).toUTCString()}</lastBuildDate>${items}${partnerItem}
  </channel>
</rss>
`;
fs.writeFileSync(path.join(dir, "feed.xml"), xml);
console.log("feed.xml geschreven met " + N.items.length + " items");
