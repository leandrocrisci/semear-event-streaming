package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.AvaliacaoQualidade;
import semear.event.streaming.model.AvaliacaoStatus;

import java.util.List;

@Repository
public interface AvaliacaoQualidadeRepository extends JpaRepository<AvaliacaoQualidade, Long> {

    List<AvaliacaoQualidade> findByStatusOrderByIdDesc(AvaliacaoStatus status);

    List<AvaliacaoQualidade> findByEscolaIdAndStatusOrderByIdDesc(Long escolaId, AvaliacaoStatus status);
}
