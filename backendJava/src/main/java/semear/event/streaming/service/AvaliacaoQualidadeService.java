package semear.event.streaming.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import semear.event.streaming.dto.AvaliacaoDecisaoRequest;
import semear.event.streaming.model.AvaliacaoQualidade;
import semear.event.streaming.model.AvaliacaoStatus;
import semear.event.streaming.model.Escola;
import semear.event.streaming.model.Professor;
import semear.event.streaming.repository.AvaliacaoQualidadeRepository;
import semear.event.streaming.repository.ProfessorRepository;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class AvaliacaoQualidadeService {

    private final AvaliacaoQualidadeRepository avaliacaoQualidadeRepository;
    private final EscolaService escolaService;
    private final ProfessorRepository professorRepository;

    public AvaliacaoQualidadeService(AvaliacaoQualidadeRepository avaliacaoQualidadeRepository,
                                     EscolaService escolaService,
                                     ProfessorRepository professorRepository) {
        this.avaliacaoQualidadeRepository = avaliacaoQualidadeRepository;
        this.escolaService = escolaService;
        this.professorRepository = professorRepository;
    }

    /** Endpoint público: somente avaliações aprovadas podem alimentar indicadores. */
    public List<AvaliacaoQualidade> listarTodas() {
        return avaliacaoQualidadeRepository.findByStatusOrderByIdDesc(AvaliacaoStatus.APROVADA);
    }

    /** Fila de trabalho para a interface autenticada. */
    public List<AvaliacaoQualidade> listarParaGestao() {
        return avaliacaoQualidadeRepository.findAll();
    }

    public AvaliacaoQualidade buscarPorId(Long id) {
        AvaliacaoQualidade avaliacao = avaliacaoQualidadeRepository.findById(id)
                .orElseThrow(() -> naoEncontrada(id));
        if (avaliacao.getStatus() != AvaliacaoStatus.APROVADA) {
            throw naoEncontrada(id);
        }
        return avaliacao;
    }

    public List<AvaliacaoQualidade> buscarPorEscola(Long escolaId) {
        return avaliacaoQualidadeRepository.findByEscolaIdAndStatusOrderByIdDesc(
                escolaId, AvaliacaoStatus.APROVADA);
    }

    public AvaliacaoQualidade salvar(Long escolaId, AvaliacaoQualidade avaliacao, String emailAutenticado) {
        Escola escola = escolaService.buscarPorId(escolaId);
        Professor autor = professorAutenticado(emailAutenticado);
        avaliacao.setEscola(escola);
        avaliacao.setCriadoPorProfessorId(autor.getId());
        avaliacao.setStatus(AvaliacaoStatus.PENDENTE);
        return avaliacaoQualidadeRepository.save(avaliacao);
    }

    public AvaliacaoQualidade atualizar(Long id, AvaliacaoQualidade dados, String emailAutenticado) {
        AvaliacaoQualidade avaliacao = obterParaGestao(id);
        Professor autor = professorAutenticado(emailAutenticado);
        validarAutor(autor, avaliacao);
        if (avaliacao.getStatus() == AvaliacaoStatus.APROVADA) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Uma avaliação aprovada não pode ser alterada.");
        }

        avaliacao.setNota(dados.getNota());
        avaliacao.setComentario(dados.getComentario());
        avaliacao.setDataAvaliacao(dados.getDataAvaliacao());
        avaliacao.setInclusaoAcessibilidade(dados.getInclusaoAcessibilidade());
        avaliacao.setSegurancaBemEstar(dados.getSegurancaBemEstar());
        avaliacao.setInfraestruturaRecursos(dados.getInfraestruturaRecursos());
        avaliacao.setEnsinoAprendizagem(dados.getEnsinoAprendizagem());
        avaliacao.setParticipacaoGestao(dados.getParticipacaoGestao());
        if (avaliacao.getStatus() == AvaliacaoStatus.DEVOLVIDA) {
            avaliacao.setStatus(AvaliacaoStatus.PENDENTE);
        }
        return avaliacaoQualidadeRepository.save(avaliacao);
    }

    public AvaliacaoQualidade decidir(Long id, AvaliacaoDecisaoRequest decisao, String emailAutenticado) {
        AvaliacaoQualidade avaliacao = obterParaGestao(id);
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
        return avaliacaoQualidadeRepository.save(avaliacao);
    }

    public void deletar(Long id) {
        obterParaGestao(id);
        avaliacaoQualidadeRepository.deleteById(id);
    }

    private AvaliacaoQualidade obterParaGestao(Long id) {
        return avaliacaoQualidadeRepository.findById(id).orElseThrow(() -> naoEncontrada(id));
    }

    private Professor professorAutenticado(String email) {
        return professorRepository.findFirstByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "A conta autenticada não está vinculada a um professor."));
    }

    private void validarAutor(Professor autor, AvaliacaoQualidade avaliacao) {
        if (!autor.getId().equals(avaliacao.getCriadoPorProfessorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Somente o professor que registrou a avaliação pode corrigi-la.");
        }
    }

    private ResponseStatusException naoEncontrada(Long id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Avaliação de qualidade não encontrada com id: " + id);
    }
}
