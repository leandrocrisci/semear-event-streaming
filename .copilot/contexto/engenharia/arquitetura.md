# Arquitetura atual

## Visão geral

O produto principal é uma aplicação web cliente-servidor:

```text
Navegador
  └── frontendWeb: React + TypeScript + Vite + Fluent UI
        └── HTTP/JSON (Axios, prefixo /api)
              └── backendJava: Spring Boot REST API
                    ├── Spring Security / JWT
                    ├── serviços e repositórios Spring Data JPA
                    ├── PostgreSQL
                    └── integração/laboratório Kafka e Registro de Esquemas
```

A interface web pode usar o proxy do Vite durante o desenvolvimento ou um endereço configurado por ambiente. A API escuta na porta configurada por `server.port` (8090 local, salvo variável `PORT`). Consulte as configurações atuais antes de mudar endereços.

## Servidor Java

Aplicação Spring Boot em `backendJava/`, com os principais papéis:

- `controller/`: endpoints REST.
- `dto/`: contratos de entrada/saída onde adotados.
- `model/`: entidades e enums do domínio.
- `service/`: lógica de aplicação e coordenação.
- `repository/`: persistência Spring Data JPA.
- `security/`: autenticação e autorização JWT.
- `lab/`: módulos de laboratório e integração Kafka/Avro.
- `util/`: utilitários, incluindo suporte a Avro.

O esquema é administrado por scripts e migrações SQL; `spring.jpa.hibernate.ddl-auto=none` impede que o Hibernate o crie automaticamente. Inspecione o conteúdo antes de executar qualquer SQL.

## Interface web

Aplicação React/TypeScript em `frontendWeb/src/`:

- `App.tsx`: providers e roteamento.
- `pages/`: telas.
- `components/`: componentes reutilizáveis.
- `context/`: autenticação, tema e registros de eventos.
- `services/`: cliente HTTP e serviços de integração.
- `hooks/`, `utils/`, `data/` e `types.ts`: lógica compartilhada organizada por responsabilidade.

As chamadas à API passam pelo serviço HTTP compartilhado quando aplicável. O cliente Axios inclui sessão/autorização e integração com logs de rede/auditoria.

## Integrações e módulos auxiliares

- PostgreSQL é o armazenamento transacional principal.
- Kafka, Registro de Esquemas e Avro são usados nas funcionalidades de laboratório; não presuma que todo fluxo de domínio dependa deles.
- A configuração de mapas/geoprocessamento existe em uma pasta WinUI ignorada no `.gitignore` desta cópia. Não a considere parte da arquitetura versionada sem confirmação.
- Scripts MySQL antigos são material de migração/histórico; PostgreSQL é a configuração atual descrita no README.

## Decisões e cuidados

- Preserve a separação controller → service → repository; evite regra de negócio em controller ou componente visual.
- Não usar `ddl-auto` para alterar silenciosamente o esquema.
- Alterações de banco precisam ser compatíveis com PostgreSQL e manter coerência com as entidades JPA.
- Mudanças de contrato devem considerar chamadas e tipos compartilhados na interface web.
- A documentação antiga de planos e guias está identificada em [Referências históricas](../../documentacao/historico/).
- O diagrama disponível na raiz é [arquitetura.drawio](../../../arquitetura.drawio).

