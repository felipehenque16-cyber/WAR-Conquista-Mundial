# WAR · Conquista Mundial

Jogo independente de estratégia por turnos, em português. Primeira versão para **2 a 4 pessoas**, cada uma no próprio aparelho. O tabuleiro e as regras são originais e simplificados.

1. Crie uma sala com um apelido e copie o convite.
2. Seus amigos abrem o mesmo site, informam um apelido e entram pelo código.
3. O anfitrião começa. Reforce, dispute territórios vizinhos com dados e faça até uma movimentação entre vizinhos por turno. Empates nos dados favorecem a defesa. Controle todos os 16 territórios para vencer.

A sala guarda suas jogadas e permite retomar no mesmo navegador. Use apelidos: jogadores da sala podem vê-los. Salas sem atualização por 24 horas expiram. Não limpe os dados do navegador no meio da partida.

## Rodar e testar

Requer Node 24. Execute `npm test` para testar duas sessões, rodadas, validação de ações simultâneas e conquista. Execute `npm run dev` e abra `http://localhost:8789` em dois perfis ou janelas independentes. A versão local usa SQLite em memória; defina `WAR_SQLITE` para guardar partidas em um arquivo. Se for disponibilizar na rede local, defina `BIND=0.0.0.0` e use apenas uma rede confiável.

A versão hospedada usa um Worker com D1; configure a ligação `DB` e aplique a migração em `drizzle/`. O GitHub guarda o código: GitHub Pages sozinho não executa o servidor de salas. O arquivo `dist/server/index.js` é gerado por `npm run build`; a interface e o tabuleiro ficam incorporados nele. Não inclua chaves ou dados de salas no repositório.
