// Pausa e opções. As opções saem da lista GRUPOS e são montadas iguais na pausa e no menu inicial; quem grava e aplica continua sendo o data-cfg, em jogo.js.
// Aqui ficam os controles (seletor de setas e chave), as abas, a coluna da pausa e por onde a seta anda; teclado e controle entram por menu.js.
import { perfil } from "./grafico.js";
const $ = (s) => document.querySelector(s), el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
// [chave, nome, frase, valores]. Sem valores é chave liga/desliga; com dois textos soltos, também, mas guardando o texto (desligado, ligado)
const VOL = Array.from({ length: 11 }, (_, i) => [String(i), i * 10 + "%"]), GRUPOS = [
  ["Gráficos", [["qual", "Perfil", "", [["leve", "Leve"], ["media", "Médio"], ["alta", "Alto"]]], ["nitidez", "Nitidez", "Quantos pontos a imagem tem. Automática baixa sozinha se o jogo pesar. Pesa muito.", [["auto", "Automática"], ["50", "50%"], ["60", "60%"], ["70", "70%"], ["80", "80%"], ["90", "90%"], ["100", "100%"]]], ["sombra", "Sombras", "A sombra do sol e da lua no chão, nos carros e nas casas. Pesa muito.", [["desligada", "Desligadas"], ["normal", "Normais"], ["alta", "Nítidas"]]], ["visao", "Distância de visão", "Até onde casas, postes e muros aparecem. Pesa médio.", [["0.65", "Curta"], ["1", "Normal"], ["1.4", "Longa"]]], ["grama", "Grama e mato", "Quanto mato cresce na beira da pista. Pesa médio.", [["0", "Sem"], ["0.35", "Pouca"], ["0.65", "Média"], ["1", "Cheia"]]], ["transito", "Trânsito", "Quantos carros na estrada. Na corrida vale o da prova. Pesa pouco.", [["0.4", "Pouco"], ["1", "Normal"], ["1.7", "Cheio"]]], ["quadros", "Limite de quadros", "Travar em 60 ou 30 esquenta menos e gasta menos bateria.", [["0", "Livre"], ["60", "60"], ["30", "30"]]], ["fps", "Mostrar quadros por segundo", "Um número pequeno no canto da tela."]]],
  ["Imagem", [["cor", "Cor da imagem", "O tom de tudo o que você vê, do céu ao asfalto. Não pesa.", [["natural", "Natural"], ["cinema", "Cinema"], ["vibrante", "Vibrante"]]], ["brilho", "Brilho das luzes", "O halo em volta de farol, letreiro e sol. Pesa pouco.", [["0", "Desligado"], ["0.5", "Fraco"], ["1", "Normal"], ["1.6", "Forte"]]], ["cantos", "Sombras nos cantos", "Escurece onde as coisas se encostam, como a roda no chão. Pesa médio."], ["reflexo", "Reflexo na pista molhada", "Com chuva, o asfalto espelha o céu e as luzes. Pesa médio."], ["raios", "Raios de luz no ar", "Feixes do sol baixo, dos postes e dos faróis na neblina. Pesa médio."], ["neblina", "Neblina", "Quanto o longe some no ar. Não pesa.", [["0.6", "Rala"], ["1", "Normal"], ["1.6", "Densa"]]], ["desfoque", "Desfoque de movimento", "Borra o que passa rápido por você. Forte risca mais a partir de 120. Pesa médio.", [["desligado", "Desligado"], ["normal", "Normal"], ["forte", "Forte"]]], ["lente", "Distorção de velocidade", "Curva a borda da tela conforme você acelera. Não pesa.", [["0", "Desligada"], ["0.5", "Leve"], ["1", "Média"]]], ["sep", "Dispersão de luz", "Em alta velocidade, a cor se separa na beira da tela. Pesa pouco."], ["efeitos", "Efeitos", "Fumaça, faísca, fogo e poeira. Pesa pouco.", ["desligados", "ligados"]]]],
  ["Direção", [["traco", "Traçado no chão", "Setas pelo caminho certo, que engrossam na hora de frear."], ["ajuda", "Ajuda na curva", "Puxa o volante de leve pro lado da curva."], ["assistDrift", "Ajuda na derrapagem", "Segura o carro de lado e evita que ele rode.", [["desligada", "Desligada"], ["leve", "Leve"], ["media", "Média"]]], ["camera", "Câmera", "Suave acompanha a curva devagar. Firme gruda na traseira do carro.", [["suave", "Suave"], ["normal", "Normal"], ["firme", "Firme"]]], ["cameraDist", "Distância da câmera", "Na vista de trás. Próxima fica baixa e colada no carro. Normal mostra mais em volta.", [["proxima", "Próxima"], ["normal", "Normal"]]], ["movCam", "Movimento da câmera", "Zoom na troca de marcha, pancada nas batidas e tremor em alta velocidade.", [["exagerado", "Exagerado"], ["normal", "Normal"], ["leve", "Leve"]]]]],
  ["Mundo", [["hora", "Hora do dia", "Hora real segue o relógio do seu aparelho.", [["dia", "Manhã"], ["tarde", "Fim de tarde"], ["noite", "Noite"], ["real", "Hora real"]]], ["chuva", "Chuva", "O tempo fecha e abre sozinho ao longo da estrada."]]],
  ["Som", [["som", "Som", "Motor, trânsito e avisos. A rádio se desliga na própria rádio."], ["volM", "Volume do motor", "Só o ronco do seu carro.", VOL], ["volE", "Volume dos efeitos", "Pneu, vento, chuva, batida e os outros carros. Avisos e buzina ficam iguais.", VOL], ["voz", "Voz do GPS", "Fala as curvas e abaixa a rádio enquanto fala."]]],
];
const DERRAPA = "Pra derrapar, segura o freio de mão na curva e solta quando a faísca mudar de cor.", COMANDOS = [
  ["Teclado", [["WASD ou setas", "Dirigir"], ["F ou Shift", "Turbo"], ["Espaço", "Freio de mão"], ["G", "Poder da corrida"], ["R", "Voltar pra pista"], ["C", "Trocar câmera"], ["Q e E", "Olhar pros lados"], ["M", "Mapa"], ["H", "Buzina"], ["L", "Farol"], ["P", "Piloto automático"], ["T", "Mensagens"], ["B", "Rádio"], ["N", "Próxima música"], ["Esc", "Pausa"]], DERRAPA],
  ["Controle", [["Analógico", "Virar"], ["Direito", "Olhar pros lados"], ["RT", "Acelerar"], ["LT", "Frear"], ["RB", "Turbo"], ["A", "Freio de mão"], ["LB", "Poder da corrida"], ["Y", "Trocar câmera"], ["X", "Farol"], ["B", "Buzina"], ["Select", "Mapa"], ["Start", "Pausa"], ["Cima", "Voltar pra pista"], ["Baixo", "Piloto automático"], ["Esquerda", "Mensagens"], ["Direita", "Próxima música"]], DERRAPA],
  ["Toque", [["Barra", "Arrasta pra virar"], ["Acelera", "Segura pra andar"], ["Freio", "Freia e dá ré"], ["Turbo", "Segura pra gastar"], ["Usar", "Poder da corrida"], ["Mapinha", "Abre o mapa"], ["Balão", "Mensagens"]], "Pra derrapar, na curva arrasta o dedo do Acelera até o Freio e solta quando a faísca mudar de cor."],
];

