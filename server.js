'use strict';
/*
 * A Herança de Dona Márcia — protótipo v6
 * Servidor autoritativo, zero dependências (HTTP + WebSocket implementados à mão).
 * v2: TABULEIRO visível de Porto Sereno (grade 21×17), DADO de 6 lados e
 * LOCOMOÇÃO casa a casa validada no servidor, com passagens secretas funcionais.
 * v3: profissões e objetos-assinatura redefinidos pelo Juan — cada suspeito tem
 * o seu objeto, os 11 locais ganharam os nomes novos e a passagem secreta nova
 * liga a Sede das Empresas à Alfândega do Porto.
 * v4 (pedidos do Juan após testar a v3): MAPA fotorrealista inspirado em
 * Bangu/Campo Grande (arte gerada, camada do cliente), ZOOM com pinça no
 * cliente e CAMINHO PERCORRIDO de verdade — nada de "entrar" pulando: o
 * jogador propõe um caminho casa a casa (msg 'path'), o servidor valida
 * adjacência, casas caminháveis e custo = comprimento do caminho (rotas
 * longas de propósito são permitidas, se couberem nos pontos do dado),
 * transmite o trajeto ('pawn_path') para os clientes animarem o peão, e
 * entrar num local é o último passo do caminho, sobre a casa da PORTA.
 * 'undo_step' desfaz o último passo e devolve o ponto. O antigo salto
 * 'enter' foi REMOVIDO.
 * v5 (pedidos do Juan após a v4): ARTES DE CARTA para as 27 cartas
 * (card-<tipo>-<id>.webp em public/img, coleção única noir; pessoas usam o
 * retrato original emoldurado — rosto nunca gerado/trocado), CARTAS DO
 * JOGADOR GRANDES com toque para ampliar, e a tela da partida dividida em
 * SEÇÕES nomeadas e explicadas (Tabuleiro, Ações, Suas cartas, Pistas
 * públicas, Seu dossiê, Registro da partida). Sem mudança de regras: o
 * servidor é o mesmo; só o cliente e as imagens mudaram.
 * v6 (pedido do Juan): MODO DE UM CELULAR SÓ (passa e repassa). A sala
 * nasce com mode:'local' e tem UMA conexão dona (ownerWs/ownerToken); os
 * jogadores são ASSENTOS (players sem ws) cadastrados pelo aparelho. Toda
 * ação de jogo no modo local chega com 'as': token do assento, e o
 * servidor resolve o jogador por ele — as regras são as mesmas. O estado
 * vai só para a conexão dona, como 'local_state', com os dados privados
 * POR ASSENTO; o sigilo entre jogadores é imposto pelo CLIENTE, pela
 * máquina de telas de transição (ver README — limite honesto do modo).
 * O desmentido local (beginLocalDisproof/'disprove_check') visita TODOS
 * os jogadores na ordem: quem não tem nenhuma das três confirma ("não
 * tenho"), quem tem escolhe qual mostrar; a carta volta ao autor em
 * room.lastShown, dentro do estado, e só a tela dele a revela.
 * Fase A (v9): EDIÇÕES. O servidor passa a ter mais de um catálogo: cada
 * sala nasce numa edição (a criação aceita 'edition'; padrão
 * 'porto-sereno'). Os lugares de uma edição nova ocupam OS MESMOS SLOTS
 * da geometria 21×17 — retângulos, portas e pares de passagens NÃO
 * mudam. Nova edição: 'expresso-ametista' — "O Caso do Expresso
 * Ametista" (1958), com o sistema de DICAS: bilhetes anônimos raros e
 * privados, só nessa edição (ver maybeHint). As peles Clássico/Luxo
 * continuam sendo só do cliente e só de Porto Sereno.
 * V8.4: MODO SINGLE PLAYER CONTRA IA em todas as edições — sala
 * mode:'solo', humano pelo fluxo online de sempre e oponentes ai:true
 * dirigidos no servidor (ver bloco "MODO SINGLE PLAYER CONTRA IA").
 * Quarta edição (pedido do Juan): 'amethyst-express-en' — o Expresso
 * Ametista TODO EM INGLÊS, edição pedagógica para aluno brasileiro.
 * Mesmos ids, imagens, slots e passagens da edição em português, com
 * dicas ligadas; catálogo e TODOS os textos gerados pelo servidor em
 * inglês (helper tr(room, pt, en); as outras edições não mudam). O
 * estado público expõe editionLang para o cliente traduzir a tela.
 * Estado das salas em memória. Uso privado/familiar.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 8734;
const PUBLIC = path.join(__dirname, 'public');

/* ---------------- Dados do jogo (fontes: personagens.md + conceito) ---------------- */

const SUSPECTS = [
  { id: 'juan',         name: 'Juan',         role: 'o Professor',    color: '#333333', colorName: 'preto',    origin: 'colegio',      img: 'juan.webp' },
  { id: 'caio',         name: 'Caio',         role: 'o Enfermeiro',   color: '#7a4a21', colorName: 'marrom',   origin: 'clinica',      img: 'caio.webp' },
  { id: 'camila',       name: 'Camila',       role: 'a Administradora', color: '#e77fa2', colorName: 'rosa',    origin: 'sede',         img: 'camila.webp' },
  { id: 'izaias',       name: 'Izaías',       role: 'o Trainee de Comex', color: '#e8e8e8', colorName: 'branco', origin: 'alfandega',    img: 'izaias.webp' },
  { id: 'lorena',       name: 'Lorena',       role: 'a Psicóloga',    color: '#c1272d', colorName: 'vermelho', origin: 'consultorio',  img: 'lorena.webp' },
  { id: 'duth',         name: 'Duth',         role: 'o Churrasqueiro',color: '#2e7d32', colorName: 'verde',    origin: 'churrascaria', img: 'pai.webp' },
  { id: 'adriana',      name: 'Adriana',      role: 'a Governanta',   color: '#d9a400', colorName: 'amarelo',  origin: 'escritorio',   img: 'adriana.webp' },
  { id: 'maria-claudia',name: 'Maria Cláudia',role: 'a Cozinheira',   color: '#2456a6', colorName: 'azul',     origin: 'restaurante',  img: 'maria-claudia.webp' },
];

// 8 objetos — os objetos-assinatura de cada suspeito (v3, decisão do Juan).
const OBJECTS = [
  { id: 'apagador', name: 'Apagador de madeira' },
  { id: 'seringa',  name: 'Seringa com ácido' },
  { id: 'caneta',   name: 'Caneta-tinteiro de ouro' },
  { id: 'papelada', name: 'Papelada alfandegária' },
  { id: 'carimbo',  name: 'Carimbo de receita controlada' },
  { id: 'espeto',   name: 'Espeto de churrasco' },
  { id: 'cloche',   name: 'Cloche de prata' },
  { id: 'rolo',     name: 'Rolo de macarrão' },
];

const LOCATIONS = [
  { id: 'casarao',      name: 'Casarão das Marés' },
  { id: 'colegio',      name: 'Colégio Farol do Saber' },
  { id: 'clinica',      name: 'Clínica Boa Maré' },
  { id: 'sede',         name: 'Sede das Empresas' },
  { id: 'alfandega',    name: 'Alfândega do Porto' },
  { id: 'consultorio',  name: 'Consultório Serena' },
  { id: 'churrascaria', name: 'Churrascaria Brasa do Porto' },
  { id: 'escritorio',   name: 'Escritório do Casarão' },
  { id: 'restaurante',  name: 'Restaurante Sabor do Porto' },
  { id: 'trapiche',     name: 'Trapiche do Porto' },
  { id: 'cartorio',     name: 'Cartório de Notas' },
];

// Passagens secretas de Porto Sereno (pares).
const PASSAGES = [ ['casarao', 'trapiche'], ['sede', 'alfandega'] ];

/* ============ Fase A: edição EXPRESSO AMETISTA ============
 * "O Caso do Expresso Ametista" (1958) — criação original encomendada
 * pelo Juan ao Merovingio. O Expresso Ametista, trem de luxo, está
 * parado na estação de Serra Alta por um deslizamento; ninguém sai até
 * de manhã. À meia-noite, Otávio Reis, "O Grande Otávio", o maior
 * ilusionista do país, é achado morto na sua suíte, trancada por dentro;
 * a Ametista do Expresso — violeta de 40 quilates que ele exibia ao
 * fechar cada espetáculo — sumiu do estojo de veludo. Otávio NÃO é
 * carta: é a moldura da edição.
 * Os 11 lugares ocupam OS MESMOS SLOTS de Porto Sereno, nesta ordem:
 *   suite=Casarão, biblioteca=Colégio, enfermaria=Clínica, jogos=Sede,
 *   bagagens=Alfândega, cabine=Consultório, salao=Escritório,
 *   restaurante=Restaurante, cozinha=Churrascaria, bar=Cartório,
 *   plataforma=Trapiche.
 * Passagens pelos slots: Suíte ⇄ Plataforma ("o painel falso do
 * ilusionista") e Sala de Jogos ⇄ Vagão de Bagagens ("o corredor de
 * serviço da tripulação"). */
const AMETISTA_SUSPECTS = [
  { id: 'vera',    name: 'Vera Lins',        role: 'a Ilusionista',  color: '#c1272d', colorName: 'vermelho', origin: 'suite',       img: 'ametista/vera.webp' },
  { id: 'tomas',   name: 'Tomás Reis',       role: 'o Sobrinho',     color: '#2456a6', colorName: 'azul',     origin: 'jogos',       img: 'ametista/tomas.webp' },
  { id: 'odette',  name: 'Madame Odette',    role: 'a Vidente',      color: '#7b2d8b', colorName: 'roxo',     origin: 'salao',       img: 'ametista/odette.webp' },
  { id: 'heitor',  name: 'Heitor Prado',     role: 'o Maquinista',   color: '#2e7d32', colorName: 'verde',    origin: 'cabine',      img: 'ametista/heitor.webp' },
  { id: 'ligia',   name: 'Lígia Barros',     role: 'a Cantora',      color: '#e77fa2', colorName: 'rosa',     origin: 'bar',         img: 'ametista/ligia.webp' },
  { id: 'anselmo', name: 'Dr. Anselmo Freire', role: 'o Médico',     color: '#7a4a21', colorName: 'marrom',   origin: 'enfermaria',  img: 'ametista/anselmo.webp' },
  { id: 'rui',     name: 'Rui Tavares',      role: 'o Jornalista',   color: '#8a8a8a', colorName: 'cinza',    origin: 'biblioteca',  img: 'ametista/rui.webp' },
  { id: 'cecilia', name: 'Cecília Andrade',  role: 'a Chefe do Trem', color: '#d9a400', colorName: 'amarelo', origin: 'plataforma',  img: 'ametista/cecilia.webp' },
];

// 8 objetos — os objetos-assinatura de cada suspeito do Expresso.
const AMETISTA_OBJECTS = [
  { id: 'cartola',       name: 'Cartola de fundo duplo' },
  { id: 'corta-charutos', name: 'Corta-charutos de prata' },
  { id: 'bola',          name: 'Bola de cristal' },
  { id: 'chave-inglesa', name: 'Chave inglesa' },
  { id: 'champanhe',     name: 'Garrafa de champanhe' },
  { id: 'eter',          name: 'Frasco de éter' },
  { id: 'camera',        name: 'Câmera fotográfica' },
  { id: 'chave-mestra',  name: 'Chave mestra' },
];

