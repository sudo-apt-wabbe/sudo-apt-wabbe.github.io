// Opções de gráfico que mudam na hora. As linhas da tela saem de pausa.js; aqui fica o que cada uma faz no jogo, o perfil (Leve, Médio, Alto) e a remontagem no mesmo lugar.
// Tudo é multiplicador ou liga e desliga por cima do que o jogo já calcula: com a opção no valor de fábrica nada aqui toca na imagem.
import * as THREE from "three";
import { uNev } from "./bruma.js";

const $ = (s) => document.querySelector(s), NIVEIS = ["leve", "media", "alta"], NOMES = ["Leve", "Médio", "Alto", "Automático", "Do meu jeito"], NEV = uNev.value;
// valor de fábrica de cada item do perfil. Em cfg só entra o que a pessoa mudou; sombra depende do nível
const FABRICA = { nitidez: "auto", sombra: null, visao: "1", grama: "1", transito: "1", brilho: "1", cantos: true, reflexo: true, raios: true, neblina: "1", ...(matchMedia("(prefers-reduced-motion:reduce)").matches ? { desfoque: "normal", lente: "0" } : { desfoque: "forte", lente: "1" }), sep: true }, SO_AQUI = ["nitidez", "sombra", "visao", "grama", "transito", "quadros", "fps", "brilho", "neblina", "desfoque", "lente", "sep", "volM", "volE"], PESAM = [...Object.keys(FABRICA), "cor"];
const sempre = (toque) => toque ? "leve" : "alta";
// antes de o jogo escolher o nível: quem nunca mexeu fica no automático; quem já tinha escolhido continua com a escolha
export function prepara(cfg, salvo, toque) { cfg.auto ??= !salvo; if (cfg.desfoque === false) cfg.desfoque = "desligado"; else if (cfg.desfoque === true) delete cfg.desfoque; /* era liga/desliga */ cfg.camera ??= "suave"; cfg.assistDrift ??= "media"; if (cfg.auto) cfg.qual = NIVEIS.includes(cfg.autoQ) ? cfg.autoQ : sempre(toque); if (!NIVEIS.includes(cfg.qual)) cfg.qual = sempre(toque); }
// o seletor de perfil em pausa.js fala com o jogo por aqui
export const perfil = { nomes: NOMES, le: () => 0, texto: () => "", frase: () => "", aplica() { } };

