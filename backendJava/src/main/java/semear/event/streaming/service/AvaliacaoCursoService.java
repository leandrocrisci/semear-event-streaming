package semear.event.streaming.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import semear.event.streaming.dto.AvaliacaoDecisaoRequest;
import semear.event.streaming.model.AvaliacaoCurso;
import semear.event.streaming.model.AvaliacaoStatus;
import semear.event.streaming.model.Curso;
import semear.event.streaming.model.Professor;
import semear.event.streaming.repository.AvaliacaoCursoRepository;
import semear.event.streaming.repository.ProfessorRepository;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class AvaliacaoCursoService {

    private final AvaliacaoCursoRepository avaliacaoCursoRepository;
    private final CursoService cursoService;
    private final ProfessorRepository professorRepository;

    public AvaliacaoCursoService(AvaliacaoCursoRepository avaliacaoCursoRepository,
                                 CursoService cursoService,
                                 ProfessorRepository professorRepository) {
        this.avaliacaoCursoRepository = avaliacaoCursoRepository;
        this.cursoService = cursoService;
        this.professorRepository = professorRepository;
    }

    /** Endpoint público: somente avaliações aprovadas podem alimentar indicadores. */
    public List<AvaliacaoCurso> listarTodas() {
        return avaliacaoCursoRepository.findByStatusOrderByIdDesc(AvaliacaoStatus.APROVADA);
    }

    /** Fila de trabalho para a interface autenticada. */
    public List<AvaliacaoCurso> listarParaGestao() {
        return avaliacaoCursoRepository.findAll();
    }

    public AvaliacaoCurso buscarPorId(Long id) {
        AvaliacaoCurso avaliacao = avaliacaoCursoRepository.findById(id)
                .orElseThrow(() -> naoEncontrada(id));
        if (avaliacao.getStatus() != AvaliacaoStatus.APROVADA) {
            throw naoEncontrada(id);
        }
        return avaliacao;
    }

    public List<AvaliacaoCurso> buscarPorCurso(Long cursoId) {
        return avaliacaoCursoRepository.findByCursoIdAndStatusOrderByIdDesc(
                cursoId, AvaliacaoStatus.APROVADA);
    }

    public AvaliacaoCurso salvar(Long cursoId, AvaliacaoCurso avaliacao, String emailAutenticado) {
        Curso curso = cursoService.buscarPorId(cursoId);
        Professor autor = professorAutenticado(emailAutenticado);
        avaliacao.setCurso(curso);
        avaliacao.setCriadoPorProfessorId(autor.getId());
        avaliacao.setStatus(AvaliacaoStatus.PENDENTE);
        return avaliacaoCursoRepository.save(avaliacao);
    }

    public AvaliacaoCurso atualizar(Long id, AvaliacaoCurso dados, String emailAutenticado) {
        AvaliacaoCurso avaliacao = obterParaGestao(id);
        Professor autor = professorAutenticado(emailAutenticado);
        validarAutor(autor, avaliacao);
        if (avaliacao.getStatus() == AvaliacaoStatus.APROVADA) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Uma avaliação aprovada não pode ser alterada.");
        }

        avaliacao.setNota(dados.getNota());
        avaliacao.setObservacao(dados.getObservacao());
        avaliacao.setDataAvaliacao(dados.getDataAvaliacao());
        avaliacao.setRelevanciaConteudo(dados.getRelevanciaConteudo());
        avaliacao.setDidaticaApoioDocente(dados.getDidaticaApoioDocente());
        avaliacao.setMateriaisAcessibilidade(dados.getMateriaisAcessibilidade());
        avaliacao.setAvaliacaoFeedback(dados.getAvaliacaoFeedback());
        avaliacao.setAplicacaoPratica(dados.getAplicacaoPratica());
        if (avaliacao.getStatus() == AvaliacaoStatus.DEVOLVIDA) {
            avaliacao.setStatus(AvaliacaoStatus.PENDENTE);
        }
        return avaliacaoCursoRepository.save(avaliacao);
    }

    public AvaliacaoCurso decidir(Long id, AvaliacaoDecisaoRequest decisao, String emailAutenticado) {
        AvaliacaoCurso avaliacao = obterParaGestao(id);
        if (avaliacao.getStatus() != AvaliacaoStatus.PENDENTE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Somente avaliações pendentes podem receber decisão.");
        }
        if (decisao.status() != AvaliacaoStatus.APROVADA && decisao.status() != AvaliacaoStatus.DEVOLVIDA) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A decisão deve aprovar ou devolver para correção.");
        }
        Professor decisor = professorAutenticado(emailAutenticado);
        avaliacao.setStatus(decisao.status());
        avaliacao.setJustificativaDecisao(decisao.justificativa().trim());
        avaliacao.setDecididoPorProfessorId(decisor.getId());
        avaliacao.setDataDecisao(OffsetDateTime.now());
        return avaliacaoCursoRepository.save(avaliacao);
    }

    public void deletar(Long id) {
        obterParaGestao(id);
        avaliacaoCursoRepository.deleteById(id);
    }

    private AvaliacaoCurso obterParaGestao(Long id) {
        return avaliacaoCursoRepository.findById(id).orElseThrow(() -> naoEncontrada(id));
    }

    private Professor professorAutenticado(String email) {
        return professorRepository.findFirstByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "A conta autenticada não está vinculada a um professor."));
    }

    private void validarAutor(Professor autor, AvaliacaoCurso avaliacao) {
        if (!autor.getId().equals(avaliacao.getCriadoPorProfessorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Somente o professor que registrou a avaliação pode corrigi-la.");
        }
    }

    private ResponseStatusException naoEncontrada(Long id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Avaliação de curso não encontrada com id: " + id);
    }
}