const AMETISTA_LOCATIONS = [
  { id: 'suite',       name: 'Suíte do Grande Otávio' },
  { id: 'biblioteca',  name: 'Vagão-Biblioteca' },
  { id: 'enfermaria',  name: 'Enfermaria' },
  { id: 'jogos',       name: 'Sala de Jogos' },
  { id: 'bagagens',    name: 'Vagão de Bagagens' },
  { id: 'cabine',      name: 'Cabine do Maquinista' },
  { id: 'salao',       name: 'Salão de Observação' },
  { id: 'restaurante', name: 'Vagão-Restaurante' },
  { id: 'cozinha',     name: 'Cozinha' },
  { id: 'bar',         name: 'Vagão-Bar' },
  { id: 'plataforma',  name: 'Plataforma da Estação' },
];

// Passagens secretas do Expresso Ametista (pelos slots, como em Porto Sereno).
const AMETISTA_PASSAGES = [ ['suite', 'plataforma'], ['jogos', 'bagagens'] ];

/* ============ Quarta edição: AMETHYST EXPRESS — ENGLISH EDITION ============
 * Edição pedagógica TODO EM INGLÊS (pedido do Juan): o mesmo caso do
 * Expresso Ametista, com os MESMOS ids de suspeitos/objetos/locais,
 * as MESMAS imagens (img ametista/...), origens, cores, slots,
 * passagens e o sistema de dicas — só a língua muda. Nomes próprios
 * ficam; papéis, objetos, lugares e nomes de cor vão em inglês claro
 * para o aluno brasileiro. Nenhuma carta ganha selo de tipo (regra da
 * casa), como nas outras edições. */
const AMETHYST_EN_SUSPECTS = [
  { id: 'vera',    name: 'Vera Lins',          role: 'the Illusionist',    color: '#c1272d', colorName: 'red',    origin: 'suite',      img: 'ametista/vera.webp' },
  { id: 'tomas',   name: 'Tomás Reis',         role: 'the Nephew',         color: '#2456a6', colorName: 'blue',   origin: 'jogos',      img: 'ametista/tomas.webp' },
  { id: 'odette',  name: 'Madame Odette',      role: 'the Fortune Teller', color: '#7b2d8b', colorName: 'purple', origin: 'salao',      img: 'ametista/odette.webp' },
  { id: 'heitor',  name: 'Heitor Prado',       role: 'the Train Engineer', color: '#2e7d32', colorName: 'green',  origin: 'cabine',     img: 'ametista/heitor.webp' },
  { id: 'ligia',   name: 'Lígia Barros',       role: 'the Singer',         color: '#e77fa2', colorName: 'pink',   origin: 'bar',        img: 'ametista/ligia.webp' },
  { id: 'anselmo', name: 'Dr. Anselmo Freire', role: 'the Doctor',         color: '#7a4a21', colorName: 'brown',  origin: 'enfermaria', img: 'ametista/anselmo.webp' },
  { id: 'rui',     name: 'Rui Tavares',        role: 'the Journalist',     color: '#8a8a8a', colorName: 'gray',   origin: 'biblioteca', img: 'ametista/rui.webp' },
  { id: 'cecilia', name: 'Cecília Andrade',    role: 'the Train Chief',    color: '#d9a400', colorName: 'yellow', origin: 'plataforma', img: 'ametista/cecilia.webp' },
];

const AMETHYST_EN_OBJECTS = [
  { id: 'cartola',        name: 'Trick Top Hat' },
  { id: 'corta-charutos', name: 'Silver Cigar Cutter' },
  { id: 'bola',           name: 'Crystal Ball' },
  { id: 'chave-inglesa',  name: 'Wrench' },
  { id: 'champanhe',      name: 'Champagne Bottle' },
  { id: 'eter',           name: 'Bottle of Ether' },
  { id: 'camera',         name: 'Camera' },
  { id: 'chave-mestra',   name: 'Master Key' },
];

const AMETHYST_EN_LOCATIONS = [
  { id: 'suite',       name: "The Great Otávio's Suite" },
  { id: 'biblioteca',  name: 'Library Car' },
  { id: 'enfermaria',  name: 'Infirmary' },
  { id: 'jogos',       name: 'Game Room' },
  { id: 'bagagens',    name: 'Baggage Car' },
  { id: 'cabine',      name: "Engineer's Cabin" },
  { id: 'salao',       name: 'Observation Lounge' },
  { id: 'restaurante', name: 'Dining Car' },
  { id: 'cozinha',     name: 'Kitchen' },
  { id: 'bar',         name: 'Bar Car' },
  { id: 'plataforma',  name: 'Station Platform' },
];

/* ============ Fase B: edição HOGWARTS (edição de FÃ) ============
 * EDIÇÃO DE FÃ, 100% para uso em família, sem qualquer fim comercial
 * — enquadramento expresso do Juan. Na noite de lua cheia, Alvo
 * Dumbledore é encontrado morto ao pé da Torre de Astronomia; o
 * castelo está selado até de manhã. SEM dicas nesta edição (os
 * bilhetes são exclusivos do Expresso Ametista).
 * Os 11 lugares ocupam OS MESMOS SLOTS, nesta ordem:
 *   diretoria=Casarão, biblioteca=Colégio, enfermaria=Clínica,
 *   salao=Sede, pocoes=Alfândega, precisa=Consultório, comunal=
 *   Escritório, cabana=Restaurante, astronomia=Churrascaria,
 *   defesa=Cartório, floresta=Trapiche.
 * Passagens pelos slots: Escritório do Diretor ⇄ Floresta Proibida
 * ("a passagem que os marotos conheciam") e Grande Salão ⇄ Sala de
 * Poções ("a porta de serviço atrás das tapeçarias"). */
const HOGWARTS_SUSPECTS = [
  { id: 'umbridge',  name: 'Dolores Umbridge', role: 'a Alta Inquisidora',   color: '#e77fa2', colorName: 'rosa',     origin: 'diretoria',  img: 'hogwarts/umbridge.webp' },
  { id: 'snape',     name: 'Severo Snape',     role: 'o Professor de Poções', color: '#333333', colorName: 'preto',    origin: 'pocoes',     img: 'hogwarts/snape.webp' },
  { id: 'lupin',     name: 'Remo Lupin',       role: 'o Professor de Defesa', color: '#7a4a21', colorName: 'marrom',   origin: 'defesa',     img: 'hogwarts/lupin.webp' },
  { id: 'voldemort', name: 'Lord Voldemort',   role: 'o Lorde das Trevas',    color: '#2e7d32', colorName: 'verde',    origin: 'floresta',   img: 'hogwarts/voldemort.webp' },
  { id: 'bellatrix', name: 'Bellatrix Lestrange', role: 'a Comensal da Morte', color: '#7b2d8b', colorName: 'roxo',    origin: 'astronomia', img: 'hogwarts/bellatrix.webp' },
  { id: 'harry',     name: 'Harry Potter',     role: 'o Eleito',              color: '#c1272d', colorName: 'vermelho', origin: 'comunal',    img: 'hogwarts/harry.webp' },
  { id: 'ron',       name: 'Ronald Weasley',   role: 'o aluno da Grifinória', color: '#e07b24', colorName: 'laranja',  origin: 'salao',      img: 'hogwarts/ron.webp' },
  { id: 'hermione',  name: 'Hermione Granger', role: 'a aluna da Grifinória', color: '#2456a6', colorName: 'azul',     origin: 'biblioteca', img: 'hogwarts/hermione.webp' },
];

// 8 objetos — os objetos-assinatura de cada suspeito de Hogwarts.
const HOGWARTS_OBJECTS = [
  { id: 'pena',          name: 'Pena de sangue' },
  { id: 'frasco',        name: 'Frasco de poção' },
  { id: 'mapa',          name: 'Mapa do Maroto' },
  { id: 'varinha',       name: 'Varinha de teixo' },
  { id: 'adaga',         name: 'Adaga de prata' },
  { id: 'capa',          name: 'Capa da Invisibilidade' },
  { id: 'desiluminador', name: 'Desiluminador' },
  { id: 'viratempo',     name: 'Vira-Tempo' },
];

const HOGWARTS_LOCATIONS = [
  { id: 'diretoria',  name: 'Escritório do Diretor' },
  { id: 'biblioteca', name: 'Biblioteca' },
  { id: 'enfermaria', name: 'Enfermaria' },
  { id: 'salao',      name: 'Grande Salão' },
  { id: 'pocoes',     name: 'Sala de Poções' },
  { id: 'precisa',    name: 'Sala Precisa' },
  { id: 'comunal',    name: 'Sala Comunal da Grifinória' },
  { id: 'cabana',     name: 'Cabana do Hagrid' },
  { id: 'astronomia', name: 'Torre de Astronomia' },
  { id: 'defesa',     name: 'Sala de Defesa Contra as Artes das Trevas' },
  { id: 'floresta',   name: 'Floresta Proibida' },
];

// Passagens secretas de Hogwarts (pelos slots, como nas outras edições).
const HOGWARTS_PASSAGES = [ ['diretoria', 'floresta'], ['salao', 'pocoes'] ];

/* ---------------- O TABULEIRO ----------------
 * Grade 21×17. Cada local ocupa um retângulo (x, y, w, h em células).
 * Toda célula fora dos retângulos é rua caminhável.
 * "doors" = células do próprio local por onde se entra/sai (encostam numa rua).
 * Disposição (mapa mental, v3 — mesmas posições da v2, nomes novos):
 *   topo:    Colégio | Casarão das Marés | Consultório Serena
 *   meio:    Sede das Empresas | (praça central) | Cartório de Notas
 *   baixo:   Alfândega do Porto | Clínica Boa Maré
 *   base:    Churrascaria | Escritório do Casarão | Restaurante | Trapiche (no cais)
 */
const BOARD = {
  w: 21, h: 17,
  locs: {
    colegio:      { x: 0,  y: 0,  w: 5, h: 3, doors: [[4, 1], [2, 2]] },
    casarao:      { x: 8,  y: 0,  w: 5, h: 4, doors: [[8, 1], [10, 3]] },
    consultorio:  { x: 16, y: 0,  w: 5, h: 3, doors: [[16, 1], [18, 2]] },
    sede:         { x: 0,  y: 4,  w: 4, h: 3, doors: [[3, 5], [1, 4], [1, 6]] },
    cartorio:     { x: 17, y: 4,  w: 4, h: 3, doors: [[17, 5], [19, 4]] },
    alfandega:    { x: 0,  y: 8,  w: 5, h: 3, doors: [[4, 9], [2, 10]] },
    clinica:      { x: 16, y: 8,  w: 5, h: 3, doors: [[16, 9], [18, 10]] },
    churrascaria: { x: 0,  y: 12, w: 5, h: 3, doors: [[4, 13], [2, 12]] },
    escritorio:   { x: 6,  y: 12, w: 4, h: 3, doors: [[7, 12], [9, 13]] },
    restaurante:  { x: 11, y: 12, w: 4, h: 3, doors: [[12, 12], [11, 13], [14, 13]] },
    trapiche:     { x: 16, y: 12, w: 5, h: 4, doors: [[16, 13], [18, 12]] },
  },
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function cellLoc(x, y) {
  for (const [id, r] of Object.entries(BOARD.locs)) {
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return id;
  }
  return null;
}
function isStreet(x, y) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < BOARD.w && y < BOARD.h && !cellLoc(x, y);
}
// células de rua encostadas nas portas de um local (por onde se sai dele)
// Fase B: locId é o id da EDIÇÃO da sala; a geometria lê o SLOT dele.
function streetCellsByDoors(room, locId) {
  const out = [];
  const slot = room && room.edition ? (room.edition.locToSlot[locId] || locId) : locId;
  for (const [dx, dy] of BOARD.locs[slot].doors) {
    for (const [ox, oy] of DIRS) { const x = dx + ox, y = dy + oy; if (isStreet(x, y)) out.push([x, y]); }
  }
  return out;
}
function passageDest(room, locId) {
  for (const [a, b] of room.edition.passages) { if (a === locId) return b; if (b === locId) return a; }
  return null;
}
function locName(room, id) { const l = room.edition.locations.find(x => x.id === id); return l ? l.name : id; }
function locOf(room, charId) { const p = room.pawnPos[charId]; return p && p.loc ? p.loc : null; }

