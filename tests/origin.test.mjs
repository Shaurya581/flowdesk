import assert from "node:assert/strict";
import test from "node:test";
import { sameOrigin } from "../lib/origin.ts";

const check = (headers) => sameOrigin(new Headers(headers));
test("accepts changes from the host that served the page", () => {
  for (const host of ["localhost:3000", "127.0.0.1:3000", "192.168.1.20:3000"])
    assert.ok(check({ host, origin: "http://" + host }));
  assert.ok(
    check({
      host: "internal:8080",
      "x-forwarded-host": "flowdesk.example",
      origin: "https://flowdesk.example",
    }),
  );
  assert.ok(check({ host: "localhost:3000" }));
});
test("rejects changes from other sites, ports and opaque origins", () => {
  for (const origin of [
    "https://evil.example",
    "http://localhost:4000",
    "https://localhost:3000.evil.example",
    "null",
  ])
    assert.equal(check({ host: "localhost:3000", origin }), false);
});
