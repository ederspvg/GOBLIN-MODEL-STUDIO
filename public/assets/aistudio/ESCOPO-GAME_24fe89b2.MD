# ESCOPO-GAME.MD — Índice Mestre & Manual de Desenvolvimento (*UUH: As Ruínas de Tapera*)

> **PAPEL DESTE ARQUIVO:**
> Este é o **Índice Mestre de Engenharia** do projeto *Urbex Underground Hunters — As Ruínas de Tapera* (**UUH**). Ele organiza a árvore de arquivos, o protocolo GitHub, as regras arquiteturais e aponta cada etapa para os roteiros atômicos em **`sprints/SPRINT-01.MD` .. `sprints/SPRINT-09.MD`**.
> **Para o Antigravity:** Leia `STATUS.MD`, identifique aqui o Sprint ativo e abra **APENAS** o `sprints/SPRINT-XX.MD` correspondente.

---

## 1. MAPA DOCUMENTAL DO REPOSITÓRIO

| Arquivo | Função | Quando Ler |
| :--- | :--- | :--- |
| `GEMINI.md` | Constituição curta e leis inquebráveis na raiz | Sempre (automático) |
| `.agents/skills/uuh-tapera-gamedev/SKILL.md` | Manual técnico Godot 4.8, Blender 5.3, MPFB2, Terrain3D, Shaders Noir (fonte canônica: `SKILL.MD` desta pasta — copiar p/ o caminho `.agents/...` na raiz de execução) | Sob demanda ao executar tarefas |
| `STATUS.MD` | Checkpoint atômico anti-amnésia / anti-queda de tokens | **1º arquivo ao abrir sessão** e **último ao encerrar** |
| `GDD.MD` | Regras de jogo, Fórum UUH, Proibição 1–9, RPG Social e Lua Cheia | Ao implementar mecânicas e UI |
| `LORE.MD` | Cronologia (Colonial + Ditadura + Presente), 5 locais e 9 personagens | Ao criar diálogos, Fórum UUH e documentos |
| `TRILHAS.MD` | **Catálogo canônico TR-01…TR-30**: template de trilha investigativa, estágios/sub-tramas, matriz de ameaças por território, dependências entre trilhas | Ao implementar qualquer pista, documento, troféu, ghost, facção ou POI de investigação (ler **só** o `TR-xx` ativo) |
| `mapa-level-design-tapera.json` (canônico, rev. **V8/Passo G** — leitura humana em `MAPA-REVISAO-V8.MD`; `.docx` V7 é snapshot histórico) | **Banco espacial canônico**: grade 100×100, setores NW/SW/NE/SE, camadas Z, IDs/coordenadas, lojas/hospedagens/NPCs, conexões labirínticas | Ao construir zonas/POIs — citar sempre o ID do mapa; o `.json` prevalece sobre o `.docx` em divergência |
| `ADAPTACAO-CASOS.MD` | Auditoria CASO→TR da base de casos — **NÃO-IMPLEMENTAÇÃO** (só autoria/Mestre) | **Nunca** na implementação; só ao autorar/aprovar trilha nova |
| `base-dados-urbex-gamedev.md` | Biblioteca de inspiração forense (70 casos) — **NÃO-IMPLEMENTAÇÃO** | **Nunca** por padrão; só autoria de trilhas, via `ADAPTACAO-CASOS.MD` |
| `FERRAMENTAS.MD` | Pipeline Blender/Python/DSP/Shaders (**Cartoon Noir** + Neon + Tropical) | Ao gerar/atualizar qualquer asset |
| `PLANO-DE-TESTE.MD` | Portão A (GUT real) + Portão B (`tests/visual_audit.gd` + screenshots) | Antes de declarar qualquer Sprint pronto |
| `PATCH-UPDATE.MD` | Log cirúrgico `[PATCH-XXX]` de bugs e regras preventivas | Sempre que ocorrer erro/correção |
| `sprints/SPRINT-XX.MD` | Roteiro atômico + **scripts `.gd` prontos** da fase ativa | **Apenas o Sprint ativo em `STATUS.MD`** |

---

## 2. ESTRUTURA OFICIAL DO PROJETO (`UUH-TAPERA`)