// ---------- controles ----------
const vivos = []; let pede = null; // pede: gráficos escolhidos e ainda não aplicados, porque recarregam o jogo
const cartela = (l, nome, frase) => { l.append(el("span", nome)); l.dataset.dica = frase; l.setAttribute(l.tagName === "LABEL" ? "data-nome" : "aria-label", nome); return l; };
// muda(d): anda um valor e diz se andou. É o que a seta do teclado e o direcional chamam
function seletor(nome, frase, nomes, le, poe) {
  const l = cartela(el("div", null, "op"), nome, frase), v = el("b"), ps = el("i", null, "pts"), c = el("span", null, "ctl"), seta = (d) => { const i = el("i", null, "seta"); i.dataset.d = d; return i; };
  ps.append(...nomes.map(() => el("i"))); c.append(seta(-1), v, seta(1), ps); l.append(c); l.tabIndex = 0; for (const [a, x] of [["role", "slider"], ["aria-description", frase], ["aria-valuemin", 1], ["aria-valuemax", nomes.length]]) l.setAttribute(a, x);
  l.mostra = () => { const i = le(); v.textContent = nomes[i]; l.setAttribute("aria-valuenow", i + 1); l.setAttribute("aria-valuetext", nomes[i]); [...ps.children].forEach((e, q) => e.className = q === i ? "on" : ""); c.firstChild.classList.toggle("fim", !i); c.children[2].classList.toggle("fim", i === nomes.length - 1); };
  l.valor = le; l.muda = (d, roda) => { const n = nomes.length, i = roda ? (le() + d + n) % n : le() + d; if (!nomes[i]) return false; poe(i); l.mostra(); return true; };
  l.onclick = (e) => { const d = +e.target.dataset.d; d ? l.muda(d) : l.muda(1, true); }; vivos.push(l); return l;
}
function opcao([c, nome, frase, vals]) {
  if (!vals) { const l = cartela(el("label", null, "op"), nome, frase), i = el("input"); i.type = "checkbox"; i.dataset.cfg = c; i.setAttribute("role", "switch"); i.setAttribute("aria-description", frase); i.muda = (d) => i.checked !== d > 0 && (i.click(), true); l.append(i); return l; }
  // o select fica por baixo, sem aparecer: é ele que guarda o valor e que jogo.js escuta
  const s = el("select"), solto = typeof vals[0] === "string"; s.dataset.cfg = c; s.tabIndex = -1; s.setAttribute("aria-hidden", true); s.append(...vals.map((v) => solto ? new Option(v, v) : new Option(v[1], v[0]))); const grava = (i) => { s.selectedIndex = i; s.dispatchEvent(new Event("change", { bubbles: true })); };
  if (solto) { const l = cartela(el("div", null, "op"), nome, frase); l.tabIndex = 0; l.setAttribute("role", "switch"); l.setAttribute("aria-description", frase); l.append(el("i", null, "ch"), s); l.mostra = () => l.setAttribute("aria-checked", !!s.selectedIndex); l.muda = (d) => !!s.selectedIndex !== d > 0 && (grava(d > 0 ? 1 : 0), true); l.onclick = () => grava(s.selectedIndex ? 0 : 1); vivos.push(l); return l; }
  const q = c === "qual", l = seletor(nome, frase, q ? perfil.nomes : vals.map((v) => v[1]), () => q ? pede ?? perfil.le() : s.selectedIndex, q ? (i) => { const eu = perfil.le(); if (i > 3 && eu < 4) i = 0; pede = i === eu ? null : i; } : grava); l.append(s);
  if (q) { const b = el("button", null, "aplica"), m = l.mostra, k = l.onclick; const vai = () => { const i = pede; pede = null; perfil.aplica(i); }; b.type = "button"; b.onclick = vai; l.mostra = () => { m(); l.dataset.dica = perfil.frase(); l.setAttribute("aria-description", l.dataset.dica); b.hidden = pede == null && !perfil.falta(); b.textContent = b.hidden ? "" : perfil.texto(pede); }; l.onclick = (e) => !e.detail && !b.hidden ? vai() : k(e); l.muda = ((f) => (d, r) => !r && d > 0 && l.valor() > 2 && perfil.le() < 4 ? false : f(d, r))(l.muda); l.fim = b; } // detail 0: veio de Enter ou do A
  return l;
}
export const atualiza = () => { pede = null; for (const l of vivos) l.mostra(); };
document.addEventListener("change", (e) => { if (e.target.dataset.cfg) for (const l of vivos) l.mostra(); }); document.addEventListener("grafico", () => { for (const l of vivos) l.mostra(); });

