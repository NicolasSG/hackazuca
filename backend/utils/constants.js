// HTTP status codes and the messages the API sends to the client. Messages are in Portuguese
// because the site shows them to the user.

const STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  SERVER_ERROR: 500,
};

const MESSAGES = {
  BAD_REQUEST: "Dados inválidos",
  INVALID_JSON: "O corpo da requisição não é um JSON válido",
  PAYLOAD_TOO_LARGE: "O corpo da requisição é grande demais",
  INVALID_ID: "ID inválido",
  UNAUTHORIZED: "É preciso fazer login",
  SESSION_EXPIRED: "Sua sessão expirou. Faça login de novo",
  WRONG_CREDENTIALS: "E-mail ou senha incorretos",
  EMAIL_TAKEN: "Este e-mail já está cadastrado",
  USER_NOT_FOUND: "Usuário não encontrado",
  HACKATHON_NOT_FOUND: "Hackathon não encontrado",
  FAVORITE_NOT_FOUND: "Favorito não encontrado",
  FAVORITE_EXISTS: "Esse hackathon já está nos seus favoritos",
  FAVORITE_FORBIDDEN: "Você só pode remover os seus próprios favoritos",
  FAVORITE_DELETED: "Favorito removido",
  FORBIDDEN: "Você não tem permissão para fazer isso",
  ADMIN_ONLY: "Só administradores podem fazer isso",
  NOT_FOUND: "Não encontrado",
  ROUTE_NOT_FOUND: "Rota não encontrada",
  CONFLICT: "Esse registro já existe",
  TOO_MANY_REQUESTS: "Muitas requisições. Tente de novo em alguns minutos",
  SERVER_ERROR: "Ocorreu um erro no servidor",
};

// What a hackathon can be about (Hackathon.topics), shared by the reviewer AI, the model and the
// admin's edits. Stored in English, like the formats; the site shows them in Portuguese.
const HACKATHON_TOPICS = [
  "ai", "agribusiness", "health", "education", "environment", "cities", "finance", "government",
  "social_impact", "games", "entrepreneurship", "arts_culture", "web3", "security",
  "developer_tools", "open_theme",
];
const MAX_HACKATHON_TOPICS = 3;

// The hackathon fields anyone may see. The rest (status, the AI review and its quotes, the
// duplicate key, suggested changes) is for the admin only. Used by favorites and the public list.
const PUBLIC_HACKATHON_FIELDS = [
  "name", "link", "organizer", "format", "city", "state", "eligibility", "topics", "summary", "prize",
  "registrationStart", "registrationEnd", "eventStart", "eventEnd",
].join(" ");

module.exports = {
  STATUS, MESSAGES, HACKATHON_TOPICS, MAX_HACKATHON_TOPICS, PUBLIC_HACKATHON_FIELDS,
};
