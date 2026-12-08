const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  isNoDirectFetch, readBody, extractText, readSource,
} = require("../collector/page");

const html = (body, head = "") => `<html><head>${head}</head><body>${body}</body></html>`;
const LONG_TEXT = "Hackathon com inscrições abertas para times de todo o Brasil. ".repeat(6);

// A fake fetch: answers from a table of URL -> Response and records every URL requested.
function fakeFetch(routes) {
  const calls = [];
  const fetchFn = async (url) => {
    calls.push(url);
    const route = routes[url];
    return route ? route() : new Response("not found", { status: 404, headers: { "content-type": "text/html" } });
  };
  fetchFn.calls = calls;
  return fetchFn;
}
const htmlResponse = (body, contentType = "text/html; charset=utf-8") => () => new Response(body, { headers: { "content-type": contentType } });
const redirectTo = (location) => () => new Response(null, { status: 302, headers: { location } });

test("isNoDirectFetch covers devpost.com and its subdomains only", () => {
  assert.equal(isNoDirectFetch("https://devpost.com/hackathons"), true);
  assert.equal(isNoDirectFetch("https://cosmohacks.devpost.com/"), true);
  assert.equal(isNoDirectFetch("https://notdevpost.com/"), false);
  assert.equal(isNoDirectFetch("https://luma.com/07w9tnox"), false);
});

test("extractText decodes entities, keeps words apart and drops scripts and styles", () => {
  const text = extractText(html(
    "<p>Inscri&ccedil;&otilde;es</p><p>abertas at&eacute; 10/01</p><script>var x = 1;</script><style>p{}</style>",
    "<title>Smart Agro</title><meta name=\"description\" content=\"Hackathon em Londrina\">",
  ));
  assert.match(text, /Page title: Smart Agro/);
  assert.match(text, /Page description: Hackathon em Londrina/);
  assert.match(text, /Inscrições abertas até 10\/01/);
  assert.doesNotMatch(text, /var x|p\{\}/);
});

test("extractText reads JSON-LD events and shows UTC times in São Paulo time", () => {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [{
      "@type": "Event",
      name: "Hackathon São Paulo",
      startDate: "2026-12-17T00:30:00.000Z", // 21:30 on Dec 16 in São Paulo
      endDate: "2026-12-18T22:00:00-03:00",
      location: { "@type": "Place", name: "Centro", address: { addressLocality: "São Paulo", addressRegion: "SP" } },
    }],
  };
  const text = extractText(html("<p>Evento</p>", `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`));
  assert.match(text, /startDate: 2026-12-16 21:30 \(São Paulo time\)/);
  assert.match(text, /endDate: 2026-12-18T22:00:00-03:00/);
  assert.match(text, /location: Centro, São Paulo, SP/);
  assert.ok(text.indexOf("JSON-LD") < text.indexOf("Page text"), "structured data comes before the page text");
});

test("readBody stops at the size limit", async () => {
  const bytes = await readBody(new Response("x".repeat(1000)), 10);
  assert.equal(bytes.length, 10);
});

test("readSource reads the page, following redirects", async () => {
  const fetchFn = fakeFetch({
    "https://hackthepath.com.br/": redirectTo("/evento"),
    "https://hackthepath.com.br/evento": htmlResponse(html(`<h1>Hack The Path</h1><p>${LONG_TEXT}</p>`)),
  });
  const source = await readSource({ link: "https://hackthepath.com.br/" }, { fetch: fetchFn });
  assert.equal(source.source, "page");
  assert.equal(source.url, "https://hackthepath.com.br/evento");
  assert.match(source.text, /Hack The Path/);
});

test("readSource decodes ISO-8859-1 pages", async () => {
  const body = Buffer.from(html(`<p>Inscrições abertas. ${LONG_TEXT}</p>`), "latin1");
  const fetchFn = fakeFetch({ "https://evento.com.br/": htmlResponse(body, "text/html; charset=iso-8859-1") });
  const source = await readSource({ link: "https://evento.com.br/" }, { fetch: fetchFn });
  assert.match(source.text, /Inscrições abertas/);
});