/* ----- Fase A: EDIÇÕES -----
 * Uma edição empacota os catálogos (pessoas, objetos, lugares,
 * passagens) e as 27 cartas derivadas deles. A sala guarda a sua
 * edição em room.edition; mãos, envelope, sugestões e desmentidos leem
 * SEMPRE o catálogo da edição da sala. A geometria (BOARD) é uma só,
 * compartilhada: os lugares de cada edição ocupam os mesmos slots. */
function makeEdition(id, name, suspects, objects, locations, passages, opts = {}) {
  const cards = [
    ...suspects.map(s => ({ id: 'S:' + s.id, type: 'suspect', ref: s.id, name: s.name + ' — ' + s.role })),
    ...objects.map(o => ({ id: 'O:' + o.id, type: 'object', ref: o.id, name: o.name })),
    ...locations.map(l => ({ id: 'L:' + l.id, type: 'location', ref: l.id, name: l.name })),
  ];
  /* Fase B: o MAPA DE SLOTS da edição. A geometria (BOARD) é indexada
   * pelos ids de Porto Sereno (os "slots"); cada edição declara, em
   * opts.slots (paralelo a locations), qual slot cada lugar seu ocupa.
   * Sem opts.slots, o mapa é a identidade (Porto Sereno). Daqui saem as
   * traduções loc⇄slot e o tabuleiro já re-chaveado pelos ids da edição
   * — é ESTE tabuleiro que o cliente recebe no catálogo, para que
   * pawnPos, passagens, artes e faixas de nome falem todos a mesma
   * língua: a da edição da sala. (Na Fase A, servidor e cliente
   * misturavam os dois espaços de ids: andar para fora/dentro de um
   * vagão do Expresso falhava em silêncio e o tabuleiro pedia artes
   * board-loc-<slot>.webp que não existiam. A Fase B corrige a raiz —
   * em Porto Sereno as traduções são a identidade e nada muda.) */
  const slots = opts.slots || locations.map(l => l.id);
  const locToSlot = {}, slotToLoc = {};
  locations.forEach((l, i) => { locToSlot[l.id] = slots[i]; slotToLoc[slots[i]] = l.id; });
  const board = { w: BOARD.w, h: BOARD.h, locs: {} };
  for (const l of locations) board.locs[l.id] = BOARD.locs[locToSlot[l.id]];
  return {
    id, name, suspects, objects, locations, passages, cards,
    cardById: Object.fromEntries(cards.map(c => [c.id, c])),
    hints: !!opts.hints, // sistema de dicas (bilhetes anônimos) ligado?
    lang: opts.lang || 'pt', // língua dos textos da edição ('en' = edição em inglês)
    locToSlot, slotToLoc, board,
  };
}
/* Os slots, na ordem dos lugares de cada edição nova (Fases A e B):
 * Casarão, Colégio, Clínica, Sede, Alfândega, Consultório, Escritório,
 * Restaurante, Churrascaria, Cartório, Trapiche. */
const EDITION_SLOTS = ['casarao', 'colegio', 'clinica', 'sede', 'alfandega', 'consultorio', 'escritorio', 'restaurante', 'churrascaria', 'cartorio', 'trapiche'];
const EDITIONS = {
  'porto-sereno': makeEdition('porto-sereno', 'Porto Sereno', SUSPECTS, OBJECTS, LOCATIONS, PASSAGES),
  'expresso-ametista': makeEdition('expresso-ametista', 'O Caso do Expresso Ametista', AMETISTA_SUSPECTS, AMETISTA_OBJECTS, AMETISTA_LOCATIONS, AMETISTA_PASSAGES, { hints: true, slots: EDITION_SLOTS }),
  'hogwarts': makeEdition('hogwarts', 'Hogwarts — Edição de Fã', HOGWARTS_SUSPECTS, HOGWARTS_OBJECTS, HOGWARTS_LOCATIONS, HOGWARTS_PASSAGES, { slots: EDITION_SLOTS }),
  'amethyst-express-en': makeEdition('amethyst-express-en', 'The Case of the Amethyst Express — English Edition', AMETHYST_EN_SUSPECTS, AMETHYST_EN_OBJECTS, AMETHYST_EN_LOCATIONS, AMETISTA_PASSAGES, { hints: true, slots: EDITION_SLOTS, lang: 'en' }),
};
/* Língua dos textos gerados pelo servidor: tr(room, textoPT, textoEN)
 * devolve o inglês só na edição lang:'en'; nas demais, o português de
 * sempre, sem tocar uma vírgula (os testes dependem desses textos).
 * Chama-se tr, e não t, porque handleMessage usa t para msg.type. */
function tr(room, pt, en) {
  return room && room.edition && room.edition.lang === 'en' ? en : pt;
}
const DEFAULT_EDITION = EDITIONS['porto-sereno'];

/* ---------------- WebSocket mínimo (RFC 6455) ---------------- */

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function wsAccept(key) {
  return crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
}
function wsEncode(data, opcode = 0x1) {
  const payload = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const len = payload.length;
  let header;
  if (len < 126) { header = Buffer.alloc(2); header[1] = len; }
  else if (len < 65536) { header = Buffer.alloc(4); header[1] = 126; header.writeUInt16BE(len, 2); }
  else { header = Buffer.alloc(10); header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2); }
  header[0] = 0x80 | opcode;
  return Buffer.concat([header, payload]);
}
function attachWS(socket, onMessage, onClose) {
  let buf = Buffer.alloc(0);
  let fragments = [];
  socket.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (true) {
      if (buf.length < 2) return;
      const fin = (buf[0] & 0x80) !== 0;
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      const maskOff = off;
      if (masked) off += 4;
      if (buf.length < off + len) return;
      let payload = buf.slice(off, off + len);
      if (masked) {
        const mask = buf.slice(maskOff, maskOff + 4);
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
      }
      buf = buf.slice(off + len);
      if (opcode === 0x9) { socket.write(wsEncode(payload, 0xA)); continue; }
      if (opcode === 0x8) { try { socket.write(wsEncode(Buffer.alloc(0), 0x8)); } catch {} socket.end(); onClose && onClose(); return; }
      if (opcode === 0x0 || opcode === 0x1 || opcode === 0x2) {
        fragments.push(payload);
        if (fin) {
          const full = Buffer.concat(fragments); fragments = [];
          if (opcode !== 0x2 || true) { try { onMessage(full.toString('utf8')); } catch (e) { console.error(e); } }
        }
        continue;
      }
    }
  });
  socket.on('error', () => { onClose && onClose(); });
  socket.on('close', () => { onClose && onClose(); });
  return {
    send(str) { try { socket.write(wsEncode(str)); } catch {} },
    close() { try { socket.end(); } catch {} },
  };
}

/* ---------------- Salas e lógica do jogo ---------------- */

const rooms = new Map();
function newCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do { code = Array.from({ length: 4 }, () => letters[crypto.randomInt(letters.length)]).join(''); }
  while (rooms.has(code));
  return code;
}
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function log(room, text) {
  room.log.push({ t: Date.now(), text });
  if (room.log.length > 200) room.log.shift();
}
function activePlayers(room) { return room.players.filter(p => p.charId); }
function turnOrder(room) { return activePlayers(room); } // ordem de entrada
function currentPlayer(room) { return turnOrder(room)[room.turnIdx % Math.max(1, turnOrder(room).length)]; }

function resetTurnFlags(room) {
  room.dice = null;
  room.moveLeft = 0;
  room.stepsTaken = 0;
  room.pathStack = []; // v4: pilha de posições anteriores p/ o "desfazer passo"
  room.usedPassage = false;
  room.enteredLoc = null;
  room.suggestedThisTurn = false;
  room.pending = null;
  room.lastShown = null; // v6: carta devolvida ao autor no modo local não vaza para o turno seguinte
}

function publicState(room, viewer) {
  const order = turnOrder(room);
  const cur = room.phase === 'playing' ? currentPlayer(room) : null;
  const pawnLoc = {};
  for (const s of room.edition.suspects) pawnLoc[s.id] = locOf(room, s.id);
  return {
    type: 'state',
    mode: room.mode,
    code: room.code,
    edition: room.edition.id,
    editionName: room.edition.name,
    editionLang: room.edition.lang || 'pt', // p/ o cliente traduzir a interface
    phase: room.phase,
    isHost: viewer && room.hostToken === viewer.token,
    you: viewer ? {
      token: viewer.token, name: viewer.name, charId: viewer.charId,
      hand: viewer.hand, eliminated: viewer.eliminated,
      isYou: true,
    } : null,
    players: room.players.map(p => ({
      token: p.token, name: p.name, charId: p.charId,
      eliminated: p.eliminated, connected: !!p.ws || !!p.ai,
      ai: !!p.ai, difficulty: p.ai ? (p.difficulty || 'normal') : null,
      handCount: p.hand.length,
    })),
    pawnLoc,                 // compat: local de cada peão (ou null se estiver na rua)
    pawnPos: room.pawnPos,   // v2: { loc: 'id' } ou { x, y } por personagem
    dice: room.dice,
    moveLeft: room.moveLeft,
    stepsTaken: room.stepsTaken,
    usedPassage: room.usedPassage,
    enteredLoc: room.enteredLoc,
    publicCards: room.publicCards,
    turnToken: cur ? cur.token : null,
    turnPhase: room.turnPhase,
    suggested: room.suggestedThisTurn,
    pendingFor: room.pending ? room.pending.currentToken : null,
    winner: room.winner ? { name: room.winner.name, charId: room.winner.charId } : null,
    envelope: room.phase === 'ended' ? room.envelope : null,
    log: room.log.slice(-60),
    catalog: { suspects: room.edition.suspects, objects: room.edition.objects, locations: room.edition.locations, passages: room.edition.passages, board: room.edition.board },
  };
}
/* ----- v6: estado do modo de um celular só -----
 * Um único aparelho recebe TUDO: a parte pública (a mesma do modo online)
 * mais os dados privados POR ASSENTO (mão de cada um) e os detalhes da
 * consulta em curso (de quem é a verificação e quais cartas ele pode
 * mostrar). O sigilo entre os jogadores NÃO mora aqui: mora na máquina de
 * telas de transição do cliente, que só revela a fatia de quem está com o
 * aparelho na mão. É um jogo de família no mesmo aparelho — ver README. */
function localState(room) {
  const base = publicState(room, null);
  base.type = 'local_state';
  base.mode = 'local';
  base.isHost = true; // quem segura o aparelho é o anfitrião da mesa
  base.seats = room.players.map(p => ({
    token: p.token, name: p.name, charId: p.charId,
    hand: p.hand.slice(), eliminated: p.eliminated,
  }));
  base.pendingDetail = room.pending ? {
    suggesterToken: room.pending.suggesterToken,
    currentToken: room.pending.currentToken,
    triple: room.pending.triple.slice(),
    matches: (room.pending.matches || []).slice(),
  } : null;
  base.lastShown = room.lastShown ? { ...room.lastShown } : null;
  return base;
}
function sendState(room) {
  if (room.mode === 'local') {
    if (room.ownerWs) room.ownerWs.send(JSON.stringify(localState(room)));
    return;
  }
  for (const p of room.players) {
    if (p.ws) p.ws.send(JSON.stringify(publicState(room, p)));
  }
  maybeDriveAI(room); // single player: se é a vez (ou o desmentido) de uma IA, ela joga
}
function sendTo(player, obj) { if (player && player.ws) player.ws.send(JSON.stringify(obj)); }
function broadcast(room, obj) {
  for (const p of room.players) sendTo(p, obj);
  if (room.mode === 'local' && room.ownerWs) room.ownerWs.send(JSON.stringify(obj)); // ex.: animação do caminho no aparelho
}

