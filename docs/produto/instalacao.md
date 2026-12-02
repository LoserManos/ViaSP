# Instalação e execução no totem — ViaSP

> **Issue:** ISS-22 (#73) · **Plataforma alvo:** Linux com systemd (Ubuntu, Debian, Raspberry Pi OS ou similar)

Este guia deixa o totem pronto para uso público:

- o backend e o frontend de produção rodam juntos em `http://127.0.0.1:8000`;
- o navegador abre em tela cheia, bloqueado;
- tudo volta sozinho depois de um reinício.

Os arquivos citados ficam em [`infra/totem/`](../../infra/totem/).

## 1. Como funciona

```
boot ──► systemd (usuário, com linger) ──► viasp-backend.service
                                            └─ python -m app  →  API em /api + build do frontend em /
login automático ──► sessão gráfica ──► autostart viasp-quiosque.desktop
                                            └─ abrir-quiosque.sh  →  Chromium --kiosk http://127.0.0.1:8000
```

- **Mesma origem:** o FastAPI serve o build do React (`frontend/dist`) em `/` e a API em `/api`. O frontend chama `/api` (o padrão de `VITE_API_URL`), então em produção não precisa de CORS nem de proxy.
- **Volta após reinício e após falhas:**
  - o serviço do backend tem `Restart=always`;
  - o script do quiosque reabre o navegador se ele for fechado;
  - enquanto o backend reinicia, a tela mostra o aviso "Sem conexão no momento" com "Tentar novamente" (US08).
- **Bloqueio:** as flags do Chromium (`--kiosk`, sem barra de endereço, sem pinça, sem gesto de voltar, sem diálogos de erro) somam-se ao bloqueio do próprio app no build de produção (`frontend/src/quiosque.js`). O app impede menu de contexto, arrastar, seleção de texto fora do campo de busca e zoom por Ctrl+roda ou Ctrl+`+`/`-`/`0`.

## 2. Requisitos

| Item | Versão |
| :--- | :--- |
| Linux com systemd e sessão gráfica (X11 ou Wayland) | — |
| Python | 3.12+ (com `venv`) |
| Node.js e npm | 22+ |
| Chromium ou Google Chrome | atual (`sudo apt install chromium` ou `chromium-browser`) |
| curl | qualquer |
| Token da API Olho Vivo e GTFS da SPTrans | conta na [área do desenvolvedor da SPTrans](https://www.sptrans.com.br/desenvolvedores/) |

## 3. Instalação

Rode tudo **com o usuário que fará login automático no totem**.

```bash
git clone git@github.com:LoserManos/ViaSP.git
cd ViaSP

# 1. Configuração do backend
cp backend/.env.example backend/.env
nano backend/.env                 # preencha SPTRANS_TOKEN e PARADA_CODIGO (ver seção 4)

# 2. GTFS (opcional, mas recomendado: dá nome, endereço e coordenadas da parada)
#    descompacte o GTFS baixado da SPTrans em backend/data/gtfs/

# 3. Instala dependências, gera o build, registra o serviço e o autostart
infra/totem/instalar.sh
```

O `instalar.sh`:

1. cria `backend/.venv` e instala `backend/requirements.txt`;
2. gera o build de produção do frontend (`npm ci && npm run build`);
3. instala e ativa o serviço `~/.config/systemd/user/viasp-backend.service` e habilita o *linger* do usuário, para o serviço subir no boot antes do login (essa é a única etapa que pede `sudo`);
4. instala o autostart `~/.config/autostart/viasp-quiosque.desktop`.

### 3.1 Login automático

O autostart do navegador depende da sessão gráfica. Configure o login automático do usuário do totem:

- **GNOME (GDM):** *Configurações → Usuários → Login automático*, ou em `/etc/gdm3/custom.conf`:
  ```ini
  [daemon]
  AutomaticLoginEnable=true
  AutomaticLogin=<usuario-do-totem>
  ```
- **LightDM (Xfce, Raspberry Pi OS):** em `/etc/lightdm/lightdm.conf`, na seção `[Seat:*]`, defina `autologin-user=<usuario-do-totem>`. No Raspberry Pi OS também dá para usar `sudo raspi-config` → *System Options → Boot / Auto Login → Desktop Autologin*.

Recomendações para o equipamento:

- desative a suspensão e o bloqueio de tela nas configurações de energia (o `abrir-quiosque.sh` também desliga o descanso de tela no X11 com `xset`);
- desative as notificações do sistema e as atualizações automáticas com reinício;
- se possível, use uma sessão sem barra de tarefas.

### 3.2 Execução manual com um único comando

Para testar ou demonstrar sem instalar o serviço:

```bash
infra/totem/iniciar.sh              # gera o build se faltar e sobe tudo em http://127.0.0.1:8000
infra/totem/iniciar.sh --build      # força um novo build do frontend
infra/totem/iniciar.sh --quiosque   # também abre o Chromium em modo quiosque
```

> Não rode o `iniciar.sh` com o serviço `viasp-backend` ativo, porque os dois usam a porta 8000. Para isso, pare o serviço antes: `systemctl --user stop viasp-backend`.

## 4. Variáveis de ambiente

### 4.1 Backend (`backend/.env`, lidas a cada subida)

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `SPTRANS_TOKEN` | *(vazio)* | Token da API Olho Vivo. **Obrigatório** para dados reais. Nunca vai para o git nem para os logs. |
| `SPTRANS_BASE_URL` | `https://api.olhovivo.sptrans.com.br/v2.1` | Endereço da API Olho Vivo. |
| `SPTRANS_TIMEOUT_SEGUNDOS` | `10` | Tempo máximo de cada chamada à SPTrans. |
| `CACHE_TTL_LINHAS_SEGUNDOS` | `60` | Validade do cache das linhas do ponto. |
| `CACHE_TTL_PARADAS_SEGUNDOS` | `3600` | Validade do cache do itinerário das linhas. |
| `CACHE_TTL_PREVISOES_SEGUNDOS` | `15` | Validade do cache das previsões de chegada. |
| `TOTEM_IDENTIFICADOR` | `totem-001` | Identificação do equipamento (aparece em `/api/totem` e nos logs). |
| `PARADA_CODIGO` | `0` | Código SPTrans da parada onde o totem está instalado. **Obrigatório.** |
| `GTFS_CAMINHO` | `data/gtfs` | Pasta ou `.zip` do GTFS (com `stops.txt`). |
| `BANCO_CAMINHO` | `data/totem.db` | Banco SQLite de logs e paradas. Apague para reimportar o GTFS. |
| `CORS_ORIGENS` | `["http://localhost:5173"]` | Origens permitidas. Só importa em desenvolvimento, com o Vite separado. |
| `FRONTEND_DIST_CAMINHO` | `../frontend/dist` | Build do frontend servido em `/`. Sem essa pasta, o backend sobe só com a API. |

### 4.2 Frontend (`frontend/.env`, aplicadas **no build**)

O build lê essas variáveis no momento em que é gerado. Depois de alterar alguma, rode de novo `infra/totem/iniciar.sh --build` ou `infra/totem/instalar.sh`.

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `VITE_API_URL` | `/api` | Base da API. Mantenha `/api` no totem (mesma origem). |
| `VITE_USAR_MOCKS` | `false` | `true` usa dados fictícios, sem backend. **Nunca** use no totem. |
| `VITE_API_TIMEOUT_MS` | `30000` | Tempo máximo de espera de cada requisição antes de exibir "A consulta demorou demais". |
| `VITE_INATIVIDADE_SEGUNDOS` | `60` | Tempo sem interação até voltar à tela inicial (US04). O aviso aparece nos últimos 10 s. |

## 5. Operação

| Tarefa | Comando |
| :--- | :--- |
| Ver o estado do backend | `systemctl --user status viasp-backend` |
| Acompanhar os logs | `journalctl --user -u viasp-backend -f` |
| Reiniciar o backend (por exemplo, depois de mudar o `.env`) | `systemctl --user restart viasp-backend` |
| Atualizar o sistema | `git pull && infra/totem/instalar.sh` |
| Sair do quiosque para manutenção | Teclado: `Ctrl+Alt+F3` (terminal) ou acesso por SSH; `pkill -f abrir-quiosque.sh; pkill chromium` |
| Desinstalar | `systemctl --user disable --now viasp-backend`; `rm ~/.config/systemd/user/viasp-backend.service ~/.config/autostart/viasp-quiosque.desktop` |

### Solução de problemas

| Sintoma | Verificar |
| :--- | :--- |
| Tela "Sem conexão no momento" permanente | O backend está rodando? (`systemctl --user status viasp-backend`, `curl 127.0.0.1:8000/api/saude`) |
| "Serviço temporariamente indisponível" | `SPTRANS_TOKEN` inválido. Veja os logs (o token aparece mascarado). |
| Parada aparece como "Parada 440016921", sem mapa | GTFS ausente em `GTFS_CAMINHO`. Coloque o GTFS e apague `data/totem.db`. |
| `http://127.0.0.1:8000` mostra `{"detail":"Not Found"}` | Falta o build do frontend: rode `infra/totem/iniciar.sh --build` ou confira `FRONTEND_DIST_CAMINHO`. |
| Navegador não abre após o login | Confira o login automático, o arquivo `~/.config/autostart/viasp-quiosque.desktop` e se o `chromium` está instalado. |

## 6. Roteiro de teste manual do quiosque (ISS-22.2)

Execute em um PC com Linux depois da instalação, usando mouse e teclado, e registre o resultado no PR ou na issue #73. O grupo não tem acesso a um totem físico, então o roteiro simula o uso no PC.

| # | Ação | Resultado esperado | Passou? |
| :--- | :--- | :--- | :--- |
| 1 | Ligar ou reiniciar o PC e esperar o login automático | Sem nenhuma ação, a tela inicial do ViaSP aparece em tela cheia, sem barra de endereço nem abas | ☐ |
| 2 | Clicar com o botão direito sobre uma linha e sobre um texto | Nenhum menu de contexto e nenhuma seleção de texto | ☐ |
| 3 | `Ctrl` + roda do mouse e duplo clique | A interface não muda de zoom | ☐ |
| 4 | Arrastar uma linha ou um ícone com o mouse; `Alt+←` | Nada é arrastado e o navegador não volta de página | ☐ |
| 5 | Teclado: `Ctrl+L`, `Ctrl+T`, `Ctrl+N`, `F11`, `Ctrl` + `+`/`-` | Nada sai do app, não abre outra página e o zoom não muda | ☐ |
| 6 | Teclado: `Alt+F4` ou `Ctrl+W` | O navegador fecha e reabre sozinho em poucos segundos, na tela inicial | ☐ |
| 7 | Digitar no campo de busca pelo teclado virtual | A busca funciona normalmente | ☐ |
| 8 | Abrir uma linha e não usar mouse nem teclado por 60 s | O aviso aparece e depois a tela volta ao início, com a busca limpa (US04) | ☐ |
| 9 | Parar o backend (`systemctl --user kill viasp-backend`) | A tela mostra "Sem conexão no momento"; o serviço volta sozinho em segundos e "Tentar novamente" recupera os dados (US08) | ☐ |
| 10 | Desligar a rede | Os avisos de falha aparecem; os últimos dados continuam marcados como desatualizados (US08) | ☐ |
| 11 | Reiniciar o PC (`sudo reboot`) | O totem volta sozinho para a tela inicial, como no item 1 | ☐ |
