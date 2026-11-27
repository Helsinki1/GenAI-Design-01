import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("meme refresh preserves votes, generated captions, uploads and administrator edits on rerun", () => {
  const bin = process.env.PG_BINDIR || execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim();
  const directory = mkdtempSync(join(tmpdir(), "meme-gallery-"));
  const data = join(directory, "data");
  let started = false;
  const sql = (input) => execFileSync(join(bin, "psql"), [
    "-XAt", "-h", directory, "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1",
  ], { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
  const migration = read("supabase/migrations/0012_classic_meme_gallery.sql");
  try {
    execFileSync(join(bin, "initdb"), ["-D", data, "-U", "postgres", "-A", "trust", "--no-locale"], { stdio: "pipe" });
    execFileSync(join(bin, "pg_ctl"), ["-D", data, "-l", join(directory, "postgres.log"),
      "-o", `-k ${directory} -c listen_addresses=''`, "-w", "start"], { stdio: "pipe" });
    started = true;
    sql(`create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      insert into auth.users values ('10000000-0000-4000-8000-000000000001');
      ${read("supabase/migrations/0001_captions_schema_and_seed.sql")}
      ${read("supabase/migrations/0004_caption_rating.sql")}
      alter table public.images add column created_by uuid references auth.users(id);
      insert into public.images(id,url,created_by) values
        ('00000000-0000-4000-8000-000000000099','https://picsum.photos/seed/my-upload/800/600','10000000-0000-4000-8000-000000000001');
      insert into public.captions(id,image_id,content,model,created_by) values
        ('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','Existing model output','test-model','10000000-0000-4000-8000-000000000001');
      insert into public.caption_votes(caption_id,user_id,vote_value) values
        ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',1);
      -- Protect an owned seed and a seed whose image an administrator replaced.
      update public.images set created_by='10000000-0000-4000-8000-000000000001' where id='00000000-0000-4000-8000-000000000011';
      update public.images set url='https://example.test/replacement.jpg' where id='00000000-0000-4000-8000-000000000012';
    `);
    const history = () => sql(`select jsonb_build_object(
      'captions',(select jsonb_agg(to_jsonb(c) order by id) from public.captions c where id::text not like '20000000-%'),
      'votes',(select jsonb_agg(to_jsonb(v) order by id) from public.caption_votes v),
      'images',(select jsonb_agg(to_jsonb(i)-'is_archived' order by id) from public.images i where id < '00000000-0000-4000-8000-000000000200'));`);
    const before = history();
    sql(migration);
    assert.equal(history(), before, "Existing image identity, captions and votes must be unchanged");
    assert.equal(sql("select count(*) from public.images where is_archived"), "10");
    assert.equal(sql("select count(*) from public.images where not is_archived"), "15");
    assert.equal(sql("select count(*) from public.captions where id::text like '20000000-%' and model is null"), "24");
    assert.equal(sql(`select count(*) from public.images i where not is_archived and i.id > '00000000-0000-4000-8000-000000000200'
      and (select count(*) from public.captions c where c.image_id=i.id)=2`), "12");
    sql("update public.captions set content='Administrator edit' where id='20000000-0000-4000-8000-000000002011'");
    sql(migration);
    assert.equal(history(), before);
    assert.equal(sql("select count(*) from public.images"), "25");
    assert.equal(sql("select count(*) from public.captions"), "55");
    assert.equal(sql("select content from public.captions where id='20000000-0000-4000-8000-000000002011'"), "Administrator edit");
  } finally {
    if (started) execFileSync(join(bin, "pg_ctl"), ["-D", data, "-m", "immediate", "-w", "stop"], { stdio: "pipe" });
    rmSync(directory, { recursive: true, force: true });
  }
});
