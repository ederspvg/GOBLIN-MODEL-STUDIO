# GERADOR-MODEL-3D-SHADER-2D.MD — Especificação Completa para Agente Construtor (Google AI Studio)

Você é um **Engenheiro de Software Principal, Arquiteto de Computação Gráfica 3D/Shaders, Especialista em Pipelines Blender + Godot 4.8 e Arquiteto de Protocolos MCP / Agent Skills**.  
Sua tarefa é construir uma aplicação Web Full-Stack completa chamada **CharForge 3D/2D Studio** (Gerador Paramétrico de Personagens 3D com Texturas IA, Shaders Estilizados, Rigging/Animação, Kits de Roupas, Acessórios, Exportação Godot 4.8 e **Integração Nativa de Baixo Consumo de Tokens para Agentes OpenCode e Google Antigravity**).

---

## 1. Visão Geral e Fluxo Obrigatório do Usuário

O aplicativo deve guiar o usuário (e permitir reexecução por etapa) através de um pipeline visual completo de 8 estágios:

1. **Upload das Folhas de Referência (Character Sheets em fundo neutro):**
   * **Imagem 1 (Obrigatória) — Folha Base do Personagem:** Personagem apenas com roupas de baixo ou anatomia neutra, em múltiplas vistas/poses na mesma folha (`frente`, `lado`, `costas`, `topo/de cima`, opcionalmente `3/4`).
   * **Imagens 2..N (1 ou mais imagens) — Folhas de Kits de Roupas:** Cada imagem representa um kit (`kit-roupas-1`, `kit-roupas-2`, ..., `kit-roupas-N`) mostrando o personagem em várias poses (`frente`, `lado`, `costas`, `topo`) trajando aquele conjunto.
   * **Imagem 3 (Obrigatória ou opcional por projeto) — Folha de Acessórios:** Mostra o personagem em uma pose `frente` usando todos os seus acessórios (para mapeamento de encaixe/escala no corpo) + cada acessório isolado em **3 poses (`frente`, `lado`, `costas`)**.

2. **Scanner e Banco de Dados (`schemas.json` → SQLite):**
   * O app isola o fundo neutro, identifica os quadrantes/poses de cada folha e usa Visão Multimodal para extrair padrões numéricos de **proporção, volume, silhueta, estilo artístico (Realista, Cartoon Oriental/Anime, Cartoon Ocidental, Semi-estilizado), paleta de cores, tecidos e pontos de ancoragem**.
   * Todos os dados extraídos são gravados em um banco **SQLite** cujo DDL é **gerado dinamicamente a partir do arquivo `schemas.json`**.

3. **Interpretação Visual & Geração de Texturas IA (com Presets):**
   * Com base na descrição gerada para o personagem, roupas e acessórios, o sistema sintetiza **mapas de textura** combinando com o estilo escolhido (Jogos 3D PBR, 2D Sprites/Atlas, 3D com Texturas/Shaders 2D estilo *The Wolf Among Us* / Telltale Noir, Cel-Shading Anime, etc.).
   * Deve incluir **presets prontos de texturas** editáveis pelo usuário.

4. **Modelagem 3D do Corpo Base (Apenas Roupas de Baixo):**
   * Modela um humanoide 3D vestindo apenas roupas de baixo, deformando uma topologia base limpa (*edge loops* animáveis) para obedecer com máxima fidelidade às proporções e volumes escaneados (independente de ser realista, cartoon oriental ou cartoon americano).

5. **Rigging e Animações (Esqueleto + Biblioteca Blender):**
   * Gera e vincula um esqueleto humanoide padronizado (compatível com `Skeleton3D` da Godot 4.8 e Armature/Rigify do Blender).
   * Aplica animações pré-configuradas (`T_Pose`, `Idle_Breathing`, `Walk_Cycle`, `Run_Cycle`, `Jump_Action`, `Talk_Gesture`, `Combat_Ready`) permitindo testar poses e movimentos em tempo real.

6. **Modelagem de Roupas (N Kits) e Comparação Lado a Lado:**
   * Modela as peças de cada um dos N kits detectados, ajusta ao corpo base evitando *clipping* e exibe **todos os N modelos lado a lado** no viewport (uma instância do personagem para cada kit de roupa), sincronizados na mesma pose/animação.

7. **Modelagem e Teste de Acessórios (N Acessórios):**
   * Modela cada acessório a partir de suas 3 vistas (`frente`, `lado`, `costas`) e posiciona no osso correspondente identificado na pose frontal da folha de acessórios, permitindo ligar/desligar e testar cada acessório individualmente ou em conjunto.