test("devpost is never requested; its search excerpts are used instead", async () => {
  const fetchFn = fakeFetch({});
  const candidate = { link: "https://cosmohacks.devpost.com/" };
  const excerpts = [
    { url: "https://cosmohacks.devpost.com", title: "Cosmo Hacks", content: `Dec 19, 2026 - Jan 18, 2027. ${LONG_TEXT}` },
    { url: "https://other.devpost.com/", title: "Other", content: "Another event" },
  ];

  const withExcerpts = await readSource(candidate, { excerpts, fetch: fetchFn });
  assert.equal(withExcerpts.source, "search_excerpt");
  assert.match(withExcerpts.text, /Dec 19, 2026/);
  assert.doesNotMatch(withExcerpts.text, /Another event/);

  const withoutExcerpts = await readSource(candidate, { fetch: fetchFn });
  assert.equal(withoutExcerpts.source, "none");

  assert.deepEqual(fetchFn.calls, []);
});

test("excerpts from pages below the event link are used, pages above it are not", async () => {
  const candidate = { link: "https://twilio.devpost.com/" };
  const excerpts = [
    { url: "https://twilio.devpost.com/rules", content: `Submissions close Jan 20, 2027. ${LONG_TEXT}` },
    { url: "https://twilio.devpost.com/details/dates", content: "Starts Dec 15, 2026" },
    { url: "https://devpost.com/hackathons", content: "A listing of many hackathons" },
    { url: "https://twilio-other.devpost.com/rules", content: "A different event" },
  ];
  const source = await readSource(candidate, { excerpts, fetch: fakeFetch({}) });
  assert.equal(source.source, "search_excerpt");
  assert.match(source.text, /Jan 20, 2027/);
  assert.match(source.text, /Dec 15, 2026/);
  assert.doesNotMatch(source.text, /listing|different event/);

  const regional = { link: "https://aicommunitydays.ai/hackathon/brazil" };
  const global = [{ url: "https://aicommunitydays.ai/hackathon", content: `Global round. ${LONG_TEXT}` }];
  const regionalSource = await readSource(regional, { excerpts: global, fetch: fakeFetch({}) });
  assert.equal(regionalSource.source, "none");
});

test("a redirect to devpost or to a local address is not followed", async () => {
  const fetchFn = fakeFetch({
    "https://bit.example.com/a": redirectTo("https://cosmohacks.devpost.com/"),
    "https://bit.example.com/b": redirectTo("https://127.0.0.1/admin"),
  });
  const toDevpost = await readSource({ link: "https://bit.example.com/a" }, { fetch: fetchFn });
  const toLocal = await readSource({ link: "https://bit.example.com/b" }, { fetch: fetchFn });

  assert.equal(toDevpost.source, "none");
  assert.match(toDevpost.note, /not fetched by policy/);
  assert.equal(toLocal.source, "none");
  assert.match(toLocal.note, /blocked link/);
  assert.deepEqual(fetchFn.calls, ["https://bit.example.com/a", "https://bit.example.com/b"]);
});

test("errors, non-HTML files and empty pages fall back to excerpts or to none", async () => {
  const fetchFn = fakeFetch({
    "https://a.com.br/regulamento.pdf": htmlResponse("%PDF", "application/pdf"),
    "https://a.com.br/vazio": htmlResponse(html("<div id=\"app\"></div>")),
  });
  const excerpts = [{ url: "https://a.com.br/vazio", content: LONG_TEXT }];

  const pdf = await readSource({ link: "https://a.com.br/regulamento.pdf" }, { fetch: fetchFn });
  const notFound = await readSource({ link: "https://a.com.br/sumiu" }, { fetch: fetchFn });
  const empty = await readSource({ link: "https://a.com.br/vazio" }, { excerpts, fetch: fetchFn });

  assert.equal(pdf.source, "none");
  assert.match(pdf.note, /not an HTML page/);
  assert.equal(notFound.source, "none");
  assert.match(notFound.note, /HTTP 404/);
  assert.equal(empty.source, "search_excerpt");
  assert.match(empty.note, /almost no text/);
});
