
# DiscorMusic

Bot de música para Discord usando YouTube Music.
> ⚠️ Projeto em desenvolvimento — ainda não pronto para produção.

![Texto Alternativo](assets/image.png)

## Requisitos

- **Node.js** >= 18
- **yt-dlp** (última versão)
- **ffmpeg** (última versão)
- **pnpm** (recomendado) ou npm

## Instalação

```bash
pnpm install
```

## Configuração

1. Crie um arquivo `.env` na raiz do projeto com base no template `.envexemple` e preencha:
   - `TOKEN` — token do bot do [Discord Developer Portal](https://discord.com/developers/applications)
   - `CLIENT_ID` — ID do bot (mesma página)
   - `VOICE_CHANNEL_ID` — ID do canal de voz que o bot deve entrar
   - `TEXT_CHANNEL_ID` — ID do canal de texto para a mensagem "tocando agora"

2. Extraia os cookies do YouTube para `./cookies.txt`:
   - Instale a extensão [Get cookies.txt LOCALLY](https://chrome.google.com/webstore/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc) no Chrome/Edge
   - Faça login no YouTube
   - Clique no ícone da extensão e exporte os cookies
   - Salve o arquivo como `cookies.txt` na raiz do projeto

## Uso

```bash
# Desenvolvimento (com hot-reload via tsx)
pnpm dev

# Build para produção
pnpm build

# Produção
pnpm start

# Apenas typecheck
pnpm typecheck
```

## Comandos do Bot

| Comando | Descrição |
|---------|-----------|
| `/play <query>` | Toca uma música ou URL do YouTube |
| `/pause` | Pausa / retoma |
| `/skip` | Pula para a próxima |
| `/queue <query>` | Adiciona música à fila manual |
| `/playlist load <query>` | Carrega playlist por nome ou URL |
| `/playlist list` | Lista a fila manual |
| `/playlist trending` | Mostra playlists em alta da comunidade |
| `/cc` | Limpa a mensagem "tocando agora" |

## Botões

- **↩** — música anterior
- **–10s** — volta 10 segundos
- **⏸/▶** — pausa / retoma
- **+10s** — avança 10 segundos
- **⏭** — próxima música
- **🔀** — shuffle da pool

## Status do Projeto

> ⚠️ Projeto em desenvolvimento — ainda não pronto para produção.

### ✅ Implementado

- [x] Play / pause / skip / queue
- [x] Busca e reprodução via YouTube Music
- [x] Playlists da comunidade (`/playlist trending`)
- [x] Embed com barra de progresso, artista, duração
- [x] Botões de controle (anterior, seek, pause, skip, shuffle)
- [x] Histórico de músicas
- [x] Validação de canal de voz nos botões
- [x] Seek via ffmpeg pipe (rápido, sem travar)
- [x] Emojis customizados resolvidos dinamicamente

### ❌ Precisa polir / falta

- [ ] **Suporte a múltiplos servidores** (atualmente apenas um canal de voz/texto fixo no `.env`)
- [ ] Gerenciamento de fila por servidor (pool/queue/history isolados por guild)
- [ ] Desconexão automática após inatividade
- [ ] Tratamento de erros mais robusto
- [ ] Logging estruturado
- [ ] Comando `/play` aceitar listas de reprodução do YouTube
- [ ] Loop / repeat modes
