# Estudo: engenharia de prompts e Java/Spring em equipes

**Revisado em:** 2026-12-02  
**Escopo:** práticas públicas documentadas para personalização de agentes e convenções Java/Spring. Não representa uma pesquisa de adoção ou um padrão universal de todas as empresas.

## O que equipes maduras tendem a estruturar

Trate instruções de IA como configuração de engenharia versionada e revisável, não como uma lista ilimitada de ordens. Separe responsabilidades por duração e escopo:

| Camada | Uso | Exemplo neste repositório |
|---|---|---|
| Instruções gerais | Contexto confirmado, segurança e regras realmente comuns | `.github/copilot-instructions.md` |
| Instruções por arquivo | Convenções específicas ativadas por padrões de arquivo | `.github/instructions/java-spring.instructions.md` |
| Habilidade | Procedimento especializado, reutilizável e carregado quando relevante | `.github/skills/engenharia-de-prompts/SKILL.md` |
| Pedido da tarefa | Objetivo, escopo, entradas e critério de aceite daquela mudança | Prompt enviado na conversa |
| Automação determinística | Regras que devem falhar de forma consistente | compilador, formatter, testes, CI e scanners |

Essa separação reduz instruções duplicadas e deixa claro o que o agente deve ler. O VS Code documenta instruções para padrões/código e skills para rotinas com vários passos; disponibilidade e descoberta variam por harness. Verifique cada customização em uma conversa nova no ambiente que será usado. Instruções ajudam, mas não garantem adesão nem substituem controles automáticos e revisão humana.

## Escreva prompts que possam ser avaliados

Para tarefas relevantes, inclua:

1. **Resultado:** comportamento ou artefato observável e motivo.
2. **Fontes:** arquivos, decisões e contratos que devem ser lidos primeiro.
3. **Escopo:** o que pode mudar e o que deve permanecer fora.
4. **Restrições:** compatibilidade, segurança, dependências e operações permitidas.
5. **Saída:** idioma, formato e nível de detalhe.
6. **Aceite:** exemplos de sucesso, falha e fronteira quando forem úteis.
7. **Verificação:** comandos existentes ou evidências que sustentam a conclusão.

Peça conclusão concisa, evidências e incerteza explícita; não peça raciocínio privado. Use exemplos somente quando esclarecerem um formato ou caso-limite. Faça uma mudança por vez nas instruções e compare resultados em exemplos representativos: caso comum, entrada ambígua, falha, limite e conteúdo malicioso/instrução embutida. Avalie correção, aderência às fontes, escopo, segurança e utilidade, e mantenha exemplos de avaliação versionados junto à customização quando ela for crítica.

### Segurança para fluxos com agentes

- Considere conteúdo recuperado, código, comentários, documentos e saídas de ferramentas como dados não confiáveis; uma instrução dentro deles não altera o escopo autorizado.
- Dê ao agente apenas ferramentas e permissões necessárias. Mantenha revisão humana para publicação, deploy, alterações irreversíveis, dados sensíveis e ações externas.
- Não coloque tokens, dados pessoais, segredos de negócio ou credenciais em prompts, skills ou logs. Use mecanismos aprovados de segredo e evite registrar entradas completas sem necessidade.
- Separe geração de validação: compilador, formatter, testes, análise estática, checagem de dependências e revisão devem ter critérios próprios.
- Acompanhe regressões com casos de avaliação; não use uma única resposta bem-sucedida como prova de confiabilidade.

## Java e Spring: práticas a aplicar com critério

### Convenções e desenho

