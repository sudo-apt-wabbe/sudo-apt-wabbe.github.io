# Me Espera na BR

Jogo original de carro e moto pra dois, no navegador. Um sai de São Gonçalo (RJ), o outro de Feira de Santana (BA), nas ruas reais do OpenStreetMap, até se encontrarem.

No ar em https://sudo-apt-wabbe.github.io/me-espera/. A pasta `me-espera/` é gerada por este código: não edite lá, edite aqui e construa de novo.

## Rodar

    cd me-espera-codigo
    npm install
    npm run construir        # atualiza ../me-espera
    npx serve ../me-espera   # abre no navegador

O jogo fica no ar depois de um push na `main`.

## Onde fica cada coisa

| Arquivo | O que faz |
| --- | --- |
| `src/worker.js` | transforma o mapa em ruas, prédios, muretas, árvores e semáforos |
| `src/mundo.js` | materiais (shaders), carregar e descarregar o mapa, A* |
| `src/arvores.js` | árvores: modelo detalhado perto, imagem de 2 triângulos longe |
| `src/cenario.js` | objetos de rua, carros estacionados, capim, sombras de contato e faróis |
| `src/veiculos.js` | carros, ônibus, caminhão, moto, cupê |
| `src/jogo.js` | direção, câmeras, trânsito, polícia, etapas, HUD, controles |
| `src/gps.js` | rota (OSRM), instruções e rota reserva |
| `src/rede.js` | multiplayer direto entre os dois navegadores (PeerJS) |
| `src/radio.js` | rádio: música do PC ou estações |
| `../me-espera/radio/` | programa em Python que lê a música do Windows. Ao mudar, refaça o `radio-pc.zip` |

## Regras do projeto

- Posições (`x`, `z`) são em metros de Mercator, em número comum. Pra metros reais, multiplique por `k(z)`. O jogador fica sempre no centro da cena e o mundo é que se move.
- `x` cresce pro leste e `z` pro sul. Rumo 0 é norte.
- O mundo é plano: não há relevo nem viaduto elevado.
- Os semáforos seguem o relógio, então os dois veem a mesma cor. Trânsito e polícia são locais.
- Os serviços são gratuitos e públicos (OpenFreeMap, OSRM, Overpass, Nominatim). Não aumente a frequência das consultas.
- Nome, personagens e visual são originais. Só entram modelos com licença livre, com crédito no menu.
- Commits no nome do dono do repositório.

## Testes

Usam as ruas reais de Mônaco e serviços simulados, sem internet. Uma vez só:

    mkdir -p dl && curl -L -o dl/monaco.pbf https://raw.githubusercontent.com/onthegomap/planetiler/main/planetiler-core/src/test/resources/monaco-latest.osm.pbf
    npx playwright install chromium

Depois: `node test/f.mjs` (GPS e piloto) e `node test/v.mjs pasta cena1,cena2` (fotos e custo de desenho). Pro multiplayer, `node test/peer.mjs` em outro terminal e `node test/e.mjs`. O `test/r.mjs` precisa também da rádio do PC ligada com `http://localhost:8200` liberado em `PERMITIDOS`. No Windows, troque `/tmp/` em `test/base.mjs` e `test/e.mjs`.

## Ainda não testado de verdade

- ruas de São Gonçalo e Feira com os serviços reais
- multiplayer pela internet entre duas redes
- controle físico e desempenho em celular
- rádio do PC em um Windows real
