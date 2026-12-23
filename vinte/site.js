const $ = (s) => document.querySelector(s);
const CORES = ["cereja", "rosa", "vinho", "perola", "cromo"];
const TINTA = { cereja: "#ff5a73", rosa: "#ff8fbd", vinho: "#b0244f", perola: "#fff", cromo: "#d8cadd" };
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sorteio = (a, b) => a + Math.random() * (b - a);

function soltar(qtd, umaVez) {
  for (let i = 0; i < qtd; i++) {
    const d = document.createElement("div"), longe = !umaVez && i % 3 === 0;
    d.className = "sobe";
    const t = umaVez ? sorteio(4, 8) : sorteio(16, 30);
    // os da frente ficam nas bordas, pra não atrapalhar a leitura
    const x = umaVez || longe ? sorteio(0, 88) : innerWidth < 760 ? (i % 2 ? sorteio(-19, -11) : sorteio(90, 97)) : i % 2 ? sorteio(-4, 3) : sorteio(91, 97);
    d.style.cssText = `--x:${x}%;--w:${longe ? 46 : sorteio(74, 128)}px;--t:${t}s;--d:${umaVez ? sorteio(0, 1.6) : -sorteio(0, t)}s;--y:${sorteio(0, 90)}%` +
      (longe ? ";filter:blur(3px);opacity:.6" : "");
    d.innerHTML = `<img src="img/balao-${CORES[i % 5]}.png" alt="">`;
    if (umaVez) { if (calmo) continue; d.style.animationIterationCount = 1; d.onanimationend = (e) => e.target === d && d.remove(); }
    $(umaVez ? "#festa" : "#ceu").append(d);
  }
}

function estourar(el, cor) {
  navigator.vibrate?.(18);
  if (calmo) return;
  const r = el.getBoundingClientRect(), n = r.width > 150 ? 40 : 18;
  for (let i = 0; i < n; i++) {
    const c = document.createElement("i"), a = sorteio(0, 6.28), v = sorteio(.5, 1.3) * Math.max(r.width, 90);
    c.className = "caco";
    c.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:linear-gradient(135deg,#fff,${TINTA[cor]} 40%)`;
    document.body.append(c);
    c.animate([{ transform: "scale(1.4)" }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v}px) rotate(${sorteio(-300, 300)}deg)`, offset: .45, easing: "ease-in" },
      { transform: `translate(${Math.cos(a) * v * 1.2}px,${Math.sin(a) * v + 220}px) rotate(500deg) scale(.4)`, opacity: 0 }], { duration: sorteio(700, 1200), easing: "cubic-bezier(.1,.8,.3,1)" }).onfinish = () => c.remove();
  }
}

// Abre o conteúdo: PBKDF2 + AES-GCM (mesmo esquema do montar.py)
async function decifrar(senha) {
  const b = new Uint8Array(await (await fetch("carta.bin")).arrayBuffer());
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha.trim().toLowerCase()), "PBKDF2", false, ["deriveKey"]);
  const k = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: b.slice(0, 16), iterations: 600000 }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(16, 28) }, k, b.slice(28)));
}

function ligar() {
  const cores = ["cereja", "perola", "rosa", "cromo", "vinho"];
  const recados = JSON.parse($("#recados").textContent);
  let n = 0;
  for (let i = 0; i < 20; i++) {
    const b = document.createElement("button"), cor = cores[(i * 2 + (i >> 2)) % 5];
    b.style.cssText = `--y:${[0, 14, -6, 9][i % 4]}px;--r:${[-7, 4, -3, 8][(i + (i >> 2)) % 4]}deg`;
    b.setAttribute("aria-label", "Estourar balão " + (i + 1));
    b.innerHTML = `<img src="img/balao-${cor}.png" alt="">`;
    b.onclick = () => {
      estourar(b, cor);
      $("#recado").textContent = recados[n++];
      b.dataset.n = n; b.disabled = true;
      if (n === 20) soltar(24, true);
    };
    $("#campo").append(b);
  }
  document.querySelectorAll("figure").forEach((f, i) => [0, 1].forEach((j) => {
    const p = document.createElement("div");
    p.className = "preso"; p.style.cssText = `${i % 2 ? "left" : "right"}:${8 + j * 60}px;${j ? "margin-bottom:-14px;z-index:0" : ""}`;
    p.innerHTML = `<img src="img/balao-${cores[(i * 2 + j) % 5]}.png" alt="">`;
    f.prepend(p);
  }));
  $("#soprar").onclick = () => {
    if ($(".apagada")) return;
    $("#soprar").classList.add("apagada");
    $("#pedido").textContent = "Pedido feito";
    $("#dica").textContent = $("#dica").dataset.depois;
    soltar(36, true);
  };
}

const porta = $("#porta"), form = $("#porta form"), convite = $("#convite");
let html = null, abrindo = false, pronto;

function carregar() {
  // tira qualquer caractere que o app de mensagem grude no fim do link
  const s = (location.hash.toLowerCase().match(/[a-z0-9]+(-[a-z0-9]+)*/) || [""])[0];
  pronto = (async () => {
    if (s) try { html = await decifrar(s); } catch { }
    form.hidden = !!html;
    convite.textContent = html ? "Toca na tela pra estourar" : "Escreve a senha pra abrir";
  })();
}
async function entrar() {
  if (abrindo || !porta.isConnected) return;
  abrindo = true;
  if (!html && form.hidden) convite.textContent = "Enchendo os balões…";
  await pronto;
  abrindo = false;
  if (!html) return $("#senha").focus();
  estourar($("#abrir"), "rosa");
  $("main").innerHTML = html; ligar(); porta.remove();
  document.body.classList.remove("fechado"); scrollTo(0, 0); soltar(22, true);
}
porta.onclick = (e) => { if (!e.target.closest("form")) entrar(); };
form.onsubmit = async (e) => {
  e.preventDefault(); $("#erro").textContent = "Abrindo…";
  try { html = await decifrar($("#senha").value); entrar(); } catch { $("#erro").textContent = "Não é essa. Confere as letras e os tracinhos."; }
};
addEventListener("hashchange", () => porta.isConnected && carregar());
soltar(innerWidth < 760 ? 12 : 20);
carregar();
