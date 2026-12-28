# A Herança de Dona Márcia — Protótipo jogável v8.4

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

**Novidade da v4 (três pedidos do Juan após testar a v3):**
1. **Mapa fotorrealista inspirado em Bangu e Campo Grande** — a base do
   tabuleiro agora é uma arte aérea gerada por IA (quadras de telhados,
   linha de trem com estação, avenida comercial, canal), e o jogo inteiro
   ganhou imagens imersivas geradas: uma para **cada um dos 11 locais**
   (cartão do local e dossiê), uma para **cada um dos 8 objetos** (cartas e
   dossiê) e uma faixa noir para a tela inicial. Origem de cada imagem
   registrada em `public/img/CREDITOS.md`.
2. **Zoom com pinça** no tabuleiro: dois dedos no celular, roda do mouse e
   botões +/−/⌂ no computador, com arrastar para navegar ampliado (até 3,5×).
3. **Caminho percorrido, sem saltos** — o antigo "entrar" tocando no local
   foi removido. Agora o peão **percorre um caminho casa a casa**: toque
   numa casa alcançável e ele anda o trajeto inteiro, com animação passo a
   passo e **custo = comprimento do caminho** (vale dar a volta, se os
   pontos deixarem). Entrar num local é o **último passo**, sobre a casa da
   **porta**. E há **Desfazer último passo**, que devolve o ponto. O
   servidor valida o caminho inteiro; o cliente só propõe.

**Novidade da v5 (três pedidos do Juan após a v4):**
1. **Arte para todas as 27 cartas** — `card-pessoa-*`, `card-objeto-*` e
   `card-lugar-*` em `public/img/`, uma coleção só: mesma moldura noir
   sépia/dourado e um losango na cor do tipo (vermelho = Pessoa,
   verde-azulado = Objeto, dourado = Lugar). As cartas de pessoa usam o
   **retrato original emoldurado** — nenhum rosto foi gerado ou trocado;
   objetos e lugares reutilizam as artes da v4 re-graduadas no padrão.
   Origem detalhada em `public/img/CREDITOS.md`.
2. **Cartas do jogador grandes e claras** — a mão aparece em cartas
   grandes, com a arte em destaque, o nome e o selo do tipo; tocar numa
   carta abre ela **ampliada**. As pistas públicas têm o mesmo tratamento,
   um pouco menores. A carta mostrada num desmentido também aparece com a
   arte.
3. **Interface em seções explicadas** — a tela da partida é dividida em
   seções com título e uma frase dizendo para que serve cada uma:
   **O tabuleiro** (onde os peões andam), **Ações** (os botões do turno),
   **Suas cartas** (só você vê), **Pistas públicas** (todos veem),
   **Seu dossiê** (suas anotações) e **Registro da partida** (o que já
   aconteceu, sem revelar cartas). O saguão ganhou as mesmas explicações.

**Novidade da v5.1 (correção do Juan sobre as cartas da v5):** as 27 cartas
foram redesenhadas num **molde único e rígido** — mesma geometria em todas
(margens, janela de arte e faixa inferior idênticas) e ornamentos
**espelhados por construção**, acabando com a assimetria da v5. A faixa
inferior agora traz o **nome da carta gravado** em serifada dourada (nas
pessoas, o ofício vai numa segunda linha menor). As fotos das pessoas
ganharam grade quente, vinheta escura nas bordas e fusão da base com o
fundo da carta, casando com o clima noir de objetos e lugares — **sem
tocar em nenhum rosto**. E os **selos de tipo sumiram** da arte e da
interface: nada de tag "Pessoa"/"Objeto"/"Lugar" em nenhuma exibição de
carta — o tipo é óbvio pelo desenho. Script do molde:
`~/workspace/detetive/build_cards_v51.py`; detalhes em
`public/img/CREDITOS.md`.

**Novidade da v6 (pedido do Juan): MODO DE UM CELULAR SÓ (passa e repassa).**
Além do modo online de sempre (cada um no seu celular, sem nenhuma mudança),
a tela inicial agora oferece **"Criar partida neste celular"**: a partida
inteira acontece num aparelho só, que roda de mão em mão.

- **Cadastro no próprio aparelho:** quem cria a partida cadastra de 2 a 8
  jogadores ali mesmo (nome + personagem de cada um, sem repetir
  personagem) e toca em **Iniciar o caso**. Não há código de sala — um
  segundo aparelho que tente entrar pelo código é recusado.
