// Settings shared by the whole site.

// The API address, without a trailing slash. In production it comes from VITE_API_URL (set in
// the site's Vercel project); in development it is the local API (backend/, npm run dev).
export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

// The site's pages.
export const PATHS = {
  home: "/",
  favorites: "/favoritos",
  howWeCheck: "/como-conferimos",
  admin: "/admin",
};

// The popups App can open.
export const POPUPS = {
  signin: "signin",
  signup: "signup",
  edit: "edit", // an admin correcting an event from its card on the home page
};

// The role the API gives an admin (backend/scripts/makeAdmin.js), who can open PATHS.admin.
export const ADMIN_ROLE = "admin";

// The API's status codes the site reacts to in its own way.
export const HTTP_STATUS = {
  unauthorized: 401,
  notFound: 404,
  conflict: 409,
};

// Where the login token (JWT) is kept in localStorage.
export const TOKEN_STORAGE_KEY = "hackazuca-token";

// The color themes (data-theme on <html>, see index.css). The one chosen with the header button
// is kept under THEME_STORAGE_KEY; with none saved, the site follows the system's. index.html
// repeats the key and the query, because it runs before this file loads.
export const THEMES = {
  light: "light",
  dark: "dark",
};
export const THEME_STORAGE_KEY = "hackazuca-theme";
export const DARK_THEME_QUERY = "(prefers-color-scheme: dark)";

// The API's own limits (backend/middlewares/validation.js), checked in the forms too, so most
// mistakes are shown before anything is sent.
export const NAME_LENGTH = { min: 2, max: 30 };
export const PASSWORD_LENGTH = { min: 8, max: 72 };
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// "Today" is São Paulo's date, as in the API (backend/collector/rules.js).
export const TIME_ZONE = "America/Sao_Paulo";

export const MONTH_ABBREVIATIONS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

export const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

// A hackathon's situation, worked out from its dates (src/utils/hackathons.js).
export const STATUS_NAMES = {
  open: "Inscrições abertas",
  soon: "Em breve",
  closed: "Encerrado",
  finished: "Finalizado",
};

// How each situation's tag looks on the card (card__tag_<modifier>; "" is the plain tag).
export const STATUS_TAG_MODIFIERS = {
  open: "highlighted",
  soon: "outlined",
  closed: "",
  finished: "faded",
};

// Where a situation goes in the list before the sort value counts (smaller first): ended events
// always last, and with the deadline order, events whose registration is over before them.
export const SORT_GROUPS = {
  current: 0,
  closed: 1,
  finished: 2,
};

export const FORMAT_NAMES = {
  online: "Online",
  in_person: "Presencial",
  hybrid: "Híbrido",
};

// How long an event lasts, in days, counting the first and the last day. The ranges do not
// overlap, so an event with both dates fits exactly one: its card shows that range, and only that
// filter lists it.
export const DURATION_RANGES = [
  { value: "upTo7Days", label: "Até 7 dias", minDays: 1, maxDays: 7 },
  { value: "upTo4Weeks", label: "1–4 semanas", minDays: 8, maxDays: 30 },
  {
    value: "overMonth",
    label: "Mais de 1 mês",
    minDays: 31,
    maxDays: Infinity,
  },
];

// The topics the collector may give an event (HACKATHON_TOPICS in backend/utils/constants.js).
export const TOPIC_NAMES = {
  ai: "Inteligência artificial",
  agribusiness: "Agronegócio",
  health: "Saúde",
  education: "Educação",
  environment: "Meio ambiente",
  cities: "Cidades",
  finance: "Finanças",
  government: "Governo",
  social_impact: "Impacto social",
  games: "Jogos",
  entrepreneurship: "Empreendedorismo",
  arts_culture: "Arte e cultura",
  web3: "Web3",
  security: "Segurança",
  developer_tools: "Ferramentas para devs",
  open_theme: "Tema livre",
};

// The home page's filters, one choice per group. ALL_OPTION shows every hackathon.
export const ALL_OPTION = "all";

export const FILTER_GROUPS = [
  {
    name: "status",
    legend: "Situação",
    allLabel: "Todos",
    options: Object.entries(STATUS_NAMES).map(([value, label]) => ({
      value,
      label,
    })),
  },
  {
    name: "duration",
    legend: "Duração",
    allLabel: "Todas",
    options: DURATION_RANGES.map(({ value, label }) => ({ value, label })),
  },
  {
    name: "format",
    legend: "Formato",
    allLabel: "Todos",
    options: Object.entries(FORMAT_NAMES).map(([value, label]) => ({
      value,
      label,
    })),
  },
];

export const NO_FILTERS = Object.fromEntries(
  FILTER_GROUPS.map(({ name }) => [name, ALL_OPTION]),
);

// The first one is the default.
export const SORT_OPTIONS = [
  { value: "deadline", label: "Prazo de inscrição" },
  { value: "eventDate", label: "Data do evento" },
  { value: "duration", label: "Duração (menor primeiro)" },
  { value: "name", label: "Nome (A–Z)" },
];

// The home page's starting order, also used on /favoritos.
export const DEFAULT_SORT = SORT_OPTIONS[0].value;

