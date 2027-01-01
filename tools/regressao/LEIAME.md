# Testes de regressão

Rodam o jogo de verdade (Node + Playwright com Chromium) e falham se aparecer qualquer erro de JavaScript,
recurso que não carregou ou estado inválido. Rodar tudo: `tools/regressao/rodar.sh` (cerca de 6 min).

| Teste | O que confere |
|---|---|
| `modelos.js` | Sem navegador. Monta o rig de cada casta/arma (e off-colors), todas as animações, o poof e a pedra: nada de NaN. |
| `duelos.js [n]` | Sem navegador. n duelos sorteados (sempre os mesmos), até 90 s: erros, NaN, Gem fora da arena e determinismo pela semente. |
| `trono.js` | Sala do trono 3D: audiência, supervisoras, baile, invasão, poof de uma Gem e a Pérola sendo formada. |
| `primeira.js` | Primeira pessoa no trono: os braços da Diamante do jogador e oito cineses lançadas numa Gem (gesto, efeito no ar e reação da Gem). `FOTOS=pasta` guarda fotos; `KS=` escolhe as cineses; `TS=` deixa o gesto mais lento. |
| `salvar.js` | Salva, estraga o estado, carrega, recarrega a página e carrega de novo: o império tem de voltar igual. |
| `cenarios.js [planetas]` | Todas as estruturas das colônias e os interiores, o Jardim de Infância (também com dano e lava), duelo, torneio e as aristocratas andando nos salões. |
| `jogo.js` | Passa por todas as telas, dispara todos os desastres em duas colônias e deixa o jogo correr. |

- `rodar.sh --pacote` empacota com `tools/empacotar.py` e testa o `dist/Gempire.html` gerado (arquivo único).
- `FOTOS=1` guarda capturas em `tools/regressao/fotos/` (fora do git).
- `boot.js` tem o que é comum: abrir o jogo, pular a abertura e o tutorial, povoar o império e o relatório.
- Ao abrir o `index.html` por `file://`, o aviso "canvas tainted by cross-origin data" é esperado e ignorado.
