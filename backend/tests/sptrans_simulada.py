"""SPTrans simulada para rodar o totem completo sem a API Olho Vivo real.

Responde como a Olho Vivo (`/v2.1/...`) usando as respostas reais gravadas em
tests/fixtures e permite forçar cada falha da US08. Usada na validação do MVP
(ISS-23) e nos testes de aceitação com Playwright (ISS-31).

Subir (de dentro de backend/):

    python -m tests.sptrans_simulada --porta 9100

e apontar o backend para ela: SPTRANS_BASE_URL=http://127.0.0.1:9100/v2.1 e
qualquer SPTRANS_TOKEN não vazio.

Trocar o comportamento em tempo de execução:

    curl -X PUT 127.0.0.1:9100/controle/modo/indisponivel

Modos: normal, sem_previsao, indisponivel, lento, autenticacao, resposta_inesperada.
"""

import argparse
import asyncio
import json
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse, PlainTextResponse

FIXTURES = Path(__file__).parent / "fixtures"
MODOS = ("normal", "sem_previsao", "indisponivel", "lento", "autenticacao", "resposta_inesperada")


def _fixture(nome: str):
    return json.loads((FIXTURES / nome).read_text(encoding="utf-8"))


def criar_app(atraso_lento_segundos: float = 40.0) -> FastAPI:
    app = FastAPI(title="SPTrans simulada (testes do ViaSP)")
    estado = {"modo": "normal"}

    async def _responder(fixture: str, fixture_sem_previsao: str | None = None):
        modo = estado["modo"]
        if modo == "autenticacao":
            return JSONResponse({"Message": "Authorization has been denied for this request."}, status_code=401)
        if modo == "indisponivel":
            return PlainTextResponse("Service Unavailable", status_code=503)
        if modo == "resposta_inesperada":
            return PlainTextResponse("Bad Request", status_code=400)
        if modo == "lento":
            await asyncio.sleep(atraso_lento_segundos)
        if modo == "sem_previsao" and fixture_sem_previsao:
            return JSONResponse(_fixture(fixture_sem_previsao))
        return JSONResponse(_fixture(fixture))

    @app.get("/controle/modo")
    async def modo_atual():
        return {"modo": estado["modo"], "modos": MODOS}

    @app.put("/controle/modo/{modo}")
    async def trocar_modo(modo: str):
        if modo not in MODOS:
            raise HTTPException(status_code=404, detail=f"Modo desconhecido. Use um de: {', '.join(MODOS)}")
        estado["modo"] = modo
        return {"modo": modo}

    @app.post("/v2.1/Login/Autenticar")
    async def autenticar(token: str = ""):
        aceito = bool(token.strip()) and estado["modo"] != "autenticacao"
        return JSONResponse(aceito)

    @app.get("/v2.1/Previsao/Parada")
    async def previsao_parada(codigoParada: int):  # noqa: N803 (nome do parâmetro da Olho Vivo)
        return await _responder("previsao_parada.json", "previsao_parada_nula.json")

    @app.get("/v2.1/Previsao")
    async def previsao(codigoParada: int, codigoLinha: int):  # noqa: N803
        return await _responder("previsao_parada.json", "previsao_parada_nula.json")

    @app.get("/v2.1/Parada/BuscarParadasPorLinha")
    async def paradas_por_linha(codigoLinha: int):  # noqa: N803
        return await _responder("paradas_por_linha.json")

    @app.get("/v2.1/Linha/Buscar")
    async def buscar_linhas(termosBusca: str = ""):  # noqa: N803
        return await _responder("linha_buscar.json")

    @app.get("/v2.1/Parada/Buscar")
    async def buscar_paradas(termosBusca: str = ""):  # noqa: N803
        return await _responder("parada_buscar.json")

    return app


def main(argumentos: list[str] | None = None) -> None:
    import uvicorn

    parser = argparse.ArgumentParser(prog="python -m tests.sptrans_simulada", description=__doc__.splitlines()[0])
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--porta", type=int, default=9100)
    parser.add_argument("--atraso-lento", type=float, default=40.0, help="segundos de espera no modo 'lento'")
    opcoes = parser.parse_args(argumentos)
    uvicorn.run(criar_app(opcoes.atraso_lento), host=opcoes.host, port=opcoes.porta)


if __name__ == "__main__":
    main()
