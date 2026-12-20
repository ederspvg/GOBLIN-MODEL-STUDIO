# GDD.MD — Game Design Document: *Urbex Underground Hunters — As Ruínas de Tapera*

> **Status do Documento:** Oficial (`UUH-TAPERA` v1.0)  
> **Documentos Complementares:** `LORE.MD` (História & 9 Personagens), `FERRAMENTAS.MD` (Pipeline Semi-realista/MPFB2/Áudio), `ESCOPO-GAME.MD` (Sprints), `PLANO-DE-TESTE.MD` (Portão A + B).

---

## 1. IDENTIDADE DO JOGO & PILARES DE DESIGN

* **Título:** *Urbex Underground Hunters — As Ruínas de Tapera* (**UUH**)
* **Gênero:** Exploração Urbana (Urbex) 3D em Terceira Pessoa (*Over-the-Shoulder*), Mistério Investigativo, Sobrevivência Sistêmica e Horror com pitadas *Sci-Fi*.
* **Plataforma Alvo:** PC (Windows & Linux nativo em Godot 4.8 `gl_compatibility`, otimizado para Intel Iris Xe).
* **Direção de Arte Definitiva ("3D Semi-Realista Graphic Novel / Noir Estilizado + Cyberpunk Urbano + Gótico Tropical" — diretriz oficial 2026-12-16 em `CEREBRO/SPECS_ARTE.md`, substitui a tentativa cartoon exagerada):**
  * **Personagens 3D:** Morfologia humana sólida (MPFB2) com superfícies pintadas à mão — linhas de nanquim e luz/sombra esculpidas **na textura 2D** (*The Wolf Among Us*), leitura *painterly* sem poros fotorrealistas (*Arcane*) e biotipos/postura de silhueta forte (*Tekken/KoF*). Fluxo: referência → dossiê textual → seleção de assets/parâmetros no MPFB2 → higienização/UV no Blender → textura 2D (Krita/GIMP/automação) → shader Godot (`uuh_noir_toon` + `uuh_noir_outline` via `next_pass`). **Princípio da aproximação:** o modelo é uma aproximação controlada da referência, nunca cópia pixel-a-pixel; sem deformação cartoon de cabeça/olhos/membros e sem textura fotorrealista de pele.
  * **Cenários 3D:** Mescla de arquitetura realista-estilizada com texturas que remetem à ilustração 2D. Zonas urbanas seguras (`Z01` inspirada em **Osasco-SP**) possuem estética contemporânea/cyberpunk com **cores neon** vibrantes contrastando no preto profundo; zonas de ruína e mata (`Z02`–`Z05`, **Paranapiacaba** e **Usina Atlântica**) usam neblina densa e **cores tropicais sombrias**.

### Os 4 Pilares de Design
1. **Risco Real Antes do Mito:** Chão podre, fiação em curto causando incêndio, fome/sede, cães ferais, andantes/ermitões e uma **Escala de Proibição (Níveis 1–9)** com multas e prisão real.
2. **Site/Fórum UUH Vivo:** O jogador acessa o fórum pelo **Smartphone** ou **PCs** antigos/locais para ler pistas de outros exploradores, aceitar contratos, vender achados e publicar troféus (fotos/vídeos).
3. **9 Investigadores com Economia e Regras Únicas:** Cada personagem monetiza o Urbex à sua maneira e muda o jeito de jogar (mudez de Raimundo, Lua Cheia de Dimitri, contatos/intimidação de Sylvie, grafite UV de Mamba_Black, revelação fotográfica de Lucrécia, gancho de Kitsune_999, etc.).
4. **Escolhas Sociais & Profundidade Mortal:** Espiar conversas, subornar, intimidar, conquistar a confiança de ermitões ou arriscar abrir criptas cada vez mais fundas nas Catacumbas.

---

## 2. CÂMERA, CONTROLES & INTERFACE DO SMARTPHONE

### 2.1. Câmera Única Híbrida (3ª Pessoa *Over-the-Shoulder* + 1ª Pessoa de Ferramenta)
* **Padrão (3ª Pessoa):** `SpringArm3D` sobre o ombro direito, rotação **360° livre** (yaw completo, pitch `-55°` a `+65°`), captura resiliente de mouse (recaptura ao clicar, fallback por arraste e teclas `Q`/`E`), giro suave do corpo ao caminhar e alinhamento com a mira ao apontar a lanterna.
* **Modo Ferramenta (1ª Pessoa Contextual — Botão Direito):** Oculta a malha do jogador e entra em zoom óptico para mirar Câmera Fotográfica/Vídeo, Binóculo ou inspecionar documentos/painéis.

### 2.2. Mapa de Controles Padrão
| Ação | Input Padrão | Função |
| :--- | :--- | :--- |
| Mover | `W / A / S / D` | Movimento relativo à câmera |
| Correr | `Shift` | Corrida (consome estamina; gera alto ruído) |
| Agachar / Furtivo | `C` ou `Ctrl` | Reduz perfil visual e ruído de passos |
| Lanterna / Luz UV | `F` | Liga/desliga feixe principal (ou UV em personagens com UV) |
| Modo Câmera / Inspeção | `Botão Direito` (segurar) | Entra em 1ª pessoa para fotografar/filmar/inspecionar |
| Usar Ferramenta / Flash | `Botão Esquerdo` | Fotografa (com flash tático), usa item equipado ou interage |
| Interagir / Espiar | `E` | Conversa, abre portas/cofres, apaga fogo, escora/escuta conversas |
| Máscara (Disfarce/Filtro) | `M` | Equipa/remove máscara (oculta identidade e filtra gás/mofo) |
| **Smartphone / Fórum UUH** | `TAB` ou `P` | Abre Smartphone in-game (Fórum UUH, Troféus, Mensagens, Mapa) |
| Inventário / Mochila | `I` | Gerencia itens, alimento, água, remédios e equipamentos |
| Pausa / Opções | `ESC` | Libera cursor e abre configurações / salvar |

---

## 3. CORE LOOP, FÓRUM UUH & MONETIZAÇÃO DOS 9 PERSONAGENS

### 3.1. Ciclo Completo (Cidade Segura $\leftrightarrow$ Ruínas $\leftrightarrow$ Fórum UUH)
1. **Cidade de Tapera (`Z01`, Osasco-SP):**
   * Alugar **hospedagem** (quartos econômicos ou seguros com PC/internet; dormir recupera vida/fome/sede, avança o tempo e muda a **Fase da Lua**).
   * Comprar **Equipamentos** (*câmera, canivete, lanternas, barraca, corda, gancho de escalada, máscara de disfarce/filtro*) e **Suprimentos** (*remédios, alimento, água, pilhas, sinalizadores*).
   * Interagir socialmente com NPCs (**conversar, espiar diálogos à distância, subornar, intimidar**).