```text
raiz/
├── GEMINI.md
├── ESCOPO-GAME.MD
├── GDD.MD
├── LORE.MD
├── TRILHAS.MD                      # Catálogo TR-01…TR-30 + matriz de ameaças (Lote B)
├── mapa-level-design-tapera.json   # Banco espacial canônico (+ .docx V7)
├── ADAPTACAO-CASOS.MD              # Auditoria CASO→TR — NÃO-IMPLEMENTAÇÃO (autoria)
├── base-dados-urbex-gamedev.md     # Biblioteca de inspiração — NÃO-IMPLEMENTAÇÃO (autoria)
├── FERRAMENTAS.MD
├── PLANO-DE-TESTE.MD
├── STATUS.MD
├── PATCH-UPDATE.MD
├── .gitignore
├── project.godot                   # Godot 4.8, renderer gl_compatibility
├── .agents/skills/uuh-tapera-gamedev/SKILL.md   # Fonte canônica: SKILL.MD desta pasta (copiar p/ cá)
├── sprints/                        # SPRINT-01.MD até SPRINT-09.MD
├── tools/                          # Scripts Python extraídos de FERRAMENTAS.MD
├── addons/
│   ├── gut/                        # Godot Unit Testing
│   └── terrain_3d/                 # Terrain3D v1.1.0+ (MIT)
├── assets/
│   ├── audio/                      # music/ (3 .ogg) + sfx/ (12 .ogg) base + 7 cues de trilha (§10.3/C09.3) = 22
│   ├── models/
│   │   ├── characters/             # 12 humanos MPFB2 + 8 criaturas Metaballs (.glb) + variantes de facção/máscaras (§10.2)
│   │   ├── flora/                  # 3 árvores Sapling/orgânicas + samambaia (.glb)
│   │   └── kits/                   # cidade_osasco, casarao_morro, ferrovia, galeria_catacumba, usina_atlantica + módulos §10.1
│   ├── shaders/                    # toon_comic_noir, outline_inverted_hull, flashlight_cone, murky_water
│   ├── terrain/                    # *_height16.png, *_splat.png, *_meta.json (5 zonas)
│   └── textures/                   # 10 presets Noir PBR 512x512 (.png)
├── data/
│   ├── characters/                 # 9 .tres (Clara, Dimitri, Mamba_Black, Luiz, Lucrécia, Raimundo, Sylvie, Samir, Kitsune_999)
│   ├── forum/                      # Posts iniciais do Fórum UUH & contratos (.json/.tres)
│   ├── items/                      # Câmeras, lanterna, barraca, corda, gancho, máscara, alimento, água, remédio
│   └── lore/                       # Documentos e fotos-troféu colecionáveis
├── scenes/
│   ├── autoloads/                  # EventBus, TimeCycleManager, SaveSystem, ZoneRouter, ThreatDirector, AudioDirector, SettingsManager
│   ├── player/                     # Player.tscn, Player.gd, states/
│   ├── npcs/                       # HubNPC, ThreatActorBase, Vigia, Guarda, Ermitao, Criaturas
│   ├── world/
│   │   ├── hub/                    # Z01_CidadeTapera (Osasco Cyberpunk Neon)
│   │   ├── zones/                  # Z02_CasaraoMorroVelho, Z03_EstacaoFerroviaria, Z04_Catacumbas, Z05_UsinaAtlantica
│   │   └── generator/              # DungeonGraphGenerator (túneis e subníveis modulares)
│   ├── ui/                         # MainMenu, CharacterSelectUI, ForumSmartphoneUI, HubOverlayUI, PlayerHUD, OptionsMenuUI
│   └── tests/                      # AssetShowcase, PlayerPlayground
├── scripts/                        # StateMachine, State, Resources, TerrainLoader, FloraScatter, ProhibitionSystem, InteractableTrigger
└── tests/
    ├── visual_audit.gd             # Portão B (Janela gráfica + screenshots + FPS)
    ├── unit/                       # Portão A (Lógica pura & validação de assets)
    └── integration/                # Portão A (Cenas, câmera, animação, economia, progressão)
```

---

## 3. PROTOCOLO GIT E GITHUB

