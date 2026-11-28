"""ISS-29.4: contrato com a API Olho Vivo real.

Marcado com `integration`: fica fora da execução padrão e do CI. Para rodar,
com SPTRANS_TOKEN no backend/.env (ou no ambiente):

    pytest -m integration -v

Cada execução deve ser registrada no relatório de testes como evidência da
integração (docs/qualidade/plano-de-testes.md, seção 6).
"""

import re

import pytest

from app.config import Settings
from app.dominio import ConsultaPrevisao, EstadoConsulta
from app.servicos import ClienteSPTrans

pytestmark = pytest.mark.integration

HORARIO = re.compile(r"^\d{2}:\d{2}$")


@pytest.fixture
def configuracao() -> Settings:
    configuracao = Settings()
    if not configuracao.sptrans_token.strip():
        pytest.skip("SPTRANS_TOKEN não configurado; o teste de contrato precisa da API real.")
    return configuracao


@pytest.fixture
async def cliente(configuracao):
    cliente = ClienteSPTrans(
        token=configuracao.sptrans_token,
        base_url=configuracao.sptrans_base_url,
        timeout=configuracao.sptrans_timeout_segundos,
    )
    yield cliente
    await cliente.fechar()


async def test_autentica_com_o_token_configurado(cliente):
    await cliente.autenticar()


async def test_busca_de_linhas_devolve_linhas_validas(cliente):
    linhas = await cliente.buscar_linhas("8000")

    assert linhas, "A busca por '8000' deveria encontrar ao menos uma linha"
    for linha in linhas:
        assert linha.codigo > 0
        assert linha.numero.startswith("8000")
        assert linha.sentido in (1, 2)


async def test_paradas_de_uma_linha_tem_codigo_e_coordenadas(cliente):
    linha = (await cliente.buscar_linhas("8000"))[0]

    paradas = await cliente.buscar_paradas(linha.codigo)

    assert paradas, f"A linha {linha.numero} deveria ter paradas"
    for parada in paradas:
        assert parada.codigo > 0
        assert -24.1 < parada.latitude < -23.3
        assert -47.0 < parada.longitude < -46.3


async def test_previsoes_da_parada_do_totem_seguem_o_formato_esperado(cliente, configuracao):
    if configuracao.parada_codigo <= 0:
        pytest.skip("PARADA_CODIGO não configurado.")

    linhas = await cliente.buscar_linhas_com_previsao(configuracao.parada_codigo)
    if not linhas:
        pytest.skip("Nenhum ônibus a caminho da parada agora (ex.: madrugada); repita em horário de operação.")

    consulta = await cliente.obter_previsoes(configuracao.parada_codigo, linhas[0].codigo)

    assert isinstance(consulta, ConsultaPrevisao)
    assert consulta.estado in (EstadoConsulta.SUCESSO, EstadoConsulta.SEM_PREVISAO)
    assert HORARIO.match(consulta.horario_referencia)
    for previsao in consulta.previsoes:
        assert HORARIO.match(previsao.horario_previsto)
        assert previsao.veiculo.prefixo
