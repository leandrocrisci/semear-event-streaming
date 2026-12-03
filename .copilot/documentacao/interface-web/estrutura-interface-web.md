# Estrutura da interface web

A interface web vive em `frontendWeb/` e usa React, TypeScript, Vite, Fluent UI, React Router e Axios.

## Mapa de código

- `src/App.tsx`: providers globais e definição das rotas.
- `src/pages/`: telas do portal.
- `src/components/`: shell de navegação, diálogos, cabeçalhos, indicadores e componentes reutilizáveis.
- `src/context/`: autenticação, tema e registros de eventos.
- `src/services/api.ts`: instância Axios, sessão, autorização e interceptadores de registro.
- `src/services/`: integrações de API adicionais.
- `src/hooks/`: ganchos com comportamento compartilhado entre telas.
- `src/utils/`: funções auxiliares sem responsabilidade visual.
- `src/data/`: conteúdo estático/editorial.
- `src/types.ts`: tipos compartilhados do cliente.

## Princípios

- Use o cliente de API compartilhado para chamadas ao servidor quando aplicável.
- Preserve os providers de autenticação, tema e logs e os padrões existentes de navegação.
- Prefira tokens Fluent UI a cores fixas, salvo exceção visual já documentada.
- Reutilize componentes e utilitários existentes antes de duplicar lógica.
- Evite mover conteúdo editorial e dados estáticos para componentes quando houver padrão em `src/data/`.
- Consulte o código atual: o [antigo contexto de IA](../historico/contexto-ia-interface-web-2026-10.md) é apenas uma referência histórica.

## Validação

Na pasta `frontendWeb/`, execute `npm run build` e `npm run lint`. A compilação também verifica os tipos TypeScript.