2. **Expedição (`Z02`–`Z05`):**
   * Começar pelo **Antigo Casarão do Morro Velho (`Z02`)** para dominar fotografia, fogo, pisos podres e escolhas com o morador de rua, conquistando o troféu noturno das 3 fotos.
   * Avançar pela **Velha Estação de Trem (`Z03`)**, **Catacumbas (`Z04`)** e **Usina Atlântica (`Z05`)** usando chaves, rotas verticais (corda/gancho), drenagens e pistas.
   * Em acampamentos remotos na mata, montar **Barraca** para descanso de emergência (com risco de emboscada noturna).
3. **Site/Fórum UUH & Retorno:**
   * Acessar o **Fórum UUH** via Smartphone ou PCs antigos/locais.
   * Ler postagens de NPCs e dos **outros 8 personagens jogáveis** (que revelam pistas reais, alertas de perigo e rumores sobre troféus).
   * **Postar troféus (fotos, vídeos, evidências) e vender itens coletados** segundo a especialidade do personagem selecionado, recebendo dinheiro (`R$`) para financiar equipamentos melhores, hospedagens, transporte e subornos!

### 3.2. Monetização & Regras Exclusivas por Personagem
| Personagem | Habilidade / Regra Especial | Forma Principal de Monetização no UUH |
| :--- | :--- | :--- |
| **01. Clara Lopez** | Flash tático + Microfone direcional; busca cripta do Vampiro. | Vídeos/gravações de anomalias e bastidores no canal *Dark City Brasil*. |
| **02. Dimitri Guerra** | Rastreamento de pegadas + *bushcraft*; **surtos na Lua Cheia**. | Venda de amostras raras de fauna/mata e relatórios de campo. |
| **03. Mamba_Black** | Pé-de-cabra + Lanterna UV revelando grafites secretos de *Laura*. | Mapas clandestinos grafitados e peças saqueadas de armazéns. |
| **04. Luiz Nero** | Medidor EMF + Gravador EVP; segue avisos da *Fantasma*. | Áudios EVP verificados e dossiês paranormais no fórum. |
| **05. Lucrécia Vasquez** | Câmera analógica revela detalhes ocultos impossíveis a olho nu. | Venda de fotografias artísticas sombrias (*RETRATOSDEUMMUNDOSOMBRIO*). |
| **06. Raimundo Silva** | **Mudo** (`+stealth` extremo, passa por dutos; comunica por notas/gestos). | Coleta silenciosa de relíquias e eletrônicos antigos em passagens estreitas. |
| **07. Sylvie Lenoir** | Equipamento sofisticado + **contatos jornalísticos para intimidar/burlar vigias**. | Monetização de séries céticas / reportagens desmistificadoras. |
| **08. Samir Vasconcelos** | Resistência tática na mata; focado em pistas do **cofre subterrâneo**. | Contratos anônimos pagos no UUH por entrega de documentos e objetos. |
| **09. Kitsune_999** | **Máscara Raposa/Oni/Hannya** (anti-identificação) + **Gancho/Corda** de escalada. | Saque de tesouros antigos e venda de 100% dos Troféus UUH. |

### 3.3. Progressão por Estrelas, Ranks, Trio e Desbloqueio dos Especiais
* **Estrelas por personagem (nunca por conta):** cada troféu da §7 vale 1–5★ **para quem o registra**. A cada **25★** o personagem sobe um rank no fórum UUH: **F** (25) → **E** (50, libera o **trio**) → **D** (75) → **C** (100) → **B** (125) → **A** (150) → **S** (175+, acumula sem teto). Rank maior = melhores compradores/preços nas postagens daquele personagem (impacta a monetização da §3.2 sem trocar a especialidade dele).
* **Seleção inicial:** os **6 normais** começam desbloqueados e joga-se com **1 por partida**. A arquitetura já nasce escalável para **18 personagens** futuros (só 9 têm conteúdo na v1).
* **Trio (a partir do Rank E):** com 50★, o jogador monta um trio (ele + 2) na seleção; controla **um por vez** e alterna entre os três (tecla dedicada, §2.2 do Sprint-02/Adendo C02.5), enquanto os outros dois seguem por IA companheira e interagem entre si. O trio **não** remove os gargalos: combinações não alcançam todos os locais nem resolvem tudo sem os especiais ou outras composições (§3.4).
* **Desbloqueio dos 3 especiais (dois requisitos simultâneos):** (1) **Rank C (100★) ou mais com todos os 6 normais**; (2) encontrar ≥1 **item de lore do respectivo especial** em local de acesso difícil: **Kitsune_999** → Máscara de Raposa (Vila de Alojamentos do Ramal, Z03); **Sylvie Lenoir** → item ligado à França (quadro famoso ou livro de Alexandre Dumas — Biblioteca/loja de antiguidades); **Samir Vasconcelos** → item de bushcraft/sobrevivência (canivete especial, arco e flecha ou lanterna de longa duração).

### 3.4. Matriz de 32 Habilidades Assimétricas (IDs canônicos)
Sem RPG de árvore única: os 9 compartilham um catálogo de **32 habilidades** (6 pilares) e cada ficha só tem parte dele — a falta **é** o design (§3.5). Códigos persistidos em `CharacterProfile.ability_ids`:
* **Mobilidade & Travessia (6):** `parkour` (Parkour Urbano) · `escalada` (Escalada Técnica) · `contorcionismo` (Espaços Confinados) · `natacao` (Natação & Mergulho em Águas Turvas) · `equilibrio` (Equilíbrio em Altura) · `furtividade` (Passos Silenciosos).
* **Combate, Defesa & Força (6):** `forca_arrombar` · `forca_levantar` (Pesos/Escombros) · `luta` (Corpo a Corpo) · `brancas` (Armas Brancas) · `fogo` (Armas de Fogo) · `intimidacao` (Postura Ameaçadora).
* **Infiltração, Tecnologia & Mecânica (6):** `lockpick` · `hacking` (Terminais Antigos) · `maquinas` (Máquinas & Geradores) · `equip_digital` (Digitais Sofisticados) · `consertar` (Eletrônicos & Fiação) · `demolicao` (Corte Técnico).
* **Sobrevivência, Campo & Transporte (6):** `socorros` (Primeiros Socorros) · `barraca` · `cacar` (Caça/Armadilhas) · `cozinhar` (Cozinhar & Purificar Água) · `cond_terrestre` · `cond_nautica` (Barcos/Aeronaves Leves).
* **Investigação & Percepção (4):** `pistas` · `armadilhas_detec` · `rastrear` · `foto_armadilha` (Armadilhas Fotográficas).
* **Ocultismo, Natureza & Paranormal (4):** `ver_fantasmas` · `ouvir_fantasmas` · `sentir_presenca` · `imitar_fauna`.