8. **Shaders em Todas as Etapas + Download Manual Completo + Integração OpenCode / Antigravity + Exportação Godot 4.8:**
   * Em todas as etapas visuais (Etapas 4, 5, 6 e 7), o usuário escolhe e ajusta em tempo real o **Shader** (ex.: *2D Noir - The Wolf Among Us*, *Cel-Shaded Anime*, *Comic Crosshatch*, *Stylized PBR*, *Retro 2D Quantized*), aplicando ao modelo, roupas e acessórios.
   * Ao final (ou a qualquer momento após o scan), o usuário pode:
     * **Fazer Download Manual de um `.zip` completo ("Workspace Local do Agente")** contendo todos os dados (SQLite + `job_manifest.json`), imagens, texturas geradas, scripts `bpy` prontos, servidor MCP local, Skills para **OpenCode** e **Antigravity**, e configurações prontas.
     * **Conectar um agente do OpenCode ou Google Antigravity** (via MCP ou Skill/CLI) para executar a construção real no **Blender instalado localmente** com **gasto mínimo de tokens** e gerar os arquivos finais prontos para **Godot 4.8**.

---

## 2. Arquitetura Técnica (Tri-Modal: Sandbox Web + Blender Bridge + Agent MCP/CLI)

Como a aplicação será construída no **Google AI Studio (React + Node.js)** e também operará em conjunto com o **Blender local** controlado diretamente pelo usuário ou por agentes (**OpenCode** e **Google Antigravity**), implemente obrigatoriamente esta arquitetura em 3 camadas:

1. **Camada 1 — Modo Preview Web (100% funcional no Sandbox AI Studio):**
   * **Frontend:** React + TypeScript + Tailwind CSS + **Three.js / `@react-three/fiber`** para renderização 3D interativa em todas as etapas, com troca dinâmica de shaders **GLSL** customizados, animações por *Bone Matrix*, visualização **lado a lado dos N kits de roupa** e exportação `.glb` via `GLTFExporter`.
   * **Backend Node.js:** Recebe uploads, executa análise multimodal via `@google/genai`, gera texturas, lê `schemas.json`, gerencia o banco **SQLite** e empacota todo o **Workspace Local `.zip`**.

2. **Camada 2 — Blender Local Bridge (Quando o app roda localmente):**
   * O backend detecta `BLENDER_EXECUTABLE` (ou `blender` no `PATH`) e executa `blender --background --python ./blender_pipeline/run_pipeline.py -- --manifest ./job_manifest.json` via `child_process.spawn` (sem `shell: true`).

3. **Camada 3 — Integração OpenCode & Google Antigravity (MCP Ultra-Enxuto + Agent Skills + CLI):**
   * Funciona em **ambos os cenários**:
     * **Cenário A (Offline via Download `.zip`):** O usuário baixa o `.zip` gerado pelo app no AI Studio, extrai em uma pasta local e abre essa pasta no **OpenCode** ou no **Google Antigravity** (IDE / Antigravity 2.0 / CLI). A pasta já contém as Skills pré-instaladas (`.agents/skills/` e `.opencode/skills/`), os configs MCP (`opencode.jsonc` e `mcp_config.json`), o micro-servidor MCP (`mcp_server/index.mjs`) e o executor de 1 comando (`run_local_build.py`).
     * **Cenário B (Online via MCP HTTP Remoto/Local):** Enquanto o backend do app estiver rodando, ele também expõe um endpoint **Streamable HTTP MCP** em `POST /mcp` (com autenticação por Bearer Token opcional) permitindo que OpenCode ou Antigravity consultem projetos e baixem/executem o build sem precisar exportar manualmente.

---

## 3. Protocolo de Economia Extrema de Tokens (OpenCode & Antigravity)

**REGRA CRÍTICA DE PROJETO:** Agentes como OpenCode e Antigravity cobram/consomem tokens por cada tool schema carregado, por cada arquivo lido e por cada JSON grande retornado por ferramentas MCP. Para garantir **gasto mínimo de tokens (< 400 tokens por geração no Blender)**:

1. **Zero Geração/Leitura de Código `bpy` pelo Agente:**
   * O aplicativo Web já gera **100% dos scripts Python do Blender (`bpy`)** prontos e testados dentro do `.zip`.
   * As instruções da `SKILL.md` devem proibir explicitamente o agente de ler `schemas.json`, ler arquivos `.py` internos ou reescrever código Blender, a menos que ocorra um erro e o usuário peça depuração.