// ---------- abas ----------
function abas(raiz, lista, nome) {
  const t = el("div", null, "abas"), ps = el("div", null, "folhas"); t.setAttribute("role", "tablist"); t.setAttribute("aria-label", nome); raiz.prepend(t, ps);
  const vai = (i) => { [...t.children].forEach((b, q) => { b.setAttribute("aria-selected", q === i); b.tabIndex = q === i ? 0 : -1; ps.children[q].toggleAttribute("data-fora", q !== i); }); raiz.dispatchEvent(new Event("aba")); };
  lista.forEach(([n, p], i) => { const b = el("button", n); b.type = "button"; b.setAttribute("role", "tab"); b.onfocus = b.onclick = () => b.getAttribute("aria-selected") !== "true" && vai(i); t.append(b); p.classList.add("folha"); p.setAttribute("role", "tabpanel"); p.setAttribute("aria-label", n); ps.append(p); }); vai(0);
}
function comandos() { const d = el("div"); let i = matchMedia("(pointer:coarse)").matches ? 2 : 0; const ls = COMANDOS.map(([, l, fim]) => { const q = el("div", null, "cmd"), dl = el("dl"); for (const [a, b] of l) { const w = el("div"); w.append(el("dt", a), el("dd", b)); dl.append(w); } q.append(dl, el("p", fim)); return q; }), poe = (n) => { i = n; ls.forEach((q, k) => q.hidden = k !== n); }; poe(i); d.append(seletor("Comandos", "", COMANDOS.map((c) => c[0]), () => i, poe), ...ls); return d; }
for (const r of document.querySelectorAll(".opcoes")) {
  const l = GRUPOS.map(([n, os]) => { const d = el("div"); d.append(...os.map(opcao)); return [n, d]; }), c = r.querySelector(".creditos"), pe = el("div", null, "pe"), dica = el("p"); l.push(["Controles", comandos()]); if (c) l.push(["Créditos", c]);
  pe.append(dica, l[0][1].firstChild.fim); r.append(pe); abas(r, l, "Opções"); const diz = (e) => { const o = e.target.closest("[data-dica]"); if (o) dica.textContent = o.dataset.dica; }; for (const n of ["focusin", "click", "pointerover"]) r.addEventListener(n, diz); r.addEventListener("aba", () => { dica.textContent = ""; });
}
{ const v = $("#pViagem"); abas(v, [...v.children].map((e) => [e.dataset.n, e]), "A viagem"); }

