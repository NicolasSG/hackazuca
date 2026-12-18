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
  FORBIDDEN: "Você não tem permissão para fazer isso",
  NOT_FOUND: "Não encontrado",
  ROUTE_NOT_FOUND: "Rota não encontrada",
  CONFLICT: "Esse registro já existe",
  TOO_MANY_REQUESTS: "Muitas requisições. Tente de novo em alguns minutos",
  SERVER_ERROR: "Ocorreu um erro no servidor",
};

module.exports = { STATUS, MESSAGES };
