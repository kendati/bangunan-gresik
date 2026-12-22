-- Kenangan per titik kini juga berlaku untuk panorama Kuula (arah pandangnya dibaca lewat Player API).
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.submit_comment(uuid,real,real,text,text,text,uuid,text,text,text)'::regprocedure);
  n := replace(d, 's.provider = ''local_pannellum''', 's.provider in (''local_pannellum'', ''kuula'')');
  if n = d then raise exception 'submit_comment tidak berubah'; end if;
  execute n;
end $$;
