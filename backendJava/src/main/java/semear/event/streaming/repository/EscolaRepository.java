package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.Escola;

import java.util.List;
import java.util.Optional;

@Repository
public interface EscolaRepository extends JpaRepository<Escola, Long> {

    List<Escola> findByNomeContainingIgnoreCase(String nome);

    List<Escola> findByTipo(String tipo);

    Optional<Escola> findByUuid(String uuid);
}