function startGame(room) {
  const ed = room.edition;
  const players = activePlayers(room);
  const suspects = shuffle(ed.suspects.map(s => 'S:' + s.id));
  const objects = shuffle(ed.objects.map(o => 'O:' + o.id));
  const locations = shuffle(ed.locations.map(l => 'L:' + l.id));
  room.envelope = [suspects[0], objects[0], locations[0]];
  let deck = shuffle([...suspects.slice(1), ...objects.slice(1), ...locations.slice(1)]); // 24 cartas
  players.forEach(p => { p.hand = []; p.eliminated = false; p.hints = 0; });
  let i = 0;
  // rodízio
  const per = Math.floor(deck.length / players.length);
  for (let k = 0; k < per; k++) for (const p of players) p.hand.push(deck[i++]);
  room.publicCards = deck.slice(i); // sobras = pistas públicas
  room.pawnPos = {};
  for (const s of ed.suspects) room.pawnPos[s.id] = { loc: s.origin }; // cada peão começa no seu local de origem
  for (const p of players) if (p.ai) aiInitBrain(room, p); // caderno de cada IA: mão + pistas públicas
  room.phase = 'playing';
  room.turnIdx = 0;
  room.turnPhase = 'roll';
  room.turnCount = 0;
  resetTurnFlags(room);
  room.winner = null;
  if (ed.lang === 'en') {
    log(room, `The case has begun: ${players.length} investigators, ${room.publicCards.length} public clue(s) on the table. The Amethyst Express is stopped at Serra Alta station and nobody can leave until morning. Otávio Reis, "The Great Otávio", was found dead in his suite — every pawn starts in its home car.`);
  } else if (ed.id === 'expresso-ametista') {
    log(room, `O caso começou: ${players.length} investigadores, ${room.publicCards.length} pista(s) pública(s) sobre a mesa. O Expresso Ametista está parado em Serra Alta e ninguém sai até de manhã — cada peão está no seu vagão de origem.`);
  } else if (ed.id === 'hogwarts') {
    log(room, `O caso começou: ${players.length} investigadores, ${room.publicCards.length} pista(s) pública(s) sobre a mesa. Hogwarts está selada sob a lua cheia e ninguém sai até de manhã — cada peão está no seu lugar de origem.`);
  } else {
    log(room, `O caso começou: ${players.length} investigadores, ${room.publicCards.length} pista(s) pública(s) sobre a mesa. Cada peão está no seu local de origem — role o dado para andar por Porto Sereno.`);
  }
  sendState(room);
}

function nextTurn(room) {
  const order = turnOrder(room);
  if (!order.length) return;
  let guard = 0;
  do { room.turnIdx = (room.turnIdx + 1) % order.length; guard++; }
  while (order[room.turnIdx].eliminated && guard <= order.length);
  room.turnPhase = 'roll';
  room.turnCount = (room.turnCount || 0) + 1;
  resetTurnFlags(room);
  maybeHint(room, currentPlayer(room)); // Fase A: dica ANTES do estado, p/ o cliente preparar a tela
  sendState(room);
}

/* ----- Fase A: as DICAS do Expresso Ametista (bilhetes anônimos) -----
 * Pedido expresso do Juan, SÓ na edição Ametista: a partir da 2ª volta
 * da mesa, no início da vez de cada jogador há uma chance pequena
 * (HINT_CHANCE, padrão 15%) de ele receber UM bilhete anônimo dizendo
 * uma carta que o caso NÃO envolve: uma carta fora do envelope, fora da
 * mão dele e fora das pistas públicas. Teto: 1 bilhete por jogador por
 * partida (2 apenas se a partida passar de 25 voltas). O bilhete é
 * PRIVADO: online vai por unicast ao jogador; no modo local vai à
 * conexão dona marcado com o assento (forToken), e o cliente só o
 * revela atrás da tela de transição daquele jogador. O registro público
 * anota apenas que "um bilhete circulou pelo trem" — nunca o conteúdo
 * nem o destinatário. HINT_CHANCE é configurável por ambiente para os
 * testes determinísticos (1 = sempre, 0 = nunca). */
const HINT_CHANCE = (() => {
  const v = parseFloat(process.env.HINT_CHANCE);
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.15;
})();
function maybeHint(room, player) {
  if (!room.edition.hints) return;               // só na edição Ametista
  if (!player || player.eliminated || !room.envelope) return;
  const n = Math.max(1, turnOrder(room).length);
  const round = Math.floor((room.turnCount || 0) / n) + 1; // volta atual da mesa
  if (round < 2) return;                          // nada de bilhete na 1ª volta
  const cap = round > 25 ? 2 : 1;
  if ((player.hints || 0) >= cap) return;
  if (Math.random() >= HINT_CHANCE) return;
  const fora = new Set([...room.envelope, ...player.hand, ...room.publicCards]);
  const candidates = room.edition.cards.map(c => c.id).filter(id => !fora.has(id));
  if (!candidates.length) return;
  const card = candidates[crypto.randomInt(candidates.length)];
  player.hints = (player.hints || 0) + 1;
  if (player.ai && player.brain) { player.brain.known.add(card); player.brain.version++; }
  const text = tr(room,
    `Um bilhete anônimo deslizou por baixo da sua porta: 'O caso NÃO envolve: ${room.edition.cardById[card].name}. Queime depois de ler.'`,
    `An anonymous note slipped under your door: "The case does NOT involve: ${room.edition.cardById[card].name}. Burn after reading."`);
  log(room, tr(room, 'Um bilhete anônimo circulou pelo trem.', 'An anonymous note went around the train.'));
  if (room.mode === 'local') {
    if (room.ownerWs) room.ownerWs.send(JSON.stringify({ type: 'hint', forToken: player.token, card, text }));
  } else {
    sendTo(player, { type: 'hint', card, text });
  }
}

function beginDisproof(room, suggester, triple) {
  const order = turnOrder(room);
  const start = order.indexOf(suggester);
  const queue = [];
  for (let k = 1; k < order.length; k++) {
    const p = order[(start + k) % order.length];
    const matches = p.hand.filter(c => triple.includes(c));
    if (matches.length) queue.push({ token: p.token, matches });
  }
  if (!queue.length) {
    log(room, tr(room, `Ninguém conseguiu desmentir a sugestão de ${suggester.name}.`, `Nobody could disprove ${suggester.name}'s suggestion.`));
    room.pending = null;
    room.turnPhase = 'act';
    sendState(room);
    return;
  }
  const first = queue[0];
  room.pending = { suggesterToken: suggester.token, triple, currentToken: first.token, matches: first.matches };
  room.turnPhase = 'disproof';
  const shower = room.players.find(p => p.token === first.token);
  sendTo(shower, { type: 'disprove_prompt', matches: first.matches, suggesterName: suggester.name });
  if (!shower.ws && !shower.ai) {
    // desconectado: mostra uma carta aleatória para não travar a mesa
    setTimeout(() => { if (room.pending && room.pending.currentToken === first.token) resolveDisproof(room, shower, first.matches[0]); }, 800);
  }
  sendState(room);
}

function resolveDisproof(room, shower, cardId) {
  if (!room.pending || room.pending.currentToken !== shower.token) return;
  const suggester = room.players.find(p => p.token === room.pending.suggesterToken);
  if (suggester && suggester.ai && suggester.brain) {
    suggester.brain.known.add(cardId);
    suggester.brain.holder.set(cardId, shower.token);
    suggester.brain.version++;
  }
  if (shower.ai && shower.brain && suggester) {
    if (!shower.brain.shownByMe.has(suggester.token)) shower.brain.shownByMe.set(suggester.token, new Set());
    shower.brain.shownByMe.get(suggester.token).add(cardId);
  }
  sendTo(suggester, { type: 'card_shown', card: cardId, fromName: shower.name });
  log(room, tr(room, `${shower.name} mostrou uma carta a ${suggester ? suggester.name : 'quem sugeriu'}.`, `${shower.name} showed a card to ${suggester ? suggester.name : 'the suggester'}.`));
  room.pending = null;
  room.turnPhase = 'act';
  sendState(room);
}

/* ----- v6: desmentido no modo de um celular só -----
 * No modo online, quem não tem carta é pulado em silêncio. No passa e
 * repassa, o aparelho PRECISA viajar por todos, na ordem: cada jogador
 * consultado confirma em segredo se não tem nenhuma das três ou escolhe
 * qual mostrar. A fila inclui eliminados (eles continuam desmentindo). */
function matchesOf(player, triple) { return player.hand.filter(c => triple.includes(c)); }
function beginLocalDisproof(room, suggester, triple) {
  const order = turnOrder(room);
  const start = order.indexOf(suggester);
  const queue = [];
  for (let k = 1; k < order.length; k++) queue.push(order[(start + k) % order.length]);
  const first = queue[0];
  room.pending = {
    suggesterToken: suggester.token, triple,
    queue: queue.map(p => p.token), idx: 0,
    currentToken: first.token, matches: matchesOf(first, triple),
  };
  room.turnPhase = 'disproof';
  log(room, tr(room, `O aparelho vai passar de mão em mão para conferir a sugestão de ${suggester.name}.`, `The phone will go from hand to hand to check ${suggester.name}'s suggestion.`));
  sendState(room);
}

function endGame(room, winner, reason) {
  room.phase = 'ended';
  room.winner = winner;
  room.pending = null;
  const env = room.envelope.map(id => room.edition.cardById[id].name).join(' · ');
  log(room, reason + tr(room, ' O envelope continha: ', ' The envelope contained: ') + env);
  sendState(room);
}

/* ----- v8: sair da sala/partida (botão Sair) -----
 * Saída limpa, diferente da queda de conexão (que preserva o assento para
 * a retomada): quem sai some da mesa. Se era a vez dele, a vez passa a
 * quem vinha depois; se ele devia desmentir, vale o comportamento do
 * desconectado (uma carta é mostrada automaticamente); se ele era quem
 * sugeriu e a consulta estava aberta, ela se encerra sem revelar nada;
 * anfitrião que sai passa o posto ao próximo da mesa; sala vazia se
 * dissolve. As cartas da mão de quem saiu deixam a partida com ele. */
