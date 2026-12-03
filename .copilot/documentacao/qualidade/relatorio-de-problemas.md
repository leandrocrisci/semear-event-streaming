# Relatório de problemas preexistentes

**Data do registro:** 25/11/2026  
**Escopo:** análise estática dos componentes do laboratório Kafka e Registro de Esquemas.  
**Estado:** os três problemas preexistentes foram corrigidos localmente e validados abaixo. A [resposta intermediária arquivada](../historico/resposta-correcoes-2026-11-25.md) registra uma etapa anterior e não reflete o estado final do item 3.

## 1. Inicializador de estado chamava `Date.now()` durante a renderização — corrigido

- **Arquivo:** [KafkaRegistros.tsx](../../../frontendWeb/src/pages/KafkaRegistros.tsx)
- **Localização original:** linha 111
- **Regra:** `react-hooks/purity`
- **Trecho:** `useState(Date.now())`
- **Problema:** a expressão `Date.now()` é avaliada em cada renderização, embora o valor seja usado pelo React somente na inicialização. Isso torna a renderização impura e aciona a análise estática.
- **Correção:** o inicializador agora é uma função (`useState(() => Date.now())`), mantendo a leitura inicial do relógio e eliminando a chamada durante renderizações subsequentes.

## 2. Estado da tabela era limpo sincronamente dentro de um efeito — corrigido

- **Arquivo:** [KafkaRegistros.tsx](../../../frontendWeb/src/pages/KafkaRegistros.tsx)
- **Localização original:** linha 148
- **Regra:** `react-hooks/set-state-in-effect`
- **Trecho:** `setDados([])` no efeito que reage à mudança de módulo.
- **Problema:** atualizar estado imediatamente no corpo do efeito pode causar uma renderização em cascata. O efeito também inicia a busca dos dados do módulo selecionado.
- **Correção:** os registros carregados agora guardam o módulo de origem e só são exibidos quando correspondem à aba selecionada. O carregamento é iniciado em uma função de retorno agendada, com cancelamento ao encerrar o efeito; o estado de carregamento é derivado e o botão Atualizar controla o recarregamento.

## 3. Estado do menu era atualizado sincronamente dentro de um efeito — corrigido

- **Arquivo:** [Sidebar.tsx](../../../frontendWeb/src/components/Sidebar.tsx)
- **Localização original:** linha 144
- **Regra:** `react-hooks/set-state-in-effect`
- **Trecho:** `setAberto(false)` no efeito que observa `pathname`.
- **Problema:** o menu é fechado por uma atualização de estado executada diretamente no efeito após a navegação, gerando o diagnóstico de renderização em cascata.
- **Correção:** a Sidebar agora compara o `pathname` durante a renderização e fecha a gaveta quando a rota muda, incluindo navegação pelo histórico do navegador.

## Verificação após correções

A análise estática direcionada foi executada novamente:

```powershell
cd frontendWeb
npx eslint src/pages/KafkaRegistros.tsx src/components/Sidebar.tsx src/pages/SchemaRegistry.tsx src/pages/SchemaImportacao.tsx src/pages/SchemaContratos.tsx src/services/schemasApi.ts
```

**Resultado:** sucesso, 0 erros e 0 avisos nos arquivos listados. `npm run build` também passou. O Vite ainda exibe um aviso de pacote gerado acima de 1 MB, fora do escopo deste relatório. A verificação é direcionada; não representa uma varredura completa de todos os arquivos do repositório.
