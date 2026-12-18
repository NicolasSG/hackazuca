// Starts the real app on a free port for one test file and returns a small client for /api:
// const request = startApi(app); await request("POST", "/signin", { body, token })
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

  return async function request(method, path, { body, token } = {}) {
    const headers = {};
    if (body) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${baseUrl}${path}`, { method, headers, body: body && JSON.stringify(body) });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null, text };
  };
}

module.exports = { startApi };
