# Bora Rachar — Guia de uso do logo

**Slogan:** Chamou, fechou, jogou.

**Logo: Bora Rachar.** O nome é o logo. Letras em throw-up (preenchimento branco, contorno grosso e bloco 3D em tinta), inclinadas para frente, com "Rachar" em laranja escorrendo tinta.

**O nome é o logo em quase todo lugar:** header, login, ícone do app e badge de notificação. A exceção é o favicon, que usa o monograma "BR".

![Logo](png/bora-rachar-wordmark.png)

## Arquivos

| Arquivo | Uso |
|---|---|
| `bora-rachar-wordmark.svg` | Logo principal ("Bora" sobre "Rachar"), fundos claros |
| `bora-rachar-wordmark-dark.svg` | Logo principal, fundos escuros (borda branca tipo sticker) |
| `bora-rachar-wordmark-line.svg` / `-line-dark.svg` | Versão em uma linha, para espaços baixos e largos (faixas, rodapés, assinatura de e-mail) |
| `bora-rachar-wordmark-mono.svg`, `-mono-black.svg`, `-mono-white.svg` | Logo em uma cor (contorno e bloco 3D, letras vazadas): tinta, preto e branco. Também existem para a versão em linha (`-line-mono*`) |
| `bora-rachar-app-icon.svg` / `-maskable.svg` | Ícone do app (o nome empilhado sobre navy, full-bleed; a versão maskable tem margem de segurança) |
| `bora-rachar-favicon.svg` | Favicon: monograma "BR" ("B" branco, "R" laranja com escorrido), sem contorno nem bloco 3D (`public/icons/icon.svg`) |
| `bora-rachar-badge.svg` | Nome empilhado em branco para o badge de notificação (Android) |
| `png/` | PNGs em alta resolução e `favicon.ico` (16/32/48) |
| `presentation.html`, `slides/` | Prancha de apresentação da marca anterior (PickUp). Ainda não foi refeita com o novo nome |
| `source/build_kit.py` | Gera todos os SVGs: `python build_kit.py <saida> LilitaOne-Regular.ttf` |

Depois de gerar os SVGs, rode `node scripts/generate-icons.mjs` para atualizar os PNGs do app em `public/icons/`, e copie os wordmarks usados pelo app para `public/brand/`.

Nos fundos escuros, use sempre as versões `-dark`: sem a borda branca, o contorno e o bloco 3D em tinta desaparecem.

## Cores

| Nome | HEX | RGB | Pantone (aprox.) | Papel |
|---|---|---|---|---|
| Laranja Bora Rachar | `#f97316` | 249 115 22 | 1505 C | "Rachar" e escorridos (= `--brand`) |
| Tinta | `#1a0b16` | 26 11 22 | Black 6 C | Contorno e bloco 3D |
| Branco | `#ffffff` | 255 255 255 | — | "Bora", borda sticker |
| Navy | `#0b1120` | 11 17 32 | 5395 C | Fundo do ícone do app (= `theme_color`) |

Os valores Pantone são aproximações. Confirme com um guia de cores impresso antes de mandar para gráfica.

## Tipografia

As letras partem da fonte **Lilita One** (SIL Open Font License, que permite uso em logo), inclinadas cerca de 8° e convertidas em curvas. Os SVGs não dependem da fonte. Não redigite o nome com a fonte: use sempre os arquivos, porque o contorno, o bloco 3D e os escorridos fazem parte do logo.

Os escorridos saem da haste do "R" e da perna direita do "h". Nunca ponha um escorrido sob o "c" ou o "a": ele vira cedilha ou acento e muda a leitura do nome.

## Área de proteção e tamanhos mínimos

- **Área de proteção:** deixe livre, em volta do logo, um espaço igual à altura do "o" minúsculo.
- **Logo empilhado:** mínimo de 40 px de altura na tela (12 mm impresso).
- **Logo em linha:** mínimo de 24 px de altura na tela.
- **Favicon:** o monograma "BR" é legível em 16–32 px. **Badge:** o nome empilhado, legível a partir de 48 px.

## Fundos

- **Claros** (branco, cinzas claros): versões normais.
- **Escuros** (navy, preto, fotos escuras): versões `-dark`.
- **Laranja da marca:** use `bora-rachar-wordmark-mono-white.svg` ou `bora-rachar-wordmark-dark.svg`.
- **Uma cor** (bordado, carimbo, gravação, estêncil): versões `mono`.

## Não faça

- Não use o nome sem o contorno e o bloco 3D, nem endireite a inclinação.
- Não troque as cores: "Bora" branco, "Rachar" laranja.
- Não remova os escorridos, não aplique gradientes, sombras ou contornos extras.
- Não distorça, não gire e não espelhe.
- Não coloque a versão de fundo claro sobre fundo escuro sem a borda sticker.

## Pendências

- Pesquisa de marca registrada (INPI) para "Bora Rachar" antes de registrar.
- Refazer `presentation.html` e `slides/` com o novo nome.
- Os contornos estão como `stroke` nos SVGs. Para gráfica, bordado ou plotter de recorte, converta os traços em contorno ("Outline stroke") no Illustrator, Figma ou Inkscape.
