// Tela inicial, corridas, garagem (também na pausa) e opções. A cena de trás é o próprio jogo parado num ponto da BR; aqui ficam as telas, a câmera delas e a navegação por teclado e controle.
import * as THREE from "three";
import { CARROS, CABINE } from "./carros.js";
import { barras } from "./direcao.js";

import { aba, atualiza, sobe, zona } from "./pausa.js";

// onde o carro espera em cada lado (h: rumo da pista, de costas pro sol da manhã) e a hora da cena
export const CENA = { sg: { x: -4791520.8, z: 2607467, h: -1.854 }, fs: { x: -4337976.9, z: 1372036.9, h: -1.885 } }, AURORA = 6.55;
const $ = (s) => document.querySelector(s), el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LUGAR = ["", "Ouro", "Prata", "Bronze", "Chegou"];

// j: o que o jogo empresta. J, cena, som, corrida, PINT, partir, continuar, viagem, guarda, trocar, pintar, nomeCarro, batizar, corAtual, corOriginal, liberada, jogando, bate, calmo, esc
export function criarMenu(j) {
  const { J, som, corrida } = j, telas = { entrar: $("#entrar"), inicio: $("#inicio"), corridas: $("#tCorridas"), garagem: $("#garagem"), opcoes: $("#tOpcoes"), manobras: $("#tManobras") }, carros = Object.keys(CARROS);
  let tela = "", volta = null, rumo = null, tecla = false, giro = .75, vira = 0, alto = 1.25, perto = 1, som0 = 0;
  const m = { vitrine: false, get tela() { return tela; } };

  // ---------- telas ----------
  function vai(t, foco) { tela = t; for (const n in telas) telas[n].hidden = n !== t; const menu = $("#menu"); menu.dataset.tela = t; m.vitrine = t === "garagem"; m.cena(rumo); document.body.classList.toggle("vitrine", m.vitrine); if (m.vitrine) { giro = .75; vira = .12; mostraCarro(); } if (t === "corridas") lista(); if (t === "opcoes") atualiza(); if (t === "manobras") j.manobras(telas.manobras); if (t && t !== "garagem") resumo(); const f = foco || (tecla || t === "entrar" && !j.toque ? telas[t] && itens(telas[t])[0] : null); f && f.focus({ preventScroll: true }); }
  // só quem joga com alguém precisa de nome e sala
  const ficha = () => vai("entrar");
  m.abre = (convite) => { $("#menu").hidden = false; volta = null; convite ? ficha() : vai("inicio"); };
  m.fecha = () => { $("#menu").hidden = true; vai(""); };
  m.garagem = () => { volta = document.activeElement; $("#pausa").hidden = true; vai("garagem"); };
  function voltar() { if (tela === "garagem" && j.jogando()) { const v = volta; vai(""); j.repausa(); v && v.focus && v.focus(); } else if (tela && tela !== "inicio") { const de = tela === "entrar" ? $("#jogar") : telas.inicio.querySelector(`[data-tela="${tela}"]`); vai("inicio", tecla ? de : null); } }
  for (const b of telas.inicio.querySelectorAll("[data-tela]")) b.onclick = () => vai(b.dataset.tela);
  for (const b of document.querySelectorAll(".volta")) b.onclick = voltar; $("#seguir").onclick = () => j.continuar(); $("#bGaragem").onclick = m.garagem;

  // ---------- viagem e corridas ----------
  const qual = () => J.mod;
  const contra = (d) => d.rivais.length ? "Contra " + corrida.nomes(d).join(", ").replace(/, ([^,]*)$/, " e $1") : "Contra o relógio";
  // modo, trajeto e carro: o que está marcado é o que o botão Jogar abre. Pra ligar um modo basta tirar o "breve" e dizer o que ele faz
  const V = j.viagem, MODOS = { jornada: { n: "Jornada", diz: () => { const i = corrida.proxima(), d = corrida.lista[i]; return `Corrida ${i + 1}, ${d.nome}. ${contra(d)}`; }, vai: () => j.partir(corrida.proxima(), false, doComeco()) }, livre: { n: "Modo livre", diz: () => "Dirige pra onde quiser, sem corrida", vai: () => j.partir(null, false, doComeco()) }, pista: { n: "Corrida em pista", breve: true }, dois: { n: "Com alguém", diz: () => "Duas pessoas na mesma estrada, pela internet", vai: ficha } };
  let modo = j.guarda.le("modo", "jornada"), zera = false; if (!MODOS[modo] || MODOS[modo].breve) modo = "jornada"; const doComeco = () => zera || undefined;
  $("#modos div").replaceChildren(...Object.entries(MODOS).map(([id, q]) => { const l = el("label"), r = el("input"), s = el("span", q.n); Object.assign(r, { type: "radio", name: "modo", value: id, disabled: !!q.breve }); if (q.breve) s.append(el("small", "em breve")); r.onchange = () => { modo = id; j.guarda.poe("modo", id); if (id === "jornada" && !V.pontas()) J.lado === "sg" ? V.muda("sg", "fs") : V.muda("fs", "sg"); zera = false; resumo(); }; l.append(r, s); return l; }));
  // seletor de lado a lado: setas pra mouse e toque; no teclado e no controle é um item só, que muda com esquerda e direita
  function pick(id, nome, passo, abre) { const c = $(id), v = el("button", null, "val"), b = el("b"); v.append(el("small", nome), b); v.muda = (d) => { passo(d); return true; }; v.onclick = abre || (() => passo(1)); const s = (d) => { const e = el("button", null, d < 0 ? "ant" : "prox"); e.tabIndex = -1; e.setAttribute("aria-label", `${nome}: ${d < 0 ? "anterior" : "próximo"}`); e.onclick = () => { passo(d); toca(1); }; return e; }; c.append(s(-1), v, s(1)); return b; }
  // na jornada o trajeto é sempre de ponta a ponta: mudar qualquer lado inverte o sentido
  function cidade(qual, d) { zera = false; if (modo === "jornada") V.muda(V.pa, V.de); else { const o = V.ORDEM, outra = qual === "de" ? V.pa : V.de; let i = o.indexOf(V[qual]); do i = (i + d + o.length) % o.length; while (o[i] === outra); qual === "de" ? V.muda(o[i], outra) : V.muda(outra, o[i]); } resumo(); }
  const bDe = pick("#pkDe", "Saída", (d) => cidade("de", d)), bPa = pick("#pkPa", "Chegada", (d) => cidade("pa", d)), bCarro = pick("#pkCarro", "Carro", (d) => { j.trocar(carros[(carros.indexOf(qual()) + d + carros.length) % carros.length]); resumo(); }, () => vai("garagem"));
  $("#jogar").onclick = () => MODOS[modo].vai(); $("#doComeco").onclick = () => { zera = !zera; resumo(); };
  const br = (v) => v.toLocaleString("pt-BR");
  function resumo() { const p = corrida.prog.le(J.lado), jor = modo === "jornada", a = corrida.prog.andou(p), s = j.salvo(), km = V.kmEntre(V.de, V.pa), resta = zera ? 1 : V.falta(), de = V.CID[V.de].nome, pa = V.CID[V.pa].nome, velho = !s && Object.keys(p.corridas).length;
    $("#seguir").hidden = !s && !velho; $("#seguir small").textContent = p.trava ? "Progresso de outra versão do jogo" : s || MODOS.jornada.diz(); $("#inicio").classList.toggle("novo", $("#seguir").hidden);
    for (const r of document.querySelectorAll("[name=modo]")) r.checked = r.value === modo; $("#mDiz").textContent = MODOS[modo].diz(); bDe.textContent = de; bPa.textContent = pa; bCarro.textContent = j.nomeCarro(qual()) || CARROS[qual()].tipo; bCarro.previousSibling.textContent = j.nomeCarro(qual()) ? "Carro, " + CARROS[qual()].tipo.toLowerCase() : "Carro";
    $("#tDiz").textContent = V.parada() && !zera ? `${br(km)} km. Você volta de onde parou` : `${br(km)} km pela BR-101`; const b = $("#doComeco"); b.hidden = !V.parada(); b.setAttribute("aria-pressed", zera); b.textContent = zera ? "Voltar de onde parei" : "Sair do começo";
    $("#vDe").textContent = de; $("#vPara").textContent = pa; $("#vFalta").textContent = jor ? `Jornada: ${a} de ${corrida.META} km` : `Faltam ${br(Math.round(km * resta))} km`; $("#viagem").style.setProperty("--f", jor ? a / corrida.META : Math.max(0, 1 - resta)); }
  function lista() { const p = corrida.prog.le(J.lado), n = corrida.proxima(); $("#tCorridas ol").replaceChildren(...corrida.lista.map((d, i) => { const li = el("li"), b = el("button"), t = el("span", d.nome), q = Math.min(4, p.lug[i + 1] || 0); t.append(el("small", contra(d))); b.append(el("b", i + 1), t, el("i", q ? LUGAR[q] : i === n ? "Próxima" : "", q && q < 4 ? "m-" + LUGAR[q].toLowerCase() : "")); if (p.metas[i + 1]) t.lastChild.append(el("em", " Selo: " + d.meta[0].toLowerCase())); b.onclick = () => j.partir(i); li.append(b); return li; })); }

  // ---------- garagem ----------
  const campo = $("#nomeCarro");
  function mostraCarro() { const q = qual(), i = carros.indexOf(q); $("#gTipo").textContent = CARROS[q].tipo; $("#gNum").textContent = `${i + 1} de ${carros.length}`; $("#gFrase").textContent = CARROS[q].dir.frase; $("#gJeito ul").replaceChildren(...barras(q).map(([n, v]) => { const l = el("li", n), b = el("i"); b.style.setProperty("--v", v); l.setAttribute("aria-label", `${n}: ${Math.round(v * 10)} de 10`); l.append(b); return l; })); campo.value = j.nomeCarro(q); cores(); }
  function passa(d) { const q = carros[(carros.indexOf(qual()) + d + carros.length) % carros.length]; campo.blur(); j.trocar(q); mostraCarro(); toca(1); }
  // só o que a pessoa digita vira nome; campo vazio é carro sem nome
  campo.oninput = () => j.batizar(qual(), campo.value); campo.onchange = () => j.avisaNome();
  $("#gAnt").onclick = () => passa(-1); $("#gProx").onclick = () => passa(1);
  function cores() { $("#gCores div").replaceChildren(...j.PINT.map(([n, pontos, cor], i) => { const l = el("label"), r = el("input"), s = el("span"); Object.assign(r, { type: "radio", name: "cor", value: i, disabled: !j.liberada(i), checked: i === j.corAtual() }); s.style.setProperty("--c", "#" + (cor || j.corOriginal()).toString(16).padStart(6, "0")); r.setAttribute("aria-label", r.disabled ? `${n}, libera com ${pontos.toLocaleString("pt-BR")} pontos` : n); r.onchange = () => { j.pintar(i); diz(); }; l.onpointerenter = r.onfocus = () => diz(i); l.onpointerleave = r.onblur = () => diz(); l.append(r, s); return l; })); diz(); }
  function diz(i = j.corAtual()) { const [n, pontos] = j.PINT[i]; $("#gCor").textContent = j.liberada(i) ? n : `${n}: ${pontos.toLocaleString("pt-BR")} pontos`; }
  { const g = $("#garagem"); let id = null, x = 0, y = 0; g.addEventListener("pointerdown", (e) => { if (e.target !== g) return; id = e.pointerId; x = e.clientX; y = e.clientY; g.setPointerCapture(id); }); g.addEventListener("pointermove", (e) => { if (e.pointerId !== id) return; giro += vira = (e.clientX - x) * -.007; vira *= 6; alto = clamp(alto + (e.clientY - y) * .006, .35, 2.6); x = e.clientX; y = e.clientY; }); for (const n of ["pointerup", "pointercancel"]) g.addEventListener(n, () => { id = null; }); }

  // ---------- câmera ----------
  const F = new THREE.Vector3(), L = new THREE.Vector3(), O = new THREE.Vector3(), P = (o, f, l, y) => o.set(F.x * f + L.x * l, y, F.z * f + L.z * l);
  m.camera = (cam, dt, t) => {
    const em = cam.aspect < 1, baixo = innerHeight < 520; if (m.vitrine) { const pa = j.calmo.matches; vira += ((pa ? 0 : .16) - vira) * (1 - Math.exp(-dt * 1.5)); giro += vira * dt; const a = J.h + giro; let d = em ? 11.5 : 6.9; perto += ((j.bate(a, d) ? .72 : 1) - perto) * (1 - Math.exp(-dt * 5)); d *= perto; cam.position.set(Math.sin(a) * d, alto, -Math.cos(a) * d); cam.fov = 40; cam.updateProjectionMatrix(); cam.lookAt(0, em ? -1 : .5, 0); if (!em) cam.rotateY(.17 * Math.min(1, cam.aspect / 1.7)); return; }
    if (rumo == null) rumo = J.h; F.set(Math.sin(rumo), 0, -Math.cos(rumo)); L.set(Math.cos(rumo), 0, Math.sin(rumo)); const s = j.calmo.matches ? 0 : 1, x = Math.sin(t * .23) * .1 * s, y = Math.sin(t * .31 + 1) * .035 * s;
    // o carro à direita, o nome no chão à frente dele e o sol no fim da pista; em pé, tudo no meio e embaixo do menu
    P(cam.position, em ? 11.5 : 10.8, (em ? .2 : -.2) + x, (em ? 2.5 : 2.3) + y); cam.fov = em ? 56 : 40; cam.updateProjectionMatrix(); cam.lookAt(P(O, 0, (em ? .1 : 1.9) + x * .5, em ? 2.1 : 0)); };
  // chamado quando a cena da BR ficou pronta (rumo da pista) e quando o jogo sai dela
  m.cena = (h) => { rumo = h; if (letreiro) { letreiro.visible = h != null && !m.vitrine; if (h != null) { F.set(Math.sin(h), 0, -Math.cos(h)); L.set(Math.cos(h), 0, Math.sin(h)); const em = innerWidth < innerHeight, q = em ? .72 : 1; P(letreiro.position, em ? 5 : 3.95, em ? .1 : 1.3, .02); letreiro.rotation.y = Math.PI - h; letreiro.scale.set(q, 1, q); } } };
  // o nome do jogo pintado no asfalto, gasto por onde os pneus passam
  let letreiro = null; document.fonts.load("900 100px Saira").catch(() => { }).then(() => { const c = el("canvas"), W = 2048, H = 1792; c.width = W; c.height = H; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.textAlign = "center";
    const poe = (t, y, larg) => { x.save(); x.font = "900 400px Saira,sans-serif"; if ("fontStretch" in x) x.fontStretch = "condensed"; x.translate(W / 2, y); x.scale(larg / x.measureText(t).width, 800 / 285); x.fillText(t, 0, 0); x.restore(); }; poe("ME ESPERA", 860, 1960); poe("NA BR", 1770, 1010);
    x.globalCompositeOperation = "destination-out"; let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5200; i++) { x.globalAlpha = r() * .5; const q = 1 + r() ** 6 * 26; x.fillRect(r() * W, r() * H, q * (1 + r() * 3), q * .7); } x.globalAlpha = 1; for (const cx of [620, 1430]) { const g = x.createLinearGradient(cx - 130, 0, cx + 130, 0); g.addColorStop(0, "#0000"); g.addColorStop(.5, "#0005"); g.addColorStop(1, "#0000"); x.fillStyle = g; x.fillRect(cx - 130, 0, 260, H); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; letreiro = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 3.3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .75, color: 0xe8e6df, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, depthWrite: false })); letreiro.receiveShadow = true; letreiro.renderOrder = 5; j.cena.add(letreiro); m.cena(rumo); }); addEventListener("resize", () => m.cena(rumo));

  // ---------- teclado e controle ----------
  function toca(q) { const t = performance.now(); if (t - som0 < 60) return; som0 = t; som.ligar(); som.bip(q ? 660 : 440, .05, "triangle", .05); }
  const itens = (r) => [...r.querySelectorAll("button,input,textarea,a[href],[tabindex='0']")].filter((e) => !e.disabled && e.offsetParent && e.tabIndex >= 0 && !e.closest("[data-fora]") && !(e.type === "radio" && !e.checked && r.querySelector(`input[name="${e.name}"]:checked`)));
  const onde = () => m.vitrine ? telas.garagem : !$("#menu").hidden ? telas[tela] : !$("#pausa").hidden && $("#mapa").hidden ? document.querySelector(".cx:not([hidden])") || $("#pausa") : null;
  // d: [x, y]. Escolhe o vizinho mais perto naquela direção; devolve false quando a tecla deve seguir a vida dela
  function anda(r, dx, dy) { tecla = true; r = zona(r, dx, dy); if (r === true) return true; const l = itens(r), a = document.activeElement, eu = l.includes(a) ? a : null; if (!eu) { l[0] && l[0].focus(); return true; }
    if (dx && eu.type === "text") return false; if (dx && eu.type === "radio") { const g = [...r.querySelectorAll(`input[name="${eu.name}"]`)].filter((e) => !e.disabled), n = g[(g.indexOf(eu) + dx + g.length) % g.length]; n.focus(); n.checked = true; n.dispatchEvent(new Event("change", { bubbles: true })); toca(1); return true; }
    if (dx && eu.muda) { if (eu.muda(dx)) toca(1); return true; }
    if (dx && r === telas.garagem) { passa(dx); return true; } const c = (e) => { const b = (e.type === "radio" || e.type === "checkbox" ? e.closest("label") : e).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width, b.height]; }, [x, y, w, h] = c(eu); let bom = null, bd = 1e9; for (const e of l) { if (e === eu) continue; const [X, Y, W, H] = c(e), f = (X - x) * dx + (Y - y) * dy, lado = dx ? Math.max(0, Math.abs(Y - y) - (H + h) / 2) : Math.max(0, Math.abs(X - x) - (W + w) / 2), q = f + lado * 4 + (dx ? Math.abs(Y - y) : 0) * .1; if (f > 4 && q < bd) { bd = q; bom = e; } }
    if (!bom && dy) bom = dy > 0 ? l[0] : l[l.length - 1]; if (!bom && dx < 0 && $("#pausa").contains(r) && sobe()) toca(0); if (bom && bom !== eu) { bom.focus(); bom.scrollIntoView({ block: "nearest" }); toca(0); } return true; }
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  addEventListener("keydown", (e) => { const r = onde(), at = document.activeElement; if (!r || e.target.tagName === "TEXTAREA") return; tecla = true; let fez = false; if (DIR[e.code]) fez = anda(r, ...DIR[e.code]); else if (m.vitrine && j.jogando() && /^Key/.test(e.code) && document.activeElement !== campo) fez = true; else if (/Enter$/.test(e.code) && at.muda || e.code === "Space" && (at.muda || at.tagName === "BUTTON") && r.contains(at)) { fez = true; if (!e.repeat) { at.click(); toca(1); } } else if (e.code === "Escape" && !r.classList.contains("cx")) { fez = r !== $("#pausa") || sobe(); if (fez) { if (r !== $("#pausa")) voltar(); toca(0); } } if (fez) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  addEventListener("pointerdown", () => { tecla = false; }, true);
  let ant = []; m.controle = () => { const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((p) => p && p.connected && p.buttons.length > 9); if (!gp) return; const b = (i) => gp.buttons[i] && gp.buttons[i].value > .5, x = gp.axes[0] || 0, y = gp.axes[1] || 0, agora = [b(12) || y < -.6, b(13) || y > .6, b(14) || x < -.6, b(15) || x > .6, b(0), b(1), b(9), b(4), b(5)], r = onde(), era = ant, t = performance.now(); ant = agora.map((v, i) => v ? era[i] || t : 0); const deu = (i) => agora[i] && (!era[i] || i < 4 && t - era[i] > 380 && (ant[i] = t - 250)); if (!r) { if (deu(5) && !$("#pausa").hidden) j.esc(); return; }
    if (deu(7)) aba(-1); if (deu(8)) aba(1); if (deu(0)) anda(r, 0, -1); if (deu(1)) anda(r, 0, 1); if (deu(2)) anda(r, -1, 0); if (deu(3)) anda(r, 1, 0); if (deu(4)) { const a = document.activeElement; if (!r.contains(a)) anda(r, 0, 1); else { toca(1); /^text/.test(a.type) || a.type === "radio" ? 0 : a.click(); } } if (deu(5)) r === $("#pausa") ? sobe() ? toca(0) : j.despausa() : r.classList.contains("cx") ? j.esc() : voltar(); else if (deu(6) && r === $("#pausa")) j.despausa(); };
  $("#credCarros").replaceChildren("Carros: ", ...[...Object.values(CARROS), CABINE].flatMap(({ cred: [t, a, u, l, x] }, i) => { const k = el("a", t); k.href = u; k.target = "_blank"; k.rel = "noopener"; return [i ? " " : "", k, `, de ${a} (${l}, modificado).${x ? " " + x : ""}`]; }));
  return m;
}
