# Plano de modernização: runtime Java e organização conservadora

**Projeto**: Semear Event Streaming

## Contexto técnico confirmado

- **Estado inicial observado**: Java 25 / Spring Boot 3.5.16; atualizado
  nesta execução para Java 27 / Spring Boot 4.2.0 com autorização expressa do
  usuário em 22/11/2026.
- **Build**: Maven Wrapper 3.9.16.
- **Backend identificado**: `backendJava`; o código usa o pacote-base
  `semear.event.streaming`.
- **Docker**: `backendJava/Dockerfile` usa Temurin 27 no build/runtime e o Maven
  Wrapper 3.9.16 para evitar depender de tag Maven/JDK não publicada.
- **CI**: não foram encontrados workflows GitHub Actions rastreados.
- **Diretório paralelo**: `projetofinal/` não tem fontes Java fora de `target/`;
  seu conteúdo observado é ignorado pelo Git. Isso não autoriza apagá-lo.

## Verificação da versão Java

Na data informada (22/11/2026), o JDK 27 já é GA: o projeto OpenJDK registra
GA em 15/09/2026 e disponibiliza builds de JDK 27.

- [OpenJDK JDK 27 — status e cronograma](https://openjdk.org/projects/jdk/27/)
- [Builds OpenJDK JDK 27](https://jdk.java.net/27/)

O Spring Boot 3.5.16, atualmente declarado no `pom.xml`, documenta suporte até
Java 25; o Spring Boot 4.2.0 documenta suporte até Java 27:

- [Requisitos Spring Boot 3.5](https://docs.spring.io/spring-boot/3.5/system-requirements.html)
- [Requisitos Spring Boot 4.2](https://docs.spring.io/spring-boot/4.2/system-requirements.html)

Java 27 foi autorizado pelo usuário, e a matriz oficial de Spring Boot 4.2.0
confirma suporte até Java 27. As dependências e integrações foram examinadas
durante a execução e ajustadas somente onde a arquitetura modular do Boot 4
exigia compatibilidade.

## Objetivos

1. Alinhar runtime, compilação, imagens Docker, eventuais automações e
   documentação à versão Java aprovada, somente após verificar compatibilidade.
2. Organizar/reduzir duplicações apenas quando uso, origem e histórico
   demonstrarem uma mudança segura, preservando trabalho preexistente e dados.
3. Executar somente a validação mínima adequada ao escopo.

## Abordagem e limites

Antes de editar qualquer arquivo de implementação:

- Registrar branch, estado completo do worktree e histórico/referências Git
  pertinentes. O worktree já contém alterações preexistentes, inclusive em
  `README.md`, `backendJava/pom.xml`, fontes Java e testes; não as descartar,
  reverter, sobrescrever ou incluir por acidente.
- Reexaminar manifests e wrappers Java, Dockerfiles, workflows CI, scripts e
  documentação de execução; confirmar diretórios Java paralelos, referências
  e usos; conferir a classe de entrada real. Distinguir arquivos rastreados,
  ignorados, gerados e dados do usuário.
- Verificar a matriz oficial de suporte da versão GA Java e dos frameworks e
  dependências usados antes de escolher qualquer alvo ou imagem.
- Não remover nem mover arquivos com base apenas em semelhança. Não limpar
  `target/`, dados ou arquivos não rastreados como parte de uma deduplicação.
  Se a limpeza depender de escolher qual implementação/diretório oficial
  manter, parar antes da ação destrutiva e pedir decisão explícita ao usuário.
- Atualizar apenas documentação diretamente afetada. Comparar o estado final
  com o estado inicial e validar somente o backend Java afetado.

## Resumo de impacto

| Área | Estado atual | Resultado condicionado |
|---|---|---|
| Backend Java | Java 25 / Spring Boot 3.5.16 | Java 27 / Spring Boot 4.2.0 |
| Build e execução | Maven Wrapper 3.9.16; Docker Java 25 | Maven Wrapper 3.9.16; Docker Temurin 27 |
| Estrutura | `backendJava` contém o código; `projetofinal` contém apenas `target/` observado | Nenhuma remoção/movimentação sem evidência e decisão quando necessária |
| Validação | Testes Maven existentes | Build e testes backend mínimos pertinentes |

## Questão em aberto

- [x] Autorizado pelo usuário em 22/11/2026: atualizar para Java 27 e Spring
  Boot 4.2.0, se necessário. A matriz oficial confirma Spring Boot 4.2.0 até
  Java 27. Manter a atualização focada no necessário à compatibilidade.

Esta autorização substitui a condição anterior de parar para perguntar.

## Critérios de conclusão

- A escolha Java é sustentada por fontes oficiais de GA e matrizes de
  compatibilidade verificadas, sem presumir suporte não documentado.
- Nenhum framework ou arquivo de usuário é alterado sem necessidade e
  autorização; nenhuma alteração preexistente é perdida.
- Não há remoções/movimentações ambíguas. Se a decisão sobre o diretório
  canônico não puder ser estabelecida com evidências, a execução para e
  consulta o usuário.
- Documentação e pins efetivamente necessários ficam consistentes.
- Build e testes mínimos do backend passam; resultados e limitações são
  reportados.

## Registro de execução

- Baseline do backend no JDK 25: `mvnw.cmd -f pom.xml clean test -q` concluído
  com sucesso.
- Worktree já tinha alterações locais em README, POM, fontes e testes.
  Preservá-las; não realizar checkout/commit nem descartar mudanças.
- Diretórios candidatos a duplicação, como `projetofinal/target`, são
  ignorados e não demonstram uma implementação canônica alternativa. Não
  remover nem mover.
