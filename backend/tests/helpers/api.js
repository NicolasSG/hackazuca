// Starts the real app on a free port for one test file and returns a small client for /api:
// const request = startApi(app); await request("POST", "/signin", { body, token })
// `body` is sent as JSON. To send something else, give the text and its type instead:
// { rawBody: "email=a%40b.com", contentType: "application/x-www-form-urlencoded" }
const { before, after } = require("node:test");
const { once } = require("node:events");

function startApi(app) {
  let server;
  let baseUrl;

  before(async () => {
    server = app.listen(0);
    await once(server, "listening");
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(() => {
    server.close();
  });

  return async function request(method, path, {
    body, token, rawBody, contentType,
  } = {}) {
    const headers = {};
    let payload;
    if (body) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    if (rawBody !== undefined) {
      headers["Content-Type"] = contentType;
      payload = rawBody;
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${baseUrl}${path}`, { method, headers, body: payload });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null, text };
  };
}

module.exports = { startApi };
