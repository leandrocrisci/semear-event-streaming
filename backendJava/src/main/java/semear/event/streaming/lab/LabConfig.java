package semear.event.streaming.lab;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaAdmin.NewTopics;

@Configuration
public class LabConfig {

    @Bean
    NewTopics topicosLab(ModuloRegistry registry) {
        return new NewTopics(registry.todos().stream()
                .map(modulo -> TopicBuilder.name(modulo.topico())
                        .partitions(3)
                        .replicas(1)
                        .build())
                .toArray(org.apache.kafka.clients.admin.NewTopic[]::new));
    }
}