| Personagem | Qtd. | `ability_ids` (negadores dos especiais entre parênteses) |
|---|---|---|
| Clara Lopez | 8 (25%) | `equip_digital, pistas, armadilhas_detec, contorcionismo, furtividade, ouvir_fantasmas, socorros, cond_terrestre` |
| Dimitri Guerra | 9 (28%) | `fogo, brancas, rastrear, cacar, barraca, cozinhar, forca_arrombar, sentir_presenca, cond_terrestre` |
| Mamba_Black | 8 (25%) | `parkour, escalada, furtividade, luta, brancas, lockpick, consertar, imitar_fauna` |
| Luiz Nero | 8 (25%) | `ver_fantasmas, ouvir_fantasmas, sentir_presenca, pistas, equip_digital, consertar, foto_armadilha, cond_terrestre` |
| Lucrécia Vasquez | 7 (22%) | `foto_armadilha, equip_digital, pistas, armadilhas_detec, furtividade, equilibrio, socorros` |
| Raimundo Silva | 8 (25%) | `parkour, escalada, contorcionismo, equilibrio, furtividade, natacao, lockpick, imitar_fauna` |
| Sylvie *(Especial 1)* | 24 (75%) | todas **exceto** `ver_fantasmas, ouvir_fantasmas, sentir_presenca, cacar, cozinhar, imitar_fauna, forca_levantar, demolicao` |
| Samir *(Especial 2)* | 24 (75%) | todas **exceto** `ver_fantasmas, ouvir_fantasmas, hacking, equip_digital, parkour, contorcionismo, foto_armadilha, cond_nautica` |
| Kitsune_999 *(Especial 3)* | 24 (75%) | todas **exceto** `forca_levantar, forca_arrombar, fogo, cond_terrestre, cond_nautica, cozinhar, cacar, intimidacao` |

Normais têm **7–9** habilidades; especiais, **24** com lacunas intencionais. **Regra de porta:** habilidade destrava *rota, bônus e sub-trama* — o **caminho principal de toda trilha de `TRILHAS.MD` nunca trava por habilidade/eleção de personagem** (única exceção de progressão: estratos profundos da Usina, §6.1/`TRILHAS.MD` §5.3).

### 3.5. Dinâmica de Trio e Gargalos
* A troca de controle preserva a fisiologia individual de cada membro (fome, humor, ferimentos voltam quando ele reassume); companheiros de IA seguem em formação, aguardam em pontos seguros e executam interações sociais simples prescritas pela trilha.
* **Gargalo garantido:** nenhum trio de normais substitui os 3 especiais nos estratos profundos, e nenhuma combinação única cobre os 32 códigos — revisitar locais com outra composição é progressão, não repetição vazia.
* Trio aumenta custo de IA/performance: orçamento e testes dedicados no Adendo C02.5 (Sprint-02) e regressão de FPS no Sprint-09.

---

## 4. SOBREVIVÊNCIA, PROIBIÇÃO (1–9) & ESCOLHAS SOCIAIS

### 4.1. Fisiologia Completa
* **Saúde (`HP`), Estamina, Fome & Sede:** Alimento e água sustentam regeneração máxima de estamina em expedições longas; desidratação/fome severa reduzem recuperação de fôlego.
* **Sangramento / Mancar (`Injured_Limp`):** Causado por quedas, ferragens ou garras; exige **Remédio/Curativo** e atrai lobisomens/predadores.
* **Gás / Fumaça / Mofo:** Sem máscara com filtro ativo, provoca **Tosse** sonora (alerta vigias e criaturas num raio de `18m`).

### 4.2. Escala de Proibição Privada & Militar (`ProhibitionSystem` — Níveis 1 a 9)
Cada zona ou sub-setor possui um `prohibition_level` (`0` em Z01/Z02 até `9` na Usina Atlântica):
* **Nível 1 (Plataformas da Velha Estação):**
  * 1ª e 2ª detecção confirmada por vigia $\rightarrow$ Expulsão com **Advertência**.
  * 3ª detecção $\rightarrow$ **Multa de R$ 1.000,00**.
  * Após acumular **3 multas de R$ 1.000,00** $\rightarrow$ **Multa de R$ 10.000,00**.
  * Após acumular **3 multas de R$ 10.000,00** $\rightarrow$ **Prisão por 2 horas** (avança turno, bloqueio temporário, registro na ficha criminal).
* **Nível 2 (Casa de Máquinas 1 e galpões vigiados):** Expulsão imediata com **Multa de R$ 2.500,00** por invasão de área de risco.
* **Níveis 3 a 8 (Oficinas fechadas, perímetros da mata e subsolo restrito):** Multas crescentes, apreensão de itens de invasão e acionamento da **Guarda Florestal / Polícia**.
* **Nível 9 (Usina Atlântica — Área Militar/Governo):** Tolerância zero; vigias/patrulhas armadas acionam cerco severo, apreensão total de registros e prisão imediata se capturado.
* **Papel da Máscara:** Usar máscara reduz drasticamente a chance de o vigia confirmar a identidade civil do jogador, evitando ou retardando o acúmulo de advertências/ficha criminal!

### 4.3. Interação Social com Moradores, Vigias & Andarilhos/Ermitões
* **Na Cidade (`Z01`):** Opções de diálogo com **Suborno (`R$`)**, **Intimidação** (bônus para Sylvie/Dimitri/Mamba_Black) e **Espionagem** (posicionar-se próximo a conversas de NPCs sem ser notado para capturar códigos/senhas).
* **Nas Ruínas (`Andarilhos`, `Ermitões` & `Morador do Casarão`):** Todos possuem um medidor de disposição (`Hostil`, `Desconfiado`, `Pacífico/Aliado`). Apagar a lanterna, guardar objetos ofensivos ou doar água/alimento/remédio converte potenciais inimigos em guias ou comerciantes clandestinos.

### 4.4. Sistema de Máscaras — Comuns, Especiais e Alinhamento
* **Comuns (sem forma animal):** pano, respiratórias/de gás, industriais (ferreiro/fundidor), humanas neutras, estilo hóquei. Compráveis em lojas de Tapera ou achadas na exploração por qualquer personagem. Função prática: **dificultar identificação** por vigias/polícia (§4.2) e **filtrar gás/mofo** (§4.1) — **sem** bônus psicológico.
* **Especiais (animais/estilizadas):** itens raros de locais de acesso difícil (**restrição nível 5+**). Só conferem **bônus psicológico** (medo ↓, calma/confiança ↑, ver §4.5) quando equipadas por personagem com **alinhamento** estético/narrativo; para os demais, valem como item comum/de lore ou **desbloqueio** (ex.: outro explorador acha a Máscara de Raposa → libera a Kitsune, §3.3).
* **Caso Kitsune_999:** é a única que **começa equipada** com a sua especial (o jogador pode desequipar para preservar o mistério).