2. **Micro-Servidor MCP com Apenas 3 Ferramentas Enxutas (`mcp_server/index.mjs`):**
   * Implemente um servidor MCP padrão (`@modelcontextprotocol/sdk` ou JSON-RPC 2.0 puro sobre `stdio` sem dependências pesadas) expondo **somente 3 tools** com descrições de no máximo 1–2 linhas:
     1. `charforge_status(workspace_dir?)` → Retorna apenas `{ blender_found, blender_version, projects: [{ id, name, style, kits_count, accessories_count }] }` (`< 120` tokens).
     2. `charforge_build_blender(project_id?, shader_id?, export_godot=true, render_preview=false)` → Dispara `blender --background --python run_pipeline.py` localmente, redireciona o log verboso para `logs/blender_build.log` (NUNCA devolve o stdout inteiro do Blender ao LLM!) e retorna apenas:
        `{ ok: true, duration_sec: 14.2, glb_path: "...", blend_path: "...", godot_dir: "...", warnings_count: 0, log_file: "logs/blender_build.log" }` (`< 100` tokens).
     3. `charforge_inspect_error(log_file)` → Só usada em caso de falha (`ok: false`), retornando apenas as últimas 20 linhas filtradas por `Error`/`Traceback` (`< 200` tokens).

3. **Executor CLI de 1 Comando (Modo Zero-MCP / Zero-Overhead):**
   * Além do MCP, o `.zip` traz o script `run_local_build.py` (Python padrão, zero dependências externas).
   * Se o usuário preferir não ativar nenhum servidor MCP, o agente lê apenas a `SKILL.md` (< 25 linhas) e executa **1 único comando**:
     `python run_local_build.py --shader noir_wolf_among_us --godot`
   * O script detecta o Blender no Windows/Linux/macOS, lê `job_manifest.json` + `charforge.sqlite`, gera tudo no Blender e imprime apenas 4 linhas de resumo no stdout.

4. **Arquivos de Descoberta Automática Incluídos no `.zip`:**
   * `.agents/skills/charforge-blender/SKILL.md` → Lida automaticamente pelo **Google Antigravity** (IDE / 2.0 / CLI) e agentes compatíveis com o padrão aberto Agent Skills.
   * `.opencode/skills/charforge-blender/SKILL.md` → Lida automaticamente pelo **OpenCode**.
   * `opencode.jsonc` → Pronto para configurar o MCP local `charforge` no OpenCode.
   * `mcp_config.json` → Pronto para importar/mesclar nas configurações MCP do Google Antigravity (`mcp_config.json`).

---

## 4. Stack Tecnológica e Segurança

* **Frontend:** React 18+, TypeScript, Vite, Tailwind CSS, Lucide Icons, `three`, `@types/three` (e/ou `@react-three/fiber` + `@react-three/drei`).
* **Backend:** Node.js (Express ou Fastify) com TypeScript.
* **IA Generativa (`@google/genai`):**
  * **Análise de Visão & JSON Estruturado:** Variável `GEMINI_VISION_MODEL` com default `"gemini-3.8-flash"` (configurável).
  * **Geração/Edição de Texturas 2D:** Variável `GEMINI_IMAGE_MODEL` com default `"gemini-nano-banana-3"` (com fallback procedural em canvas/sharp caso a API falhe ou em modo offline).
* **Banco de Dados:** SQLite gerado a partir de `schemas.json` (`node:sqlite` no Node 22+ ou `sql.js` WASM puro com persistência em arquivo `.sqlite` no disco para compatibilidade total no container do AI Studio).
* **Empacotamento:** `archiver` ou `jszip` para gerar o `.zip` do Workspace Local + Pacote Godot 4.8.
* **Regras de Segurança Obrigatórias:**
  * **NUNCA** exponha `GEMINI_API_KEY` no frontend ou dentro do `.zip` exportado; chamadas à Gemini API ocorrem apenas no backend.
  * Valide todos os uploads (`image/png`, `image/jpeg`, `image/webp`, máx. 15 MB por folha, proteção contra *Path Traversal*).
  * Use exclusivamente **queries SQL parametrizadas** (`?`) em todas as operações no SQLite.
  * Ao invocar o Blender via Node.js, Python (`run_local_build.py`) ou MCP (`mcp_server/index.mjs`), use sempre **array de argumentos** (`spawn` / `subprocess.run(..., shell=False)`) e valide que os caminhos pertencem ao diretório do workspace (sem *Command Injection*).

---

## 5. Estrutura de Diretórios Esperada

