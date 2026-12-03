---
slug: /intro
---

# Semear Event Streaming

O Semear é um projeto acadêmico de gestão educacional com três componentes:
uma aplicação web React, uma API Java com Spring Boot e um aplicativo desktop
WinUI 3. PostgreSQL armazena os dados transacionais. Kafka, Avro, Schema
Registry e Kafka Connect são usados em um laboratório didático separado dos
fluxos de negócio.

Para requisitos, configuração local, comandos de execução e testes, consulte
o [README do repositório](https://github.com/leandrocrisci/semear-event-streaming/blob/main/README.md).
O [diagrama de arquitetura editável](https://github.com/leandrocrisci/semear-event-streaming/blob/main/arquitetura.drawio)
complementa a visão geral.

As configurações locais do laboratório não representam alta disponibilidade
nem devem ser copiadas para produção sem revisar autenticação, topologia,
compatibilidade de schemas e tolerância a falhas.
