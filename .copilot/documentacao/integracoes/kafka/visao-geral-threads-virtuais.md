# Threads virtuais em Java

## O que são

Threads virtuais são threads leves gerenciadas pela JVM, disponíveis como recurso estável desde o Java 21. Elas permitem executar muitas tarefas concorrentes sem criar uma thread de sistema operacional para cada tarefa. A JVM agenda as threads virtuais sobre um conjunto menor de threads de plataforma.

Uma thread virtual continua sendo uma thread: tem sua própria pilha, executa código Java e pode bloquear enquanto aguarda operações de entrada e saída (I/O). Enquanto ela espera uma operação bloqueante compatível, a JVM normalmente pode liberar a thread de plataforma para executar outra thread virtual.

## Exemplo mínimo

```java
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    Future<String> resultado = executor.submit(() -> {
        Thread.sleep(100);
        return "Executado em thread virtual: " + Thread.currentThread().isVirtual();
    });

    System.out.println(resultado.get());
}
```

`newVirtualThreadPerTaskExecutor()` cria uma thread virtual por tarefa. O `try` fecha o executor e aguarda a conclusão das tarefas enviadas.

## Quando usar

- Tarefas com muita espera de I/O, como chamadas HTTP, acesso ao banco ou ao Kafka.
- Servidores que precisam manter muitas operações bloqueantes concorrentes.
- Código imperativo que ficaria mais complexo se fosse reescrito com funções de retorno ou programação reativa.

## Quando não usar

- Para acelerar cálculos intensivos de CPU. Threads virtuais não adicionam capacidade de processamento; para isso, use paralelismo limitado conforme os núcleos disponíveis.
- Para remover limites de recursos externos. Banco, pool de conexões, Kafka, APIs e limites de taxa continuam tendo capacidade finita.
- Como forma de criar trabalho ilimitado. Limite filas, concorrência e tamanho de lotes quando o sistema puder receber carga excessiva.

## Comparação com threads de plataforma

Threads de plataforma são respaldadas diretamente por threads do sistema operacional e são mais custosas em grande quantidade. Threads virtuais são mais leves e adequadas a muitas tarefas bloqueantes. Elas não tornam cada tarefa individual necessariamente mais rápida; o ganho costuma estar em suportar mais tarefas concorrentes com menos recursos.

Um conjunto fixo de threads de plataforma limita quantas tarefas executam ao mesmo tempo. Um executor de threads virtuais normalmente cria uma thread virtual para cada tarefa; limites de concorrência devem ser aplicados separadamente quando necessário.

## Cuidados importantes

- Não use `synchronized` ou código nativo em caminhos de bloqueio sem entender o comportamento de pinning da versão do Java em uso. Versões recentes do Java reduziram situações de pinning; consulte a documentação da JDK alvo.
- Não guarde estado de negócio apenas em memória se ele precisar sobreviver a uma reinicialização. Virtual threads não são armazenamento nem mecanismo de persistência.
- Compartilhe com segurança os objetos acessados por múltiplas threads. Use estruturas concorrentes ou sincronização apropriada para estado mutável compartilhado.
- Trate cancelamento, exceções e encerramento do executor. Submeter uma tarefa não significa que ela concluiu com sucesso.
- Meça o sistema inteiro. A capacidade do banco de dados ou de um serviço remoto pode se tornar o gargalo mesmo quando a aplicação consegue criar muitas virtual threads.

## Este projeto

A página **Cursos: Virtual Threads e Kafka** implementa um experimento:

1. O curso é inserido primeiro em um `ConcurrentHashMap` em memória.
2. Uma thread virtual ou uma thread de plataforma publica o curso no Kafka.
3. Outra ação lê o tópico e grava os registros no PostgreSQL.
4. A tela compara onde cada curso está e mostra a thread que publicou.

O caminho memória → Kafka é intencionalmente didático, mas não é durável: se a aplicação parar antes da publicação, um curso que só existe na memória será perdido. Compare esse fluxo com o módulo de escolas, que publica no Kafka antes de importar para o PostgreSQL.

Antes de executar a tela, aplique [migration_007_cursos_virtual_threads.sql](../../../../.sql/migration_007_cursos_virtual_threads.sql) no banco `semeardb` e reinicie o servidor. A página está disponível na rota `/virtual-threads`.

Para executar o experimento, use Java 21 ou superior. A versão de compilação configurada neste repositório está em [backendJava/pom.xml](../../../../backendJava/pom.xml). Consulte também [curso-threads-virtuais.md](./curso-threads-virtuais.md) para a sequência de experimentos e os detalhes dos endpoints.
