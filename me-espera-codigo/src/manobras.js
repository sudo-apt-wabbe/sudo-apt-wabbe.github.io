// Manobras e sequência: o que conta, quanto vale, os combos, o relógio e o recorde; e o salto (rampa e quebra-molas), que é a única física de altura do jogo.
// Tudo é observado de fora, pelo estado do carro (J): jogo.js só chama antes() e depois() em volta da física, passo() depois do trânsito, camera() depois da câmera, bateu() e objeto pelos ganchos. Parado, não desenha nem mexe na tela.
import { k } from "./geo.js";
import { RAMPA, T_RAMPA, T_RUA, RUA } from "./lotes.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, dAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), $ = (s) => document.querySelector(s);
const RELOGIO = 3, TETO = 10, BASICA = [5, 9, 15];
// g: grupo da lista; n: nome (f: feminino, pro "ótima"); p: pontos por nível; l: limites de bom, ótimo e perfeito; c: como se faz
export const MAN = {
  pulo: { g: 0, n: "Pulo", l: [.2, .55, .85], c: "Tira as quatro rodas do chão, num quebra-molas ou numa rampa de obra." },
  rampa: { g: 0, n: "Impulso na rampa", l: [14, 22, 31], c: "Sobe embalado numa rampa de obra do acostamento." },
  parafuso: { g: 0, n: "Parafuso", p: [25, 32, 40], c: "No ar, segura o freio de mão e vira pra um lado até o carro dar a volta. Pousa de pé." },
  duasRodas: { g: 0, n: "Duas rodas", f: 1, p: [10, 16, 24], l: [.7, 1.5, 2.6], c: "Passa com um lado só do carro em cima da rampa e vira de leve pro lado que subiu." },
  borracha: { g: 0, n: "Borracha queimada", f: 1, l: [1, 2, 3.5], c: "Parado, segura o acelerador e o freio ao mesmo tempo." },
  derrapagem: { g: 0, n: "Derrapagem", f: 1, l: [12, 32, 65], c: "Faz a curva de lado, sem depender do freio de mão." },
  puxada: { g: 0, n: "Puxada no freio de mão", f: 1, l: [12, 32, 65], c: "Entra na curva puxando o freio de mão e segura o carro de lado." },
  cavalo: { g: 0, n: "Cavalo de pau", p: [12, 18, 26], c: "Andando pra frente, puxa o freio de mão e vira até trocar de sentido." },
  marchaRe: { g: 0, n: "Meia-volta de ré", f: 1, p: [14, 20, 28], c: "Embala de ré, vira tudo e puxa o freio de mão: o carro sai de frente." },
  raspada: { g: 0, n: "Raspada", f: 1, p: [6, 9, 14], c: "Passa a um palmo de um carro andando, sem encostar." },
  ultrapassagem: { g: 0, n: "Ultrapassagem rente", f: 1, p: [5, 8, 12], c: "Passa perto de quem vai no mesmo sentido, bem mais rápido que ele." },
  rival: { g: 0, n: "Rival pra trás", p: [8, 12, 18], c: "Numa corrida, passa um rival na pista." },
  encostada: { g: 0, n: "Encostada", f: 1, p: [4, 6, 9], c: "Toca de leve a lateral de outro carro e segue em frente." },
  vacuo: { g: 0, n: "Vácuo", l: [1.2, 2.6, 4.5], p: [4, 7, 11], c: "Cola atrás de um carro em velocidade." },
  embalada: { g: 0, n: "Pé embaixo", l: [3, 6, 10], c: "Segura 160 km/h ou mais." },
  voando: { g: 0, n: "Sem freio", p: [10, 16, 24], l: [3, 6, 10], c: "Segura 180 km/h ou mais." },
  limpa: { g: 0, n: "Estrada limpa", f: 1, p: [5, 10, 18], l: [1, 2.5, 5], c: "Anda 1, 2,5 e 5 km sem bater em nada." },
  largada: { g: 0, n: "Largada limpa", f: 1, p: [8, 12, 18], c: "Começa a corrida sem encostar em ninguém nos primeiros segundos." },
  arrancada: { g: 0, n: "Arrancada no verde", f: 1, p: [8, 8, 8], u: 1, c: "Parado no sinal, pisa assim que ficar verde." },
  borrachaPe: { g: 1, n: "Do zero ao talo", p: [25], c: "Queima borracha e chega a 160 km/h em até 30 segundos." },
  derRasp: { g: 1, n: "De lado e rente", p: [22], c: "Raspa num carro no meio de uma derrapagem." },
  derRival: { g: 1, n: "Passou de lado", p: [25], c: "Passa um rival derrapando." },
  vacBote: { g: 1, n: "Vácuo e bote", p: [16], c: "Pega o vácuo de um carro e passa por ele em seguida." },
  puloPassa: { g: 1, n: "Passou voando", p: [30], c: "Passa um carro enquanto está no ar." },
  puloObj: { g: 1, n: "Pouso na tralha", p: [18], c: "Quebra um objeto até 1 segundo depois de pousar." },
  puloDer: { g: 1, n: "Pouso de lado", p: [28], c: "Dá um pulo ótimo e já emenda uma derrapagem ótima." },
  derObj: { g: 1, n: "Varrida", f: 1, p: [16], c: "Quebra um objeto derrapando." },
  puloRasp: { g: 1, n: "Pouso rente", p: [24], c: "Raspa num carro logo depois de pousar." },
  derToque: { g: 1, n: "Lambida no muro", f: 1, p: [16], c: "Derrapando, encosta de leve num muro ou em outro carro." },
  duplaRasp: { g: 1, n: "No meio dos dois", p: [24], c: "Raspa em dois carros de uma vez, um de cada lado." },
  triRasp: { g: 2, n: "Três raspadas", f: 1, p: [16], c: "Três raspadas na mesma sequência." },
  triObj: { g: 2, n: "Três no chão", p: [14], c: "Três objetos na mesma sequência." },
  triPulo: { g: 2, n: "Três pulos", p: [18], c: "Três pulos na mesma sequência." },
  triPassa: { g: 2, n: "Três pra trás", p: [16], c: "Três ultrapassagens na mesma sequência." },
  cone: { g: 3, n: "Cone voador", c: "Derruba um cone de obra." },
  obra: { g: 3, n: "Obra embargada", f: 1, c: "Derruba um cavalete de obra." },
  lixeira: { g: 3, n: "Dia de coleta", c: "Derruba uma lixeira." },
  sacos: { g: 3, n: "Lixo espalhado", c: "Atropela os sacos de lixo da calçada." },
  orelhao: { g: 3, n: "Linha ocupada", f: 1, c: "Derruba um orelhão." },
  correio: { g: 3, n: "Carta extraviada", f: 1, c: "Derruba uma caixa de correio." },
  placa: { g: 3, n: "Sem sinalização", f: 1, c: "Derruba uma placa de trânsito." },
  gol: { g: 3, n: "Gol de placa", c: "Derruba a trave de um campinho." },
  cerca: { g: 3, n: "Porteira aberta", f: 1, c: "Atravessa uma cerca de madeira." },
  rua: { g: 3, n: "Patrimônio público", c: "Derruba hidrante, banco, pneus, caçamba ou ponto de ônibus." },
  poste: { g: 3, n: "Apagão", c: "Derruba um poste." },
  arvore: { g: 3, n: "Lenhador", c: "Derruba uma árvore fina." },
  feira: { g: 3, n: "Fim de feira", c: "Atropela caixotes ou uma banca de frutas." },
};
export const GRUPOS = ["Manobras", "Combinadas", "Repetidas", "Pelo caminho"], NIVEIS = ["", "bom", "ótimo", "perfeito"];
for (const id in MAN) { const m = MAN[id]; if (m.g === 3) { m.p = [4, 6, 9]; m.l = [0, 17, 28]; } m.p ||= BASICA; m.u = m.u || m.g === 1 || m.g === 2; }
// nome de quem guardou a sequência, conforme o total
export const FAIXAS = [[60, "Boa"], [140, "Caprichou"], [280, "Firme na estrada"], [500, "Que beleza"], [850, "Pé pesado"], [1400, "Dono da pista"], [2300, "Rei da BR"], [3800, "Fora de série"], [6000, "Lenda da BR"]];
const faixa = (v) => FAIXAS.findLast(([q]) => v >= q), OBJETO = { 0: "orelhao", 2: "lixeira", 1: "rua", 3: "sacos", 4: "rua", 6: "placa" }, porNome = { cone: "cone", cone_quebrado: "cone", cavalete_p: "obra", cavalete_m: "obra", caixa_correio: "correio", trave: "gol", cerca: "cerca", caixote: "feira", banca: "feira", cavalete_g: "obra", mureta_plastica: "obra", placa_obras: "placa", placa_100: "placa", placa_desvio: "placa", hidrante: "rua", pneus: "rua", banco: "rua", poste_luz: "poste", poste: "poste", arvore: "arvore", aviso: "placa", arame: "cerca", ponto: "rua" };
RUA.forEach(([n], i) => { if (porNome[n]) OBJETO[T_RUA + i] = porNome[n]; });
const nivel = (x, l) => x >= l[2] ? 3 : x >= l[1] ? 2 : x >= l[0] ? 1 : 0, br = (n) => Math.round(n).toLocaleString("pt-BR");

