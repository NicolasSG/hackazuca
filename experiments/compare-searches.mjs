// Compares hackathon web-search results across models (experiment run on 2026-12-01 and 2026-12-03).
// Run from backend/: npm run experiment
// Each run costs OpenRouter credits: about US$ 0.01 to 0.04 per model and round.

const MODELS = [
  "google/gemini-3-flash-preview",
  "google/gemini-3.8-flash",
  "google/gemini-3.1-flash-lite",
  "google/gemini-3.5-flash-lite",
];

const ROUNDS_PER_MODEL = 3;
const CHECK_LINKS = true; // false skips the link check

// Kept in Portuguese and unchanged: this is the exact prompt the comparison used.
const PROMPT =
  "Hoje é 03/12/2026. Liste hackathons de programação com inscrições abertas ou que abram nos próximos 3 meses, " +
  "no Brasil ou online para participantes brasileiros. Para cada um, inclua nome, data, link " +
  "oficial e fonte. Responda somente com JSON válido no formato " +
  '[{"nome":"","data":"","link":"","fonte":""}], sem texto antes ou depois.';

async function ask(model) {
  const start = Date.now();
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: PROMPT }],
      tools: [{ type: "openrouter:web_search" }],
      max_tokens: 6000,
    }),
  });

  const seconds = ((Date.now() - start) / 1000).toFixed(1);

  if (!response.ok) {
    return { model, error: `HTTP ${response.status}: ${await response.text()}` };
  }

  const data = await response.json();
  return {
    model,
    seconds,
    text: data.choices[0].message.content ?? "",
    cost: data.usage?.cost,
  };
}

// Takes the text between the first "[" and the last "]", ignoring anything around it.
function extractJson(text) {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

// Only checks the HTTP status. A responding link does not prove the event or its dates are right.
async function linkResponds(url) {
  try {
    let response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    // Some sites reject HEAD, so try GET before calling the link broken.
    if (response.status >= 400) {
      response = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
      });
    }
    return response.status < 400;
  } catch {
    return false;
  }
}

async function report(result) {
  if (result.error) {
    console.log(`\n${result.model}: ERROR ${result.error}`);
    return;
  }

  const items = extractJson(result.text);
  if (!items) {
    console.log(`\n${result.model}: no usable JSON (${result.seconds}s)`);
    console.log(`  Start of the answer: ${result.text.slice(0, 600)}`);
    return;
  }

  const checked = CHECK_LINKS
    ? await Promise.all(
        items.map(async (item) => ({
          ...item,
          ok: typeof item.link === "string" && (await linkResponds(item.link)),
        })),
      )
    : items.map((item) => ({ ...item, ok: null }));

  const responding = checked.filter((item) => item.ok).length;
  const linkSummary = CHECK_LINKS ? `, ${responding} with a responding link` : "";
  console.log(
    `\n${result.model}: ${items.length} items${linkSummary} ` +
      `(${result.seconds}s, cost ${result.cost ?? "not reported"})`,
  );
  for (const item of checked) {
    const mark = item.ok === null ? "    " : item.ok ? "[OK]" : "[X ]";
    console.log(`  ${mark} ${item.nome} | ${item.data} | ${item.link}`);
  }
}

// Rounds for one model run in sequence; different models run in parallel.
async function runRounds(model) {
  const results = [];
  for (let round = 1; round <= ROUNDS_PER_MODEL; round++) {
    const result = await ask(model);
    result.model = `${model} #${round}`;
    results.push(result);
  }
  return results;
}

const all = await Promise.all(MODELS.map(runRounds));
for (const group of all) {
  for (const result of group) {
    await report(result);
  }
}
