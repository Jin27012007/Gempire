# Diagnóstico de duelos

Scripts de simulação em massa dos duelos (rodam em Node, sem navegador). Os resultados (`out_*.json`) são gravados na pasta atual.

- `node diag.js <parte> <nPartes> <modo> [segundos]`: simula os duelos e registra problemas.
  - Modos: `rr` (todas contra todas), `mirror` (espelho), `off` (off-colors), `team` (equipes 3×3).
  - Exemplo com 4 processos: `for s in 0 1 2 3; do node tools/diag/diag.js $s 4 rr 75 & done; wait`.
- `node agg.js`: junta os `out_*.json` e lista os problemas por tipo.
- `node cont.js`: procura saltos (teleportes) dentro de cada animação, amostrando a 240 Hz.
- `node trans.js [off]`: mede os estalos na troca de animação durante o duelo. Com `off`, mede sem a transição suave.
