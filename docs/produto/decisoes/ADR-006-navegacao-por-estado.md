# ADR-006: Navegação por estado no React, sem rotas de URL

**Data:** 25/10/2026 (ISS-14; registrado como ADR em 29/11/2026) · **Status:** Aceito · **Relacionado:** ISS-14.2, US03, US04

## Contexto
No modo quiosque não há barra de endereço nem botão "voltar" do navegador. O totem tem poucas telas (início, detalhe da linha e mapa) e precisa poder ser "zerado" a qualquer momento por inatividade (US04).

## Decisão
O `App.jsx` guarda a tela atual em estado (`{ tela, params }`) e troca de componente sem usar um roteador nem mudar a URL. Cada tela tem um botão de voltar grande e sempre visível. O retorno por inatividade volta para o estado inicial e remonta a `TelaInicio`, o que apaga a busca e a seleção.

## Consequências
- Sem dependência de roteador, e o reset por inatividade fica trivial.
- Não há deep links nem histórico do navegador, o que não faz falta no quiosque. A única exceção é `#mapa` na URL inicial, usado para abrir direto no mapa.
- Telas novas exigem um novo caso no estado do `App`.
