package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.CrmOferta;

import java.util.List;

@Repository
public interface CrmOfertaRepository extends JpaRepository<CrmOferta, Long> {
    List<CrmOferta> findAllByOrderByCriadaEmDesc();
}