- **Tela de transição clicável (a regra de ouro):** nenhuma informação
  privada — cartas da mão, dossiê, carta de desmentido — aparece sem antes
  passar pela transição **daquele** jogador: uma tela escura de tela cheia
  com o retrato e o nome de quem deve pegar o aparelho ("📱 Passe o celular
  para a Camila") e um botão grande ("Sou eu — mostrar minha vez"). Ao
  entrar na transição, o conteúdo privado **sai do DOM**, os modais se
  fecham e a rolagem da página trava: atrás da transição não existe nada
  do jogador anterior.
- **Fluxo do turno:** transição → tela do jogador da vez (tabuleiro, suas
  cartas, seu dossiê, suas ações) → **"Encerrar minha vez e passar o
  celular"** → transição para o próximo.
- **Sugestão e desmentido viajantes:** feita a sugestão, o aparelho viaja
  pela ordem dos jogadores. Para cada consultado: transição ("precisa
  verificar uma coisa em segredo") → tela privada de verificação — quem
  **não tem** nenhuma das três cartas confirma com um toque ("Não tenho
  nenhuma"); quem **tem** escolhe em segredo qual mostrar. Assim que
  alguém desmente, a consulta para e o aparelho volta, via transição, ao
  autor, que vê a carta numa tela "Só para você" antes de continuar a
  vez. Se ninguém desmente, o autor recebe o aviso correspondente.
  Eliminados continuam sendo consultados, como nas regras.
- **Dossiê por jogador:** cada assento tem o seu dossiê, com as marcas
  salvas no aparelho **separadas por assento** — a sessão de um nunca
  mostra as anotações de outro.
- **Acusação e fim:** a acusação acontece na tela do próprio jogador,
  durante a vez dele; a tela final (vencedor + envelope revelado) é
  pública, sem transição.
- **Se a página recarregar,** o aparelho retoma a sala sozinho e cai na
  transição de quem deve estar com ele naquele momento (inclusive no meio
  de uma consulta).

### Como o modo foi implementado (e o seu limite honesto)

- O **servidor continua sendo a autoridade**: envelope, mãos, dado,
  caminhos e a fila da consulta vivem nele, como no modo online. A sala
  local nasce com `mode: 'local'` e tem **uma única conexão, a do aparelho
  dono** (`ownerToken`/`ownerWs`); os jogadores são **assentos** (players
  sem conexão própria), e cada ação de jogo chega com `as: <token do
  assento>` — o servidor resolve o jogador por esse token e aplica as
  mesmas validações do modo online (inclusive na consulta: quem tem carta
  **não consegue** dizer que não tem; o servidor confere a mão).
- O servidor entrega ao aparelho um estado próprio, `local_state`, com a
  parte pública **e** os dados privados de todos os assentos. Quem impõe
  o sigilo entre os jogadores é o **cliente**, pela máquina de telas de
  transição descrita acima.
- **Limite honesto:** neste modo, o sigilo é garantido pelo **fluxo da
  tela**, não pela rede — é um jogo de família em volta da mesma mesa, com
  o aparelho passando de mão em mão sob os olhos de todos. Quem estiver
  com o celular na mão e resolver inspecionar o tráfego ou o código da
  página conseguiria ver os dados dos outros assentos; contra espiada
  casual — que é a ameaça real na mesa — a transição protege tudo. No
  modo online, ao contrário, cada aparelho só recebe os próprios dados.

**Novidade da v7 (pedidos do Juan sobre o visual do tabuleiro):**
1. **Véu branco sobre o mapa** — sobre a arte aérea vai uma camada branca
   bem transparente (div `#board-veil`, gradiente de ~68% a ~60% de branco):
   o bairro vira um fundo claro e discreto, com ruas e quadras apenas
   sugeridas, e os locais saltam aos olhos. A grade de casas ganhou traço
   um pouco mais firme e as passagens secretas um dourado mais escuro,
   para continuarem legíveis sobre o fundo claro.
2. **Locais com interiores visíveis** — os 11 locais deixaram de ser um
   retângulo colorido com ícone: cada um agora mostra o seu **interior**
   (`board-loc-<id>.webp`, gerado por IA no clima noir quente do jogo),
   como os cômodos do jogo clássico de dedução — o Casarão com a sala de
   estar e o baú de marinheiro, o Colégio com carteiras e lousa, a Clínica
   com maca e armário de remédios, o Trapiche com deque, barris e barco. A
   imagem ocupa a área inteira do estabelecimento, com moldura dourada
   fina, o nome numa faixa elegante na base e a porta dourada no lugar de
   sempre. A mesma imagem aparece no cartão "Você está aqui"/"X está aqui".
   As cartas (`card-*.webp`) e as artes `loc-*.webp` de outros lugares da
   interface não mudaram. Origem das imagens em `public/img/CREDITOS.md`.
3. **Correção das cartas duplicadas (a do print da família)** — a caixa da
   carta (mão, públicas, ampliada e carta mostrada no desmentido) mostra
   **só a arte da carta**, que já traz nome e profissão gravados: acabou o
   painel de legenda embaixo repetindo o nome. A única informação que a
   arte não mostra — a cor do peão de um suspeito — virou um ponto discreto
   no canto superior da carta (e uma linha curta no modal ampliado).

**Novidade da v8 (três pedidos do Juan):**
1. **Menu 📚 Coleções** — a tela inicial ganhou o botão **📚 Coleções**,
   que abre, sem precisar entrar numa sala, o arquivo do caso: a galeria
   das **27 peças** do jogo (Personagens, Objetos e Lugares), cada uma com
   a sua arte de carta. Tocar numa peça abre a leitura dela: arte grande,
   nome (e ofício, nas pessoas) e uma **história original** de 120–220
   palavras em português noir — a vinheta de cada suspeito com o seu
   segredo como atmosfera, a origem de cada objeto-assinatura, a história
   de cada estabelecimento. **Nenhuma história aponta culpado**: o envelope
   é sorteado a cada partida, então todas aprofundam motivos mantendo
   todos igualmente possíveis. Os textos vivem também fora do jogo, em
   `~/workspace/detetive/colecoes-historias.md`, para o Juan ler e
   corrigir; no cliente, são gerados a partir das fontes
   `colecoes-fonte-*.json` pelo script `build_colecoes.js`.
2. **Botão Sair em todas as telas** — saguão, cadastro local, partida (os
   dois modos) e, discretamente, as telas de transição e de carta mostrada
   do modo de um celular. Sair pede **confirmação** ("Sair da partida? O
   progresso desta partida se perde."). A saída é **limpa no servidor**
   (`leavePlayer`): se era a vez de quem saiu, a vez passa a quem vinha
   depois; se ele devia desmentir, vale o comportamento do desconectado
   (uma carta é mostrada automaticamente); se ele era quem sugeriu, a
   consulta se encerra sem revelar nada; o anfitrião que sai passa o
   posto; a sala vazia se dissolve; sobrando um investigador, ele vence.
   No modo de um celular, sair **encerra a partida local** e dissolve a
   sala. O cliente apaga a sessão salva do aparelho (`dm_session`, marcas
   da sala), então **recarregar a página depois de sair não ressuscita a
   partida**. As cartas da mão de quem saiu deixam a partida com ele.
   Reforço correlato: se a conexão de quem deve desmentir **cair**, o
   servidor agora aplica a mesma graça de 800 ms do `beginDisproof` e
   mostra uma carta automaticamente, em vez de travar a consulta.
3. **Tabuleiro mais limpo de observar** — curadoria das 11 imagens de
   interior: dez retratavam bem o seu estabelecimento e combinavam com o
   conjunto; **só o Trapiche foi refeito** (a imagem antiga era diurna e
   saturada, destoando do entardecer quente das demais) — a nova mantém a
   composição (cabana, deque, barris, redes, barco) na luz certa, com
   lampiões acesos. E os **peões de quem está dentro de um local** não
   pisam mais na mobília: enfileiram-se, menores, numa fileira ordenada a
   partir do **canto superior esquerdo interno** do estabelecimento, sem
   se sobrepor e sem tocar a faixa do nome — o interior fica limpo para
   observar os detalhes, com os personagens dentro dele. Vale nos dois
   modos; peões na rua não mudaram.

**Novidade da v8.1 (pedido do Juan, a mesma revisão feita no Godot):** as
entradas dos estabelecimentos **não são mais desenhadas sobre o local** —
o símbolo antigo (casa escura de maçaneta dourada por cima do interior)
saiu, e o interior e a faixa do nome de cada local ficam completamente
limpos. Cada porta passa a ser indicada por uma **seta dupla dourada**
(entra ⇄ sai) desenhada na **casa de rua vizinha à porta**, encostada na
borda do estabelecimento e orientada na direção da porta (horizontal ou
vertical, conforme o lado). São 24 portas e 20 setas: quatro casas de rua
são partilhadas por duas portas frente a frente (corredores entre locais
vizinhos) e recebem um marcador só, centrado, que serve às duas. Só muda
a representação: a lógica de movimento e de entrada é a mesma, e ao rolar
o dado a casa da porta continua acendendo como alcançável (o destaque
`hldoor`), sem o símbolo antigo por cima. As passagens secretas não
mudaram.

**Novidade da v8.2 (pedido do Juan):** a pele **Luxo Noturno** — que só
existia no porte Godot — chega à web: um **segundo visual completo**.
Mapa aéreo noturno de bairro nobre em preto e dourado e os 11 interiores
retraduzidos para o luxo, em `public/img/luxo/` — **as mesmas imagens do
Godot**, convertidas para WebP (nenhuma imagem nova foi gerada; origem e
pipeline em `public/img/CREDITOS.md`). Na tela inicial, o seletor
**Visual: Clássico / Luxo Noturno** troca a pele **deste aparelho**: a
escolha fica guardada nele (`localStorage`) e vale na hora, sem
recarregar. No Luxo, o véu branco vira uma **névoa escura** sobre o
mapa, a grade das ruas ganha traço dourado claro sobre o escuro, as
faixas de nome dos locais ganham letras douradas, as setas de entrada
usam halo escuro — e **todas as telas** (partida, Coleções, transições
do modo de um celular e modais) vestem painéis preto/chumbo com filetes
dourados. As artes das cartas e os retratos **não mudam** — muda a
moldura. Como a escolha é por aparelho, cada jogador vê a sua pele: dá
para estar na mesma sala com tabuleiros diferentes. Geometria, portas,
passagens e regras são **idênticas** nas duas peles — o servidor nem
fica sabendo.

**Novidade da Fase A (encomenda do Juan ao Merovingio): EDIÇÕES no
servidor e a terceira face do jogo — "O Caso do Expresso Ametista".**

- **O servidor aprendeu EDIÇÕES.** Antes havia um catálogo só (Porto
  Sereno); agora cada sala nasce numa **edição** — a criação aceita
  `edition` (padrão: `porto-sereno`) e a sala guarda a sua: mãos,
  envelope, sugestões e desmentidos leem sempre o catálogo da edição da
  sala, que viaja no estado (`edition` + `catalog`). Os lugares de uma
  edição nova ocupam **os mesmos slots** da geometria 21×17 —
  retângulos, portas e pares de passagens **não mudam**. As peles
  Clássico/Luxo continuam sendo só do cliente e só de Porto Sereno.
- **A edição Expresso Ametista** (criação original): 1958, o trem de
  luxo parado na estação de Serra Alta por um deslizamento. À
  meia-noite, **Otávio Reis, "O Grande Otávio"**, o maior ilusionista
  do país, é achado morto na suíte trancada por dentro — e a Ametista
  do Expresso, violeta de 40 quilates, sumiu do estojo de veludo.
  Oito suspeitos novos (Vera Lins, a Ilusionista; Tomás Reis, o
  Sobrinho; Madame Odette, a Vidente; Heitor Prado, o Maquinista;
  Lígia Barros, a Cantora; Dr. Anselmo Freire, o Médico; Rui Tavares,
  o Jornalista; Cecília Andrade, a Chefe do Trem), cada um com o seu
  objeto-assinatura, e 11 lugares-vagão nos slots de sempre (Suíte do
  Grande Otávio, Vagão-Biblioteca, Enfermaria, Sala de Jogos, Vagão de
  Bagagens, Cabine do Maquinista, Salão de Observação,
  Vagão-Restaurante, Cozinha, Vagão-Bar, Plataforma da Estação).
  Passagens pelos slots: Suíte ⇄ Plataforma ("o painel falso do
  ilusionista") e Sala de Jogos ⇄ Vagão de Bagagens ("o corredor de
  serviço da tripulação"). Paleta própria — **ametista profundo, creme
  e latão** — em tabuleiro e interface, aplicada quando a SALA é dessa
  edição: quem entra numa sala Ametista vê a edição, qualquer que seja
  a sua pele local de Porto Sereno. Arte toda nova e original em
  `public/img/ametista/` (mapa do trem na serra, 11 interiores, 27
  cartas no mesmo molde simétrico da v5.1 com retratos gerados de
  pessoas inventadas — nenhum rosto real; origem em
  `public/img/CREDITOS.md`, brutos em
  `~/workspace/detetive/img/ametista-raw/`, pipeline em
  `~/workspace/detetive/build_ametista.py`). As **Coleções** seguem a
  edição escolhida na tela inicial, com textos curtos de apresentação
  escritos do canon da edição.
- **As DICAS (só no Expresso Ametista — pedido expresso do Juan):** a
  partir da **2ª volta** da mesa, no início da vez de cada jogador há
  uma chance pequena (**~15%**, `HINT_CHANCE` no servidor) de ele
  receber **um bilhete anônimo**: *"Um bilhete anônimo deslizou por
  baixo da sua porta: 'O caso NÃO envolve: X. Queime depois de ler.'"*
  — X é uma carta que **não** está no envelope, **não** está na mão
  dele e **não** é pista pública. **Teto:** 1 bilhete por jogador por
  partida (2 apenas se a partida passar de 25 voltas). O bilhete é
  **privado**: online, vai só ao jogador e abre num modal; no modo de
  um celular, chega endereçado ao assento e só aparece atrás da tela
  de transição dele. O registro público anota apenas que *"um bilhete
  anônimo circulou pelo trem"* — nunca o conteúdo nem o destinatário.
  A carta do bilhete já entra riscada no dossiê de quem o recebe.
- **Hogwarts — "em breve":** o seletor da tela inicial já mostra o
  quarto botão, **🧙 Hogwarts · em breve** (Fase B, ainda não
  construída): será uma edição de fã, **só para uso da família**.

**Novidade da Fase B: a edição HOGWARTS estreia — e o jogo ganha SOM.**

- **Edição de fã — só para uso em família.** Hogwarts é uma homenagem
  de fãs para jogar em casa, **sem qualquer fim comercial** — está
  escrito no jogo (tela inicial e tela da partida), neste README e
  fora do caminho de produto. A arte é, na maior parte, **ilustração
  original** que evoca os personagens por traje e atributos; seis
  peças são **fotografias de fontes livres/abertas** (Wikimedia
  Commons, licenças Creative Commons): os retratos dos atores dos
  filmes (Snape, Voldemort, Harry, Ron e Hermione) e o cenário
  original do Escritório do Diretor no Studio Tour — crédito por
  imagem em `public/img/CREDITOS.md`.
- **O caso:** na noite de lua cheia, **Alvo Dumbledore** é encontrado
  morto ao pé da Torre de Astronomia; o castelo está selado até de
  manhã. Oito suspeitos (Dolores Umbridge, a Alta Inquisidora; Severo
  Snape, o Professor de Poções; Remo Lupin, o Professor de Defesa;
  Lord Voldemort, o Lorde das Trevas; Bellatrix Lestrange, a Comensal
  da Morte; Harry Potter, o Eleito; Ronald Weasley; Hermione Granger),
  cada um com o seu objeto-assinatura (Pena de sangue, Frasco de
  poção, Mapa do Maroto, Varinha de teixo, Adaga de prata, Capa da
  Invisibilidade, Desiluminador, Vira-Tempo), e 11 lugares nos slots
  de sempre (Escritório do Diretor, Biblioteca, Enfermaria, Grande
  Salão, Sala de Poções, Sala Precisa, Sala Comunal da Grifinória,
  Cabana do Hagrid, Torre de Astronomia, Sala de Defesa Contra as
  Artes das Trevas, Floresta Proibida). Passagens pelos slots:
  Escritório do Diretor ⇄ Floresta Proibida ("a passagem que os
  marotos conheciam") e Grande Salão ⇄ Sala de Poções ("a porta de
  serviço atrás das tapeçarias"). Paleta própria — **pedra, velas e
  verde-prata da noite**. **Sem dicas nesta edição:** os bilhetes
  anônimos continuam exclusivos do Expresso Ametista. As **Coleções**
  de Hogwarts vêm junto: 27 textos curtos do canon da edição, na
  galeria que segue a edição da tela inicial.
- **Correção de raiz (vale para todas as edições):** cada edição
  agora declara o **mapa de slots** dos seus lugares, e o servidor
  traduz slot⇄edição em todas as fronteiras (andar para fora/dentro
  de um lugar, passagens, catálogo). O tabuleiro que o cliente recebe
  já vem re-chaveado pelos ids da edição da sala. Na Fase A, os dois
  espaços de ids se misturavam: no Expresso, sair de um vagão andando
  falhava em silêncio e o tabuleiro pedia artes que não existiam.
  Em Porto Sereno as traduções são a identidade — nada muda lá. A
  suíte prova o andar completo dentro das edições novas.
- **O SOM entra no jogo (integração da Fase B).** Os ativos vivem em
  `public/audio/` (espelho de `~/workspace/detetive/audio/`, com o
  `MANIFESTO.md` registrando a origem de cada um): **narrações** de
  abertura de cada edição (o sino abre Porto Sereno, o apito abre o
  Expresso, Hogwarts entra direto na narração — voz nova, gerada com
  o mesmo motor das outras), o sussurro do bilhete, as narrações de
  desfecho (verdade revelada / fuga), **ambientes** em loop baixo
  (mar, trem e o novo **castelo** — vento noturno e coruja distante,
  sintetizado como os demais) e **efeitos** nos gestos: dado ao
  rolar, passos ao andar, porta ao entrar num lugar ou usar
  passagem, carta ao receber/mostrar, papel + sussurro quando a dica
  do Expresso chega, clique discreto na interface, acorde de tensão
  na acusação e de revelação no fim. Controles na tela inicial e na
  partida (liga/desliga + volume), **persistidos no aparelho**; o
  áudio desperta na primeira interação (regra dos navegadores) e
  nenhum som bloqueia ou atrasa ação do jogo. ⚠️ A voz da narração é
  uma voz de TTS de terceiros **sem direitos comerciais verificados**:
  uso em família, sem problema; se um dia Porto Sereno/Ametista
  virarem produto, a narração precisa ser regravada. Os efeitos e
  ambientes são síntese original, sem restrição.

**Novidade da V8.3: a vitrine da tela inicial segue a edição.**

- Trocar a edição no seletor da tela inicial agora troca **a vitrine
  inteira** — carimbo, título do caso, subtítulo, **número do caso**,
  imagem de abertura, **foto da vítima** e premissa — na hora, sem
  recarregar (antes a vitrine ficava sempre em Porto Sereno: a foto
  da Dona Márcia, o nome e o número do caso não mudavam). Os três
  conjuntos vivem no cliente (bloco `SHOWCASE`) e são aplicados por
  `applyShowcase()` a cada troca de pele/edição:
  **Porto Sereno** — como sempre foi: Dona Márcia, "A Herança de
  Dona Márcia", **CASO Nº 27**; **Expresso Ametista** — o retrato
  novo de **Otávio Reis, o Grande Otávio** (gerado no estilo da
  edição, `img/ametista/otavio.webp`), "O Caso do Expresso
  Ametista", **CASO Nº 58** (o ano do trem); **Hogwarts (de fã)** —
  a fotografia creditada de **Michael Gambon como Dumbledore**
  (Wikimedia Commons, CC BY-SA 4.0, `img/hogwarts/dumbledore.webp`),
  "Hogwarts — Edição de Fã", **CASO Nº 9¾**. Dentro das partidas
  nada muda — a sala já vestia a edição. A suíte exercita a
  alternância dos três conjuntos campo a campo (bloco v8.3).

**Novidade da V8.4 (pedido do Juan): MODO SINGLE PLAYER CONTRA IA —
em TODOS os tabuleiros.** A tela inicial ganhou **"Jogar sozinho
contra a IA"**: você escolhe a edição (Porto Sereno no Clássico ou no
Luxo Noturno, Expresso Ametista ou Hogwarts), o seu personagem,
**2 a 5 oponentes** controlados pelo computador e a **dificuldade**
(Fácil / Normal / Difícil), e a partida começa na hora — sem código de
sala e sem esperar ninguém.

- A IA joga **pelas mesmas regras e validações** de qualquer jogador,
  no servidor: rola o dado, anda casa a casa pelo tabuleiro (com
  intenção: vai para lugares que ainda não descartou, usa passagens
  secretas), sugere, desmente mostrando uma carta e **acusa** quando
  tem certeza — **acusação errada elimina a IA, sem segunda chance**,
  como qualquer um. Eliminada, ela continua desmentindo.
- Cada IA tem o **próprio caderno de eliminação** e só sabe o que um
  jogador honesto saberia: a mão dela, as pistas públicas, as cartas
  que lhe mostraram, o bilhete anônimo dela no Expresso e o que a mesa
  revela em público (quem passou numa sugestão, quem mostrou uma
  carta). Ela **nunca lê o envelope nem a mão alheia** — e o estado que
  chega ao seu aparelho continua trazendo só as suas cartas.
- **Fácil**: memória falível (esquece parte do que a mesa revela),
  joga com bastante acaso e acusa por palpite quando restam poucas
  opções — pode cair sozinha. **Normal**: caderno completo com dedução
  por eliminação; só acusa com certeza. **Difícil**: além do caderno,
  enumera todos os envelopes ainda possíveis conferindo se as cartas
  restantes cabem nas mãos dos outros sem violar nada do observado, e
  sugere para apertar o cerco.
- Os turnos da IA têm **ritmo legível** (uma ação por vez, com pausa):
  o aviso no topo diz de quem é a vez, a **mesa** mostra todos os
  investigadores (🤖 marca a IA, quem caiu fica riscado) e o registro
  conta o que ela fez, sem revelar cartas. Visual, som e narração são
  os mesmos dos outros modos; as Coleções não mudaram.
- Se você acusar errado e cair, a partida **continua entre as IAs** e
  você assiste até o envelope ser revelado. Sair encerra a partida
  solo. Recarregar a página retoma a sua sessão, como no modo online.
- Limite honesto: a IA deduz bem, mas não blefa nem lê gente — ela não
  sugere de propósito uma carta que tem para despistar, nem percebe
  hesitação. No Difícil, se a enumeração de envelopes ficar pesada
  demais numa mesa cheia, ela volta à dedução do Normal naquele turno.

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
- **Visual (v4):** sob a grade vai a arte aérea fotorrealista de um bairro
  carioca fictício inspirado em Bangu/Campo Grande (`public/img/mapa.webp`,
  339 KB); por cima, o SVG desenha a grade discreta das casas, os locais
  com nome e interior visível (v7), as setas duplas das entradas na rua
  (v8.1), as passagens e os destaques. Os peões
  deslizam sobre o conjunto. **Pinça/roda/botões ampliam até 3,5×** e o
  arrastar navega pelo mapa ampliado. **Duas peles (v8.2):** o seletor
  Visual da tela inicial troca este aparelho para o **Luxo Noturno**
  (mapa noturno e interiores de `public/img/luxo/`, névoa escura no
  lugar do véu, interface inteira em preto e dourado) — só o visual muda.
- **Movimento (v4):** o cliente calcula as casas alcançáveis (BFS) e monta
  a rota do toque; o servidor recebe o caminho (`path`), valida tudo e
  transmite o trajeto (`pawn_path`) para todos animarem o peão casa a
  casa. `undo_step` desfaz o último passo e devolve o ponto.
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
   - **toque numa casa brilhante** (ou toque casa a casa): o peão **percorre
     o caminho** até ela, passo a passo, e o custo é o comprimento do
     caminho — rotas mais longas são permitidas, se os pontos cobrirem;
   - para **entrar num local**, o caminho termina na **porta dourada** dele:
     o peão entra andando, o movimento termina e a **sugestão** daquele
     local é liberada; errou a rota? **Desfazer último passo** devolve o
     ponto e recua o peão;
   - **amplie o mapa** com a pinça (ou roda do mouse/botões +/−) para ver
     os lugares de perto; o cartão com a foto do local aparece sob o mapa;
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

### Como jogar num celular só (v6)

1. Uma pessoa abre o jogo e toca em **Criar partida neste celular**.
2. Ela cadastra todo mundo que vai jogar (nome + personagem de cada um,
   incluindo ela mesma) e toca em **Iniciar o caso**.
3. A tela de transição manda passar o aparelho para o primeiro jogador;
   ele toca em **"Sou eu — mostrar minha vez"** e joga o turno dele
   normalmente (dado, caminho, sugestão, acusação).
4. Ao terminar, ele toca em **"Encerrar minha vez e passar o celular"** —
   a transição cobre a tela e o aparelho viaja para o próximo.
5. Numa sugestão, o aparelho visita cada jogador na ordem, sempre atrás
   de uma transição: quem não tem nenhuma das cartas confirma com um
   toque; quem tem, escolhe em segredo qual mostrar. O aparelho então
   volta ao autor, que vê a carta (ou o aviso de que ninguém desmentiu)
   atrás da transição dele.
6. Cada jogador tem o **próprio dossiê** no aparelho — as marcas de um
   não aparecem para os outros.

## Teste automatizado

```bash
node server.js &        # servidor no ar
node test-solo.js       # suíte single player: partidas solo completas nas
                        # três edições e nas três dificuldades (servidor
                        # filho próprio, AI_DELAY_MS pequeno)
node test.js            # suíte online (3 clientes simulados): sala,
                        # distribuição, sigilo, dado, caminho com custo =
                        # comprimento (inclusive rota longa de propósito),
                        # desfazer passo, salto 'enter' removido/ignorado,
                        # entrada pela porta, passagem secreta,
                        # sugestão/desmentido, acusação errada e certa
                        # + suíte local v6 (1 cliente, o aparelho dono):
                        # cadastro de assentos, distribuição, rodízio de
                        # turnos, desmentido viajante em dois saltos,
                        # ninguém desmente, dossiê por assento
                        # + suíte Sair v8: saguão, partida online (fila do
                        # desmentido, vez passada, fim por abandono), modo
                        # local; e as checagens estáticas da v8 (Coleções:
                        # 27 peças com história de 120–220 palavras; Sair
                        # presente no cliente e no servidor; peões de
                        # ocupantes enfileirados no canto do local)
                        # + as estáticas da v8.2 (seletor Visual e
                        # persistência da pele; as 12 imagens do Luxo
                        # Noturno íntegras em public/img/luxo; o Clássico
                        # intacto)
                        # + a suíte da Fase A (servidores filhos nas
                        # portas 8741/8742): catálogo da edição
                        # Expresso Ametista nos mesmos slots, sugestão/
                        # desmentido na edição, e a DICA provada de
                        # forma determinística (HINT_CHANCE=1: conteúdo,
                        # teto e privacidade, online e no modo local;
                        # HINT_CHANCE=0: nenhuma; sala Porto Sereno no
                        # servidor de chance 1: nenhuma — a dica é da
                        # edição); as 47 artes de ametista/ íntegras e
                        # as Coleções da edição (27 textos curtos)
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

## Simplificações conscientes (vs. regras completas do conceito)

- **Um dado só** (o conceito clássico usa um dado de 6; mantido) e movimento
  casa a casa ortogonal — sem diagonais.
- **Rota do toque (v4)**: ao tocar numa casa distante, o cliente monta a
  rota mais curta até ela; rotas mais longas de propósito se fazem com
  toques intermediários (cada trecho é um caminho validado pelo servidor)
  ou andando casa a casa — o custo é sempre o total de passos percorridos.
  Entrar num local é compromisso: depois de pisar na porta, o movimento
  encerra e o passo de entrada não pode ser desfeito.
- **Objetos-assinatura (v3)**: os objetos genéricos da v1/v2 (peso de papel,
  candelabro, garrafa de rum, corda de piano, chave de boca, sino de bordo,
  frasco de tinta, tesoura de poda) saíram; cada objeto agora pertence a um
  suspeito e à sua profissão — o que também amarra cada objeto a um motivo.
- **Acusação livre**: pode ser feita em qualquer fase do próprio turno
  (não precisa estar dentro do local acusado).
- **Desmentido de jogador desconectado**: se quem deve desmentir estiver
  offline, o servidor mostra uma carta aleatória dele para a mesa não travar.
- Sem trilha sonora e sem animações além do deslize dos peões. (O passa
  e repassa chegou na v6 e o modo solo contra IA na v8.4 — ver acima.)
- **Sigilo do modo local (v6):** garantido pela máquina de telas de
  transição no aparelho, não pela rede — o estado completo dos assentos
  vai para o aparelho dono. Detalhes e o limite honesto na seção da v6.
- **Consulta local sem pressa, mas sem pausa:** no modo de um celular, a
  fila da consulta anda no ritmo das mãos da mesa — não há timeout nem
  desmentido automático (no modo online, jogador desconectado tem uma
  carta mostrada automaticamente para a mesa não travar).
- **Sair no meio da partida (v8):** as cartas da mão de quem saiu deixam
  a partida com ele (não voltam ao monte nem são redistribuídas); os peões
  dos suspeitos continuam no tabuleiro (sugestões ainda os movem).
- Salas vivem em memória: se o servidor reiniciar, as salas somem.

## Arquivos

- `server.js` — servidor + regras + tabuleiro (autoritativo; o sigilo das
  cartas e a validação dos passos moram aqui)
- `public/index.html` — cliente (uma página, celular primeiro, visual noir;
  desenha o mapa em SVG e os peões sobre ele)
- `public/img/*.webp` — retratos do elenco (de `~/workspace/detetive/img/elenco/`)
  + artes da v4: `mapa.webp` (base do tabuleiro), `ambiente.webp` (tela
  inicial), `loc-<local>.webp` (11 locais), `obj-<objeto>.webp` (8 objetos);
  origem de cada uma em `public/img/CREDITOS.md`; brutos gerados em
  `~/workspace/detetive/img/v4-raw/`
- `public/img/ametista/` — a arte da edição Expresso Ametista (Fase A):
  `mapa.webp`, 11 `board-loc-<slot>.webp`, 8 retratos de peão e as 27
  cartas `card-<tipo>-<id>.webp`; brutos em
  `~/workspace/detetive/img/ametista-raw/`, pipeline em
  `~/workspace/detetive/build_ametista.py`
- `test.js` / `test-log.txt` — teste automatizado e seu registro
- Coleções (v8, em `~/workspace/detetive/`): `colecoes-fonte-personagens.json`,
  `colecoes-fonte-objetos.json` e `colecoes-fonte-lugares.json` (as fontes
  das 27 histórias), `build_colecoes.js` (gera o `colecoes-historias.md` e
  injeta o bloco `COLECOES` no cliente) e `colecoes-historias.md` (o texto
  legível para o Juan revisar)
