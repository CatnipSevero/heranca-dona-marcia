'use strict';
/* Teste automatizado v8: clientes WebSocket simulados.
 * v8: confere o menu COLEÇÕES no cliente (botão, galeria, as 27 histórias
 * presentes e na faixa de 120–220 palavras, o arquivo-fonte
 * colecoes-historias.md com o mesmo texto), o BOTÃO SAIR (presença nas
 * telas, limpeza da sessão salva no cliente, leavePlayer no servidor) e a
 * regra dos peões de ocupantes enfileirados no canto do local; e roda a
 * suíte do Sair: saguão (sai um, sai o anfitrião, sala se dissolve),
 * partida online (sair na fila do desmentido mostra a carta sozinha, sair
 * na vez passa a vez, sobrar um encerra a partida) e modo local (sair
 * dissolve a sala e a retomada é recusada).
 * Suíte online (v1–v5.1): 3 clientes, um por aparelho. Verifica: criação de
 * sala, início, distribuição, SIGILO das mãos, CATÁLOGO v3 (profissões,
 * objetos-assinatura e locais novos), posições iniciais nos locais de
 * origem, DADO (1–6) e pontos de movimento, CAMINHO PERCORRIDO (v4): a
 * mensagem 'path' move o peão casa a casa com custo = comprimento do
 * caminho; o antigo SALTO 'enter' foi removido e é ignorado; teleporte e
 * atravessar local por casa que não é porta são rejeitados; uma ROTA
 * DELIBERADAMENTE MAIS LONGA custa os passos dela; DESFAZER PASSO devolve
 * o ponto e recua o peão; ENTRAR num local é o último passo do caminho,
 * sobre a casa da PORTA (habilita sugestão); FICAR no local (stay),
 * PASSAGEM SECRETA (Sede das Empresas → Alfândega do Porto), sugestão +
 * desmentido privado, acusação errada (eliminação) e acusação certa
 * (vitória + revelação do envelope);
 * v5: confere as 27 artes de carta em public/img e as referências do cliente.
 * v5.1: molde único das cartas com o nome gravado e NENHUM selo de tipo em
 * nenhuma exibição de carta (grade, públicas, modais, desmentido, dossiê).
 * v6.1: correção das cartas duplicadas — a caixa da carta é SÓ a arte (que
 * já traz nome/profissão gravados) + o ponto da cor do peão no canto.
 * v7: confere as 11 imagens de interior dos locais (board-loc-*.webp) em
 * public/img, as referências delas no tabuleiro e no cartão do local, e o
 * véu branco (#board-veil) sobre a arte do mapa no cliente.
 * Fase A (v9): EDIÇÕES no servidor e a terceira face, "O Caso do
 * Expresso Ametista" — suíte própria (ametistaSuite) com servidores
 * filhos em portas separadas: catálogo da edição nos mesmos slots,
 * distribuição/sugestão/desmentido na edição, e a DICA provada de forma
 * determinística (HINT_CHANCE=1: teto e privacidade; HINT_CHANCE=0:
 * nenhuma; e sala Porto Sereno no servidor de chance 1: nenhuma — a
 * dica é só da edição Ametista), online e no modo local (forToken).
 * v8.2: confere a pele LUXO NOTURNO na web: seletor Visual na tela
 * inicial, persistência da escolha por aparelho (localStorage dm_skin),
 * as 12 imagens da pele — as mesmas do porte Godot — íntegras em
 * public/img/luxo, e o Clássico intacto.
 * v8.3: confere a VITRINE da tela inicial seguindo a EDIÇÃO: os três
 * conjuntos SHOWCASE (Porto Sereno / Expresso Ametista / Hogwarts) de
 * carimbo, título, número do caso, foto da vítima e premissa existem
 * no cliente, as imagens são WebP íntegros, e a alternância é
 * exercitada num vm com DOM mínimo, campo a campo.
 * Suíte local (v6): UM cliente só, o aparelho dono. Verifica: criação da
 * sala local, CADASTRO de assentos (personagem não repete; segundo aparelho
 * é recusado), distribuição sem sobreposição, sequência de turnos por
 * assento (ações com 'as' errado são ignoradas), DESMENTIDO VIAJANTE (a
 * consulta passa por um jogador sem nenhuma das cartas — que confirma —
 * e para no seguinte, que tem; quem tem não pode dizer que não tem;
 * resposta fora da vez da fila é ignorada; a carta volta SÓ ao autor, em
 * lastShown), NINGUÉM DESMENTE (sugestão com as cartas do envelope num
 * local da própria mão do autor: todos confirmam que não têm) e o dossiê
 * por assento (mãos separadas por assento no estado + chave por assento
 * no cliente). */
const URL = process.env.TEST_URL || 'ws://localhost:8734';
const lines = [];
function say(...a) { const s = a.join(' '); lines.push(s); console.log(s); }
function assert(cond, msg) { if (!cond) throw new Error('FALHOU: ' + msg); say('  ok —', msg); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

class Client {
  constructor(label) {
    this.label = label; this.state = null; this.token = null; this.inbox = [];
    this.waiters = [];
    this.shownCards = []; this.prompts = [];
  }
  connect() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(this.url || URL);
      this.ws.onopen = () => res();
      this.ws.onerror = e => rej(new Error('WS erro ' + this.label + ': ' + (e.message || '')));
      this.ws.onmessage = ev => {
        const m = JSON.parse(ev.data);
        this.inbox.push(m);
        if (m.type === 'joined') this.token = m.token;
        if (m.type === 'state' || m.type === 'local_state') this.state = m;
        if (m.type === 'card_shown') this.shownCards.push(m);
        if (m.type === 'disprove_prompt') this.prompts.push(m);
        this.waiters = this.waiters.filter(w => { if (w.pred(m)) { w.res(m); return false; } return true; });
      };
    });
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  mark() { return this.inbox.length; }
  waitFrom(idx, pred, timeout = 7000, what = 'mensagem') {
    const hit = this.inbox.slice(idx).find(pred);
    if (hit) return Promise.resolve(hit);
    return new Promise((res, rej) => {
      const w = { pred, res };
      this.waiters.push(w);
      setTimeout(() => { this.waiters = this.waiters.filter(x => x !== w); rej(new Error(this.label + ': timeout esperando ' + what)); }, timeout);
    });
  }
  waitFor(pred, timeout, what) { return this.waitFrom(0, pred, timeout, what); }
  waitState(pred, what) { return this.waitFor(m => m.type === 'state' && pred(m), 7000, what).then(() => this.state); }
  waitStateFrom(idx, pred, what) { return this.waitFrom(idx, m => m.type === 'state' && pred(m), 7000, what).then(() => this.state); }
  /* v6: estados do modo local */
  waitLocal(pred, what) { return this.waitFor(m => m.type === 'local_state' && pred(m), 7000, what).then(() => this.state); }
  waitLocalFrom(idx, pred, what) { return this.waitFrom(idx, m => m.type === 'local_state' && pred(m), 7000, what).then(() => this.state); }
}

/* ---- BFS em CÉLULAS (v4): caminho casa a casa até entrar num local;
 * a última casa pode ser a PORTA do local (entrar = último passo). ---- */
