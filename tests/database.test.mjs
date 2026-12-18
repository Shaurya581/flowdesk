import assert from "node:assert/strict";
import { execFile, spawnSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import { promisify } from "node:util";

const binary = (name) =>
  process.env.PGBIN ? join(process.env.PGBIN, name) : name;
const installed = spawnSync(binary("initdb"), ["--version"]).status === 0;
const owner = "00000000-0000-4000-8000-000000000001";
const colleague = "00000000-0000-4000-8000-000000000002";
const reviewer = "00000000-0000-4000-8000-000000000003";
const otherReviewer = "00000000-0000-4000-8000-000000000004";
const draft =
  "public.save_draft(null, 'Test draft', 'Equipment for the office', 'IT Equipment', 'Medium')";
const transition = (id, action, comment = "null") =>
  `public.transition_request('${id}', '${action}', ${comment})`;
const asUser = (id) =>
  `set role authenticated; set request.jwt.claim.sub = '${id}';`;

test(
  "PostgreSQL migration, workflow transactions and authenticated RLS",
  {
    skip: installed
      ? false
      : "Install PostgreSQL server binaries or set PGBIN to run database integration tests.",
  },
  async (t) => {
    const directory = mkdtempSync(join(tmpdir(), "flowdesk-"));
    const cluster = join(directory, "db");
    // A Unix socket in this private directory isolates parallel runs. TCP stays disabled.
    const connection = [
      "-X",
      "-qAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-v",
      "VERBOSITY=verbose",
      "-h",
      directory,
      "-p",
      "55432",
      "-U",
      "postgres",
      "-d",
      "postgres",
    ];
    function run(name, args, input) {
      const result = spawnSync(binary(name), args, {
        input,
        encoding: "utf8",
        timeout: 15000,
      });
      if (result.status !== 0)
        throw new Error(
          result.stderr || result.error?.message || result.stdout,
        );
      return result.stdout.trim();
    }
    const sql = (command) => run("psql", connection, command);
    const query = (id, command) => sql(`${asUser(id)} ${command}`);
    const rejection = (id, command, code) =>
      assert.throws(() => query(id, command), new RegExp(code));
    const migration = readFileSync(
      new URL(
        "../supabase/migrations/20261218000100_flowdesk.sql",
        import.meta.url,
      ),
      "utf8",
    );
    let started = false;
    t.after(() => {
      if (started)
        run("pg_ctl", ["-D", cluster, "-m", "immediate", "-w", "stop"]);
      rmSync(directory, { recursive: true, force: true });
    });
    run("initdb", [
      "-A",
      "trust",
      "-U",
      "postgres",
      "-D",
      cluster,
      "--no-locale",
      "--encoding=UTF8",
    ]);
    run("pg_ctl", [
      "-D",
      cluster,
      "-l",
      join(directory, "server.log"),
      "-w",
      "-o",
      `-k '${directory}' -p 55432 -c listen_addresses='' `,
      "start",
    ]);
    started = true;
    sql(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb, email text);
    create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${owner}', '{"role":"Reviewer","display_name":"Avery"}', 'avery@example.test');
  `);
    sql(migration);
    sql(`insert into auth.users values
    ('${colleague}', '{"role":"Reviewer"}', 'colleague@example.test'),
    ('${reviewer}', '{}', 'reviewer@example.test'), ('${otherReviewer}', '{}', 'other@example.test');
    update public.profiles set role = 'Reviewer' where id in ('${reviewer}', '${otherReviewer}');`);

    await t.test(
      "registration, profile backfill, roles and direct-write restrictions",
      () => {
        assert.equal(
          query(owner, "select role || '/' || display_name from profiles"),
          "Creator/Avery",
        );
        assert.equal(
          query(colleague, "select role || '/' || display_name from profiles"),
          "Creator/colleague",
        );
        assert.equal(query(reviewer, "select role from profiles"), "Reviewer");
        rejection(owner, "update profiles set role = 'Reviewer'", "42501");
        rejection(owner, "update requests set status = 'Approved'", "42501");
        rejection(reviewer, "insert into reviews default values", "42501");
        assert.throws(
          () => sql(`set role anon; select id from ${draft}`),
          /42501/,
        );
        assert.throws(
          () => sql(`set role authenticated; select id from ${draft}`),
          /PT401/,
        );
        rejection(reviewer, `select id from ${draft}`, "PT403");
        rejection(
          owner,
          `select id from ${draft.replace("'Test draft'", "E'  \\t\\n  '")}`,
          "PT422",
        );
        rejection(
          owner,
          `select id from ${draft.replace("'IT Equipment'", "'Invalid'")}`,
          "PT422",
        );
      },
    );

    await t.test(
      "concurrent extraction calls enforce an hourly limit for each Creator",
      async () => {
        const claims = await Promise.all(
          Array.from({ length: 14 }, () =>
            promisify(execFile)(binary("psql"), [
              ...connection,
              "-c",
              asUser(owner) + "select public.claim_extraction()",
            ]),
          ),
        );
        assert.equal(
          claims.filter((claim) => claim.stdout.trim() === "t").length,
          10,
        );
        assert.equal(query(colleague, "select public.claim_extraction()"), "t");
        rejection(reviewer, "select public.claim_extraction()", "PT403");
        rejection(
          owner,
          "update flowdesk_private.extraction_usage set calls = 1",
          "42501",
        );
        sql(
          `update flowdesk_private.extraction_usage set hour_number = hour_number - 1 where user_id = '${owner}'`,
        );
        assert.equal(query(owner, "select public.claim_extraction()"), "t");
        assert.equal(
          sql(
            `select calls from flowdesk_private.extraction_usage where user_id = '${owner}'`,
          ),
          "1",
        );
      },
    );

    await t.test(
      "draft editing, submission, approval, history and identity boundaries",
      () => {
        const id = query(owner, `select id from ${draft}`);
        const edit = `select title from ${draft.replace("null", `'${id}'`).replace("Test draft", "Revised draft")}`;
        assert.equal(query(owner, edit), "Revised draft");
        rejection(colleague, edit, "PT404");
        assert.equal(
          query(reviewer, `select id from requests where id = '${id}'`),
          "",
        );
        rejection(
          colleague,
          `select * from ${transition(id, "submit")}`,
          "PT404",
        );
        rejection(
          reviewer,
          `select * from ${transition(id, "submit")}`,
          "PT403",
        );
        rejection(owner, `select * from ${transition(id, "approve")}`, "PT403");
        assert.equal(
          query(owner, `select status from ${transition(id, "submit")}`),
          "Submitted",
        );
        rejection(owner, edit, "PT409");
        const submitted = query(
          otherReviewer,
          `select submitted_at from requests where id = '${id}'`,
        );
        assert.ok(submitted);
        assert.equal(
          query(
            reviewer,
            `select status from ${transition(id, "approve", "'Reviewed'")}`,
          ),
          "Approved",
        );
        assert.equal(
          query(owner, `select submitted_at from requests where id = '${id}'`),
          submitted,
        );
        for (const account of [owner, reviewer]) {
          assert.equal(
            query(
              account,
              `select decision || '/' || comment from reviews where request_id = '${id}'`,
            ),
            "Approved/Reviewed",
          );
          assert.equal(
            query(
              account,
              `select creator_name from requests where id = '${id}'`,
            ),
            "Avery",
          );
        }
        for (const account of [colleague, otherReviewer]) {
          assert.equal(
            query(account, `select id from requests where id = '${id}'`),
            "",
          );
          assert.equal(
            query(account, `select id from reviews where request_id = '${id}'`),
            "",
          );
        }
        rejection(owner, `select id from ${transition(id, "cancel")}`, "PT409");
        rejection(
          reviewer,
          `select id from ${transition(id, "reject")}`,
          "PT409",
        );
      },
    );

    await t.test("cancellations and rejection are terminal", () => {
      for (const path of [
        ["cancel"],
        ["submit", "cancel"],
        ["submit", "reject"],
      ]) {
        const id = query(owner, `select id from ${draft}`);
        for (const action of path)
          query(
            action === "reject" ? reviewer : owner,
            `select id from ${transition(id, action)}`,
          );
        assert.equal(
          query(owner, `select status from requests where id = '${id}'`),
          path.at(-1) === "reject" ? "Rejected" : "Cancelled",
        );
        rejection(owner, `select id from ${transition(id, "submit")}`, "PT409");
      }
    });

    await t.test("failed review insert rolls back status update", () => {
      const id = query(owner, `select id from ${draft}`);
      query(owner, `select id from ${transition(id, "submit")}`);
      sql(
        "alter table reviews add constraint simulate_write_failure check (comment <> 'fail')",
      );
      rejection(
        reviewer,
        `select id from ${transition(id, "approve", "'fail'")}`,
        "23514",
      );
      assert.equal(
        query(owner, `select status from requests where id = '${id}'`),
        "Submitted",
      );
      assert.equal(
        query(owner, `select id from reviews where request_id = '${id}'`),
        "",
      );
      sql("alter table reviews drop constraint simulate_write_failure");
    });

    await t.test(
      "overlapping decisions and cancellations recheck status after the row lock",
      async () => {
        for (const [account, action] of [
          [otherReviewer, "reject"],
          [owner, "cancel"],
        ]) {
          const id = query(owner, `select id from ${draft}`);
          query(owner, `select id from ${transition(id, "submit")}`);
          const winner = spawn(binary("psql"), connection, {
            stdio: ["pipe", "pipe", "pipe"],
          });
          const done = new Promise((resolve) => winner.once("close", resolve));
          try {
            const ready = new Promise((resolve, reject) => {
              winner.stdout.once("data", resolve);
              winner.once("exit", (code) =>
                reject(new Error("Writer exited with " + code)),
              );
            });
            winner.stdin.write(
              `${asUser(reviewer)} begin; select status from ${transition(id, "approve")};\n`,
            );
            assert.match(String(await ready), /Approved/);
            const loser = spawn(binary("psql"), connection);
            let error = "";
            loser.stderr.on("data", (chunk) => {
              error += chunk;
            });
            const finished = new Promise((resolve) =>
              loser.once("close", resolve),
            );
            loser.stdin.end(
              `set application_name = 'flowdesk_contender'; ${asUser(account)} select status from ${transition(id, action)};`,
            );
            const deadline = Date.now() + 5000;
            while (
              sql(
                "select count(*) from pg_stat_activity where application_name = 'flowdesk_contender' and wait_event_type = 'Lock'",
              ) === "0"
            ) {
              assert.ok(
                Date.now() < deadline,
                "Contending transaction should wait for the row lock",
              );
              await delay(20);
            }
            winner.stdin.end("commit;\n");
            assert.equal(await done, 0);
            assert.notEqual(await finished, 0);
            assert.match(error, /PT409/);
            assert.equal(
              query(
                owner,
                `select count(*) from reviews where request_id = '${id}'`,
              ),
              "1",
            );
          } finally {
            winner.kill();
            await done;
          }
        }
      },
    );
  },
);
