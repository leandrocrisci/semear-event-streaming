> **Registro histórico intermediário.** O item sobre `Sidebar.tsx` ainda estava pendente quando esta resposta foi escrita; o relatório final em [relatorio-de-problemas.md](../qualidade/relatorio-de-problemas.md) registra a correção validada posteriormente.

Corrigi os itens 1 e 2 em KafkaRegistros.tsx. O item 3 (Sidebar.tsx) fica com você, porque não recebi esse arquivo, mas o padrão da correção está abaixo.

Reproduzi no meu ambiente os mesmos três erros, com o eslint-plugin-react-hooks 7.1.1. Depois das correções, KafkaRegistros.tsx, SchemaRegistry.tsx, SchemaImportacao.tsx e SchemaContratos.tsx passaram com 0 erros e 0 avisos. O seu ESLint pode ter outras regras, então rode o seu comando para confirmar.

1. Date.now() na renderização (KafkaRegistros.tsx, linha 111)

Troquei useState(Date.now()) por useState(() => Date.now()). O valor continua sendo lido uma única vez, mas dentro de uma função inicializadora, que o lint aceita. O relógio continua exato desde a primeira renderização, então a contagem regressiva não pisca.

2. setDados([]) dentro de um efeito (linha 148)

Esse erro escondia outro. Ao tirar o setDados([]), a análise estática passou a reclamar de carregar(modulo, true), porque ele chamava setLoading(true) de forma síncrona. Por isso a correção teve quatro partes:

Dados por módulo: os dados agora guardam de qual módulo vieram ({ modulo, registros }), e a tela só mostra os que combinam com a aba atual. Não precisa mais limpar nada ao trocar de aba.
Carregamento derivado: o estado de carregamento passou a ser calculado (módulo ainda não carregado ou em recarga). O botão Atualizar continua indicando a atividade, agora acionado no clique pela função recarregar.
Busca em função de retorno: o efeito inicia a busca dentro de um `setTimeout(..., 0)` com uma função de cancelamento. Isso atende à regra da análise estática: alterar estado em uma função de retorno, não no corpo do efeito. Na prática, a primeira carga espera um instante imperceptível.
`useMemo` para os dados: os dados derivados passaram a usar `useMemo`, porque a análise estática indicou que poderiam mudar a cada renderização.
3. setAberto(false) no efeito (Sidebar.tsx, linha 144)

Troque o efeito que observa pathname pelo padrão de ajustar o estado durante a renderização, o mesmo que o React recomenda para resetar estado quando uma prop muda:

tsx
const [pathAnterior, setPathAnterior] = useState(pathname);
if (pathname !== pathAnterior) {
  setPathAnterior(pathname);
  setAberto(false);
}

Apague o useEffect antigo e, se ficar sem uso, a importação. Esse padrão passou na análise estática em um trecho de teste, mas não na sua Sidebar real. Se você me mandar o arquivo, eu aplico diretamente. Fechar a gaveta ao clicar nos links, como o relatório sugere, também funciona, mas não cobre o botão voltar do navegador.

Dois erros meus, no mesmo padrão

Ao executar a análise estática nos arquivos que criei antes, SchemaImportacao.tsx e SchemaContratos.tsx também apresentavam erro de estado dentro de efeito. Corrigi os dois:

Em SchemaImportacao.tsx, a busca inicial também passou a ser executada em uma função de retorno.
Em SchemaContratos.tsx, a seleção passou a redefinir os campos no próprio evento do seletor, e o contrato carregado fica associado ao esquema selecionado.