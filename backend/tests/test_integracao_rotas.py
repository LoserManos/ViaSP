"""ISS-29.3: integração das rotas com a pilha real (rota → ServicoConsulta → ClienteSPTrans).

Só a SPTrans é simulada, com as respostas reais gravadas no spike da ISS-03
(tests/fixtures). Cobre um cenário por critério da US08: sucesso, sem previsão
e cada tipo de falha (indisponibilidade, tempo esgotado, rede, autenticação e
resposta inesperada), além do dado desatualizado quando a SPTrans cai.
"""

from pathlib import Path

import httpx
import pytest

from app.api.dependencias import get_servico_consulta
from app.servicos import ClienteSPTrans, ServicoConsulta

FIXTURES = Path(__file__).parent / "fixtures"
BASE_URL = "http://sptrans.teste/v2.1"
TOKEN = "token-de-teste-123"


def _fixture(nome: str) -> str:
    return (FIXTURES / nome).read_text(encoding="utf-8")


def _json(texto: str) -> httpx.Response:
    return httpx.Response(200, text=texto, headers={"Content-Type": "application/json"})


def _falha_indisponivel(_request):
    return httpx.Response(503, text="Service Unavailable")


def _falha_tempo_esgotado(request):
    raise httpx.ReadTimeout("tempo esgotado", request=request)


def _falha_rede(request):
    raise httpx.ConnectError("sem rede", request=request)


def _falha_resposta_inesperada(_request):
    return httpx.Response(400, text="Bad Request")


class SPTransSimulada:
    """Responde como a API Olho Vivo; `falha` substitui as consultas (não o login)."""

    def __init__(self) -> None:
        self.login_aceito = True
        self.falha = None
        self.respostas = {
            "/Previsao": _fixture("previsao_parada.json"),
            "/Previsao/Parada": _fixture("previsao_parada.json"),
            "/Parada/BuscarParadasPorLinha": _fixture("paradas_por_linha.json"),
            "/Linha/Buscar": "[]",
        }

    def __call__(self, request: httpx.Request) -> httpx.Response:
        caminho = request.url.path.removeprefix("/v2.1")
        if caminho == "/Login/Autenticar":
            return httpx.Response(200, text="true" if self.login_aceito else "false")
        if self.falha is not None:
            return self.falha(request)
        if caminho in self.respostas:
            return _json(self.respostas[caminho])
        return httpx.Response(404)


@pytest.fixture
def relogio():
    return [1000.0]


@pytest.fixture
def sptrans():
    return SPTransSimulada()


@pytest.fixture
def client(criar_client, sptrans, relogio):
    client = criar_client()
    cliente = ClienteSPTrans(token=TOKEN, base_url=BASE_URL, transport=httpx.MockTransport(sptrans))
    servico = ServicoConsulta(
        cliente,
        repositorio_paradas=client.app.state.repositorio_paradas,
        relogio=lambda: relogio[0],
    )
    client.app.dependency_overrides[get_servico_consulta] = lambda: servico
    yield client
    client.app.dependency_overrides.clear()


FALHAS = {
    "sptrans_indisponivel": _falha_indisponivel,
    "tempo_esgotado": _falha_tempo_esgotado,
    "sem_rede": _falha_rede,
    "resposta_inesperada": _falha_resposta_inesperada,
}


# --- GET /api/previsoes (US06, US07, US08) ---


def test_previsoes_sucesso_com_resposta_real(client):
    resposta = client.get("/api/previsoes", params={"codigo_linha": 485})

    assert resposta.status_code == 200
    assert resposta.headers["X-Dados-Desatualizados"] == "false"
    corpo = resposta.json()
    assert corpo["estado"] == "sucesso"
    assert corpo["mensagem_erro"] == ""
    assert corpo["desatualizado"] is False
    assert corpo["horario_referencia"] == "13:25"
    assert corpo["linha"]["numero"] == "702C-10"
    horarios = [p["horario_previsto"] for p in corpo["previsoes"]]
    assert horarios == sorted(horarios)
    assert corpo["previsoes"][0] == {"horario_previsto": "13:26", "veiculo": {"prefixo": "81506"}}


def test_previsoes_sem_onibus_a_caminho(client, sptrans):
    sptrans.respostas["/Previsao"] = _fixture("previsao_parada_nula.json")

    corpo = client.get("/api/previsoes", params={"codigo_linha": 485}).json()

    assert corpo["estado"] == "sem_previsao"
    assert corpo["previsoes"] == []
    assert corpo["mensagem_erro"] == ""
    assert corpo["horario_referencia"] == "14:09"


