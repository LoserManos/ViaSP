"""A SPTrans simulada (ISS-23/ISS-31) responde como a Olho Vivo em cada modo."""

import httpx
import pytest

from app.dominio import EstadoConsulta
from app.excecoes import ErroAutenticacaoSPTrans, ErroSPTrans, SPTransIndisponivel
from app.servicos import ClienteSPTrans
from tests.sptrans_simulada import criar_app

BASE_URL = "http://sptrans-simulada/v2.1"


@pytest.fixture
def simulada():
    return criar_app(atraso_lento_segundos=0)


@pytest.fixture
async def controle(simulada):
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=simulada), base_url="http://sptrans-simulada") as c:
        yield c


@pytest.fixture
async def cliente(simulada):
    cliente = ClienteSPTrans(token="token-teste", base_url=BASE_URL, transport=httpx.ASGITransport(app=simulada))
    yield cliente
    await cliente.fechar()


async def test_modo_normal_devolve_as_respostas_reais(cliente):
    consulta = await cliente.obter_previsoes(440016921, 485)
    linhas = await cliente.buscar_linhas_com_previsao(440016921)
    paradas = await cliente.buscar_paradas(2506)

    assert consulta.estado == EstadoConsulta.SUCESSO
    assert consulta.horario_referencia == "13:25"
    assert {linha.numero for linha in linhas} >= {"702C-10", "8705-10"}
    assert len(paradas) == 13


async def test_modo_sem_previsao(cliente, controle):
    await controle.put("/controle/modo/sem_previsao")

    consulta = await cliente.obter_previsoes(440016921, 485)

    assert consulta.estado == EstadoConsulta.SEM_PREVISAO
    assert consulta.previsoes == []


@pytest.mark.parametrize(
    ("modo", "excecao"),
    [
        ("indisponivel", SPTransIndisponivel),
        ("resposta_inesperada", ErroSPTrans),
        ("autenticacao", ErroAutenticacaoSPTrans),
    ],
)
async def test_modos_de_falha(cliente, controle, modo, excecao):
    await controle.put(f"/controle/modo/{modo}")

    with pytest.raises(excecao):
        await cliente.obter_previsoes(440016921, 485)


async def test_modo_lento_atrasa_mas_responde(cliente, controle):
    await controle.put("/controle/modo/lento")

    consulta = await cliente.obter_previsoes(440016921, 485)

    assert consulta.estado == EstadoConsulta.SUCESSO


async def test_controle_informa_e_valida_o_modo(controle):
    assert (await controle.get("/controle/modo")).json()["modo"] == "normal"
    assert (await controle.put("/controle/modo/inexistente")).status_code == 404
