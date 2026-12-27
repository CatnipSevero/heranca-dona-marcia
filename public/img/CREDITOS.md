# Créditos das imagens — A Herança de Dona Márcia (v8)

## Edição EXPRESSO AMETISTA (Fase A) — `ametista/` (48 arquivos)

Toda a arte da terceira face do jogo, **gerada por IA** com a ferramenta
de imagem do Muse (dez/2026), a partir de descrições originais escritas
para a edição: paleta ametista profundo, creme e latão; clima noir de
1958. **Nenhum rosto real**: os 8 personagens são pessoas inventadas,
criadas para o "Caso do Expresso Ametista". Brutos (resolução original)
em `~/workspace/detetive/img/ametista-raw/`; processamento local pelo
script `~/workspace/detetive/build_ametista.py` (PIL → WebP). Os 48
arquivos somam **3.330.546 bytes (~3,3 MB)**.

- **`ametista/mapa.webp`** (1428×1156, WebP q82) — vista aérea do trem de
  luxo parado na estação de Serra Alta à noite, névoa violeta na serra:
  a arte de base do tabuleiro da edição (a grade e os locais são camada
  do cliente, como nas outras faces).
- **`ametista/board-loc-<id>.webp`** (11, 1024×768, WebP q82) — os
  interiores dos vagões e da plataforma, vista de cima levemente
  inclinada, sem pessoas e sem texto: `suite` (a suíte de Otávio, com o
  estojo de veludo vazio sobre a penteadeira), `biblioteca`,
  `enfermaria`, `jogos`, `bagagens`, `cabine` (a cabine da locomotiva),
  `salao` (salão de observação), `restaurante`, `cozinha`, `bar`,
  `plataforma` (a estação de Serra Alta à noite).
- **`ametista/<suspeito>.webp`** (8, 320×427, WebP q84) — retratos dos
  peões e do saguão: recortes dos retratos gerados de Vera Lins, Tomás
  Reis, Madame Odette, Heitor Prado, Lígia Barros, Dr. Anselmo Freire,
  Rui Tavares e Cecília Andrade.
- **`ametista/otavio.webp`** (320×427, WebP q84) — o retrato da VÍTIMA,
  **Otávio Reis, o Grande Otávio** (v8.3): gerado por IA no mesmo estilo
  dos retratos da edição — o ilusionista de fraque e gravata-borboleta,
  a cartola na mão, o broche de ametista na lapela, diante das cortinas
  de veludo violeta do palco. É a foto da vitrine da tela inicial
  quando a edição Expresso Ametista está selecionada. Bruto em
  `img/ametista-raw/pessoa-otavio.webp`, mesmo pipeline dos peões.
- **`ametista/card-pessoa-<id>.webp` (8), `card-objeto-<id>.webp` (8),
  `card-lugar-<id>.webp` (11)** — as 27 cartas da edição no **mesmo molde
  simétrico da v5.1** (janela 540×600, faixa com nome gravado em serifada
  dourada/latão, ornamentos espelhados, **nenhum selo de tipo**), só com
  o fundo em gradiente ametista profundo no lugar do marrom noir. Fontes:
  os retratos gerados (pessoas), naturezas-mortas geradas uma a uma
  (objetos: cartola de fundo duplo, corta-charutos de prata, bola de
  cristal, chave inglesa, garrafa de champanhe, frasco de éter, câmera
  fotográfica, chave mestra) e os interiores acima (lugares).

---

## Pele Luxo Noturno na web (v8.2) — `luxo/mapa.webp` + `luxo/board-loc-<id>.webp` (12 arquivos)

A segunda pele do tabuleiro — a mesma criada para o porte Godot: bairro
nobre noturno em preto e dourado e os 11 interiores retraduzidos para o
luxo. **Nenhuma imagem nova foi gerada para a web**: estes arquivos são
conversões dos PNG que o Godot usa, guardados em
`~/workspace/detetive/godot/assets/skin_luxo/` (`mapa.png` +
`loc_<id>.png`, gerados por IA em dez/2026 para a pele Luxo Noturno),
feitas pelo script `~/workspace/detetive/build_luxo_web.py` (PIL →
WebP qualidade 82): o mapa redimensionado para 1428×1156 (o tamanho do
`mapa.webp` clássico) e os interiores na resolução nativa — o
enquadramento exato que o Godot mostra. Os 12 arquivos somam
**750.812 bytes (~733 KiB)**: `luxo/mapa.webp` com 408.476 bytes e os 11
interiores entre ~20 e ~46 KB cada. A névoa escura sobre o mapa do Luxo,
como o véu branco do Clássico, não é uma imagem: é a camada CSS
`#board-veil` sob `body.skin-luxo` no cliente.