function cellLocOf(board, x, y) {
  for (const [id, r] of Object.entries(board.locs)) if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return id;
  return null;
}
function planCells(board, pos) {
  const locs = board.locs;
  const isStreet = (x, y) => x >= 0 && y >= 0 && x < board.w && y < board.h && !cellLocOf(board, x, y);
  const key = (x, y) => x + ',' + y;
  const prev = new Map(); const q = [];
  const seed = (x, y) => { const k = key(x, y); if (!prev.has(k)) { prev.set(k, null); q.push([x, y]); } };
  let startCell = null;
  if (pos.loc) {
    for (const [dx, dy] of locs[pos.loc].doors) for (const [ox, oy] of DIRS) {
      const x = dx + ox, y = dy + oy; if (isStreet(x, y)) seed(x, y);
    }
  } else { startCell = [pos.x, pos.y]; prev.set(key(pos.x, pos.y), null); q.push([pos.x, pos.y]); }
  const build = (tx, ty, doorCell) => {
    const cells = []; let cur = [tx, ty];
    while (cur) { cells.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
    if (startCell && cells.length && cells[0][0] === startCell[0] && cells[0][1] === startCell[1]) cells.shift();
    if (doorCell) cells.push(doorCell);
    return cells;
  };
  while (q.length) {
    const [x, y] = q.shift();
    for (const [id, r] of Object.entries(locs)) {
      if (pos.loc === id) continue;
      for (const [dx, dy] of r.doors) {
        if (Math.abs(dx - x) + Math.abs(dy - y) === 1) return build(x, y, [dx, dy]);
      }
    }
    for (const [ox, oy] of DIRS) {
      const nx = x + ox, ny = y + oy, k = key(nx, ny);
      if (isStreet(nx, ny) && !prev.has(k)) { prev.set(k, [x, y]); q.push([nx, ny]); }
    }
  }
  return null;
}

/* BFS até um local ESPECÍFICO (v6): caminho casa a casa terminando na
 * porta do local-alvo — usado para levar o autor até o local cuja carta
 * está na própria mão dele (aí ninguém mais pode ter aquela carta). */
function planCellsTo(board, pos, targetLoc) {
  const locs = board.locs;
  const isStreet = (x, y) => x >= 0 && y >= 0 && x < board.w && y < board.h && !cellLocOf(board, x, y);
  const key = (x, y) => x + ',' + y;
  if (pos.loc === targetLoc) return [];
  const prev = new Map(); const q = [];
  const seed = (x, y) => { const k = key(x, y); if (!prev.has(k)) { prev.set(k, null); q.push([x, y]); } };
  let startCell = null;
  if (pos.loc) {
    for (const [dx, dy] of locs[pos.loc].doors) for (const [ox, oy] of DIRS) {
      const x = dx + ox, y = dy + oy; if (isStreet(x, y)) seed(x, y);
    }
  } else { startCell = [pos.x, pos.y]; prev.set(key(pos.x, pos.y), null); q.push([pos.x, pos.y]); }
  while (q.length) {
    const [x, y] = q.shift();
    for (const [ox, oy] of DIRS) {
      const nx = x + ox, ny = y + oy, k = key(nx, ny);
      if (isStreet(nx, ny) && !prev.has(k)) { prev.set(k, [x, y]); q.push([nx, ny]); }
    }
  }
  let best = null;
  for (const [dx, dy] of locs[targetLoc].doors) for (const [ox, oy] of DIRS) {
    const sx = dx + ox, sy = dy + oy;
    if (!prev.has(key(sx, sy))) continue;
    const cells = []; let cur = [sx, sy];
    while (cur) { cells.unshift(cur); cur = prev.get(key(cur[0], cur[1])); }
    if (startCell && cells.length && cells[0][0] === startCell[0] && cells[0][1] === startCell[1]) cells.shift();
    cells.push([dx, dy]);
    if (!best || cells.length < best.length) best = cells;
  }
  return best;
}

/* Envia o caminho (msg 'path') até onde os pontos deixarem;
 * devolve true se o trajeto terminou DENTRO de um local (pela porta). */
async function walk(cl) {
  const st = cl.state;
  const plan = planCells(st.catalog.board, st.pawnPos[st.you.charId]);
  assert(!!plan, cl.label + ' tem caminho até um local');
  const usable = plan.slice(0, st.moveLeft);
  const stepsBefore = st.stepsTaken;
  const mk = cl.mark();
  cl.send({ type: 'path', cells: usable });
  const lastCell = usable[usable.length - 1];
  const entered = usable.length === plan.length && !!cellLocOf(st.catalog.board, lastCell[0], lastCell[1]);
  if (entered) {
    await cl.waitStateFrom(mk, s => s.turnPhase === 'act', cl.label + ' entrou no local pelo caminho');
    assert(cl.state.stepsTaken === stepsBefore + usable.length, cl.label + ': entrar custou o comprimento do caminho (' + usable.length + ' passo(s), via porta)');
  } else {
    await cl.waitStateFrom(mk, s => s.moveLeft === st.moveLeft - usable.length, cl.label + ' percorreu o caminho');
    const p = cl.state.pawnPos[cl.state.you.charId];
    assert(p.x === lastCell[0] && p.y === lastCell[1], cl.label + ' terminou o caminho na casa (' + lastCell[0] + ',' + lastCell[1] + ')');
  }
  const p = cl.state.pawnPos[cl.state.you.charId];
  return cl.state.turnPhase === 'act' && !!p.loc;
}

/* Rota deliberadamente mais longa + desfazer passo (v4). */
async function detourUndo(cl) {
  const board = cl.state.catalog.board;
  const pos = cl.state.pawnPos[cl.state.you.charId];
  const isStreet = (x, y) => x >= 0 && y >= 0 && x < board.w && y < board.h && !cellLocOf(board, x, y);
  let A = null;
  if (pos.loc) {
    outer: for (const [dx, dy] of board.locs[pos.loc].doors) for (const [ox, oy] of DIRS) {
      const x = dx + ox, y = dy + oy; if (isStreet(x, y)) { A = [x, y]; break outer; }
    }
  } else {
    for (const [ox, oy] of DIRS) { const x = pos.x + ox, y = pos.y + oy; if (isStreet(x, y)) { A = [x, y]; break; } }
  }
  assert(!!A, cl.label + ': casa vizinha para o desvio');
  let B = null;
  for (const [ox, oy] of DIRS) {
    const x = A[0] + ox, y = A[1] + oy;
    if (!isStreet(x, y)) continue;
    if (!pos.loc && x === pos.x && y === pos.y) continue;
    B = [x, y]; break;
  }
  assert(!!B, cl.label + ': segunda casa para o desvio');
  const before = cl.state.moveLeft;
  const mk = cl.mark();
  cl.send({ type: 'path', cells: [A, B, A] }); // 3 passos para terminar em A — o direto custaria 1
  await cl.waitStateFrom(mk, s => s.moveLeft === before - 3, cl.label + ' percorreu o desvio');
  let p = cl.state.pawnPos[cl.state.you.charId];
  assert(p.x === A[0] && p.y === A[1], 'CUSTO DO CAMINHO: a rota longa (3 passos) custou 3 pontos e terminou onde a curta custaria 1');
  const mk2 = cl.mark();
  cl.send({ type: 'undo_step' });
  await cl.waitStateFrom(mk2, s => s.moveLeft === before - 2, cl.label + ' desfez um passo');
  p = cl.state.pawnPos[cl.state.you.charId];
  assert(p.x === B[0] && p.y === B[1], 'DESFAZER PASSO: o peão recuou uma casa e o ponto foi devolvido');
}

/* Responde aos prompts de desmentido novos e espera a resolução; confere o sigilo. */
async function settleDisproof(suggester, clients) {
  await sleep(350);
  for (const cl of clients) {
    if (cl !== suggester && cl.prompts.length) {
      const pr = cl.prompts[cl.prompts.length - 1];
      if (!pr._answered) { pr._answered = true; cl.send({ type: 'disprove', card: pr.matches[0] }); say('  ' + cl.label + ' desmentiu com uma carta.'); }
    }
  }
  const mk = suggester.mark();
  await suggester.waitFrom(mk, m => m.type === 'state' && m.log.length &&
    /mostrou uma carta|Ninguém conseguiu desmentir/.test(m.log[m.log.length - 1].text), 7000, 'resolução do desmentido')
    .catch(() => suggester.waitFrom(0, m => m.type === 'state' && m.log.length &&
      /mostrou uma carta|Ninguém conseguiu desmentir/.test(m.log[m.log.length - 1].text), 3000, 'resolução do desmentido (caixa)'));
  await sleep(250);
}

/* ================= v6: SUÍTE DO MODO DE UM CELULAR SÓ ================= */
async function localSuite() {
  say('== Teste v6 — modo de um celular só (passa e repassa) ==');
  const fs = require('fs'), path = require('path');
  const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  for (const frag of ['Um celular só', 'btn-create-local', 'add_seat', 'resume_local', 'ov-handoff', 'Passe o celular para', 'disprove_check', 'Encerrar minha vez e passar o celular'])
    assert(html.includes(frag), 'cliente local: contém "' + frag + '"');
  assert(/function marksKey\(\)[^}]*LM\.viewSeat/.test(html), 'dossiê local: a chave das marcas é POR ASSENTO (LM.viewSeat), não por aparelho');

  /* ---------- L1: cadastro, distribuição e rodízio de turnos ---------- */
  const D = new Client('Dono');
  await D.connect();
  D.send({ type: 'create', mode: 'local' });
  const joinedD = await D.waitFor(m => m.type === 'joined' && m.mode === 'local', 6000, 'joined local');
  assert(!!joinedD.token, 'o aparelho dono recebeu seu token de dono');
  await D.waitLocal(s => s.phase === 'lobby' && Array.isArray(s.seats), 'estado local no saguão');
  assert(D.state.mode === 'local' && D.state.seats.length === 0, 'sala local nasce sem assentos');
  D.send({ type: 'add_seat', name: 'Ana', charId: 'juan' });
  D.send({ type: 'add_seat', name: 'Beto', charId: 'caio' });
  D.send({ type: 'add_seat', name: 'Cida', charId: 'camila' });
  await D.waitLocal(s => s.seats.length === 3, 'três assentos cadastrados');
  D.send({ type: 'add_seat', name: 'Repetido', charId: 'juan' });
  await sleep(300);
  assert(D.state.seats.length === 3, 'personagem repetido é rejeitado no cadastro');
  const E = new Client('Intruso');
  await E.connect();
  E.send({ type: 'join', code: D.state.code });
  const errE = await E.waitFor(m => m.type === 'error', 6000, 'recusa do segundo aparelho');
  assert(/celular só/.test(errE.message), 'sala local não aceita um segundo aparelho: "' + errE.message + '"');
  E.ws.close();
  const mkStart = D.mark();
  D.send({ type: 'start' });
  await D.waitLocalFrom(mkStart, s => s.phase === 'playing', 'início da partida local');
  const seats = D.state.seats;
  seats.forEach(st => assert(st.hand.length === 8, 'assento ' + st.name + ' com 8 cartas'));
  const allL = seats.flatMap(st => st.hand);
  assert(new Set(allL).size === 24, 'distribuição local: 24 cartas distintas, sem sobreposição');
  assert(D.state.publicCards.length === 0, 'sem sobras com 3 assentos');
  // DOSSIÊ POR ASSENTO (lado do servidor): cada mão viaja amarrada ao seu assento
  const handByToken = Object.fromEntries(seats.map(st => [st.token, st.hand.slice().sort().join()]));
  assert(new Set(Object.values(handByToken)).size === 3, 'as três mãos são conjuntos distintos, um por assento');
  // rodízio: assento 0 → 1 → 2 → 0, sempre pelo aparelho dono com 'as'
  for (let k = 0; k < 3; k++) {
    const cur = seats[k % 3];
    assert(D.state.turnToken === cur.token, 'vez do assento ' + cur.name + ' (' + (k + 1) + 'ª da rodada)');
    const mkR = D.mark();
    D.send({ type: 'roll', as: cur.token });
    await D.waitLocalFrom(mkR, s => s.turnPhase === 'move' && s.turnToken === cur.token, cur.name + ' rolou o dado');
    const mkE = D.mark();
    D.send({ type: 'end_turn', as: cur.token });
    await D.waitLocalFrom(mkE, s => s.turnToken === seats[(k + 1) % 3].token, 'o aparelho passou para ' + seats[(k + 1) % 3].name);
  }
  assert(D.state.turnToken === seats[0].token, 'a rodada fechou e a vez voltou ao primeiro assento');
  D.send({ type: 'roll', as: seats[1].token }); // vez é do assento 0
  await sleep(300);
  assert(D.state.turnPhase === 'roll' && D.state.turnToken === seats[0].token, 'ação em nome de outro assento é ignorada');
  D.ws.close();
  say('L1 ok: cadastro, distribuição, dossiê por assento e rodízio de turnos.');

  /* ---------- L2: desmentido viajante (um não tem, o próximo tem) ---------- */
  let hopDone = false;
  for (let attempt = 0; attempt < 4 && !hopDone; attempt++) {
    const R = new Client('DonoL2.' + attempt);
    await R.connect();
    R.send({ type: 'create', mode: 'local' });
    await R.waitFor(m => m.type === 'joined' && m.mode === 'local', 6000, 'joined L2');
    R.send({ type: 'add_seat', name: 'Sug', charId: 'juan' });
    R.send({ type: 'add_seat', name: 'Meio', charId: 'caio' });
    R.send({ type: 'add_seat', name: 'Fim', charId: 'camila' });
    await R.waitLocal(s => s.seats && s.seats.length === 3, 'assentos L2');
    R.send({ type: 'start' });
    await R.waitLocal(s => s.phase === 'playing', 'início L2');
    const [sg, mid, fim] = R.state.seats;
    const originLoc = 'L:colegio'; // o Professor começa no Colégio
    let pick = null;
    outer:
    for (const a of R.state.catalog.suspects.map(s => 'S:' + s.id)) {
      for (const b of R.state.catalog.objects.map(o => 'O:' + o.id)) {
        const T = [a, b, originLoc];
        if (T.some(c => mid.hand.includes(c))) continue;
        if (!T.some(c => fim.hand.includes(c))) continue;
        pick = { a, b, T }; break outer;
      }
    }
    if (!pick) { say('  (tentativa ' + attempt + ': o baralho não permite o cenário de dois saltos — nova sala)'); R.ws.close(); continue; }
    const mkStay = R.mark();
    R.send({ type: 'stay', as: sg.token });
    await R.waitLocalFrom(mkStay, s => s.turnPhase === 'act' && s.turnToken === sg.token, 'Sug ficou no Colégio');
    const mkSug = R.mark();
    R.send({ type: 'suggest', as: sg.token, suspect: pick.a.slice(2), object: pick.b.slice(2) });
    await R.waitLocalFrom(mkSug, s => s.turnPhase === 'disproof' && !!s.pendingDetail, 'consulta aberta');
    let pd = R.state.pendingDetail;
    assert(pd.currentToken === mid.token, 'a consulta começa pelo jogador seguinte (Meio)');
    assert(pd.matches.length === 0, 'Meio não tem nenhuma das três cartas da sugestão');
    assert(R.state.lastShown === null, 'nenhuma carta foi revelada até aqui');
    R.send({ type: 'disprove_check', as: fim.token, card: null }); // fora da vez da fila
    await sleep(300);
    assert(R.state.pendingDetail && R.state.pendingDetail.currentToken === mid.token, 'resposta fora da vez da consulta é ignorada');
    const mkMid = R.mark();
    R.send({ type: 'disprove_check', as: mid.token, card: null });
    await R.waitLocalFrom(mkMid, s => s.pendingDetail && s.pendingDetail.currentToken === fim.token, 'a consulta viajou para Fim');
    pd = R.state.pendingDetail;
    assert(pd.matches.length >= 1, 'Fim tem ao menos uma das cartas');
    assert(R.state.lastShown === null, 'a carta ainda não voltou ao autor');
    R.send({ type: 'disprove_check', as: fim.token, card: null }); // tendo carta, não pode dizer que não tem
    await sleep(300);
    assert(R.state.pendingDetail && R.state.pendingDetail.currentToken === fim.token, 'quem tem carta não pode dizer que não tem');
    const shownCard = pd.matches[0];
    const mkFim = R.mark();
    R.send({ type: 'disprove_check', as: fim.token, card: shownCard });
    await R.waitLocalFrom(mkFim, s => s.turnPhase === 'act' && !s.pendingDetail, 'desmentido resolvido');
    assert(R.state.lastShown && R.state.lastShown.toToken === sg.token, 'a carta mostrada volta SÓ ao autor da sugestão');
    assert(R.state.lastShown.card === shownCard && pick.T.includes(R.state.lastShown.card), 'a carta devolvida é a escolhida por Fim, uma das três sugeridas');
    assert(R.state.lastShown.fromName === 'Fim', 'a devolução registra quem mostrou (Fim)');
    hopDone = true;
    R.ws.close();
  }
  assert(hopDone, 'desmentido em dois saltos (um não tem, o próximo tem) funcionou no modo local');
  say('L2 ok: o aparelho viajou pela fila e a carta voltou só ao autor.');

  /* ---------- L3: ninguém desmente ---------- */
  {
    const R = new Client('DonoL3');
    await R.connect();
    R.send({ type: 'create', mode: 'local' });
    await R.waitFor(m => m.type === 'joined' && m.mode === 'local', 6000, 'joined L3');
    R.send({ type: 'add_seat', name: 'Sug', charId: 'juan' });
    R.send({ type: 'add_seat', name: 'Meio', charId: 'caio' });
    R.send({ type: 'add_seat', name: 'Fim', charId: 'camila' });
    await R.waitLocal(s => s.seats && s.seats.length === 3, 'assentos L3');
    R.send({ type: 'start' });
    await R.waitLocal(s => s.phase === 'playing', 'início L3');
    const [sg, mid, fim] = R.state.seats;
    const dealt = new Set([...R.state.seats.flatMap(x => x.hand), ...R.state.publicCards]);
    const envS = R.state.catalog.suspects.map(s => 'S:' + s.id).find(id => !dealt.has(id));
    const envO = R.state.catalog.objects.map(o => 'O:' + o.id).find(id => !dealt.has(id));
    assert(!!envS && !!envO, 'envelope deduzível no teste (suspeito e objeto fora das mãos)');
    const myLocCard = sg.hand.find(c => c[0] === 'L');
    assert(!!myLocCard, 'o autor tem uma carta de local para ir até ele');
    const targetLoc = myLocCard.slice(2);
    // leva o autor até o local da própria mão, passando a vez dos outros
    let guard = 0;
    while (guard++ < 80) {
      const cur = R.state;
      if (cur.phase !== 'playing') break;
      const meSeat = cur.seats.find(x => x.token === cur.turnToken);
      const myPos = cur.pawnPos[meSeat.charId];
      if (meSeat.token === sg.token && myPos.loc === targetLoc && cur.turnPhase !== 'disproof') break;
      if (cur.turnPhase === 'roll') {
        const mk = R.mark();
        R.send({ type: 'roll', as: meSeat.token });
        await R.waitLocalFrom(mk, () => true, 'rolou (L3)');
      }
      if (R.state.turnPhase === 'move') {
        if (R.state.turnToken === sg.token) {
          const plan = planCellsTo(R.state.catalog.board, R.state.pawnPos[sg.charId], targetLoc);
          assert(!!plan, 'há caminho até o local-alvo');
          if (plan.length) {
            const mk = R.mark();
            R.send({ type: 'path', as: sg.token, cells: plan.slice(0, R.state.moveLeft) });
            await R.waitLocalFrom(mk, () => true, 'andou (L3)');
          }
        }
        if (R.state.phase === 'playing' && R.state.turnPhase === 'move' && R.state.turnToken === meSeat.token) {
          const mk = R.mark();
          R.send({ type: 'end_turn', as: meSeat.token });
          await R.waitLocalFrom(mk, () => true, 'passou a vez (L3)');
        }
      }
    }
    assert(R.state.pawnPos[sg.charId].loc === targetLoc, 'o autor chegou ao local cuja carta está na mão dele');
    if (R.state.turnPhase === 'roll') {
      const mk = R.mark();
      R.send({ type: 'stay', as: sg.token });
      await R.waitLocalFrom(mk, s => s.turnPhase === 'act', 'Sug ficou no local (L3)');
    }
    assert(R.state.turnPhase === 'act' && R.state.turnToken === sg.token, 'é a vez de sugerir do autor, dentro do local');
    const mkSug = R.mark();
    R.send({ type: 'suggest', as: sg.token, suspect: envS.slice(2), object: envO.slice(2) });
    await R.waitLocalFrom(mkSug, s => s.turnPhase === 'disproof' && !!s.pendingDetail, 'consulta L3 aberta');
    for (const checker of [mid, fim]) {
      assert(R.state.pendingDetail.currentToken === checker.token, 'a consulta L3 está com ' + checker.name);
      assert(R.state.pendingDetail.matches.length === 0, checker.name + ' não tem nenhuma das três (a sugestão é o envelope + o local da mão do autor)');
      const mk = R.mark();
      R.send({ type: 'disprove_check', as: checker.token, card: null });
      await R.waitLocalFrom(mk, s => !s.pendingDetail || s.pendingDetail.currentToken !== checker.token, 'a consulta L3 andou');
    }
    assert(R.state.turnPhase === 'act' && !R.state.pendingDetail, 'a consulta L3 se encerrou');
    assert(R.state.lastShown === null, 'ninguém desmentiu: nada foi mostrado ao autor');
    assert(R.state.log.some(e => /Ninguém conseguiu desmentir/.test(e.text)), 'o registro anuncia que ninguém desmentiu');
    R.ws.close();
  }
  say('L3 ok: ninguém desmentiu — o aparelho voltou ao autor sem revelar nada.');
}

