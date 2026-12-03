# Convenções de engenharia

## Servidor

- Java e Spring Boot; use os pacotes existentes (`controller`, `dto`, `model`, `repository`, `service`, `security`, `lab`).
- Preserve injeção por construtor e a separação de responsabilidades presente no código.
- Use Bean Validation nos contratos de entrada quando o padrão da operação já o adotar.
- Mantenha persistência PostgreSQL compatível com entidades JPA e migrações SQL explícitas.
- Nunca inserir credenciais ou dados locais em arquivos versionados.

## Interface web

- React com TypeScript, Vite e Fluent UI v9.
- Use `frontendWeb/src/services/api.ts` para chamadas à API quando aplicável.
- Reutilize componentes, contextos, ganchos e utilitários existentes antes de duplicar lógica.
- Mantenha os textos voltados ao usuário em português e preserve suporte ao tema existente.
- Siga ESLint e o padrão visual já adotado nas telas.

## Integrações

- Mudanças Kafka/Avro devem preservar a compatibilidade dos esquemas e respeitar o fluxo explícito de homologação no Registro de Esquemas (Schema Registry).
- Não presuma que Kafka substitui a persistência transacional ou que uma gravação assíncrona foi concluída sem confirmação.
- Manter os limites entre API pública e endpoints administrativos.

## Documentação e alterações

- Atualize documentação diretamente relacionada, sem reescrever arquivos alheios à tarefa.
- Identifique claramente procedimentos históricos e comandos que dependem do ambiente.
- Não executar scripts destrutivos nem alterar produção durante validação local.
- Faça mudanças precisas; não altere trabalho local preexistente.