* **Repositório Oficial:** `https://github.com/ederspvg/UUH-TAPERA.git` (`main`).
* **`.gitignore` Obrigatório (Criar na Sprint 01):**
  ```gitignore
  .godot/
  *.tmp
  *.log
  export_presets.cfg
  builds/
  temp_assets/
  *.blend
  *.blend1
  *.blend2
  __pycache__/
  *.pyc
  .venv/
  Thumbs.db
  Desktop.ini
  ```
* **Regra de Commit por Sprint (Somente após Portão A + Portão B aprovados e `STATUS.MD` atualizado):**
  ```powershell
  git status
  git add .
  git commit -m "feat(sprint-XX): <resumo objetivo validado no Portao A e B>"
  git tag -a "v1.XX.0" -m "Sprint XX validada (Portao A + Portao B)"
  git -c http.sslBackend=openssl push origin main --tags
  ```

---

## 4. ÍNDICE OFICIAL DOS 9 SPRINTS ATÔMICOS (`sprints/`)

| Sprint | Arquivo | Foco Técnico & Entregáveis | Tag |
| :--- | :--- | :--- | :--- |
| **01** | `sprints/SPRINT-01.MD` | **Fundação, Plugins & Oficina Cartoon Noir:** Criar `.gitignore`, `project.godot` (`gl_compatibility`), instalar `GUT` e `Terrain3D v1.1.0+`, validar **MPFB2** + **Sapling** (Blender 5.3), extrair `FERRAMENTAS.MD`, gerar 10 texturas Noir, 5 terrenos, 4 floras, 5 kits arquitetônicos (incl. Osasco neon, Casarão, Locomotiva, Sarcófago, PC CRT, Cofre), 12 humanos MPFB2 `<= 8k` tris (incl. máscara Raposa/Oni/Hannya de `kitsune_999`), 8 criaturas Metaballs, 15 `.ogg` e 4 shaders. Validar `AssetShowcase.tscn` + Commit inicial no GitHub `UUH-TAPERA`, precedidos dos **spikes `01.0`** (MPFB vestida + rosto pintado, Terrain3D build 4.8, smoke do GUT no 4.8, escuta/gate de áudio — ver adendo no `SPRINT-01.MD`). | `v1.01.0` |
| **02** | `sprints/SPRINT-02.MD` | **Core Base & `Player.gd` Definitivo:** Implementar `EventBus`, `SettingsManager`, `StateMachine` + `State`, `Player.gd` + `Player.tscn` (câmera 360° resiliente *Over-the-Shoulder*, giro suave do corpo, Modo 1ª Pessoa ocultando `VisualRoot`, lanterna com shader cone, `AnimationPlayer` real em loop + fisiologia HP/Estamina/Fome/Sede/Sangramento/Tosse). Validar em `PlayerPlayground.tscn` (Portão A + B). | `v1.02.0` |
| **03** | `sprints/SPRINT-03.MD` | **Sistemas UUH, 9 Personagens, Fórum & Proibição 1–9:** Resources (`CharacterProfile`, `ItemData`, `LoreDocument`, `ForumPostData`, `TrophyData`) + **9 perfis `.tres` completos**; `TimeCycleManager` (Dia/Noite + **Lua Cheia** para Dimitri); `SaveSystem`; `ZoneRouter`; `ProhibitionSystem` (Níveis 1–9 + Máscaras); `ForumSmartphoneUI` (posts dinâmicos, venda e troféus com monetização própria); `CharacterSelectUI` para os 9 personagens. | `v1.03.0` |
| **04** | `sprints/SPRINT-04.MD` | **`Z01_CidadeTapera` Real (Hub Osasco Cyberpunk Neon):** `TerrainLoader` (`Terrain3D` `z01_cidade_osasco`), `FloraScatter` (`MultiMeshInstance3D`), hotéis/hospedagens alugáveis, lojas neon, postes frios/neon, PCs abrindo Fórum UUH, NPCs animados (`HubNPC`) com RPG Social (**espiar conversas**, **subornar**, **intimidar**) e saída para a Serra. | `v1.04.0` |
| **05** | `sprints/SPRINT-05.MD` | **`Z02_CasaraoMorroVelho` Real (Desafio Inicial):** Terreno `z02_morro_velho`, Casarão gótico com interior explorável, pisos podres cedendo, curto-circuito com incêndio apagável, Morador de Rua (`SocialDisposition` hostil vs. pacífico por escolha) e **Troféu Noturno das 3 Fotos** (quadro escondido, esqueleto e faca anos 70). | `v1.05.0` |
| **06** | `sprints/SPRINT-06.MD` | **`Z03_EstacaoFerroviaria` Real (Paranapiacaba + Osasco):** Terreno ferroviário, plataformas, múltiplas casas de máquinas, **locomotiva abandonada**, vagões lacrados, armazéns, galpões, pontes, oficinas, túneis fluviais, puzzles elétricos, Vigias (Níveis 1–4 com advertência/multa R$1k/R$10k/prisão 2h e R$2.5k) e Cães Ferais. | `v1.06.0` |
| **07** | `sprints/SPRINT-07.MD` | **`Z04_Catacumbas` Real (Galerias Fluviais & Criptas):** `DungeonGraphGenerator` modular com túneis nervurados, `murky_water.gdshader`, drenagem por válvulas, gás/máscara/tosse, **criptas por profundidade crescente** (Fantasmas dos 6 arquétipos $\rightarrow$ Mutantes $\rightarrow$ **Cripta do Vampiro Colonial** alvo de Clara), conectando Ferrovia $\leftrightarrow$ Usina Atlântica. | `v1.07.0` |
| **08** | `sprints/SPRINT-08.MD` | **`Z05_UsinaAtlantica` Real & Bestiário Completo:** Fachada hidrelétrica + subníveis *sci-fi*/ditadura (`retro_computer_terminal` com Fórum/arquivos, prisões, câmaras de teste, `armored_vault_safe` do Samir), Proibição Nível 9, `ThreatDirector` completo (**Jacarés Mutantes**, **Homens-Anfíbios**, **Lobisomens** + surto Lua Cheia de Dimitri, **Chupa-Cabras**, **Onças/Suçuaranas**, **Vampiro**, **Andarilhos/Ermitões** e Aliados UUH). | `v1.08.0` |
| **09** | `sprints/SPRINT-09.MD` | **Polimento Cartoon Noir, Áudio 3D, HUD & Release `v1.0.0`:** Aplicar shader `toon_comic_noir` + `outline_inverted_hull` padronizado nos personagens/props, `MainMenu`, HUD minimalista (HP/Estamina/Fome/Sede/Máscara/Bateria/Proibição), `AudioDirector` com os `22 .ogg` (15 base + 7 cues de trilha), `OptionsMenuUI`, regressão 100% Portão A + B em todas as 5 zonas (`>= 45 FPS` Intel Iris Xe) e Release `v1.0.0`. | `v1.09.0` (`v1.0.0`) |

