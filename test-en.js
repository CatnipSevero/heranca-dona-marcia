'use strict';
/* Teste da QUARTA edição — 'amethyst-express-en' (The Case of the
 * Amethyst Express — English Edition), edição pedagógica TODO EM
 * INGLÊS: mesmos ids/imagens/passagens do Expresso Ametista, catálogo
 * e TODOS os textos gerados pelo servidor em inglês, dicas ligadas.
 * Exercita: catálogo + fluxo multiplayer básico (sugerir, desmentir,
 * bilhete anônimo, dado, passagem secreta, entrar em local, acusação
 * errada que elimina, último investigador, envelope, saguão, saída),
 * modo de um celular só e partida solo completa contra a IA — sempre
 * conferindo logs em inglês, ausência de vazamento de mãos e nenhum
 * texto em português vazando no registro. De quebra, uma sala
 * Porto Sereno confirma editionLang 'pt' e o log em português. */
const { spawn } = require('child_process');
const PORT = 8746;
const URL = 'ws://localhost:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function assert(cond, msg) { if (!cond) throw new Error('FALHOU: ' + msg); console.log('  ok —', msg); }
const PT_LEAK = /sugeriu|rolou o dado|mostrou uma carta|envelope continha|bilhete|investigador|ficou em|passagem secreta|acusou|último investigador|Todos caíram|saiu da partida|sentou à mesa|voltou ao saguão|Cartola|Vagão|Suíte do|Ilusionista|Cantora|Maquinista|Chefe do Trem/;
function assertNoPt(log, where) {
  const bad = log.map(e => e.text).filter(t => PT_LEAK.test(t));
  assert(bad.length === 0, where + ': nenhum texto em português no registro' + (bad.length ? ' — vazou: ' + bad[0] : ''));
}

class Client {
  constructor(label) { this.label = label; this.state = null; this.token = null; this.inbox = []; this.waiters = []; this.prompts = []; this.hints = []; this.shown = []; }
  connect() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(URL);
      this.ws.onopen = () => res();
      this.ws.onerror = e => rej(new Error('WS: ' + (e.message || '')));
      this.ws.onmessage = ev => {
        const m = JSON.parse(ev.data);
        this.inbox.push(m);
        if (m.type === 'joined') this.token = m.token;
        if (m.type === 'state' || m.type === 'local_state') this.state = m;
        if (m.type === 'disprove_prompt') this.prompts.push(m);
        if (m.type === 'hint') this.hints.push(m);
        if (m.type === 'card_shown') this.shown.push(m);
        this.waiters = this.waiters.filter(w => { if (w.pred(m)) { w.res(m); return false; } return true; });
      };
    });
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  mark() { return this.inbox.length; }
  waitFrom(mark, pred, timeout = 15000, what = 'mensagem') {
    const hit = this.inbox.slice(mark).find(pred);
    if (hit) return Promise.resolve(hit);
    return new Promise((res, rej) => {
      const w = { pred, res }; this.waiters.push(w);
      setTimeout(() => rej(new Error('timeout (' + this.label + '): ' + what)), timeout);
    });
  }
  waitState(pred, what, timeout) { return this.waitFrom(0, m => (m.type === 'state' || m.type === 'local_state') && pred(m), timeout, what); }
  waitFreshState(mark, pred, what, timeout) { return this.waitFrom(mark, m => (m.type === 'state' || m.type === 'local_state') && pred(m), timeout, what); }
  logHas(re) { return this.state && this.state.log.some(e => re.test(e.text)); }
}

