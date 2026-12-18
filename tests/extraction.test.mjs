import assert from "node:assert/strict";
import test from "node:test";
import { extractDraft, failureReason } from "../lib/extract.ts";

const config = {
  base: "https://provider.invalid/v1",
  model: "test-model",
  key: "test-key",
};
const fields = {
  title: "Replace laptop",
  description: "Replace the broken development laptop.",
  priority: "Medium",
  category: "IT Equipment",
};
test("extracts editable fields through the configured provider", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, config.base + "/chat/completions");
    const sent = JSON.parse(options.body);
    assert.equal(sent.model, config.model);
    assert.ok(sent.max_completion_tokens > 0);
    assert.equal("max_tokens" in sent, false);
    return Response.json({
      choices: [{ message: { content: JSON.stringify(fields) } }],
    });
  });
  assert.deepEqual(await extractDraft(config, fields.description), fields);
});
test("rejects provider errors, malformed JSON and out-of-contract fields", async (t) => {
  const responses = [
    new Response("", { status: 503 }),
    Response.json({ choices: [{ message: { content: "not structured" } }] }),
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({ ...fields, status: "Approved" }),
          },
        },
      ],
    }),
  ];
  t.mock.method(globalThis, "fetch", async () => responses.shift());
  for (let i = 0; i < 3; i++)
    await assert.rejects(extractDraft(config, "Request details"));
});
test("failure logs name the cause without quoting content", async (t) => {
  const secret = "confidential salary details";
  const reply = (content) =>
    Response.json({ choices: [{ message: { content } }] });
  const cases = [
    [new Response(secret, { status: 401 }), "Provider returned HTTP 401"],
    [reply(secret), "Response was not valid JSON"],
    [
      reply(JSON.stringify({ ...fields, [secret]: secret })),
      "Response did not match the contract",
    ],
  ];
  t.mock.method(globalThis, "fetch", async () => cases[0][0]);
  while (cases.length) {
    await assert.rejects(extractDraft(config, secret), (cause) => {
      assert.equal(failureReason(cause), cases[0][1]);
      return true;
    });
    cases.shift();
  }
});
