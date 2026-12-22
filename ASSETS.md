# Pelotão Zero: lista de tiles e sprites para geração de imagem

Use esta lista com o GPT para gerar as artes. Cada item traz tamanho em px do jogo, quadros e prompt base.
Tamanhos seguem o código atual (`index.html`). Gere em 4x (ex.: 88x144 para o jogador) e reduza com vizinho mais próximo.

## Regras de estilo (cole em todo prompt)

```
Pixel art side-view 2D, run-and-gun game, 1980s military action look.
Flat colors, limited palette of 16-24 colors per asset, hard pixel edges, no anti-aliasing, no gradients on sprites.
Transparent background for sprites (PNG). Tiles: seamless, no transparency.
Light from upper-left, 1px dark outline in near-black (#1a1410).
Original characters and designs. No logos, no text, no real brand names, no copyrighted characters.
```

Paleta sugerida para o mundo (pôr do sol no deserto):
- Céu: `#1b2c4a` → `#c96f3c` → `#f0b25a`
- Terra: `#6b4a2b`, grama: `#5f9a3a`, madeira: `#8a5a2b` / `#b9824a`
- Uniformes: oliva `#3f6b3a`, cinza `#6a6f78`, vermelho bandana `#c0392b`
- Destaque: `#ffe27a` (balas), `#8ff0ff` (MG), `#5ddc6a` (vida)

---

## 1. Tiles de cenário

| ID | Tamanho (px do jogo) | Quadros | Prompt base | Observação |
|---|---|---|---|---|
| `tile_ground_top` | 32x16 | 1 | Strip of sun-baked desert grass on top of dirt, seamless horizontal tile | Repete na borda do chão (FL, 6 px visíveis) |
| `tile_ground_fill` | 32x32 | 1 | Packed dry earth with small pebbles, seamless, muted brown | Preenche abaixo da grama |
| `tile_ground_fill_dark` | 32x32 | 1 | Same as above, darker, for depth variation | Alternância de 20% |
| `tile_platform_top` | 32x12 | 1 | Weathered wooden plank top surface, seamless | Plataformas (12 px) |
| `tile_platform_body` | 32x12 | 1 | Wooden plank underside with bolts, seamless | Base da plataforma |
| `tile_wall_back` | 64x128 | 1 | Ruined adobe wall, cracked, dark silhouette, for far background | Prédios de fundo |
| `tile_mountain` | 300x140 | 1 | Desert mountain silhouette, flat purple `#4a3050`, sunset backdrop | Parallax 0.2 |
| `tile_ruin_mid` | 120x150 | 3 | Ruined building silhouette, dark `#2b2236`, three height variants | Parallax 0.5 |
| `bg_sky_sun` | 104x104 | 1 | Pixel sun disk, warm yellow `#ffd27a` with dithered edge | Fixo no céu |

## 2. Cobertura e objetos de mundo

| ID | Tamanho | Quadros | Prompt base |
|---|---|---|---|
| `cover_sandbag` | 60x18 | 2 (intacto, danificado) | Stack of tan sandbags, horizontal, front view, with dark seams |
| `cover_sandbag_hit` | 60x18 | 1 | Same, with chipped sand and a bullet hole |

## 3. Recipientes (abrir com E)

| ID | Tamanho | Quadros | Prompt base |
|---|---|---|---|
| `cont_bau` | 36x22 | 2 (fechado, aberto) | Wooden military chest with metal corners, closed and open lid |
| `cont_mala` | 26x22 | 2 | Canvas duffel bag, olive green, with strap, closed and opened |
| `cont_caixa` | 28x26 | 2 | Wooden ammo crate with stencil-free label box, closed and open |
| `cont_cofre` | 30x28 | 2 | Steel safe, gray, dial in gold `#d4af37`, closed and open door |
| `ui_progress_bar` | 36x6 | 1 | Simple progress bar, yellow fill `#ffd27a` on dark frame |

## 4. Pickups (caixas no chão)

