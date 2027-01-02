import { Peer } from "peerjs";
// Conexão direta entre dois navegadores. Quem chega primeiro na sala fica com a ponta "sg" e espera; o outro pega "fs" e liga. Se cair, tenta de novo.
export class Rede {
  constructor(sala, ev) { Object.assign(this, { sala, lado: "sg", ev, viva: true, ult: 0, cheia: 0 }); this.abrir(); this.t = setInterval(() => this.tick(), 4000); }
  id(l) { return "me-espera-na-br-" + this.sala.toLowerCase() + "-" + l; }
  abrir() { this.peer = new Peer(this.id(this.lado), window.__PEER || {}); const p = this.peer; p.on("open", () => { this.ok = true; this.cheia = 0; this.ev.estado("esperando"); this.tick(); }); p.on("connection", (c) => this.ligar(c)); p.on("disconnected", () => { this.ok = false; }); p.on("error", (e) => { if (e.type === "peer-unavailable") return; if (e.type === "unavailable-id") { this.lado = this.lado === "sg" ? "fs" : "sg"; if (++this.cheia > 3) this.ev.estado("ocupado"); } else this.ev.estado("semrede"); if (e.type !== "webrtc") { this.ok = false; p.destroy(); } }); }
  ligar(c) { c.on("open", () => { if (this.c && this.c !== c) this.c.close(); this.c = c; this.ult = performance.now(); this.ev.estado("conectado"); this.ev.entrou(); }); c.on("data", (d) => { if (!d || typeof d !== "object") return; this.ult = performance.now(); try { this.ev.dado(d); } catch { } }); c.on("close", () => { if (this.c === c) { this.c = null; this.ev.estado("esperando"); this.ev.saiu(); } }); }
  tick() { if (this.c && performance.now() - this.ult > 14000) { this.c.close(); this.c = null; this.ev.estado("esperando"); this.ev.saiu(); } if (this.peer.destroyed) return this.abrir(); if (!this.ok && this.peer.disconnected) { try { this.peer.reconnect(); } catch { } return; } if (this.ok && !this.c && this.lado === "fs") this.ligar(this.peer.connect(this.id("sg"), { reliable: true })); }
  envia(d) { if (this.c && this.c.open) this.c.send(d); }
}
