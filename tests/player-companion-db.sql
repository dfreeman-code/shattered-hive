\set ON_ERROR_STOP on
-- Disposable PostgreSQL fixture; never connect this test to the real campaign.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;
CREATE TABLE public.shattered_hive_cloud_saves(owner_id uuid PRIMARY KEY REFERENCES auth.users(id),
 revision bigint NOT NULL, payload jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.shattered_hive_cloud_saves ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.shattered_hive_cloud_saves TO authenticated;
CREATE POLICY own_save ON public.shattered_hive_cloud_saves FOR SELECT TO authenticated USING(auth.uid()=owner_id);
INSERT INTO auth.users VALUES('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
INSERT INTO public.shattered_hive_cloud_saves(owner_id,revision,payload) VALUES
('00000000-0000-0000-0000-000000000001',1,'{
  "campaign":{"dmNotes":"DM_SECRET"},"npcs":[{"secret":"NPC_SECRET"}],"maps":{"secret":"MAP_SECRET"},
  "pcs":[{"id":"hero-1","name":"QA Hero One","player":"PRIVATE_CHILD_NAME","level":1,"class":"Wizard","species":"Spiderkin","background":"Sage","secret":"PC_SECRET"},{"id":"hero-2","name":"QA Hero Two","level":2}],
  "sheets":{"hero-1":{"scores":{"STR":8,"DEX":12,"CON":14,"INT":17,"WIS":10,"CHA":10,"secret":"NESTED_SECRET"},"skills":["Arcana","NESTED_SECRET"],"saves":["INT","WIS"],"expertise":["Arcana"],"currentHp":8,"maxHp":8,"ac":11,"speed":30,"initiativeBonus":0,"passiveBonus":0,"spellSlots":{"1":2,"secret":"NESTED_SECRET"},"spellAbility":"INT","notes":"SHEET_SECRET","attacks":"QA staff","features":{"bad":"NESTED_SECRET"},"inventory":"QA inventory"},"hero-2":{"notes":"OTHER_SECRET","currentHp":15}},
  "evergardenCommerce":{"version":1,"purses":[{"id":"hero-1","seeds":132,"items":[{"id":"potion","qty":2,"notes":"ITEM_SECRET"}]},{"id":"hero-2","seeds":999,"items":[]}],"stock":[{"secret":"STOCK_SECRET"}],"log":[{"secret":"LOG_SECRET"}]},
  "combat":{"active":true,"name":"ENCOUNTER_SECRET","participants":[{"pcId":"hero-1","hp":3,"maxHp":8,"ac":12,"notes":"COMBAT_SECRET"},{"pcId":"hero-2","hp":9},{"name":"ENEMY_SECRET","hp":31}]}}'),
('00000000-0000-0000-0000-000000000002',1,'{"pcs":[{"id":"hero-1","name":"Other Owner","level":1}],"sheets":{"hero-1":{"currentHp":9}}}');
\ir ../database/player-companion.sql
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
SELECT public.shattered_hive_player_link_create('hero-1',encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex'));
SELECT public.shattered_hive_player_link_create('hero-2',encode(sha256(convert_to(repeat('b',64),'UTF8')),'hex'));
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.shattered_hive_player_links)=2;
  BEGIN PERFORM public.shattered_hive_player_link_create('missing',repeat('0',64)); RAISE EXCEPTION 'Unexpected issuance'; EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM='Confirm the character sheet in cloud sync first'; END;
  ASSERT NOT has_function_privilege(current_user,'public.shattered_hive_player_sheet(text)','execute');
END $$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
DO $$ BEGIN ASSERT (SELECT count(*) FROM public.shattered_hive_player_links)=0; END $$;
SELECT public.shattered_hive_player_link_create('hero-1',encode(sha256(convert_to(repeat('c',64),'UTF8')),'hex'));
DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.shattered_hive_player_links)=1;
  UPDATE public.shattered_hive_player_links SET token_hash=repeat('e',64) WHERE owner_id='00000000-0000-0000-0000-000000000001';
  ASSERT NOT FOUND;
  DELETE FROM public.shattered_hive_player_links WHERE owner_id='00000000-0000-0000-0000-000000000001';
  ASSERT NOT FOUND;
  BEGIN UPDATE public.shattered_hive_player_links SET owner_id='00000000-0000-0000-0000-000000000001'; RAISE EXCEPTION 'Unexpected owner transfer'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE anon;
SELECT set_config('request.jwt.claim.sub','',false);
DO $$ DECLARE s jsonb; BEGIN
  ASSERT NOT has_table_privilege(current_user,'public.shattered_hive_cloud_saves','select');
  ASSERT NOT has_table_privilege(current_user,'public.shattered_hive_player_links','select');
  ASSERT NOT has_table_privilege(current_user,'public.shattered_hive_player_links','insert');
  ASSERT NOT has_function_privilege(current_user,'public.shattered_hive_player_link_create(text,text)','execute');
  s:=public.shattered_hive_player_sheet(repeat('a',64));
  ASSERT s->'hero'->>'name'='QA Hero One';
  ASSERT s->'sheet'->>'hp'='8' AND s->'combat'->>'hp'='3';
  ASSERT s->'purse'->>'seeds'='132' AND s->'purse'->'items'->0->>'qty'='2';
  ASSERT s->'sheet'->'skills'='["Arcana"]'::jsonb AND s->'sheet'->'features'='null'::jsonb;
  ASSERT s::text NOT LIKE '%SECRET%' AND s::text NOT LIKE '%PRIVATE_CHILD_NAME%' AND s::text NOT LIKE '%QA Hero Two%' AND s::text NOT LIKE '%Other Owner%';
  ASSERT NOT (s ? 'owner_id' OR s ? 'payload' OR s ? 'pc_id' OR s ? 'token_hash');
  ASSERT public.shattered_hive_player_sheet(repeat('b',64))->'hero'->>'name'='QA Hero Two';
  ASSERT public.shattered_hive_player_sheet(repeat('c',64))->'hero'->>'name'='Other Owner';
  ASSERT public.shattered_hive_player_sheet(repeat('d',64)) IS NULL;
  ASSERT public.shattered_hive_player_sheet('bad') IS NULL;
  RAISE NOTICE 'PASS per-token, per-owner isolation, whitelist, RLS, combat and purse';
END $$;
RESET ROLE;
UPDATE public.shattered_hive_cloud_saves SET revision=2,
  payload=jsonb_set(jsonb_set(payload,'{sheets,hero-1,currentHp}','6'),'{evergardenCommerce,purses,0,seeds}','201'),
  updated_at=now() WHERE owner_id='00000000-0000-0000-0000-000000000001';
SET ROLE anon;
DO $$ DECLARE s jsonb; BEGIN
  s:=public.shattered_hive_player_sheet(repeat('a',64)); ASSERT s->>'revision'='2' AND s->'sheet'->>'hp'='6' AND s->'purse'->>'seeds'='201';
  RAISE NOTICE 'PASS same link reads latest confirmed cloud revision without copying the campaign';
END $$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
SELECT public.shattered_hive_player_link_create('hero-1',encode(sha256(convert_to(repeat('f',64),'UTF8')),'hex'));
DELETE FROM public.shattered_hive_player_links WHERE pc_id='hero-2';
RESET ROLE;
SET ROLE anon;
SELECT set_config('request.jwt.claim.sub','',false);
DO $$ BEGIN
  ASSERT public.shattered_hive_player_sheet(repeat('a',64)) IS NULL;
  ASSERT public.shattered_hive_player_sheet(repeat('b',64)) IS NULL;
  ASSERT public.shattered_hive_player_sheet(repeat('f',64))->'hero'->>'name'='QA Hero One';
  ASSERT public.shattered_hive_player_sheet(repeat('c',64))->'hero'->>'name'='Other Owner';
END $$;
RESET ROLE;
UPDATE public.shattered_hive_player_links SET created_at=now()-interval '2 days',expires_at=now()-interval '1 day' WHERE pc_id='hero-1' AND owner_id='00000000-0000-0000-0000-000000000001';
SET ROLE anon;
DO $$ BEGIN ASSERT public.shattered_hive_player_sheet(repeat('f',64)) IS NULL; RAISE NOTICE 'PASS rotation, revocation, expiry'; END $$;
RESET ROLE;
UPDATE public.shattered_hive_cloud_saves SET payload=jsonb_set(payload,'{pcs,0,status}','"Retired"') WHERE owner_id='00000000-0000-0000-0000-000000000002';
SET ROLE anon;
DO $$ BEGIN ASSERT public.shattered_hive_player_sheet(repeat('c',64)) IS NULL; RAISE NOTICE 'PASS retired/unavailable hero stops resolving'; END $$;
RESET ROLE;
