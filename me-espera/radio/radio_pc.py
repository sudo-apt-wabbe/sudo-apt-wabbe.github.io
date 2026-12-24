"""Rádio do PC para o jogo Me Espera na BR (Windows 10 ou 11, Python 3.11+).

Conta pro jogo qual música está tocando (Spotify, YouTube no navegador etc.)
e deixa pausar ou pular. Só funciona neste computador e só responde ao jogo.

    pip install winrt-runtime winrt-Windows.Media.Control winrt-Windows.Foundation winrt-Windows.Foundation.Collections winrt-Windows.Storage.Streams
    python radio_pc.py
"""
import asyncio
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORTA = 8765
PERMITIDOS = {"https://sudo-apt-wabbe.github.io"}
ACOES = {
    "tocar": "try_toggle_play_pause_async",
    "proxima": "try_skip_next_async",
    "anterior": "try_skip_previous_async",
}


async def sessao():
    from winrt.windows.media.control import (
        GlobalSystemMediaTransportControlsSessionManager as Gerente,
    )
    return (await Gerente.request_async()).get_current_session()


async def agora():
    s = await sessao()
    if s is None:
        return {"tocando": False, "titulo": "", "artista": "", "app": ""}
    m = await s.try_get_media_properties_async()
    estado = s.get_playback_info().playback_status
    return {
        "tocando": int(estado) == 4,  # 4 = PLAYING
        "titulo": m.title or "",
        "artista": m.artist or "",
        "app": (s.source_app_user_model_id or "").split("!")[-1].replace(".exe", ""),
    }


async def agir(nome):
    s = await sessao()
    return bool(s and await getattr(s, ACOES[nome])())


class Resposta(BaseHTTPRequestHandler):
    def permitido(self):
        return self.headers.get("Origin") in PERMITIDOS

    def enviar(self, codigo, dados=None):
        corpo = json.dumps(dados or {}, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        if self.permitido():
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Access-Control-Allow-Methods", "GET, POST")
            self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Vary", "Origin")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def executar(self, tarefa):
        try:
            self.enviar(200, asyncio.run(tarefa))
        except Exception as erro:  # não derruba o programa se um app falhar
            print("Erro ao ler a música:", erro)
            self.enviar(500, {"erro": "não consegui ler a música"})

    def do_OPTIONS(self):
        self.enviar(204 if self.permitido() else 403)

    def do_GET(self):
        if not self.permitido():
            return self.enviar(403)
        if self.path != "/agora":
            return self.enviar(404)
        self.executar(agora())

    def do_POST(self):
        if not self.permitido():
            return self.enviar(403)
        nome = self.path.strip("/")
        if nome not in ACOES:
            return self.enviar(404)

        async def fazer():
            return {"ok": await agir(nome)}

        self.executar(fazer())

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    print("Rádio do PC ligada. Deixa esta janela aberta enquanto joga (Ctrl+C fecha).")
    try:
        ThreadingHTTPServer(("127.0.0.1", PORTA), Resposta).serve_forever()
    except KeyboardInterrupt:
        print("Rádio desligada.")
