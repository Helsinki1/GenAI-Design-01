import { fileURLToPath } from "node:url";
import { startFixture } from "../../tests/admin-fixture.mjs";

const fixture = await startFixture({
  appDirectory: fileURLToPath(new URL("../", import.meta.url)),
  cookieName: "sb-admin-localhost-auth-token",
});
fixture.sql(`
  insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000003','review-fixture@example.invalid');
  insert into public.caption_votes(caption_id,user_id,vote_value)
  values ('20000000-0000-4000-8000-000000002011','10000000-0000-4000-8000-000000000001',1),
    ('20000000-0000-4000-8000-000000002011','10000000-0000-4000-8000-000000000002',-1),
    ('20000000-0000-4000-8000-000000002011','10000000-0000-4000-8000-000000000003',-1);
  update public.images set url='https://i.imgflip.com/30b1gx.jpg' where id='00000000-0000-4000-8000-000000000201';
`);
console.log(`Admin sign-in: ${fixture.url}/sign-in`);
console.log(`Member sign-in: ${fixture.url}/sign-in?role=member`);
fixture.startNext();
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, async () => {
  await fixture.close();
  process.exit();
});
