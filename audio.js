// Áudio do jogo: tudo sintetizado com WebAudio (sem arquivos).
// Qualquer falha vira silêncio; nada aqui pode derrubar o jogo.
const AUDIO = (() => {
  'use strict';

  const CHAVE = 'pz_mudo';
  const VOL_MUSICA = 0.12;
  const VOL_SFX = 1.4;
  const ANTECEDENCIA = 0.12;   // quanto agendar à frente (s)
  const INTERVALO = 25;        // período do agendador (ms)
  const MAX_VOZES = 14;        // efeitos comuns simultâneos
  const MAX_PRIORITARIAS = 22; // reserva para efeitos importantes

  let ctx = null, falhou = false;
  let saida, busSfx, ruido, pulso;
  let pausado = false;
  let mudo = false;
  try { mudo = localStorage.getItem(CHAVE) === '1'; } catch (e) { /* storage bloqueado */ }

  let querida = null; // música pedida (mesmo antes do unlock)
  let atual = null;   // música tocando
  let timer = null;
  let vozes = 0;
  const ultimo = {};  // instante do último disparo de cada efeito

  const semErro = p => { if (p && p.catch) p.catch(() => {}); };

  // ---------- grafo ----------
  function montar() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) { falhou = true; return; }
    const c = new C();

    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 12;
    comp.attack.value = 0.002;
    comp.release.value = 0.18;

    const ajuste = c.createGain(); // compensa o ganho automático do compressor
    ajuste.gain.value = 1;

    // Limitador final: linear até 0,8 e nunca passa de 0,98
    const lim = c.createWaveShaper();
    const curva = new Float32Array(2049);
    for (let i = 0; i < curva.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      const y = a < 0.8 ? a : 0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18);
      curva[i] = x < 0 ? -y : y;
    }
    lim.curve = curva;

    saida = c.createGain(); // mudo
    saida.gain.value = mudo ? 0 : 1;
    busSfx = c.createGain();
    busSfx.gain.value = VOL_SFX;

    busSfx.connect(comp);
    comp.connect(ajuste);
    ajuste.connect(lim);
    lim.connect(saida);
    saida.connect(c.destination);
    busSfx.entrada = comp;

    // um único buffer de ruído reaproveitado
    ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // onda pulso 25% (timbre chiptune)
    const re = new Float32Array(32), im = new Float32Array(32);
    for (let n = 1; n < 32; n++) {
      re[n] = Math.sin(2 * Math.PI * n * 0.25) / n;
      im[n] = (1 - Math.cos(2 * Math.PI * n * 0.25)) / n;
    }
    pulso = c.createPeriodicWave(re, im);
    ctx = c;
  }

  // ---------- primitivas ----------
  function envelope(g, t, dur, vol, ataque) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  }

  function ligar(fonte, meio, g, voz) {
    if (voz) voz.restam++;
    fonte.onended = () => {
      fonte.disconnect();
      if (meio) meio.disconnect();
      g.disconnect();
      if (voz && --voz.restam === 0) vozes--;
    };
  }

  // oscilador com varredura de altura f0 -> f1
  function tom(destino, voz, t, dur, vol, tipo, f0, f1, ataque) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (tipo === 'pulso') o.setPeriodicWave(pulso); else o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    envelope(g, t, dur, vol, ataque || 0.003);
    o.connect(g);
    g.connect(destino);
    ligar(o, null, g, voz);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // ruído filtrado com varredura de corte
  function chiado(destino, voz, t, dur, vol, filtro, f0, f1, q) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruido;
    s.loop = true;
    f.type = filtro;
    f.Q.value = q || 0.8;
    f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    envelope(g, t, dur, vol, 0.002);
    s.connect(f);
    f.connect(g);
    g.connect(destino);
    ligar(s, f, g, voz);
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur + 0.02);
  }

  // ---------- efeitos ----------
  // [intervalo mínimo (s), prioritário, receita(tom, ruído)]
  const EFEITOS = {
    revolver: [0.07, false, (T, R) => {
      R(0, 0.18, 0.7, 'lowpass', 6000, 500);
      T(0, 0.12, 0.45, 'square', 240, 55);
    }],
    fuzil: [0.06, false, (T, R) => {
      R(0, 0.1, 0.6, 'bandpass', 2600, 900, 0.7);
      T(0, 0.08, 0.35, 'sawtooth', 420, 90);
    }],
    espingarda: [0.12, false, (T, R) => {
      R(0, 0.38, 0.9, 'lowpass', 3200, 180);
      R(0, 0.06, 0.5, 'highpass', 2500);
      T(0, 0.24, 0.6, 'triangle', 140, 38);
    }],
    metralhadora: [0.05, false, (T, R) => {
      R(0, 0.055, 0.28, 'highpass', 1400, 900);
      T(0, 0.045, 0.14, 'square', 190, 80);
    }],
    // tom puro descendente ("piu"), sem ruído: não confunde com os tiros do jogador
    tiro_inimigo: [0.07, false, (T) => {
      T(0, 0.16, 0.3, 'pulso', 1500, 320);
      T(0.03, 0.12, 0.18, 'sine', 1900, 500);
    }],
    impacto: [0.05, false, (T, R) => {
      R(0, 0.07, 0.45, 'bandpass', 1100, 500, 1.5);
      T(0, 0.07, 0.3, 'triangle', 220, 90);
    }],
    explosao: [0.09, true, (T, R) => {
      R(0, 0.65, 0.85, 'lowpass', 2200, 90);
      T(0, 0.45, 0.6, 'sine', 120, 34);
    }],
    explosao_grande: [0.25, true, (T, R) => {
      R(0, 1.5, 0.95, 'lowpass', 2800, 50);
      T(0, 1.0, 0.75, 'sine', 90, 26);
      R(0.18, 0.8, 0.6, 'lowpass', 1400, 80);
      T(0.18, 0.4, 0.3, 'square', 70, 30);
    }],
    pulo: [0.1, false, (T) => {
      T(0, 0.14, 0.25, 'square', 210, 560);
    }],
    dano: [0.2, true, (T, R) => {
      T(0, 0.28, 0.45, 'sawtooth', 380, 85);
      T(0, 0.28, 0.25, 'square', 360, 80);
      R(0, 0.12, 0.35, 'bandpass', 800, 300);
    }],
    morte: [0.8, true, (T, R) => {
      [523, 415, 330, 247, 165].forEach((f, i) =>
        T(i * 0.13, i === 4 ? 0.5 : 0.14, 0.35, 'pulso', f, f * 0.92));
      R(0.5, 0.5, 0.4, 'lowpass', 900, 80);
    }],
    bau: [0.3, true, (T, R) => {
      R(0, 0.14, 0.4, 'bandpass', 500, 1400, 5); // rangido
      [392, 523, 698].forEach((f, i) => T(0.12 + i * 0.07, 0.2, 0.28, 'square', f));
    }],
    item: [0.08, true, (T) => {
      T(0, 0.08, 0.28, 'square', 988);
      T(0.065, 0.16, 0.28, 'square', 1319);
    }],
    vazio: [0.12, false, (T, R) => { // clique seco
      R(0, 0.022, 0.45, 'highpass', 3000);
      T(0, 0.03, 0.2, 'triangle', 700, 400);
      R(0.06, 0.018, 0.3, 'highpass', 4000);
    }],
    cura: [0.25, true, (T) => {
      [440, 554, 659, 880].forEach((f, i) => {
        T(i * 0.075, 0.24, 0.32, 'triangle', f, f * 1.01, 0.02);
        T(i * 0.075, 0.18, 0.1, 'sine', f * 2, f * 2, 0.02);
      });
    }],
    fase: [1.0, true, (T, R) => { // fanfarra de fase concluída
      [[0, 392, 0.12], [0.14, 392, 0.1], [0.26, 523, 0.18], [0.46, 494, 0.12],
       [0.6, 587, 0.18], [0.8, 784, 0.6]].forEach(([t, f, d]) => {
        T(t, d, 0.3, 'square', f);
        T(t, d, 0.25, 'triangle', f / 2);
      });
      R(0.8, 0.5, 0.2, 'highpass', 5000);
    }]
  };

  // reforço dos efeitos curtos, para não sumirem sob a música
  const REFORCO = { impacto: 1.5, fuzil: 1.4, pulo: 1.2 };

  // ---------- músicas (composições próprias, 16 compassos, passo = semicolcheia) ----------
  // lead: "NOTA.duração" em passos ("-" = pausa); cada compasso soma 16.
  // baixo: 0 = fundamental, 8 = oitava, 5 = quinta, 1 = meio tom acima, t = trítono.
  // bateria: b = bumbo, c = caixa, h = chimbal, x = bumbo+chimbal, t = tambor.
  const MUSICAS = {
    fase1: {
      bpm: 136, timbre: 'square', vol: 0.2,
      lead: [
        'D4.3 A4.1 A4.2 G4.2 F4.3 E4.1 D4.4', 'F4.2 G4.2 A4.6 -.2 C5.2 A4.2',
        'G4.3 E4.1 C4.2 E4.2 G4.4 A4.2 G4.2', 'B4.6 A4.2 G4.4 -.4',
        'D5.3 C5.1 A4.2 D5.2 E5.4 D5.4', 'C5.2 A4.2 F4.4 A4.3 C5.1 F5.4',
        'E5.2 D5.2 B4.2 G4.2 B4.4 D5.4', 'C#5.6 E5.2 A4.4 -.4',
        'F5.4 D5.2 A#4.2 D5.4 F5.4', 'E5.4 C5.2 G4.2 C5.4 E5.4',
        'D5.2 -.2 D5.2 E5.2 F5.2 E5.2 D5.2 A4.2', 'D5.8 -.4 A4.2 C5.2',
        'A#4.3 G4.1 A#4.2 D5.2 G5.6 F5.2', 'F5.3 D5.1 A#4.4 D5.4 F5.4',
        'E5.4 D5.4 E5.4 A5.4', 'A5.2 G5.2 E5.2 C#5.2 A4.4 -.4'
      ],
      raizes: 'D2 D2 C2 G2 D2 F2 G2 A2 A#1 C2 D2 D2 G1 A#1 A1 A1'.split(' '),
      baixo: ['0.0.8.0.0.0.5.8.'],
      bateria: ['x.h.c.hhx.x.c.h.', 'x.h.c.h.x.hbc.hh', 'x.h.c.hhx.x.c.h.', 'x.h.c.h.x.c.cccc']
    },
    fase2: {
      bpm: 118, timbre: 'pulso', vol: 0.22,
      lead: [
        'E3.6 F3.2 E3.4 -.4', 'B3.6 C4.2 B3.4 G3.4',
        'F3.6 A3.2 C4.6 B3.2', 'E3.12 -.4',
        'E4.4 D4.2 C4.2 B3.6 -.2', 'G3.2 A3.2 B3.4 F4.6 E4.2',
        'D4.4 A3.4 F3.4 A3.4', 'B3.8 D#4.4 F#4.4',
        'G4.6 F#4.2 E4.8', 'F4.6 E4.2 C4.8',
        'E4.3 E4.1 -.4 E4.2 F4.2 E4.4', 'D4.4 C4.4 B3.8',
        'C4.4 E4.4 G4.6 A4.2', 'A4.4 F4.4 D4.6 -.2',
        'F4.4 E4.4 D#4.4 F#4.4', 'E4.10 -.2 B3.2 F3.2'
      ],
      raizes: 'E2 E2 F2 E2 C2 D2 D2 B1 E2 F2 E2 E2 C2 D2 B1 E2'.split(' '),
      baixo: ['0..0..0.0..0.1..', '0..0..0.0..0.t..'],
      bateria: ['b..h..t.c..h..t.', 'b..h..h.c.bh..h.', 'b..h..t.c..h..t.', 'b..h..t.c.t.ttcc']
    },
    chefe: {
      bpm: 168, timbre: 'square', vol: 0.19,
      lead: [
        'F#4.2 -.2 F#4.2 G4.2 F#4.2 -.2 C5.4', 'F#4.2 -.2 F#4.2 G4.2 A4.4 G4.4',
        'F#4.2 -.2 F#4.2 G4.2 F#4.2 -.2 C5.2 C#5.2', 'D5.4 C#5.4 C5.4 G4.4',
        'C#5.3 C#5.1 A4.2 F#4.2 C#5.4 D5.4', 'C#5.2 B4.2 A4.2 G#4.2 F#4.8',
        'D5.3 D5.1 B4.2 G4.2 D5.4 F5.4', 'E5.4 D5.4 C#5.8',
        'F#5.2 F5.2 E5.2 D#5.2 D5.4 -.4', 'D5.2 C#5.2 C5.2 B4.2 A#4.4 -.4',
        'F#4.1 A4.1 C5.1 D#5.1 F#5.4 F#4.1 A4.1 C5.1 D#5.1 F#5.4',
        'G4.1 A#4.1 C#5.1 E5.1 G5.4 G4.1 A#4.1 C#5.1 E5.1 G5.4',
        'F#5.6 C#5.2 D5.6 C#5.2', 'B4.6 F#4.2 G4.8',
        'C#5.2 C#5.2 D5.2 D5.2 D#5.2 D#5.2 E5.2 E5.2', 'F5.8 C5.4 C#5.4'
      ],
      raizes: 'F#2 F#2 F#2 G2 F#2 F#2 G2 G#2 F#2 F2 F#2 G2 F#2 E2 C#2 C#2'.split(' '),
      baixo: ['00800080008010t0', '008000800080t010'],
      bateria: ['x.h.c.h.x.x.c.h.', 'x.h.c.hbx.x.c.hh', 'x.h.c.h.x.x.c.h.', 'x.x.c.x.x.c.cccc']
    }
  };

  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(nota) {
    const m = /^([A-G])(#?)(\d)$/.exec(nota);
    const midi = 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // pré-calcula o lead por passo: [frequência, duração]
  for (const m of Object.values(MUSICAS)) {
    m.passos = m.lead.length * 16;
    m.notas = [];
    m.lead.forEach((compasso, i) => {
      let p = i * 16;
      for (const tok of compasso.split(' ')) {
        const [n, d] = tok.split('.');
        if (n !== '-') m.notas[p] = [freq(n), +d];
        p += +d;
      }
    });
    m.graves = m.raizes.map(freq);
  }

  function tocarPasso(s, t) {
    const m = s.def, p = s.passo % m.passos, c = p >> 4, i = p & 15, d = s.dur;
    const nota = m.notas[p];
    if (nota) tom(s.bus, null, t, nota[1] * d * 0.95, m.vol, m.timbre, nota[0], nota[0], 0.008);

    const b = m.baixo[c % m.baixo.length][i];
    if (b !== '.') {
      const semi = { 0: 0, 1: 1, 5: 7, 8: 12, t: 6 }[b];
      const f = m.graves[c] * Math.pow(2, semi / 12);
      tom(s.bus, null, t, d * 1.4, 0.34, 'triangle', f, f);
    }

    const h = m.bateria[c % m.bateria.length][i];
    if (h === 'b' || h === 'x') tom(s.bus, null, t, 0.11, 0.55, 'sine', 140, 42);
    if (h === 'h' || h === 'x') chiado(s.bus, null, t, 0.035, 0.1, 'highpass', 7000);
    if (h === 'c') {
      chiado(s.bus, null, t, 0.11, 0.28, 'bandpass', 1900, 1200, 0.7);
      tom(s.bus, null, t, 0.06, 0.12, 'triangle', 220, 140);
    }
    if (h === 't') tom(s.bus, null, t, 0.16, 0.34, 'triangle', 130, 70);
  }

  // ---------- agendador ----------
  function agendar() {
    try {
      if (!atual || pausado) return;
      const s = atual, agora = ctx.currentTime;
      // atrasou (aba suspensa/timer lento): pula o acumulado em vez de tocar tudo junto
      if (s.prox < agora) {
        const perdidos = Math.ceil((agora - s.prox) / s.dur);
        s.passo += perdidos;
        s.prox += perdidos * s.dur;
      }
      while (s.prox < agora + ANTECEDENCIA) {
        if (!mudo) tocarPasso(s, s.prox);
        s.passo++;
        s.prox += s.dur;
      }
    } catch (e) { /* silêncio */ }
  }

  function parar() {
    if (timer !== null) { clearInterval(timer); timer = null; }
    if (!atual) return;
    const bus = atual.bus, t = ctx.currentTime;
    atual = null;
    bus.gain.setValueAtTime(bus.gain.value, t);
    bus.gain.linearRampToValueAtTime(0, t + 0.08);
    setTimeout(() => bus.disconnect(), 600);
  }

  function iniciar() {
    if (!ctx) return;
    parar();
    if (!querida) return;
    const def = MUSICAS[querida];
    const bus = ctx.createGain();
    bus.gain.value = VOL_MUSICA;
    bus.connect(busSfx.entrada); // passa pelo limitador, fora do volume dos efeitos
    atual = { def, bus, passo: 0, dur: 60 / def.bpm / 4, prox: ctx.currentTime + 0.05 };
    timer = setInterval(agendar, INTERVALO);
    agendar();
  }

  const tem = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);

  // ---------- API pública ----------
  return {
    unlock() {
      try {
        if (falhou) return;
        const novo = !ctx;
        if (novo) montar();
        if (!ctx) return;
        if (pausado) semErro(ctx.suspend());
        else if (ctx.state !== 'running') semErro(ctx.resume());
        if (novo) iniciar();
      } catch (e) { falhou = true; ctx = null; }
    },

    sfx(nome) {
      try {
        if (!ctx || mudo || pausado || !tem(EFEITOS, nome)) return;
        const [intervalo, prioritario, receita] = EFEITOS[nome];
        const t = ctx.currentTime;
        if (tem(ultimo, nome) && t - ultimo[nome] < intervalo) return;
        if (vozes >= (prioritario ? MAX_PRIORITARIAS : MAX_VOZES)) return;
        ultimo[nome] = t;
        const voz = { restam: 0 };
        vozes++;
        const k = REFORCO[nome] || 1;
        receita(
          (dt, dur, vol, tipo, f0, f1, at) => tom(busSfx, voz, t + dt, dur, vol * k, tipo, f0, f1, at),
          (dt, dur, vol, filtro, f0, f1, q) => chiado(busSfx, voz, t + dt, dur, vol * k, filtro, f0, f1, q)
        );
      } catch (e) { /* silêncio */ }
    },

    music(nome) {
      try {
        const n = nome == null ? null : nome;
        if (n !== null && !tem(MUSICAS, n)) return;
        if (n === querida) return;
        querida = n;
        iniciar();
      } catch (e) { /* silêncio */ }
    },

    pause(on) {
      try {
        pausado = !!on;
        if (ctx) semErro(pausado ? ctx.suspend() : ctx.resume());
      } catch (e) { /* silêncio */ }
    },

    toggle() {
      mudo = !mudo;
      try { localStorage.setItem(CHAVE, mudo ? '1' : '0'); } catch (e) { /* sem persistência */ }
      try { if (ctx) saida.gain.setValueAtTime(mudo ? 0 : 1, ctx.currentTime); } catch (e) { /* silêncio */ }
      return mudo;
    },

    get muted() { return mudo; }
  };
})();
