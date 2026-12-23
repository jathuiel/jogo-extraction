// Teste de jogabilidade: roda o jogo real no navegador e simula o jogador.
// Uso: npm test   |   GAME=/caminho/outro.html npm test
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const GAME = pathToFileURL(process.env.GAME || path.join(__dirname, '..', 'index.html')).href;
const MIN_SALTOS = 15;                 // de 40 pontos de salto testados antes de cada vão
const FPS = [30, 60, 144];

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

// Cada teste usa uma página nova: os testes alteram o estado do jogo.
async function comJogo(fn, arg) {
  const page = await browser.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  try {
    await page.goto(GAME);
    await page.waitForLoadState('load');
    const res = await page.evaluate(fn, arg);
    assert.deepStrictEqual(erros, [], 'erros de JavaScript no jogo');
    return res;
  } finally {
    await page.close();
  }
}

test('todos os sprites carregam', async () => {
  const faltando = await comJogo(() =>
    Object.entries(SPR).filter(([, im]) => !(im.complete && im.naturalWidth)).map(([k]) => k));
  assert.deepStrictEqual(faltando, []);
});

test('todo vão pode ser pulado em 30, 60 e 144 fps', async () => {
  const vaos = await comJogo(fpsList => {
    const res = [];
    startGame();
    STAGES.forEach((st, s) => {
      for (const fps of fpsList) {
        for (let g = 0; g < st.floors.length - 1; g++) {
          const borda = st.floors[g][1], proximo = st.floors[g + 1][0];
          let passam = 0;
          for (let x0 = borda - 40; x0 < borda; x0++) {
            loadStage(s); state = 'play'; enemies = []; bossOn = false; jumpHeld = false;
            for (const k in K) K[k] = false;
            Object.assign(P, {x: x0, y: FL - 36, h: 36, vy: 0, ground: true, dead: false});
            K.KeyD = true; K.Space = true;
            for (let i = 0; i < 400 && !P.dead; i++) {
              updPlayer(1 / fps);
              if (P.ground && P.x + P.w > proximo && P.y + P.h === FL) { passam++; break; }
            }
          }
          res.push({onde: `fase ${s + 1}, vão ${borda}-${proximo}, ${fps} fps`, passam});
        }
      }
    });
    return res;
  }, FPS);
  assert.ok(vaos.length > 0);
  const ruins = vaos.filter(v => v.passam < MIN_SALTOS);
  assert.deepStrictEqual(ruins, [], 'vãos sem janela de salto suficiente');
});

test('toda plataforma é alcançável a partir do chão', async () => {
  const altas = await comJogo(() => {
    startGame();
    for (const k in K) K[k] = false;
    enemies = []; jumpHeld = false;
    Object.assign(P, {x: 120, y: FL - 36, h: 36, vy: 0, ground: true});
    K.Space = true;
    let topo = FL;
    for (let i = 0; i < 100; i++) { updPlayer(1 / 60); topo = Math.min(topo, P.y + P.h); }
    return STAGES.flatMap((st, s) => st.plats.filter(p => p.y < topo)
      .map(p => `fase ${s + 1}, plataforma x=${p.x} y=${p.y} (pulo chega a y=${Math.round(topo)})`));
  });
  assert.deepStrictEqual(altas, []);
});

// Sem inimigos: mede só o traçado da fase (vãos e coberturas).
test('um robô chega à arena do chefe sem cair', async () => {
  const total = await comJogo(() => STAGES.length);
  for (let s = 0; s < total; s++) {
    const r = await comJogo(s => {
      startGame(); loadStage(s); state = 'play';
      for (const k in K) K[k] = false;
      enemies = []; SPAWNS.length = 0;
      let quedas = 0;
      for (let i = 0; i < 6000 && !bossOn && state === 'play'; i++) {
        P.invul = 9;
        const pe = P.x + P.w;
        const borda = P.ground && FLOORS.some(f => pe > f.x + f.w - 8 && pe < f.x + f.w + P.w);
        const cobertura = COVERS.some(c => c.x - pe > -1 && c.x - pe < 30);
        K.KeyD = true; K.Space = borda || cobertura;
        const vidas = P.lives;
        update(1 / 60);
        if (P.lives < vidas) quedas++;
      }
      return {arena: bossOn, quedas, x: Math.round(P.x)};
    }, s);
    assert.ok(r.arena && r.quedas === 0, `fase ${s + 1}: ${JSON.stringify(r)}`);
  }
});

test('chefe não leva dano antes de ser ativado', async () => {
  const r = await comJogo(() => {
    startGame(); enemies = []; SPAWNS.length = 0;
    for (const k in K) K[k] = false;
    Object.assign(P, {x: boss.x - 500, y: FL - 36, safeX: boss.x - 500, face: 1});
    cam = P.x - 300; K.KeyJ = true;
    for (let i = 0; i < 2400 && !boss.dead; i++) { P.invul = 9; update(1 / 60); }
    return {ativo: bossOn, hp: boss.hp, max: boss.maxHp};
  });
  assert.strictEqual(r.ativo, false, 'o cenário do teste ativou o chefe');
  assert.strictEqual(r.hp, r.max);
});

