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
};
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
    code: room.code,
    edition: room.edition.id,
    editionName: room.edition.name,
    phase: room.phase,
    isHost: viewer && room.hostToken === viewer.token,
    you: viewer ? {
      token: viewer.token, name: viewer.name, charId: viewer.charId,
      hand: viewer.hand, eliminated: viewer.eliminated,
      isYou: true,
    } : null,
    players: room.players.map(p => ({
      token: p.token, name: p.name, charId: p.charId,
      eliminated: p.eliminated, connected: !!p.ws,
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
  room.phase = 'playing';
  room.turnIdx = 0;
  room.turnPhase = 'roll';
  room.turnCount = 0;
  resetTurnFlags(room);
  room.winner = null;
  if (ed.id === 'expresso-ametista') {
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
  const text = `Um bilhete anônimo deslizou por baixo da sua porta: 'O caso NÃO envolve: ${room.edition.cardById[card].name}. Queime depois de ler.'`;
  log(room, 'Um bilhete anônimo circulou pelo trem.');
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
    log(room, `Ninguém conseguiu desmentir a sugestão de ${suggester.name}.`);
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
  if (!shower.ws) {
    // desconectado: mostra uma carta aleatória para não travar a mesa
    setTimeout(() => { if (room.pending && room.pending.currentToken === first.token) resolveDisproof(room, shower, first.matches[0]); }, 800);
  }
  sendState(room);
}

function resolveDisproof(room, shower, cardId) {
  if (!room.pending || room.pending.currentToken !== shower.token) return;
  const suggester = room.players.find(p => p.token === room.pending.suggesterToken);
  sendTo(suggester, { type: 'card_shown', card: cardId, fromName: shower.name });
  log(room, `${shower.name} mostrou uma carta a ${suggester ? suggester.name : 'quem sugeriu'}.`);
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
  log(room, `O aparelho vai passar de mão em mão para conferir a sugestão de ${suggester.name}.`);
  sendState(room);
}

function endGame(room, winner, reason) {
  room.phase = 'ended';
  room.winner = winner;
  room.pending = null;
  const env = room.envelope.map(id => room.edition.cardById[id].name).join(' · ');
  log(room, reason + ' O envelope continha: ' + env);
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
      log(room, 'A consulta se encerrou sem revelar nada: quem sugeriu saiu da mesa.');
    }
  }
  // 2) sai da mesa
  room.players = room.players.filter(p => p !== player);
  player.ws = null;
  log(room, `${player.name} saiu da partida.`);
  if (room.hostToken === player.token) room.hostToken = room.players.length ? room.players[0].token : null;
  if (!room.players.length) { rooms.delete(room.code); return; }
  // 3) a partida continua sem ele
  if (room.phase === 'playing') {
    const alive = turnOrder(room).filter(p => !p.eliminated);
    if (alive.length === 1) { endGame(room, alive[0], `${alive[0].name} é o último investigador em pé.`); return; }
    if (alive.length === 0) { endGame(room, null, 'Todos saíram ou caíram. O caso fica sem solução.'); return; }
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
      log(room, 'A mesa voltou ao saguão.');
      sendState(room);
    }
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
      log(room, `${player.name} mostrou uma carta a ${suggester ? suggester.name : 'quem sugeriu'}.`);
      room.pending = null;
      room.turnPhase = 'act';
      sendState(room);
      return;
    }
    if (matches.length) return; // tem carta: precisa mostrar uma, não pode dizer que não tem
    log(room, `${player.name} não tem nenhuma das cartas da sugestão.`);
    room.pending.idx++;
    if (room.pending.idx >= room.pending.queue.length) {
      log(room, `Ninguém conseguiu desmentir a sugestão de ${suggester ? suggester.name : 'quem sugeriu'}.`);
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
    log(room, `${player.name} rolou o dado: ${room.dice}.`);
    sendState(room);
    return;
  }

  /* ----- ficar no local e sugerir sem andar ----- */
  if (t === 'stay') {
    if (!isCur || !myPos || !myPos.loc) return;
    if (room.turnPhase !== 'roll' && !(room.turnPhase === 'move' && room.stepsTaken === 0)) return;
    room.moveLeft = 0;
    room.turnPhase = 'act';
    log(room, `${player.name} ficou em ${locName(room, myPos.loc)} para sugerir dali.`);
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
    log(room, `${player.name} usou a passagem secreta: ${locName(room, from)} → ${locName(room, dest)}.`);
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
        log(room, `${player.name} percorreu o caminho e entrou em ${locName(room, st.enter)}.`);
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
    log(room, `${player.name} sugeriu: ${room.edition.cardById[triple[0]].name} com ${room.edition.cardById[triple[1]].name} em ${room.edition.cardById[triple[2]].name}.`);
    if (room.mode === 'local') beginLocalDisproof(room, player, triple);
    else beginDisproof(room, player, triple);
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
      endGame(room, player, `${player.name} acusou e acertou: ${guess.map(g => room.edition.cardById[g].name).join(' · ')}.`);
    } else {
      player.eliminated = true;
      log(room, `${player.name} acusou errado e está fora da investigação (mas continua desmentindo).`);
      const alive = turnOrder(room).filter(p => !p.eliminated);
      if (alive.length === 1) { endGame(room, alive[0], `${alive[0].name} é o último investigador em pé.`); return; }
      if (alive.length === 0) { endGame(room, null, 'Todos caíram. O caso fica sem solução.'); return; }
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
      if (msg.mode === 'local') {
        /* v6: sala de um celular só — quem cria é o APARELHO DONO, não um
         * jogador; os jogadores entram como assentos via 'add_seat'. */
        room.mode = 'local';
        room.ownerToken = crypto.randomBytes(12).toString('hex');
        room.ownerWs = ws;
        conn.room = room; conn.localOwner = true;
        log(room, 'Sala de um celular só criada neste aparelho.');
        ws.send(JSON.stringify({ type: 'joined', token: room.ownerToken, code: room.code, mode: 'local' }));
        sendState(room);
        return;
      }
      joinRoom(room, ws, msg);
      return;
    }
    if (msg.type === 'join') {
      const room = rooms.get(String(msg.code || '').toUpperCase());
      if (!room) { ws.send(JSON.stringify({ type: 'error', message: 'Sala não encontrada. Confira o código.' })); return; }
      if (room.mode === 'local') { ws.send(JSON.stringify({ type: 'error', message: 'Esta sala é de um celular só: a partida acontece no aparelho de quem criou a sala.' })); return; }
      joinRoom(room, ws, msg);
      return;
    }
    if (msg.type === 'resume_local') {
      const room = rooms.get(String(msg.code || '').toUpperCase());
      if (!room || room.mode !== 'local' || !msg.token || room.ownerToken !== msg.token) {
        ws.send(JSON.stringify({ type: 'error', message: 'Sessão expirada. Crie a sala de novo.' }));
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
      if (!player) { ws.send(JSON.stringify({ type: 'error', message: 'Sessão expirada. Entre de novo na sala.' })); return; }
      conn.room = room; conn.player = player;
      player.ws = ws;
      ws.send(JSON.stringify(publicState(room, player)));
      if (room.pending && room.pending.currentToken === player.token) {
        sendTo(player, { type: 'disprove_prompt', matches: room.pending.matches, suggesterName: (room.players.find(p => p.token === room.pending.suggesterToken) || {}).name });
      }
      sendState(room);
      return;
    }
    /* ----- v8: Sair (botão Sair do cliente) ----- */
    if (msg.type === 'leave') {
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
        log(room, `${name} sentou à mesa como ${s.name} (${s.role}).`);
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
          log(room, 'A mesa voltou ao saguão.');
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
    if (room.phase !== 'lobby') { wsConn.send(JSON.stringify({ type: 'error', message: 'A partida já começou. Aguarde a próxima.' })); return; }
    if (room.players.length >= 8) { wsConn.send(JSON.stringify({ type: 'error', message: 'Sala cheia (8 jogadores).' })); return; }
    const player = { token: crypto.randomBytes(12).toString('hex'), name: 'Investigador', charId: null, hand: [], eliminated: false, hints: 0, ws: wsConn };
    room.players.push(player);
    if (!room.hostToken) room.hostToken = player.token;
    conn.room = room; conn.player = player;
    log(room, 'Um investigador entrou na sala.');
    wsConn.send(JSON.stringify({ type: 'joined', token: player.token, code: room.code }));
    sendState(room);
  }
});

server.listen(PORT, () => console.log('Protótipo no ar: http://localhost:' + PORT));