// j: o que o jogo empresta. J, mundo, corrida, carros, frota, VEI, som, efeitos, tb, guarda, avisar, limpaTitulo, auto, tremer, bater, perto (o outro está perto), turbo(n), credita(n), calmo, jogRaiz, cam
export function criarManobras(j) {
  const { J, mundo, corrida, carros, frota, som, tb } = j; let agora = 0;
  // ---------- guardado: recorde e o melhor nível de cada uma. Estragado ou ausente: começa vazio; versão mais nova: não grava por cima ----------
  const g0 = j.guarda.le("manobras", null), g = { v: 1, rec: 0, feitas: {} }, trava = !!g0 && typeof g0 === "object" && g0.v != null && g0.v !== 1; if (g0 && typeof g0 === "object" && g0.v === 1) { if (g0.rec > 0 && g0.rec < 1e9) g.rec = Math.round(g0.rec); for (const id in g0.feitas || {}) if (MAN[id] && [1, 2, 3].includes(g0.feitas[id])) g.feitas[id] = g0.feitas[id]; }
  let mudou = false; const salva = () => { if (mudou && !trava) j.guarda.poe("manobras", g); mudou = false; };

  // ---------- sequência ----------
  const S = { on: false, soma: 0, frac: 0, mult: 1, rel: 0, ids: new Map(), nomes: [], n: 0 }, Q = {}, C = {}; let segura = false, saiT = 0;
  const nomeDe = (id, n) => { const m = MAN[id]; return m.n + (m.g === 0 && n > 1 && !m.u ? n > 2 ? m.f ? " perfeita" : " perfeito" : m.f ? " ótima" : " ótimo" : ""); };
  const soma = (p) => { p *= j.perto() ? 1.5 : 1; S.soma += p; j.turbo(p); return Math.round(p); };
  // conta uma manobra. n: nível, 1 a 3. Diferente da sequência sobe o multiplicador inteiro; repetida, um quarto
  function fez(id, n = 1) {
    if (j.auto()) return; const m = MAN[id]; if (!S.on) { Object.assign(S, { on: true, soma: 0, frac: 0, mult: 1, nomes: [], n: 0 }); S.ids.clear(); } else S.frac += S.ids.has(id) ? .25 : 1;
    const era = S.mult; S.mult = tb.multiplicador = Math.min(TETO, 1 + Math.floor(S.frac)); S.ids.set(id, (S.ids.get(id) || 0) + 1); S.n++; S.rel = RELOGIO; Q[id] = agora; if (!(g.feitas[id] >= n)) { g.feitas[id] = m.u ? 3 : n; mudou = true; }
    const p = soma(m.p[Math.min(n, m.p.length) - 1]); S.nomes.push([id, nomeDe(id, n)]); if (S.nomes.length > 3) S.nomes.shift(); som.ponto(S.mult + (S.mult > era ? 2 : 0)); mostra(p, true); combina(id, n); }
  // a mesma manobra passou de nível enquanto durava: soma só a diferença
  function sobe(id, n, de) { if (!S.on) return fez(id, n); const m = MAN[id], p = soma(m.p[n - 1] - m.p[de - 1]); S.rel = RELOGIO; Q[id] = agora; if (!(g.feitas[id] >= n)) { g.feitas[id] = n; mudou = true; } const u = S.nomes.findLast((q) => q[0] === id); if (u) { S.nomes.splice(S.nomes.indexOf(u), 1); u[1] = nomeDe(id, n); S.nomes.push(u); } som.ponto(S.mult + n); mostra(p); combina(id, n, true); }
  const dura = (id, x) => { const c = C[id] || 0, n = nivel(x, MAN[id].l); if (n > c) { C[id] = n; c ? sobe(id, n, c) : fez(id, n); } return Math.max(c, n); }, zera = (id) => { C[id] = 0; };
  const ha = (id, t) => agora - (Q[id] ?? -99) < t, de3 = (o, id) => { if (++S[o] % 3 === 0) fez(id); };
  function combina(id, n, subiu) {
    const der = D.on || agora - D.fim < .5; if (id === "raspada") { if (der) fez("derRasp"); if (agora - A.pouso < 1.6) fez("puloRasp"); }
    if (id === "rival" && der) fez("derRival"); if (MAN[id].g === 3) { if (der) fez("derObj"); if (A.ar && A.t > .2 || agora - A.pouso < 1.1) fez("puloObj"); }
    if (id === "embalada" && !subiu && ha("borracha", 30)) { Q.borracha = -99; fez("borrachaPe"); } if ((id === "derrapagem" || id === "puxada") && n >= 2 && D.pulo) { D.pulo = false; fez("puloDer"); }
    if (subiu) return; const o = id === "raspada" ? "rasp" : id === "pulo" ? "pulo" : MAN[id].g === 3 ? "obj" : ""; if (o) { if (S.n === 1 || !S[o]) S[o] = 0; de3(o, { rasp: "triRasp", pulo: "triPulo", obj: "triObj" }[o]); } }
  // quem estava na frente ficou pra trás (tráfego perto ou rival)
  function passou(c) { if (agora - (c.passT ?? -99) < 12) return; c.passT = agora; if (A.ar && A.t > .12) fez("puloPassa"); if (c === V.c && agora - V.t < 5 && V.n) { V.n = 0; fez("vacBote"); } if (S.on) { S.pas = (S.pas || 0) + 1; if (S.pas % 3 === 0) fez("triPassa"); } }
  const limpa = () => { S.on = false; S.rasp = S.obj = S.pulo = S.pas = 0; tb.multiplicador = 1; };
  function guarda() { const v = Math.round(S.soma * S.mult), f = faixa(v), i = f ? FAIXAS.indexOf(f) : -1, rec = f && v > g.rec; limpa(); if (rec) { g.rec = v; mudou = true; } salva(); fim(v, f ? f[1] : "", rec ? "Seu recorde" : "", f ? "guardou" : "quieto", f ? 2300 + i * 120 : 500); if (!f) return j.credita(v); for (let q = 0; q <= Math.min(3, i >> 1); q++) som.bip([523, 659, 784, 1047][q], .34, "triangle", .07, q * .09); j.credita(v); }
  function perde(por = "Bateu") { if (!S.on) return; const v = Math.round(S.soma * S.mult); limpa(); salva(); v < 60 ? fim(v, "", "", "quieto", 300) : fim(v, por, "Sequência perdida", "perdeu", 1700); }

  // ---------- tela: só mexe no que mudou ----------
  const E = $("#seq"), eB = E.querySelector("b"), eI = E.querySelector("i"), eR = E.querySelector("hr"), eU = E.querySelector("div"), eA = E.querySelector("small"); let hrT = 0;
  function mostra(p, nova) { j.limpaTitulo(); clearTimeout(saiT); if (E.className !== "entra") E.className = "entra"; eB.textContent = br(S.soma); eI.textContent = "x" + S.mult; const [u, ...a] = [...S.nomes].reverse(); eU.textContent = `${u[1]} +${p}`; eA.textContent = a.map((q) => q[1]).join(" · "); if (nova && !j.calmo.matches) { eB.animate([{ transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" }); eU.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(.2,.8,.2,1)" }); } }
  function fim(v, a, b, cl, t) { E.className = "entra " + cl; eB.textContent = br(v); eU.textContent = a; eA.textContent = b; clearTimeout(saiT); saiT = setTimeout(() => { E.className = "sai"; saiT = 0; }, t); }

  // ---------- salto ----------
  // y: altura do chão até o pneu; pit: bico pra cima; rol: lado direito pra cima; ar: sem roda no chão; sobe: está em cima da rampa; duas: em duas rodas
  const A = { y: 0, vy: 0, pit: 0, vp: 0, rol: 0, vr: 0, ar: false, t: 0, pouso: -99, bom: 0, sobe: null, duas: null, rampa: false, cy: 0, mola: 0, vm: 0, lomb: null }, G = 15, { L, H, W } = RAMPA; let ctl = null, v0 = 0, a0 = 0, px = 0, pz = 0, perto = [], pertoT = 0, queima = 0, re = null;
  // as rampas moram na lista de objetos do pedaço do mapa; sem o modelo delas na tela não existem
  function rampas() { const r = [], kk = k(J.z); if (mundo.cenario.rua) for (const t of mundo.tiles.values()) { if (!t.obj) continue; t.rampas ||= (() => { const l = [], o = t.obj; for (let i = 0; i < o.length; i += 5) if (o[i + 3] === T_RAMPA) l.push({ x: t.X0 + o[i] / t.K, z: t.Z0 + o[i + 1] / t.K, h: o[i + 2] }); return l; })(); for (const q of t.rampas) if (Math.hypot(q.x - J.x, q.z - J.z) * kk < 70) r.push(q); } return r; }
  const local = (r, x, z) => { const kk = k(J.z), dx = (x - r.x) * kk, dz = (z - r.z) * kk, s = Math.sin(r.h), c = Math.cos(r.h); return { w: dx * s - dz * c + L / 2, u: dx * c + dz * s, s, c }; };
  // por trás e pelos lados a rampa é parede: mundo.colidir pergunta aqui
  mundo.extra = (p, raio, r) => { if (!perto.length || A.sobe || A.ar && A.y > .4) return r; for (const q of perto) { const { w, u, s, c } = local(q, p.x, p.z), a = clamp(w, L * .42, L), b = clamp(u, -W / 2, W / 2); let n = w - a, m = u - b, d = Math.hypot(n, m); if (d >= raio || r && r.d <= d) continue; if (d < .01) { d = .01; if (L - w < W / 2 - Math.abs(u)) { n = d; m = 0; } else { m = d * (Math.sign(u) || 1); n = 0; } } n /= d; m /= d; r = { d, x: n * s + m * c, z: -n * c + m * s }; } return r; };
  const decola = (vy, rampa) => { Object.assign(A, { ar: true, vy, t: 0, rampa, sobe: null, volta: 0 }); J.dr = null; };
  function antes(dt) {
    const kk = k(J.z); if (Math.hypot(J.x - px, J.z - pz) * kk > Math.abs(J.v) * dt * 3 + 6) { Object.assign(A, { y: 0, vy: 0, pit: 0, rol: 0, vr: 0, vp: 0, ar: false, sobe: null, duas: null, cy: 0, lomb: null }); re = null; perto = []; pertoT = X.a = 0; X.h = J.h; } v0 = J.v; a0 = J.ang; ctl = null; queima = 0;
    const guardaCtl = () => { ctl = { gas: J.gas, freio: J.freio, mao: J.mao, st: J.st, quer: J.quer }; }; // J.quer: volante pedido, quando a direção é a de dois eixos
    if (A.ar) { guardaCtl(); J.gas = J.freio = J.mao = J.st = 0; if (J.quer != null) J.quer = 0; } // no ar não tem tração, freio nem direção
    else if (!j.auto() && J.gas > .5 && (J.freio > .5 || J.mao > .5) && Math.abs(J.v) < 1.2) { queima = 1; guardaCtl(); J.gas = J.freio = 0; J.mao = 1; } }
  function depois(dt) {
    const kk = k(J.z); px = J.x; pz = J.z; if (ctl) { const c = ctl; if (c.quer != null) c.st += (c.quer - c.st) * (1 - Math.exp(-dt * 9)); Object.assign(J, c); if (queima) { J.desl = .6; J.rpm = Math.min(1, J.rpm + dt * 2.2); J.v = 0; } } if ((pertoT -= dt) <= 0) { pertoT = .25; perto = rampas(); }
    if (A.ar && ctl) { const bateu = Math.abs(dAng(J.ang, a0)) > .12 || J.v < v0 - 1.5; if (!bateu) { J.ang = a0; J.v = v0; } J.desl = J.fo = 0; J.der = false; J.yr = (J.yr || 0) * .9; A.t += dt; A.vy -= G * dt; A.y += A.vy * dt;
      // de leve: volante gira o carro, acelerador e freio mexem no bico. Freio de mão com volante dá a volta inteira; soltou, o carro se endireita
      J.h += clamp(ctl.st, -1, 1) * .8 * dt; const gira = A.rampa && ctl.mao > .5 && Math.abs(ctl.st) > .25, alvo = Math.atan2(A.vy, Math.max(8, Math.abs(J.v))) * .7 + (ctl.gas - ctl.freio) * .12; A.pit += (alvo - A.pit) * (1 - Math.exp(-dt * 3)); A.vr = lerp(A.vr, gira ? -Math.sign(ctl.st) * 8.6 : dAng(0, A.rol) * 5, 1 - Math.exp(-dt * (gira ? 12 : 7))); A.rol += A.vr * dt; A.volta += Math.abs(A.vr) * dt * (gira || Math.abs(A.rol) > 1.6 ? 1 : 0); if (A.y <= 0) pousa(); }
    else if (A.duas) { const d = A.duas; d.t += dt; const firme = d.t < 6 && J.st * d.s < -.12 && J.v > 7; d.o = clamp(d.o + (firme ? (.5 - d.o) * 3 : -.55) * dt, 0, .62); A.rol = d.s * -d.o; J.yr *= .8; if (d.t > .15) dura("duasRodas", d.t); if (d.o <= .05 || J.v < 4) { A.duas = null; A.vr = 0; zera("duasRodas"); A.vm = -1.2; som.batida(1.5, "leve"); } }
    else if (A.sobe) emCima();
    else { // no chão: assenta e procura onde subir
      if (A.y || A.pit || A.rol) { A.y = Math.max(0, A.y - 5 * dt); const e = Math.exp(-dt * 12); A.pit *= e; A.rol *= e; if (Math.abs(A.pit) + Math.abs(A.rol) < .002) A.pit = A.rol = 0; }
      if (J.v > 3) for (const r of perto) { const q = local(r, J.x, J.z), f = q.w + 1.35, lado = 2.05; if (f > -J.v * dt * 1.3 && f < 2.6 && Math.abs(q.u) < lado && Math.cos(J.h - r.h) > .75) { A.sobe = { r, lado: Math.abs(q.u) > .62 ? Math.sign(q.u) : 0 }; J.dr = null; emCima(); break; } }
      // quebra-molas: a física já sabe quando passou por um (J.lomb troca de lado); aqui ele só joga o carro pra cima
      const l = J.lomb, m = A.lomb; if (!A.sobe && l && m && l.e === m.e && l.l !== m.l && v0 > 12.5) { decola(Math.min(2.7, v0 * .1), false); A.pit = .03; } A.lomb = l ? { e: l.e, l: l.l } : null; }
    J.y = A.y; meiaVolta(dt); if (A.mola || A.vm) { A.vm += (-A.mola * 160 - A.vm * 13) * dt; A.mola += A.vm * dt; if (Math.abs(A.mola) < .001 && Math.abs(A.vm) < .02) A.mola = A.vm = 0; } }
  function emCima() { const { r, lado } = A.sobe, q = local(r, J.x, J.z), sub = (w) => clamp(w / L, 0, 1) * H; if (q.w < -2 || q.w > L + 1 || Math.abs(q.u) > 2.6) { A.sobe = null; return; }
    if (lado) { const o = Math.atan2(sub(q.w + .6), 1.6); A.rol = lado * -o; A.y = 0; if (q.w > L - .5) { A.sobe = null; A.duas = { s: lado, o, t: 0 }; } return; }
    const e = 1.35, a = sub(q.w + e), b = sub(q.w - e); A.y = (a + b) / 2; A.pit = Math.atan2(a - b, e * 2); if (q.w > L - .15) { const v = J.v; decola(Math.min(7, Math.max(.5, v * .215)), true); A.v = v; } }
  function pousa() { const torto = Math.abs(dAng(A.rol, 0)), forte = -A.vy, n = Math.round(A.volta / 6.283), ruim = torto > .62 || Math.abs(A.pit) > .5; A.ar = false; A.y = 0; A.rol = dAng(A.rol, 0); A.vr = 0; A.pouso = agora; A.vm = -Math.min(2.6, forte * .32); zera("pulo");
    if (ruim) { J.v *= .5; J.dr = null; A.vm = -2.6; km = X.km = 0; perde("Pousou torto"); som.pouso?.(forte); som.batida(5, "pesado"); j.tremer(.5); return; } J.v *= 1 - Math.min(.05, forte * .005); som.pouso ? som.pouso(forte) : som.batida(1 + forte * .35, "leve"); if (!j.calmo.matches) j.tremer(Math.min(.3, forte * .035)); if (n >= 1 && A.rampa) fez("parafuso", n > 1 || torto < .15 ? 3 : torto < .35 ? 2 : 1); A.bom = A.t >= MAN.pulo.l[1] ? agora : -99; }
  // de ré embalado, volante todo e freio de mão: a frente troca de lugar com a traseira e o carro segue no mesmo rumo
  function meiaVolta(dt) { if (!re) { if (!j.auto() && J.v < -4.5 && J.mao > .5 && Math.abs(J.st) > .45 && !A.ar) re = { d: -Math.sign(J.st), g: 0, a: J.ang, v: Math.abs(J.v), t: 0 }; return; }
    re.t += dt; if (Math.abs(dAng(J.ang, a0)) > .5 && re.g < .2 || Math.abs(J.v) < Math.abs(v0) - 3) { re = null; return; } const p = Math.min(Math.PI - re.g, 3.4 * dt); re.g += p; J.h += re.d * p - (J.yr || 0) * dt; J.yr = 0; J.ang = re.a; J.v = -Math.max(3.5, re.v *= Math.exp(-dt * .25)); J.desl = .5; if (re.g >= Math.PI - .001) { J.h = J.ang = re.a + Math.PI; J.v = re.v; const n = re.v > 7.4 ? 3 : re.v > 5.8 ? 2 : 1; re = null; fez("marchaRe", n); } }
  // por cima da câmera do jogo: levanta e inclina o carro; a câmera sobe junto, macia
  function camera(dt) { if (!A.y && !A.rol && !A.pit && !A.mola && A.cy < .003) return; const cj = j.jogRaiz, c = j.cam, den = J.cam !== 2, calmo = j.calmo.matches, rol = den ? clamp(dAng(A.rol, 0), -.28, .28) : A.rol, ergue = Math.abs(Math.sin(rol)) * .8 + (1 - Math.cos(rol)) * .62, y = A.y + ergue + A.mola * .5; cj.rotation.x += A.pit; cj.rotation.z += rol; cj.position.y += y; cj.updateMatrixWorld(true);
    A.cy += (A.y - A.cy) * (1 - Math.exp(-dt * (calmo ? 4 : 8))); if (den) { c.position.y += y; if (!calmo) { c.rotation.x += A.pit * .55; c.rotation.z += rol * .5; } } else c.position.y += A.cy * .8; }

  // ---------- o que está acontecendo ----------
  // derrapagem: ângulo entre pra onde o carro aponta e pra onde vai, em metros de lado
  const D = { on: false, m: 0, t: 0, mao: 0, fim: -99, id: "", solto: 0, pulo: false }, V = { c: null, t: -99, n: 0 }, X = { a: 0, t: 0, v: 0, mao: false, calma: 0, h: 0 }; let vel = 0, vel2 = 0, km = 0, ult = [], pes = -99, contato = -99, larg = false, rasps = [];
  function deLado(dt) { const a = Math.abs(dAng(J.h, J.ang)), vale = a > .17 && a < 1.9 && J.v > 7 && !A.ar && !re && !J.gira;
    if (vale) { if (!D.on) Object.assign(D, { on: true, m: 0, t: 0, mao: 0, id: "", pulo: agora - A.bom < 1.6 && A.bom > 0 }); D.solto = 0; D.t += dt; D.m += J.v * dt; if (J.mao > .5) D.mao += dt; if (!D.id && D.m >= MAN.puxada.l[0]) D.id = (J.dr && typeof J.dr.mao === "boolean" ? J.dr.mao : D.mao > D.t * .5) ? "puxada" : "derrapagem"; if (D.id) dura(D.id, D.m); if (S.on) segura = true; }
    else if (D.on && (D.solto += dt) > .35) { D.on = false; D.fim = agora; zera("puxada"); zera("derrapagem"); }
    if (D.on && J.raspa > .15 && !(agora - X.muro < 8) && agora - pes > .4) { X.muro = agora; fez("derToque"); }
    // cavalo de pau: meia-volta pra frente com freio de mão
    const dh = dAng(J.h, X.h); X.h = J.h; if (A.ar || re || J.v < -1 || J.gira || J.roda && !X.mao) X.a = 0; else if (Math.abs(dh) > .5 * dt && (J.mao > .5 || a > .17)) { if (Math.sign(dh) !== Math.sign(X.a)) Object.assign(X, { a: 0, t: 0, v: J.v, mao: false }); X.a += dh; X.t += dt; X.mao ||= J.mao > .5; X.calma = 0; if (Math.abs(X.a) > 2.75 && X.mao && X.v > 8 && X.t < 4 && (!J.roda || J.mao > .5)) { if (J.roda) { J.roda = null; J.perda = J.yr = 0; J.ang = J.h; J.v *= -.35; J.gp = 5; } /* rodando com o freio de mão puxado, o carro fica no meio da volta e desce de ré */ fez("cavalo", X.t < 1.9 ? 3 : X.t < 2.5 ? 2 : 1); X.a = 0; X.v = 0; } } else if ((X.calma += dt) > .3) X.a = 0; }
  function passo(dt) {
    agora += dt; if (j.auto()) { if (S.on) guarda(); return; } segura = queima > 0 && S.on || A.ar && S.on; const v = Math.max(0, J.v), eu = j.VEI[J.vei];
    if (queima) dura("borracha", X.q = (X.q || 0) + dt); else if (X.q) { X.q = 0; zera("borracha"); }
    if (A.ar) { if (A.rampa && A.v) { const n = nivel(A.v, MAN.rampa.l); A.v = 0; if (n) fez("rampa", n); } dura("pulo", A.t); } if (A.duas && S.on) segura = true; deLado(dt);
    vel = v >= 44.4 ? vel + dt : Math.max(0, vel - dt * 4); vel2 = v >= 50 ? vel2 + dt : Math.max(0, vel2 - dt * 4); if (v >= 44.4) dura("embalada", vel); else if (!vel) zera("embalada"); if (v >= 50) dura("voando", vel2); else if (!vel2) zera("voando");
    tb.km += v * dt / 1000; km += v * dt / 1000; if (km >= MAN.limpa.l[0]) { const n = nivel(km, MAN.limpa.l); if (n > (X.km || 0)) { X.km = n; fez("limpa", n); if (n === 3) km = X.km = 0; } }
    const nq = mundo.quebra.novos; if (nq) { for (const n of nq) if (porNome[n]) fez(porNome[n], nivel(v, [0, 17, 28])); nq.length = 0; }
    for (const o of mundo.cenario.voando) if (!o.man && o.t < .2) { o.man = true; if (OBJETO[o.s.t]) fez(OBJETO[o.s.t], nivel(v, [0, 17, 28])); }
    if (corrida.on && corrida.n < 2) { if (corrida.cont > 0) { larg = true; X.larg = agora; } else if (larg && corrida.t >= 6) { larg = false; if (contato < X.larg) fez("largada", corrida.pos === 1 ? 3 : v > 25 ? 2 : 1); } } else larg = false;
    // em volta: raspada, ultrapassagem, encostada, rival, vácuo
    let vac = null; for (const c of corrida.riv.length ? carros.concat(corrida.riv) : carros) { if (c.dist > 40) { c.rasp = null; continue; } const T = frota.t[c.tipo], lim = T.L / 2 + 2.2, cos = Math.cos(c.h - J.h), folga = Math.abs(c.dl) - (T.W + eu.larg) / 2, riv = c.fator != null, igual = cos > .7;
      // encostou de lado e ninguém bateu forte nos instantes seguintes
      if (folga < -.02 && folga > -.7 && Math.abs(c.df) < lim && Math.abs(cos) > .7 && !A.ar) { contato = agora; if (v > 8 && !c.enc && !(agora - c.encT < 12)) c.enc = agora; } if (c.enc && agora - c.enc > .2) { if (pes < c.enc - .4) { c.encT = agora; fez("encostada", v > 36 ? 3 : v > 24 ? 2 : 1); if (D.on || agora - D.fim < .5) fez("derToque"); } c.enc = 0; }
      if (riv && c.antes > 0 && c.df <= 0 && Math.abs(c.dl) < 12 && v > c.v && v > 8 && corrida.cont <= 0 && !(agora - c.rivT < 8)) { c.rivT = agora; const d = v - c.v; fez("rival", d > 10 ? 3 : d > 5 ? 2 : 1); passou(c); } c.antes = c.df; if (c.bat > 0) { c.rasp = null; continue; }
      if (c.df > lim) c.rasp = 9; else if (c.df >= -lim) { if (c.rasp != null) c.rasp = Math.min(c.rasp, folga); } else if (c.rasp != null) { const f = c.rasp, d = v - c.v * cos; c.rasp = null; if (igual && !riv && A.ar && !(f > -.05 && f < 1.3) && f < 6 && d > 3) passou(c); if (f > -.05 && f < 1.3 && v > 10 && c.v > 2 && Math.abs(cos) > .7 && d > 4 && !(c.raspT > agora)) { c.raspT = agora + 20; corrida.conta("raspadas"); j.efeitos.estalo(J, Math.sign(c.dl), 0xffb400);
        if (f < .7 || cos < 0) { const s = Math.sign(c.dl); rasps = rasps.filter((r) => agora - r[0] < .9); fez("raspada", Math.min(3, (f < .22 ? 3 : f < .45 ? 2 : 1) + (cos < 0 ? 1 : 0))); if (rasps.some((r) => r[1] !== s)) { rasps = []; fez("duplaRasp"); } else rasps.push([agora, s]); } else fez("ultrapassagem", d > 18 ? 3 : d > 10 ? 2 : 1); if (igual && !riv) passou(c); }
        else if (igual && c === V.c && V.n && agora - V.t < 5 && f < 3) passou(c); }
      const e = c.df - lim; if (e > 4 && e < 18 && Math.abs(c.dl) < 1.3 && cos > .9 && v > 16 && c.v > 10) vac = c; }
    // vácuo: carrega em 2,5 s colado a menos de 10 m, 5 s mais longe; sair pro lado carregado dá o embalo
    if (vac) { if (vac !== J.vacC) { zera("vacuo"); X.vac = 0; } J.vac = Math.min(5, (vac === J.vacC ? J.vac || 0 : 0) + dt * (vac.df - frota.t[vac.tipo].L / 2 - 2.2 < 10 ? 2 : 1)); J.vacC = vac; J.vacS = 0; X.vac += dt; if (!(vac.vacT > agora)) { V.n = Math.max(V.c === vac ? V.n : 0, dura("vacuo", X.vac)); V.c = vac; V.t = agora; if (X.vac > 5) vac.vacT = agora + 25; } }
    else if (J.vac > 0) { const c = J.vacC, T = frota.t[c.tipo], sai = J.vac >= 5 && c.df > 0 && c.dist < 30 && !(c.bat > 0) && (J.vacS += dt) < 1.5; if (sai && Math.abs(c.dl) > (T.W + eu.larg) / 2 - .1) { J.vacT = 4; J.vac = 0; j.avisar("Embalo do vácuo", "bom"); } else if (!sai) J.vac = Math.max(0, J.vac - dt * 3); } tb.vacuo = !!vac;
    if (S.on) { S.rel = segura ? RELOGIO : S.rel - dt; if (S.rel <= 0) guarda(); else if (Math.abs(S.rel - hrT) > .02) { hrT = S.rel; eR.style.transform = `scaleX(${(S.rel / RELOGIO).toFixed(3)})`; } } }
  // toque leve não tira nada; batida forte leva o que não foi guardado
  function bateu(f, pesado) { contato = agora; if (!pesado) return; km = X.km = 0; pes = agora; re = null; if (f > 6) perde(); }
  addEventListener("pagehide", salva);

  // ---------- lista ----------
  // vai na tela Manobras do menu e na seção de mesmo nome da pausa. Cada linha recebe o foco, pra seta e controle rolarem
  function lista(raiz = $("#pManobras")) { if (!raiz) return; const el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }, ids = Object.keys(MAN), n = ids.filter((id) => g.feitas[id]).length, f = faixa(g.rec); let q = raiz.querySelector(".mn"); if (!q) { q = el("div", null, "mn"); const v = raiz.querySelector(".volta"); v ? v.before(q) : raiz.append(q); }
    q.replaceChildren(el("p", `${n} de ${ids.length} feitas. ` + (g.rec ? `Seu recorde: ${br(g.rec)}${f ? " (" + f[1] + ")" : ""}` : "Nenhum recorde ainda"), "resumo"), el("p", "Emenda uma na outra em até 3 segundos. Manobra diferente sobe o multiplicador, até x10. Batida forte perde o que não foi guardado."), ...GRUPOS.flatMap((t, i) => { const l = ids.filter((id) => MAN[id].g === i), o = el("ul"), h = el("h3", t); h.append(el("small", `${l.filter((id) => g.feitas[id]).length} de ${l.length}`)); o.append(...l.map((id) => { const m = MAN[id], v = g.feitas[id] || 0, li = el("li", null, v ? "tem" : ""), p = el("p", m.n), s = el("span"); li.tabIndex = 0; p.append(el("small", m.c)); s.setAttribute("role", "img"); s.setAttribute("aria-label", !v ? "Falta fazer" : m.u ? "Feita" : "Feita, nível " + NIVEIS[v]); for (let k = 1; k <= (m.u ? 1 : 3); k++) s.append(el("i", null, v >= k ? "on" : "")); li.append(p, s); return li; })); return [h, o]; })); }
  return { antes, depois, camera, passo, bateu, perde, fez, guardar: () => { if (S.on) guarda(); salva(); }, lista, ocupado: () => S.on || !!saiT, S, A, D, X, g, rampas: () => perto, get queima() { return queima; } };
}
