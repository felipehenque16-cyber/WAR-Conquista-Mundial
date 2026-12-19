# WAR · Conquista Mundial

Adaptação digital independente em português, para **2 a 6 pessoas**. O tabuleiro incorpora os 42 territórios e os seis continentes da edição clássica, em cartografia vetorial própria com regiões clicáveis, baseada na organização, nas cores e nas travessias do tabuleiro de referência, sem reproduzir a arte da Grow. O modo de dois jogadores é uma adaptação. As salas antigas continuam com seu mapa e regras anteriores.

1. Crie uma sala com um apelido e copie o convite. Quem tem o link pode abrir o site; o código é usado para entrar em uma sala.
2. Os amigos entram com o código da sala. O anfitrião inicia a partida; o turno começa com quem receberia a próxima carta de território. Cada pessoa vê apenas seu próprio objetivo secreto e suas cartas.
3. A primeira rodada é de preparação. A partir da segunda, distribua os reforços, ataque, desloque exércitos e receba uma carta se conquistou território. Troque cartas por reforços, e cumpra o objetivo para vencer.
4. Use **Regras** no site para consultar a sequência, os bônus e as regras de dados. A defesa rola automaticamente o número máximo de dados nesta adaptação. Em novas salas, quem conquista escolhe quantos exércitos avançam, até o limite do último ataque.

A sala guarda as jogadas e permite retomar no mesmo navegador. Use apelidos: os jogadores da sala podem vê-los. Salas sem atualização por 24 horas expiram.

## Executar e testar

Requer Node.js 24. Execute `npm test` para testar duas sessões, plano de turnos, mapa, cartas, objetivos, movimentos e concorrência. Execute `npm run dev` e abra `http://localhost:8789` em dois perfis independentes. A versão local usa SQLite em memória; defina `WAR_SQLITE` para guardar partidas em arquivo. Para disponibilizar na rede local, use `BIND=0.0.0.0` apenas em uma rede confiável.

A versão hospedada usa um Worker com D1; configure a ligação `DB` e aplique a migração em `drizzle/`. O GitHub guarda o código, mas GitHub Pages sozinho não executa o servidor de salas. `npm run build` gera `dist/server/index.js`. Não inclua chaves ou dados de salas no repositório.

## Referências

- [Como jogar, Grow](https://www.grow.com.br/video-regras/)
- [Manual da edição clássica, produzido pela Grow e hospedado pela Table Games](https://tablegames.com.br/wp-content/uploads/2017/10/war_manual_table_games.pdf)
- [Relação de territórios e cartas, Gametrack](https://www.gametrack.com.br/jogos/war/instrucoes/tabelas.asp)