// ---------- a coluna e as seções ----------
const pausa = $("#pausa"), nav = pausa.querySelector("nav"), rapidas = $("#acoes"), estreito = matchMedia("(max-width:700px)"), secoes = [...pausa.querySelectorAll(".pp")], itensNav = [...nav.querySelectorAll("[data-p]")]; let secao = "", ultimo = null, rapida = null;
function abre(p) { secao = p; pausa.classList.toggle("dentro", !!p); for (const b of itensNav) b.dataset.p === p ? b.setAttribute("aria-current", true) : b.removeAttribute("aria-current"); for (const s of secoes) { s.toggleAttribute("data-fora", s.id !== p); if (s.id === p) s.scrollTop = 0; } const b = itensNav.find((b) => b.dataset.p === p); $("#pTitulo").textContent = b ? b.textContent : ""; }
const entra = () => { const s = $("#" + secao), a = s.querySelector("[aria-selected=true]") || [...s.querySelectorAll("button,[tabindex='0']")].find((e) => e.offsetParent); if (a) a.focus(); else if (estreito.matches) $("#pVolta").focus(); };
for (const b of itensNav) b.onclick = (e) => { abre(b.dataset.p); if (!e.detail || estreito.matches) entra(); };
pausa.addEventListener("focusin", (e) => { const a = ultimo = e.target; if (rapidas.contains(a)) rapida = a; if (nav.contains(a) && !estreito.matches) abre(a.dataset.p || ""); });
$("#pVolta").onclick = () => sobe();
// Esc e B: das opções pra coluna. Devolve false quando já está nela, e aí quem chamou volta pro jogo
export function sobe() { if (!secao || nav.contains(document.activeElement) && !estreito.matches) return false; const b = itensNav.find((b) => b.dataset.p === secao); if (estreito.matches) abre(""); b.focus(); return true; }
// a seta foi apertada em r: devolve true se já resolveu, ou o pedaço da tela onde menu.js deve procurar o vizinho
export function zona(r, dx, dy) {
  const a = document.activeElement; if (dx && r.contains(a) && a.getAttribute("role") === "tab") { const v = dx > 0 ? a.nextSibling : a.previousSibling; if (v) { v.focus(); v.scrollIntoView({ block: "nearest", inline: "nearest" }); return true; } if (dx > 0 || r !== pausa || estreito.matches) return true; }
  if (r !== pausa) return r; if (!pausa.contains(a)) { (ultimo && ultimo.offsetParent && !ultimo.closest("[data-fora]") ? ultimo : $("#continuar")).focus(); return true; }
  const s = a.closest(".pp"); if (estreito.matches && secao) return pausa; if (s) return s;
  if (dx && rapidas.contains(a)) { const v = dx > 0 ? a.nextElementSibling : a.previousElementSibling; v && v.focus(); return true; } if (dx) { if (dx > 0 && a.dataset.p) { abre(a.dataset.p); entra(); } return true; }
  const l = [$("#continuar"), rapidas, ...itensNav.filter((b) => !b.hidden), $("#bMenu")], v = l[(l.indexOf(rapidas.contains(a) ? rapidas : a) + dy + l.length) % l.length]; (v === rapidas ? rapida || v.firstElementChild : v).focus(); return true;
}
// LB e RB trocam de aba
export function aba(d) { const t = [...document.querySelectorAll("#pausa:not([hidden]) .pp:not([data-fora]) .abas,#tOpcoes:not([hidden]) .abas")].find((t) => t.offsetParent), a = t && t.querySelector("[aria-selected=true]"), v = a && (d > 0 ? a.nextSibling : a.previousSibling); if (v) v.focus(); }