```text
/
├── schemas.json                           # Fonte única da verdade para geração do SQLite
├── .env.example                           # GEMINI_API_KEY, GEMINI_VISION_MODEL, GEMINI_IMAGE_MODEL, BLENDER_EXECUTABLE, MCP_AUTH_TOKEN
├── package.json
├── client/                                # React + Vite + Three.js + Shaders GLSL
│   ├── src/
│   │   ├── components/
│   │   │   ├── SheetUploader.tsx          # Upload das 3+ categorias de folhas + recorte de vistas
│   │   │   ├── ScanInspector.tsx          # Visualizador de landmarks, proporções e registros do SQLite
│   │   │   ├── TextureStudio.tsx          # Presets de textura + geração IA + preview UV/Atlas
│   │   │   ├── Viewport3D.tsx             # Viewport Three.js multi-estágio (Base, Rig, Kits lado a lado, Acessórios)
│   │   │   ├── ShaderPanel.tsx            # Seletor e sliders em tempo real dos shaders (Noir Wolf Among Us, etc.)
│   │   │   ├── AgentIntegrationModal.tsx  # Painel "OpenCode & Antigravity" (Configs MCP, URL Streamable HTTP, Guia rápido)
│   │   │   └── GodotExporterPanel.tsx     # Exportação Godot 4.8 + Download do ZIP Autossuficiente
│   │   ├── three/
│   │   │   ├── ParametricHuman.ts         # Gerador paramétrico multi-estilo (Realista, Anime, Cartoon Ocidental)
│   │   │   ├── RigAndAnimations.ts        # Hierarquia de ossos + keyframes procedurais (Idle, Walk, Run, etc.)
│   │   │   ├── GarmentBuilder.ts          # Construtor de N kits de roupa + comparação lado a lado
│   │   │   ├── AccessoryBuilder.ts        # Construtor de acessórios a partir de 3 vistas + encaixe em ossos
│   │   │   └── ShadersGLSL.ts             # Shaders WebGL equivalentes aos .gdshader da Godot 4.8
│   │   └── types/character.ts
├── server/                                # Backend Node.js
│   ├── index.ts                           # API REST + Endpoint MCP Streamable HTTP (/mcp)
│   ├── db/
│   │   ├── schemaLoader.ts                # Lê schemas.json e gera/migra o banco SQLite
│   │   └── repository.ts                  # CRUD parametrizado
│   ├── services/
│   │   ├── geminiScanner.ts               # Scanner de folhas com Structured Output JSON
│   │   ├── textureGenerator.ts            # Síntese de texturas IA + presets procedurais
│   │   ├── blenderBridge.ts               # Execução local segura do Blender CLI
│   │   ├── mcpHttpHandler.ts              # Handler MCP Streamable HTTP com os 3 tools enxutos
│   │   └── workspaceZipPackager.ts        # Gera o .zip completo (SQLite + Assets + Blender bpy + MCP + Skills + Godot 4.8)
│   └── templates/
│       ├── blender_scripts/               # Scripts bpy modulares completos
│       ├── agent_bundle/                  # Templates de mcp_server/index.mjs, run_local_build.py, SKILL.md, opencode.jsonc, mcp_config.json
│       └── godot_4_8/                     # Templates .gdshader, .tscn, .gd compatíveis com Godot 4.8
```

---

## 6. Banco de Dados Dinâmico: `schemas.json` → SQLite

Crie na raiz do projeto o arquivo **`schemas.json`** como Fonte Única da Verdade.  
O módulo `server/db/schemaLoader.ts` deve:
1. Ler e validar `schemas.json` na inicialização.
2. Gerar dinamicamente `CREATE TABLE IF NOT EXISTS ...` com `PRAGMA foreign_keys = ON;`.
3. Inserir os presets iniciais (seed) de shaders e texturas.
4. Disponibilizar `GET /api/schema` e uma aba **"Inspector DB"** na UI.

Use esta definição base para `schemas.json`:

