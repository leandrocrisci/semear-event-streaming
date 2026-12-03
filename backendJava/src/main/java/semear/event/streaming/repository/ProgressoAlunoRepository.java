package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.ProgressoAluno;

import java.util.List;

@Repository
public interface ProgressoAlunoRepository extends JpaRepository<ProgressoAluno, Long> {

    List<ProgressoAluno> findByAlunoId(Long alunoId);

    List<ProgressoAluno> findByCursoId(Long cursoId);
}
