# Laudos IMMQM

Área de geração de laudos do Instituto Muito Mais Que Medicina. Um endereço só, com:

- **`web/vop/`** · Laudo de VOP (rigidez arterial). É a v3.7 que estava em immqm-laudo-vop.netlify.app, sem mudança. Grava em `vop_laudos` pela função `vop_registrar_laudo`.
- **`web/genetico/`** · Leitor do teste genético FullDNA. Lê os PDFs dos painéis (Nutrição Funcional e painéis de condições, como Saúde da Mulher) no navegador, monta a avaliação por prioridade, recebe o texto do médico e gera o laudo IMMQM. Grava em `gen_laudos` pela função `gen_registrar_laudo`.
- **`web/index.html`** · tela inicial com as duas opções.

## Regra de prioridade do teste genético

Definida a partir do resumo do Dr. Moizes de 10/12/2026:

| Painel | Marcação do laboratório | Prioridade no laudo |
|---|---|---|
| Nutrição Funcional | ++++ ou +++++ | Alta |
| Nutrição Funcional | +++ | Médio-alta |
| Nutrição Funcional | ++ | Moderada |
| Painéis de condições | ALTO | Alta |
| Painéis de condições | MÉDIO | Moderada |

Quando a mesma condição aparece em dois painéis, vale a maior. Condição favorável marcada como ALTO (ex.: longevidade) vai para "Características favoráveis". O médico tira itens com um clique e escreve direcionamento, observação e parecer.

## Banco (Supabase "IMMQM Project", prefixos `vop_` e `gen_`)

- `supabase/migrations/20261217_001_gen_laudos.sql`: `gen_laudos`, `gen_laudos_historico` e `gen_registrar_laudo(jsonb)`. RLS ligada e sem política: o app só grava pela função e ninguém lê pela API.
- `supabase/migrations/20261217_002_laudos_estrutura_paciente.sql`: `vop_laudos_paciente` (liga o laudo de VOP ao `core_paciente` e marca a liberação). Desligada: nada é exibido ao paciente.

Cada migration traz a conferência antes e depois nos comentários.

## Publicação

Netlify com Base directory e Publish directory = `web`, sem build. Merge na `main` feito pelo Victor.

## Testes

```
cd tests && npm i && npm test
```

Playwright com Supabase simulado e dados fictícios (`tests/fixtures`). Nunca colocar PDF de paciente real no repositório.
