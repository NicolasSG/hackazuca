// Its own file: node --test runs each file in a separate process, so the requests counted here
// do not use up the limit of the other app tests.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const app = require("../app");
const { RATE_LIMIT } = require("../utils/config");
const { MESSAGES } = require("../utils/constants");

test("one address gets 429 with our message after the limit", async () => {
  const server = app.listen(0);
  await once(server, "listening");
  // Outside /api, so the answer is a plain 404 with no login involved.
  const url = `http://127.0.0.1:${server.address().port}/nothing-here`;

  try {
    for (let i = 0; i < RATE_LIMIT.limit; i += 1) {
      const response = await fetch(url);
      await response.arrayBuffer(); // read the body so the connection is free for the next one
      assert.equal(response.status, 404, `request ${i + 1} is still under the limit`);
    }
    const blocked = await fetch(url);
    assert.equal(blocked.status, 429);
    assert.deepEqual(await blocked.json(), { message: MESSAGES.TOO_MANY_REQUESTS });
  } finally {
    server.close();
  }
});
