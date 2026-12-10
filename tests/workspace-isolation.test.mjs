import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("workspace migration isolates accounts and rejects stale revisions", async () => {
  const db = new PGlite();
  const alice = "11111111-1111-1111-1111-111111111111";
  const bob = "22222222-2222-2222-2222-222222222222";
  const document = JSON.stringify({ links: [], collections: [{ id: "unsorted" }] });
  const table = "public.klip_workspaces";
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
    `);
    await db.query("insert into auth.users (id) values ($1), ($2)", [alice, bob]);
    await db.exec(await readFile(new URL("../supabase/migrations/202612100001_create_workspaces.sql", import.meta.url), "utf8"));

    await db.exec("set role anon");
    await assert.rejects(db.query(`select * from ${table}`), { code: "42501" });
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [alice]);
    await assert.rejects(db.query(`insert into ${table} (user_id, document) values ($1, $2)`, [bob, document]), { code: "42501" });
    await db.query(`insert into ${table} (user_id, document) values ($1, $2)`, [alice, document]);
    await assert.rejects(db.query(`update ${table} set revision = 3 where user_id = $1`, [alice]), /Invalid workspace revision/);
    await assert.rejects(db.query(`update ${table} set revision = 2, document = '{}' where user_id = $1`, [alice]), { code: "23514" });
    assert.equal((await db.query(`update ${table} set revision = 2 where user_id = $1 and revision = 1 returning revision`, [alice])).rows[0].revision, 2);
    assert.deepEqual((await db.query(`update ${table} set revision = 2 where user_id = $1 and revision = 1 returning revision`, [alice])).rows, []);

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [bob]);
    assert.deepEqual((await db.query(`select * from ${table}`)).rows, []);
    assert.deepEqual((await db.query(`update ${table} set revision = 3 where user_id = $1 returning revision`, [alice])).rows, []);
    await db.query(`insert into ${table} (user_id, document) values ($1, $2)`, [bob, document]);
    assert.deepEqual((await db.query(`select user_id from ${table}`)).rows, [{ user_id: bob }]);
  } finally {
    await db.close();
  }
});