// j: cfg, guarda, som, toque, R, sol, cena, neblina, mundo, J, cantos, borrao, bloom, U e funções: carros, corrida, outro, jogando, auto, piloto, escala, salvar, desenhar, partir, pausa, pronto
export function criarGrafico(j) {
  const { cfg, guarda, R, sol, cena, mundo, J, cantos, borrao, bloom } = j, nivel = cfg.qual, leve = nivel === "leve", fab = (c) => c === "sombra" ? nivel === "alta" ? "alta" : "normal" : FABRICA[c] ?? (c === "quadros" ? "0" : c === "fps" ? false : /^vol/.test(c) ? "10" : cfg[c]), le = (c) => cfg[c] ?? fab(c), num = (c) => +le(c) || 0, grava = () => guarda.poe("cfg", cfg);
  const max = () => Math.min(devicePixelRatio, leve ? 1.25 : 1.6), neb0 = cena.fog.density, G = { trafego: 1 }; let fv = 1, fb = 1, fn = 1, semSombra = false, nevU = NaN, previa = "", mol = null;

  // ---------- o que cada item faz ----------
  const { visiveis, longe } = mundo, agora = () => { mundo.visiveis(J, leve ? 420 : 800); mundo.longe(J); };
  mundo.visiveis = (P, d = leve ? 420 : 800) => visiveis.call(mundo, P, d * fv);
  mundo.longe = (P) => { for (const t of mundo.tiles.values()) if (t.ped && (t.vis || 1) !== fv) { for (const p of t.ped) p[1] *= fv / (t.vis || 1); t.vis = fv; } longe.call(mundo, P); };
  const arv = mundo.arvores, capA = arv.capA, FAZ = {
    nitidez() { const v = num("nitidez"); j.escala(max() * (v ? v / 100 : 1)); },
    sombra() {
      const v = le("sombra"), n = (leve ? 1024 : 2048) * (v === "alta" ? 2 : 1), s = sol.shadow; semSombra = v === "desligada"; if (!semSombra) s.autoUpdate = true; if (semSombra || s.mapSize.x === n) return;
      s.mapSize.setScalar(n); if (s.map) { s.map.setSize(n, n); if (s.map.depthTexture) { s.map.depthTexture.dispose(); s.map.depthTexture.image.width = s.map.depthTexture.image.height = n; s.map.depthTexture.needsUpdate = true; } }
    },
    visao() { fv = num("visao"); agora(); },
    // cada quadrado perde as últimas lâminas da lista, que são as que só nascem no mato cheio: o ralo continua igual
    grama() { const f = num("grama"); for (const m of mundo.grama.me) { const n = m.geometry.index.count; m.geometry.setDrawRange(0, f === 1 ? Infinity : Math.floor(n * f / 9) * 9); } arv.capA = Math.round(capA * (.25 + .75 * f)); arv.x = 1e12; },
    transito() { G.trafego = num("transito"); const l = j.carros(), n = j.teto() * G.trafego; if (!j.corrida().on && l.length > n) { l.sort((a, b) => a.dist - b.dist); l.length = Math.ceil(n); } },
    brilho() { fb = num("brilho"); if (bloom) bloom.enabled = fb > 0; },
    neblina() { fn = num("neblina"); cena.fog.density = j.neblina.value = neb0 * fn; nevU = NaN; },
    cantos() { if (cantos) cantos.q.visible = cfg.cantos; },
    // a orelha não é linear: ao quadrado, cada passo da barra parece igual. Som antigo não tem as duas funções
    volM() { j.som.volumeMotor?.((num("volM") / 10) ** 2); }, volE() { j.som.volumeEfeitos?.((num("volE") / 10) ** 2); },
    fps() { let e = $("#fps"); if (!e && cfg.fps) { e = document.createElement("div"); e.id = "fps"; document.body.append(e); } if (e) e.hidden = !cfg.fps; },
  }, faz = (c) => FAZ[c] && FAZ[c]();

  // ---------- a cada quadro ----------
  // depois de o jogo calcular o quadro e antes de desenhar. Com tudo de fábrica são só comparações
  G.passo = () => {
    if (fb !== 1 && fb && bloom) bloom.strength *= fb; if (borrao && cfg.sep === false) borrao.uniforms.uSep.value = 0; else if (previa === "sep") borrao.uniforms.uSep.value = .005 /* o tanto do turbo */; if (fn !== 1 && NEV.x !== nevU) nevU = NEV.x *= fn;
    if (semSombra && sol.shadow.autoUpdate) limpaSombra(); if (previa === "reflexo") { mol ??= j.U.molhado.value; j.U.molhado.value = 1; } else if (mol != null) { j.U.molhado.value = mol; mol = null; }
  };
  // sem sombra o mapa fica em branco e ninguém mais desenha nele: nenhum material precisa ser refeito, então a troca é instantânea
  const cor = new THREE.Color(); function limpaSombra() { const s = sol.shadow, m = s.map, d = m && m.depthTexture; if (!d || !R.properties.get(d).__webglTexture) return; const al = R.getRenderTarget(), a = R.getClearAlpha(); R.getClearColor(cor); R.setRenderTarget(m); R.setClearColor(0xffffff, 1); R.clear(true, true, false); R.setRenderTarget(al); R.setClearColor(cor, a); s.autoUpdate = false; }
  // desfoque e dispersão só existem andando: na prévia a imagem finge 180 km/h, o carro não sai do lugar
  const correndo = Object.create(J, { v: { value: 50 } }); G.J = () => ["desfoque", "lente", "sep"].includes(previa) ? correndo : J; G.le = le;
  // limite de quadros, contador e medida de peso. Devolve true quando este quadro deve ser pulado
  let ult = 0, n = 0, t0 = 0, med = 0, som = 0, nm = -1, base = 0;
  G.pula = (t) => {
    const lim = num("quadros"), d = t - ult; if (lim && d < 1000 / lim - 2) return true; ult = t; if (d > 0 && d < 500) med += (d - med) * .05;
    if (nm > -1 && d < 500 && ++nm > 40) { som += d; if (nm === 85) { nm = -1; if (som / 45 > base * 1.35 && som / 45 > 24) pesou(); } }
    if (cfg.fps && (n++, t - t0 > 500)) { const e = $("#fps"); if (e) e.textContent = Math.round(n * 1000 / (t - t0)) + " fps"; t0 = t; n = 0; } return false;
  };
  // com a nitidez escolhida à mão, ou travado em 30 quadros, o ajuste sozinho não mexe. No automático, quem fica meio minuto pesado mesmo no piso abre um nível abaixo da próxima vez
  let ruim = 0; G.fixa = (media, noPiso) => { if (cfg.auto && nivel !== "leve" && j.jogando()) { ruim = noPiso && media > 28 ? ruim + 1 : 0; if (ruim === 14) { cfg.autoQ = NIVEIS[NIVEIS.indexOf(nivel) - 1]; grava(); } } return le("nitidez") !== "auto" || num("quadros") === 30; };

  // ---------- perfil ----------
  const meu = () => Object.keys(FABRICA).some((c) => le(c) !== fab(c)), idx = () => meu() ? 4 : cfg.auto ? 3 : NIVEIS.indexOf(cfg.qual), alvo = (i) => i === 3 ? NIVEIS.includes(cfg.autoQ) ? cfg.autoQ : sempre(j.toque) : NIVEIS[i], corre = () => j.corrida().on;
  Object.assign(perfil, {
    le: idx, falta: () => cfg.qual !== nivel && !corre(),
    texto: (i) => i == null ? `Remontar em ${NOMES[NIVEIS.indexOf(cfg.qual)]}` : alvo(i) === nivel ? `Voltar tudo ao ${NOMES[i]}` : corre() ? `Guardar ${NOMES[i]} pra depois da corrida` : `Remontar em ${NOMES[i]}`,
    frase: () => corre() ? "Na corrida o perfil só fica guardado. Quando ela acabar, é aqui que você troca. Os outros itens mudam já." : j.outro() ? `O jogo se remonta no mesmo lugar em segundos. A ligação com ${j.outro()} cai e volta sozinha.` : "Pra trocar de perfil o jogo se remonta no mesmo lugar, em segundos. Os outros itens mudam na hora.",
    aplica(i) { const q = i == null ? cfg.qual : alvo(i); if (i != null) { cfg.auto = i === 3; for (const c in FABRICA) if (c in cfg) { if (SO_AQUI.includes(c)) delete cfg[c]; else cfg[c] = FABRICA[c]; } } cfg.qual = q; grava(); if (q !== nivel && !corre()) return G.remonta(); for (const c in FABRICA) faz(c); mostra(); },
  });

  // ---------- remontar no mesmo lugar ----------
  // direto: o valor veio do select escondido, sem passar pela tela de opções; no menu, volta pra tela inicial
  G.remonta = (direto) => {
    try { j.desenhar(); const c = document.createElement("canvas"), o = R.domElement; c.width = 960; c.height = Math.round(960 * o.height / o.width); c.getContext("2d").drawImage(o, 0, 0, c.width, c.height); sessionStorage.br_volta_foto = c.toDataURL("image/jpeg", .7); } catch { }
    try { sessionStorage.br_volta = JSON.stringify({ t: Date.now(), jogando: j.jogando(), direto, auto: j.auto(), cheia: !!document.fullscreenElement, x: J.x, z: J.z, h: J.h, ang: J.ang, km: J.km, cam: J.cam }); cortina(); } catch { } j.salvar(); setTimeout(() => location.reload(), 40);
  };
  const raiz = document.documentElement, cortina = () => { raiz.style.setProperty("--foto", `url(${sessionStorage.br_volta_foto || ""})`); raiz.classList.add("remontando"); }, abreCortina = () => { raiz.classList.remove("remontando"); raiz.style.removeProperty("--foto"); };
  // chamada no fim da abertura, com o jogo já montado: aplica o que estava guardado e, se foi uma remontagem, volta pro mesmo ponto
  G.volta = () => {
    for (const c of SO_AQUI) if (cfg[c] !== undefined && le(c) !== fab(c)) faz(c); mostra();
    let v = null; try { v = JSON.parse(sessionStorage.br_volta || "null"); delete sessionStorage.br_volta; delete sessionStorage.br_volta_foto; } catch { } if (!v || Date.now() - v.t > 6e4) return abreCortina(); const t0 = performance.now();
    if (!v.jogando) v.direto || $("#inicio [data-tela=opcoes]").click(); else j.partir(null);
    const T = setInterval(() => { if (!j.pronto() && performance.now() - t0 < 4e4) return; clearInterval(T); if (v.jogando && j.pronto()) { Object.assign(J, { x: v.x, z: v.z, h: v.h, ang: v.ang, km: v.km, cam: v.cam, v: 0 }); if (v.auto) j.piloto(); j.pausa(true); if (v.cheia) addEventListener("pointerup", () => raiz.requestFullscreen && raiz.requestFullscreen().catch(() => { }), { once: true }); } setTimeout(() => { abreCortina(); $("#avisos").replaceChildren(); /* com a cortina na frente nada recebe o marcador */ if (v.jogando) $("#pausa [data-p=pOpcoes]").click(); const l = !v.direto && $((v.jogando ? "#pOpcoes" : "#tOpcoes") + " .op"); l && l.focus(); }, 300); }, 40);
  };

  // ---------- ver na hora ----------
  // a pausa sai da frente: some tudo menos a linha que está sendo mexida, e volta sozinha
  let some = 0, linha = null, foto = null, ultimo = null; const corpo = document.body, foraVista = () => { clearTimeout(some); corpo.classList.remove("vendo", "antes"); if (linha) linha.classList.remove("olha"); linha = null; previa = ""; };
  function vista(op, c, ms = 1700) { foraVista(); previa = c; linha = op; op && op.classList.add("olha"); corpo.classList.add("vendo"); some = setTimeout(foraVista, ms); }
  const tira = () => Object.fromEntries(PESAM.map((c) => [c, cfg[c]])), poe = (f) => { for (const c of PESAM) if (cfg[c] !== f[c]) { if (f[c] === undefined) delete cfg[c]; else cfg[c] = f[c]; faz(c); } }, igual = (a, b) => PESAM.every((c) => a[c] === b[c]);
  const pes = [...document.querySelectorAll(".opcoes .pe")].map((pe) => { const d = document.createElement("div"), a = document.createElement("button"), b = document.createElement("button"); d.className = "bts"; a.type = b.type = "button"; a.className = "compara"; b.className = "alivia"; a.textContent = "Segura pra ver como era"; b.textContent = "Ficou pesado. Voltar atrás"; a.hidden = b.hidden = true; d.append(...pe.querySelectorAll(".aplica"), a, b); pe.append(d);
    let novo = null; const era = () => { if (novo || !foto) return; novo = tira(); poe(foto); foraVista(); corpo.classList.add("vendo", "antes"); }, volta = () => { if (!novo) return; poe(novo); novo = null; foraVista(); mostra(); };
    a.onpointerdown = (e) => { if (e.button) return; try { a.setPointerCapture(e.pointerId); } catch { } era(); }; for (const x of ["pointerup", "pointercancel", "lostpointercapture"]) a.addEventListener(x, volta); a.onclick = (e) => { if (!e.detail && !novo) { era(); setTimeout(volta, 1500); } }; /* teclado e controle: mostra por um instante e volta */
    b.onclick = () => { b.hidden = true; if (ultimo) { poe(ultimo); ultimo = null; grava(); mostra(); $(pe.closest("#pausa") ? "#pOpcoes [aria-selected=true]" : "#tOpcoes [aria-selected=true]").focus(); } }; return [a, b]; });
  function pesou() { if (ultimo && aberta()) for (const [, b] of pes) b.hidden = false; }
  const campos = [...document.querySelectorAll("[data-cfg]")], meus = campos.filter((e) => SO_AQUI.includes(e.dataset.cfg)), aberta = () => !$("#pausa").hidden || !$("#tOpcoes").hidden;
  function mostra() { for (const e of campos) { const c = e.dataset.cfg, v = le(c); e.type === "checkbox" ? e.checked = v : e.value = v; } for (const [a] of pes) a.hidden = !foto || igual(foto, tira()); document.dispatchEvent(new Event("grafico")); }
  // a cópia de antes é guardada quando a tela abre, e o primeiro valor de cada item escolhido vale pro "voltar atrás"
  let velho = tira(); const abriu = () => { foraVista(); if (aberta()) { foto = velho = tira(); ultimo = null; for (const [a, b] of pes) a.hidden = b.hidden = true; } }; { const o = new MutationObserver(abriu); for (const s of ["#pausa", "#tOpcoes"]) o.observe($(s), { attributeFilter: ["hidden"] }); }
  for (const e of meus) e.onchange = () => { const c = e.dataset.cfg, v = e.type === "checkbox" ? e.checked : e.value; if (v === fab(c)) delete cfg[c]; else cfg[c] = v; grava(); faz(c); };
  document.addEventListener("change", (e) => { const c = e.target.dataset.cfg; if (!c || c === "qual") return; if (PESAM.includes(c)) { ultimo = velho; velho = tira(); base = med; som = 0; nm = 0; for (const [, b] of pes) b.hidden = true; } mostra(); if (PESAM.includes(c) || c === "hora" || c === "chuva") vista(e.target.closest(".op"), c, previaLonga(c)); });
  const previaLonga = (c) => c === "hora" || c === "chuva" ? 2400 : 1700; for (const x of ["pointerdown", "focusin"]) document.addEventListener(x, (e) => { if (linha && !linha.contains(e.target)) foraVista(); });
  for (const e of meus) if (e.dataset.cfg === "brilho" && !bloom || ["desfoque", "lente", "sep"].includes(e.dataset.cfg) && !borrao || e.dataset.cfg === "volM" && !j.som.volumeMotor || e.dataset.cfg === "volE" && !j.som.volumeEfeitos) e.parentNode.hidden = true;
  return G;
}
