package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.AvaliacaoCurso;
import semear.event.streaming.model.AvaliacaoStatus;
import java.util.List;

@Repository
public interface AvaliacaoCursoRepository extends JpaRepository<AvaliacaoCurso, Long> {
    List<AvaliacaoCurso> findByStatusOrderByIdDesc(AvaliacaoStatus status);

    List<AvaliacaoCurso> findByCursoIdAndStatusOrderByIdDesc(Long cursoId, AvaliacaoStatus status);
}