// j: J, corrida, camera (nome da câmera de agora). Tudo aqui só roda na hora em que a pausa abre ou fecha
export function criarPausa(j) {
  const { J, corrida } = j, radio = $("#rPainel"), dica = $("#pDica"), sg = () => J.lado === "sg", DICA = { bPista: "Voltar pra pista, no sentido certo", auto: "Piloto automático segue o GPS", bMapa: "Mapa com a rota", bGaragem: "Trocar de carro, pintura e nome" }, diz = (e) => { const b = e.target.closest("#acoes button"); dica.textContent = b ? DICA[b.id] || "Câmera: " + j.camera() : ""; };
  for (const n of ["pointerover", "focusin", "click"]) nav.addEventListener(n, diz);
  { const m = $("#pManobras:not(.pp)"), p = $("#pManobras.pp"); if (m) { p.append(...m.childNodes); m.remove(); } }
  function abriu() {
    const p = corrida.prog.le(J.lado), a = corrida.prog.andou(p), v = j.viagem(), c = $("#pViagem .via"); $("#pSub").textContent = corrida.on ? `Corrida ${corrida.corr + 1}, ${corrida.def.nome}. ${corrida.riv.length ? `Você está em ${corrida.pos}º` : "Contra o relógio"}` : v ? `De ${v[0]} até ${v[1]}` : `${a} de ${corrida.META} km até ${j.chegada()}`;
    c.style.setProperty("--f", v ? $("#barra").style.getPropertyValue("--f") || 0 : a / corrida.META); c.firstChild.textContent = v ? v[0] : sg() ? "São Gonçalo" : "Feira de Santana"; c.lastChild.lastChild.textContent = v ? v[1] : sg() ? "Feira de Santana" : "São Gonçalo";
    $("#nManobras").hidden = !$("#pManobras").childElementCount; $("#pRadio").append(radio); radio.hidden = false; atualiza(); dica.textContent = ""; if (!pausa.contains(document.activeElement)) { abre(""); $("#continuar").focus({ preventScroll: true }); }
  }
  // o mesmo painel de rádio serve pra tecla B, dirigindo, e pra pausa
  function fechou() { radio.hidden = true; document.body.append(radio); }
  new MutationObserver(() => pausa.hidden ? fechou() : abriu()).observe(pausa, { attributeFilter: ["hidden"] });
  // saiu do mapa ou da foto: o marcador volta pra onde estava
  const fora = new MutationObserver(([{ target: t }]) => { if (pausa.hidden) return; if (!t.hidden) { if (t.id === "postal") $("#guardaFoto").focus(); } else if (ultimo && ultimo.offsetParent) ultimo.focus(); }); for (const s of ["#postal", "#mapa"]) fora.observe($(s), { attributeFilter: ["hidden"] });
}
