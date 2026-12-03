package semear.event.streaming.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import semear.event.streaming.model.SchemaImportado;

import java.util.Optional;

@Repository
public interface SchemaImportadoRepository extends JpaRepository<SchemaImportado, Long> {

    Optional<SchemaImportado> findByNome(String nome);

    /** Impede dois módulos apontando para o mesmo subject. */
    boolean existsBySubjectAndIdNot(String subject, Long id);
}
