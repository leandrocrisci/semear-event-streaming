# Estratégia de validação

## Comandos existentes

Servidor, a partir de `backendJava/`:

```powershell
.\mvnw.cmd test
```

Interface web, a partir de `frontendWeb/`:

```powershell
npm run build
npm run lint
```

A compilação da interface verifica os tipos (`tsc -b`) antes de gerar os arquivos finais. O `package.json` atual não declara um executor de testes unitários da interface; confirme a configuração antes de criar testes ou adicionar dependências.

## Orientações

- Para mudança Java, rode os testes focados e depois o menor build Maven adequado.
- Para mudança React/TypeScript, execute a compilação e a análise estática nos arquivos ou no projeto conforme o escopo.
- Para alterações de persistência, validar migração em PostgreSQL ou ambiente de teste compatível, sem dados reais.
- Para integração Kafka/Registro de Esquemas, separe testes locais ou simulados das verificações que dependem dos contêineres.
- Não tratar o antigo [plano de testes](../../documentacao/qualidade/plano-de-testes-legado.md) como situação atual: ele descreve endpoints e estrutura de dados anteriores.
- Registre comandos, resultado e limitações no resumo da tarefa.