| Personagem | Alinhamentos especiais |
|---|---|
| Kitsune_999 | Raposa · Oni · Hannya |
| Dimitri Guerra | Lobo · Ovelha |
| Raimundo Silva | Polvo · Canguru · Lebre |
| Clara Lopez | Morcego · Teatro gótico |
| Lucrécia Vasquez | Coruja · Corvo |
| Luiz Nero | Caveira de hiena · Abóbora de Halloween |
| Mamba_Black | Pantera negra · Faraó estilizado |
| Samir Vasconcelos | Anúbis/Chacal estilizado · Leão |
| Sylvie Lenoir | Gato branco · Gato preto · Máscara de ferro |

### 4.5. Humor, Doenças e Regulação (trade-offs)
* **Fome/Sede refinadas:** caem com o tempo e aceleram com esforço (corrida, parkour, carga). Fome reduz vigor/força; sede tira reação, turva a visão e acelera a queda de humor. **Ferimentos/doenças:** sem curativo/bandagem/antisséptico, ferimento deixa **rastro de sangue rastreável** e reduz mobilidade/precisão; água parada, mofo e esporos (Catacumbas/áreas alagadas) exigem remédios/antibióticos, senão drenam vigor e empurram o humor ao negativo.
* **Estados positivos:** `calmo` (descanso/hospedagem/respiração/companheiro estável — consumo e precisão normais) · `focado` (bem alimentado/hidratado, café/chiclete/anotações — bônus de precisão e percepção) · `confiante` (troféus postados, elogios no fórum, trio estável — negociação melhor, menos impacto de sustos leves).
* **Estados negativos:** `solidao` (longo período sozinho no escuro/sem contato — aliviada por ligação/fórum/trio) · `ansiedade` (mãos trêmulas: celular, câmera e lockpick imprecisos; respiração audível) · `nervosismo` (mira/equilíbrio ruins, derruba objetos) · `medo` (visão-túnel, batimento abafa sons, stamina corre, bloqueia ações complexas) · `paranoia` (vultos/sussurros falsos, desconfiança) · `raiva` (força/reação curta ↑, furtividade e diálogo pacífico destruídos).
* **Regulação com custo:** **respirar 10×** — grátis, mas para no lugar · **bolinha anti-stress** — contínua, mas **ocupa uma mão** (sem lanterna de mão/arma de duas mãos) · **cantarolar/prece** — grátis, mas emite som · **ligar/mensagem/fórum** — quebra solidão/paranoia, mas a tela acende e gasta bateria · **café/energético** → Focado (excesso → Ansiedade); **chá calmante/chiclete/bala** → reduz nervosismo em silêncio · **fone de um lado** — abafa o tenebroso, mas perde passos reais · **diário/foto técnica** — converte susto em Foco (eficiente p/ Lucrécia/Clara/Luiz) · **amuleto pessoal** — 1 por personagem, ligado à sua lore (foto de Laura p/ Mamba; pingente/terço/caderno p/ Raimundo): bônus passivo ou ação de ancoragem por expedição.
* O estado atual é o **adjetivo dinâmico** das frases de GPS/contatos (§3.1/Adendo C03.5): “Estou em [local] agora, esse lugar é [adjetivo do humor].”

---

## 5. PROGRESSÃO PELAS 5 ZONAS PRINCIPAIS & DESAFIOS

| Zona | Papel na Experiência | Desafios, Puzzles & Troféus |
| :--- | :--- | :--- |
| **`Z01_CidadeTapera`** | Hub seguro urbano (*Osasco* neon). | Lojas completas, hospedagem por níveis, PCs/Fórum UUH, espiar/subornar/intimidar NPCs. |
| **`Z02_CasaraoMorroVelho`** | **Desafio Inicial / Aprendizagem.** | Morador de rua com escolha, piso cedendo, incêndio por fiação precária (apagável com água/extintor). **Troféu:** passar a noite no local e fotografar **“A Mulher de Vestido Branco”**, a **ossada** e a **faca dos anos 70** (+ a lista de compras suspeita como documento). |
| **`Z03_EstacaoFerroviaria`** | Complexo ferroviário (*Paranapiacaba* + galpões *Osasco*). | Plataformas, **locomotivas** e vagões abandonados, casas de máquinas, operários, armazéns, pontes, oficinas, túneis fluviais; Vigias (Níveis 1–4) e Cães Ferais. |
| **`Z04_Catacumbas`** | Galerias fluviais e criptas sob a Mata Atlântica. | Ponte subterrânea até a Usina Atlântica. **Criptas escalonadas por profundidade:** nível médio (Fantasmas dos 6 arquétipos) $\rightarrow$ nível fundo (Mutantes e a **Cripta do Vampiro Colonial**). |
| **`Z05_UsinaAtlantica`** | Hidrelétrica de fachada + Complexo Sci-Fi Militar. | Múltiplos subníveis: turbinas, computadores antigos (acesso ao Fórum/arquivos da ditadura), prisões, câmaras de teste/tortura, **cofres selados** (Samir), túneis alagados com **Jacarés Mutantes**, **Homens-Anfíbios Letais**, **Chupa-Cabras**, **Lobisomens** e **Onças/Suçuaranas** na mata externa. |

---

## 6. LUA CHEIA, ÁUDIO ESPACIALIZADO & ACESSIBILIDADE

* **Ciclo Lunar (`TimeCycleManager`):** Além de *Dia / Entardecer / Noite / Madrugada*, os dias avançam pelas fases da Lua. Em **Lua Cheia**, o risco lupino sobe drasticamente na mata e **Dimitri Guerra** entra em estado especial de maldição.

### 6.1. Lua Cheia — Estado Bestial de Dimitri Guerra (detalhado)
* **Gatilho e controle:** noites de **Lua Cheia** com Dimitri em campo. O jogador mantém o controle direto, mas forma/comportamento mudam drasticamente (estado aplicado pelo `Player`/Adendo C02.4, nunca só visual).
* **Ganhos:** sentidos aguçados (percepção no escuro, na neblina e rastreamento), força/velocidade/agilidade/resistência expressivamente maiores; alcança áreas inacessíveis ao Dimitri normal e espanta criaturas fracas.
* **Perdas:** **não usa** armas de fogo, câmeras nem ferramentas de precisão; perde cautela/tática e **ataca pessoas/criaturas próximas automaticamente** — quase impossível atravessar área vigiada/povoada sem elevar o alerta (proibição §4.2).
* **Amnésia de progressão (regra dura):** ao amanhecer, Dimitri **não se lembra** da noite — nada do que fez é registrado em mapa/diário/fórum: **zero troféus, zero estrelas, zero avanço de rank/clue**. O benefício é só informacional do jogador (ele viu), que precisa **voltar ao local em condições normais** (com Dimitri ou outro explorador) para oficializar achados. Implementação: qualquer registro de progresso consulta `SaveSystem.can_record_progress()` e é suprimido enquanto o estado bestial estiver ativo (Adendo C03.3).
* **Áudio 3D & Clima de Terror:** Passos diferenciados por superfície (madeira, metal, água, cascalho), estalos de piso podre, crepitar de curto-circuito, zumbido de lâmpadas neon/computadores antigos e música adaptativa por camada de perigo.
* **Acessibilidade (`OptionsMenuUI`):** Volume separado, sensibilidade do mouse, inversão Y, toggle de *head-bob*, redução de flashes e escala de resolução (`100%` / `85%` / `70%`) para manter **>= 45 FPS** constantes na Intel Iris Xe (`gl_compatibility`).