```json
{
  "version": "1.1.0",
  "databaseFile": "data/charforge.sqlite",
  "tables": [
    {
      "name": "projects",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "name", "type": "TEXT", "notNull": true },
        { "name": "art_style", "type": "TEXT", "notNull": true },
        { "name": "target_shader_id", "type": "TEXT" },
        { "name": "target_engine", "type": "TEXT", "default": "'godot_4_8'" },
        { "name": "created_at", "type": "TEXT", "notNull": true }
      ]
    },
    {
      "name": "source_sheets",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "project_id", "type": "TEXT", "notNull": true, "references": "projects(id) ON DELETE CASCADE" },
        { "name": "sheet_type", "type": "TEXT", "notNull": true },
        { "name": "kit_index", "type": "INTEGER", "default": "0" },
        { "name": "label", "type": "TEXT", "notNull": true },
        { "name": "file_path", "type": "TEXT", "notNull": true },
        { "name": "detected_views_json", "type": "TEXT", "notNull": true },
        { "name": "neutral_bg_hex", "type": "TEXT" }
      ]
    },
    {
      "name": "scan_proportions",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "project_id", "type": "TEXT", "notNull": true, "references": "projects(id) ON DELETE CASCADE" },
        { "name": "head_to_body_ratio", "type": "REAL", "notNull": true },
        { "name": "total_height_m", "type": "REAL", "notNull": true },
        { "name": "shoulder_width_ratio", "type": "REAL", "notNull": true },
        { "name": "chest_depth_ratio", "type": "REAL", "notNull": true },
        { "name": "waist_width_ratio", "type": "REAL", "notNull": true },
        { "name": "hip_width_ratio", "type": "REAL", "notNull": true },
        { "name": "arm_length_ratio", "type": "REAL", "notNull": true },
        { "name": "leg_length_ratio", "type": "REAL", "notNull": true },
        { "name": "hand_scale", "type": "REAL", "default": "1.0" },
        { "name": "foot_scale", "type": "REAL", "default": "1.0" },
        { "name": "muscle_volume", "type": "REAL", "default": "0.5" },
        { "name": "body_fat_volume", "type": "REAL", "default": "0.3" },
        { "name": "silhouette_profile_json", "type": "TEXT", "notNull": true },
        { "name": "facial_landmarks_json", "type": "TEXT", "notNull": true },
        { "name": "underwear_spec_json", "type": "TEXT", "notNull": true },
        { "name": "ai_description", "type": "TEXT", "notNull": true }
      ]
    },
    {
      "name": "shader_presets",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "name", "type": "TEXT", "notNull": true },
        { "name": "category", "type": "TEXT", "notNull": true },
        { "name": "description", "type": "TEXT", "notNull": true },
        { "name": "uniforms_json", "type": "TEXT", "notNull": true },
        { "name": "glsl_vertex", "type": "TEXT", "notNull": true },
        { "name": "glsl_fragment", "type": "TEXT", "notNull": true },
        { "name": "godot_gdshader", "type": "TEXT", "notNull": true },
        { "name": "is_builtin", "type": "INTEGER", "default": "1" }
      ]
    },
    {
      "name": "texture_presets",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "name", "type": "TEXT", "notNull": true },
        { "name": "style_tag", "type": "TEXT", "notNull": true },
        { "name": "prompt_modifier", "type": "TEXT", "notNull": true },
        { "name": "maps_required_json", "type": "TEXT", "notNull": true },
        { "name": "resolution_px", "type": "INTEGER", "default": "1024" }
      ]
    },
    {
      "name": "generated_textures",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "project_id", "type": "TEXT", "notNull": true, "references": "projects(id) ON DELETE CASCADE" },
        { "name": "target_type", "type": "TEXT", "notNull": true },
        { "name": "target_ref_id", "type": "TEXT", "notNull": true },
        { "name": "preset_id", "type": "TEXT", "references": "texture_presets(id)" },
        { "name": "albedo_path", "type": "TEXT", "notNull": true },
        { "name": "normal_path", "type": "TEXT" },
        { "name": "roughness_path", "type": "TEXT" },
        { "name": "ink_line_path", "type": "TEXT" },
        { "name": "prompt_used", "type": "TEXT", "notNull": true }
      ]
    },
    {
      "name": "outfit_kits",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "project_id", "type": "TEXT", "notNull": true, "references": "projects(id) ON DELETE CASCADE" },
        { "name": "kit_number", "type": "INTEGER", "notNull": true },
        { "name": "kit_name", "type": "TEXT", "notNull": true },
        { "name": "sheet_id", "type": "TEXT", "notNull": true, "references": "source_sheets(id) ON DELETE CASCADE" },
        { "name": "garments_json", "type": "TEXT", "notNull": true },
        { "name": "mesh_config_json", "type": "TEXT", "notNull": true }
      ]
    },
    {
      "name": "accessories",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "project_id", "type": "TEXT", "notNull": true, "references": "projects(id) ON DELETE CASCADE" },
        { "name": "name", "type": "TEXT", "notNull": true },
        { "name": "category", "type": "TEXT", "notNull": true },
        { "name": "attach_bone", "type": "TEXT", "notNull": true },
        { "name": "offset_transform_json", "type": "TEXT", "notNull": true },
        { "name": "views_3_bounds_json", "type": "TEXT", "notNull": true },
        { "name": "mesh_config_json", "type": "TEXT", "notNull": true }
      ]
    },
    {
      "name": "rig_animations",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "project_id", "type": "TEXT", "notNull": true, "references": "projects(id) ON DELETE CASCADE" },
        { "name": "clip_name", "type": "TEXT", "notNull": true },
        { "name": "duration_sec", "type": "REAL", "notNull": true },
        { "name": "fps", "type": "INTEGER", "default": "30" },
        { "name": "looping", "type": "INTEGER", "default": "1" },
        { "name": "keyframes_json", "type": "TEXT", "notNull": true }
      ]
    },
    {
      "name": "export_bundles",
      "columns": [
        { "name": "id", "type": "TEXT", "primaryKey": true },
        { "name": "project_id", "type": "TEXT", "notNull": true, "references": "projects(id) ON DELETE CASCADE" },
        { "name": "target_engine", "type": "TEXT", "notNull": true },
        { "name": "execution_mode", "type": "TEXT", "notNull": true },
        { "name": "bundle_zip_path", "type": "TEXT", "notNull": true },
        { "name": "manifest_json", "type": "TEXT", "notNull": true },
        { "name": "created_at", "type": "TEXT", "notNull": true }
      ]
    }
  ]
}
```

