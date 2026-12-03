# Site de documentação

Este site usa [Docusaurus](https://docusaurus.io/) e lê os documentos de
`documentacao/` na raiz do repositório. Ele é separado da aplicação React em
`frontendWeb/`.

## Requisitos e execução local

Use Node.js 20 ou superior. No PowerShell:

```powershell
npm ci
npm run start
```

O servidor local abre o site e atualiza as páginas durante a edição.

## Build

```powershell
npm run build
npm run serve
```

O conteúdo estático é gerado em `build/`. O workflow
`.github/workflows/docs-sync.yml` publica `documentacao/` no GitHub Pages com
Jekyll; ele não executa `docusaurus deploy`.
