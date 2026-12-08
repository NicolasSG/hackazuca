// AI 1: one web-search answer from one model, turned into validated candidates.

const Joi = require("joi");
const { chat } = require("./openrouter");
const {
  SEARCH_MAX_TOKENS, SEARCH_TOOL, SEARCH_TIMEOUT_MS,
} = require("./config");
const { isIsoDate, isPublicHttpsUrl } = require("./rules");

// The prompt is in Portuguese on purpose: the model writes its search queries in the prompt's
// language. With an English prompt (first dry run, 2026-12-08) the results leaned to
// international events; with the Portuguese one (2026-12-03) they were mostly Brazilian.
// JSON keys stay in English because the code reads them.
function buildSearchPrompt(today) {
  return `Hoje é ${today} (horário de Brasília). Pesquise na web e liste hackathons de programação e eventos parecidos em que as pessoas constroem um projeto (ideathon, buildathon, datathon, game jam), com inscrições abertas agora ou que abram nos próximos 3 meses, no Brasil ou online e abertos a participantes do Brasil.

Regras:
- Um item por evento, com o link da página do próprio evento ou da inscrição. Evite notícias, agregadores e páginas de listagem quando o evento tiver página própria.
- Só eventos em que uma pessoa ou um time possa se inscrever diretamente. Deixe de fora eventos em que só instituições se inscrevem, competições de CTF, cursos e páginas sem descrição.
- Copie as datas da página, com o ano. Se a página não informar uma data, use null. Nunca deduza.
- format: "online", "in_person" ou "hybrid", ou null. state: sigla do estado, como "SP". eligibility: quem pode participar quando há restrição (por exemplo "estudantes de 13 a 18 anos"); senão, null.

Responda somente com um array JSON, sem texto antes ou depois, neste formato (datas em AAAA-MM-DD):
[{"name": "", "link": "", "registrationStart": null, "registrationEnd": null, "eventStart": null, "eventEnd": null, "format": null, "city": null, "state": null, "organizer": null, "eligibility": null}]`;
}

// Plain JSON in the text, not response_format: the 2026-12-03 tests used this with web search,
// and the docs do not say whether a strict schema works together with the search tool.
function buildSearchRequest(model, today) {
  return {
    model,
    max_tokens: SEARCH_MAX_TOKENS,
    messages: [{ role: "user", content: buildSearchPrompt(today) }],
    tools: [SEARCH_TOOL],
  };
}

// Takes the text between the first "[" and the last "]", ignoring anything around it.
function extractJsonArray(text) {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const mustPass = (check) => (value, helpers) => (check(value) ? value : helpers.error("any.invalid"));

// A bad date or link drops the item: it shows the answer is unreliable. Unknown optional
// text (such as format "presencial") only becomes null.
const optionalDate = Joi.string()
  .trim()
  .empty("")
  .allow(null)
  .default(null)
  .custom(mustPass(isIsoDate));
const optionalText = Joi.string()
  .trim()
  .max(300)
  .empty("")
  .allow(null)
  .default(null)
  .failover(null);
const candidateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(200)
    .required(),
  link: Joi.string()
    .trim()
    .required()
    .custom(mustPass(isPublicHttpsUrl)),
  registrationStart: optionalDate,
  registrationEnd: optionalDate,
  eventStart: optionalDate,
  eventEnd: optionalDate,
  format: Joi.string()
    .valid("online", "in_person", "hybrid")
    .allow(null)
    .default(null)
    .failover(null),
  city: optionalText,
  state: optionalText,
  organizer: optionalText,
  eligibility: optionalText,
}).options({ stripUnknown: true });

function validateCandidates(items) {
  const candidates = [];
  let invalid = 0;
  for (const item of items) {
    const { error, value } = candidateSchema.validate(item);
    if (error) invalid += 1;
    else candidates.push(value);
  }
  return { candidates, invalid };
}

// The url_citation annotations carry the text the search engine read from each page.
// They are the only source for domains in NO_DIRECT_FETCH (Devpost).
function excerptsFrom(annotations) {
  return annotations
    .filter((annotation) => annotation.type === "url_citation" && annotation.url_citation)
    .map(({ url_citation: citation }) => ({
      url: citation.url,
      title: citation.title ?? null,
      content: citation.content ?? "",
    }));
}

// Returns { found, invalid, candidates, excerpts, costUsd, problem }.
// `problem` explains an answer that could not be used; its cost still counts.
async function searchWithModel(model, today, { chat: chatFn = chat } = {}) {
  const result = await chatFn(buildSearchRequest(model, today), { timeoutMs: SEARCH_TIMEOUT_MS });
  const items = extractJsonArray(result.content);
  const excerpts = excerptsFrom(result.annotations ?? []);

  if (!items) {
    return {
      found: 0,
      invalid: 0,
      candidates: [],
      excerpts,
      costUsd: result.costUsd,
      problem: `answer had no JSON array (finish_reason: ${result.finishReason})`,
    };
  }
  const { candidates, invalid } = validateCandidates(items);
  return {
    found: items.length, invalid, candidates, excerpts, costUsd: result.costUsd, problem: null,
  };
}

module.exports = {
  searchWithModel, buildSearchRequest, extractJsonArray, validateCandidates,
};
