-- Laudos IMMQM · estrutura do paciente no VOP (desligada).
-- Aditivo: cria uma tabela nova de ligação. Não altera vop_laudos (de propósito: a função
-- vop_registrar_laudo copia "ant.*" para vop_laudos_historico, e coluna nova em vop_laudos
-- desalinharia essa cópia e quebraria a reemissão do VOP).
-- Nada passa a ser exibido ao paciente. A área do paciente, com login e políticas próprias,
-- vem numa etapa futura e passa pela aprovação do Victor.
--
-- Conferência ANTES:
--   select count(*) from public.vop_laudos;                                  -- anotar o total
--   select to_regclass('public.vop_laudos_paciente');                        -- null

create table if not exists public.vop_laudos_paciente (
  laudo_id             uuid primary key references public.vop_laudos(id) on delete cascade,
  core_paciente_id     uuid not null references public.core_paciente(id),
  liberado_paciente_em timestamptz,
  criado_em            timestamptz not null default now()
);
create index if not exists vop_laudos_paciente_pac_idx on public.vop_laudos_paciente (core_paciente_id);

alter table public.vop_laudos_paciente enable row level security;
revoke all on public.vop_laudos_paciente from anon, authenticated;

comment on table public.vop_laudos_paciente is 'Laudos IMMQM: liga o laudo de VOP ao cadastro único e marca a liberação na área do paciente (desligada).';

-- Conferência DEPOIS:
--   select count(*) from public.vop_laudos;                                  -- mesmo total de antes
--   select count(*) from public.vop_laudos_paciente;                         -- 0
--   select relrowsecurity from pg_class where relname = 'vop_laudos_paciente';  -- true