---

## 5. MANUAL DE EXECUÇÃO POR SPRINT (FLUIZ ZERO-DESPERDÍCIO PARA O ANTIGRAVITY)

1. **Ler `STATUS.MD`** $\rightarrow$ Identificar qual `SPRINT-XX.MD` e qual sub-tarefa `[ ]` estão ativos.
2. **Abrir `sprints/SPRINT-XX.MD`** $\rightarrow$ Seguir a ordem exata das sub-tarefas, copiando literalmente os scripts prontos.
3. **Executar `PLANO-DE-TESTE.MD`:**
   * **Portão A:** `godot --headless -s addons/gut/gut_cmdln.gd -gdir=res://tests -ginclude_subdirs -gexit`
   * **Portão B:** `godot --path . -s res://tests/visual_audit.gd -- --scene=<cena_do_sprint>` + conferir `temp_assets/audit_*.png`.
4. **Tratar Falhas:** Corrigir na raiz, registrar `[PATCH-XXX]` em `PATCH-UPDATE.MD` e revalidar Portão A + B.
5. **Fechar Checkpoint:** Atualizar `STATUS.MD`, limpar temporários, fazer `git commit` + tag + `push` para `https://github.com/ederspvg/UUH-TAPERA.git` e reportar ao Mestre Éder.