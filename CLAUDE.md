# Instruções para o Claude · Laudos IMMQM

Este repositório é a área de laudos do Instituto Muito Mais Que Medicina (IMMQM): VOP e teste genético, site em `web/`. Responsável pelo produto: Victor Brandão (Diretor Financeiro). Leia o `README.md` antes de mudar qualquer coisa. O repositório irmão `immqm-portal-rh` segue o mesmo modelo.

## Regras que não mudam

1. **Sigilo.** Laudo é dado de saúde e o teste genético é dado sensível (LGPD, art. 11). Nenhuma mudança pode expor laudo pela API sem login e política própria. Se a mudança toca permissão, RLS, grant ou função `security definer`, diga isso explicitamente e peça aprovação do Victor.
2. **Nada de dados pessoais nem segredos no repositório.** Sem nome de paciente, PDF de exame, CPF, chave `service_role`, senha ou token. Testes usam `tests/fixtures` fictícios. A chave pública (publishable) no HTML pode ficar.
3. **Banco: Supabase "IMMQM Project" (`vscsdgpfnrgrkgyrreni`), prefixos `vop_` e `gen_`.** Toda mudança de estrutura vira arquivo novo em `supabase/migrations/` (aditivo; nunca editar uma migration já aplicada). Não altere objetos de outro prefixo sem combinar. Atenção: `vop_registrar_laudo` e `gen_registrar_laudo` copiam `ant.*` para a tabela de histórico; coluna nova na tabela principal exige a mesma coluna, na mesma posição, no histórico.
4. **Pare e peça aprovação do Victor antes de:** migration que altera ou apaga dados, mudança de permissão/RLS, liberar qualquer laudo ao paciente e mudar regra clínica (faixas do VOP, prioridades do genético). Regra clínica é do Dr. Moizes.
5. **O VOP (`web/vop/`) é a v3.7 validada.** Mudança nele é uma versão nova, com auditoria antes e depois, no padrão da frente Laudo VOP.
6. **Front:** HTML e JavaScript puros, sem build, padrão visual dos portais IMMQM (navy, dourado, bege; DM Serif Display e IBM Plex).
7. **Publicação:** trabalhe em branch e abra pull request; o merge na `main` é feito pelo Victor.
8. **Teste antes de entregar:** `tests/` (Playwright com Supabase simulado) e `node --check` nos `.js`.

## Ao entregar

Feche com três itens curtos: o que mudou, o que foi verificado e o resultado, e o que precisa ser feito por alguém.