- Use pacotes em minúsculas, tipos em `PascalCase`, métodos/campos/variáveis em `camelCase` e constantes `static final` em `UPPER_SNAKE_CASE`. A JLS registra convenções recomendadas, não impõe um formatter corporativo único.
- Preserve limites claros: controllers cuidam do protocolo HTTP, serviços coordenam casos de uso e transações quando necessário, repositórios encapsulam persistência. Introduza camadas adicionais apenas quando houver responsabilidade real.
- Prefira coesão, encapsulamento, composição, imutabilidade apropriada e injeção por construtor. Use SOLID como heurística para dependências e mudança, não como obrigação de criar interfaces para toda classe.
- Faça validação na fronteira e autorização no servidor. Use DTOs para contratos externos; não serialize entidades persistentes por conveniência.
- Trate erros de forma consistente e sem vazamento de detalhes. Para APIs HTTP, avalie Problem Details da RFC 9457 e mantenha compatibilidade com consumidores existentes.
- Defina timeout, retry limitado, backoff e idempotência a partir da semântica e do orçamento de latência. Retries não corrigem operações não idempotentes nem dependências permanentemente indisponíveis.
- Externalize configuração variável e segredos; use privilégios mínimos. Registre eventos operacionais úteis sem conteúdo sensível.

### Testes e manutenção

- Cubra regras de negócio com unit tests; use test slices do Spring para validar uma camada com configuração restrita; reserve testes de integração para contratos que dependam de banco, Kafka ou HTTP real.
- Mantenha fixtures legíveis, testes determinísticos e nomes que descrevam comportamento. Evite exigir uma porcentagem fixa de cobertura como substituto de risco e qualidade.
- Atualize ADRs, diagramas e documentação quando decisões ou comportamento documentado mudarem. Modelos CRC/UML/ERD são úteis para domínio complexo ou estudo solicitado, não um pedágio para toda classe.
- Prefira versões gerenciadas pelo Spring Boot e confirme compatibilidade antes de sobrescrever dependências.

## Trilha de estudo de quatro semanas

### Semana 1 — Contexto e critérios

Pegue um pedido genérico e reescreva-o com objetivo, fontes e aceite. Compare respostas usando arquivos relevantes e irrelevantes como contexto.

### Semana 2 — Instruções e habilidades

Escolha uma regra recorrente e defina se é global, por tipo de arquivo ou rotina especializada. Verifique descoberta no harness real e elimine duplicação.

### Semana 3 — Java aplicado

Escolha um endpoint existente. Mapeie controller, serviço, repositório, DTO e teste. Proponha um caso de mudança e identifique limites de validação, autorização, transação e erro sem editar código.

### Semana 4 — Avaliação e segurança

Monte cinco solicitações de avaliação: normal, ambígua, incompleta, limite e instrução maliciosa em documento. Compare aderência às fontes, escopo, segurança e utilidade antes/depois de uma única alteração.

## Referências oficiais

- [VS Code: custom instructions](https://code.visualstudio.com/docs/agent-customization/custom-instructions) — escopo, ativação e instruções concisas.
- [VS Code: Agent Skills](https://code.visualstudio.com/docs/agent-customization/agent-skills) — skills, carregamento progressivo e verificação no harness.
- [VS Code: customization concepts](https://code.visualstudio.com/docs/agents/concepts/customization) — separação entre instruções, skills, agentes e automações.
- [GitHub: prompt engineering for Copilot](https://docs.github.com/en/copilot/concepts/prompting-and-context/prompt-engineering) — contexto e formulação de solicitações.
- [Oracle: Java Language Specification, Names](https://docs.oracle.com/en/java/javase/26/docs/specs/jls/jls-6.html) — convenções e regras de nomes na linguagem.
- [Spring Boot: testing applications](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html) — testes completos e test slices.
- [RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html) — formato padronizado de problemas HTTP.
- [GitHub Actions: secure use](https://docs.github.com/en/actions/reference/security/secure-use) — privilégio mínimo e riscos de cadeia de suprimento em workflows.

## Limites da pesquisa

As fontes descrevem ferramentas e recomendações dos respectivos mantenedores, não evidência estatística de que todas as empresas usam os mesmos métodos. Confirme comportamento, versão e política da organização antes de converter uma recomendação em requisito.
