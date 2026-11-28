import zipfile

import pytest

from app.persistencia import RepositorioParadas, inicializar_banco
from tests.conftest import GTFS_TESTE


@pytest.fixture
def repositorio(tmp_path):
    caminho = str(tmp_path / "x.db")
    inicializar_banco(caminho)
    return RepositorioParadas(caminho)


def test_importa_stops_de_uma_pasta(repositorio):
    assert repositorio.importar_gtfs(GTFS_TESTE) == 4
    assert repositorio.contar() == 4

    parada = repositorio.buscar(440016921)
    assert parada.nome == "Av. Paulista, 2027"
    # O marcador "Ref.:" do GTFS é removido
    assert parada.endereco == "R Padre Joao Manuel/ R Augusta -- Conjunto Nacional"
    assert repositorio.buscar(440015007).endereco == (
        "Av. Rebouças, 540 · R Doutor Ovidio Pires De Campos/ R Melo Alves"
    )
    assert (parada.latitude, parada.longitude) == (-23.558947, -46.659585)


def test_importa_stops_de_um_zip(repositorio, tmp_path):
    caminho_zip = tmp_path / "gtfs.zip"
    with zipfile.ZipFile(caminho_zip, "w") as arquivo_zip:
        arquivo_zip.write(GTFS_TESTE / "stops.txt", "stops.txt")

    assert repositorio.importar_gtfs(caminho_zip) == 4


def test_reimportar_substitui_as_paradas(repositorio):
    repositorio.importar_gtfs(GTFS_TESTE)
    repositorio.importar_gtfs(GTFS_TESTE)
    assert repositorio.contar() == 4


def test_gtfs_inexistente(repositorio, tmp_path):
    with pytest.raises(FileNotFoundError):
        repositorio.importar_gtfs(tmp_path / "nao-existe")


def test_parada_desconhecida(repositorio):
    repositorio.importar_gtfs(GTFS_TESTE)
    assert repositorio.buscar(1) is None


def test_buscar_na_area(repositorio):
    repositorio.importar_gtfs(GTFS_TESTE)

    # Retângulo em volta da Paulista e da Rebouças, sem Clínicas e Vila Madalena (metrô)
    paradas = repositorio.buscar_na_area(-23.56, -23.557, -46.668, -46.659, limite=10)
    assert [p.codigo for p in paradas] == [440015007, 440016921]

    assert len(repositorio.buscar_na_area(-24, -23, -47, -46, limite=2)) == 2


GTFS_ITINERARIO = GTFS_TESTE.parent / "gtfs_itinerario"


@pytest.fixture
def repositorio_com_itinerarios(repositorio):
    repositorio.importar_gtfs(GTFS_ITINERARIO)
    return repositorio


def _codigos(paradas):
    return [p.codigo for p in paradas]


def test_importa_viagens_e_itinerarios_ignorando_linhas_invalidas(repositorio):
    assert repositorio.contar_viagens() == 0

    assert repositorio.importar_gtfs(GTFS_ITINERARIO) == 4

    assert repositorio.contar_viagens() == 3
    # A linha com stop_id "abc" no stop_times.txt é descartada
    assert _codigos(repositorio.buscar_itinerario_linha("8000-10", sentido=1)) == [18848, 440015007, 440016921]


def test_importa_viagens_e_itinerarios_de_um_zip(repositorio, tmp_path):
    caminho_zip = tmp_path / "gtfs.zip"
    with zipfile.ZipFile(caminho_zip, "w") as arquivo_zip:
        for nome in ("stops.txt", "trips.txt", "stop_times.txt"):
            arquivo_zip.write(GTFS_ITINERARIO / nome, nome)

    repositorio.importar_gtfs(caminho_zip)

    assert repositorio.contar_viagens() == 3
    assert _codigos(repositorio.buscar_itinerario_linha("702C-10")) == [440016921, 18849]


def test_importa_direto_do_arquivo_stops(repositorio):
    assert repositorio.importar_gtfs(GTFS_TESTE / "stops.txt") == 4
    assert repositorio.contar_viagens() == 0


def test_descarta_paradas_com_campos_invalidos(repositorio, tmp_path):
    pasta = tmp_path / "gtfs"
    pasta.mkdir()
    (pasta / "stops.txt").write_text(
        "stop_id,stop_name,stop_desc,stop_lat,stop_lon\n"
        "1,Válida,,-23.5,-46.6\n"
        "x,Código inválido,,-23.5,-46.6\n"
        "2,Latitude inválida,,norte,-46.6\n"
        "3,Sem longitude,,-23.5,\n",
        encoding="utf-8",
    )

    assert repositorio.importar_gtfs(pasta) == 1
    assert repositorio.buscar(1).nome == "Válida"


def test_reimportar_so_paradas_mantem_itinerarios_anteriores(repositorio_com_itinerarios):
    repositorio_com_itinerarios.importar_gtfs(GTFS_TESTE)

    assert repositorio_com_itinerarios.contar() == 4
    assert repositorio_com_itinerarios.contar_viagens() == 3


def test_contar_viagens_sem_tabela_de_viagens(repositorio):
    from app.persistencia import conectar

    with conectar(repositorio._caminho) as conexao:
        conexao.execute("DROP TABLE viagem_gtfs")

    assert repositorio.contar_viagens() == 0


@pytest.mark.parametrize(
    ("argumentos", "esperado"),
    [
        ({"sentido": 1}, [18848, 440015007, 440016921]),
        ({"sentido": 2}, [440016921, 440015007, 18849]),
        ({"destino": "pça. ramos de azevedo"}, [440016921, 440015007, 18849]),
        ({"destino": "LAPA", "sentido": 2}, [18848, 440015007, 440016921]),
        ({"destino": "destino que não existe", "sentido": 2}, [440016921, 440015007, 18849]),
    ],
)
def test_itinerario_escolhe_a_viagem_por_destino_e_depois_por_sentido(
    repositorio_com_itinerarios, argumentos, esperado
):
    assert _codigos(repositorio_com_itinerarios.buscar_itinerario_linha("8000-10", **argumentos)) == esperado


def test_itinerario_aceita_numero_parcial_da_linha(repositorio_com_itinerarios):
    paradas = repositorio_com_itinerarios.buscar_itinerario_linha(" 8000 ", sentido=2)
    assert _codigos(paradas) == [440016921, 440015007, 18849]
    assert paradas[0].nome == "Av. Paulista, 2027"


def test_itinerario_sem_destino_nem_sentido_usa_a_primeira_viagem(repositorio_com_itinerarios):
    assert _codigos(repositorio_com_itinerarios.buscar_itinerario_linha("702C-10")) == [440016921, 18849]


@pytest.mark.parametrize("numero", ["", "   ", "9999-10"])
def test_itinerario_de_linha_vazia_ou_desconhecida(repositorio_com_itinerarios, numero):
    assert repositorio_com_itinerarios.buscar_itinerario_linha(numero) == []


def test_linhas_que_atendem_a_parada(repositorio_com_itinerarios):
    assert repositorio_com_itinerarios.buscar_linhas_da_parada(440016921) == [
        {"numero": "702C-10", "destino": "Metrô Belém", "sentido": 1},
        {"numero": "8000-10", "destino": "Term. Lapa", "sentido": 1},
        {"numero": "8000-10", "destino": "Pça. Ramos de Azevedo", "sentido": 2},
    ]
    assert repositorio_com_itinerarios.buscar_linhas_da_parada(1) == []