---

## 7. LISTA EXAUSTIVA DE TROFÉUS — TODAS AS TRILHAS DETALHADAS (TR-01 a TR-30)

> **Regra (V13):** o GDD mantém a lista exaustiva de troféus do jogo. Cada troféu vale **1–5 estrelas** para o personagem que o registra no fórum UUH e pode ter uma ou mais funções: **C** = comprador interessado no fórum · **P** = ligado a enigma/puzzle · **L** = revela lore/pista para outra descoberta · **D** = desbloqueia algo (rota, item, área ou trilha). `clue_flag` é a chave persistida no `SaveSystem` (namespace por trilha em `TRILHAS.MD`); IDs **nunca** são reutilizados. As 30 trilhas foram detalhadas no Lote B (`TRILHAS.MD` §3); novas trilhas futuras entram aqui antes de qualquer sprint que as implemente. Dinheiro vem da venda/postagem no fórum conforme o comprador e a monetização do personagem (§3.2), não de valor fixo por troféu.

### TR-01 — O Diário Perdido do Zelador

| ID | Troféu | Local / condição (mapa) | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR01-01 | Registro da Cápsula da Cova 337 | Cemitério NW, cova 337, cavar | 2 | C, L | `tr01_capsule` |
| TR01-02 | Carta da Irmã | Dentro da cápsula | 2 | L | `tr01_sister_letter` |
| TR01-03 | Martelo Entalhado “ZC” (equip.) | Dentro da cápsula | 1 | L, P | `tr01_hammer` |
| TR01-04 | Bilhete do Mausoléu | Cripta da cova 09, à noite (ou Sub-trama 3) | 3 | L, P | `tr01_bilhete` |
| TR01-05 | Foto Comparativa “O Quarto do Zé” | Sub-trama 2: foto da cápsula × quadro do Alojamento nº 8 | 1 | C | `tr01_room_photo` |
| TR01-06 | Diário Cifrado do Zé | Nicho na cama de ferro, Alojamento nº 8 (41,25) | 3 | L, P | `tr01_diary` |
| TR01-07 | Segunda Carta a Cícera | Contracapa do diário (Passo 5) | 2 | P, D | `tr01_cicera_letter` |
| TR01-08 | Página Arrancada | Caixa de ferramentas da oficina, Casa de Máq. 7 (guiado pelo fantasma) | 3 | P | `tr01_page` |
| TR01-09 | Atestado Falsificado | Sub-trama 5: registro do cemitério na Biblioteca | 2 | C, L | `tr01_false_record` |
| TR01-10 | Diário de Clarice | Cofre do porão da Casa de Máq. 7 (45..47, 39..42, −1) — **compartilhado com TR-04** | 5 | C, L, D | `tr01_clarice_diary` |
| TR01-11 | Chave da Porta de Ferro (equip.) | Mesmo cofre | 4 | P, D | `tr01_iron_key` |
| TR01-12 | Segundo Diário (mãe de Cícera) | Sub-trama 1: entregar a carta à neta (Loja de Antiguidades) | 3 | L | `tr01_second_diary` |

### TR-02 — O Sangue Colonial de Tapera

| ID | Troféu | Local / condição (mapa) | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR02-01 | Foto “A Mulher de Vestido Branco” | Casarão do Morro Velho (32..37, 02..07) | 3 | C, L | `tr02_painting_photo` |
| TR02-02 | Pergaminho Colonial do Retrato | Moldura/verso solto do retrato, Casarão | 3 | P, L | `tr02_parchment` |
| TR02-03 | Fragmento do Verso da Moldura | Sub-trama 3: luz rasante na moldura | 2 | P | `tr02_frame_fragment` |
| TR02-04 | Mapa das Rotas Secundárias | Sub-trama 1: registros cartoriais na Biblioteca | 2 | P | `tr02_secret_routes` |
| TR02-05 | Recibo da Transferência da Obra | Sub-trama 2: anexos da Casa de Força (68..83, 73..81) | 3 | C, L | `tr02_transfer_receipt` |
| TR02-06 | Inventário da Mudança | Sub-trama 5: arquivo morto do escritório da Usina | 3 | L | `tr02_inventory_list` |
| TR02-07 | Registro Comparativo da Pintura | Quadro divergente do escritório externo da Usina | 4 | P, L | `tr02_painting_compare` |
| TR02-08 | Símbolo dos Filhos do Velho Mundo | Nicho ritual das Catacumbas (Z −6…−10) / Sub-trama 4 | 3 | C, P | `tr02_filhos_symbol` |
| TR02-09 | Registro da Cripta de Joaquim Gonzalez | Catacumbas profundas (Z −11…−13), boss condicional | 5 | C, D | `tr02_gonzalez_crypt` |

### TR-03 — O Projeto Hidrelétrico Fantasma

| ID | Troféu | Local / condição (mapa) | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR03-01 | Mapa Topográfico Anotado da Represa | Biblioteca Pública (15..18, 15..17) | 2 | C, L | `tr03_annotated_map` |
| TR03-02 | Manifesto Ferroviário dos Vagões Lacrados | Pátio de Manobras do Ramal (43..48, 54..69) | 3 | P, L | `tr03_manifest` |
| TR03-03 | Manifesto Sem Carimbo | Sub-trama 3: confronto mapa × manifesto | 2 | L | `tr03_unstamped_manifest` |
| TR03-04 | Livro-Caixa das Comportas | Sub-trama 1: Cabana Sul (58,73) ou Bunker SE (63,81) | 3 | C, L | `tr03_gate_ledger` |
| TR03-05 | Tabela de Rondas da Garganta | Sub-trama 4: observação ao entardecer, Garganta da Represa | 1 | P | `tr03_patrol_table` |
| TR03-06 | Foto Técnica das Comportas | Sub-trama 5: Sala das Bombas (Z −1…−12) | 2 | C | `tr03_gate_photo` |
| TR03-07 | Diagrama Hidráulico Adulterado | Subníveis Técnicos da Usina | 4 | P, L | `tr03_tampered_diagram` |
| TR03-08 | Registro de Atividade da Ouroboros | Subníveis Técnicos da Usina | 4 | C, D | `tr03_ouroboros_record` |