/* ---------- multiplayer básico na edição em inglês ---------- */
async function multiplayerSuite() {
  console.log('\n== EN multiplayer: catálogo, sugestão, bilhete, passagem, acusação ==');
  const X = new Client('X'), Y = new Client('Y');
  await Promise.all([X.connect(), Y.connect()]);
  X.send({ type: 'create', edition: 'amethyst-express-en' });
  await X.waitState(s => !!s.code, 'sala EN criada');
  const code = X.state.code;
  assert(X.state.edition === 'amethyst-express-en', 'a sala nasceu na edição amethyst-express-en');
  assert(X.state.editionLang === 'en', 'editionLang exposto ao cliente: en');
  assert(X.state.editionName === 'The Case of the Amethyst Express — English Edition', 'nome da edição em inglês');
  const cat = X.state.catalog;
  assert(cat.suspects.map(s => s.id).join(',') === 'vera,tomas,odette,heitor,ligia,anselmo,rui,cecilia', 'mesmos ids de suspeitos do Expresso');
  assert(cat.suspects.map(s => s.role).join('|') === 'the Illusionist|the Nephew|the Fortune Teller|the Train Engineer|the Singer|the Doctor|the Journalist|the Train Chief', 'papéis em inglês');
  assert(cat.suspects.map(s => s.colorName).join(',') === 'red,blue,purple,green,pink,brown,gray,yellow', 'nomes de cor em inglês');
  assert(cat.suspects.every(s => s.img === 'ametista/' + s.id + '.webp'), 'mesmas imagens ametista/...');
  assert(cat.objects.map(o => o.name).join('|') === 'Trick Top Hat|Silver Cigar Cutter|Crystal Ball|Wrench|Champagne Bottle|Bottle of Ether|Camera|Master Key', 'objetos em inglês, mesmos ids: ' + cat.objects.map(o => o.id).join(','));
  assert(cat.locations.map(l => l.name).join('|') === "The Great Otávio's Suite|Library Car|Infirmary|Game Room|Baggage Car|Engineer's Cabin|Observation Lounge|Dining Car|Kitchen|Bar Car|Station Platform", 'locais em inglês, mesmos ids: ' + cat.locations.map(l => l.id).join(','));
  const pairs = cat.passages.map(p => p.slice().sort().join('+')).sort();
  assert(pairs.join('|') === 'bagagens+jogos|plataforma+suite', 'mesmas passagens secretas (pelos slots)');
  assert(X.logHas(/An investigator joined the room\./), 'log de entrada em inglês');

  Y.send({ type: 'join', code });
  await Y.waitState(s => !!s.code, 'Y entrou');
  X.send({ type: 'set_profile', name: 'Ana', charId: 'vera' });
  Y.send({ type: 'set_profile', name: 'Ben', charId: 'rui' });
  await X.waitState(s => s.players.filter(p => p.charId).length === 2, '2 personagens');
  X.send({ type: 'start' });
  await X.waitState(s => s.phase === 'playing', 'partida EN começou');
  await sleep(150);
  assert(X.logHas(/The case has begun: 2 investigators/), 'log de início em inglês');
  assert(X.logHas(/Amethyst Express is stopped at Serra Alta/) && X.logHas(/Otávio Reis/), 'início cita o trem em Serra Alta e a vítima Otávio Reis');
  assert(X.state.pawnPos.vera.loc === 'suite' && X.state.pawnPos.rui.loc === 'biblioteca', 'peões nas origens (suite/biblioteca)');
  assert(X.state.players.every(p => !('hand' in p)) && Y.state.players.every(p => !('hand' in p)), 'SIGILO: estado não vaza mão de ninguém');
  assert(X.state.you.hand.length === 12 && Y.state.you.hand.length === 12, 'mãos distribuídas (12 + 12, sem pistas públicas)');
  assert(new Set([...X.state.you.hand, ...Y.state.you.hand]).size === 24, '24 cartas em mãos, sem repetição (3 no envelope)');

  const disproveIfAsked = async (who, suggester) => {
    await sleep(250);
    if (who.prompts.length) {
      const p = who.prompts.shift();
      const mkS = suggester.mark(), shownBefore = suggester.shown.length;
      who.send({ type: 'disprove', card: p.matches[0] });
      await suggester.waitFreshState(mkS, s => s.log.some(e => /showed a card to/.test(e.text)), 'desmentido em inglês no registro');
      assert(suggester.shown.length === shownBefore + 1, 'SIGILO: a carta mostrada chegou só a quem sugeriu');
      return true;
    }
    assert(suggester.logHas(/Nobody could disprove/), 'ninguém desmentiu — registro em inglês');
    return false;
  };

  // vez da Ana (vera, na suite): fica e sugere
  assert(X.state.turnToken === X.token, 'primeira vez é de quem criou a sala');
  X.send({ type: 'stay' });
  await X.waitState(s => s.turnPhase === 'act', 'Ana ficou no local');
  assert(X.logHas(/Ana stayed in The Great Otávio's Suite to make a suggestion/), 'log de ficar em inglês');
  X.send({ type: 'suggest', suspect: 'tomas', object: 'cartola' });
  await X.waitState(s => s.log.some(e => /suggested:/.test(e.text)), 'sugestão registrada');
  assert(X.logHas(/Ana suggested: "I suggest it was Tomás Reis — the Nephew with the Trick Top Hat in the Great Otávio's Suite\."/), 'sugestão didática em inglês: I suggest it was ... with the ... in the ...');
  await disproveIfAsked(Y, X);
  let mkY = Y.mark();
  X.send({ type: 'end_turn' });
  await Y.waitFreshState(mkY, s => s.turnToken === Y.token && s.turnPhase === 'roll', 'vez do Ben');

  // vez do Ben (rui, na biblioteca): fica, sugere, passa — a 2ª volta traz o bilhete (HINT_CHANCE=1)
  let mk = Y.mark();
  Y.send({ type: 'stay' });
  await Y.waitFreshState(mk, s => s.turnPhase === 'act' && s.turnToken === Y.token, 'Ben ficou no local');
  assert(Y.logHas(/Ben stayed in Library Car/), 'log de ficar do Ben em inglês');
  Y.send({ type: 'suggest', suspect: 'ligia', object: 'bola' });
  await Y.waitState(s => s.log.some(e => /Ben suggested: "I suggest it was Lígia Barros — the Singer with the Crystal Ball in the Library Car\."/.test(e.text)), 'sugestão do Ben em inglês');
  await disproveIfAsked(X, Y);
  const hintsBefore = X.hints.length;
  mk = X.mark();
  Y.send({ type: 'end_turn' });
  await X.waitFreshState(mk, s => s.turnToken === X.token && s.turnPhase === 'roll', '2ª volta: vez da Ana');
  await sleep(200);
  assert(X.hints.length === hintsBefore + 1, 'bilhete anônimo chegou à Ana na 2ª volta (dicas ligadas na edição EN)');
  const hint = X.hints[X.hints.length - 1];
  assert(/^An anonymous note slipped under your door: "The case does NOT involve: .+\. Burn after reading\."$/.test(hint.text), 'bilhete em inglês, no formato combinado');
  assert(!X.state.you.hand.includes(hint.card) && !X.state.publicCards.includes(hint.card), 'bilhete cita carta fora da mão dela e das pistas públicas');
  assert(X.logHas(/^An anonymous note went around the train\.$/m) || X.state.log.some(e => e.text === 'An anonymous note went around the train.'), 'registro público do bilhete em inglês, sem conteúdo');
  assert(!X.state.log.some(e => e.text.includes('does NOT involve')), 'SIGILO: conteúdo do bilhete nunca vai ao registro público');
  assert(Y.hints.length === 0, 'SIGILO: bilhete é privado (Ben não recebeu o da Ana)');

  // Ana rola o dado e usa a passagem secreta suite → plataforma
  mk = X.mark();
  X.send({ type: 'roll' });
  await X.waitFreshState(mk, s => s.turnPhase === 'move' && s.dice !== null, 'Ana rolou');
  assert(X.logHas(/Ana rolled the die: [1-6]\./), 'log do dado em inglês');
  X.send({ type: 'use_passage' });
  await X.waitState(s => s.pawnPos.vera && s.pawnPos.vera.loc === 'plataforma', 'Ana atravessou a passagem');
  assert(X.logHas(/Ana used the secret passage: The Great Otávio's Suite → Station Platform\./), 'log da passagem secreta em inglês');
  mkY = Y.mark();
  X.send({ type: 'end_turn' });
  await Y.waitFreshState(mkY, s => s.turnToken === Y.token && s.turnPhase === 'roll', 'vez do Ben de novo');

  // Ben entra num local andando: biblioteca → Game Room (3 passos); repete voltas até o dado bastar
  let entered = false;
  for (let round = 0; round < 30 && !entered; round++) {
    const cur = Y.state.turnToken === Y.token ? Y : X;
    const mk2 = cur.mark();
    cur.send({ type: 'roll' });
    await cur.waitFreshState(mk2, s => s.turnPhase === 'move' && s.turnToken === cur.token, cur.label + ' rolou');
    if (cur === Y && Y.state.dice >= 3) {
      Y.send({ type: 'path', cells: [[2, 3], [1, 3], [1, 4]] });
      await Y.waitState(s => s.pawnPos.rui && s.pawnPos.rui.loc === 'jogos', 'Ben entrou no Game Room');
      entered = true;
    } else {
      cur.send({ type: 'end_turn' });
      await sleep(120);
    }
  }
  assert(entered, 'Ben andou casa a casa e entrou num local');
  assert(Y.logHas(/Ben followed the path and entered Game Room\./), 'log de entrada em local em inglês');
  Y.send({ type: 'suggest', suspect: 'odette', object: 'camera' });
  await Y.waitState(s => s.log.some(e => /Ben suggested: "I suggest it was Madame Odette — the Fortune Teller with the Camera in the Game Room\."/.test(e.text)), 'sugestão no Game Room em inglês');
  await disproveIfAsked(X, Y);
  mk = X.mark();
  Y.send({ type: 'end_turn' });
  await X.waitFreshState(mk, s => s.turnToken === X.token && s.turnPhase === 'roll', 'vez da Ana para acusar');

  // acusação errada garantida (cartas da própria mão) elimina sem segunda chance
  const own = X.state.you.hand;
  const pick = pre => own.find(c => c.startsWith(pre)).slice(2);
  assert(['S:', 'O:', 'L:'].every(pre => own.some(c => c.startsWith(pre))), 'Ana tem suspeito, objeto e local na mão p/ acusar errado de propósito');
  X.send({ type: 'accuse', suspect: pick('S:'), object: pick('O:'), location: pick('L:') });
  await X.waitState(s => s.phase === 'ended', 'partida terminou');
  assert(X.state.you.eliminated === true, 'acusação errada elimina (sem segunda chance)');
  assert(X.logHas(/Ana made a wrong accusation and is out of the investigation/), 'log da acusação errada em inglês');
  assert(X.state.winner && X.state.winner.name === 'Ben', 'Ben é o vencedor');
  assert(X.logHas(/Ben is the last investigator standing\./), 'log do último investigador em inglês');
  assert(X.logHas(/The envelope contained: /), 'envelope revelado em inglês');
  assert(Array.isArray(X.state.envelope) && X.state.envelope.length === 3, 'envelope com 3 cartas');
  assertNoPt(X.state.log, 'multiplayer EN');

  // voltar ao saguão e sair, em inglês
  mk = X.mark();
  X.send({ type: 'back_to_lobby' });
  await X.waitFreshState(mk, s => s.phase === 'lobby', 'mesa voltou ao saguão');
  assert(X.logHas(/The table is back in the lobby\./), 'log do saguão em inglês');
  mk = X.mark();
  Y.send({ type: 'leave' });
  await X.waitFreshState(mk, s => s.players.length === 1, 'Ben saiu da mesa');
  assert(X.logHas(/Ben left the game\./), 'log de saída em inglês');
  assertNoPt(X.state.log, 'multiplayer EN (fim)');
  X.ws.close(); Y.ws.close();
}

/* ---------- um celular só na edição em inglês ---------- */
async function localSuite() {
  console.log('\n== EN um celular só: assentos e desmentido em inglês ==');
  const D = new Client('D');
  await D.connect();
  D.send({ type: 'create', mode: 'local', edition: 'amethyst-express-en' });
  await D.waitState(s => s.mode === 'local' && !!s.code, 'sala local EN criada');
  assert(D.state.editionLang === 'en', 'sala local expõe editionLang en');
  assert(D.logHas(/One-phone room created on this device\./), 'log da sala local em inglês');
  D.send({ type: 'add_seat', name: 'Ana', charId: 'vera' });
  D.send({ type: 'add_seat', name: 'Ben', charId: 'rui' });
  await D.waitState(s => s.seats && s.seats.length === 2, '2 assentos');
  assert(D.logHas(/Ana sat at the table as Vera Lins \(the Illusionist\)\./), 'log de sentar à mesa em inglês');
  D.send({ type: 'start' });
  await D.waitState(s => s.phase === 'playing', 'partida local EN começou');
  assert(D.logHas(/The case has begun: 2 investigators/), 'início local em inglês');
  const [ana, ben] = D.state.seats;
  let mkD = D.mark();
  D.send({ type: 'stay', as: ana.token });
  await D.waitFreshState(mkD, s => s.turnPhase === 'act', 'Ana ficou');
  mkD = D.mark();
  D.send({ type: 'suggest', as: ana.token, suspect: 'tomas', object: 'cartola' });
  await D.waitFreshState(mkD, s => s.turnPhase === 'disproof' && s.pendingDetail, 'consulta local aberta');
  assert(D.logHas(/Ana suggested: "I suggest it was Tomás Reis — the Nephew with the Trick Top Hat/), 'sugestão local em inglês');
  assert(D.logHas(/The phone will go from hand to hand to check Ana's suggestion\./), 'log do passa-e-repassa em inglês');
  const matches = D.state.pendingDetail.matches;
  mkD = D.mark();
  D.send({ type: 'disprove_check', as: ben.token, card: matches.length ? matches[0] : null });
  await D.waitFreshState(mkD, s => s.turnPhase === 'act' && !s.pendingDetail, 'consulta local resolvida');
  if (matches.length) assert(D.logHas(/Ben showed a card to Ana\./), 'desmentido local em inglês (mostrou)');
  else {
    assert(D.logHas(/Ben does not have any of the suggested cards\./), 'desmentido local em inglês (não tem)');
    assert(D.logHas(/Nobody could disprove Ana's suggestion\./), 'ninguém desmentiu, em inglês');
  }
  assertNoPt(D.state.log, 'local EN');
  D.ws.close();
}

/* ---------- solo completo contra a IA na edição em inglês ---------- */
async function soloSuite() {
  console.log('\n== EN solo completo contra a IA (dificuldade Hard) ==');
  const H = new Client('H');
  await H.connect();
  H.send({ type: 'create', mode: 'solo', edition: 'amethyst-express-en' });
  await H.waitState(s => s.phase === 'lobby' && s.mode === 'solo', 'saguão solo EN');
  assert(H.state.editionLang === 'en', 'sala solo expõe editionLang en');
  H.send({ type: 'start_solo', name: 'Student', charId: 'vera', opponents: 3, difficulty: 'dificil' });
  await H.waitState(s => s.phase === 'playing', 'solo EN começou');
  await sleep(150);
  const ais = H.state.players.filter(p => p.ai);
  assert(ais.length === 3 && ais.every(p => p.name.endsWith(' (AI)')), 'oponentes IA com sufixo (AI): ' + ais.map(p => p.name).join(', '));
  assert(H.logHas(/Solo game against the AI: 3 opponent\(s\), difficulty: Hard\./), 'log da sala solo com dificuldade em inglês (Hard)');
  assert(H.logHas(/The case has begun: 4 investigators/), 'início solo em inglês');
  assert(H.state.players.every(p => !('hand' in p)), 'SIGILO: estado do humano não vaza mão de ninguém');

  const suspects = H.state.catalog.suspects.map(s => s.id);
  const objects = H.state.catalog.objects.map(o => o.id);
  let combo = 0, lastSig = '', idle = 0;
  const deadline = Date.now() + 180000;
  while (Date.now() < deadline) {
    const S = H.state;
    if (!S) { await sleep(30); continue; }
    if (S.phase === 'ended') break;
    if (H.prompts.length) { const p = H.prompts.shift(); H.send({ type: 'disprove', card: p.matches[0] }); await sleep(30); continue; }
    if (S.turnToken === H.token && !S.you.eliminated) {
      const pos = S.pawnPos[S.you.charId];
      if (S.turnPhase === 'roll') H.send(pos && pos.loc ? { type: 'stay' } : { type: 'roll' });
      else if (S.turnPhase === 'move') H.send({ type: 'end_turn' });
      else if (S.turnPhase === 'act') {
        if (!S.suggested && pos && pos.loc) {
          H.send({ type: 'suggest', suspect: suspects[combo % suspects.length], object: objects[Math.floor(combo / suspects.length) % objects.length] });
          combo++;
        } else H.send({ type: 'end_turn' });
      }
      await sleep(40); continue;
    }
    const sig = [S.turnToken, S.turnPhase, S.log.length, S.pendingFor].join('|');
    if (sig === lastSig) { if (++idle > 400) throw new Error('mesa solo EN travou'); }
    else { idle = 0; lastSig = sig; }
    await sleep(30);
  }
  const end = H.state;
  assert(end && end.phase === 'ended', 'partida solo EN terminou');
  assert(Array.isArray(end.envelope) && end.envelope.length === 3, 'envelope revelado no fim do solo');
  const aiNames = ais.map(p => p.name);
  assert(end.log.some(e => aiNames.some(n => e.text.startsWith(n + ' suggested: "I suggest it was'))), 'IA sugeriu em inglês didático (registro)');
  assert(end.log.some(e => aiNames.some(n => e.text.startsWith(n + ' rolled the die') || e.text.includes(n + ' stayed in') || e.text.includes(n + ' used the secret passage'))), 'IA se moveu pelo tabuleiro (dado/ficar/passagem em inglês)');
  assert(end.log.some(e => /The envelope contained: /.test(e.text)), 'envelope em inglês no fim do solo');
  assert(H.hints.every(h => /^An anonymous note slipped under your door: "The case does NOT involve: /.test(h.text)), 'todo bilhete do humano no solo em inglês (' + H.hints.length + ' recebido(s))');
  assertNoPt(end.log, 'solo EN');
  console.log('  vencedor:', end.winner ? end.winner.name : '(ninguém)', '· envelope:', end.envelope.join(' · '));
  H.ws.close();
}

/* ---------- v8.5.1: abertura robusta + progresso/sessão velha ---------- */
async function robustSuite() {
  console.log('\n== v8.5.1: overlay de abertura, retomada e sessão velha ==');
  const fs = require('fs'), path = require('path');
  const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  // overlay presente já no HTML estático, ANTES da home e do script do jogo
  assert(html.indexOf('id="boot-overlay"') > -1 && html.indexOf('id="boot-overlay"') < html.indexOf('id="scr-home"'),
    'overlay de carregamento no HTML estático, antes da home');
  for (const frag of ['id="boot-reload"', '__dmBoot', 'dm_face', '}, 8000)', 'boot-error',
                      'The game took too long to open', 'O jogo demorou demais para abrir',
                      'id="home-notice"', 'handleDeadSession', "m.errorCode === 'session_expired'",
                      'Your previous game is no longer on the server', 'Resuming your saved game on this phone',
                      '__dmReady', 'boot-done'])
    assert(html.includes(frag), 'cliente robusto: contém "' + frag + '"');
  // sessão morta limpa dm_session mas NÃO apaga as marcas do dossiê
  const dead = html.slice(html.indexOf('function handleDeadSession'), html.indexOf('function onMsg'));
  assert(dead.includes("removeItem('dm_session')"), 'sessão velha: limpa dm_session (sem loop ao recarregar)');
  assert(!dead.includes('dm_marks'), 'sessão velha: NÃO apaga as marcas do dossiê');
  // saveSession guarda o mode (recarregar no modo local não vira online)
  assert(/function saveSession\(\)[^}]*mode: MODE/.test(html), 'saveSession guarda code+token+mode continuamente');
  assert(html.includes("if (!isEN()) sndPlay('narracao/bilhete-sussurro'"), 'sussurro do bilhete (voz PT) não toca na edição EN');

  // servidor: resume/resume_local de sala sumida = session_expired;
  // código digitado errado = room_not_found (não limpa sessão)
  const Z = new Client('Z'); await Z.connect();
  let mkZ = Z.mark();
  Z.send({ type: 'resume', code: 'ZZZZ', token: 'token-morto' });
  let err = await Z.waitFrom(mkZ, m => m.type === 'error', 5000, 'erro de resume morto');
  assert(err.errorCode === 'session_expired', 'resume de sala sumida responde session_expired');
  mkZ = Z.mark();
  Z.send({ type: 'resume_local', code: 'ZZZZ', token: 'token-morto' });
  err = await Z.waitFrom(mkZ, m => m.type === 'error', 5000, 'erro de resume_local morto');
  assert(err.errorCode === 'session_expired', 'resume_local de sala sumida responde session_expired');
  mkZ = Z.mark();
  Z.send({ type: 'join', code: 'ZZZZ' });
  err = await Z.waitFrom(mkZ, m => m.type === 'error', 5000, 'erro de join errado');
  assert(err.errorCode === 'room_not_found' && /Sala não encontrada/.test(err.message),
    'join com código errado responde room_not_found (mensagem de sempre)');
  Z.ws.close();

  // retomada de verdade: solo EN começado, socket cai, resume volta à
  // mesma partida (mesma sala, mesma mão, fase playing)
  const R = new Client('R'); await R.connect();
  R.send({ type: 'create', mode: 'solo', edition: 'amethyst-express-en' });
  await R.waitState(s => s.phase === 'lobby' && s.mode === 'solo', 'saguão solo p/ retomada');
  const rCode = R.state.code, rToken = R.token;
  R.send({ type: 'start_solo', name: 'Student', charId: 'vera', opponents: 2, difficulty: 'normal' });
  await R.waitState(s => s.phase === 'playing', 'solo p/ retomada começou');
  const handBefore = R.state.you.hand.slice().sort().join(',');
  R.ws.close();
  await sleep(300);
  const R2 = new Client('R2'); await R2.connect();
  R2.send({ type: 'resume', code: rCode, token: rToken });
  await R2.waitState(s => s.phase === 'playing' && s.code === rCode, 'resume voltou à partida solo');
  assert(R2.state.you.hand.slice().sort().join(',') === handBefore, 'retomada solo: mesma mão de antes da queda');
  assert(R2.state.edition === 'amethyst-express-en', 'retomada solo: mesma edição EN');
  R2.ws.close();

  // retomada local EN: sala de um celular só sobrevive à queda do socket
  const L = new Client('L'); await L.connect();
  L.send({ type: 'create', mode: 'local', edition: 'amethyst-express-en' });
  await L.waitState(s => s.mode === 'local' && !!s.code, 'sala local p/ retomada');
  const lCode = L.state.code, lToken = L.token;
  L.send({ type: 'add_seat', name: 'Ana', charId: 'vera' });
  L.send({ type: 'add_seat', name: 'Ben', charId: 'rui' });
  await L.waitState(s => s.seats && s.seats.length === 2, 'assentos p/ retomada local');
  L.send({ type: 'start' });
  await L.waitState(s => s.phase === 'playing', 'local p/ retomada começou');
  L.ws.close();
  await sleep(300);
  const L2 = new Client('L2'); await L2.connect();
  L2.send({ type: 'resume_local', code: lCode, token: lToken });
  await L2.waitState(s => s.mode === 'local' && s.phase === 'playing' && s.code === lCode, 'resume_local voltou à partida');
  assert(L2.state.seats.length === 2, 'retomada local: os 2 assentos continuam na mesa');
  L2.ws.close();
}

/* ---------- regressão: edição em português intacta ---------- */
async function ptSuite() {
  console.log('\n== regressão PT: Porto Sereno continua em português ==');
  const P = new Client('P');
  await P.connect();
  P.send({ type: 'create' });
  await P.waitState(s => !!s.code, 'sala padrão criada');
  assert(P.state.edition === 'porto-sereno' && P.state.editionLang === 'pt', 'padrão porto-sereno com editionLang pt');
  assert(P.logHas(/Um investigador entrou na sala\./), 'log em português intacto');
  P.ws.close();
}

(async () => {
  const server = spawn('node', ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(PORT), AI_DELAY_MS: '12', HINT_CHANCE: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stderr.on('data', d => process.stderr.write('[server] ' + d));
  try {
    for (let i = 0; i < 50; i++) { // espera o servidor filho subir
      try { const probe = new Client('probe'); await probe.connect(); probe.ws.close(); break; }
      catch { await sleep(150); }
    }
    await multiplayerSuite();
    await localSuite();
    await soloSuite();
    await robustSuite();
    await ptSuite();
    console.log('\nTODOS OS TESTES EN PASSARAM');
  } finally {
    server.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
