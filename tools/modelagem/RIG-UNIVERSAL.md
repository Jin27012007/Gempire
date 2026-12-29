# Rig universal

O rig universal é o esqueleto e o corpo-base dos modelos novos. Ele começa pelas Diamantes e vale para as castas que vierem depois. Fica em `gempire-models.js`, na função `uniRig`.

## O que ele monta

**Esqueleto.** É o mesmo das Quartzo, com os mesmos nomes de peça. Isso faz as poses, as juntas contínuas (`joints`), a escultura, o poof e as câmeras funcionarem sem mudança.

```
hips ─ body ─ head
     │      ├ armL ─ foreL      (a mão faz parte de foreL)
     │      └ armR ─ foreR
     ├ legL ─ shinL ─ footL
     └ legR ─ shinR ─ footR
```

**Corpo-base.** Já vem com as correções feitas nas castas antigas:

- tronco que alarga da cintura até os ombros, como uma caixa torácica, sem formato de T;
- trapézio em curva até um pescoço visível, sem cone, com uma gola limpa na base;
- deltoide cobrindo a junta do ombro e braço encostado no tronco;
- mão com palma, quatro dedos e polegar;
- pé com sola plana.

**Contrato.** O rig devolve os mesmos campos dos rigs antigos: `parts`, `armRest`, `LL`, `legLen`, `armLen`, `pts`, `anch`, `fist`, `gemSpot` e `clips`. Ele usa o estilo `quartz`, então anima com as poses das Quartzo.

## Como usar

```js
const M = window.GempireModels;
const r = M.rig({caste: 'universal', body: 'diamante', color: '#f3e27a'});
// ou direto: M.uniRig({...})
```

As opções são estas:

| opção | o que faz |
|---|---|
| `body` | corpo-base: `padrao`, `esguia`, `robusta`, `atletica`, `pequena`, `diamante`, ou um objeto com as proporções (veja abaixo) |
| `height` | altura em metros; sem ela, vale a do corpo-base |
| `color` / `hairColor` / `eyeColor` | cor da pele, do cabelo e da íris |
| `suit` / `boots` / `gloves` | cor do traje, das botas e das luvas |
| `paint` | cores por região: `{torso, hips, legs, arms, neckline:'alta', sleeve:'cava'}` |
| `stone` / `stoneColor` / `gemAt` | pedra da casta e onde ela fica: `chest`, `forehead` ou `navel` |
| `hair` | `'curto'` (o padrão), `'nenhum'` ou `fn(U)` |
| `head` | `fn(U)` que desenha o rosto no lugar do padrão |
| `dress` | `fn(U)` que veste o corpo: roupas, acessórios, cabelo, armadura |
| `clips` | lista de animações; sem ela, vale a lista padrão sem arma |

## Proporções

Todas as medidas são frações da altura `H`. O objeto passado em `body` completa o corpo `padrao`, então dá para mudar só uma medida:

```js
M.rig({caste: 'universal', body: {shW: .19, mus: .9}})
```

| campo | o que mede |
|---|---|
| `head` | altura da cabeça, do queixo ao topo |
| `neckL` | comprimento visível do pescoço |
| `neckR` | raio do pescoço |
| `shW` | meia-largura de um ombro ao outro (posição da junta) |
| `chest`, `waist`, `hip` | `[meia-largura, frente, costas]` de cada altura do tronco |
| `leg` | altura da junta do quadril (o comprimento da perna) |
| `hipX` | afastamento das pernas |
| `thigh`, `knee`, `calf`, `ankle` | raios da perna, de cima até o tornozelo |
| `foot` | comprimento do pé |
| `arm` | do ombro ao punho |
| `upF` | fração do braço que fica acima do cotovelo |
| `armR`, `foreR`, `wrist` | raios do braço, do antebraço e do punho |
| `hand` | tamanho da mão |
| `bust` | volume extra na frente do peito |
| `mus` | musculatura, de 0 a 1 (engrossa deltoide, bíceps, antebraço, coxa e panturrilha) |

## Vestir com `dress(U)`

A função recebe um objeto `U` com o necessário para vestir o corpo.

**O que vem em `U`:**

- **Malhas:** `U.P` traz as malhas de cada peça (`U.P.body`, `U.P.head`, `U.P.armL`...). Desenhe na peça que deve acompanhar o movimento.
- **Medidas:** `U.K` traz as proporções do corpo, e `U.s(v)` converte uma fração da altura em metros.
- **Esqueleto:** `U.J` traz as alturas (`chin`, `hp`, `shY`, `cY`, `wY`, `bodyY`, `legY`, `knY`, `ankY`) e os pontos de braço e perna (`J.arm[±1].S/E/F` e `J.leg[±1].T/K/A`).
- **Superfícies:** `U.torso.z(x,y,costas)`, `U.hips.z(...)` e `U.hz(x,y)` (o rosto) servem para colar decalques e pedras na pele.
- **Ajudantes:** `tube`, `ell`, `lathe`, `loft`, `decal`, `seg`, `setStone`, `shade` e `mix`, além das cores `skin`, `suit`, `boots`, `hairC` e `ink`.

**Exemplo:** uma saia presa no quadril e uma ombreira.

```js
M.rig({caste: 'universal', body: 'diamante', dress: U => {
  const {s, J, K} = U;
  U.lathe(U.P.hips, [[J.legY + s(.02), s(K.hip[0]*1.1), s(K.hip[1]*1.1)], [s(.15), s(.2), s(.18)]], 32, () => [.9, .8, .3]);
  U.ell(U.P.armL, J.arm[1].S, s(.04), s(.02), s(.04), [.95, .9, .5], 0, {lat: 6, lon: 12});
}});
```

## Inspeção

A folha de modelagem abre o rig universal com o parâmetro `body`:

```
tools/modelagem/folha.html?caste=universal&body=diamante&seed=u&skin=1
```

A captura automática lê o corpo-base da variável `BODY`:

```
BODY=robusta node tools/modelagem/capturar.js universal u pasta
```

O teste `tools/regressao/modelos.js` monta e anima os seis corpos-base.

## Diamantes geométricas no rig universal

Quatro modelos de `assets/diamond-models` usam o rig universal: Cálice (`avatar_01`), Véu (`avatar_02`), Pináculo (`avatar_03`) e Asas (`avatar_04`). Eles fazem isso pela função `diaUni` e estão listados em `DIA_UNI`.

- **Malha:** é a mesma do `.obj`, suavizada e colorida como antes.
- **Braços:** giram rígidos no ombro e no cotovelo até uma pose de repouso pendente, mesmo quando o modelo vem com os braços abertos ou erguidos.
- **Pernas:** vêm do rig universal, na altura do quadril do modelo, escondidas sob o vestido.
- **Animações:** as das Quartzo (andar, golpes, esquiva, poder, dano) e a reverência (`bow`).
- **Sentadas:** continuam no caminho antigo (`diaGeo`), com o trono.

Para pôr outro modelo no rig universal, inclua o nome do estilo em `DIA_UNI`.

Para abrir na folha de modelagem:

```
folha.html?caste=diamond&style=calice
```

Na captura automática:

```
STYLE=calice node tools/modelagem/capturar.js diamond d1 pasta
```