/* ---------- v8: suíte do botão Sair ----------
 * 1) Saguão: um jogador sai (a mesa segue), o anfitrião sai (o posto
 * passa a quem ficou) e a sala vazia se dissolve (o código morre).
 * 2) Partida online com 4: quem está na fila do desmentido sai e uma
 * carta dele é mostrada automaticamente a quem sugeriu; quem está na
 * vez sai e a vez passa a quem vinha depois; quando sobra um
 * investigador, a partida termina com ele de vencedor.
 * 3) Modo local: sair dissolve a sala — nem a retomada do aparelho dono
 * nem um join pelo código encontram a sala de novo. */
async function leaveSuite() {
  say('== Suíte v8: Sair (saguão, partida online, modo local) ==');

  /* --- 1) saguão --- */
  {
    const X = new Client('X'); const Y = new Client('Y');
    await Promise.all([X.connect(), Y.connect()]);
    X.send({ type: 'create' });
    await X.waitFor(m => m.type === 'joined', 6000, 'joined X');
    await X.waitState(s => !!s.code, 'sala de X');
    const code = X.state.code;
    Y.send({ type: 'join', code });
    await Y.waitFor(m => m.type === 'joined', 6000, 'joined Y');
    await X.waitState(s => s.players.length === 2, 'dois no saguão');
    const mkX = X.mark();
    Y.send({ type: 'leave' });
    await X.waitStateFrom(mkX, s => s.players.length === 1, 'X vê Y sair do saguão');
    assert(X.state.players[0].token === X.token, 'saguão: restou só o anfitrião');
    X.send({ type: 'leave' });
    await sleep(300);
    const Z = new Client('Z'); await Z.connect();
    const mkZ = Z.mark();
    Z.send({ type: 'join', code });
    const err = await Z.waitFrom(mkZ, m => m.type === 'error', 6000, 'erro ao entrar em sala dissolvida');
    assert(/não encontrada/i.test(err.message), 'saguão: a sala vazia após a saída se dissolve ("' + err.message + '")');
    Z.ws.close();

    const H = new Client('H'); const G = new Client('G');
    await Promise.all([H.connect(), G.connect()]);
    H.send({ type: 'create' });
    await H.waitFor(m => m.type === 'joined', 6000, 'joined H');
    await H.waitState(s => !!s.code, 'sala de H');
    G.send({ type: 'join', code: H.state.code });
    await G.waitFor(m => m.type === 'joined', 6000, 'joined G');
    await G.waitState(s => s.players.length === 2, 'dois no segundo saguão');
    const mkG = G.mark();
    H.send({ type: 'leave' });
    await G.waitStateFrom(mkG, s => s.players.length === 1, 'G vê o anfitrião sair');
    assert(G.state.isHost === true, 'saguão: o posto de anfitrião passa a quem ficou');
    H.ws.close(); G.ws.close(); X.ws.close(); Y.ws.close();
  }
  say('Sair do saguão ok.');

  /* --- 2) partida online com 4 jogadores --- */
  {
    const P = new Client('P'); const Q = new Client('Q'); const R = new Client('R'); const T = new Client('T');
    const all = [P, Q, R, T];
    await Promise.all(all.map(c => c.connect()));
    P.send({ type: 'create' });
    await P.waitFor(m => m.type === 'joined', 6000, 'joined P');
    await P.waitState(s => !!s.code, 'sala de P');
    const code = P.state.code;
    for (const c of [Q, R, T]) c.send({ type: 'join', code });
    for (const c of [Q, R, T]) await c.waitFor(m => m.type === 'joined', 6000, 'joined ' + c.label);
    P.send({ type: 'set_profile', name: 'P', charId: 'juan' });
    Q.send({ type: 'set_profile', name: 'Q', charId: 'caio' });
    R.send({ type: 'set_profile', name: 'R', charId: 'camila' });
    T.send({ type: 'set_profile', name: 'T', charId: 'izaias' });
    await P.waitState(s => s.players.filter(p => p.charId).length === 4, 'quatro personagens');
    P.send({ type: 'start' });
    await P.waitState(s => s.phase === 'playing', 'partida de 4 começou');
    await sleep(200);
    assert(P.state.turnToken === P.token, 'a vez começa com P');
    // P fica no local de origem e sugere uma carta da mão de Q (ou R, ou T)
    let triple = null;
    for (const cand of [Q, R, T]) {
      const hand = cand.state.you.hand;
      const sCard = hand.find(c => c[0] === 'S');
      const oCard = hand.find(c => c[0] === 'O');
      if (sCard) { triple = { suspect: sCard.slice(2), object: 'apagador' }; break; }
      if (oCard) { triple = { suspect: 'duth', object: oCard.slice(2) }; break; }
    }
    assert(!!triple, 'há uma sugestão possível mirando a mão de outro jogador');
    P.send({ type: 'stay' });
    await P.waitState(s => s.turnPhase === 'act', 'P ficou no local para sugerir');
    const mkP0 = P.mark();
    P.send({ type: 'suggest', ...triple });
    await P.waitStateFrom(mkP0, s => s.turnPhase === 'disproof' && !!s.pendingFor, 'a consulta abriu');
    const shower = all.find(c => c.token === P.state.pendingFor);
    assert(!!shower && shower !== P, 'a consulta está com ' + (shower && shower.label));
    // quem deve desmentir SAI: uma carta dele é mostrada automaticamente
    const shownBefore = P.shownCards.length;
    const mkP1 = P.mark();
    shower.send({ type: 'leave' });
    await P.waitFrom(mkP1, m => m.type === 'card_shown', 6000, 'carta mostrada automaticamente a P');
    assert(P.shownCards.length === shownBefore + 1, 'sair na fila do desmentido mostra uma carta automaticamente (como o desconectado)');
    await P.waitStateFrom(mkP1, s => s.turnPhase === 'act' && s.players.length === 3, 'a consulta se resolveu e a mesa tem 3');
    assert(!P.state.players.some(p => p.token === shower.token), 'quem saiu sumiu da mesa');
    // quem está na vez SAI: a vez passa a quem vinha depois na ordem
    const rest = [Q, R, T].filter(c => c !== shower);
    const nextUp = rest[0], lastOne = rest[1];
    const mkN = nextUp.mark();
    P.send({ type: 'leave' });
    await nextUp.waitStateFrom(mkN, s => s.players.length === 2 && s.turnToken === nextUp.token, 'a vez passou a ' + nextUp.label);
    assert(nextUp.state.turnPhase === 'roll' && nextUp.state.phase === 'playing', 'a partida continua, na fase de rolar, com ' + nextUp.label);
    // o penúltimo SAI: sobra um investigador, que vence
    const mkL = lastOne.mark();
    nextUp.send({ type: 'leave' });
    await lastOne.waitStateFrom(mkL, s => s.phase === 'ended', 'a partida termina quando sobra um investigador');
    assert(lastOne.state.winner && lastOne.state.winner.name === lastOne.state.you.name, 'o último investigador em pé vence quando os demais saem');
    all.forEach(c => c.ws.close());
  }
  say('Sair no meio da partida online ok (desmentido resolvido, vez passada, fim por abandono).');

  /* --- 3) modo local: sair dissolve a sala --- */
  {
    const D = new Client('D'); await D.connect();
    D.send({ type: 'create', mode: 'local' });
    const joined = await D.waitFor(m => m.type === 'joined' && m.mode === 'local', 6000, 'joined local (sair)');
    await D.waitLocal(s => s.phase === 'lobby', 'cadastro local aberto');
    const code = D.state.code, ownerToken = joined.token;
    D.send({ type: 'add_seat', name: 'Um', charId: 'juan' });
    await D.waitLocal(s => s.seats.length === 1, 'um assento');
    D.send({ type: 'add_seat', name: 'Dois', charId: 'caio' });
    await D.waitLocal(s => s.seats.length === 2, 'dois assentos');
    D.send({ type: 'start' });
    await D.waitLocal(s => s.phase === 'playing', 'partida local começou');
    D.send({ type: 'leave' });
    await sleep(300);
    const mkD = D.mark();
    D.send({ type: 'resume_local', code, token: ownerToken });
    const err = await D.waitFrom(mkD, m => m.type === 'error', 6000, 'erro ao retomar a sala local encerrada');
    assert(/Sessão expirada/.test(err.message), 'modo local: sair dissolve a sala e a retomada é recusada ("' + err.message + '")');
    const E = new Client('E'); await E.connect();
    const mkE = E.mark();
    E.send({ type: 'join', code });
    const err2 = await E.waitFrom(mkE, m => m.type === 'error', 6000, 'erro ao entrar na sala local dissolvida');
    assert(/não encontrada/i.test(err2.message), 'modo local: o código da sala encerrada não existe mais');
    D.ws.close(); E.ws.close();
  }
  say('Sair no modo local ok.');
}


