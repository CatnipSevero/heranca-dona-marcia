# A Herança de Dona Márcia — Protótipo jogável v3

Jogo de dedução original da família (Porto Sereno). Servidor autoritativo em
Node.js **sem nenhuma dependência** (HTTP + WebSocket implementados no próprio
`server.js`). Sem cadastro, sem login, sem custo.

**Novidade da v2 (pedido do Juan após o primeiro teste da família):** agora há
**tabuleiro visível, dado e locomoção de verdade** — nada de teleporte entre
locais. O mapa de Porto Sereno é um SVG desenhado no cliente (grade 21×17),
o dado é rolado no servidor e cada passo é validado por ele.

**Novidade da v3 (redefinição do Juan):** profissões e objetos novos — Caio é
o Enfermeiro, Camila a Administradora, Izaías o Trainee de Comex, Lorena a
Psicóloga, Adriana a Governanta e Maria Cláudia a Cozinheira. Os **8 objetos
do jogo são os objetos-assinatura** de cada suspeito (apagador de madeira,
seringa com ácido, caneta-tinteiro de ouro, papelada alfandegária, carimbo de
receita controlada, espeto de churrasco, cloche de prata, rolo de macarrão) e
os locais ganharam os nomes novos: Clínica Boa Maré, Sede das Empresas,
Alfândega do Porto, Consultório Serena, Escritório do Casarão e Restaurante
Sabor do Porto. A passagem secreta nova liga a **Sede das Empresas à
Alfândega do Porto**.

## Como rodar

```bash
cd ~/workspace/detetive/prototipo
node server.js          # porta 8734 (ou PORT=outra node server.js)
```

Abra `http://localhost:8734` no navegador.

## O tabuleiro

- Grade de **21×17 casas**. Os **11 locais** ocupam retângulos próprios;
  toda casa fora deles é **rua caminhável** (194 casas de rua, tudo conectado).
- Cada local tem **portas** (células do próprio local encostadas numa rua):
  é por elas que se entra e sai. Entrar num local **encerra o movimento**.
- Disposição: no topo, Colégio, Casarão das Marés e Consultório Serena;
  no meio, Sede das Empresas, a praça central (com fonte) e o Cartório de
  Notas; embaixo, Alfândega do Porto e Clínica Boa Maré; na base,
  Churrascaria, Escritório do Casarão, Restaurante Sabor do Porto e o
  Trapiche do Porto, no cais.
- Distâncias: o local vizinho mais perto fica a **2–4 passos** de qualquer
  local — com dados de 1–6, cruzar a cidade leva de um a três turnos.
- **Passagens secretas funcionais** (traço dourado tracejado no mapa):
  Casarão das Marés ⇄ Trapiche do Porto · Sede das Empresas ⇄ Alfândega
  do Porto.
- Cada peão **começa no seu local de origem** (o Professor no Colégio, o
  Enfermeiro na Clínica etc.) e aparece sobre o mapa como retrato circular
  com a cor do personagem, visível a todos, andando casa a casa.

## Como jogar (passo a passo para a família)

1. Uma pessoa abre o jogo e toca em **Criar sala** — aparece um código de 4 letras.
2. Ela passa o código para os demais (WhatsApp serve).
3. Cada um abre o mesmo link, digita o código em **Entrar com código**,
   escreve seu nome e **escolhe seu personagem** (toque no retrato).
4. O anfitrião (quem criou a sala) toca em **Iniciar o caso** — mínimo de
   2 jogadores; 3 a 6 é o ideal.
5. Cada celular mostra **só as suas cartas**. Cartas que sobram da divisão
   aparecem como **pistas públicas**.
6. Na sua vez:
   - toque em **Rolar o dado** (o servidor sorteia de 1 a 6 e anuncia no registro);
   - **toque nas casas brilhantes** para andar, uma a uma, até gastar os pontos;
   - ao tocar num **local brilhante**, você entra nele — o movimento termina
     e a **sugestão** daquele local é liberada;
   - se você **começar o turno dentro de um local**, pode ficar e sugerir
     dali mesmo, sem rolar o dado;
   - se estiver num local com **passagem secreta** (ou tiver acabado de
     entrar nele), o botão **Usar passagem secreta** leva você direto ao
     local pareado, onde pode sugerir;
   - se não entrar em local nenhum, **passe a vez** sem sugerir.
7. Na sugestão, quem tiver uma das cartas mostra **uma, em segredo, só para
   você**. Se tiver certeza, **acuse** (dois toques; errou = está fora, mas
   continua desmentindo).
8. Use o **dossiê** na mesma tela para riscar o que já foi descartado
   (suas cartas e as públicas já vêm riscadas; cartas mostradas a você são
   riscadas automaticamente — suas marcas ficam salvas no aparelho).
9. Quem acertar o envelope (suspeito + objeto + local) vence; no fim, o
   envelope é revelado a todos.

Se a conexão cair, basta reabrir o link no mesmo aparelho: a sessão é retomada
sozinha (sala + nome salvos no navegador).

## Teste automatizado

```bash
node server.js &        # servidor no ar
node test.js            # 3 clientes simulados: sala, distribuição, sigilo,
                        # dado, passos válidos/ilegais, entrada andando,
                        # passagem secreta, sugestão/desmentido,
                        # acusação errada e certa
```

Último resultado: **todos os testes passaram** (ver `test-log.txt`), em
várias rodadas seguidas (o dado é aleatório a cada partida).

## Publicação

A cópia de publicação vive em `~/workspace/detetive/deploy-heranca/`
(sincronizada com esta pasta) e o jogo está no ar em
https://heranca-dona-marcia.onrender.com (Render gratuito, a partir do
repositório github.com/CatnipSevero/heranca-dona-marcia). A republicação é
feita pelo agente principal via navegador — basta subir os arquivos
sincronizados para o repositório que o Render reconstrói sozinho.

## Simplificações conscientes da v2 (vs. regras completas do conceito)

- **Um dado só** (o conceito clássico usa um dado de 6; mantido) e movimento
  casa a casa ortogonal — sem diagonais.
- **Objetos-assinatura (v3)**: os objetos genéricos da v1/v2 (peso de papel,
  candelabro, garrafa de rum, corda de piano, chave de boca, sino de bordo,
  frasco de tinta, tesoura de poda) saíram; cada objeto agora pertence a um
  suspeito e à sua profissão — o que também amarra cada objeto a um motivo.
- **Acusação livre**: pode ser feita em qualquer fase do próprio turno
  (não precisa estar dentro do local acusado).
- **Desmentido de jogador desconectado**: se quem deve desmentir estiver
  offline, o servidor mostra uma carta aleatória dele para a mesa não travar.
- Sem trilha sonora, sem animações além do deslize dos peões, sem modo
  solo/pass-and-play (o conceito prevê; a v2 é só a sala online).
- Salas vivem em memória: se o servidor reiniciar, as salas somem.

## Arquivos

- `server.js` — servidor + regras + tabuleiro (autoritativo; o sigilo das
  cartas e a validação dos passos moram aqui)
- `public/index.html` — cliente (uma página, celular primeiro, visual noir;
  desenha o mapa em SVG e os peões sobre ele)
- `public/img/*.webp` — retratos do elenco (de `~/workspace/detetive/img/elenco/`)
- `test.js` / `test-log.txt` — teste automatizado e seu registro
