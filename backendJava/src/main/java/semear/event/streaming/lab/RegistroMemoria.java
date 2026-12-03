package semear.event.streaming.lab;

import org.apache.avro.generic.GenericRecord;

public class RegistroMemoria {
    public final String uuid;
    public final Modulo modulo;
    public final GenericRecord dado;
    public final long criadoEm = System.currentTimeMillis();
    public final long transferirEm;
    public volatile String estado = "NA_MEMORIA";
    public volatile String thread;
    public volatile Thread virtualThread;
    public volatile boolean descartado;
    public volatile String erro;

    public RegistroMemoria(Modulo modulo, GenericRecord dado, long atrasoMs) {
        this.modulo = modulo;
        this.dado = dado;
        this.uuid = dado.get("uuid").toString();
        this.transferirEm = criadoEm + atrasoMs;
    }
}