@pytest.mark.parametrize("falha", FALHAS.values(), ids=FALHAS.keys())
def test_previsoes_falha_da_sptrans_vira_estado_falha(client, sptrans, falha):
    sptrans.falha = falha

    resposta = client.get("/api/previsoes", params={"codigo_linha": 485})

    assert resposta.status_code == 200
    corpo = resposta.json()
    assert corpo["estado"] == "falha"
    assert corpo["previsoes"] == []
    assert corpo["mensagem_erro"]
    assert TOKEN not in resposta.text


def test_previsoes_falha_de_autenticacao_vira_estado_falha(client, sptrans):
    sptrans.login_aceito = False

    resposta = client.get("/api/previsoes", params={"codigo_linha": 485})

    corpo = resposta.json()
    assert resposta.status_code == 200
    assert corpo["estado"] == "falha"
    assert "erro de comunicação" in corpo["mensagem_erro"]
    assert TOKEN not in resposta.text


def test_previsoes_mantem_o_ultimo_dado_marcado_como_desatualizado_quando_a_sptrans_cai(client, sptrans, relogio):
    primeira = client.get("/api/previsoes", params={"codigo_linha": 485}).json()

    relogio[0] += 60  # passa do TTL das previsões
    sptrans.falha = _falha_indisponivel
    resposta = client.get("/api/previsoes", params={"codigo_linha": 485})

    corpo = resposta.json()
    assert resposta.headers["X-Dados-Desatualizados"] == "true"
    assert corpo["desatualizado"] is True
    assert corpo["estado"] == "sucesso"
    assert corpo["previsoes"] == primeira["previsoes"]
    assert "indisponível" in corpo["mensagem_erro"]

    sptrans.falha = None
    relogio[0] += 60
    recuperada = client.get("/api/previsoes", params={"codigo_linha": 485})
    assert recuperada.headers["X-Dados-Desatualizados"] == "false"
    assert recuperada.json()["desatualizado"] is False


# --- GET /api/linhas/{codigo}/paradas (US03, US08) ---


def test_paradas_da_linha_com_resposta_real(client):
    resposta = client.get("/api/linhas/2506/paradas")

    assert resposta.status_code == 200
    paradas = resposta.json()
    assert len(paradas) == 13
    assert paradas[0]["nome"] == "BABY BARIONY C/B"


@pytest.mark.parametrize(
    ("falha", "status", "codigo"),
    [
        (_falha_indisponivel, 503, "sptrans_indisponivel"),
        (_falha_tempo_esgotado, 503, "sptrans_indisponivel"),
        (_falha_rede, 503, "sptrans_indisponivel"),
        (_falha_resposta_inesperada, 502, "erro_sptrans"),
    ],
    ids=["sptrans_indisponivel", "tempo_esgotado", "sem_rede", "resposta_inesperada"],
)
def test_paradas_da_linha_falha_sem_cache_segue_formato_padrao(client, sptrans, falha, status, codigo):
    sptrans.falha = falha

    resposta = client.get("/api/linhas/2506/paradas")

    assert resposta.status_code == status
    assert resposta.json()["codigo"] == codigo
    assert resposta.json()["tentar_novamente"] is True
    assert TOKEN not in resposta.text


def test_paradas_da_linha_falha_de_autenticacao(client, sptrans):
    sptrans.login_aceito = False

    resposta = client.get("/api/linhas/2506/paradas")

    assert resposta.status_code == 502
    assert resposta.json()["codigo"] == "erro_autenticacao"
    assert TOKEN not in resposta.text


# --- GET /api/linhas (US01, US02) ---


def test_linhas_do_ponto_com_resposta_real(client):
    resposta = client.get("/api/linhas")

    assert resposta.status_code == 200
    numeros = {linha["numero"] for linha in resposta.json()}
    assert {"702C-10", "8705-10", "178L-10"} <= numeros


def test_linhas_do_ponto_filtradas_pela_busca(client):
    linhas = client.get("/api/linhas", params={"termo": "702c"}).json()

    assert linhas
    assert all(linha["numero"].startswith("702C") for linha in linhas)


def test_log_de_uso_registra_a_parada_do_totem_e_a_falha_atendida_pelo_cache(client, sptrans, relogio):
    from app.persistencia import conectar

    client.get("/api/previsoes", params={"codigo_linha": 485})
    relogio[0] += 60
    sptrans.falha = _falha_indisponivel
    client.get("/api/previsoes", params={"codigo_linha": 485})

    caminho_banco = client.app.state.repositorio_logs._caminho
    with conectar(caminho_banco) as conexao:
        logs = conexao.execute("SELECT codigo_parada, estado, desatualizado FROM log_consulta ORDER BY id").fetchall()

    # A resposta da SPTrans traz outra parada (260015039); o log usa a do totem
    assert [tuple(r) for r in logs] == [(440016921, "sucesso", 0), (440016921, "falha", 1)]
