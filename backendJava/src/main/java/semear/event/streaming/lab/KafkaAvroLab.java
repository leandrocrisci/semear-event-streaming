package semear.event.streaming.lab;

import io.confluent.kafka.serializers.KafkaAvroDeserializer;
import io.confluent.kafka.serializers.KafkaAvroSerializer;
import org.apache.avro.generic.GenericRecord;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.header.Header;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import jakarta.annotation.PreDestroy;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.TimeUnit;

@Component
public class KafkaAvroLab {

    private final String bootstrap;
    private final String registryUrl;
    private final KafkaProducer<String, Object> producer;

    public KafkaAvroLab(
            @Value("${spring.kafka.bootstrap-servers}") String bootstrap,
            @Value("${app.lab.schema-registry-url}") String registryUrl) {
        this.bootstrap = bootstrap;
        this.registryUrl = registryUrl;

        Properties properties = new Properties();
        properties.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap);
        properties.put("schema.registry.url", registryUrl);
        properties.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
        properties.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, KafkaAvroSerializer.class.getName());
        properties.put(ProducerConfig.ACKS_CONFIG, "all");
        properties.put("auto.register.schemas", "false");
        properties.put("use.latest.version", "true");
        this.producer = new KafkaProducer<>(properties);
    }

    @PreDestroy
    void fechar() {
        producer.close(Duration.ofSeconds(3));
    }

    public void publicar(Modulo modulo, GenericRecord registro, String thread, long criadoEm)
            throws Exception {
        String chave = registro.get("uuid").toString();
        ProducerRecord<String, Object> record =
                new ProducerRecord<>(modulo.topico(), chave, registro);
        record.headers().add("lab-thread", thread.getBytes(StandardCharsets.UTF_8));
        record.headers().add("lab-criado-em", Long.toString(criadoEm).getBytes(StandardCharsets.UTF_8));
        producer.send(record).get(10, TimeUnit.SECONDS);
    }

    public Map<String, MensagemLab> lerUltimoDeCadaChave(Modulo modulo) {
        Properties properties = new Properties();
        properties.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap);
        properties.put("schema.registry.url", registryUrl);
        properties.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        properties.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, KafkaAvroDeserializer.class.getName());
        properties.put("specific.avro.reader", "false");
        properties.put(ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, "false");
        properties.put(ConsumerConfig.GROUP_ID_CONFIG, "lab-reader-" + modulo.nome());
        properties.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");

        Map<String, MensagemLab> ultimo = new LinkedHashMap<>();
        try (KafkaConsumer<String, Object> consumer = new KafkaConsumer<>(properties)) {
            var infos = consumer.partitionsFor(modulo.topico());
            if (infos == null || infos.isEmpty()) {
                return ultimo;
            }

            List<TopicPartition> partitions = infos.stream()
                    .map(info -> new TopicPartition(modulo.topico(), info.partition()))
                    .toList();
            consumer.assign(partitions);
            consumer.seekToBeginning(partitions);
            Map<TopicPartition, Long> endOffsets = consumer.endOffsets(partitions);

            while (partitions.stream().anyMatch(partition ->
                    consumer.position(partition) < endOffsets.get(partition))) {
                for (ConsumerRecord<String, Object> record : consumer.poll(Duration.ofMillis(500))) {
                    if (record.value() == null) {
                        ultimo.remove(record.key());
                        continue;
                    }
                    if (!(record.value() instanceof GenericRecord value)) {
                        throw new IllegalStateException(
                                "Mensagem Avro inesperada no tópico " + modulo.topico());
                    }
                    String criadoEmHeader = header(record, "lab-criado-em");
                    Long criadoEm = criadoEmHeader != null ? Long.valueOf(criadoEmHeader) : null;
                    ultimo.put(record.key(), new MensagemLab(
                            record.key(),
                            value,
                            record.partition(),
                            record.offset(),
                            record.timestamp(),
                            header(record, "lab-thread"),
                            criadoEm));
                }
            }
        } catch (Exception ex) {
            throw new IllegalStateException("Falha ao ler o Kafka: " + ex.getMessage(), ex);
        }
        return ultimo;
    }

    private String header(ConsumerRecord<?, ?> record, String nome) {
        Header header = record.headers().lastHeader(nome);
        return header == null ? null : new String(header.value(), StandardCharsets.UTF_8);
    }
}
