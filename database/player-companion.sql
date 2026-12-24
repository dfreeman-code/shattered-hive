-- Evergarden player companion: explicitly reviewed, additive installation only.
-- Do not apply to production before approval. Never changes/rewrites a campaign save.
BEGIN;
CREATE SCHEMA sh_player_private;
REVOKE ALL ON SCHEMA sh_player_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA sh_player_private TO anon;
CREATE TABLE public.shattered_hive_player_links (
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pc_id text NOT NULL CHECK (length(pc_id) BETWEEN 1 AND 160),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '90 days'),
  PRIMARY KEY (owner_id, pc_id),
  CHECK (expires_at > created_at AND expires_at <= created_at + interval '90 days')
);
ALTER TABLE public.shattered_hive_player_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shattered_hive_player_links FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shattered_hive_player_links TO authenticated;
CREATE POLICY player_links_select ON public.shattered_hive_player_links FOR SELECT TO authenticated
  USING ((select auth.uid()) = owner_id);
CREATE POLICY player_links_insert ON public.shattered_hive_player_links FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY player_links_update ON public.shattered_hive_player_links FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY player_links_delete ON public.shattered_hive_player_links FOR DELETE TO authenticated
  USING ((select auth.uid()) = owner_id);

-- Owner-only issuance checks the confirmed cloud save. No browser draft is uploaded.
CREATE FUNCTION public.shattered_hive_player_link_create(p_pc_id text, p_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE owner uuid := auth.uid(); doc jsonb; hero_count integer; result jsonb;
BEGIN
  IF owner IS NULL OR p_pc_id IS NULL OR length(p_pc_id) NOT BETWEEN 1 AND 160
    OR p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid link request';
  END IF;
  SELECT payload INTO doc FROM public.shattered_hive_cloud_saves WHERE owner_id = owner;
  IF doc IS NULL OR jsonb_typeof(doc->'pcs') IS DISTINCT FROM 'array'
    OR jsonb_typeof(doc->'sheets'->p_pc_id) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Confirm the character sheet in cloud sync first';
  END IF;
  SELECT count(*) INTO hero_count FROM pg_catalog.jsonb_array_elements(doc->'pcs') p
    WHERE jsonb_typeof(p->'id') = 'string' AND p->>'id' = p_pc_id;
  IF hero_count <> 1 OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(doc->'pcs') p
    WHERE p->>'id'=p_pc_id AND coalesce(p->>'status','') NOT IN ('Retired','Deceased','Away')
  ) THEN RAISE EXCEPTION 'Character is unavailable or ambiguous in the confirmed save'; END IF;
  INSERT INTO public.shattered_hive_player_links(owner_id,pc_id,token_hash,created_at,expires_at)
    VALUES(owner,p_pc_id,p_token_hash,now(),now()+interval '90 days')
    ON CONFLICT(owner_id,pc_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,
      created_at=EXCLUDED.created_at,expires_at=EXCLUDED.expires_at
    RETURNING jsonb_build_object('expiresAt',expires_at) INTO result;
  RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.shattered_hive_player_link_create(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shattered_hive_player_link_create(text,text) TO authenticated;

-- Typed, bounded whitelist helpers. Never serialize arbitrary JSON objects as text.
CREATE FUNCTION sh_player_private.txt(j jsonb,k text,n integer DEFAULT 16000)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  SELECT CASE WHEN jsonb_typeof(j->k)='string' THEN left(j->>k,n) END
$$;
CREATE FUNCTION sh_player_private.num(j jsonb,k text,lo numeric DEFAULT -10000000,hi numeric DEFAULT 10000000)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  SELECT CASE WHEN jsonb_typeof(j->k)='number' THEN
    CASE WHEN (j->>k)::numeric BETWEEN lo AND hi AND trunc((j->>k)::numeric)=(j->>k)::numeric THEN (j->>k)::numeric END
  END
$$;
CREATE FUNCTION sh_player_private.vals(j jsonb, allowed text[])
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY v),'[]'::jsonb)
  FROM (SELECT DISTINCT x#>>'{}' AS v
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(j)='array' THEN j ELSE '[]'::jsonb END) x
    WHERE jsonb_typeof(x)='string' AND (x#>>'{}')=ANY(allowed)) q
$$;
REVOKE ALL ON FUNCTION sh_player_private.txt(jsonb,text,integer), sh_player_private.num(jsonb,text,numeric,numeric),
  sh_player_private.vals(jsonb,text[]) FROM PUBLIC, anon, authenticated;

-- Only a bearer of the 256-bit link token can resolve a row. Anonymous callers
-- cannot access the campaign or link tables; the privileged function is in a
-- non-exposed schema and returns an explicit scalar/array allowlist.
-- auth.uid() MUST be NULL (the public companion is a separate anonymous client).
CREATE FUNCTION sh_player_private.read_sheet(p_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE doc jsonb; hero jsonb; sh jsonb; hero_id text; updated timestamptz; rev bigint;
  purse jsonb; combatant jsonb; holdings jsonb; score_obj jsonb; slots jsonb;
  attrs text[] := ARRAY['STR','DEX','CON','INT','WIS','CHA'];
  skills text[] := ARRAY['Acrobatics','Animal Handling','Arcana','Athletics','Deception','History','Insight','Intimidation','Investigation','Medicine','Nature','Perception','Performance','Persuasion','Religion','Sleight of Hand','Stealth','Survival'];
BEGIN
  IF auth.uid() IS NOT NULL OR p_token IS NULL OR length(p_token)<>64 OR p_token !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
  SELECT s.payload,l.pc_id,s.updated_at,s.revision INTO doc,hero_id,updated,rev
    FROM public.shattered_hive_player_links l JOIN public.shattered_hive_cloud_saves s ON s.owner_id=l.owner_id
    WHERE l.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') AND l.expires_at>now();
  IF doc IS NULL OR jsonb_typeof(doc->'pcs') IS DISTINCT FROM 'array' THEN RETURN NULL; END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(doc->'pcs') p WHERE jsonb_typeof(p->'id')='string' AND p->>'id'=hero_id) <> 1 THEN RETURN NULL; END IF;
  SELECT p INTO hero FROM jsonb_array_elements(doc->'pcs') p WHERE jsonb_typeof(p->'id')='string' AND p->>'id'=hero_id;
  IF coalesce(hero->>'status','') IN ('Retired','Deceased','Away') THEN RETURN NULL; END IF;
  sh:=doc->'sheets'->hero_id;
  IF jsonb_typeof(sh) IS DISTINCT FROM 'object' THEN RETURN NULL; END IF;
  SELECT jsonb_object_agg(k,sh_player_private.num(sh->'scores',k,1,30)) INTO score_obj FROM unnest(attrs) k;
  SELECT jsonb_object_agg(n::text,sh_player_private.num(sh->'spellSlots',n::text,0,100)) INTO slots FROM generate_series(1,9) n;

  IF doc->'evergardenCommerce'->'version'='1'::jsonb AND jsonb_typeof(doc->'evergardenCommerce'->'purses')='array' THEN
    IF (SELECT count(*) FROM jsonb_array_elements(doc->'evergardenCommerce'->'purses') p WHERE p->>'id'=hero_id)=1 THEN
      SELECT p INTO purse FROM jsonb_array_elements(doc->'evergardenCommerce'->'purses') p WHERE p->>'id'=hero_id;
    END IF;
  END IF;
  IF sh_player_private.num(purse,'seeds',0,10000000) IS NULL THEN purse:=NULL; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'qty',qty) ORDER BY id),'[]'::jsonb) INTO holdings
    FROM (SELECT sh_player_private.txt(i,'id',100) id,sh_player_private.num(i,'qty',1,10000000) qty
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(purse->'items')='array' THEN purse->'items' ELSE '[]'::jsonb END) i) q
    WHERE id ~ '^[a-zA-Z0-9_-]{1,100}$' AND qty IS NOT NULL;

  IF doc->'combat'->'active'='true'::jsonb AND jsonb_typeof(doc->'combat'->'participants')='array' THEN
    IF (SELECT count(*) FROM jsonb_array_elements(doc->'combat'->'participants') p WHERE p->>'pcId'=hero_id)=1 THEN
      SELECT p INTO combatant FROM jsonb_array_elements(doc->'combat'->'participants') p WHERE p->>'pcId'=hero_id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'version',1,'updatedAt',updated,'revision',rev,
    'hero',jsonb_build_object('name',sh_player_private.txt(hero,'name',150),'species',sh_player_private.txt(hero,'species',100),
      'class',sh_player_private.txt(hero,'class',100),'background',sh_player_private.txt(hero,'background',100),
      'level',sh_player_private.num(hero,'level',1,20)),
    'sheet',jsonb_build_object('scores',score_obj,
      'saves',sh_player_private.vals(sh->'saves',attrs),'skills',sh_player_private.vals(sh->'skills',skills),
      'expertise',sh_player_private.vals(sh->'expertise',skills),
      'hp',coalesce(sh_player_private.num(sh,'currentHp',0),sh_player_private.num(hero,'hp',0)),
      'maxHp',coalesce(sh_player_private.num(sh,'maxHp',0),sh_player_private.num(hero,'maxHp',0)),
      'ac',coalesce(sh_player_private.num(sh,'ac',0),sh_player_private.num(hero,'ac',0)),
      'speed',sh_player_private.num(sh,'speed',0),'tempHp',sh_player_private.num(sh,'tempHp',0),
      'initiativeBonus',sh_player_private.num(sh,'initiativeBonus'),'passiveBonus',sh_player_private.num(sh,'passiveBonus'),
      'hitDiceUsed',sh_player_private.num(sh,'hitDiceUsed',0),'deathSuccess',sh_player_private.num(sh,'deathSuccess',0,3),
      'deathFailure',sh_player_private.num(sh,'deathFailure',0,3),'inspiration',CASE WHEN jsonb_typeof(sh->'inspiration')='boolean' THEN sh->'inspiration' END,
      'spellAbility',CASE WHEN sh->>'spellAbility'=ANY(attrs) THEN sh->>'spellAbility' END,'spellSlots',slots,
      'spellPrepared',sh_player_private.txt(sh,'spellPrepared'),'attacks',sh_player_private.txt(sh,'attacks'),
      'inventory',sh_player_private.txt(sh,'inventory'),'features',sh_player_private.txt(sh,'features'),
      'speciesNotes',sh_player_private.txt(sh,'speciesNotes'),'conditions',sh_player_private.txt(sh,'conditions'),
      'languages',sh_player_private.txt(sh,'languages'),'proficiencies',sh_player_private.txt(sh,'proficiencies')),
    'purse',CASE WHEN purse IS NOT NULL THEN jsonb_build_object('seeds',sh_player_private.num(purse,'seeds',0,10000000),'items',holdings) END,
    'combat',CASE WHEN combatant IS NOT NULL THEN jsonb_build_object('hp',sh_player_private.num(combatant,'hp',0),
      'maxHp',sh_player_private.num(combatant,'maxHp',0),'ac',sh_player_private.num(combatant,'ac',0)) END
  );
END; $$;
REVOKE ALL ON FUNCTION sh_player_private.read_sheet(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION sh_player_private.read_sheet(text) TO anon;
-- Invoker wrapper is the ONLY anonymous Data API entry point. No full document,
-- owner ID, character ID, email, token hash, notes, maps or other characters.
CREATE FUNCTION public.shattered_hive_player_sheet(p_token text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT sh_player_private.read_sheet(p_token)
$$;
REVOKE ALL ON FUNCTION public.shattered_hive_player_sheet(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.shattered_hive_player_sheet(text) TO anon;
NOTIFY pgrst, 'reload schema';
COMMIT;
