import assert from "node:assert/strict";
import test from "node:test";
import { AiService } from "./ai.service.js";

const auditResult = {
  score: 82,
  critical: ["Missing description"],
  warnings: ["Add alt text"],
  passed: ["Title is present"],
  suggestions: ["Add canonical metadata"],
};

const providerResponse = (content) => ({
  status: 200,
  headers: { "x-request-id": "provider-request-123" },
  data: {
    choices: [{ message: { content }, finish_reason: "stop" }],
    usage: { prompt_tokens: 120, completion_tokens: 55 },
  },
});

const createLogger = () => {
  const entries = [];
  return {
    entries,
    info: (message, metadata) => entries.push({ level: "info", message, metadata }),
    warn: (message, metadata) => entries.push({ level: "warn", message, metadata }),
    error: (message, metadata) => entries.push({ level: "error", message, metadata }),
  };
};

test("SEO audit returns a validated result and bounds the provider request", async () => {
  const logger = createLogger();
  const calls = [];
  const service = new AiService({
    auditLogger: logger,
    httpClient: {
      post: async (...args) => {
        calls.push(args);
        return providerResponse(JSON.stringify(auditResult));
      },
    },
  });

  const result = await service.auditSeo("<html><title>Example</title></html>", {
    requestId: "audit-request-1",
  });

  assert.deepEqual(result, auditResult);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(calls[0][1].model, "deepseek/deepseek-chat");
  assert.equal(calls[0][1].max_tokens, 1_200);
  assert.equal(calls[0][2].timeout, 25_000);
  assert.doesNotMatch(JSON.stringify(logger.entries), /<html>/);
});

test("SEO audit preserves the final provider exception after bounded retries", async () => {
  const logger = createLogger();
  const firstError = Object.assign(new Error("upstream unavailable"), {
    response: { status: 503, headers: {}, data: { error: { code: "overloaded" } } },
  });
  const finalError = Object.assign(new Error("upstream unavailable"), {
    response: { status: 503, headers: { "x-request-id": "provider-503" }, data: {} },
  });
  let calls = 0;
  const service = new AiService({
    auditLogger: logger,
    httpClient: {
      post: async () => {
        calls += 1;
        throw calls === 1 ? firstError : finalError;
      },
    },
  });

  await assert.rejects(service.auditSeo("<html></html>"), (error) => {
    assert.equal(error.statusCode, 502);
    assert.equal(error.cause, finalError);
    return true;
  });
  assert.equal(calls, 2);
  assert.equal(logger.entries.filter(({ message }) => message === "AI provider request failed").length, 2);
});

test("provider authentication failures return a diagnostic gateway error without retrying", async () => {
  const providerError = Object.assign(new Error("unauthorized"), {
    response: {
      status: 401,
      headers: { "x-request-id": "provider-auth-1" },
      data: { error: { code: "invalid_api_key" } },
    },
  });
  let calls = 0;
  const service = new AiService({
    auditLogger: createLogger(),
    httpClient: {
      post: async () => {
        calls += 1;
        throw providerError;
      },
    },
  });

  await assert.rejects(service.auditSeo("<html></html>"), (error) => {
    assert.equal(error.statusCode, 502);
    assert.match(error.message, /OPENROUTER_API_KEY/);
    assert.equal(error.cause, providerError);
    return true;
  });
  assert.equal(calls, 1);
});

test("provider timeouts return 504 and retain the original exception", async () => {
  const timeoutError = Object.assign(new Error("request timed out"), {
    code: "ECONNABORTED",
  });
  let calls = 0;
  const service = new AiService({
    auditLogger: createLogger(),
    httpClient: {
      post: async () => {
        calls += 1;
        throw timeoutError;
      },
    },
  });

  await assert.rejects(service.auditSeo("<html></html>"), (error) => {
    assert.equal(error.statusCode, 504);
    assert.equal(error.cause, timeoutError);
    return true;
  });
  assert.equal(calls, 1);
});

test("oversized website source is rejected before contacting the provider", async () => {
  let calls = 0;
  const service = new AiService({
    auditLogger: createLogger(),
    httpClient: {
      post: async () => {
        calls += 1;
        return providerResponse(JSON.stringify(auditResult));
      },
    },
  });

  await assert.rejects(service.auditSeo("x".repeat(100_001)), (error) => {
    assert.equal(error.statusCode, 413);
    return true;
  });
  assert.equal(calls, 0);
});

test("malformed provider JSON produces a 502 while preserving its parse cause", async () => {
  const service = new AiService({
    auditLogger: createLogger(),
    httpClient: {
      post: async () => providerResponse('{"score":'),
    },
  });

  await assert.rejects(service.auditSeo("<html></html>"), (error) => {
    assert.equal(error.statusCode, 502);
    assert.ok(error.cause instanceof SyntaxError);
    return true;
  });
});
