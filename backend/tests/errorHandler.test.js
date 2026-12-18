const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const errorHandler = require("../middlewares/errorHandler");
const {
  HttpError, BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError,
} = require("../errors");
const { MESSAGES } = require("../utils/constants");

// The handler only uses status() and send(), so a small fake response is enough.
function fakeResponse({ headersSent = false } = {}) {
  return {
    headersSent,
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
  };
}

function handle(err, options) {
  const res = fakeResponse(options);
  let passedOn = null;
  errorHandler(err, {}, res, (error) => { passedOn = error; });
  return { res, passedOn };
}

test("each API error class has its status code and a default message", () => {
  const expected = [
    [BadRequestError, 400, MESSAGES.BAD_REQUEST],
    [UnauthorizedError, 401, MESSAGES.UNAUTHORIZED],
    [ForbiddenError, 403, MESSAGES.FORBIDDEN],
    [NotFoundError, 404, MESSAGES.NOT_FOUND],
    [ConflictError, 409, MESSAGES.CONFLICT],
  ];
  for (const [ErrorClass, statusCode, message] of expected) {
    const err = new ErrorClass();
    assert.ok(err instanceof Error && err instanceof HttpError, `${ErrorClass.name} extends Error`);
    assert.equal(err.statusCode, statusCode);
    assert.equal(err.message, message);
    assert.equal(err.name, ErrorClass.name);
  }
});

test("an API error reaches the client with its own status and message", () => {
  const { res } = handle(new ConflictError("Este e-mail já está cadastrado"));
  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, { message: "Este e-mail já está cadastrado" });
});

test("broken or oversized JSON bodies are client errors, not server errors", () => {
  const broken = Object.assign(new SyntaxError("Unexpected token"), { type: "entity.parse.failed" });
  assert.deepEqual(handle(broken).res.body, { message: MESSAGES.INVALID_JSON });
  assert.equal(handle(broken).res.statusCode, 400);

  const large = Object.assign(new Error("request entity too large"), { type: "entity.too.large" });
  assert.equal(handle(large).res.statusCode, 413);
});

test("database errors get a fitting status and never show their own message", () => {
  const cast = new mongoose.Error.CastError("ObjectId", "abc", "_id");
  assert.equal(handle(cast).res.statusCode, 400);
  assert.deepEqual(handle(cast).res.body, { message: MESSAGES.INVALID_ID });

  const invalid = new mongoose.Error.ValidationError();
  assert.equal(handle(invalid).res.statusCode, 400);
  assert.deepEqual(handle(invalid).res.body, { message: MESSAGES.BAD_REQUEST });

  const duplicate = Object.assign(new Error('E11000 duplicate key error dup key: { email: "a@b.com" }'), { code: 11000 });
  assert.equal(handle(duplicate).res.statusCode, 409);
  assert.deepEqual(handle(duplicate).res.body, { message: MESSAGES.CONFLICT });
});

test("any other error is a 500 with a generic message", () => {
  const { res } = handle(new Error("connect ECONNREFUSED 127.0.0.1:27017"));
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: MESSAGES.SERVER_ERROR });
});

test("an error after the response started goes to Express's own handler", () => {
  const err = new Error("stream broke");
  const { res, passedOn } = handle(err, { headersSent: true });
  assert.equal(passedOn, err);
  assert.equal(res.statusCode, null);
});