test('cobertura bloqueia o tiro do jogador agachado', async () => {
  const passou = await comJogo(() => [0, 30, 100].filter(folga => {
    startGame(); enemies = []; SPAWNS.length = 0; bullets = [];
    for (const k in K) K[k] = false;
    const c = COVERS[0];
    Object.assign(P, {x: c.x - P.w - folga, y: FL - 36, ground: true, face: 1});
    K.KeyS = true; K.KeyJ = true;
    let alem = false;
    for (let i = 0; i < 90; i++) { update(1 / 60); alem ||= bullets.some(b => b.x > c.x + c.w); }
    return alem;
  }));
  assert.deepStrictEqual(passou, [], 'folgas (px) em que a bala atravessou');
});

test('mochila só se perde quando as vidas acabam', async () => {
  const r = await comJogo(() => {
    startGame();
    addBag('med', 1);
    const vidas = P.lives, itens = [];
    for (let i = 0; i <= vidas; i++) {
      die();
      itens.push(P.bag.filter(Boolean).length);
      if (!P.over) respawn();
    }
    return {itens, fim: P.over};
  });
  assert.deepStrictEqual(r, {itens: [1, 1, 1, 0], fim: true});
});

test('tiro reto de pé acerta todos os tipos de inimigo no mesmo piso', async () => {
  const erraram = await comJogo(() => ['s', 'h', 't'].filter(t => {
    startGame(); enemies = []; SPAWNS.length = 0; COVERS.length = 0; bullets = [];
    for (const k in K) K[k] = false;
    Object.assign(P, {x: 200, y: FL - 36, ground: true, face: 1});
    const e = mkEnemy(t, 400, FL - (t === 't' ? 28 : t === 'h' ? 44 : 36));
    enemies = [e];
    const hp = e.hp; K.KeyJ = true;
    for (let i = 0; i < 40; i++) { P.invul = 9; update(1 / 60); }
    return !(e.hp < hp);
  }));
  assert.deepStrictEqual(erraram, []);
});

test('saco de areia protege o jogador agachado de soldado e torreta', async () => {
  const acertos = await comJogo(() => ['s', 't'].flatMap(t => [30, 80, 150, 250, 400].map(d => {
    startGame(); SPAWNS.length = 0;
    for (const k in K) K[k] = false;
    const c = COVERS[0];
    Object.assign(P, {x: c.x - P.w, y: FL - 36, ground: true});
    const e = mkEnemy(t, c.x + c.w + d, FL - (t === 't' ? 28 : 36));
    e.spd = 0; enemies = [e]; K.KeyS = true; cam = P.x - 200;
    let n = 0;
    for (let i = 0; i < 600; i++) { P.invul = 0; const hp = P.hp; update(1 / 60); if (P.hp < hp) { n++; P.hp = 4; } }
    return n ? `${t} a ${d}px: ${n}` : '';
  })).filter(Boolean));
  assert.deepStrictEqual(acertos, []);
});

test('perder o foco solta as teclas e pausa; P continua', async () => {
  const r = await comJogo(async () => {
    const tecla = code => dispatchEvent(new KeyboardEvent('keydown', {code}));
    const espera = () => new Promise(ok => setTimeout(ok, 200));
    startGame(); tecla('KeyD');
    dispatchEvent(new Event('blur'));
    const solta = !K.KeyD, pausou = paused, x = P.x, y = P.y;
    await espera();
    const parado = P.x === x && P.y === y;
    tecla('KeyP');
    await espera();
    return {solta, pausou, parado, voltou: !paused && P.y !== y};
  });
  assert.deepStrictEqual(r, {solta: true, pausou: true, parado: true, voltou: true});
});

test('arma vazia: carrega da mochila ou volta ao revólver', async () => {
  const r = await comJogo(() => {
    startGame(); ammo[2] = 0;
    selWeapon(2); const semReserva = wi;
    addBag('sp', 10); selWeapon(2); const comReserva = [wi, ammo[2]];
    ammo[2] = 0; dryFire();
    return {semReserva, comReserva, seca: wi};
  });
  assert.deepStrictEqual(r, {semReserva: 0, comReserva: [2, 10], seca: 0});
});

test('depois do respawn, a tecla segurada espera 1 s', async () => {
  const r = await comJogo(() => {
    startGame(); enemies = []; SPAWNS.length = 0;
    P.safeX = 1040; respawn(); K.KeyD = true;
    for (let i = 0; i < 55; i++) update(1 / 60);
    const preso = P.x;
    K.KeyD = false; update(1 / 60); K.KeyD = true; update(1 / 60);
    return {preso, anda: P.x > preso};
  });
  assert.deepStrictEqual(r, {preso: 1040, anda: true});
});