/* ================= Fase A: SUÍTE DA EDIÇÃO EXPRESSO AMETISTA =================
 * Servidores filhos em portas próprias, com HINT_CHANCE forçado por
 * ambiente: 8741 → 1 (a dica SEMPRE sai quando elegível: prova teto,
 * privacidade e conteúdo) e 8742 → 0 (nunca sai). No servidor de chance
 * 1, uma sala Porto Sereno também não recebe dica nenhuma: a dica é da
 * EDIÇÃO, não do servidor. */
async function ametistaSuite() {
  say('== Teste Fase A — edição Expresso Ametista (edições + dicas) ==');
  const fs = require('fs'), path = require('path');
  const { spawn } = require('child_process');
  const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  const serverSrc = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');

  // --- estáticas: servidor multi-edições, cliente com a 3ª face ---
  assert(serverSrc.includes('EDITIONS') && serverSrc.includes("'expresso-ametista'"), 'servidor: existe a edição expresso-ametista');
  assert(serverSrc.includes('function maybeHint') && serverSrc.includes('HINT_CHANCE'), 'servidor: o sistema de dicas existe e a chance é configurável');
  assert(serverSrc.includes('Um bilhete anônimo circulou pelo trem.'), 'servidor: o registro público do bilhete não revela conteúdo nem destinatário');
  for (const frag of ['🚂 Expresso Ametista', 'data-face="ametista"', 'data-face="hogwarts"', 'Hogwarts', 'modal-hint', "m.type === 'hint'", 'COLECOES_AMETISTA', 'img/ametista/mapa.webp', 'img/ametista/board-loc-${id}.webp', 'ed-ametista', "edition: HOME_EDITION"])
    assert(html.includes(frag), 'cliente ametista: contém "' + frag + '"');

  // --- arte da edição: 47 arquivos íntegros em public/img/ametista ---
  const amDir = path.join(__dirname, 'public', 'img', 'ametista');
  const SUS = ['vera', 'tomas', 'odette', 'heitor', 'ligia', 'anselmo', 'rui', 'cecilia'];
  const OBJ = ['cartola', 'corta-charutos', 'bola', 'chave-inglesa', 'champanhe', 'eter', 'camera', 'chave-mestra'];
  const LOC = ['suite', 'biblioteca', 'enfermaria', 'jogos', 'bagagens', 'cabine', 'salao', 'restaurante', 'cozinha', 'bar', 'plataforma'];
  const wantAm = ['mapa.webp',
    ...LOC.map(l => 'board-loc-' + l + '.webp'),
    ...SUS.map(s => s + '.webp'),
    ...SUS.map(s => 'card-pessoa-' + s + '.webp'),
    ...OBJ.map(o => 'card-objeto-' + o + '.webp'),
    ...LOC.map(l => 'card-lugar-' + l + '.webp')];
  assert(wantAm.length === 47, 'a edição pede exatamente 47 arquivos de arte (mapa + 11 interiores + 8 retratos + 27 cartas)');
  for (const f of wantAm) {
    const p = path.join(amDir, f);
    assert(fs.existsSync(p) && fs.statSync(p).size > 5000, 'arte ametista presente e íntegra: ametista/' + f);
    const head = fs.readFileSync(p).subarray(0, 12);
    assert(head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP', 'arte ametista é WebP válido: ametista/' + f);
  }
  // as coleções do Ametista: 27 peças, textos curtos, artes da edição
  const mAm = html.match(/const COLECOES_AMETISTA = (\{[\s\S]*?\n\});/);
  assert(!!mAm, 'cliente ametista: o bloco COLECOES_AMETISTA está no cliente');
  const colAm = JSON.parse(mAm[1]);
  let pecasAm = 0;
  for (const g of ['personagens', 'objetos', 'lugares']) {
    assert(colAm[g] && colAm[g].itens.length === (g === 'lugares' ? 11 : 8), 'coleções ametista: o grupo ' + g + ' tem o número certo de peças');
    for (const it of colAm[g].itens) {
      pecasAm++;
      assert(typeof it.historia === 'string' && it.historia.trim().split(/\s+/).length >= 25, 'coleções ametista: texto de apresentação presente em ' + it.card);
      assert(it.arte.startsWith('img/ametista/') && fs.existsSync(path.join(__dirname, 'public', it.arte)), 'coleções ametista: a arte de ' + it.card + ' é da edição');
    }
  }
  assert(pecasAm === 27, 'coleções ametista: 27 peças no total');

  // --- sobe os dois servidores filhos ---
  const kids = [];
  const boot = async (port, env) => {
    const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, PORT: String(port), ...env }, stdio: 'ignore' });
    kids.push(child);
    const url = 'ws://localhost:' + port;
    for (let i = 0; i < 50; i++) {
      try { const probe = new Client('probe'); probe.url = url; await probe.connect(); probe.ws.close(); return url; }
      catch { await sleep(150); }
    }
    throw new Error('o servidor filho na porta ' + port + ' não subiu');
  };
  const hintsOf = c => c.inbox.filter(m => m.type === 'hint');
  const passTurn = async c => { // rola o dado e passa a vez (vale de qualquer posição)
    c.send({ type: 'roll' });
    await c.waitState(s => s.turnPhase === 'move', c.label + ' rolou');
    c.send({ type: 'end_turn' });
  };

  try {
    const url1 = await boot(8741, { HINT_CHANCE: '1' });
    const url0 = await boot(8742, { HINT_CHANCE: '0' });

    /* ---------- sala Ametista online (chance 1) ---------- */
    const X = new Client('X'); X.url = url1;
    const Y = new Client('Y'); Y.url = url1;
    await Promise.all([X.connect(), Y.connect()]);
    X.send({ type: 'create', edition: 'expresso-ametista' });
    await X.waitFor(m => m.type === 'joined', 6000, 'joined X');
    await X.waitState(s => !!s.code, 'estado inicial de X');
    const code = X.state.code;
    assert(X.state.edition === 'expresso-ametista', 'a sala nasceu na edição expresso-ametista');
    assert(X.state.catalog.suspects.map(s => s.id).join(',') === SUS.join(','), 'catálogo ametista: os 8 suspeitos do canon, na ordem');
    assert(X.state.catalog.objects.map(o => o.id).join(',') === OBJ.join(','), 'catálogo ametista: os 8 objetos-assinatura, na ordem');
    assert(X.state.catalog.locations.map(l => l.id).join(',') === LOC.join(','), 'catálogo ametista: os 11 lugares ocupam os slots na ordem dada');
    const pairsAm = X.state.catalog.passages.map(p => p.slice().sort().join('+')).sort();
    assert(pairsAm.join('|') === 'bagagens+jogos|plataforma+suite', 'passagens ametista pelos slots: Suíte⇄Plataforma e Sala de Jogos⇄Vagão de Bagagens');
    assert(X.state.catalog.locations.find(l => l.id === 'suite').name === 'Suíte do Grande Otávio', 'o slot do Casarão virou a Suíte do Grande Otávio');
    Y.send({ type: 'join', code });
    await Y.waitFor(m => m.type === 'joined', 6000, 'joined Y');
    X.send({ type: 'set_profile', name: 'Jogador X', charId: 'vera' });
    Y.send({ type: 'set_profile', name: 'Jogador Y', charId: 'rui' });
    await X.waitState(s => s.players.filter(p => p.charId).length === 2, '2 personagens ametista');
    X.send({ type: 'start' });
    await X.waitState(s => s.phase === 'playing', 'início ametista');
    await sleep(200);
    assert(X.state.pawnPos.vera.loc === 'suite', 'Vera Lins começa na Suíte (sua origem)');
    assert(X.state.pawnPos.rui.loc === 'biblioteca', 'Rui Tavares começa no Vagão-Biblioteca (sua origem)');
    const handX = X.state.you.hand.slice(), handY = Y.state.you.hand.slice();
    assert(handX.length === 12 && handY.length === 12, 'com 2 jogadores, 12 cartas para cada um');
    const ALLAM = [...SUS.map(s => 'S:' + s), ...OBJ.map(o => 'O:' + o), ...LOC.map(l => 'L:' + l)];
    const envAm = ALLAM.filter(c => !handX.includes(c) && !handY.includes(c) && !X.state.publicCards.includes(c));
    assert(envAm.length === 3, 'o envelope ametista tem exatamente 3 cartas');
    assert(hintsOf(X).length === 0 && hintsOf(Y).length === 0, 'nenhuma dica na abertura da partida');

    /* sugestão + desmentido DENTRO da edição: X está na Suíte (origem) */
    X.send({ type: 'stay' });
    await X.waitState(s => s.turnPhase === 'act', 'X ficou na Suíte para sugerir');
    const yS = handY.find(c => c[0] === 'S'), yO = handY.find(c => c[0] === 'O');
    assert(!!(yS || yO), 'a mão de Y tem carta de suspeito ou objeto para o desmentido mirar');
    const sugS = yS ? yS.slice(2) : 'tomas';
    const sugO = yO ? yO.slice(2) : 'bola';
    const markY = Y.mark();
    X.send({ type: 'suggest', suspect: sugS, object: sugO });
    const prompt = await Y.waitFrom(markY, m => m.type === 'disprove_prompt', 7000, 'prompt de desmentido ametista');
    assert(prompt.matches.length >= 1 && prompt.matches.every(c => handY.includes(c)), 'o prompt de Y só traz cartas da mão de Y');
    const shownCard = prompt.matches[0];
    Y.send({ type: 'disprove', card: shownCard });
    const shown = await X.waitFor(m => m.type === 'card_shown' && m.card === shownCard, 7000, 'carta mostrada a X');
    assert(shown.fromName === 'Jogador Y', 'a carta mostrada veio de Y, em privado, dentro da edição');
    X.send({ type: 'end_turn' });
    await Y.waitState(s => s.turnToken === Y.token && s.turnPhase === 'roll', 'vez de Y (1ª volta)');
    await sleep(250);
    assert(hintsOf(X).length === 0 && hintsOf(Y).length === 0, '1ª volta completa sem nenhuma dica (a dica só nasce da 2ª volta)');

    /* 2ª volta com chance forçada a 1: UMA dica para cada um */
    await passTurn(Y);
    await X.waitState(s => s.turnToken === X.token && s.turnPhase === 'roll', 'vez de X (2ª volta)');
    const hx = await X.waitFor(m => m.type === 'hint', 7000, 'a dica de X na 2ª volta');
    assert(hintsOf(X).length === 1, 'X recebeu exatamente UMA dica na 2ª volta');
    assert(!envAm.includes(hx.card), 'a dica de X NÃO é carta do envelope');
    assert(!handX.includes(hx.card), 'a dica de X NÃO é carta da mão dele');
    assert(!X.state.publicCards.includes(hx.card), 'a dica de X NÃO é pista pública');
    assert(hx.text.includes('Um bilhete anônimo deslizou por baixo da sua porta') && hx.text.includes('O caso NÃO envolve:'), 'a dica chega como bilhete anônimo, no texto do canon');
    assert(hintsOf(Y).length === 0, 'PRIVACIDADE: Y não recebeu a dica de X (unicast)');
    await X.waitState(s => s.log.some(e => e.text === 'Um bilhete anônimo circulou pelo trem.'), 'o estado com a linha do bilhete no registro');
    const logTxt = X.state.log.map(e => e.text);
    assert(logTxt.some(t => t === 'Um bilhete anônimo circulou pelo trem.'), 'o registro público anota só que um bilhete circulou pelo trem');
    assert(!logTxt.some(t => t.includes('NÃO envolve')), 'o registro público NUNCA traz o conteúdo do bilhete');
    await passTurn(X);
    await Y.waitState(s => s.turnToken === Y.token && s.turnPhase === 'roll', 'vez de Y (2ª volta)');
    const hy = await Y.waitFor(m => m.type === 'hint', 7000, 'a dica de Y na 2ª volta');
    assert(hintsOf(Y).length === 1 && hintsOf(X).length === 1, 'Y recebeu a dica dele; X continua com uma só');
    assert(!envAm.includes(hy.card) && !handY.includes(hy.card), 'a dica de Y também respeita envelope e mão');

    /* 3ª volta: o TETO segura (1 por jogador por partida) */
    await passTurn(Y);
    await X.waitState(s => s.turnToken === X.token && s.turnPhase === 'roll', 'vez de X (3ª volta)');
    await passTurn(X);
    await Y.waitState(s => s.turnToken === Y.token && s.turnPhase === 'roll', 'vez de Y (3ª volta)');
    await sleep(300);
    assert(hintsOf(X).length === 1 && hintsOf(Y).length === 1, 'TETO: na 3ª volta ninguém recebe dica nova (máx. 1 por jogador)');

    /* a dica é da EDIÇÃO: sala Porto Sereno no MESMO servidor (chance 1) */
    const P = new Client('P'); P.url = url1;
    const Q = new Client('Q'); Q.url = url1;
    await Promise.all([P.connect(), Q.connect()]);
    P.send({ type: 'create' });
    await P.waitFor(m => m.type === 'joined', 6000, 'joined P');
    await P.waitState(s => !!s.code, 'estado inicial de P');
    assert(P.state.edition === 'porto-sereno', 'sem edition na criação, a sala nasce em porto-sereno (padrão)');
    Q.send({ type: 'join', code: P.state.code });
    await Q.waitFor(m => m.type === 'joined', 6000, 'joined Q');
    P.send({ type: 'set_profile', name: 'Jogador P', charId: 'juan' });
    Q.send({ type: 'set_profile', name: 'Jogador Q', charId: 'caio' });
    await P.waitState(s => s.players.filter(p => p.charId).length === 2, '2 personagens sereno');
    P.send({ type: 'start' });
    await P.waitState(s => s.phase === 'playing', 'início sereno');
    await passTurn(P);
    await passTurn(Q);
    await passTurn(P);
    await Q.waitState(s => s.turnToken === Q.token && s.turnPhase === 'roll', 'sereno já na 2ª/3ª volta');
    await sleep(300);
    assert(hintsOf(P).length === 0 && hintsOf(Q).length === 0, 'EDIÇÃO: Porto Sereno não recebe dica nem com a chance forçada a 1');

    /* modo LOCAL ametista: a dica chega ao aparelho com o assento marcado */
    const D = new Client('DonoAm'); D.url = url1;
    await D.connect();
    D.send({ type: 'create', mode: 'local', edition: 'expresso-ametista' });
    await D.waitFor(m => m.type === 'joined' && m.mode === 'local', 6000, 'joined local ametista');
    await D.waitLocal(s => !!s.code, 'estado local ametista');
    assert(D.state.edition === 'expresso-ametista', 'a sala local também nasce na edição pedida');
    D.send({ type: 'add_seat', name: 'Assento Um', charId: 'vera' });
    await D.waitLocal(s => (s.seats || []).length === 1, 'assento 1 ametista');
    D.send({ type: 'add_seat', name: 'Assento Dois', charId: 'rui' });
    await D.waitLocal(s => (s.seats || []).length === 2, 'assento 2 ametista');
    const seat1 = D.state.seats[0].token, seat2 = D.state.seats[1].token;
    D.send({ type: 'start' });
    await D.waitLocal(s => s.phase === 'playing', 'início local ametista');
    const localPass = async () => {
      const st = D.state, seat = st.turnToken;
      const pos = st.pawnPos[(st.seats.find(x => x.token === seat) || {}).charId];
      const mk = D.mark();
      if (pos && pos.loc) D.send({ type: 'stay', as: seat }); else D.send({ type: 'roll', as: seat });
      await D.waitLocalFrom(mk, s => s.turnToken === seat && (s.turnPhase === 'act' || s.turnPhase === 'move'), 'assento agiu');
      const mk2 = D.mark();
      D.send({ type: 'end_turn', as: seat });
      await D.waitLocalFrom(mk2, s => s.turnToken !== seat, 'a vez passou de verdade');
    };
    await localPass(); // vez do assento 1 (1ª volta)
    await localPass(); // vez do assento 2 (1ª volta) → abre a 2ª volta do assento 1
    const hintLocal = await D.waitFor(m => m.type === 'hint', 7000, 'dica local endereçada ao assento');
    assert(hintLocal.forToken === seat1, 'LOCAL: a dica chega ao aparelho marcada com o assento da vez (forToken)');
    const seat1Hand = D.state.seats.find(x => x.token === seat1).hand;
    assert(!seat1Hand.includes(hintLocal.card), 'LOCAL: a dica não é carta da mão do assento');
    assert(D.inbox.filter(m => m.type === 'hint').length === 1, 'LOCAL: uma dica só até aqui (teto e volta respeitados)');

    /* chance 0: edição ametista, servidor sem sorte — nenhuma dica */
    const U = new Client('U'); U.url = url0;
    const V = new Client('V'); V.url = url0;
    await Promise.all([U.connect(), V.connect()]);
    U.send({ type: 'create', edition: 'expresso-ametista' });
    await U.waitFor(m => m.type === 'joined', 6000, 'joined U');
    await U.waitState(s => !!s.code, 'estado inicial de U');
    V.send({ type: 'join', code: U.state.code });
    await V.waitFor(m => m.type === 'joined', 6000, 'joined V');
    U.send({ type: 'set_profile', name: 'Jogador U', charId: 'vera' });
    V.send({ type: 'set_profile', name: 'Jogador V', charId: 'rui' });
    await U.waitState(s => s.players.filter(p => p.charId).length === 2, '2 personagens (chance 0)');
    U.send({ type: 'start' });
    await U.waitState(s => s.phase === 'playing', 'início (chance 0)');
    await passTurn(U);
    await passTurn(V);
    await passTurn(U);
    await V.waitState(s => s.turnToken === V.token && s.turnPhase === 'roll', 'chance 0 já na 2ª/3ª volta');
    await sleep(300);
    assert(hintsOf(U).length === 0 && hintsOf(V).length === 0, 'CHANCE 0: nenhuma dica, mesmo na edição Ametista e além da 1ª volta');
    say('Suíte ametista ok (catálogo, sugestão/desmentido, dica com teto e privacidade — online e local; edição e chance provadas).');
  } finally {
    for (const k of kids) { try { k.kill(); } catch {} }
  }
}

