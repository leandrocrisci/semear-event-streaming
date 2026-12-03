# Padrões de nomenclatura

Estas convenções se aplicam aos projetos Java/Spring, React/TypeScript e
WinUI/.NET do repositório. O objetivo é identificar conceitos de domínio com
nomes claros, sem confundir uma entidade singular com uma coleção.

## Convenções por linguagem

| Elemento | Java | React / TypeScript | C# / .NET |
|---|---|---|---|
| Pacote / namespace | pacote em `lowercase` | — | namespace em `PascalCase` |
| Tipo ou entidade | `PascalCase`, substantivo singular | tipo em `PascalCase`, substantivo singular | `PascalCase`, substantivo singular |
| Componente/página | — | componente em `PascalCase`; página usa substantivo singular + `Page` | — |
| Método/função | `camelCase` | `camelCase`; hooks começam com `use` | `PascalCase` para membros públicos |
| Campo/variável/parâmetro | `camelCase` | `camelCase` | `_camelCase` para campos privados; `camelCase` para variáveis e parâmetros |
| Constante | `UPPER_SNAKE_CASE` para `static final` | `UPPER_SNAKE_CASE` para constantes de módulo conforme o padrão local | `PascalCase` |
| Arquivo | nome do tipo público | nome do componente exportado | nome do tipo público principal |

Exemplos: `Escola`, `AvaliacaoQualidade`, `EscolaPage` e `DashboardResult`
são tipos singulares. Já `List<Escola> escolas`, `getEscolas`,
`totalEscolas` e `IReadOnlyList<EscolaGeo> Escolas` descrevem coleções ou
contagens e devem permanecer no plural.

## Contratos e coleções

Plural não é erro quando descreve múltiplos recursos. Endpoints como
`/api/escolas`, tabelas que armazenam várias escolas, tópicos que carregam
eventos de muitas entidades e propriedades JSON que contêm arrays continuam
plurais quando essa é a semântica atual. Não os renomeie apenas para cumprir
uma regra textual de singular.

Quando uma mudança realmente precisar alterar um nome publicado:

1. identifique os produtores e consumidores (incluindo frontend, banco,
   Kafka/Connect e integrações desktop);
2. mantenha compatibilidade ou forneça uma migração/reversão explícita;
3. atualize testes, schemas, documentação e os dados existentes;
4. valide o contrato antigo e o novo antes de remover aliases.

Não altere nomes de rotas, tabelas, colunas, tópicos, subjects ou propriedades
serializadas em uma simples refatoração interna.

## Resultado da validação desta revisão

- Os tipos de domínio Java e os tipos centrais TypeScript examinados já usam
  nomes singulares e o casing esperado.
- Os componentes de páginas que tinham apenas nomes de recursos no plural
  foram padronizados como nomes singulares com sufixo `Page`.
- O tipo C# `IndicadoresGlobais` foi renomeado para `ResumoGlobal`; a
  estrutura JSON do dashboard permanece inalterada.
- Nomes plurais restantes representam listas, relatórios com várias linhas,
  métricas agregadas ou contratos de coleção e foram mantidos por clareza.

## VS Code e perfil da equipe

O workspace fornece configurações em `.vscode/settings.json` e recomendações
de extensões em `.vscode/extensions.json`. Para aplicar também ao usuário,
abra **Preferences: Open User Settings (JSON)** na Command Palette e copie
somente as configurações desejadas; configurações globais afetam outros
projetos, enquanto `.vscode/settings.json` afeta este workspace.

Para criar e compartilhar um perfil:

1. Abra **Manage (engrenagem) → Profiles → Create Profile** e dê um nome ao
   perfil da equipe.
2. Instale GitHub Copilot (`GitHub.copilot`), GitHub Copilot Chat
   (`GitHub.copilot-chat`) e Markdown Preview Mermaid Support
   (`bierner.markdown-mermaid`). O workspace também sugere essas extensões.
3. Em **Profiles**, use **Export Profile** para gerar um arquivo ou um link
   compartilhável, conforme as opções oferecidas pela versão instalada do
   VS Code.
4. Revise o conteúdo exportado antes de compartilhar. Não inclua tokens,
   credenciais, caminhos locais privados nem configurações de outros projetos.

O perfil não é necessário para que as instruções versionadas do Copilot
funcionem; ele apenas facilita replicar extensões e preferências.
