---
name: C# e .NET
description: Convenções de implementação e nomenclatura para os projetos WinUI e Azure Functions.
applyTo: "FrontWinUI3/**/*.cs, FrontWinUI3.Tests/**/*.cs"
---

# C# e .NET

- Use namespaces e tipos em `PascalCase`; tipos de domínio devem representar uma entidade ou conceito singular.
- Use `PascalCase` para métodos, propriedades e eventos públicos; use `camelCase` para parâmetros e variáveis locais. Campos privados seguem o padrão `_camelCase` já adotado.
- Use plurais para propriedades e parâmetros que representam coleções e para contagens (`Escolas`, `TotalAlunos`). Em enums, escolha nomes singulares para cada estado/conceito.
- Mantenha o nome do arquivo igual ao tipo público principal quando houver um tipo por arquivo. Arquivos agregadores existentes só devem ser divididos quando isso melhorar manutenção de forma concreta.
- Preserve a forma serializada dos contratos JSON existentes ao renomear tipos internos. Uma mudança em nomes de propriedades serializadas exige compatibilidade e migração explícitas.
- Mantenha nullable reference types habilitados e siga o estilo dos projetos próximos.