---

## Interiores dos locais no tabuleiro (v7) — `board-loc-<id>.webp` (11 arquivos)

Imagens novas geradas por IA com a ferramenta de imagem do Muse
(dez/2026), uma por local, no espírito dos cômodos do jogo clássico de
dedução: vista de cima/levemente inclinada do INTERIOR do estabelecimento,
clima noir quente e dourado, **sem texto embutido e sem pessoas** (os nomes
continuam sendo camada do cliente). Brutos em
`~/workspace/detetive/img/v7-raw/`; processadas com PIL para 1024×768
(recorte central 4:3) em WebP qualidade 82 (~130–230 KB cada).

| Arquivo | Conteúdo |
|---|---|
| `board-loc-casarao.webp` | Casarão das Marés — sala de estar com sofás, lareira e o baú de marinheiro ao centro |
| `board-loc-colegio.webp` | Colégio Farol do Saber — sala de aula com carteiras, lousa vazia e globo |
| `board-loc-clinica.webp` | Clínica Boa Maré — sala de exame com maca e armário de remédios |
| `board-loc-cartorio.webp` | Cartório de Notas — escrivaninhas e prateleiras de livros de registro |
| `board-loc-churrascaria.webp` | Churrascaria Brasa do Porto — grelha com espetos sobre a brasa e mesas rústicas |
| `board-loc-sede.webp` | Sede das Empresas — escritório anos 1950 com máquinas de escrever |
| `board-loc-alfandega.webp` | Alfândega do Porto — balcões, caixas, barris e balança de latão |
| `board-loc-consultorio.webp` | Consultório Serena — divã, poltronas e estante de livros |
| `board-loc-escritorio.webp` | Escritório do Casarão — escrivaninha, estante e globo terrestre |
| `board-loc-restaurante.webp` | Restaurante Sabor do Porto — mesas postas e balcão de serviço |
| `board-loc-trapiche.webp` | Trapiche do Porto — deque de madeira, barris, redes e o barco atracado |

**Curadoria da v8:** as 11 imagens foram revistas uma a uma (o local está
certo? o estilo combina com o conjunto?). Dez passaram como estavam.
**Só o `board-loc-trapiche.webp` foi refeito**: a versão da v7 era diurna,
de céu azul e cores saturadas de cartão-postal, destoando do entardecer
quente e dourado das outras dez. A nova versão foi gerada por IA a partir
da composição da antiga (cabana de tábuas, deque, barris, redes de pesca e
o barco atracado), agora em crepúsculo profundo com lampiões acesos e a
mesma luz dourada do conjunto. Bruto em `~/workspace/detetive/img/v8-raw/`;
processada com o mesmo pipeline (PIL, recorte central 4:3, 1024×768, WebP
qualidade 82).

O véu branco sobre `mapa.webp` não é uma imagem: é uma camada CSS
(`#board-veil`, gradiente branco de ~68% a ~60% de opacidade) aplicada no
cliente sobre a arte aérea.

---

## Artes de carta (v5.1) — `card-<tipo>-<id>.webp` (27 arquivos)

Redesenho das cartas da V5 a pedido do Juan ("feias e assimétricas"; fora
os selos de tipo), composto localmente pelo script `build_cards_v51.py`
(masters PNG em `~/workspace/detetive/img/v51-raw/`):

- **Molde único e rígido, idêntico nas 27 cartas:** mesmas margens, mesma
  janela de arte (540×600, recorte cover com ponto focal — rosto nas
  pessoas, motivo centrado nas demais), mesma faixa inferior. Os
  ornamentos da faixa (linha — losango — linha) são desenhados com a mesma
  geometria dos dois lados do eixo central: espelhados por construção.
- **Nome gravado na carta:** a faixa inferior traz o nome da carta em
  serifada dourada (Noto Serif Display Bold, caixa alta com espaçamento
  entre letras, centrado); nas pessoas, o ofício vai numa segunda linha
  menor (Noto Serif Italic). **Nenhum selo, tag ou losango de tipo** na
  arte nem na interface — o tipo é óbvio pelo desenho.