test('cada fase tem o próprio chefe e vencer os dois termina o jogo', async () => {
  const r = await comJogo(() => {
    startGame();
    const nomes = [], estados = [];
    for (let s = 0; s < STAGES.length; s++) {
      SPAWNS.length = 0; P.x = LW - 700; P.y = FL - 36; P.invul = 99;
      update(1 / 60);
      nomes.push(boss.name + '/' + boss.spr);
      while (!boss.dead) damageBoss(3);
      for (let i = 0; i < 200; i++) update(1 / 60);
      estados.push(state);
      if (state === 'stageclear') nextStage();
    }
    return {distintos: new Set(nomes).size, estados};
  });
  assert.deepStrictEqual(r, {distintos: 2, estados: ['stageclear', 'win']});
});

test('recorde continua depois de recarregar', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(GAME);
    await page.evaluate(() => { startGame(); score = 777; endGame('over'); });
    await page.reload();
    assert.strictEqual(await page.evaluate(() => best), 777);
    await page.evaluate(() => { startGame(); score = 10; endGame('over'); });
    assert.deepStrictEqual(await page.evaluate(() => [best, newBest]), [777, false]);
  } finally { await page.close(); }
});

test('o que não cabe na mochila fica no recipiente', async () => {
  const r = await comJogo(() => {
    startGame();
    P.bag.fill(null).forEach((_, i) => { P.bag[i] = {id: 'med', n: ITEM.med.stack}; });
    const c = containers[0];
    openCont(c);
    const cheia = c.opened, sobra = c.loot.length > 0;
    P.bag.fill(null); openCont(c);
    return {cheia, sobra, depois: c.opened, pegou: P.bag.some(Boolean)};
  });
  assert.deepStrictEqual(r, {cheia: false, sobra: true, depois: true, pegou: true});
});

test('som: música segue o estado e o jogo roda sem WebAudio', async () => {
  for (const semAudio of [false, true]) {
    const page = await browser.newPage();
    const erros = [];
    page.on('pageerror', e => erros.push(e.message));
    if (semAudio) await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
    try {
      await page.goto(GAME);
      await page.waitForLoadState('load');
      const musicas = await page.evaluate(async () => {
        const espera = () => new Promise(ok => setTimeout(ok, 80));
        const pedidas = [], tocar = AUDIO.music, efeitos = new Set(), sfx = AUDIO.sfx;
        AUDIO.music = n => { if (pedidas.at(-1) !== n) pedidas.push(n); tocar(n); };
        AUDIO.sfx = n => { efeitos.add(n); sfx(n); };
        dispatchEvent(new KeyboardEvent('keydown', {code: 'Enter'}));
        await espera();
        for (let i = 0; i < 4; i++) { wi = i; fire(); }
        bossOn = true; await espera();
        while (!boss.dead) damageBoss(3);
        await espera();
        nextStage(); await espera();
        return {pedidas, tiros: ['revolver', 'fuzil', 'espingarda', 'metralhadora'].every(n => efeitos.has(n))};
      });
      assert.deepStrictEqual(musicas, {pedidas: ['fase1', 'chefe', null, 'fase2'], tiros: true});
      assert.deepStrictEqual(erros, []);
    } finally { await page.close(); }
  }
});

test('cair sobre o saco de areia não puxa o jogador para trás', async () => {
  const r = await comJogo(() => [0, 1].map(s => {
    startGame(); loadStage(s); SPAWNS = []; enemies = [];
    const saltos = [];
    for (const c of COVERS) {
      Object.assign(P, {x: c.x + 20, y: FL - 60, vy: 100, vx: 0, ground: false, invul: 99});
      bossOn = false; K.KeyD = true;
      let recuo = 0, pisou = false;
      for (let i = 0; i < 40; i++) { const x = P.x; update(1 / 60); recuo = Math.max(recuo, x - P.x); pisou ||= P.ground && P.y + P.h === c.y; }
      if (recuo > 0 || !pisou) saltos.push([c.x, Math.round(recuo), pisou]);
    }
    return saltos;
  }));
  assert.deepStrictEqual(r, [[], []]);
});

test('munição que cai sobre o saco de areia pode ser coletada', async () => {
  const pegou = await comJogo(() => {
    startGame(); SPAWNS = []; enemies = [];
    const c = COVERS[0];
    dropAmmo(c.x + 20);
    Object.assign(P, {x: c.x + 15, y: FL - 80, vy: 0, ground: false, invul: 99});
    for (let i = 0; i < 60; i++) update(1 / 60);
    return pick.length === 0;
  });
  assert.ok(pegou);
});
