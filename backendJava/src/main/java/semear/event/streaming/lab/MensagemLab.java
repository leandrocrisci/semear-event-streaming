package semear.event.streaming.lab;

import org.apache.avro.generic.GenericRecord;

public record MensagemLab(
        String key,
        GenericRecord valor,
        int partition,
        long offset,
        long timestamp,
        String thread,
        Long criadoEm
) {}