---

## 7. Especificação Funcional de Modelagem, Texturas, Rigging e Shaders

### 7.1 Scanner de Folhas (`geminiScanner.ts`)
1. Detecta cor de fundo neutro dominante e *bounding boxes* de cada vista (`front`, `side_left`, `side_right`, `back`, `top`).
2. Usa `GEMINI_VISION_MODEL` com *Structured Output* (`application/json`) para extrair:
   * **Folha Base:** estilo artístico (`realistic`, `eastern_anime`, `western_cartoon`, `noir_comic`, `chibi_stylized`), razões anatômicas (`head_to_body_ratio`, ombros, peitoral, cintura, quadril, braços, pernas), perfil sagital/frontal em 16 pontos normalizados, traços faciais, cor de pele/cabelo/olhos e especificação das roupas de baixo.
   * **Folhas de Roupas (`1..N`):** lista de peças por kit, caimento (`tight`, `regular`, `oversized`, `flared`), cores, materiais e detalhes de dobra.
   * **Folha de Acessórios:** da pose frontal no personagem extrai `attach_bone` e transform relativo; das 3 poses isoladas (`frente`, `lado`, `costas`) extrai dimensões XYZ, geometria dominante e paleta/material.
3. Grava no SQLite gerado por `schemas.json`.

### 7.2 Presets e Geração de Texturas (`textureGenerator.ts`)
Presets obrigatórios:
1. **`noir_wolf_among_us` — Noir Graphic Novel (*The Wolf Among Us*):** linhas de nanquim (*hand-inked*), hachuras em áreas de dobra, contraste dramático.
2. **`anime_cel` — Anime / Eastern Cel-Texture:** tons planos limpos, gradientes suaves de pele, brilho estilizado de cabelo.
3. **`western_handpainted` — Western Cartoon / Hand-Painted:** pinceladas visíveis com oclusão ambiental pintada no Albedo.
4. **`realistic_pbr` — PBR Realista:** Albedo neutro + Normal + Roughness.
5. **`retro_2d_crisp` — 2D / Pixel-Quantized Atlas:** paleta reduzida de alta nitidez.

### 7.3 Corpo Base, Rigging, Kits Lado a Lado e Acessórios
* **Corpo Base (Apenas Roupas de Baixo):** Deforma malha paramétrica com *edge loops* limpos seguindo `scan_proportions` (Realista ~7.5–8 cabeças, Anime ~5.5–6.5, Cartoon Americano ~4.0–5.5 com `hand_scale`/`foot_scale` customizados).
* **Rigging & Animações:** Hierarquia compatível com `Skeleton3D` Humanoid da Godot 4.8 (`Root`, `Hips`, `Spine`, `Chest`, `UpperChest`, `Neck`, `Head`, `Left/RightShoulder`, `UpperArm`, `LowerArm`, `Hand`, `UpperLeg`, `LowerLeg`, `Foot`, `Toes`), com 7 clipes (`T_Pose`, `Idle_Breathing`, `Walk_Cycle`, `Run_Cycle`, `Jump_Action`, `Talk_Gesture`, `Combat_Ready`) gravados em **NLA Tracks** no Blender.
* **Kits de Roupas (N Kits Lado a Lado):** Modela camadas de roupa por kit com transferência de pesos (`DATA_TRANSFER`) e ocultação de faces cobertas (`MASK`). No viewport 3D, exibe **todas as N instâncias do personagem lado a lado** (`x = index * 1.6m`), animando sincronizadamente com o shader ativo.
* **Acessórios (3 Vistas + Bone Socket):** Modela cada acessório cruzando as vistas `frente/lado/costas` e acopla no osso (`Head`, `UpperChest`, `Hips`, `LeftHand`, `RightHand`, etc.), permitindo testar individualmente ou combinados.

### 7.4 Shaders Pré-Definidos (Paridade GLSL + Blender EEVEE + Godot 4.8 `.gdshader`)
Aplicáveis em **todas as etapas** (Corpo, Rig, Kits Lado a Lado, Acessórios):
1. **`noir_wolf_among_us` (2D Noir HQ):** Cel-shading 2–3 bandas, sombras tingidas em azul-petróleo/roxo noir, hachuras cruzadas (*ink hatching*) nas sombras, contorno externo preto espesso (*Inverted Hull*) e *Rim Light* dramático.
2. **`anime_cel_shader` (Cel-Shading Oriental):** 2 bandas nítidas + leve *tint* rosado na transição de pele + contorno fino.
3. **`western_comic_ink` (Quadrinhos / Halftone):** *Ben-Day dots* em *screen-space* nas penumbras + contorno de nanquim.
4. **`stylized_pbr` (3D Estilizado):** PBR suave com *Rim Light*.
5. **`retro_2d_quantized` (3D com visual 2D quantizado):** Quantização de paleta + sombreamento facetado.

