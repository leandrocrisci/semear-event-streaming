---
name: React e TypeScript
description: Convenções de implementação e nomenclatura para a aplicação React com TypeScript.
applyTo: "frontendWeb/src/**/*.ts, frontendWeb/src/**/*.tsx"
---

# React e TypeScript

- Use TypeScript estrito e tipos explícitos; evite `any`.
- Nomeie tipos e componentes React em `PascalCase`. Prefira substantivos de domínio no singular; para páginas, acrescente `Page` ao nome singular, como `EscolaPage`.
- Nomeie funções, hooks, parâmetros, variáveis e propriedades em `camelCase`. Hooks começam com `use`; constantes imutáveis de módulo podem usar `UPPER_SNAKE_CASE`, conforme o padrão local.
- Use nomes plurais para arrays, mapas de coleções, funções de listagem e contagens (`escolas`, `listarEscolas`, `totalEscolas`). Isso descreve o valor, não viola a regra de singular para tipos de entidade.
- Arquivos de componentes exportados devem acompanhar o nome do componente quando isso não exigir quebrar uma rota ou importação externa.
- Preserve os nomes já publicados em rotas, JSON e API. Mudanças nesses contratos exigem compatibilidade, documentação e migração explícitas.
