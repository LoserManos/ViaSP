# ADR-002: GTFS da SPTrans em SQLite como fonte de paradas e itinerários

**Data:** 03/11/2026 (PR #97; registrado como ADR em 29/11/2026) · **Status:** Aceito · **Relacionado:** ISS-13.3, US03, US05

## Contexto
- A API Olho Vivo não tem nome, endereço nem coordenadas para a parada do totem (`440016921`): `/Previsao/Parada` devolve `np` vazio e `Parada/Buscar` não a encontra.
- Para o itinerário, `/Parada/BuscarParadasPorLinha` devolve listas parciais para algumas linhas.
- O mapa (US05) e o diagrama da linha (US03) precisam desses dados de forma confiável e rápida.

## Decisão
Importar o GTFS da SPTrans (`stops.txt`, `trips.txt` e `stop_times.txt`) para o SQLite local na primeira subida do backend (`main._carregar_gtfs` → `RepositorioParadas.importar_gtfs`). O GTFS passa a ser a fonte de:
- nome, endereço e coordenadas das paradas;
- linhas que atendem cada parada (malha completa, usada no ADR-001);
- itinerário completo de cada linha, com a viagem escolhida pelo destino e depois pelo sentido.

A Olho Vivo fica com o que só ela tem: previsões e linhas com ônibus a caminho agora. Ela também é o fallback do itinerário quando o GTFS não tem a linha.

## Consequências
- Consultas ao GTFS respondem em menos de 1 ms, sem custo de rede.
- O GTFS é baixado manualmente na área do desenvolvedor da SPTrans e fica fora do git. Para atualizar, basta apagar o `data/totem.db` e subir o backend de novo ([instalação](../instalacao.md)).
- Sem o GTFS, o totem continua funcionando, mas a parada aparece como "Parada 440016921", sem coordenadas (o mapa mostra o fallback em texto).
- Os códigos de parada do GTFS e da Olho Vivo coincidem, o que permite cruzar as duas fontes.