// /admin: one tab per status of the stored events; the first is the default. `count` is the
// list's size in words, for one event and for more.
export const REVIEW_TABS = [
  {
    status: "pending",
    label: "Pendentes",
    count: ["evento esperando revisão", "eventos esperando revisão"],
    empty:
      "Nenhum evento esperando revisão. Os novos aparecem aqui depois de uma coleta.",
  },
  {
    status: "approved",
    label: "Aprovados",
    count: [
      "evento aprovado, visível no site",
      "eventos aprovados, visíveis no site",
    ],
    empty: "Nenhum evento aprovado ainda.",
  },
  {
    status: "rejected",
    label: "Rejeitados",
    count: ["evento rejeitado", "eventos rejeitados"],
    empty: "Nenhum evento rejeitado.",
  },
];

// What the reviewer AI recommended (review.recommendation) and what it read (review.source).
export const RECOMMENDATION_NAMES = {
  approve: "Aprovar",
  reject: "Rejeitar",
  unsure: "Em dúvida",
};

// A status in the middle of a sentence ("... que X (aprovado)").
export const REVIEW_STATUS_NAMES = {
  pending: "pendente",
  approved: "aprovado",
  rejected: "rejeitado",
};

export const SOURCE_NAMES = {
  page: "a página do evento",
  search_excerpt: "trechos da busca (a página não é aberta)",
  none: "nada (a página não pôde ser lida)",
};

// The fields the admin sees and can fix, in this order, with their names on the page.
export const REVIEW_FIELDS = [
  { name: "name", label: "Nome" },
  { name: "link", label: "Link" },
  { name: "organizer", label: "Organização" },
  { name: "format", label: "Formato" },
  { name: "city", label: "Cidade" },
  { name: "state", label: "Estado" },
  { name: "eligibility", label: "Quem pode" },
  { name: "registrationStart", label: "Inscrições abrem" },
  { name: "registrationEnd", label: "Inscrições até" },
  { name: "eventStart", label: "Início do evento" },
  { name: "eventEnd", label: "Fim do evento" },
  { name: "topics", label: "Temas" },
  { name: "prize", label: "Premiação" },
  { name: "summary", label: "Resumo" },
];

export const REVIEW_FIELD_LABELS = Object.fromEntries(
  REVIEW_FIELDS.map(({ name, label }) => [name, label]),
);

export const DATE_FIELDS = [
  "registrationStart",
  "registrationEnd",
  "eventStart",
  "eventEnd",
];

// The API's limits for the admin's corrections (backend/middlewares/validation.js).
export const REVIEW_TEXT_LIMITS = {
  name: 200,
  organizer: 200,
  city: 100,
  state: 100,
  eligibility: 300,
  prize: 200,
  summary: 500,
  rejectionReason: 500,
};
// The free-text fields an admin may leave empty, each with its limit above.
export const REVIEW_OPTIONAL_TEXT_FIELDS = [
  "organizer",
  "city",
  "state",
  "eligibility",
  "prize",
  "summary",
];
export const NAME_MIN_LENGTH = 2;
export const MAX_TOPICS = 3;

// Texts the site shows. Errors the API describes come with the API's own message instead.
export const MESSAGES = {
  emailRequired: "Informe seu e-mail.",
  emailInvalid: "Digite um e-mail válido, como nome@exemplo.com.",
  passwordRequired: "Informe sua senha.",
  passwordLength: `A senha precisa ter de ${PASSWORD_LENGTH.min} a ${PASSWORD_LENGTH.max} caracteres.`,
  passwordTooLong: `A senha tem no máximo ${PASSWORD_LENGTH.max} caracteres.`,
  nameRequired: "Informe seu nome.",
  nameLength: `O nome precisa ter de ${NAME_LENGTH.min} a ${NAME_LENGTH.max} caracteres.`,
  network:
    "Não foi possível falar com o servidor. Confira sua conexão e tente de novo.",
  unknown: "Algo deu errado. Tente de novo em instantes.",
  sessionEnded: "Sua sessão terminou. Entre de novo para ver seus favoritos.",
  retry: "Tentar de novo",
  clearFilters: "Limpar filtros",
  notInformed: "não informado",
  reviewNameRequired: "Informe o nome do evento.",
  reviewNameLength: `O nome precisa ter de ${NAME_MIN_LENGTH} a ${REVIEW_TEXT_LIMITS.name} caracteres.`,
  reviewLinkInvalid: "Use um link completo que comece com https://.",
  reviewTooLong: (max) => `Use no máximo ${max} caracteres.`,
  reviewTooManyTopics: `Escolha no máximo ${MAX_TOPICS} temas.`,
  reviewRegistrationOrder: "O fim das inscrições não pode vir antes do início.",
  reviewEventOrder: "O fim do evento não pode vir antes do início.",
  reviewApproved: (name) => `“${name}” foi aprovado e já aparece no site.`,
  reviewRejected: (name) => `“${name}” foi rejeitado e não aparece no site.`,
  editSaved: (name) => `Correções salvas: “${name}”.`,
};