function leavePlayer(room, player) {
  if (!room.players.includes(player)) return;
  const curBefore = room.phase === 'playing' ? currentPlayer(room) : null;
  const wasCurrent = curBefore === player;
  const oldOrder = turnOrder(room);
  const oldIdx = oldOrder.indexOf(player);
  // 1) consulta pendente: resolve ou encerra antes de mexer na mesa
  if (room.phase === 'playing' && room.pending) {
    if (room.pending.currentToken === player.token) {
      resolveDisproof(room, player, room.pending.matches[0]); // como o desconectado
    } else if (room.pending.suggesterToken === player.token) {
      room.pending = null;
      if (room.turnPhase === 'disproof') room.turnPhase = 'act';
      log(room, tr(room, 'A consulta se encerrou sem revelar nada: quem sugeriu saiu da mesa.', 'The check ended without revealing anything: the suggester left the table.'));
    }
  }
  // 2) sai da mesa
  room.players = room.players.filter(p => p !== player);
  player.ws = null;
  log(room, tr(room, `${player.name} saiu da partida.`, `${player.name} left the game.`));
  if (room.hostToken === player.token) room.hostToken = room.players.length ? room.players[0].token : null;
  if (!room.players.length) { rooms.delete(room.code); return; }
  // 3) a partida continua sem ele
  if (room.phase === 'playing') {
    const alive = turnOrder(room).filter(p => !p.eliminated);
    if (alive.length === 1) { endGame(room, alive[0], tr(room, `${alive[0].name} é o último investigador em pé.`, `${alive[0].name} is the last investigator standing.`)); return; }
    if (alive.length === 0) { endGame(room, null, tr(room, 'Todos saíram ou caíram. O caso fica sem solução.', 'Everyone left or fell. The case remains unsolved.')); return; }
    const order = turnOrder(room);
    if (wasCurrent) {
      let next = null;
      for (let k = 1; k <= oldOrder.length; k++) {
        const cand = oldOrder[(oldIdx + k) % oldOrder.length];
        if (cand !== player && !cand.eliminated && room.players.includes(cand)) { next = cand; break; }
      }
      room.turnIdx = next ? order.indexOf(next) : 0;
      room.turnPhase = 'roll';
      resetTurnFlags(room);
    } else if (curBefore) {
      room.turnIdx = Math.max(0, order.indexOf(curBefore));
    }
  }
  sendState(room);
}


/* ============ MODO SINGLE PLAYER CONTRA IA ============
 * Pedido do Juan: jogar sozinho contra oponentes controlados pelo
 * computador, em TODAS as edições (Porto Sereno, Expresso Ametista e
 * Hogwarts). A sala nasce com mode:'solo': o humano é um jogador online
 * comum (mesma tela, mesmo sigilo — ele só recebe a própria mão) e os
 * oponentes são jogadores com ai:true, sem conexão, dirigidos AQUI no
 * servidor pelas mesmas ações e validações de qualquer jogador
 * (handleMessage): rolam o dado, andam casa a casa pelo tabuleiro,
 * sugerem, desmentem mostrando uma carta, acusam — e acusação errada
 * elimina a IA como elimina qualquer um, sem segunda chance.
 *
 * O CADERNO DE CADA IA (player.brain): ela só sabe o que um jogador
 * honesto saberia — a própria mão, as pistas públicas, as cartas que
 * lhe mostraram, o bilhete anônimo dela (no Expresso) e o que a mesa
 * revela em público: quem passou numa sugestão (não tem nenhuma das
 * três) e quem mostrou uma carta (tem pelo menos uma das três). Nunca
 * lê o envelope nem a mão alheia.
 *
 * DIFICULDADES:
 *  - facil:   memória falível (esquece parte do que a mesa revela),
 *             sugere e anda com bastante acaso, e acusa por palpite
 *             quando restam poucas opções — pode errar e cair.
 *  - normal:  caderno completo com dedução por eliminação e
 *             propagação das restrições ("mostrou uma destas três");
 *             só acusa com certeza.
 *  - dificil: além do caderno, enumera todos os envelopes ainda
 *             possíveis conferindo se as cartas restantes cabem nas
 *             mãos dos outros jogadores sem violar nada do que foi
 *             observado; sugere para cortar o espaço de possibilidades
 *             e mostra, ao desmentir, a carta que menos entrega.
 * O ritmo dos turnos da IA é legível: uma ação por vez, com pausa
 * (AI_DELAY_MS, padrão 950 ms) para o humano acompanhar o tabuleiro e
 * o registro. Nos testes, AI_DELAY_MS pequeno acelera a mesa. */
const AI_DELAY_MS = (() => {
  const v = parseInt(process.env.AI_DELAY_MS, 10);
  return Number.isFinite(v) ? Math.max(0, v) : 950;
})();
const AI_DIFFICULTIES = {
  facil:   { label: 'Fácil',   labelEn: 'Easy',   forget: 0.6,  accuseAt: 2, accuseProb: 0.45, randomPlay: 0.55 },
  normal:  { label: 'Normal',  labelEn: 'Normal',  forget: 0,    accuseAt: 1, accuseProb: 1,    randomPlay: 0.08 },
  dificil: { label: 'Difícil', labelEn: 'Hard', forget: 0,    accuseAt: 1, accuseProb: 1,    randomPlay: 0, enumerate: true },
};
function aiParams(player) { return AI_DIFFICULTIES[player.difficulty] || AI_DIFFICULTIES.normal; }
function aiInitBrain(room, player) {
  player.brain = {
    known: new Set([...player.hand, ...room.publicCards]), // cartas fora do envelope
    holder: new Map(),        // cardId -> token de quem a tem (quando ela viu)
    constraints: [],          // { token, cards:[...] } — token tem ≥1 destas
    notHeld: new Map(),       // token -> Set de cartas que ele NÃO tem
    shownByMe: new Map(),     // token -> Set de cartas que EU já mostrei a ele
    certain: {},              // tipo -> carta que ela SABE estar no envelope
    publicCards: room.publicCards.slice(),
    excludedCombos: [],       // acusações erradas da mesa (não é esse trio)
    version: 0,               // sobe a cada observação (cache da enumeração)
    enumCache: null,
  };
  for (const c of player.hand) player.brain.holder.set(c, player.token);
}
function aiObserve(room, fn) {
  for (const p of room.players) if (p.ai && p.brain) { fn(p, p.brain); p.brain.version++; }
}
/* O que a mesa revela numa sugestão (modo online/solo): quem foi
 * consultado antes de quem mostrou NÃO tem nenhuma das três; quem
 * mostrou tem pelo menos uma. Se ninguém mostrou, todos os outros
 * passaram. É informação pública da mesa — qualquer jogador atento
 * anota; a IA fácil esquece parte dela. */
function aiObserveSuggestion(room, suggester, triple) {
  const order = turnOrder(room);
  const start = order.indexOf(suggester);
  const passers = [];
  let shower = null;
  for (let k = 1; k < order.length; k++) {
    const p = order[(start + k) % order.length];
    if (p.hand.some(c => triple.includes(c))) { shower = p; break; }
    passers.push(p);
  }
  aiObserve(room, (ai, brain) => {
    const forget = aiParams(ai).forget;
    for (const p of passers) {
      if (p.token === ai.token) continue;
      if (Math.random() < forget) continue;
      if (!brain.notHeld.has(p.token)) brain.notHeld.set(p.token, new Set());
      triple.forEach(c => brain.notHeld.get(p.token).add(c));
    }
    if (shower && shower.token !== ai.token && suggester.token !== ai.token) {
      if (Math.random() >= forget) brain.constraints.push({ token: shower.token, cards: triple.slice() });
    }
    if (!shower && suggester.token !== ai.token) {
      // ninguém desmentiu: as três só podem estar no envelope ou com o autor
      if (Math.random() >= forget) brain.constraints.push({ token: suggester.token, cards: triple.slice(), orEnvelope: true });
    }
    if (!shower && suggester.token === ai.token) {
      /* Ninguém desmentiu a MINHA sugestão: cada carta que não está na
       * minha mão nem é pública só pode estar no envelope. */
      for (const c of triple) {
        if (!ai.hand.includes(c) && !brain.publicCards.includes(c)) brain.certain[c[0]] = c;
      }
    }
  });
}
function aiPropagate(room, player) {
  const brain = player.brain;
  let changed = true, guard = 0;
  while (changed && guard++ < 30) {
    changed = false;
    for (const con of brain.constraints) {
      if (con.orEnvelope) continue; // pode ser o envelope: não força carta na mão do autor
      if (con.cards.some(c => brain.holder.get(c) === con.token)) continue; // já satisfeita
      /* Só dá para deduzir a carta restante se as outras têm DONO
       * conhecido diferente de quem mostrou (ou são públicas/minhas):
       * "não está no envelope" não basta — ela pode estar justamente
       * na mão de quem mostrou. */
      const open = con.cards.filter(c =>
        !brain.holder.has(c) && !brain.publicCards.includes(c));
      if (open.length === 1 && !brain.known.has(open[0])) {
        brain.known.add(open[0]);
        brain.holder.set(open[0], con.token);
        changed = true;
      }
    }
  }
}
function aiCandidates(room, player) {
  aiPropagate(room, player);
  const ed = room.edition, brain = player.brain;
  const pick = (list, prefix) => {
    const certain = brain.certain[prefix[0]];
    if (certain) return [certain];
    return list.map(x => prefix + x.id).filter(id => !brain.known.has(id));
  };
  return {
    suspects: pick(ed.suspects, 'S:'),
    objects: pick(ed.objects, 'O:'),
    locations: pick(ed.locations, 'L:'),
  };
}
/* Difícil: enumera os envelopes possíveis. Para cada trio candidato,
 * confere se as cartas restantes cabem nas mãos dos outros jogadores
 * respeitando tamanhos de mão, cartas cujo dono ela viu, quem passou
 * em cada sugestão e quem mostrou (tem ≥1 das três). Devolve a lista
 * de trios [S,O,L] ainda possíveis — a IA nunca vê o envelope real. */