---

## 8. Conteúdo Obrigatório do Pacote Manual `.zip` (Workspace do Agente + Godot 4.8)

Ao clicar em **"Baixar Pacote Completo (.zip)"** (disponível tanto no final quanto logo após gerar texturas/scan), o backend gera um `.zip` **100% autossuficiente** com a seguinte estrutura exata para que o usuário possa extrair em qualquer pasta local e mandar o **OpenCode** ou **Google Antigravity** construir no Blender imediatamente com gasto mínimo de tokens:

```text
charforge_workspace_<character_slug>/
├── README_AGENT_QUICKSTART.md             # Guia de 1 página para o usuário e agente
├── job_manifest.json                      # Resumo compacto (< 3 KB) com IDs, caminhos, shader escolhido e opções
├── data/
│   ├── charforge.sqlite                   # Banco SQLite completo já populado pelo app
│   └── schemas.json                       # Schema de referência
├── source_sheets/                         # Imagens originais enviadas pelo usuário
├── textures/                              # Texturas geradas (albedo, normal, roughness, ink_hatch)
├── run_local_build.py                     # Executor CLI de 1 comando (sem deps externas; detecta Blender e gera tudo)
├── build_windows.bat                      # Atalho duplo-clique Windows
├── build_unix.sh                          # Atalho Linux/macOS
├── mcp_server/
│   ├── package.json
│   └── index.mjs                          # Servidor MCP stdio ultra-enxuto (3 tools, resposta < 150 tokens)
├── opencode.jsonc                         # Config MCP pronta para OpenCode
├── mcp_config.json                        # Config MCP pronta para Google Antigravity
├── .agents/
│   └── skills/
│       └── charforge-blender/
│           └── SKILL.md                   # Skill oficial (padrão Antigravity / cross-tool, < 25 linhas)
├── .opencode/
│   └── skills/
│       └── charforge-blender/
│           └── SKILL.md                   # Skill oficial para OpenCode (< 25 linhas)
├── blender_pipeline/                      # Scripts bpy prontos e modulares (Blender 4.5+ / 5.2+ / 5.3+)
│   ├── run_pipeline.py                    # Orquestrador headless que lê job_manifest.json + data/charforge.sqlite
│   ├── build_base_human.py
│   ├── build_rig_and_anims.py
│   ├── build_outfit_kits.py
│   ├── build_accessories.py
│   ├── apply_shaders_eevee.py
│   └── export_godot_glb.py
├── godot_4_8_templates/                   # Templates prontos (copiados/preenchidos no output final)
│   ├── shaders/
│   │   ├── noir_wolf_among_us.gdshader
│   │   ├── anime_cel_shader.gdshader
│   │   ├── western_comic_ink.gdshader
│   │   ├── stylized_pbr.gdshader
│   │   ├── retro_2d_quantized.gdshader
│   │   └── outline_inverted_hull.gdshader
│   └── scripts/
│       └── character_rig_controller.gd
└── output/                                # Onde o Blender local gravará: .blend, .glb e godot_4_8_project/
```

### Conteúdo Obrigatório da `SKILL.md` (Economia Máxima de Tokens)
Gere o arquivo `SKILL.md` idêntico em `.agents/skills/charforge-blender/SKILL.md` e `.opencode/skills/charforge-blender/SKILL.md` com conteúdo extremamente conciso:

```markdown
---
name: charforge-blender
description: Constroi localmente no Blender o modelo 3D, rig, roupas, acessorios, shaders e pacote Godot 4.8 a partir do CharForge ZIP com gasto minimo de tokens.
---

# CharForge Local Blender Builder

Regras estritas de economia de tokens:
1. NAO leia `schemas.json`, arquivos em `blender_pipeline/` ou imagens binarias.
2. NAO gere nem reescreva codigo Python `bpy` — os scripts ja estao prontos.
3. Se o servidor MCP `charforge` estiver ativo, chame apenas `charforge_build_blender` e reporte o caminho final de `output/`.
4. Sem MCP, execute exatamente 1 comando no terminal na raiz do workspace:
   `python run_local_build.py --manifest job_manifest.json --godot`
5. Somente se o build falhar, leia as ultimas 20 linhas de `logs/blender_build.log` (ou chame `charforge_inspect_error`).
```