/* ================= FASE B — edição Hogwarts (de fã) + som =========
 * A terceira edição entra na web COM as Coleções dela e COM o som
 * integrado. Prova: catálogo do canon (suspeitos, objetos, lugares
 * nos slots, passagens), o tabuleiro do catálogo re-chaveado pelos
 * ids DA EDIÇÃO (a correção de raiz da Fase B — andar para fora e
 * para dentro de um lugar funciona na edição, não só em Porto
 * Sereno), sugestão/desmentido, NENHUMA dica nesta edição (mesmo
 * com HINT_CHANCE=1: dica é exclusiva do Expresso), as 27 peças das
 * Coleções de Hogwarts, as 47 artes e os arquivos de áudio todos
 * presentes e referenciados, com os controles de som no cliente. */
async function hogwartsSuite() {
  say('== Teste Fase B — edição Hogwarts (de fã) + Coleções + som ==');
  const fs = require('fs'), path = require('path');
  const { spawn } = require('child_process');
  const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  const serverSrc = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');

  // --- estáticas: a edição no servidor e a face ativa no cliente ---
  assert(serverSrc.includes("'hogwarts'") && serverSrc.includes('HOGWARTS_SUSPECTS'), 'servidor: existe a edição hogwarts');
  assert(serverSrc.includes('Edição de Fã'), 'servidor: a edição se declara de fã no nome');
  for (const frag of ['🧙 Hogwarts', 'data-face="hogwarts"', 'COLECOES_HOGWARTS', 'ed-hogwarts', 'img/hogwarts/mapa.webp', 'img/hogwarts/board-loc-${id}.webp', 'edição de fã — só para uso em família'])
    assert(html.includes(frag), 'cliente hogwarts: contém "' + frag + '"');
  assert(!html.includes('data-face="hogwarts" disabled'), 'cliente hogwarts: o botão da edição está ATIVO (sem "em breve")');

  // --- estáticas do SOM: motor, controles e arquivos referenciados ---
  for (const frag of ['function sndPlay', 'function sndWatch', 'function sndAmbience', 'btn-snd-toggle', 'btn-snd-toggle-game', 'snd-vol', 'dm_sound', "sndPlay('sfx/dado'", "sndPlay('sfx/passos'", "sndPlay('sfx/carta'", "sndPlay('sfx/porta'", "sndPlay('sfx/papel'", "sndPlay('sfx/sting-acusacao'", 'narracao/hogwarts-intro', 'ambience/', 'final-verdade', 'final-fuga'])
    assert(html.includes(frag), 'cliente som: contém "' + frag + '"');
  const AUD = [
    ...['porto-sereno-intro', 'ametista-intro', 'hogwarts-intro', 'bilhete-sussurro', 'final-verdade', 'final-fuga'].map(f => 'narracao/' + f),
    ...['dado', 'passos', 'carta', 'porta', 'papel', 'clique', 'sino', 'apito-trem', 'sting-acusacao', 'sting-vitoria'].map(f => 'sfx/' + f),
    ...['mar', 'trem', 'castelo'].map(f => 'ambience/' + f),
  ];
  for (const rel of AUD) for (const ext of ['ogg', 'mp3']) {
    const p = path.join(__dirname, 'public', 'audio', rel + '.' + ext);
    assert(fs.existsSync(p) && fs.statSync(p).size > 1000, 'áudio presente e íntegro: audio/' + rel + '.' + ext);
  }

  // --- arte da edição: 47 arquivos em public/img/hogwarts ---
  const hwDir = path.join(__dirname, 'public', 'img', 'hogwarts');
  const SUS = ['umbridge', 'snape', 'lupin', 'voldemort', 'bellatrix', 'harry', 'ron', 'hermione'];
  const OBJ = ['pena', 'frasco', 'mapa', 'varinha', 'adaga', 'capa', 'desiluminador', 'viratempo'];
  const LOC = ['diretoria', 'biblioteca', 'enfermaria', 'salao', 'pocoes', 'precisa', 'comunal', 'cabana', 'astronomia', 'defesa', 'floresta'];
  const wantHw = ['mapa.webp',
    ...LOC.map(l => 'board-loc-' + l + '.webp'),
    ...SUS.map(s => s + '.webp'),
    ...SUS.map(s => 'card-pessoa-' + s + '.webp'),
    ...OBJ.map(o => 'card-objeto-' + o + '.webp'),
    ...LOC.map(l => 'card-lugar-' + l + '.webp')];
  assert(wantHw.length === 47, 'a edição pede exatamente 47 arquivos de arte (mapa + 11 interiores + 8 retratos + 27 cartas)');
  for (const f of wantHw) {
    const p = path.join(hwDir, f);
    assert(fs.existsSync(p) && fs.statSync(p).size > 500, 'arte hogwarts presente: hogwarts/' + f);
    const head = fs.readFileSync(p).subarray(0, 12);
    assert(head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP', 'arte hogwarts é WebP válido: hogwarts/' + f);
  }
  // as coleções de Hogwarts: 27 peças, textos do canon, artes da edição
  const mHw = html.match(/const COLECOES_HOGWARTS = (\{[\s\S]*?\n\});/);
  assert(!!mHw, 'cliente hogwarts: o bloco COLECOES_HOGWARTS está no cliente');
  const colHw = JSON.parse(mHw[1]);
  let pecasHw = 0;
  for (const g of ['personagens', 'objetos', 'lugares']) {
    assert(colHw[g] && colHw[g].itens.length === (g === 'lugares' ? 11 : 8), 'coleções hogwarts: o grupo ' + g + ' tem o número certo de peças');
    for (const it of colHw[g].itens) {
      pecasHw++;
      assert(typeof it.historia === 'string' && it.historia.trim().split(/\s+/).length >= 25, 'coleções hogwarts: texto de apresentação presente em ' + it.card);
      assert(it.arte.startsWith('img/hogwarts/') && fs.existsSync(path.join(__dirname, 'public', it.arte)), 'coleções hogwarts: a arte de ' + it.card + ' é da edição');
    }
  }
  assert(pecasHw === 27, 'coleções hogwarts: 27 peças no total');

  // --- dinâmico: servidor filho com a chance de dica FORÇADA a 1 ---
  const kids = [];
  const boot = async (port, env) => {
    const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, PORT: String(port), ...env }, stdio: 'ignore' });
    kids.push(child);
    const url = 'ws://localhost:' + port;
    for (let i = 0; i < 50; i++) {
      try { const probe = new Client('probe'); probe.url = url; await probe.connect(); probe.ws.close(); return url; }
      catch { await sleep(150); }
    }
    throw new Error('o servidor filho na porta ' + port + ' não subiu');
  };
  const hintsOf = c => c.inbox.filter(m => m.type === 'hint');
  const passTurn = async c => {
    c.send({ type: 'roll' });
    await c.waitState(s => s.turnPhase === 'move', c.label + ' rolou (hogwarts)');
    c.send({ type: 'end_turn' });
  };

  try {
    const url = await boot(8743, { HINT_CHANCE: '1' });
    const H1 = new Client('H1'); H1.url = url;
    const H2 = new Client('H2'); H2.url = url;
    await Promise.all([H1.connect(), H2.connect()]);
    H1.send({ type: 'create', edition: 'hogwarts' });
    await H1.waitFor(m => m.type === 'joined', 6000, 'joined H1');
    await H1.waitState(s => !!s.code, 'estado inicial de H1');
    const code = H1.state.code;
    assert(H1.state.edition === 'hogwarts', 'a sala nasceu na edição hogwarts');
    assert(H1.state.editionName.includes('Edição de Fã'), 'o nome da edição carrega a marca de edição de fã');
    assert(H1.state.catalog.suspects.map(s => s.id).join(',') === SUS.join(','), 'catálogo hogwarts: os 8 suspeitos do canon, na ordem');
    assert(H1.state.catalog.objects.map(o => o.id).join(',') === OBJ.join(','), 'catálogo hogwarts: os 8 objetos-assinatura, na ordem');
    assert(H1.state.catalog.locations.map(l => l.id).join(',') === LOC.join(','), 'catálogo hogwarts: os 11 lugares ocupam os slots na ordem dada');
    const pairsHw = H1.state.catalog.passages.map(p => p.slice().sort().join('+')).sort();
    assert(pairsHw.join('|') === 'diretoria+floresta|pocoes+salao', 'passagens hogwarts pelos slots: Escritório do Diretor⇄Floresta Proibida e Grande Salão⇄Sala de Poções');
    assert(H1.state.catalog.locations.find(l => l.id === 'diretoria').name === 'Escritório do Diretor', 'o slot do Casarão virou o Escritório do Diretor');
    const boardKeys = Object.keys(H1.state.catalog.board.locs);
    assert(boardKeys.includes('diretoria') && boardKeys.includes('floresta') && !boardKeys.includes('casarao'), 'o tabuleiro do catálogo vem re-chaveado pelos ids DA EDIÇÃO (correção de raiz da Fase B)');
    H2.send({ type: 'join', code });
    await H2.waitFor(m => m.type === 'joined', 6000, 'joined H2');
    H1.send({ type: 'set_profile', name: 'Jogador H1', charId: 'harry' });
    H2.send({ type: 'set_profile', name: 'Jogador H2', charId: 'umbridge' });
    await H1.waitState(s => s.players.filter(p => p.charId).length === 2, '2 personagens hogwarts');
    H1.send({ type: 'start' });
    await H1.waitState(s => s.phase === 'playing', 'início hogwarts');
    await sleep(200);
    assert(H1.state.pawnPos.harry.loc === 'comunal', 'Harry começa na Sala Comunal da Grifinória (sua origem)');
    assert(H1.state.pawnPos.umbridge.loc === 'diretoria', 'Umbridge começa no Escritório do Diretor (sua origem)');
    const hand1 = H1.state.you.hand.slice(), hand2 = H2.state.you.hand.slice();
    assert(hand1.length === 12 && hand2.length === 12, 'com 2 jogadores, 12 cartas para cada um (hogwarts)');
    assert(hintsOf(H1).length === 0 && hintsOf(H2).length === 0, 'nenhuma dica na abertura (hogwarts)');

    /* sugestão + desmentido DENTRO da edição: H1 está na Sala Comunal (origem) */
    H1.send({ type: 'stay' });
    await H1.waitState(s => s.turnPhase === 'act', 'H1 ficou na Sala Comunal para sugerir');
    const yS = hand2.find(c => c[0] === 'S'), yO = hand2.find(c => c[0] === 'O');
    assert(!!(yS || yO), 'a mão de H2 tem carta de suspeito ou objeto para o desmentido mirar');
    const markH2 = H2.mark();
    H1.send({ type: 'suggest', suspect: yS ? yS.slice(2) : 'snape', object: yO ? yO.slice(2) : 'frasco' });
    const prompt = await H2.waitFrom(markH2, m => m.type === 'disprove_prompt', 7000, 'prompt de desmentido hogwarts');
    assert(prompt.matches.length >= 1 && prompt.matches.every(c => hand2.includes(c)), 'o prompt de H2 só traz cartas da mão de H2');
    H2.send({ type: 'disprove', card: prompt.matches[0] });
    const shown = await H1.waitFor(m => m.type === 'card_shown' && m.card === prompt.matches[0], 7000, 'carta mostrada a H1');
    assert(shown.fromName === 'Jogador H2', 'a carta mostrada veio de H2, em privado, dentro da edição');
    H1.send({ type: 'end_turn' });
    await H2.waitState(s => s.turnToken === H2.token && s.turnPhase === 'roll', 'vez de H2 (hogwarts)');

    /* ANDAR na edição: H2 sai do Escritório pela porta, cruza o
     * castelo e ENTRA noutro lugar pelo caminho — a prova viva da
     * tradução slot⇄edição (na Fase A isto falhava em silêncio). */
    let enteredHw = false, guardHw = 0;
    while (!enteredHw && guardHw++ < 30) {
      await sleep(200);
      const cur = [H1, H2].find(cl => cl.state && cl.state.phase === 'playing' && cl.state.turnToken === cl.token);
      if (!cur) continue;
      if (cur.state.turnPhase === 'roll') {
        const mkRoll = cur.mark();
        cur.send({ type: 'roll' });
        await cur.waitStateFrom(mkRoll, s => s.turnPhase === 'move' && s.dice !== null, cur.label + ' rolou (andar em Hogwarts)');
      }
      if (cur.state.turnPhase === 'move' && cur.state.moveLeft > 0) enteredHw = await walk(cur) || enteredHw;
      if (cur.state.phase === 'playing' && cur.state.turnToken === cur.token && cur.state.turnPhase !== 'disproof') {
        cur.send({ type: 'end_turn' });
      }
    }
    assert(enteredHw, 'um jogador entrou num lugar ANDANDO pelo castelo na edição Hogwarts (tradução slot⇄edição viva)');

    /* voltas completas com a chance forçada a 1: NENHUMA dica —
     * nesta edição não há bilhetes; a dica é exclusiva do Expresso. */
    for (let i = 0; i < 4; i++) {
      const cur = H1.state.turnToken === H1.token ? H1 : H2;
      if (cur.state.turnPhase === 'roll') await passTurn(cur);
      else { cur.send({ type: 'end_turn' }); }
      const other = cur === H1 ? H2 : H1;
      await other.waitState(s => s.turnToken === other.token, 'volta seguinte (hogwarts)');
    }
    await sleep(300);
    assert(hintsOf(H1).length === 0 && hintsOf(H2).length === 0, 'SEM DICAS: Hogwarts não recebe bilhete nem com HINT_CHANCE=1 (a dica é exclusiva do Expresso Ametista)');
    say('Suíte hogwarts ok (catálogo, tabuleiro re-chaveado, sugestão/desmentido, andar na edição, zero dicas; coleções e som estáticos verdes).');
  } finally {
    for (const k of kids) { try { k.kill(); } catch {} }
  }
}