function aiPossibleEnvelopes(room, player) {
  const brain = player.brain;
  if (brain.enumCache && brain.enumCache.version === brain.version) return brain.enumCache.list;
  const ed = room.edition;
  const cand = aiCandidates(room, player);
  const others = turnOrder(room).filter(p => p.token !== player.token);
  const capacity = new Map(others.map(p => [p.token, p.hand.length]));
  for (const [card, token] of brain.holder) {
    if (token !== player.token && capacity.has(token)) capacity.set(token, capacity.get(token) - 1);
  }
  const assigned = new Set([...brain.holder.keys(), ...room.publicCards]);
  const unknownCards = ed.cards.map(c => c.id).filter(id => !assigned.has(id));
  const excluded = new Set(brain.excludedCombos.map(c => c.join('|')));
  const list = [];
  let budget = 60000; // nós de busca; estourado, volta null e a IA joga como Normal
  for (const s of cand.suspects) for (const o of cand.objects) for (const l of cand.locations) {
    const trio = [s, o, l];
    if (excluded.has(trio.join('|'))) continue;
    // restrições "tem ≥1 destas" já satisfeitas por carta vista?
    let ok = true;
    const pendingCons = [];
    for (const con of brain.constraints) {
      if (con.orEnvelope) {
        if (con.cards.some(c => trio.includes(c))) continue;
        pendingCons.push(con);
      } else if (!con.cards.some(c => brain.holder.get(c) === con.token)) pendingCons.push(con);
    }
    const rest = unknownCards.filter(c => !trio.includes(c));
    const cap = new Map(capacity);
    const heldBy = new Map(); // token -> Set (só nesta hipótese)
    const placed = new Set();
    // poda: alguma restrição pendente já ficou impossível de satisfazer?
    const consAlive = () => pendingCons.every(con => {
      const got = heldBy.get(con.token);
      if (con.cards.some(c => (got && got.has(c)) || brain.holder.get(c) === con.token)) return true;
      if ((cap.get(con.token) || 0) <= 0) return false;
      const nh = brain.notHeld.get(con.token);
      return con.cards.some(c => !placed.has(c) && !trio.includes(c) &&
        !brain.holder.has(c) && !brain.publicCards.includes(c) && !(nh && nh.has(c)));
    });
    const eligible = card => others.filter(p => {
      if ((cap.get(p.token) || 0) <= 0) return false;
      const nh = brain.notHeld.get(p.token);
      return !(nh && nh.has(card));
    });
    // cartas mais restritas primeiro
    const ordered = rest.slice().sort((a, b) => eligible(a).length - eligible(b).length);
    const place = i => {
      if (--budget < 0) throw new Error('enum-budget');
      if (!consAlive()) return false;
      if (i >= ordered.length) {
        return pendingCons.every(con => {
          const got = heldBy.get(con.token);
          return con.cards.some(c => (got && got.has(c)) || brain.holder.get(c) === con.token);
        });
      }
      const card = ordered[i];
      for (const p of eligible(card)) {
        cap.set(p.token, cap.get(p.token) - 1);
        if (!heldBy.has(p.token)) heldBy.set(p.token, new Set());
        heldBy.get(p.token).add(card);
        placed.add(card);
        if (place(i + 1)) return true;
        placed.delete(card);
        heldBy.get(p.token).delete(card);
        cap.set(p.token, cap.get(p.token) + 1);
      }
      return false;
    };
    try { if (place(0)) list.push(trio); }
    catch (e) { if (e.message === 'enum-budget') return null; throw e; }
  }
  brain.enumCache = { version: brain.version, list };
  return list;
}
function aiAccusation(room, player) {
  const params = aiParams(player);
  if (params.enumerate) {
    const possible = aiPossibleEnvelopes(room, player);
    if (possible && possible.length === 1) return possible[0];
    if (possible) return null;
    // enumeração estourou o orçamento: cai para a dedução do Normal
  }
  const cand = aiCandidates(room, player);
  const sizes = [cand.suspects.length, cand.objects.length, cand.locations.length];
  if (sizes.every(n => n === 1)) return [cand.suspects[0], cand.objects[0], cand.locations[0]];
  if (sizes.some(n => n === 0)) {
    console.error('IA sem candidatos (caderno inconsistente)', player.name, sizes);
    return null;
  }
  if (sizes.every(n => n <= params.accuseAt) && Math.random() < params.accuseProb) {
    const pick = a => a[crypto.randomInt(a.length)];
    return [pick(cand.suspects), pick(cand.objects), pick(cand.locations)];
  }
  return null;
}
/* BFS no tabuleiro: caminho casa a casa (formato da msg 'path') até
 * entrar em cada local alcançável, a partir da posição do peão. */
function aiPathsToLocations(room, player) {
  const pos = room.pawnPos[player.charId];
  const out = new Map(); // locId -> cells (última = porta)
  if (!pos) return out;
  const prev = new Map(); const q = [];
  const key = (x, y) => x + ',' + y;
  const seed = (x, y, from) => { const k = key(x, y); if (!prev.has(k)) { prev.set(k, from); q.push([x, y]); } };
  if (pos.loc) {
    for (const [x, y] of streetCellsByDoors(room, pos.loc)) seed(x, y, null);
  } else seed(pos.x, pos.y, 'start');
  const build = (x, y) => {
    const cells = []; let cur = [x, y];
    while (cur) { cells.unshift(cur); cur = prev.get(key(cur[0], cur[1])); if (cur === 'start') break; }
    if (!pos.loc && cells.length && cells[0][0] === pos.x && cells[0][1] === pos.y) cells.shift();
    return cells;
  };
  while (q.length) {
    const [x, y] = q.shift();
    for (const [slot, r] of Object.entries(BOARD.locs)) {
      const locId = room.edition.slotToLoc[slot] || slot;
      if (pos.loc === locId || out.has(locId)) continue;
      for (const [dx, dy] of r.doors) {
        if (Math.abs(dx - x) + Math.abs(dy - y) === 1) out.set(locId, [...build(x, y), [dx, dy]]);
      }
    }
    for (const [ox, oy] of DIRS) {
      const nx = x + ox, ny = y + oy;
      if (isStreet(nx, ny)) seed(nx, ny, [x, y]);
    }
  }
  return out;
}
function aiChooseSuggestion(room, player, locId) {
  const params = aiParams(player);
  const ed = room.edition;
  const cand = aiCandidates(room, player);
  const pickFrom = (cands, all, prefix) => {
    if (Math.random() < params.randomPlay) return all[crypto.randomInt(all.length)].id;
    const pool = cands.length ? cands : all.map(x => prefix + x.id);
    return pool[crypto.randomInt(pool.length)].slice(2);
  };
  let suspect = pickFrom(cand.suspects, ed.suspects, 'S:');
  let object = pickFrom(cand.objects, ed.objects, 'O:');
  const ownOf = prefix => player.hand.find(c => c.startsWith(prefix));
  if (cand.suspects.length === 1 && ownOf('S:')) suspect = ownOf('S:').slice(2);
  if (cand.objects.length === 1 && ownOf('O:')) object = ownOf('O:').slice(2);
  if (params.enumerate) {
    // sugere o trio que mais corta os envelopes possíveis: prefere
    // suspeito/objeto que aparecem em cerca de metade das hipóteses
    const possible = aiPossibleEnvelopes(room, player);
    if (possible && possible.length > 1) {
      const score = (idx, id) => {
        const n = possible.filter(t => t[idx] === id).length;
        return -Math.abs(n - possible.length / 2);
      };
      const best = (idx, cands, fallback) => cands.length
        ? cands.slice().sort((a, b) => score(idx, b) - score(idx, a))[0].slice(2) : fallback;
      suspect = best(0, cand.suspects, suspect);
      object = best(1, cand.objects, object);
    }
  }
  return { suspect, object, location: locId };
}
function aiChooseShowCard(room, player, matches, suggesterToken) {
  const params = aiParams(player);
  if (Math.random() < params.randomPlay) return matches[crypto.randomInt(matches.length)];
  // mostra de preferência uma carta que esse jogador já viu de mim
  const seen = player.brain ? player.brain.shownByMe.get(suggesterToken) : null;
  const repeat = seen ? matches.filter(c => seen.has(c)) : [];
  if (repeat.length) return repeat[0];
  return matches[0];
}
/* Um passo da IA por vez; o motorista agenda o próximo. Toda ação
 * passa por handleMessage — as mesmas validações do jogador humano. */
function aiStep(room, player) {
  const pos = room.pawnPos[player.charId];
  const myLoc = pos && pos.loc ? pos.loc : null;
  const cand = aiCandidates(room, player);
  const unknownLocs = new Set(cand.locations.map(id => id.slice(2)));
  const params = aiParams(player);

  if (room.turnPhase === 'roll') {
    const acc = aiAccusation(room, player);
    if (acc) { handleMessage(room, player, { type: 'accuse', suspect: acc[0].slice(2), object: acc[1].slice(2), location: acc[2].slice(2) }); return; }
    const dest = myLoc ? passageDest(room, myLoc) : null;
    const wantStay = myLoc && (unknownLocs.has(myLoc) || Math.random() < params.randomPlay * 0.5);
    if (wantStay) { handleMessage(room, player, { type: 'stay' }); return; }
    if (dest && unknownLocs.has(dest) && Math.random() >= params.randomPlay) {
      handleMessage(room, player, { type: 'use_passage' }); return;
    }
    handleMessage(room, player, { type: 'roll' });
    return;
  }
  if (room.turnPhase === 'move') {
    if (myLoc && room.stepsTaken === 0 && unknownLocs.has(myLoc)) {
      handleMessage(room, player, { type: 'stay' }); return;
    }
    const paths = aiPathsToLocations(room, player);
    let targets = [...paths.entries()]
      .filter(([locId]) => unknownLocs.has(locId))
      .sort((a, b) => a[1].length - b[1].length);
    if (!targets.length || Math.random() < params.randomPlay) {
      const all = [...paths.entries()].sort((a, b) => a[1].length - b[1].length);
      targets = all.length ? [all[crypto.randomInt(Math.min(all.length, 4))]] : [];
    }
    if (!targets.length) { handleMessage(room, player, { type: 'end_turn' }); return; }
    const cells = targets[0][1];
    const step = cells.slice(0, room.moveLeft);
    if (!step.length) { handleMessage(room, player, { type: 'end_turn' }); return; }
    handleMessage(room, player, { type: 'path', cells: step });
    // se andou mas não entrou em local nenhum e gastou o dado, passa
    if (room.phase === 'playing' && room.turnPhase === 'move' && currentPlayer(room) === player && room.moveLeft <= 0) {
      handleMessage(room, player, { type: 'end_turn' });
    }
    return;
  }
  if (room.turnPhase === 'act') {
    const acc = aiAccusation(room, player);
    if (acc) { handleMessage(room, player, { type: 'accuse', suspect: acc[0].slice(2), object: acc[1].slice(2), location: acc[2].slice(2) }); return; }
    if (myLoc && !room.suggestedThisTurn) {
      const sug = aiChooseSuggestion(room, player, myLoc);
      handleMessage(room, player, { type: 'suggest', suspect: sug.suspect, object: sug.object });
      return;
    }
    handleMessage(room, player, { type: 'end_turn' });
  }
}
function maybeDriveAI(room) {
  if (!room || room.mode !== 'solo' || room.phase !== 'playing') return;
  if (room.aiTimer) return;
  const pendingShower = room.pending
    ? room.players.find(p => p.token === room.pending.currentToken) : null;
  const cur = currentPlayer(room);
  const aiToAct = (pendingShower && pendingShower.ai) ? pendingShower
    : (cur && cur.ai && !cur.eliminated && !room.pending) ? cur : null;
  if (!aiToAct) return;
  room.aiTimer = setTimeout(() => {
    room.aiTimer = null;
    if (!rooms.has(room.code) || room.phase !== 'playing') return;
    /* trava de segurança: se a mesa não mudar por vários passos da IA
     * (caminho recusado, por exemplo), ela passa a vez em vez de travar */
    const sig = [room.turnIdx, room.turnPhase, room.moveLeft, room.suggestedThisTurn,
      room.pending ? room.pending.currentToken : '', JSON.stringify(room.pawnPos)].join('|');
    room.aiStuck = (room.aiStuckSig === sig) ? (room.aiStuck || 0) + 1 : 0;
    room.aiStuckSig = sig;
    try {
      if (room.aiStuck >= 6 && !room.pending) {
        const c = currentPlayer(room);
        if (c && c.ai && ['move', 'act'].includes(room.turnPhase)) handleMessage(room, c, { type: 'end_turn' });
        else if (c && c.ai) handleMessage(room, c, { type: 'roll' });
        room.aiStuck = 0;
      } else if (room.pending) {
        const shower = room.players.find(p => p.token === room.pending.currentToken);
        if (shower && shower.ai) {
          const card = aiChooseShowCard(room, shower, room.pending.matches, room.pending.suggesterToken);
          handleMessage(room, shower, { type: 'disprove', card });
        }
      } else {
        const c = currentPlayer(room);
        if (c && c.ai && !c.eliminated) aiStep(room, c);
      }
    } catch (e) { console.error('IA:', e); }
    maybeDriveAI(room);
  }, AI_DELAY_MS);
  if (room.aiTimer.unref) room.aiTimer.unref();
}

