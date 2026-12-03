package semear.event.streaming.lab;

public record RegistroLab(
        String uuid,
        String titulo,
        boolean naMemoria,
        boolean noKafka,
        boolean noPostgres,
        boolean desatualizado,
        String estado,
        String erro,
        Long criadoEm,
        Long transferirEm,
        String thread,
        Integer kafkaPartition,
        Long kafkaOffset,
        Long kafkaTimestamp,
        Long postgresId,
        String syncOrigem,
        Long gravadoPgEm
) {}