### TR-04 — A Cobaia nr013

| ID | Troféu | Local / condição (mapa) | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR04-01 | Registro do Contrato Anônimo & Código “nr013” | Fórum via Lan House CyberTapera (15,55) ou Pousada Estação Velha (33,52) | 2 | L, D | `tr04_contract_code` |
| TR04-02 | Diários Manuscritos da Cabana Norte | Cabana de Caça Norte (62,19) | 4 | L, P | `tr04_cabin_diaries` |
| TR04-03 | Foto do Campo de Testes | Sub-trama 3: circuito de treino ao redor da Cabana | 2 | C | `tr04_training_photo` |
| TR04-04 | Relatório do Soro & Origem da “Cobaia nr013” | Bunker Isolado NE (84,27, Z 0/−1) | 4 | C, L | `tr04_serum_report` |
| TR04-05 | Inventário de Amostras | Sub-trama 4: armário de amostras do Bunker NE (Z −1) | 3 | L, P | `tr04_sample_inventory` |
| TR04-06 | Foto da Noite na Cabana | Sub-trama 5: noite sozinho na Cabana Norte | 1 | C | `tr04_cabin_night` |
| TR04-07 | Registro Profundo sobre a “Cobaia nr013” | Alcovas profundas da Usina (até Z −42) | 5 | C, D | `tr04_deep_record` |
| TR04-08 | Diário de Clarice | **Compartilhado:** ver TR01-10 (mesmo cofre, uma abertura) | — | C, L, D | `tr01_clarice_diary` |

### TR-05 — Os Filhos do Abismo Alagado

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR05-01 | Molde de Pegada Palmeada | Esgotos Z −1, Passo 1 | 2 | C, L | `tr05_webbed_print` |
| TR05-02 | Amostra de Água Turva | Galeria alagada/tratada, Passos 2–3 | 2 | C | `tr05_turbid_sample` |
| TR05-03 | Foto do Povo-Anfíbio | Passo 6, galeria fluvial profunda | 4 | C, L | `tr05_amphibian_photo` |
| TR05-04 | Selo de Contenção | Comporta do Ramal, Passo 2 | 3 | P, L | `tr05_containment_seal` |
| TR05-05 | Ordem de Descarte dos Coletes | Arquivo morto, Passo 5 | 4 | C, L | `tr05_coletes_order` |

### TR-06 — A Jaula da Besta

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR06-01 | Molde da Pegada da Besta | Vale da Névoa, Passo 1 | 2 | C, L | `tr06_beast_print` |
| TR06-02 | Lacre Ferroviário Cortado | Galpão de carga, Passo 2 | 2 | L | `tr06_cut_seal` |
| TR06-03 | Manifesto de Transporte de Criaturas | Biblioteca, Passo 3 | 3 | P, L | `tr06_creature_manifest` |
| TR06-04 | Foto da Jaula Rompida | Mata SE, Passo 4 (Sub-trama 2) | 3 | C | `tr06_broken_cage` |
| TR06-05 | Ficha de Contenção | Estrato militar da Usina, Passo 5 | 4 | C, L | `tr06_containment_file` |
| TR06-06 | Selo Quebrado de Contenção | Sala de contenção, Passo 5 | 3 | P | `tr06_broken_seal` |

### TR-07 — O Rastro de Laura

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR07-01 | Foto da Tag UV | Galpão do Ramal, Passo 1 | 2 | C, L | `tr07_uv_tag` |
| TR07-02 | Caderno de Rotas da Laura | Esconderijo na mata, Passo 5 | 4 | L, P | `tr07_route_notebook` |
| TR07-03 | Pulseira da Laura | Depósito dos Tigres, Passo 3 | 3 | L | `tr07_bracelet` |
| TR07-04 | Mapa Grafitado dos Tigres | Depósito/túneis sul, Passos 3–4 | 3 | P, D | `tr07_tigres_map` |
| TR07-05 | Foto do Esconderijo | Passo 5 | 2 | C | `tr07_hideout_photo` |

### TR-08 — O Assassino da Serra

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR08-01 | Lista de Compras Suspeita | Casarão, Passo 1 (Sub-trama 1) | 3 | C, L | `tr08_shopping_list` |
| TR08-02 | Foto da Faca dos Anos 70 | Casarão, Passo 1 | 3 | C | `tr08_knife_photo` |
| TR08-03 | Foto da Ossada | Cômodo selado do Casarão, Passo 1 | 3 | C, L | `tr08_bones_photo` |
| TR08-04 | Recorte de Jornal Antigo | Biblioteca, Passo 2 | 2 | L | `tr08_newspaper` |
| TR08-05 | Dossiê do Assassino da Serra | Passo 6, publicação/arquivo no fórum | 5 | C, D | `tr08_dossier` |
| TR08-06 | Foto do Altar Intacto | Sub-trama 2: respeitar o aviso dos Filhos | 2 | C | `tr08_altar_photo` |

### TR-09 — O Sabotador dos Trilhos

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR09-01 | Balanço Ferroviário | Biblioteca, Passo 1 | 2 | C, L | `tr09_rail_balance` |
| TR09-02 | Peça Marcada do Sindicato | Galpão do Ramal, Passo 2 | 2 | C | `tr09_marked_part` |
| TR09-03 | Foto do Desmanche | Túnel de desmanche, Passo 4 | 3 | C, L | `tr09_strip_photo` |
| TR09-04 | Livro-Caixa do Sindicato | Escritório do galpão, Passo 6 | 4 | C, D | `tr09_syndicate_ledger` |
| TR09-05 | Registro de Agente Corrupto | Escritório do galpão, Passo 5 | 4 | C, L | `tr09_corrupt_agent` |

### TR-10 — O Espectro do Vigia

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR10-01 | Foto do Vulto da Torre | Plataforma/torre, Passo 1 | 3 | C | `tr10_tower_shape` |
| TR10-02 | Diário de Turno Faltante | Torre interditada, Passo 4 | 3 | L, P | `tr10_shift_diary` |
| TR10-03 | Registro do Acidente Encoberto | Biblioteca, Passo 3 | 3 | C, L | `tr10_accident_record` |
| TR10-04 | Chave da Torre (equip.) | Guarita da torre, Passo 5 | 2 | P, D | `tr10_tower_key` |
| TR10-05 | Martelo do Vigia | Guarita, Sub-trama 3 | 2 | C | `tr10_watchman_hammer` |