| ID | Tamanho | Quadros | Prompt base |
|---|---|---|---|
| `pick_spread` | 14x12 | 1 | Small amber ammo box with black label, pixel art |
| `pick_mg` | 14x12 | 1 | Small cyan ammo box with black label, pixel art |
| `item_med` | 16x16 | 1 | Green medical kit with white cross, pixel art |
| `item_rif` | 16x16 | 1 | Yellow rifle magazine, pixel art |

## 5. Jogador (sprite principal)

Tamanho de referência: em pé 22x36, agachado 22x22. Gere em 88x144 (4x).

| ID | Quadros | Prompt base |
|---|---|---|
| `player_idle` | 1 | Commando soldier, olive fatigues, red bandana, side view, facing right, standing |
| `player_run` | 4 | Same character, running cycle, 4 frames |
| `player_jump` | 2 | Same, jumping, arms up with rifle, 2 frames (rising, falling) |
| `player_crouch` | 2 | Same, crouched, 2 frames (idle, aim) |
| `player_hurt` | 1 | Same, flinching, bandana flying |
| `player_death` | 4 | Same, falling backward, 4 frames |
| `player_aim_8dir` | 8 | Same, standing, rifle held at 8 angles: right, up-right, up, up-left, left, down-left, down, down-right |
| `player_muzzle` | 3 | Muzzle flash, yellow-white, 3 sizes, for revolver/rifle/shotgun |

Armas (sobrepostas ao jogador, 22x6 cada):
- `weapon_revolver`, `weapon_rifle`, `weapon_shotgun`, `weapon_mg`

## 6. Inimigos

| ID | Tamanho | Quadros | Prompt base |
|---|---|---|---|
| `enemy_soldier` | 24x36 | 4 (idle, walk×2, shoot) | Enemy grunt, gray-green uniform, helmet, rifle, side view facing left |
| `enemy_heavy` | 32x44 | 3 (idle, walk, shoot) | Heavy trooper, armor vest, large round shield in front, side view |
| `enemy_turret` | 30x28 | 2 (idle, fire) | Mounted machine gun turret on sandbag base, gray metal, side view |
| `boss_general` | 96x130 | 4 (idle, fan shot, line shot, hit) | Armored general mech-coat, red and black, visor with yellow eyes, cannons on both sides |
| `boss_dead` | 96x130 | 1 | Boss collapsed, sparks, smoke |

Sprites de inimigos devem ser espelhados no código quando olham para a esquerda. Gere só para a direita.

## 7. Projéteis e efeitos

| ID | Tamanho | Quadros | Prompt base |
|---|---|---|---|
| `bullet_player` | 12x3 | 1 | Bright yellow-white tracer streak, horizontal |
| `bullet_enemy` | 8x8 | 1 | Round yellow-orange bullet glow |
| `fx_spark` | 8x8 | 3 | Small sparks burst, yellow, 3 frames |
| `fx_explosion` | 32x32 | 6 | Small explosion, orange and black smoke, 6 frames |
| `fx_dust` | 16x16 | 4 | Dust puff, tan, 4 frames |

## 8. Ícones de UI

| ID | Tamanho | Prompt base |
|---|---|---|
| `icon_revolver` | 24x16 | Revolver icon, gold, side view |
| `icon_rifle` | 24x16 | Rifle icon, yellow, side view |
| `icon_shotgun` | 24x16 | Shotgun icon, orange, side view |
| `icon_mg` | 24x16 | Machine gun icon, cyan, side view |
| `icon_heart` | 14x14 | Pixel heart, green, for life bar |
| `icon_bag` | 16x16 | Backpack icon, olive |

---

## Ordem de geração sugerida

1. Paleta e estilo: gere uma imagem de referência com a paleta e aprove.
2. Tiles de chão e plataforma (seção 1). Testar repetição lado a lado.
3. Jogador completo (seção 5). É o que mais precisa de consistência.
4. Inimigos e chefe (seção 6).
5. Recipientes, coberturas, pickups (seções 2 a 4).
6. Efeitos e UI (seções 7 e 8).

## Checklist de entrega

- [ ] PNG com fundo transparente (sprites) ou tile sem borda visível (tiles)
- [ ] Tamanho final confirmado pela tabela
- [ ] Mesma paleta do mundo
- [ ] Sem texto, logo ou marca na imagem
- [ ] Frames de animação com a mesma altura de pé no chão
