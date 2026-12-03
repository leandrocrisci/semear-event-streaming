package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.CrmInteracao;

import java.util.List;

@Repository
public interface CrmInteracaoRepository extends JpaRepository<CrmInteracao, Long> {
    List<CrmInteracao> findAllByOrderByDataInteracaoDesc();
}