### TR-11 — A Confraria do Fórum UUH

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR11-01 | Post do Fundador | Lan Houses, arquivo offline (Passo 1) | 2 | C, L | `tr11_founder_post` |
| TR11-02 | Carta-Convite da Confraria | Colecionador em Z01, Passo 4 | 4 | L, D | `tr11_invitation_letter` |
| TR11-03 | Acesso ao Terminal Antigo | Estrato técnico da Usina, Passo 3 | 3 | P | `tr11_old_terminal` |
| TR11-04 | Mapa de Coordenadas Parciais | Montado dos Passos 1–5 | 4 | P, L | `tr11_partial_coords` |
| TR11-05 | Registro da Confraria | Passo 6, resposta/ameaça da Confraria | 4 | C, L | `tr11_confraria_record` |

### TR-12 — A Flor-de-Bruma e o Veneno da Serra

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR12-01 | Foto do Cultivo | Clareira na mata SE, Passo 1 | 2 | C | `tr12_crop_photo` |
| TR12-02 | Amostra da Flor-de-Bruma (equip. perigoso) | Cultivo/lab, Passos 1–2 | 3 | C, P | `tr12_flower_sample` |
| TR12-03 | Registro do Laboratório dos Tigres | Lab no bunker, Passo 2 | 4 | C, L | `tr12_tigres_lab` |
| TR12-04 | Amostra de Água Contaminada | Córrego a jusante, Passo 3 | 2 | C, L | `tr12_contaminated_water` |
| TR12-05 | Incensário dos Filhos do Velho Mundo | Câmara ritual das Catacumbas, Passo 4 | 3 | C, P | `tr12_censer` |

### TR-13 — A Casa Confiscada

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR13-01 | Registro de Apreensão | Biblioteca/delegacia antiga, Passo 2 | 2 | C, L | `tr13_seizure_record` |
| TR13-02 | Foto da Cena Forjada | Cômodo principal, Passo 4 | 3 | C | `tr13_staged_scene` |
| TR13-03 | Escritura Falsa | Sub-trama 4: cartório × documento | 3 | L, P | `tr13_false_deed` |
| TR13-04 | Dossiê da Casa Confiscada | Quarto dos fundos, Passo 5–6 | 4 | C, D | `tr13_house_dossier` |

### TR-14 — O Prisioneiro Sem Nome

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR14-01 | Foto do Prisioneiro Algemado | Porão isolado, Passo 1 | 3 | C | `tr14_handcuffed_bones` |
| TR14-02 | Algemas Numeradas (equip.) | Junto à ossada, Passo 2 | 2 | L, P | `tr14_numbered_cuffs` |
| TR14-03 | Nome na Parede da Cela | Cela do estrato militar, Passo 4 | 3 | L | `tr14_wall_name` |
| TR14-04 | Registro de Baixa Sem Nome | Prontuário TR-30/Biblioteca, Passo 3 | 4 | C, L | `tr14_unnamed_record` |

### TR-15 — A Câmera do Fundo

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR15-01 | A Câmera do Fundo (equip.) | Galeria profunda, Passo 3 | 4 | C, P | `tr15_camera` |
| TR15-02 | Fita da Fuga | Dentro da câmera, Passo 4 | 4 | C, L | `tr15_escape_tape` |
| TR15-03 | Foto da Câmara Final | Passo 6 | 3 | C | `tr15_final_chamber` |
| TR15-04 | Chave do Chaveiro (equip.) | Restos do chaveiro, Sub-trama 1 | 2 | P, D | `tr15_keyholder_key` |

### TR-16 — O Cinema Enterrado

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR16-01 | Foto da Sala de Cinema | Câmara subterrânea, Passo 4 | 2 | C | `tr16_cinema_room` |
| TR16-02 | Rolo de Filme | Projetor, Passo 4 (Sub-trama 1) | 3 | C, L | `tr16_film_reel` |
| TR16-03 | Bilhete da Câmara | Chão da sala, Passo 5 | 2 | L | `tr16_chamber_note` |
| TR16-04 | Mapa de Câmaras da Facção | Sala de equipamentos, Passo 6 | 4 | P, D | `tr16_chamber_map` |

### TR-17 — O Trecho Onde Gente Se Perde

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR17-01 | Mapa dos Pontos de Sumiço | Biblioteca, Passo 1 | 3 | P, L | `tr17_vanish_map` |
| TR17-02 | Foto do Marco da Trilha Antiga | Vale da Névoa, Passo 2 | 2 | C | `tr17_old_trail_marker` |
| TR17-03 | Relato da Fazenda | Último ponto visto, Passo 4 | 2 | C, L | `tr17_farm_account` |
| TR17-04 | Registro do Acampamento | Acampamento do córrego, Passo 5 | 2 | C | `tr17_camp_record` |
| TR17-05 | Linha do Tempo do Vale | Passo 6, padrões reunidos | 4 | L, D | `tr17_valley_timeline` |
| TR17-06 | Rota Oficial da Serra Norte | Sub-trama 6: publicação no fórum | 3 | D | `tr17_safe_route` |

### TR-18 — O Acampamento da Represa

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR18-01 | Foto da Barraca Rasgada | Margem da represa, Passo 2 | 3 | C | `tr18_torn_tent` |
| TR18-02 | Lanterna da Água (equip.) | Águas rasas, Passo 4 (Sub-trama 3) | 2 | C, P | `tr18_water_lantern` |
| TR18-03 | Recorte da Represa | Biblioteca (70/80), Passo 5 | 2 | L | `tr18_dam_clipping` |
| TR18-04 | Dossiê do Acampamento | Passo 6 | 4 | C, L | `tr18_camp_dossier` |

### TR-19 — A Torre Calada

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR19-01 | Foto da Mesa Posta | Cabine da torre, Passo 2 | 3 | C | `tr19_set_table` |
| TR19-02 | Livro de Turno Faltante | Cabine, Passo 3 | 3 | L, P | `tr19_missing_log` |
| TR19-03 | Fita de Rádio da Torre | Rádio da cabine, Passo 4 | 2 | L | `tr19_radio_tape` |
| TR19-04 | Diário do Vigia | Escotilha, Passo 5 | 4 | C, L | `tr19_watchman_diary` |
| TR19-05 | Chave da Escotilha (equip.) | Cabine, Passo 5 | 2 | P, D | `tr19_hatch_key` |

### TR-20 — O Relógio da Matriz

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR20-01 | Foto do Relógio Parado | Torre sineira, Passo 4 | 2 | C | `tr20_stopped_clock` |
| TR20-02 | Ferramenta Sem Assinatura | Cabine do relógio, Passo 3 | 1 | C, L | `tr20_unsigned_tool` |
| TR20-03 | Documento da Confraria (nicho) | Nicho do mecanismo, Passo 4 | 4 | L, D | `tr20_confraria_doc` |
| TR20-04 | Vista da Torre sobre o Cemitério | Passo 6 (bônus: cova 09 de TR-01) | 2 | C, L | `tr20_tower_view` |

