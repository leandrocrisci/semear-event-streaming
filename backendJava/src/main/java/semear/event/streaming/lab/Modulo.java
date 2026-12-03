package semear.event.streaming.lab;

import org.apache.avro.Schema;

import java.util.List;

public record Modulo(
        String nome,
        String titulo,
        String campoTitulo,
        String topico,
        String tabela,
        Schema schema,
        List<Referencia> referencias
) {
    public Modulo {
        referencias = List.copyOf(referencias);
    }

    public String subject() {
        return topico + "-value";
    }
}
