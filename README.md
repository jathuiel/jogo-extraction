# Pelotão Zero

Jogo de tiro lateral (run and gun) em HTML5 canvas, inspirado em Contra e Metal Slug. Um arquivo principal, sem dependências.

## Como jogar

Abra o `index.html` em um navegador moderno. Para rodar com os gráficos, mantenha a pasta `sprites/` ao lado do `index.html`.

Sem a pasta `sprites/`, o jogo roda com formas simples no lugar das imagens.

## Controles

| Ação | Tecla |
|---|---|
| Mover | A/D ou setas |
| Mirar (8 direções) | W/S |
| Agachar (mira à frente no chão) | S |
| Pular | Espaço ou K |
| Atirar | J ou X |
| Trocar arma | 1, 2, 3, 4 |
| Abrir contêiner | Segurar E, parado |
| Abrir mochila | Tab |
| Usar kit médico | Q |
| Usar munição da arma atual | F |
| Próxima fase | Enter |
| Recomeçar após fim de jogo | R |

## Armas

| Tecla | Arma | Munição | Observação |
|---|---|---|---|
| 1 | Revólver | Ilimitada | Penetração média |
| 2 | Fuzil | Limitada | Penetração alta |
| 3 | Espingarda | Limitada | Cinco projéteis por tiro, alcance curto |
| 4 | Metralhadora | Limitada | Cadência alta, penetração baixa |

Penetração igual ou maior que a armadura causa dano total. Abaixo disso, causa metade.

## Mecânicas

- **Coberturas:** sacos de areia bloqueiam tiros do jogador e dos inimigos. Agachado, o jogador fica protegido.
- **Contêineres:** baús, malas, caixas e cofres guardam munição, kits médicos e cartuchos. Abra segurando E.
- **Mochila:** 12 espaços. Só é perdida quando as vidas acabam (fim de jogo).
- **Respawn:** o jogador volta no último ponto seguro, no chão.

## Fases

1. **Aqueduto:** fundo de aqueduto e floresta, plataformas de tijolo, canos como pilares.
2. **Ruínas:** pôr do sol no deserto, plataformas de caixote, ruínas, placa e escada.

Ao derrotar o chefe, a fase termina. Pontos, munição, mochila e vidas são mantidos.

## Estrutura

```
index.html       jogo completo (código, fases, controles)
ASSETS.md        lista de tiles e sprites, com tamanhos e prompts de geração
sprites/         imagens usadas pelo jogo (PNG com transparência)
sprites/tiles_extra/   tiles novos: tijolo, caixote, canos, escada, placa
tests/           teste de jogabilidade (npm test)
```

## Teste de jogabilidade

Precisa do Node 18 ou mais novo. Na primeira vez:

```bash
npm install
```

```bash
npx playwright install chromium
```

Depois, antes de publicar uma fase nova:

```bash
npm test
```

O teste abre o jogo real no navegador e verifica:

- sprites carregados;
- todo vão pulável em 30, 60 e 144 fps;
- toda plataforma alcançável do chão;
- robô chega à arena sem cair (sem inimigos);
- chefe não leva dano antes de ativar;
- cobertura bloqueia o tiro agachado;
- mochila só se perde no fim de jogo.

Ele não mede dificuldade de combate nem aparência.

## Créditos e referências

Os nomes, números e imagens dos jogos de referência não foram usados. Foram aproveitadas apenas ideias de mecânica e estrutura. Os sprites e fundos foram gerados com ferramentas de IA e ajustados para este projeto.