### TR-21 — O Estúdio do Porão

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR21-01 | Foto da Cuba Química | Darkroom, Passo 2 (Sub-trama 1) | 1 | C | `tr21_chemical_tray` |
| TR21-02 | Negativos do Porão | Latas de negativo, Passo 2 | 3 | C, P | `tr21_negatives` |
| TR21-03 | Retrato Revelado | Revelação, Passo 3 | 4 | C, L | `tr21_revealed_portrait` |
| TR21-04 | Álbum da Usina | Estrato militar, Passo 5 | 3 | C, L | `tr21_usina_album` |

### TR-22 — A Escola Vazia

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR22-01 | Foto de Turma | Sala de aula, Passo 2 | 2 | C, L | `tr22_class_photo` |
| TR22-02 | Ata de Desativação | Secretaria, Passo 4 | 2 | C, L | `tr22_closure_record` |
| TR22-03 | Foto da Escada do Acidente | Escadaria interna, Passo 3 | 1 | C | `tr22_stair_photo` |
| TR22-04 | Livro de Matrícula | Secretaria, Passo 4 | 3 | L, D | `tr22_enrollment_book` |

### TR-23 — Os Objetos Sem Dono

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR23-01 | Foto das Luvas Estocadas | Andar morto da fábrica, Passo 2 | 2 | C | `tr23_gloves_stock` |
| TR23-02 | Tambor Lacrado do Drive-In | Sanitário do drive-in, Passo 3 (lacrado) | 3 | C, P | `tr23_sealed_drum` |
| TR23-03 | Etiqueta de Lote | Junto aos objetos, Passo 4 | 2 | L | `tr23_lot_label` |
| TR23-04 | Inventário Sem Dono | Passo 6, destinação dos objetos | 3 | C, D | `tr23_ownerless_inventory` |

### TR-24 — A Rodovia da Névoa

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR24-01 | Bilhete de Volta Sem Uso | Interior do carro, Passo 3 | 2 | L | `tr24_return_ticket` |
| TR24-02 | Foto do Carro na Curva | Curva da estrada, Passo 2 | 3 | C | `tr24_wreck_photo` |
| TR24-03 | Mapa Anotado da Rodovia | Mochila do carro, Passo 3 | 3 | P, D | `tr24_annotated_map` |
| TR24-04 | Linha do Tempo da Névoa | Passo 6, reconstrução no fórum | 3 | C, L | `tr24_fog_timeline` |

### TR-25 — A Fazenda do Silêncio

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR25-01 | Foto das Pegadas da Porteira | Porteira, Passo 1 | 2 | C | `tr25_gate_tracks` |
| TR25-02 | Registro da Cozinha | Casa, Passo 2 | 3 | C, L | `tr25_kitchen_record` |
| TR25-03 | Ferramenta do Celeiro | Celeiro, Passo 3 | 2 | C | `tr25_barn_tool` |
| TR25-04 | Recorte da Fazenda | Biblioteca (50/60), Passo 5 | 3 | L | `tr25_farm_clipping` |
| TR25-05 | Linha do Tempo da Fazenda | Passo 6, reconstrução final | 4 | C, L | `tr25_farm_timeline` |

### TR-26 — O Ataque na Crista

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR26-01 | Foto da Pegada Grande | Trilha Leste/Mirante, Passo 2 | 2 | C | `tr26_big_track` |
| TR26-02 | Kit do Sobrevivente (equip.) | Local do ataque, Passo 4 | 2 | C, L | `tr26_survivor_kit` |
| TR26-03 | Relato do Acampamento | Acampamento de trabalhadores, Passo 3 | 2 | C, L | `tr26_camp_account` |
| TR26-04 | Alerta da Crista Publicado | Passo 6, postagem no fórum | 3 | C, D | `tr26_ridge_alert` |

### TR-27 — A Passarela Suspensa

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR27-01 | Foto da Passarela Podre | Casa de Força, Passo 1 | 2 | C | `tr27_rotten_walkway` |
| TR27-02 | Plano da Rota Segura | Viga de serviço, Passo 5 | 3 | P, D | `tr27_safe_route_plan` |
| TR27-03 | Foto do Beiral dos Silos | Silos do Ramal, Passo 3 | 2 | C | `tr27_silo_ledge` |
| TR27-04 | Registro de Quedas da Torre | Torre de resfriamento, Passo 6 | 3 | C, L | `tr27_tower_falls` |

### TR-28 — A Estação Que Nunca Abriu

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR28-01 | Foto da Plataforma Fantasma | Estação selada, Passo 2 | 3 | C | `tr28_ghost_platform` |
| TR28-02 | Relíquia do Poço Lacrado | Poço de elevador, Passo 3 | 2 | C, P | `tr28_sealed_shaft` |
| TR28-03 | Planta da Estação-Cofre | Estação-cofre, Passo 5 | 4 | P, D | `tr28_vault_station_plan` |
| TR28-04 | Foto da Estação de Manutenção | Coração da malha, Passo 6 | 4 | C, L | `tr28_maintenance_station` |

### TR-29 — O Cemitério da Serra

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR29-01 | Foto da Morgue de Pedra | Clareira na mata Norte, Passo 3 | 3 | C | `tr29_stone_morgue` |
| TR29-02 | Registro Funerário Arcaico | Biblioteca, Passo 4 (arcaico) | 4 | C, L | `tr29_burial_record` |
| TR29-03 | Foto do Afresco | Morgue, Sub-trama 1 | 2 | C, P | `tr29_fresco_photo` |
| TR29-04 | Mapa da Trilha do Cemitério | Passo 6, registro no fórum | 2 | P, D | `tr29_cemetery_trail_map` |

### TR-30 — A Enfermaria Vazia

| ID | Troféu | Local / condição | ★ | Função | `clue_flag` |
|---|---|---|---|---|---|
| TR30-01 | Foto da Enfermaria Vazia | Portaria/quadro de leitos, Passo 1 | 2 | C | `tr30_empty_ward` |
| TR30-02 | Prontuário-Chave | Ala psiquiátrica selada, Passo 6 | 5 | C, L, D | `tr30_key_chart` |
| TR30-03 | Frasco Sem Rótulo | Sala de amostras, Passo 4 | 3 | C, L | `tr30_unlabeled_jar` |
| TR30-04 | Planta do Túnel de Serviço | Arquivo da ala, Passo 5 | 3 | P, D | `tr30_service_tunnel_plan` |
| TR30-05 | Foto da Ala Selada | Porta dupla, Sub-trama 5 | 3 | C | `tr30_sealed_wing` |