function handleMessage(room, player, msg) {
  const t = msg.type;
  if (t === 'set_profile') {
    if (typeof msg.name === 'string' && msg.name.trim()) player.name = msg.name.trim().slice(0, 24);
    if (msg.charId && room.phase === 'lobby') {
      const taken = room.players.some(p => p !== player && p.charId === msg.charId);
      if (!taken && room.edition.suspects.some(s => s.id === msg.charId)) player.charId = msg.charId;
    }
    sendState(room);
    return;
  }
  if (t === 'start') {
    if (room.hostToken === player.token && room.phase === 'lobby' && activePlayers(room).length >= 2) startGame(room);
    return;
  }
  if (t === 'back_to_lobby') {
    if (room.hostToken === player.token && room.phase === 'ended') {
      room.phase = 'lobby'; room.winner = null; room.envelope = null;
      room.players.forEach(p => { p.hand = []; p.eliminated = false; });
      log(room, tr(room, 'A mesa voltou ao saguão.', 'The table is back in the lobby.'));
      sendState(room);
    }
    return;
  }
  if (t === 'start_solo') {
    /* Single player: o humano (anfitrião) escolhe personagem, quantos
     * oponentes de IA (2–5) e a dificuldade; as IAs sentam à mesa com
     * os personagens restantes e a partida começa na hora. Vale para
     * qualquer edição — a sala já nasceu na edição escolhida. */
    if (room.mode !== 'solo' || room.hostToken !== player.token || room.phase !== 'lobby') return;
    if (typeof msg.name === 'string' && msg.name.trim()) player.name = msg.name.trim().slice(0, 24);
    if (msg.charId && room.edition.suspects.some(s => s.id === msg.charId)) player.charId = msg.charId;
    if (!player.charId) return;
    const opponents = Math.min(5, Math.max(2, parseInt(msg.opponents, 10) || 3));
    const difficulty = AI_DIFFICULTIES[msg.difficulty] ? msg.difficulty : 'normal';
    room.players = room.players.filter(p => !p.ai);
    const free = shuffle(room.edition.suspects.filter(s => s.id !== player.charId));
    for (let i = 0; i < opponents && i < free.length; i++) {
      const s = free[i];
      room.players.push({
        token: crypto.randomBytes(12).toString('hex'),
        name: s.name + tr(room, ' (IA)', ' (AI)'), charId: s.id, hand: [], eliminated: false,
        hints: 0, ws: null, ai: true, difficulty,
      });
    }
    log(room, tr(room, `Partida sozinho contra a IA: ${opponents} oponente(s), dificuldade ${AI_DIFFICULTIES[difficulty].label}.`, `Solo game against the AI: ${opponents} opponent(s), difficulty: ${AI_DIFFICULTIES[difficulty].labelEn}.`));
    startGame(room);
    return;
  }
  if (room.phase !== 'playing') return;

  /* ----- v6: resposta da consulta no modo de um celular só -----
   * Quem está com o aparelho responde PELA SUA VEZ NA FILA (não é o
   * jogador do turno): ou mostra uma das cartas que tem (msg.card), ou
   * confirma que não tem nenhuma (msg.card nulo — o servidor confere: se
   * ele TIVER alguma, a confirmação é recusada e a fila não anda). */
  if (t === 'disprove_check') {
    if (room.mode !== 'local' || !room.pending || room.pending.currentToken !== player.token) return;
    const triple = room.pending.triple;
    const matches = matchesOf(player, triple);
    const suggester = room.players.find(p => p.token === room.pending.suggesterToken);
    if (msg.card) {
      if (!matches.includes(msg.card)) return;
      room.lastShown = { toToken: suggester.token, fromToken: player.token, fromName: player.name, card: msg.card };
      log(room, tr(room, `${player.name} mostrou uma carta a ${suggester ? suggester.name : 'quem sugeriu'}.`, `${player.name} showed a card to ${suggester ? suggester.name : 'the suggester'}.`));
      room.pending = null;
      room.turnPhase = 'act';
      sendState(room);
      return;
    }
    if (matches.length) return; // tem carta: precisa mostrar uma, não pode dizer que não tem
    log(room, tr(room, `${player.name} não tem nenhuma das cartas da sugestão.`, `${player.name} does not have any of the suggested cards.`));
    room.pending.idx++;
    if (room.pending.idx >= room.pending.queue.length) {
      log(room, tr(room, `Ninguém conseguiu desmentir a sugestão de ${suggester ? suggester.name : 'quem sugeriu'}.`, `Nobody could disprove ${suggester ? suggester.name : 'the suggester'}'s suggestion.`));
      room.lastShown = null;
      room.pending = null;
      room.turnPhase = 'act';
    } else {
      const nxt = room.players.find(p => p.token === room.pending.queue[room.pending.idx]);
      room.pending.currentToken = nxt.token;
      room.pending.matches = matchesOf(nxt, triple);
    }
    sendState(room);
    return;
  }

  const cur = currentPlayer(room);
  const isCur = cur && cur.token === player.token;
  const myPos = player.charId ? room.pawnPos[player.charId] : null;

  /* ----- rolar o dado ----- */
  if (t === 'roll') {
    if (!isCur || room.turnPhase !== 'roll' || player.eliminated) return;
    room.dice = 1 + crypto.randomInt(6);
    room.moveLeft = room.dice;
    room.stepsTaken = 0;
    room.turnPhase = 'move';
    log(room, tr(room, `${player.name} rolou o dado: ${room.dice}.`, `${player.name} rolled the die: ${room.dice}.`));
    sendState(room);
    return;
  }

  /* ----- ficar no local e sugerir sem andar ----- */
  if (t === 'stay') {
    if (!isCur || !myPos || !myPos.loc) return;
    if (room.turnPhase !== 'roll' && !(room.turnPhase === 'move' && room.stepsTaken === 0)) return;
    room.moveLeft = 0;
    room.turnPhase = 'act';
    log(room, tr(room, `${player.name} ficou em ${locName(room, myPos.loc)} para sugerir dali.`, `${player.name} stayed in ${locName(room, myPos.loc)} to make a suggestion from there.`));
    sendState(room);
    return;
  }

  /* ----- passagem secreta ----- */
  if (t === 'use_passage') {
    if (!isCur || !myPos || !myPos.loc || room.usedPassage) return;
    const dest = passageDest(room, myPos.loc);
    if (!dest) return;
    const phaseOk = room.turnPhase === 'roll'
      || (room.turnPhase === 'move' && room.stepsTaken === 0)
      || (room.turnPhase === 'act' && room.enteredLoc === myPos.loc);
    if (!phaseOk) return;
    const from = myPos.loc;
    room.pawnPos[player.charId] = { loc: dest };
    room.usedPassage = true;
    room.enteredLoc = dest;
    room.moveLeft = 0;
    room.turnPhase = 'act';
    log(room, tr(room, `${player.name} usou a passagem secreta: ${locName(room, from)} → ${locName(room, dest)}.`, `${player.name} used the secret passage: ${locName(room, from)} → ${locName(room, dest)}.`));
    sendState(room);
    return;
  }

  /* ----- andar uma casa ----- */
  if (t === 'step') {
    if (!isCur || room.turnPhase !== 'move' || room.moveLeft <= 0 || !myPos) return;
    const x = msg.x, y = msg.y;
    if (!isStreet(x, y)) return; // destino precisa ser rua (não atravessa locais/paredes)
    let ok = false;
    if (myPos.loc) {
      // saindo de um local: só pelas ruas encostadas às portas dele
      ok = streetCellsByDoors(room, myPos.loc).some(([cx, cy]) => cx === x && cy === y);
    } else {
      ok = Math.abs(myPos.x - x) + Math.abs(myPos.y - y) === 1;
    }
    if (!ok) return;
    room.pathStack.push({ prev: { ...myPos } });
    room.pawnPos[player.charId] = { x, y };
    room.moveLeft--;
    room.stepsTaken++;
    sendState(room);
    return;
  }

  /* ----- percorrer um caminho casa a casa (v4) -----
   * O cliente PROPÕE o trajeto (lista de casas); o servidor valida o caminho
   * inteiro antes de mover: adjacência ortogonal, só casas de rua — exceto a
   * ÚLTIMA, que pode ser a casa da PORTA de um local (entrar é um passo como
   * outro qualquer, sem salto). Custo = comprimento do caminho; rotas mais
   * longas de propósito são aceitas se couberem nos pontos do dado. */
  if (t === 'path') {
    if (!isCur || room.turnPhase !== 'move' || room.moveLeft <= 0 || !myPos) return;
    const cells = msg.cells;
    if (!Array.isArray(cells) || cells.length === 0 || cells.length > room.moveLeft || cells.length > 40) return;
    let pos = myPos;
    const norm = [];
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (!Array.isArray(c) || c.length !== 2) return;
      const x = Number(c[0]), y = Number(c[1]);
      if (!Number.isInteger(x) || !Number.isInteger(y)) return;
      const last = i === cells.length - 1;
      const locHere = cellLoc(x, y);
      if (locHere) {
        if (!last || pos.loc) return; // nada de atravessar locais nem sair de um para outro
        if (!BOARD.locs[locHere].doors.some(([dx, dy]) => dx === x && dy === y)) return; // só pela porta
        if (Math.abs(pos.x - x) + Math.abs(pos.y - y) !== 1) return;
        norm.push({ enter: room.edition.slotToLoc[locHere] || locHere, dx: x, dy: y });
        pos = { loc: locHere };
      } else {
        if (!isStreet(x, y)) return;
        if (pos.loc) {
          if (!streetCellsByDoors(room, pos.loc).some(([cx, cy]) => cx === x && cy === y)) return;
        } else if (Math.abs(pos.x - x) + Math.abs(pos.y - y) !== 1) return;
        norm.push({ x, y });
        pos = { x, y };
      }
    }
    const anim = [];
    for (const st of norm) {
      room.pathStack.push({ prev: { ...room.pawnPos[player.charId] } });
      room.moveLeft--;
      room.stepsTaken++;
      if (st.enter) {
        anim.push([st.dx, st.dy]);
        room.pawnPos[player.charId] = { loc: st.enter };
        room.enteredLoc = st.enter;
        room.moveLeft = 0; // entrar encerra o movimento
        room.turnPhase = 'act';
        log(room, tr(room, `${player.name} percorreu o caminho e entrou em ${locName(room, st.enter)}.`, `${player.name} followed the path and entered ${locName(room, st.enter)}.`));
      } else {
        anim.push([st.x, st.y]);
        room.pawnPos[player.charId] = { x: st.x, y: st.y };
      }
    }
    broadcast(room, { type: 'pawn_path', charId: player.charId, cells: anim });
    sendState(room);
    return;
  }

  /* ----- desfazer o último passo (v4): devolve o ponto ----- */
  if (t === 'undo_step') {
    if (!isCur || room.turnPhase !== 'move' || !room.pathStack.length) return;
    const rec = room.pathStack.pop();
    room.pawnPos[player.charId] = rec.prev;
    room.moveLeft++;
    room.stepsTaken--;
    sendState(room);
    return;
  }

  /* ----- sugerir (só dentro de um local) ----- */
  if (t === 'suggest') {
    if (!isCur || room.turnPhase !== 'act' || room.suggestedThisTurn) return;
    const locId = locOf(room, player.charId);
    if (!locId) return;
    if (!room.edition.suspects.some(s => s.id === msg.suspect) || !room.edition.objects.some(o => o.id === msg.object)) return;
    room.pawnPos[msg.suspect] = { loc: locId }; // peão do suspeito citado é trazido ao local
    room.suggestedThisTurn = true;
    const triple = ['S:' + msg.suspect, 'O:' + msg.object, 'L:' + locId];
    /* Em inglês, a sugestão vira a frase que o aluno pratica dizer:
     * 'I suggest it was ... with the ... in the ...' (o 'The' inicial
     * do nome do lugar sai para não virar 'in the The Great...'). */
    log(room, tr(room,
      `${player.name} sugeriu: ${room.edition.cardById[triple[0]].name} com ${room.edition.cardById[triple[1]].name} em ${room.edition.cardById[triple[2]].name}.`,
      `${player.name} suggested: "I suggest it was ${room.edition.cardById[triple[0]].name} with the ${room.edition.cardById[triple[1]].name} in the ${room.edition.cardById[triple[2]].name.replace(/^The /, '')}."`));
    if (room.mode === 'local') beginLocalDisproof(room, player, triple);
    else { aiObserveSuggestion(room, player, triple); beginDisproof(room, player, triple); }
    return;
  }
  if (t === 'disprove') {
    if (room.mode === 'local') return; // no modo local a consulta anda por 'disprove_check'
    if (!room.pending || room.pending.currentToken !== player.token) return;
    if (!room.pending.matches.includes(msg.card)) return;
    resolveDisproof(room, player, msg.card);
    return;
  }

  /* ----- acusar (na própria vez, em qualquer fase do turno) ----- */
  if (t === 'accuse') {
    if (!isCur || !['roll', 'move', 'act'].includes(room.turnPhase)) return;
    const guess = ['S:' + msg.suspect, 'O:' + msg.object, 'L:' + msg.location];
    if (guess.some(g => !room.edition.cardById[g])) return;
    const correct = guess.every(g => room.envelope.includes(g));
    if (correct) {
      endGame(room, player, tr(room, `${player.name} acusou e acertou: ${guess.map(g => room.edition.cardById[g].name).join(' · ')}.`, `${player.name} made an accusation and got it right: ${guess.map(g => room.edition.cardById[g].name).join(' · ')}.`));
    } else {
      player.eliminated = true;
      aiObserve(room, (ai, brain) => { brain.excludedCombos.push(guess.slice()); });
      log(room, tr(room, `${player.name} acusou errado e está fora da investigação (mas continua desmentindo).`, `${player.name} made a wrong accusation and is out of the investigation (but still shows cards to disprove).`));
      const alive = turnOrder(room).filter(p => !p.eliminated);
      if (alive.length === 1) { endGame(room, alive[0], tr(room, `${alive[0].name} é o último investigador em pé.`, `${alive[0].name} is the last investigator standing.`)); return; }
      if (alive.length === 0) { endGame(room, null, tr(room, 'Todos caíram. O caso fica sem solução.', 'Everyone fell. The case remains unsolved.')); return; }
      nextTurn(room);
    }
    return;
  }

  /* ----- passar a vez ----- */
  if (t === 'end_turn') {
    if (!isCur || !['move', 'act'].includes(room.turnPhase)) return;
    nextTurn(room);
    return;
  }
}

