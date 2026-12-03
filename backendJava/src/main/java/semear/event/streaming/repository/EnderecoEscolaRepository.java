package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.EnderecoEscola;

import java.util.Optional;

@Repository
public interface EnderecoEscolaRepository extends JpaRepository<EnderecoEscola, Long> {
    // Alinhado para retornar Optional devido ao mapeamento OneToOne
    Optional<EnderecoEscola> findByEscolaId(Long escolaId);
    Optional<EnderecoEscola> findByUuid(String uuid);
}