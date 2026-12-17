-- Laudos IMMQM · teste genético: registro de cada avaliação gerada no leitor (web/genetico).
-- Aditivo: cria tabelas e função novas, não mexe em dados existentes.
-- Mesmo modelo do vop_laudos: o app (anon) não lê nem grava tabela direto; só chama a função.
--
-- Conferência ANTES (deve voltar 0 linhas):
--   select relname from pg_class where relname in ('gen_laudos','gen_laudos_historico');
--   select proname from pg_proc where proname = 'gen_registrar_laudo';

create table if not exists public.gen_laudos (
  id               uuid primary key default gen_random_uuid(),
  paciente         text not null,
  idade            integer,
  sexo             text,
  data_laudo_lab   text not null,            -- data de emissão do laboratório, como no PDF (dd/mm/aaaa)
  paineis          text[] not null,          -- ex.: {Nutrição Funcional, Saúde da Mulher}
  paineis_chave    text not null,            -- painéis em ordem alfabética, para a chave de emissão
  laboratorio      text not null default 'FullDNA',
  medico_id        text,
  medico_nome      text,
  medico_crm       text,
  itens            jsonb not null,           -- condições lidas, com prioridade e se entraram no laudo
  favoraveis       jsonb,                    -- características favoráveis que entraram no laudo
  textos           jsonb,                    -- direcionamento, observação e parecer do médico
  gerado_por       text not null,            -- 'app' ou 'app-reemissao'
  app_versao       text,
  gerado_em        timestamptz not null default now(),
  -- Estrutura do paciente (desligada até a liberação; nada aqui é exibido ao paciente ainda).
  -- Atenção: gen_registrar_laudo copia "ant.*" para gen_laudos_historico; coluna nova aqui exige a mesma coluna lá, na mesma posição.
  core_paciente_id     uuid references public.core_paciente(id),
  liberado_paciente_em timestamptz
);

create unique index if not exists gen_laudos_emissao_uk
  on public.gen_laudos (paciente, data_laudo_lab, paineis_chave, gerado_por);

create table if not exists public.gen_laudos_historico (
  like public.gen_laudos,
  arquivado_em timestamptz not null default now()
);

alter table public.gen_laudos enable row level security;
alter table public.gen_laudos_historico enable row level security;
-- Sem políticas: ninguém lê ou grava direto pela API. Só a função abaixo grava.
revoke all on public.gen_laudos, public.gen_laudos_historico from anon, authenticated;

create or replace function public.gen_registrar_laudo(p jsonb)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_paineis text[];
  v_chave   text;
  v_origem  text := coalesce(p->>'gerado_por', '');
  ant       public.gen_laudos;
  v_id      uuid;
begin
  if coalesce(trim(p->>'paciente'), '') = '' or coalesce(trim(p->>'data_laudo_lab'), '') = '' then
    raise exception 'gen_registrar_laudo: paciente e data do laudo do laboratório são obrigatórios';
  end if;
  if v_origem not in ('app', 'app-reemissao') then
    raise exception 'gen_registrar_laudo: origem inválida (%)', v_origem;
  end if;
  if jsonb_typeof(p->'itens') is distinct from 'array' or jsonb_array_length(p->'itens') = 0 then
    raise exception 'gen_registrar_laudo: itens do laudo ausentes';
  end if;
  select array_agg(x order by x) into v_paineis from jsonb_array_elements_text(coalesce(p->'paineis', '[]'::jsonb)) x;
  if v_paineis is null then
    raise exception 'gen_registrar_laudo: painéis ausentes';
  end if;
  v_chave := array_to_string(v_paineis, ' + ');

  select * into ant from public.gen_laudos
   where paciente = trim(p->>'paciente') and data_laudo_lab = trim(p->>'data_laudo_lab')
     and paineis_chave = v_chave and gerado_por = v_origem
   for update;

  if found then
    insert into public.gen_laudos_historico select ant.*, now();
    update public.gen_laudos set
      idade = (p->>'idade')::int, sexo = p->>'sexo', paineis = v_paineis,
      laboratorio = coalesce(p->>'laboratorio', 'FullDNA'),
      medico_id = p->>'medico_id', medico_nome = p->>'medico_nome', medico_crm = p->>'medico_crm',
      itens = p->'itens', favoraveis = p->'favoraveis', textos = p->'textos',
      app_versao = p->>'app_versao', gerado_em = now()
     where id = ant.id
    returning id into v_id;
  else
    insert into public.gen_laudos (paciente, idade, sexo, data_laudo_lab, paineis, paineis_chave, laboratorio,
      medico_id, medico_nome, medico_crm, itens, favoraveis, textos, gerado_por, app_versao)
    values (trim(p->>'paciente'), (p->>'idade')::int, p->>'sexo', trim(p->>'data_laudo_lab'), v_paineis, v_chave,
      coalesce(p->>'laboratorio', 'FullDNA'), p->>'medico_id', p->>'medico_nome', p->>'medico_crm',
      p->'itens', p->'favoraveis', p->'textos', v_origem, p->>'app_versao')
    returning id into v_id;
  end if;
  return v_id;
end $$;

revoke all on function public.gen_registrar_laudo(jsonb) from public;
grant execute on function public.gen_registrar_laudo(jsonb) to anon, authenticated;

comment on table public.gen_laudos is 'Laudos IMMQM: avaliações do teste genético geradas no leitor (dado sensível, LGPD art. 11). Sem acesso direto pela API.';

-- Conferência DEPOIS:
--   select relname, relrowsecurity from pg_class where relname in ('gen_laudos','gen_laudos_historico');   -- 2 linhas, rowsecurity = true
--   select count(*) from pg_policies where tablename like 'gen_laudos%';                                  -- 0
--   select grantee, privilege_type from information_schema.role_table_grants
--    where table_name like 'gen_laudos%' and grantee in ('anon','authenticated');                         -- 0 linhas
--   Teste em transação revertida, como anon:
--   begin; set local role anon;
--     select public.gen_registrar_laudo('{"paciente":"Paciente Demonstração","data_laudo_lab":"01/01/2027","paineis":["Nutrição Funcional"],"itens":[{"nome":"Teste","prioridade":"alta"}],"gerado_por":"app"}');
--     select count(*) from public.gen_laudos;   -- deve dar erro de permissão (anon não lê)
--   rollback;
