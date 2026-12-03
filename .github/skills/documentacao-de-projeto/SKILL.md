---
name: documentacao-de-projeto
description: Avalia, cria ou atualiza documentação moderna e versionável para o Semear, incluindo arquitetura, ADRs, domínio, APIs, operação, testes e diagramas. Use quando documentação estiver desatualizada, dispersa ou precisar acompanhar uma mudança.
argument-hint: "[documento, módulo ou mudança]"
---

# Documentação de projeto

Trabalhe em documentação como código: concisa, revisável, vinculada às fontes e atualizada junto da mudança. Não altere código de aplicação nesta habilidade.

## Procedimento

1. Determine o objetivo, os leitores, o nível de detalhe e se o pedido autoriza criar ou editar arquivos.
2. Leia documentação existente, configuração e código relacionados; identifique duplicações e documentos históricos.
3. Use o projeto atual como fonte de verdade. Rotule fatos não confirmados, decisões pendentes e comportamento planejado.
4. Escolha apenas os documentos necessários: README de entrada, arquitetura, modelo de domínio/dados, contratos, operação/testes ou ADR.
5. Para decisão arquitetural, use um ADR curto com contexto, decisão, alternativas consideradas e consequências; não fabrique decisões já aprovadas.
6. Use Mermaid para conteúdo textual quando facilitar revisão; mantenha Draw.io se ele já for a fonte editável.
7. Atualize links relativos e referências relacionadas, sem ampliar a edição a arquivos não pedidos.
8. Verifique links, títulos, trechos de código e coerência com as fontes. Informe o que não foi verificado.

## Estrutura sugerida

- **README:** propósito, requisitos, configuração segura, execução, testes e solução de problemas.
- **Arquitetura:** contexto, componentes, integrações, segurança, implantação e limites.
- **Modelo de dados/domínio:** conceitos, relações, constraints e fonte de cada afirmação.
- **ADR:** decisão, status, contexto, alternativas e consequências.
- **Operação:** configuração sem segredos, observabilidade, backup/restore, incidentes e responsáveis.
- **Testes:** comandos existentes, escopo coberto e lacunas conhecidas.

Adapte a estrutura ao tamanho acadêmico e didático do projeto; não imponha um framework documental completo quando poucos arquivos claros forem suficientes.

## Limites e entrega

- Preserve o idioma português do Brasil e os nomes existentes no projeto.
- Não copie grandes trechos de templates ou guias de terceiros; cite fontes e produza texto próprio.
- Não apresente diagrama, teste, deploy ou política como existente sem evidência.
- Se o usuário pediu somente avaliação, não edite arquivos.
- Se arquivos forem editados por autorização explícita, liste caminhos, resumo e verificações executadas.