- **Pessoas (8):** o RETRATO ORIGINAL de cada um, com o grade quente da
  coleção, vinheta escura nas bordas e fusão gradual da base da foto com o
  fundo escuro da carta, para casar com o clima noir de objetos e lugares.
  Nenhum rosto foi gerado, redesenhado ou editado localmente — a pessoa
  continua reconhecível.
- **Objetos (8) e Lugares (11):** as artes `obj-*.webp` / `loc-*.webp` da
  V4 (geradas por IA), re-graduadas no mesmo padrão (grade, vinheta e
  fusão da base).

---

## Artes de carta (v5) — substituídas pela v5.1

Coleção anterior, com a mesma origem das artes (retratos originais e
artes da V4), moldura comum e losango na cor do tipo na faixa inferior —
o losango e a faixa vazia foram removidos na v5.1.

Coleção única criada em dez/2026 com moldura noir sépia/dourado comum
(fundo escuro texturizado, dupla borda dourada, vinheta, grão e losango na
cor do tipo: vermelho = Pessoa, verde-azulado = Objeto, dourado = Lugar),
composta localmente pelo script `build_cards_v5.py` (masters PNG em
`~/workspace/detetive/img/v5-raw/`):

- **Pessoas (8)** — `card-pessoa-juan/caio/camila/izaias/lorena/duth/adriana/maria-claudia.webp`:
  o RETRATO ORIGINAL de cada um (os mesmos arquivos do elenco, ver abaixo),
  apenas emoldurado e com um grade quente leve e uniforme. Nenhum rosto foi
  gerado, redesenhado ou substituído — a pessoa continua reconhecível.
- **Objetos (8)** — `card-objeto-*.webp`: as artes `obj-*.webp` da V4
  (geradas por IA), re-graduadas e emolduradas no padrão da coleção.
- **Lugares (11)** — `card-lugar-*.webp`: as artes `loc-*.webp` da V4
  (geradas por IA), re-graduadas e emolduradas no padrão da coleção.

---

# Créditos das imagens (v4)

Registro de origem das imagens do jogo, para o dia em que o projeto pensar
em ser comercial. Todas as imagens abaixo foram **geradas por IA** com a
ferramenta de imagem do Muse (dez/2026), a partir de descrições originais —
nenhuma é fotografia de banco de imagens, nenhuma contém marcas reais,
rostos de pessoas reais ou texto legível. Os arquivos brutos (resolução
original) estão guardados em `~/workspace/detetive/img/v4-raw/`.

| Arquivo | Conteúdo | Origem |
|---|---|---|
| `mapa.webp` | Vista aérea fotorrealista de bairro carioca fictício (inspirado em Bangu/Campo Grande: telhados, linha de trem com estação, avenida comercial, canal) — arte de base do tabuleiro | Gerada por IA |
| `ambiente.webp` | Rua de pedra molhada à noite, cidade portuária fictícia, clima noir — faixa das telas iniciais | Gerada por IA |
| `loc-casarao.webp` | Casarão das Marés — fachada de casarão colonial ao entardecer | Gerada por IA |
| `loc-colegio.webp` | Colégio Farol do Saber — fachada de escola pública brasileira | Gerada por IA |
| `loc-clinica.webp` | Clínica Boa Maré — sala de exame de clínica de bairro | Gerada por IA |
| `loc-sede.webp` | Sede das Empresas — escritório antigo com vista para o porto | Gerada por IA |
| `loc-alfandega.webp` | Alfândega do Porto — galpão aduaneiro com caixas e empilhadeira | Gerada por IA |
| `loc-consultorio.webp` | Consultório Serena — sala de atendimento de psicologia | Gerada por IA |
| `loc-churrascaria.webp` | Churrascaria Brasa do Porto — espetos sobre a brasa | Gerada por IA |
| `loc-escritorio.webp` | Escritório do Casarão — escritório/biblioteca do casarão, com cofre | Gerada por IA |
| `loc-restaurante.webp` | Restaurante Sabor do Porto — salão e cozinha aberta à noite | Gerada por IA |
| `loc-trapiche.webp` | Trapiche do Porto — píer de madeira e barcos na hora dourada | Gerada por IA |
| `loc-cartorio.webp` | Cartório de Notas — cartório antigo, estantes de livros de registro | Gerada por IA |
| `obj-apagador.webp` | Apagador de madeira sobre a lousa (natureza-morta noir) | Gerada por IA |
| `obj-seringa.webp` | Seringa com ácido — seringa de vidro vintage em bandeja de aço | Gerada por IA |
| `obj-caneta.webp` | Caneta-tinteiro de ouro sobre documentos antigos | Gerada por IA |
| `obj-papelada.webp` | Papelada alfandegária amarrada, com carimbos borrados e lupa | Gerada por IA |
| `obj-carimbo.webp` | Carimbo de receita controlada sobre receituário | Gerada por IA |
| `obj-espeto.webp` | Espeto de churrasco sobre brasas | Gerada por IA |
| `obj-cloche.webp` | Cloche de prata sobre bandeja, à luz de vela | Gerada por IA |
| `obj-rolo.webp` | Rolo de macarrão com farinha e massa | Gerada por IA |
| `*.webp` (retratos: juan, caio, camila, izaias, lorena, pai, adriana, maria-claudia, avo) | Retratos do elenco da família | Recebidos da família via conexão Muse (Mestre), dez/2026 — uso privado/familiar |

