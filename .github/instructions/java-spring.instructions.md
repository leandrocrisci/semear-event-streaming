---
name: Java e Spring Boot
description: Regras para código, configuração e testes do backend Java/Spring deste projeto.
applyTo: "backendJava/src/**/*.java, backendJava/src/**/*.properties, backendJava/pom.xml"
---

# Java e Spring Boot neste repositório

- Leia classes vizinhas antes de introduzir padrões ou dependências. O backend usa Java 25 e Spring Boot 4.2.0; prefira as versões gerenciadas pelo parent Maven e justifique qualquer versão sobrescrita.
- Siga convenções Java: pacotes em minúsculas; tipos de domínio em `PascalCase` e no singular; métodos, campos e variáveis em `camelCase`; constantes `static final` em `UPPER_SNAKE_CASE`. Use plurais para coleções, métodos que retornam listas e contagens. Prefira nomes claros e consistentes com o domínio; nomes de arquivos Java acompanham o tipo público.
- Preserve `controller → service → repository`, injeção por construtor, validação Bean Validation e transações na camada de serviço. Use DTOs para não expor entidades ou campos sensíveis em respostas.
- Prefira coesão, imutabilidade quando adequada, interfaces nos limites úteis e composição antes de herança. Aplique SOLID e padrões de projeto quando reduzirem acoplamento ou tornarem uma regra mais clara; evite camadas, abstrações e padrões cerimoniais sem necessidade.
- Use `Optional` principalmente como tipo de retorno para ausência explícita, não como campo de entidade/DTO nem como substituto de validação. Trate nullability e contratos nas fronteiras; não use `var` quando o tipo deixar de ser óbvio.
- Faça validação e autorização no servidor. Não confie em dados enviados pelo cliente, não exponha stack traces, SQL, segredos ou detalhes internos em mensagens e logs.
- Segredos e endereços variáveis devem vir de configuração externa. Configure timeouts, limites e tratamento explícito para chamadas a Kafka, Schema Registry, banco e serviços remotos; falha ou timeout não deve ficar oculto.
- Para concorrência, explique a propriedade de estado e ciclo de vida. Virtual threads são uma opção a avaliar para I/O bloqueante, não uma obrigação; não habilite nem reestruture concorrência sem medir e considerar dependências, limites e cancelamento.
- Para persistência, mantenha compatibilidade com PostgreSQL e `spring.jpa.hibernate.ddl-auto=none`. Não altere o schema com DDL implícito. Inspecione migrações e dados antes de propor operações irreversíveis.
- Em mudanças funcionais, escolha testes proporcionais ao risco: unitários para regras isoladas, slices do Spring para camadas específicas e integração quando o contrato depender de infraestrutura. Cubra sucesso, falhas e limites relevantes; não imponha percentuais de cobertura sem uma meta aprovada.
- Atualize UML, CRC, ERD, ADR ou documentação apenas quando a mudança tornar o artefato existente incorreto ou quando ele for necessário para explicar uma decisão. Diagramas devem refletir fontes verificadas, não ser gerados por obrigação para cada classe.
- Para APIs, preserve contratos e use respostas de erro consistentes (Problem Details/RFC 9457 quando compatível com a API existente). Trate compatibilidade, autenticação, autorização, validação, limites, timeouts e observabilidade conforme a fronteira afetada.
- Ao explicar um trecho, descreva o que faz, por que existe, a alternativa simples e a principal limitação. Priorize clareza de quem está aprendendo Java e Spring.
