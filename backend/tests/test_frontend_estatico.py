"""ISS-22.1: o backend serve o build do frontend na mesma origem da API."""

import pytest


@pytest.fixture
def dist(tmp_path):
    pasta = tmp_path / "dist"
    (pasta / "assets").mkdir(parents=True)
    (pasta / "index.html").write_text("<!doctype html><title>ViaSP — Totem Interativo</title>", encoding="utf-8")
    (pasta / "assets" / "app.js").write_text("console.log('totem')", encoding="utf-8")
    return pasta


def test_raiz_serve_o_index_do_frontend(criar_client, dist):
    client = criar_client(FRONTEND_DIST_CAMINHO=str(dist))

    resposta = client.get("/")

    assert resposta.status_code == 200
    assert resposta.headers["content-type"].startswith("text/html")
    assert "ViaSP" in resposta.text


def test_serve_os_arquivos_estaticos_do_build(criar_client, dist):
    client = criar_client(FRONTEND_DIST_CAMINHO=str(dist))

    resposta = client.get("/assets/app.js")

    assert resposta.status_code == 200
    assert "totem" in resposta.text


def test_rotas_da_api_tem_prioridade_sobre_o_frontend(criar_client, dist):
    client = criar_client(FRONTEND_DIST_CAMINHO=str(dist))

    resposta = client.get("/api/saude")

    assert resposta.status_code == 200
    assert resposta.headers["content-type"].startswith("application/json")


def test_sem_build_do_frontend_sobe_so_a_api(criar_client, tmp_path):
    client = criar_client(FRONTEND_DIST_CAMINHO=str(tmp_path / "inexistente"))

    assert client.get("/").status_code == 404
    assert client.get("/api/saude").status_code == 200