/* ---------------- HTTP + upgrade ---------------- */

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.join(PUBLIC, urlPath);
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('não encontrado'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + wsAccept(key) + '\r\n\r\n');
  const conn = { room: null, player: null, localOwner: false };
  const ws = attachWS(socket, raw => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type === 'create') {
      const code = newCode();
      const room = { code, mode: 'online', hostToken: null, ownerToken: null, ownerWs: null, players: [], phase: 'lobby', log: [], pawnPos: {}, publicCards: [], envelope: null, turnIdx: 0, turnPhase: 'roll', turnCount: 0, dice: null, moveLeft: 0, stepsTaken: 0, pathStack: [], usedPassage: false, enteredLoc: null, suggestedThisTurn: false, pending: null, winner: null, lastShown: null, edition: EDITIONS[msg.edition] || DEFAULT_EDITION };
      rooms.set(code, room);
      if (msg.mode === 'solo') {
        room.mode = 'solo';
        rooms.set(code, room);
        joinRoom(room, ws, msg);
        return;
      }
      if (msg.mode === 'local') {
        /* v6: sala de um celular só — quem cria é o APARELHO DONO, não um
         * jogador; os jogadores entram como assentos via 'add_seat'. */
        room.mode = 'local';
        room.ownerToken = crypto.randomBytes(12).toString('hex');
        room.ownerWs = ws;
        conn.room = room; conn.localOwner = true;
        log(room, tr(room, 'Sala de um celular só criada neste aparelho.', 'One-phone room created on this device.'));
        ws.send(JSON.stringify({ type: 'joined', token: room.ownerToken, code: room.code, mode: 'local' }));
        sendState(room);
        return;
      }
      joinRoom(room, ws, msg);
      return;
    }
    if (msg.type === 'join') {
      const room = rooms.get(String(msg.code || '').toUpperCase());
      if (!room) { ws.send(JSON.stringify({ type: 'error', errorCode: 'room_not_found', message: 'Sala não encontrada. Confira o código.' })); return; }
      if (room.mode === 'local') { ws.send(JSON.stringify({ type: 'error', message: tr(room, 'Esta sala é de um celular só: a partida acontece no aparelho de quem criou a sala.', 'This is a one-phone room: the game happens on the device of whoever created the room.') })); return; }
      if (room.mode === 'solo') { ws.send(JSON.stringify({ type: 'error', message: tr(room, 'Esta é uma partida sozinho contra a IA: só o jogador dela entra.', 'This is a solo game against the AI: only its player can join.') })); return; }
      joinRoom(room, ws, msg);
      return;
    }
    /* errorCode 'session_expired': a sala sumiu (restart do servidor /
     * Render acordando sem as salas em memória) — o cliente limpa a
     * sessão morta e avisa na home, em vez de tentar de novo em loop.
     * 'room_not_found' (código digitado errado) NÃO limpa sessão. */
    if (msg.type === 'resume_local') {
      const room = rooms.get(String(msg.code || '').toUpperCase());
      if (!room || room.mode !== 'local' || !msg.token || room.ownerToken !== msg.token) {
        ws.send(JSON.stringify({ type: 'error', errorCode: 'session_expired', message: tr(room, 'Sessão expirada. Crie a sala de novo.', 'Session expired. Create the room again.') }));
        return;
      }
      conn.room = room; conn.localOwner = true;
      room.ownerWs = ws;
      ws.send(JSON.stringify(localState(room)));
      return;
    }
    if (msg.type === 'resume') {
      const room = rooms.get(String(msg.code || '').toUpperCase());
      const player = room && room.players.find(p => p.token === msg.token);
      if (!player) { ws.send(JSON.stringify({ type: 'error', errorCode: 'session_expired', message: tr(room, 'Sessão expirada. Entre de novo na sala.', 'Session expired. Join the room again.') })); return; }
      conn.room = room; conn.player = player;
      player.ws = ws;
      ws.send(JSON.stringify(publicState(room, player)));
      if (room.pending && room.pending.currentToken === player.token) {
        sendTo(player, { type: 'disprove_prompt', matches: room.pending.matches, suggesterName: (room.players.find(p => p.token === room.pending.suggesterToken) || {}).name });
      }
      sendState(room);
      maybeDriveAI(room);
      return;
    }
    /* ----- v8: Sair (botão Sair do cliente) ----- */
    if (msg.type === 'leave') {
      if (conn.room && conn.room.mode === 'solo') {
        if (conn.room.aiTimer) clearTimeout(conn.room.aiTimer);
        rooms.delete(conn.room.code);
        conn.room = null; conn.player = null;
        return;
      }
      if (conn.localOwner && conn.room && conn.room.mode === 'local') {
        // um celular só: sair encerra a partida local — a sala se dissolve
        rooms.delete(conn.room.code);
        conn.room = null; conn.localOwner = false;
        return;
      }
      if (conn.room && conn.player) {
        const room = conn.room, player = conn.player;
        conn.room = null; conn.player = null; // a conexão fica livre p/ outra sala
        leavePlayer(room, player);
      }
      return;
    }
    /* ----- v6: mensagens do aparelho dono (sala de um celular só) ----- */
    if (conn.localOwner && conn.room && conn.room.mode === 'local') {
      const room = conn.room;
      if (msg.type === 'add_seat') {
        if (room.phase !== 'lobby' || room.players.length >= 8) return;
        const s = room.edition.suspects.find(x => x.id === msg.charId);
        if (!s || room.players.some(p => p.charId === s.id)) return; // personagem não repete
        const name = (typeof msg.name === 'string' && msg.name.trim()) ? msg.name.trim().slice(0, 24) : s.name;
        const seat = { token: crypto.randomBytes(12).toString('hex'), name, charId: s.id, hand: [], eliminated: false, hints: 0, ws: null, localSeat: true };
        room.players.push(seat);
        log(room, tr(room, `${name} sentou à mesa como ${s.name} (${s.role}).`, `${name} sat at the table as ${s.name} (${s.role}).`));
        sendState(room);
        return;
      }
      if (msg.type === 'remove_seat') {
        if (room.phase !== 'lobby') return;
        room.players = room.players.filter(p => p.token !== msg.seatToken);
        sendState(room);
        return;
      }
      if (msg.type === 'start') {
        if (room.phase === 'lobby' && activePlayers(room).length >= 2) startGame(room);
        return;
      }
      if (msg.type === 'back_to_lobby') {
        if (room.phase === 'ended') {
          room.phase = 'lobby'; room.winner = null; room.envelope = null; room.pending = null; room.lastShown = null;
          room.players.forEach(p => { p.hand = []; p.eliminated = false; });
          log(room, tr(room, 'A mesa voltou ao saguão.', 'The table is back in the lobby.'));
          sendState(room);
        }
        return;
      }
      // ação de jogo: vale pelo assento indicado em 'as'
      const seat = room.players.find(p => p.token === msg.as);
      if (seat) handleMessage(room, seat, msg);
      return;
    }
    if (conn.room && conn.player) handleMessage(conn.room, conn.player, msg);
  }, () => {
    if (conn.localOwner && conn.room) conn.room.ownerWs = null;
    if (conn.player) {
      conn.player.ws = null;
      if (conn.room) {
        /* v8: se quem caiu devia desmentir, vale o comportamento já usado
         * para desconectado em beginDisproof: passada a graça de 800 ms
         * sem retomada, uma carta dele é mostrada automaticamente. */
        const room = conn.room, shower = conn.player;
        if (room.mode !== 'local' && room.pending && room.pending.currentToken === shower.token) {
          setTimeout(() => {
            if (rooms.has(room.code) && room.pending && room.pending.currentToken === shower.token && !shower.ws)
              resolveDisproof(room, shower, room.pending.matches[0]);
          }, 800);
        }
        sendState(room);
      }
    }
  });

  function joinRoom(room, wsConn, msg) {
    const existing = msg.token && room.players.find(p => p.token === msg.token);
    if (existing) {
      conn.room = room; conn.player = existing; existing.ws = wsConn;
      wsConn.send(JSON.stringify(publicState(room, existing)));
      sendState(room);
      return;
    }
    if (room.phase !== 'lobby') { wsConn.send(JSON.stringify({ type: 'error', message: tr(room, 'A partida já começou. Aguarde a próxima.', 'The game has already started. Wait for the next one.') })); return; }
    if (room.players.length >= 8) { wsConn.send(JSON.stringify({ type: 'error', message: tr(room, 'Sala cheia (8 jogadores).', 'Room full (8 players).') })); return; }
    const player = { token: crypto.randomBytes(12).toString('hex'), name: tr(room, 'Investigador', 'Investigator'), charId: null, hand: [], eliminated: false, hints: 0, ws: wsConn };
    room.players.push(player);
    if (!room.hostToken) room.hostToken = player.token;
    conn.room = room; conn.player = player;
    log(room, tr(room, 'Um investigador entrou na sala.', 'An investigator joined the room.'));
    wsConn.send(JSON.stringify({ type: 'joined', token: player.token, code: room.code }));
    sendState(room);
  }
});

server.listen(PORT, () => console.log('Protótipo no ar: http://localhost:' + PORT));
