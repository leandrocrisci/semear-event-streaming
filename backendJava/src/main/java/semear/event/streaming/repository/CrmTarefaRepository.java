package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.CrmTarefa;

import java.util.List;

@Repository
public interface CrmTarefaRepository extends JpaRepository<CrmTarefa, Long> {
    List<CrmTarefa> findAllByOrderByDataVencimentoAsc();
}
