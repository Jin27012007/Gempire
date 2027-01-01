#!/usr/bin/env bash
# Roda todos os testes de regressão e mostra um resumo. Uso:
#   tools/regressao/rodar.sh            testa o index.html do repositório
#   tools/regressao/rodar.sh --pacote   empacota (tools/empacotar.py) e testa o Gempire.html gerado
#   FOTOS=1 tools/regressao/rodar.sh    também guarda capturas em tools/regressao/fotos/
cd "$(dirname "$0")" || exit 2
if [ "$1" = "--pacote" ]; then OUT="$(pwd)/../../dist/Gempire.html"; python3 ../empacotar.py "$OUT" || exit 2; export GEMPIRE_BUNDLE="$OUT"; fi
FAIL=0; RES=()
run(){ local nome=$1 lim=$2; shift 2; local t0=$SECONDS; local out; out=$(timeout "$lim" "$@" 2>&1); local rc=$?
  echo "$out" | tail -25; [ $rc -eq 124 ] && echo "TEMPO ESGOTADO: $nome"
  if [ $rc -eq 0 ]; then RES+=("ok     $nome ($((SECONDS-t0)) s)"); else RES+=("FALHOU $nome ($((SECONDS-t0)) s)"); FAIL=1; fi; }
run modelos 120 node modelos.js
run duelos 300 node duelos.js 20
run trono 300 node trono.js
run primeira 400 node primeira.js
run salvar 300 node salvar.js
run cenarios 900 node cenarios.js
run partida 300 node jogo.js
echo; echo "=== resumo ==="; printf '%s\n' "${RES[@]}"; [ $FAIL -eq 0 ] && echo "TUDO PASSOU" || echo "HÁ FALHAS"; exit $FAIL