## Edição Hogwarts — edição de fã (Fase B)

**Edição de fã — só para uso em família, sem qualquer fim comercial.**
A maior parte das artes abaixo é ilustração ORIGINAL gerada por IA que
evoca os personagens por traje, objetos e ambientes. Sete peças são
FOTOGRAFIAS de fontes livres/abertas (Wikimedia Commons, licenças
Creative Commons), creditadas uma a uma nas linhas próprias abaixo —
os retratos dos atores que interpretam os personagens nos filmes, o
retrato da vítima (o Dumbledore de Michael Gambon) e o cenário
original do Escritório do Diretor. Fora do caminho de produto.

| Arquivo | Conteúdo | Origem |
|---|---|---|
| `hogwarts/mapa.webp` | O castelo sobre o penhasco à noite, sob a lua cheia: lago, cabana do guarda-caça com canteiro de abóboras e a floresta ao fundo — vista alta servindo à mesma grade 21×17 | Gerada por IA |
| `hogwarts/board-loc-*.webp` (10, sem a diretoria) | Interiores: biblioteca com Seção Reservada, enfermaria, grande salão de velas flutuantes, masmorra de poções, sala precisa de esconderijos, sala comunal escarlate, cabana rústica, torre de astronomia com telescópios, sala de defesa com esqueleto de dragão, floresta proibida ao luar | Geradas por IA |
| `hogwarts/card-pessoa-umbridge.webp`, `hogwarts/umbridge.webp` | Dolores Umbridge — ilustração original: cardigã rosa, laço, pratos de gatinhos ao fundo, pena na mão (sem rosto de atriz) | Gerada por IA |
| `hogwarts/card-pessoa-lupin.webp`, `hogwarts/lupin.webp` | Remo Lupin — ilustração original: professor de remiendos e cicatrizes sob a lua cheia, maleta surrada (sem rosto de ator) | Gerada por IA |
| `hogwarts/card-pessoa-bellatrix.webp`, `hogwarts/bellatrix.webp` | Bellatrix Lestrange — ilustração original: cabelos escuros e selvagens, vestido de veludo negro, adaga de prata (sem rosto de atriz) | Gerada por IA |
| `hogwarts/card-pessoa-snape.webp`, `hogwarts/snape.webp` | Severo Snape — fotografia de **Alan Rickman**, o Snape dos filmes (retrato, 2011; original 1071×1475) | Foto de Marie-Lan Nguyen, **CC BY 2.0**, via Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Alan_Rickman_January_2011.jpg — Personagem © Warner Bros./Wizarding World (J.K. Rowling). Uso exclusivamente familiar, sem fins comerciais — edição de fã |
| `hogwarts/card-pessoa-voldemort.webp`, `hogwarts/voldemort.webp` | Lord Voldemort — fotografia de **Ralph Fiennes**, o Voldemort dos filmes (retrato, 2024; original 1710×2400) | Foto de Steve Disenhof, **CC BY-SA 4.0**, via Wikimedia Commons: https://commons.wikimedia.org/wiki/File:3_Oct_Red_Carpet_-_Fiennes_-_Steve_Disenhof_(8).jpg — Personagem © Warner Bros./Wizarding World (J.K. Rowling). Uso exclusivamente familiar, sem fins comerciais — edição de fã |
| `hogwarts/card-pessoa-harry.webp`, `hogwarts/harry.webp` | Harry Potter — fotografia de **Daniel Radcliffe**, o Harry dos filmes (estreia de Relíquias da Morte, 2010; original 1945×2391) | Foto de Joella Marano, **CC BY-SA 2.0**, via Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Daniel_Radcliffe_2010.jpg — Personagem © Warner Bros./Wizarding World (J.K. Rowling). Uso exclusivamente familiar, sem fins comerciais — edição de fã |
| `hogwarts/card-pessoa-ron.webp`, `hogwarts/ron.webp` | Ronald Weasley — fotografia de **Rupert Grint**, o Ron dos filmes (nov/2010; original 1596×2326) | Foto de Joella Marano, **CC BY 2.0**, via Wikimedia Commons: https://commons.wikimedia.org/wiki/File:RupertGrintNov2010.jpg — Personagem © Warner Bros./Wizarding World (J.K. Rowling). Uso exclusivamente familiar, sem fins comerciais — edição de fã |
| `hogwarts/card-pessoa-hermione.webp`, `hogwarts/hermione.webp` | Hermione Granger — fotografia de **Emma Watson**, a Hermione dos filmes (nov/2010; original 1165×1649) | Foto de Joella Marano, **CC BY 2.0**, via Wikimedia Commons: https://commons.wikimedia.org/wiki/File:EmmaWatsonNov2010-2.jpg — Personagem © Warner Bros./Wizarding World (J.K. Rowling). Uso exclusivamente familiar, sem fins comerciais — edição de fã |
| `hogwarts/board-loc-diretoria.webp`, `hogwarts/card-lugar-diretoria.webp` | Escritório do Diretor — fotografia do **cenário original** do escritório de Dumbledore no Warner Bros. Studio Tour London (escrivaninha, Fawkes no poleiro, estantes; original 6000×4000) | Foto de S. Perquin, **CC BY-SA 4.0**, via Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Dumbledore%27s_office_(2025).jpg — Cenário/personagens © Warner Bros./Wizarding World (J.K. Rowling). Uso exclusivamente familiar, sem fins comerciais — edição de fã |
| `hogwarts/dumbledore.webp` | Alvo Dumbledore, a VÍTIMA (v8.3) — fotografia de **Michael Gambon caracterizado como Dumbledore** nos bastidores de *Harry Potter e o Enigma do Príncipe* (original 216×320; enquadrada em cabeça e ombros — a foto da vitrine da tela inicial quando a edição Hogwarts está selecionada) | Foto de AaronTruss1989, **CC BY-SA 4.0**, via Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Michael_Gambon_on_the_set_of_Harry_Potter_and_the_Half_Blood_Prince.png — Personagem © Warner Bros./Wizarding World (J.K. Rowling). Uso exclusivamente familiar, sem fins comerciais — edição de fã |
| `hogwarts/card-objeto-*.webp` (8) | Naturezas-mortas dos objetos-assinatura: pena de sangue sobre pergaminho, frasco de poção verde, mapa de pergaminho, varinha de teixo, adaga de prata, capa prateada fluida, desiluminador de prata, vira-tempo de ouro | Geradas por IA |
| `hogwarts/card-lugar-*.webp` (11) | As cartas dos lugares, reaproveitando os interiores acima no molde simétrico da edição | Geradas por IA + pipeline |

Pipeline: brutos em `~/workspace/detetive/img/hogwarts-raw/`, montagem
em `~/workspace/detetive/build_hogwarts.py` (molde simétrico da v5.1,
fundo em gradiente verde-pedra profundo, gravação em verde-prata).

## Áudio do jogo (Fase B) — pasta `public/audio/`

Espelho dos ativos de `~/workspace/detetive/audio/`; a origem completa
de cada arquivo (motor de voz, método de síntese, textos das
narrações) está em `~/workspace/detetive/audio/MANIFESTO.md`.
Em resumo: narrações geradas por TTS (voz de catálogo pt-BR — **sem
direitos comerciais verificados**; uso em família); efeitos e
ambientes sintetizados por código (numpy/scipy), originais e sem
restrição. Novos da Fase B: `narracao/hogwarts-intro` (a abertura da
edição de fã) e `ambience/castelo` (vento noturno + coruja distante).
