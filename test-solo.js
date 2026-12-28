'use strict';
/* Teste do MODO SINGLE PLAYER CONTRA IA: sobe um servidor filho com
 * AI_DELAY_MS pequeno e joga partidas solo completas nas três edições
 * (Porto Sereno, Expresso Ametista, Hogwarts) e nas três dificuldades.
 * O humano simulado fica no local de origem sugerindo em rodízio e
 * desmentindo quando deve; a partida tem de terminar (uma IA acusa e
 * acerta, ou todas caem e o humano é o último em pé), com sugestões de
 * IA no registro e sem vazar mão de ninguém no estado do humano. */
const { spawn } = require('child_process');
const PORT = 8745;
const URL = 'ws://localhost:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function assert(cond, msg) { if (!cond) throw new Error('FALHOU: ' + msg); console.log('  ok —', msg); }

class Human {
  constructor() { this.state = null; this.token = null; this.inbox = []; this.waiters = []; this.prompts = []; }
  connect() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(URL);
      this.ws.onopen = () => res();
      this.ws.onerror = e => rej(new Error('WS: ' + (e.message || '')));
      this.ws.onmessage = ev => {
        const m = JSON.parse(ev.data);
        this.inbox.push(m);
        if (m.type === 'joined') this.token = m.token;
        if (m.type === 'state') this.state = m;
        if (m.type === 'disprove_prompt') this.prompts.push(m);
        this.waiters = this.waiters.filter(w => { if (w.pred(m)) { w.res(m); return false; } return true; });
      };
    });
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  waitFor(pred, timeout = 15000, what = 'mensagem') {
    const hit = this.inbox.find(pred);
    if (hit) return Promise.resolve(hit);
    return new Promise((res, rej) => {
      const w = { pred, res }; this.waiters.push(w);
      setTimeout(() => rej(new Error('timeout: ' + what)), timeout);
    });
  }
}

async function playSolo(edition, difficulty, opponents) {
  console.log(`\n== solo: ${edition} · ${difficulty} · ${opponents} oponentes ==`);
  const h = new Human();
  await h.connect();
  h.send({ type: 'create', mode: 'solo', edition });
  const lobby = await h.waitFor(m => m.type === 'state' && m.phase === 'lobby', 10000, 'saguão solo');
  assert(lobby.mode === 'solo', 'sala nasceu em modo solo');
  assert(lobby.edition === edition, 'edição da sala: ' + edition);
  const myChar = lobby.catalog.suspects[0].id;
  h.send({ type: 'start_solo', name: 'Juan (teste)', charId: myChar, opponents, difficulty });
  const started = await h.waitFor(m => m.type === 'state' && m.phase === 'playing', 10000, 'partida começou');
  const ais = started.players.filter(p => p.ai);
  assert(started.players.length === opponents + 1, 'mesa com humano + ' + opponents + ' IA(s)');
  assert(ais.length === opponents && ais.every(p => p.difficulty === difficulty), 'IAs na dificuldade ' + difficulty);
  assert(new Set(started.players.map(p => p.charId)).size === started.players.length, 'personagens sem repetição');
  assert(started.players.every(p => !('hand' in p)), 'estado do humano não vaza mão de ninguém');
  assert(started.you.hand.length > 0, 'humano recebeu a própria mão');

  // segundo aparelho não entra numa sala solo
  const intruder = new Human();
  await intruder.connect();
  intruder.send({ type: 'join', code: started.code });
  const refusal = await intruder.waitFor(m => m.type === 'error', 10000, 'recusa de entrada');
  assert(/sozinho contra a IA/.test(refusal.message), 'entrada de outro aparelho recusada');
  intruder.ws.close();

  const suspects = started.catalog.suspects.map(s => s.id);
  const objects = started.catalog.objects.map(o => o.id);
  let combo = 0, lastSig = '', idleRounds = 0;
  const deadline = Date.now() + 180000;
  while (Date.now() < deadline) {
    const S = h.state;
    if (!S) { await sleep(30); continue; }
    if (S.phase === 'ended') break;
    // desmentir quando a IA sugerir e eu tiver carta
    if (h.prompts.length) {
      const p = h.prompts.shift();
      h.send({ type: 'disprove', card: p.matches[0] });
      await sleep(30); continue;
    }
    const myTurn = S.turnToken === h.token && S.phase === 'playing' && !S.you.eliminated;
    if (myTurn) {
      const pos = S.pawnPos[S.you.charId];
      if (S.turnPhase === 'roll') {
        if (pos && pos.loc) h.send({ type: 'stay' }); else h.send({ type: 'roll' });
      } else if (S.turnPhase === 'move') {
        h.send({ type: 'end_turn' });
      } else if (S.turnPhase === 'act') {
        if (!S.suggested && pos && pos.loc) {
          h.send({ type: 'suggest', suspect: suspects[combo % suspects.length], object: objects[Math.floor(combo / suspects.length) % objects.length] });
          combo++;
        } else h.send({ type: 'end_turn' });
      }
      await sleep(40); continue;
    }
    const sig = [S.turnToken, S.turnPhase, S.log.length, S.pendingFor].join('|');
    if (sig === lastSig) { if (++idleRounds > 400) throw new Error('mesa travou em ' + edition + '/' + difficulty); }
    else { idleRounds = 0; lastSig = sig; }
    await sleep(30);
  }
  const end = h.state;
  assert(end && end.phase === 'ended', 'partida terminou');
  assert(Array.isArray(end.envelope) && end.envelope.length === 3, 'envelope revelado no fim');
  const aiNames = ais.map(p => p.name);
  const aiSuggested = end.log.some(e => aiNames.some(n => e.text.startsWith(n + ' sugeriu')));
  assert(aiSuggested, 'IA sugeriu durante a partida (registro)');
  const aiRolled = end.log.some(e => aiNames.some(n => e.text.startsWith(n + ' rolou o dado')));
  assert(aiRolled || end.log.some(e => aiNames.some(n => e.text.includes(n + ' ficou') || e.text.includes(n + ' usou a passagem'))),
    'IA se moveu pelo tabuleiro (dado/ficar/passagem no registro)');
  console.log('  vencedor:', end.winner ? end.winner.name : '(ninguém)',
    '· envelope:', end.envelope.join(' · '), '· voltas de sugestão do humano:', combo);
  h.ws.close();
  return end;
}

(async () => {
  const server = spawn('node', ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(PORT), AI_DELAY_MS: '12' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stderr.on('data', d => process.stderr.write('[server] ' + d));
  try {
    await sleep(700);
    if (process.env.SOLO_ONLY) {
      const [ed, diff, opp] = process.env.SOLO_ONLY.split(':');
      await playSolo(ed, diff, Number(opp) || 3);
      console.log('\nSOLO_ONLY ok');
      return;
    }
    await playSolo('porto-sereno', 'normal', 3);
    await playSolo('expresso-ametista', 'normal', 4);
    await playSolo('hogwarts', 'normal', 2);
    await playSolo('porto-sereno', 'dificil', 5);
    await playSolo('expresso-ametista', 'facil', 3);
    console.log('\nTODOS OS TESTES SOLO PASSARAM');
  } finally {
    server.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