(async () => {
  say('== Teste do protótipo v6 — A Herança de Dona Márcia (suíte online) ==');
  const A = new Client('A'); const B = new Client('B'); const C = new Client('C');
  await Promise.all([A.connect(), B.connect(), C.connect()]);

  A.send({ type: 'create' });
  await A.waitFor(m => m.type === 'joined', 6000, 'joined A');
  await A.waitState(s => !!s.code, 'estado inicial de A');
  const code = A.state.code;
  say('Sala criada:', code);
  B.send({ type: 'join', code }); C.send({ type: 'join', code });
  await B.waitFor(m => m.type === 'joined', 6000, 'joined B');
  await C.waitFor(m => m.type === 'joined', 6000, 'joined C');

  A.send({ type: 'set_profile', name: 'Jogador A', charId: 'juan' });
  B.send({ type: 'set_profile', name: 'Jogador B', charId: 'caio' });
  C.send({ type: 'set_profile', name: 'Jogador C', charId: 'camila' });
  await A.waitState(s => s.players.filter(p => p.charId).length === 3, '3 personagens');
  say('Lobby com 3 personagens.');

  A.send({ type: 'start' });
  await A.waitState(s => s.phase === 'playing', 'início');
  await sleep(200);
  for (const cl of [A, B, C]) assert(cl.state.phase === 'playing', cl.label + ' em jogo');
  const hands = [A, B, C].map(cl => cl.state.you.hand);
  hands.forEach((h, i) => assert(h.length === 8, 'mão ' + 'ABC'[i] + ' com 8 cartas (' + h.length + ')'));
  const all = hands.flat();
  assert(new Set(all).size === 24, '24 cartas distintas distribuídas, sem sobreposição');
  assert(A.state.publicCards.length === 0, 'sem sobras com 3 jogadores (24 = 3×8)');
  for (const cl of [A, B, C]) assert(cl.state.you.token === cl.token, 'estado de ' + cl.label + ' é pessoal');

  // TABULEIRO: catálogo e posições iniciais
  const board = A.state.catalog.board;
  assert(board && Object.keys(board.locs).length === 11, 'tabuleiro com os 11 locais de Porto Sereno');
  const pairs = A.state.catalog.passages.map(p => p.slice().sort().join('+')).sort();
  assert(pairs.join('|') === 'alfandega+sede|casarao+trapiche', 'os dois pares de passagens secretas estão no catálogo (v3)');
  const objNames = A.state.catalog.objects.map(o => o.name).sort();
  const expObjs = ['Apagador de madeira', 'Caneta-tinteiro de ouro', 'Carimbo de receita controlada', 'Cloche de prata', 'Espeto de churrasco', 'Papelada alfandegária', 'Rolo de macarrão', 'Seringa com ácido'].sort();
  assert(objNames.join('|') === expObjs.join('|'), 'os 8 objetos são os objetos-assinatura da v3');
  const locNames = A.state.catalog.locations.map(l => l.name);
  assert(['Clínica Boa Maré', 'Sede das Empresas', 'Alfândega do Porto', 'Consultório Serena', 'Escritório do Casarão', 'Restaurante Sabor do Porto'].every(n => locNames.includes(n)), 'os locais substituídos estão com os nomes da v3');
  assert(A.state.pawnPos.juan.loc === 'colegio', 'Juan (Professor) começa no Colégio, seu local de origem');
  assert(A.state.pawnPos.caio.loc === 'clinica', 'Caio (Enfermeiro) começa na Clínica, seu local de origem');
  assert(A.state.pawnPos.camila.loc === 'sede', 'Camila (Administradora) começa na Sede das Empresas, seu local de origem');
  assert(A.state.turnPhase === 'roll', 'o turno começa na fase de rolar o dado');

  // V5.1: as 27 artes de carta existem em public/img, o cliente as referencia
  // e NENHUMA exibição de carta contém selo de tipo (o tipo é óbvio pelo desenho)
  {
    const fs = require('fs'), path = require('path');
    const imgDir = path.join(__dirname, 'public', 'img');
    const want = [
      ...A.state.catalog.suspects.map(s => 'card-pessoa-' + s.id + '.webp'),
      ...A.state.catalog.objects.map(o => 'card-objeto-' + o.id + '.webp'),
      ...A.state.catalog.locations.map(l => 'card-lugar-' + l.id + '.webp'),
    ];
    assert(want.length === 27, 'o catálogo pede exatamente 27 artes de carta');
    for (const f of want) {
      const p = path.join(imgDir, f);
      assert(fs.existsSync(p) && fs.statSync(p).size > 5000, 'arte de carta presente e íntegra: ' + f);
    }
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    for (const frag of ['card-pessoa-', 'card-objeto-', 'card-lugar-', 'modal-card', 'Suas cartas', 'Seu dossiê', 'Registro da partida'])
      assert(html.includes(frag), 'o cliente referencia/mostra: ' + frag);
    assert(!html.includes('badge'), 'v5.1: o cliente não tem nenhum selo de tipo (sem badge/bc-badge em CSS, HTML ou JS)');
    assert(!/label:\s*'(Pessoa|Objeto|Lugar)'/.test(html), 'v5.1: nenhum rótulo de tipo (Pessoa/Objeto/Lugar) é montado nas cartas');
    assert(!html.includes('CARD_TYPE'), 'v5.1: a antiga tabela de tipos das cartas foi removida do cliente');
    // v6.1: a arte já traz nome/profissão gravados — nenhuma legenda repetindo embaixo
    for (const dead of ['pc-body', 'pc-name', 'pc-sub', 'bc-name', 'bc-sub'])
      assert(!html.includes(dead), 'sem legenda duplicada sob a arte: nada de "' + dead + '" no cliente');
    const pcardSrc = (html.match(/function pcardHTML[\s\S]*?\n}/) || [''])[0];
    assert(pcardSrc.includes('pawn-dot') && pcardSrc.includes('aria-label'),
      'pcardHTML: só a arte + ponto da cor do peão, nome no aria-label');
    assert(!/Um dos (lugares|objetos)/.test(html), 'modal ampliado: sem frase de tipo ("Um dos lugares/objetos...")');
  }

  // V7: os 11 interiores dos locais existem em public/img, o tabuleiro os
  // referencia (imagem ocupando a área do local) e o véu branco está no cliente
  {
    const fs = require('fs'), path = require('path');
    const imgDir = path.join(__dirname, 'public', 'img');
    const want = A.state.catalog.locations.map(l => 'board-loc-' + l.id + '.webp');
    assert(want.length === 11, 'o catálogo pede exatamente 11 interiores de local');
    for (const f of want) {
      const p = path.join(imgDir, f);
      assert(fs.existsSync(p) && fs.statSync(p).size > 30000, 'interior do local presente e íntegro: ' + f);
    }
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    assert(html.includes('board-loc-'), 'v7: o cliente referencia as imagens de interior (board-loc-)');
    assert(html.includes('board-loc-${id}.webp'), 'v7: o tabuleiro desenha o interior ocupando a área de cada local');
    assert(html.includes('function locImgFor') && html.includes('const locImg = locImgFor(locId);'), 'v7/Fase B: o cartão "Você está aqui" usa a mesma imagem de interior do tabuleiro (via locImgFor, que escolhe a arte pela face/edição)');
    assert(html.includes('board-veil') && html.includes('rgba(255,253,246'), 'v7: o véu branco transparente cobre a arte do mapa');
  }

  // V8: Coleções (botão no menu, galeria com as 27 peças e as histórias),
  // botão Sair em todas as telas e peões de ocupantes enfileirados no canto
  {
    const fs = require('fs'), path = require('path');
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    const serverSrc = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
    // --- Coleções ---
    for (const frag of ['btn-collections', '📚 Coleções', 'scr-collections', 'col-groups', 'col-read-story', 'btn-collections-back', 'btn-col-read-back'])
      assert(html.includes(frag), 'v8 coleções: o cliente tem "' + frag + '"');
    const m = html.match(/const COLECOES = (\{[\s\S]*?\n\});/);
    assert(!!m, 'v8 coleções: o bloco COLECOES está no cliente');
    const col = JSON.parse(m[1]);
    const grupos = { personagens: A.state.catalog.suspects, objetos: A.state.catalog.objects, lugares: A.state.catalog.locations };
    let pecas = 0;
    for (const [g, catalogo] of Object.entries(grupos)) {
      assert(col[g] && col[g].itens.length === catalogo.length, 'v8 coleções: o grupo ' + g + ' lista ' + catalogo.length + ' peças');
      for (const it of col[g].itens) {
        pecas++;
        assert(typeof it.historia === 'string' && it.historia.trim().length > 0, 'v8 coleções: história não vazia de ' + it.card);
        const palavras = it.historia.trim().split(/\s+/).length;
        assert(palavras >= 120 && palavras <= 220, 'v8 coleções: ' + it.card + ' tem ' + palavras + ' palavras (faixa 120–220)');
        const arte = path.join(__dirname, 'public', it.arte);
        assert(fs.existsSync(arte) && fs.statSync(arte).size > 5000, 'v8 coleções: arte da peça presente: ' + it.arte);
        assert(catalogo.some(c => it.card.endsWith(':' + c.id)), 'v8 coleções: ' + it.card + ' existe no catálogo do grupo ' + g);
      }
    }
    assert(pecas === 27, 'v8 coleções: 27 peças no total');
    const md = fs.readFileSync(path.join(__dirname, '..', 'colecoes-historias.md'), 'utf8');
    for (const g of Object.values(col)) for (const it of g.itens)
      assert(md.includes(it.nome) && md.includes(it.historia.slice(0, 60)), 'v8 coleções: o .md traz a história de ' + it.nome);
    // --- Sair ---
    for (const frag of ['btn-exit-lobby', 'btn-exit-setup', 'btn-exit-game', 'btn-exit-handoff', 'btn-exit-check', 'btn-exit-shown', 'btn-exit-disprove', 'modal-exit', 'btn-exit-confirm', 'btn-exit-cancel', 'requestExit', 'doExit'])
      assert(html.includes(frag), 'v8 sair: o cliente tem "' + frag + '"');
    assert(html.includes("send({ type: 'leave' })"), 'v8 sair: o cliente avisa o servidor ao sair');
    assert(html.includes("localStorage.removeItem('dm_session')"), 'v8 sair: a sessão salva é apagada (recarregar não ressuscita a partida)');
    assert(serverSrc.includes('function leavePlayer'), 'v8 sair: o servidor tem a saída limpa (leavePlayer)');
    assert(serverSrc.includes("msg.type === 'leave'"), 'v8 sair: o servidor despacha a mensagem leave');
    // --- peões dentro dos locais ---
    assert(html.includes('perRow') && html.includes('inloc'), 'v8 peões: ocupantes enfileirados no canto do local, menores (regra perRow + classe inloc)');
    assert(html.includes('.bpawn.inloc'), 'v8 peões: o CSS reduz o peão de ocupante');
  }

  // V8.1: as entradas dos locais viram SETAS DUPLAS douradas na rua vizinha
  // à porta (fora do estabelecimento) — o símbolo antigo de porta sobre o
  // local (casa escura de maçaneta) não existe mais, e o interior/faixa do
  // nome ficam limpos. A casa da porta continua acendendo como alcançável.
  {
    const fs = require('fs'), path = require('path');
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    assert(!html.includes('#2e2119'), 'v8.1: o símbolo antigo da porta (casa escura sobre o local) foi removido do cliente');
    assert(!html.includes('maçaneta'), 'v8.1: nada da maçaneta dourada antiga resta no cliente');
    assert(html.includes('drawnDoors'), 'v8.1: o cliente desenha os marcadores de entrada com deduplicação por casa+orientação');
    assert(html.includes('setas duplas douradas na rua'), 'v8.1: a ajuda do tabuleiro explica as entradas como setas duplas na rua');
    assert(html.includes('hldoor'), 'v8.1: a casa da porta continua acendendo como alcançável ao rolar o dado');
    // geometria: cada porta tem exatamente uma casa de rua vizinha, e os
    // marcadores únicos (casa+orientação) cobrem as 24 portas com 20 setas
    const B = A.state.catalog.board;
    const locAt = (x, y) => { for (const [id, r] of Object.entries(B.locs)) if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return id; return null; };
    const marks = new Set(); let nDoors = 0;
    for (const r of Object.values(B.locs)) for (const [dx, dy] of r.doors) {
      nDoors++;
      const outs = [];
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const sx = dx + ox, sy = dy + oy;
        if (sx >= 0 && sy >= 0 && sx < B.w && sy < B.h && !locAt(sx, sy)) outs.push([sx, sy, oy === 0 ? 'h' : 'v']);
      }
      assert(outs.length === 1, 'v8.1: a porta ' + dx + ',' + dy + ' tem exatamente uma casa de rua vizinha');
      for (const [sx, sy, o] of outs) marks.add(sx + ',' + sy + ',' + o);
    }
    assert(nDoors === 24 && marks.size === 20, 'v8.1: 24 portas cobertas por 20 setas únicas (4 casas de rua partilhadas por portas frente a frente)');
  }

  // V8.2: a pele LUXO NOTURNO chega à web — seletor "Visual" na tela
  // inicial, escolha DESTE aparelho persistida (localStorage dm_skin),
  // as 12 imagens da pele (as mesmas do Godot) íntegras em
  // public/img/luxo, a interface vestida por body.skin-luxo — e o
  // Clássico intacto: mapa, véu branco e interiores clássicos seguem
  // referenciados exatamente como antes.
  {
    const fs = require('fs'), path = require('path');
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    for (const frag of ['data-skin="classico"', 'data-skin="luxo"', 'Luxo Noturno', 'skin-luxo', 'function setSkin', 'function applySkin'])
      assert(html.includes(frag), 'v8.2 peles: o cliente tem "' + frag + '"');
    assert(html.includes("localStorage.getItem('dm_skin')") && html.includes("localStorage.setItem('dm_skin'"), 'v8.2 peles: a escolha é lida e gravada neste aparelho (localStorage dm_skin)');
    assert(html.includes('img/luxo/mapa.webp'), 'v8.2 luxo: o cliente referencia o mapa noturno da pele');
    assert(html.includes('img/luxo/board-loc-${id}.webp'), 'v8.2 luxo: o tabuleiro usa os interiores do Luxo Noturno');
    assert(html.includes('const locImg = locImgFor(locId);'), 'v8.2 luxo/Fase B: o cartão "Você está aqui" usa o interior da pele escolhida (via locImgFor)');
    const luxoDir = path.join(__dirname, 'public', 'img', 'luxo');
    const wantL = ['mapa.webp', ...A.state.catalog.locations.map(l => 'board-loc-' + l.id + '.webp')];
    assert(wantL.length === 12, 'v8.2 luxo: a pele pede exatamente 12 imagens');
    let totalL = 0;
    for (const f of wantL) {
      const p = path.join(luxoDir, f);
      assert(fs.existsSync(p) && fs.statSync(p).size > 8000, 'v8.2 luxo: imagem presente e íntegra: luxo/' + f);
      const head = fs.readFileSync(p).subarray(0, 12);
      assert(head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP', 'v8.2 luxo: luxo/' + f + ' é um WebP válido');
      totalL += fs.statSync(p).size;
    }
    say('  v8.2 luxo: as 12 imagens da pele somam ' + totalL + ' bytes');
    for (const frag of ['src="img/mapa.webp"', 'rgba(255,253,246', 'board-loc-${id}.webp', 'function locImgFor'])
      assert(html.includes(frag), 'v8.2 clássico intacto: o cliente mantém "' + frag + '"');
  }

  // V8.3: a VITRINE da tela inicial segue a EDIÇÃO selecionada —
  // carimbo, título, subtítulo, NÚMERO DO CASO, imagem de abertura,
  // foto da VÍTIMA e premissa trocam na hora (antes, trocar a edição
  // deixava a vitrine sempre em Porto Sereno: a foto da Dona Márcia, o
  // nome e o número do caso não mudavam). Os três conjuntos (SHOWCASE)
  // existem no cliente, as imagens existem e são WebP íntegros, e a
  // alternância é exercitada de verdade: o bloco VITRINE do cliente
  // roda num vm com um DOM mínimo e cada edição é aplicada e conferida
  // campo a campo — inclusive a volta a Porto Sereno.
  {
    const fs = require('fs'), path = require('path'), vm = require('vm');
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    for (const id of ['home-stamp', 'home-title', 'home-sub', 'home-case', 'home-hero', 'home-victim', 'home-premise'])
      assert(html.includes('id="' + id + '"'), 'v8.3 vitrine: a tela inicial tem o elemento #' + id);
    assert(html.includes('applyShowcase();'), 'v8.3 vitrine: applySkin chama applyShowcase() a cada troca de pele/edição');
    const mIni = html.indexOf('/* VITRINE-INICIO */'), mFim = html.indexOf('/* VITRINE-FIM */');
    assert(mIni >= 0 && mFim > mIni, 'v8.3 vitrine: o bloco VITRINE está delimitado no cliente');
    const snippet = html.slice(mIni, mFim);
    const els = {};
    const sandbox = {
      HOME_EDITION: 'porto-sereno',
      $: id => (els[id] = els[id] || { textContent: '', src: '', alt: '' })
    };
    vm.createContext(sandbox);
    vm.runInContext(snippet + '\n;globalThis.__SHOWCASE = SHOWCASE; globalThis.__applyShowcase = applyShowcase;', sandbox);
    const SC = sandbox.__SHOWCASE;
    const eds = ['porto-sereno', 'expresso-ametista', 'hogwarts'];
    for (const ed of eds) {
      const sc = SC[ed];
      assert(!!sc, 'v8.3 vitrine: existe o conjunto da edição ' + ed);
      for (const k of ['stamp', 'title', 'sub', 'caseNo', 'hero', 'victim', 'premise'])
        assert(typeof sc[k] === 'string' && sc[k].length > 3, 'v8.3 vitrine: ' + ed + ' tem ' + k);
      for (const img of [sc.hero, sc.victim]) {
        const p = path.join(__dirname, 'public', img);
        assert(fs.existsSync(p) && fs.statSync(p).size > 5000, 'v8.3 vitrine: imagem presente e íntegra: ' + img);
        const head = fs.readFileSync(p).subarray(0, 12);
        assert(head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP', 'v8.3 vitrine: ' + img + ' é um WebP válido');
      }
    }
    for (const k of ['title', 'caseNo', 'victim', 'premise']) {
      const vals = eds.map(ed => SC[ed][k]);
      assert(new Set(vals).size === 3, 'v8.3 vitrine: ' + k + ' é distinto nas três edições');
    }
    assert(SC['porto-sereno'].caseNo === 'CASO Nº 27' && SC['porto-sereno'].victim === 'img/avo.webp' && SC['porto-sereno'].title === 'A Herança de Dona Márcia', 'v8.3 vitrine: Porto Sereno mantém a vitrine de hoje (Dona Márcia, CASO Nº 27)');
    // a alternância, exercitada: aplica cada edição e confere o "DOM"
    for (const ed of ['expresso-ametista', 'hogwarts', 'porto-sereno']) {
      sandbox.HOME_EDITION = ed;
      sandbox.__applyShowcase();
      const sc = SC[ed];
      assert(els['home-title'].textContent === sc.title && els['home-case'].textContent === sc.caseNo && els['home-stamp'].textContent === sc.stamp, 'v8.3 vitrine: selecionar ' + ed + ' troca título, número do caso e carimbo');
      assert(els['home-victim'].src === sc.victim && els['home-hero'].src === sc.hero && els['home-premise'].textContent === sc.premise, 'v8.3 vitrine: selecionar ' + ed + ' troca a foto da vítima, a abertura e a premissa');
    }
    say('  v8.3 vitrine: os três casos se alternam na tela inicial (Nº 27 / Nº 58 / Nº 9¾)');
  }

  // Envelope deduzido (só no teste)
  const ALL = [];
  A.state.catalog.suspects.forEach(s => ALL.push('S:' + s.id));
  A.state.catalog.objects.forEach(o => ALL.push('O:' + o.id));
  A.state.catalog.locations.forEach(l => ALL.push('L:' + l.id));
  const envelope = ALL.filter(c => !all.includes(c) && !A.state.publicCards.includes(c));
  assert(envelope.length === 3, 'envelope tem exatamente 3 cartas');
  say('Envelope (deduzido no teste):', envelope.join(', '));

  /* ---------- TURNO DE A: dado, passos, entrada andando ---------- */
  assert(A.state.turnToken === A.token, 'primeiro turno é de A');
  // passo antes de rolar é ignorado
  A.send({ type: 'step', x: 5, y: 1 });
  await sleep(250);
  assert(A.state.pawnPos.juan.loc === 'colegio' && A.state.turnPhase === 'roll', 'andar antes de rolar o dado é ignorado');
  A.send({ type: 'roll' });
  await A.waitState(s => s.turnPhase === 'move' && s.dice !== null, 'A rolou o dado');
  const dice = A.state.dice;
  assert(dice >= 1 && dice <= 6, 'dado válido: ' + dice + ' (entre 1 e 6)');
  assert(A.state.moveLeft === dice, 'pontos de movimento = valor do dado (' + dice + ')');
  // passos ilegais: longe demais e para dentro de um local (parede)
  A.send({ type: 'step', x: 10, y: 10 });
  A.send({ type: 'step', x: 0, y: 0 });
  await sleep(300);
  assert(A.state.pawnPos.juan.loc === 'colegio' && A.state.moveLeft === dice, 'passos ilegais rejeitados (teleporte e atravessar parede)');
  // v4: o antigo SALTO 'enter' foi removido — a mensagem é ignorada;
  // caminho com teleporte e caminho atravessando local fora da porta: rejeitados
  A.send({ type: 'enter', loc: 'casarao' });
  A.send({ type: 'path', cells: [[10, 10]] });
  A.send({ type: 'path', cells: [[5, 1], [5, 0], [6, 0], [7, 0], [8, 0]] });
  await sleep(300);
  assert(A.state.pawnPos.juan.loc === 'colegio' && A.state.moveLeft === dice, 'v4: sem salto — enter/teleporte/atravessar local são rejeitados, o peão só anda pelo caminho');
  // anda com o caminho
  let enteredByWalk = await walk(A);
  if (enteredByWalk) {
    const aLoc = A.state.pawnPos.juan.loc;
    assert(!!aLoc && aLoc !== 'colegio', 'A saiu do Colégio e entrou andando em outro local (' + aLoc + ')');
    say('A entrou num local andando — sugestão liberada.');
    A.send({ type: 'suggest', suspect: 'lorena', object: 'seringa' });
    await settleDisproof(A, [A, B, C]);
    assert(B.shownCards.length === 0 && C.shownCards.length === 0, 'SIGILO: só quem sugeriu (A) pode receber carta mostrada');
    if (A.shownCards.length) {
      const shown = A.shownCards[A.shownCards.length - 1].card;
      assert(['S:lorena', 'O:seringa', 'L:' + aLoc].includes(shown), 'carta mostrada a A é uma das três sugeridas');
    }
    A.send({ type: 'end_turn' });
  } else {
    // gastou todos os pontos na rua: um passo a mais é rejeitado
    assert(A.state.moveLeft === 0, 'A gastou todos os pontos do dado');
    const posRua = { ...A.state.pawnPos.juan };
    A.send({ type: 'step', x: posRua.x + 1, y: posRua.y });
    await sleep(300);
    const p2 = A.state.pawnPos.juan;
    assert(p2.x === posRua.x && p2.y === posRua.y, 'sem pontos, o peão não anda (movimento respeita o dado)');
    A.send({ type: 'end_turn' });
    say('Dado curto para A (' + dice + ') — a entrada andando será testada nos próximos turnos.');
  }

  /* ---------- TURNO DE B: ficar no local (stay) na Clínica ---------- */
  await B.waitState(s => s.turnToken === B.token && s.turnPhase === 'roll', 'turno de B');
  assert(B.state.pawnPos.caio.loc === 'clinica', 'B está na Clínica no início do turno dele');
  const mkStay = B.mark();
  B.send({ type: 'stay' });
  await B.waitStateFrom(mkStay, s => s.turnPhase === 'act' && s.turnToken === B.token, 'B ficou no local');
  assert(true, 'quem já está dentro de um local pode sugerir sem andar (stay)');
  const aShown0 = A.shownCards.length, cShown0 = C.shownCards.length, bShown0 = B.shownCards.length;
  B.send({ type: 'suggest', suspect: 'duth', object: 'espeto' });
  await settleDisproof(B, [A, B, C]);
  assert(A.shownCards.length === aShown0 && C.shownCards.length === cShown0, 'SIGILO: só quem sugeriu (B) pode receber carta mostrada');
  if (B.shownCards.length > bShown0) {
    const shown = B.shownCards[B.shownCards.length - 1].card;
    assert(['S:duth', 'O:espeto', 'L:clinica'].includes(shown), 'carta mostrada a B é uma das três sugeridas');
  }
  // B acusa ERRADO de propósito (usa uma carta da própria mão)
  const ownB = B.state.you.hand[0].split(':');
  const wrong = { suspect: 'duth', object: 'apagador', location: 'trapiche' };
  if (ownB[0] === 'S') wrong.suspect = ownB[1]; else if (ownB[0] === 'O') wrong.object = ownB[1]; else wrong.location = ownB[1];
  B.send({ type: 'accuse', ...wrong });
  await B.waitState(s => s.players.find(p => p.token === B.token).eliminated === true, 'B eliminado');
  assert(true, 'acusação errada eliminou B');
  assert(B.state.phase === 'playing', 'jogo continua com A e C');

  /* ---------- TURNO DE C: passagem secreta Sede → Alfândega ---------- */
  await C.waitState(s => s.turnToken === C.token && s.turnPhase === 'roll', 'turno de C');
  assert(C.state.pawnPos.camila.loc === 'sede', 'C está na Sede das Empresas no início do turno dela');
  C.send({ type: 'use_passage' });
  await C.waitState(s => s.pawnPos && s.pawnPos.camila && s.pawnPos.camila.loc === 'alfandega' && s.turnPhase === 'act', 'C atravessou a passagem');
  assert(true, 'PASSAGEM SECRETA: Sede das Empresas → Alfândega do Porto funcionou');
  const aShown1 = A.shownCards.length, bShown1 = B.shownCards.length, cShown1 = C.shownCards.length;
  C.send({ type: 'suggest', suspect: 'lorena', object: 'carimbo' });
  await settleDisproof(C, [A, B, C]);
  assert(A.shownCards.length === aShown1 && B.shownCards.length === bShown1, 'SIGILO: só quem sugeriu (C) pode receber carta mostrada');
  if (C.shownCards.length > cShown1) {
    const shown = C.shownCards[C.shownCards.length - 1].card;
    assert(['S:lorena', 'O:carimbo', 'L:alfandega'].includes(shown), 'carta mostrada a C é uma das três sugeridas');
  }
  C.send({ type: 'end_turn' });

  /* ---------- RODADAS EXTRAS até alguém entrar andando (se ainda não entrou) ---------- */
  let guard = 0;
  let detourDone = false;
  while (!enteredByWalk && guard++ < 30) {
    await sleep(200);
    const cur = [A, C].find(cl => cl.state && cl.state.phase === 'playing' && cl.state.turnToken === cl.token);
    if (!cur) continue;
    if (cur.state.turnPhase === 'roll') {
      const mkRoll = cur.mark();
      cur.send({ type: 'roll' });
      await cur.waitStateFrom(mkRoll, s => s.turnPhase === 'move' && s.dice !== null, cur.label + ' rolou (rodada extra)');
    }
    if (cur.state.turnPhase === 'move') {
      if (!detourDone && cur.state.moveLeft >= 3) {
        await detourUndo(cur);
        detourDone = true;
        say('Desvio com custo de caminho + desfazer passo verificados.');
      }
      if (cur.state.turnPhase === 'move' && cur.state.moveLeft > 0) enteredByWalk = await walk(cur) || enteredByWalk;
      if (enteredByWalk) {
        say(cur.label + ' entrou num local andando — sugestão liberada.');
        cur.send({ type: 'suggest', suspect: 'izaias', object: 'rolo' });
        await settleDisproof(cur, [A, B, C]);
      }
    }
    if (cur.state.phase === 'playing' && cur.state.turnToken === cur.token && cur.state.turnPhase !== 'disproof') {
      cur.send({ type: 'end_turn' });
    }
  }
  assert(enteredByWalk, 'um jogador entrou num local ANDANDO pelo tabuleiro e pôde sugerir');

  /* ---------- FIM: acusação certa ---------- */
  await sleep(300);
  // responde a qualquer prompt de desmentido que tenha ficado pendente
  for (const cl of [A, B, C]) {
    const pr = cl.prompts[cl.prompts.length - 1];
    if (pr && !pr._answered) { pr._answered = true; cl.send({ type: 'disprove', card: pr.matches[0] }); }
  }
  await sleep(400);
  const finisher = [A, C].find(cl => cl.state && cl.state.phase === 'playing' && cl.state.turnToken === cl.token);
  assert(!!finisher, 'há um jogador da vez para a acusação final');
  const guess = { suspect: envelope.find(c => c[0] === 'S').slice(2), object: envelope.find(c => c[0] === 'O').slice(2), location: envelope.find(c => c[0] === 'L').slice(2) };
  finisher.send({ type: 'accuse', ...guess });
  await finisher.waitState(s => s.phase === 'ended', 'fim de jogo');
  assert(finisher.state.winner && finisher.state.winner.name === finisher.state.you.name, finisher.label + ' venceu com a acusação certa');
  assert(finisher.state.envelope.slice().sort().join() === envelope.slice().sort().join(), 'envelope revelado confere');
  say('== Suíte online completa ==');

  /* ---------- v6: suíte do modo de um celular só ---------- */
  await localSuite();

  /* ---------- v8: suíte do botão Sair ---------- */
  await leaveSuite();

  /* ---------- Fase A: suíte da edição Expresso Ametista ---------- */
  await ametistaSuite();

  /* ---------- Fase B: suíte da edição Hogwarts + som ---------- */
  await hogwartsSuite();

  say('== TODOS OS TESTES PASSARAM ==');
  process.exit(0);
})().catch(e => { say('ERRO:', e.message); process.exit(1); });
