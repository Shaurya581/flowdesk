import test from "node:test";
import assert from "node:assert/strict";
import {
  actions,
  statuses,
  draftSchema,
  validateStatusTransition,
} from "../lib/domain.ts";

test("only the five authorized transitions pass", () => {
  for (const role of ["Creator", "Reviewer"])
    for (const owner of [true, false])
      for (const status of statuses)
        for (const action of actions) {
          const legal =
            role === "Reviewer"
              ? ["Submitted:approve", "Submitted:reject"]
              : owner
                ? ["Draft:submit", "Draft:cancel", "Submitted:cancel"]
                : [];
          assert.equal(
            validateStatusTransition(role, owner, status, action),
            legal.includes(status + ":" + action),
          );
        }
});
test("draft validation rejects invalid or privileged fields", () => {
  const draft = {
    title: "New workstation",
    description: "Replace a retired workstation.",
    category: "IT Equipment",
    priority: "Medium",
  };
  assert.ok(draftSchema.safeParse(draft).success);
  for (const change of [
    { title: "  " },
    { description: "brief" },
    { category: "Undefined" },
    { status: "Approved" },
    { created_by: "forged" },
  ])
    assert.equal(draftSchema.safeParse({ ...draft, ...change }).success, false);
});
