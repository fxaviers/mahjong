# Mahjong Clássico — PWA em Português (pt-BR)

Aplicativo web progressivo (PWA) de **Paciência Mahjong Clássica** em **Português (pt-BR)**, projetado com foco em celulares Android, visual tátil em 3D e funcionamento **100% offline** sem dependências externas nem etapa de build.

---

## Principais recursos

- **Partidas 100% solucionáveis e revelação em 3D**: os tabuleiros são montados por remoção reversa, garantindo solução válida e pelo menos 2 pares disponíveis logo no início. Peças bloqueadas ficam viradas para baixo com verso liso e giram suavemente em 3D ao entrarem em jogo.
- **Peças clássicas e combinação 100% intuitiva**: Círculos (1–9), Bambus (1–9), Caracteres (1–9), Ventos (Leste, Sul, Oeste, Norte), Dragões (Vermelho, Verde, Branco), Flores e Estações em pares idênticos — todas desenhadas em SVG vetorial nítido, para que apenas desenhos idênticos formem par.
- **Música ambiente procedural e efeitos sonoros**: áudio gerado em tempo real via *Web Audio API* (zero arquivos MP3/WAV externos), com 3 trilhas pentatônicas relaxantes (**Jardim de Lótus**, **Brisa de Bambu** e **Lua Serena**), pausa automática ao minimizar no celular e efeitos táteis de marfim/bambu.
- **3 temas de mesa**: **Jade Imperial**, **Jacarandá** e **Noite Serena**, com atualização dinâmica da cor da barra do sistema (`theme-color`).
- **Experiência pensada para Android**:
  - Ajuste automático do tamanho das peças via `ResizeObserver`, respeitando áreas seguras (`safe-area-inset-*`) e `100dvh`.
  - Botão de **Ampliação (`1×` / `1,45×`)** automático em tabuleiros maiores em tela retrato, com rolagem suave em 2 eixos.
  - Salvamento automático da partida em andamento e registro de vitórias e melhores tempos por tabuleiro em `localStorage`.
  - Controles rápidos: **Dica**, **Desfazer**, **Embaralhar**, **Tabuleiros**, **Novo** e **Ajustes**.

---

## Os 5 tabuleiros disponíveis

| Tabuleiro | Peças | Dificuldade | Descrição |
| :--- | :---: | :--- | :--- |
| **Jardim Clássico** | 72 | Clássico | Ideal para celular • Equilibrado |
| **Pagode de Jade** | 56 | Fácil | Partida rápida e relaxante |
| **Ponte de Lótus** | 96 | Médio | Dois arcos clássicos em harmonia |
| **Borboleta Imperial** | 108 | Médio | Asas abertas com 4 camadas |
| **Tartaruga Clássica** | 144 | Tradicional | O lendário tabuleiro tradicional de 144 peças |

---

## Como abrir no computador ou hospedar no GitHub Pages (subpasta `/mahjong/`)

O aplicativo utiliza apenas caminhos relativos (`./`) e scripts clássicos compatíveis tanto ao abrir `mahjong/index.html` diretamente pelo computador (`file://`) quanto hospedado em HTTPS (onde o modo PWA instalável e o cache offline via *Service Worker* `mahjong/sw.js`, isolado no prefixo `mahjong-`, são ativados sem interferir em outros apps do mesmo repositório).

1. Envie o repositório para o GitHub (por exemplo na branch `main` ou `master`), garantindo que `.nojekyll` esteja na raiz.
2. Acesse **Settings → Pages** no repositório.
3. Em **Build and deployment**, selecione **Deploy from a branch**, escolha a branch padrão e a pasta `/ (root)` e clique em **Save**.
4. Após a publicação, o jogo estará disponível em HTTPS em:

   `https://<seu-usuario>.github.io/<seu-repositorio>/mahjong/`

---

## Como instalar no celular Android (Google Chrome)

1. Abra o **Google Chrome** no Android e acesse o endereço HTTPS do aplicativo (`.../mahjong/`).
2. Toque no botão **Instalar** na barra superior do jogo (quando exibido) **ou** toque no menu do Chrome (`⋮`, no canto superior direito) e escolha **Instalar aplicativo** / **Adicionar à tela inicial**.
3. Confirme a instalação. O ícone **Mahjong** será adicionado à sua tela inicial, abrindo em tela cheia e funcionando completamente offline.
