// Gets the text the reviewer AI will read for one candidate: the event page, or the search
// excerpts when the page cannot (or must not) be fetched.

const cheerio = require("cheerio");
const { NO_DIRECT_FETCH, PAGE } = require("./config");
const { isPublicHttpsUrl } = require("./rules");
const { normalizeLink } = require("./duplicates");

const HTML_TYPES = /text\/html|application\/xhtml\+xml/i;
const SAO_PAULO_TIME = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

function isNoDirectFetch(link) {
  let host;
  try {
    host = new URL(link).hostname.toLowerCase();
  } catch {
    return false; // not a URL: isPublicHttpsUrl blocks it anyway
  }
  return NO_DIRECT_FETCH.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

async function discard(response) {
  await response.body?.cancel();
}

// Reads at most maxBytes and drops the rest of the download.
async function readBody(response, maxBytes) {
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (size < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel();
  return Buffer.concat(chunks).subarray(0, maxBytes);
}

// Most pages are UTF-8, but some Brazilian sites still use ISO-8859-1, declared in the
// Content-Type header or in a <meta charset> tag.
function decode(bytes, contentType) {
  const head = bytes.subarray(0, 2048).toString("latin1");
  const declared = /charset=["']?([\w-]+)/i.exec(contentType) ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head);
  try {
    return new TextDecoder(declared ? declared[1] : "utf-8").decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes); // unknown charset name
  }
}

// Redirects are followed by hand so that every hop goes through the same checks: a link may
// redirect to devpost.com or to a machine on the local network. (A public name that resolves to
// a private address is not caught here; acceptable for a script run by hand.)
async function fetchPage(link, fetchFn = globalThis.fetch) {
  let url = link;
  for (let hop = 0; hop <= PAGE.maxRedirects; hop += 1) {
    if (!isPublicHttpsUrl(url)) throw new Error(`blocked link: ${url}`);
    if (isNoDirectFetch(url)) throw new Error(`domain not fetched by policy: ${new URL(url).hostname}`);

    const response = await fetchFn(url, {
      redirect: "manual",
      headers: { "User-Agent": PAGE.userAgent, Accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(PAGE.timeoutMs),
    });
    const isRedirect = response.status >= 300 && response.status < 400;
    const location = isRedirect ? response.headers.get("location") : null;

    if (location) {
      await discard(response);
      url = new URL(location, url).href;
    } else {
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok) {
        await discard(response);
        throw new Error(`HTTP ${response.status}`);
      }
      if (contentType && !HTML_TYPES.test(contentType)) {
        await discard(response);
        throw new Error(`not an HTML page (${contentType})`);
      }
      const bytes = await readBody(response, PAGE.maxBytes);
      return { url, html: decode(bytes, contentType) };
    }
  }
  throw new Error(`more than ${PAGE.maxRedirects} redirects`);
}

const clean = (text) => String(text ?? "").replace(/\s+/g, " ").trim();

// JSON-LD times in UTC ("...Z") become São Paulo time, so an event at 21:30 is not moved to the
// next day. Values with their own offset ("-03:00") or without a time are kept as written.
function localDateTime(value) {
  if (typeof value !== "string" || !/T\d{2}:\d{2}.*(Z|\+00:?00)$/i.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `${SAO_PAULO_TIME.format(date)} (São Paulo time)`;
}

// Turns names, places and addresses (string, object or list) into one line of text.
function plainText(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return clean(value);
  if (Array.isArray(value)) return value.map(plainText).filter(Boolean).join("; ");
  if (typeof value === "object") {
    return ["name", "address", "streetAddress", "addressLocality", "addressRegion", "addressCountry"]
      .map((key) => plainText(value[key])).filter(Boolean).join(", ");
  }
  return "";
}

// Finds schema.org events ("Event", "EducationEvent"...) anywhere in a JSON-LD document.
function findEvents(node, found) {
  if (Array.isArray(node)) {
    node.forEach((item) => findEvents(item, found));
  } else if (node && typeof node === "object") {
    const types = [].concat(node["@type"] ?? []);
    if (types.some((type) => /Event$/i.test(String(type)))) found.push(node);
    if (node["@graph"]) findEvents(node["@graph"], found);
  }
  return found;
}

function describeEvent(event) {
  const offers = [].concat(event.offers ?? [])[0] ?? {};
  const lines = [
    ["name", plainText(event.name)],
    ["startDate", localDateTime(event.startDate)],
    ["endDate", localDateTime(event.endDate)],
    ["attendance", plainText(event.eventAttendanceMode).replace(/^https?:\/\/schema\.org\//, "")],
    ["location", plainText(event.location)],
    ["organizer", plainText(event.organizer)],
    ["tickets from", localDateTime(offers.validFrom)],
    ["tickets until", localDateTime(offers.validThrough)],
  ];
  return lines.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join("\n");
}

// Text nodes joined with spaces: cheerio's .text() glues "<p>Inscrições</p><p>abertas</p>"
// into "Inscriçõesabertas". Entities such as &ccedil; are already decoded by the parser.
function collectText(nodes, parts) {
  for (const node of nodes) {
    if (node.type === "text") parts.push(node.data);
    else if (node.children) collectText(node.children, parts);
  }
  return parts;
}

function extractText(html) {
  const $ = cheerio.load(html);

  // JSON-LD lives in <script> tags, so it is read before the scripts are removed.
  const events = [];
  $('script[type="application/ld+json"]').each((_, element) => {
    try {
      findEvents(JSON.parse($(element).text()), events);
    } catch {
      // Broken JSON-LD is common; the page text is still used.
    }
  });
  $("script, style, noscript, template, svg, iframe").remove();

  const title = clean($("title").first().text());
  const description = clean($('meta[name="description"]').attr("content") ?? $('meta[property="og:description"]').attr("content"));
  const body = clean(collectText($("body").get(), []).join(" "));

  // Structured data first, so the cut at maxChars never removes the dates.
  return [
    title && `Page title: ${title}`,
    description && `Page description: ${description}`,
    ...events.map((event) => `Structured event data (JSON-LD):\n${describeEvent(event)}`),
    body && `Page text: ${body}`,
  ].filter(Boolean).join("\n\n");
}

// An excerpt belongs to the candidate when it comes from the candidate's page or from a page
// below it: the search often reads twilio.devpost.com/rules or /details/dates, not the event's
// front page. Pages above it are not used (aicommunitydays.ai/hackathon is the global event,
// aicommunitydays.ai/hackathon/brazil the Brazilian round).
function belongsTo(excerptUrl, links) {
  const key = normalizeLink(excerptUrl);
  return Boolean(key) && links.some((link) => key === link || key.startsWith(`${link}/`));
}

// Search excerpts are the `url_citation` annotations of the search answer: { url, title, content }.
function excerptText(candidate, excerpts) {
  const links = [candidate.link, ...(candidate.alternateLinks ?? [])].map(normalizeLink).filter(Boolean);
  const seen = new Set();
  const parts = [];
  for (const excerpt of excerpts) {
    const content = clean(excerpt.content);
    if (belongsTo(excerpt.url, links) && content && !seen.has(content)) {
      seen.add(content);
      parts.push(`Search excerpt from ${excerpt.url}${excerpt.title ? ` (${clean(excerpt.title)})` : ""}:\n${content}`);
    }
  }
  return parts.join("\n\n").slice(0, PAGE.maxChars);
}

// Returns { source, url, text, note }. source is "page", "search_excerpt" or "none" (nothing
// readable: the reviewer AI is not called). note says why the page was not used.
async function readSource(candidate, { excerpts = [], fetch: fetchFn = globalThis.fetch } = {}) {
  const fromSearch = excerptText(candidate, excerpts);
  let note;

  if (isNoDirectFetch(candidate.link)) {
    note = "domain not fetched by policy";
  } else {
    try {
      const { url, html } = await fetchPage(candidate.link, fetchFn);
      const text = extractText(html).slice(0, PAGE.maxChars);
      if (text.length >= PAGE.minChars) return { source: "page", url, text, note: null };
      note = "page has almost no text";
    } catch (err) {
      note = err.name === "TimeoutError" ? "page timed out" : err.message;
    }
  }

  if (fromSearch.length >= PAGE.minChars) {
    return { source: "search_excerpt", url: candidate.link, text: fromSearch, note };
  }
  return { source: "none", url: candidate.link, text: "", note: `${note}; no usable search excerpt` };
}

module.exports = {
  isNoDirectFetch, fetchPage, readBody, extractText, readSource,
};