### Conteúdo Obrigatório de `opencode.jsonc` e `mcp_config.json`
* **`opencode.jsonc` (OpenCode):**
```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "charforge": {
        "type": "local",
        "command": ["node", "./mcp_server/index.mjs"]
      }
    }
  }
}
```
* **`mcp_config.json` (Google Antigravity IDE / 2.0 / CLI):**
```json
{
  "mcpServers": {
    "charforge": {
      "command": "node",
      "args": ["./mcp_server/index.mjs"],
      "env": {
        "CHARFORGE_WORKSPACE": "."
      }
    }
  }
}
```
*(Na UI do painel `AgentIntegrationModal.tsx`, gere também o bloco equivalente para conexão remota Streamable HTTP apontando para `http://<host>:<port>/mcp` caso o usuário queira conectar o OpenCode/Antigravity diretamente ao servidor web em execução).*

---

## 9. Requisitos Específicos da Exportação para Godot 4.8

Quando `export_godot_glb.py` + `godot48Exporter.ts` (ou `run_local_build.py`) concluírem a construção, a pasta `output/godot_4_8_project/` deve estar pronta para ser arrastada para dentro de `res://` na **Godot 4.8**:

* `models/<character>_rigged.glb` (e `models/<character>_showcase_kits.glb` com os N kits lado a lado + `models/accessories/<acc>.glb`).
* `scenes/<character>_base.tscn` contendo `Node3D`, `Skeleton3D`, `AnimationPlayer` (com todas as NLA tracks importadas), nós de `MeshInstance3D` separados por `Kit_01..Kit_N` e `BoneAttachment3D` para cada acessório.
* `shaders/*.gdshader` compatíveis com **Godot 4.8** (`shader_type spatial;`, `fragment()` e `light()` com `DIFFUSE_LIGHT`, `SPECULAR_LIGHT`, `ATTENUATION`, compatíveis com Forward+, Mobile e Compatibility) + `outline_inverted_hull.gdshader` (`render_mode cull_front, unshaded;`).
* `materials/*.tres` (`ShaderMaterial`) já vinculados às texturas em `textures/`.
* `scripts/character_rig_controller.gd` (GDScript tipado para Godot 4.8 com `@export`, `set_outfit_kit(kit_index: int)`, `toggle_accessory(acc_name: String, enabled: bool)`, `play_animation(anim_name: String)` e `set_shader_preset(...)`).

---

## 10. Interface do Usuário (UX/UI)

Crie uma interface **Estúdio 3D Profissional (Dark Theme)**:
* **Stepper Superior:** `1. Folhas & Scanner` → `2. Banco & Proporções` → `3. Texturas IA` → `4. Corpo Base 3D` → `5. Rig & Animações` → `6. Kits Lado a Lado` → `7. Acessórios` → `8. Exportar & Agentes (OpenCode / Antigravity)`.
* **Painel Lateral Direito Persistente (Shader Studio):** Presente em todas as etapas 3D para alternar shaders em tempo real (*The Wolf Among Us Noir*, *Anime Cel*, etc.) e ajustar sliders.
* **Botão Sempre Acessível no Topo: "Conectar OpenCode / Antigravity & Baixar ZIP":** Abre o modal explicando em 3 passos simples como extrair o `.zip` e disparar a construção no Blender local gastando o mínimo possível de tokens, mostrando inclusive o status do endpoint MCP HTTP e comandos copiáveis com 1 clique.
* **Aba "Inspector DB":** Exibe `schemas.json` e tabelas reais do SQLite.

---

## 11. Critérios de Aceitação (Definition of Done)

Valide obrigatoriamente antes de concluir:
1. O app sobe sem erros no preview Web (`React + Node.js`), cria o SQLite dinamicamente a partir de `schemas.json` e aplica o seed de shaders e texturas.
2. O upload das 3+ categorias de folhas escaneia e grava proporções, N kits de roupas e acessórios com 3 vistas no SQLite.
3. Texturas IA são geradas/ajustadas com presets pré-definidos (incluindo estilo *The Wolf Among Us*).
4. O modelo 3D base (apenas roupas de baixo) reproduz as proporções e estilo da folha, recebe rigging e reproduz animações no viewport.
5. Na etapa de roupas, todos os **N kits** aparecem **lado a lado** sincronizados e com o shader selecionado ativo.
6. Na etapa de acessórios, cada acessório modelado pelas 3 vistas encaixa no osso correspondente e pode ser ligado/desligado.
7. O `.zip` baixado manualmente contém todos os assets, `charforge.sqlite`, `job_manifest.json`, scripts `bpy`, `run_local_build.py`, `mcp_server/index.mjs`, `opencode.jsonc`, `mcp_config.json`, `.agents/skills/charforge-blender/SKILL.md`, `.opencode/skills/charforge-blender/SKILL.md` e templates Godot 4.8.
8. O servidor MCP (`stdio` e `/mcp` HTTP) responde às 3 ferramentas enxutas com payloads compactos (`< 150` tokens), sem nunca despejar logs extensos do Blender no contexto do agente.