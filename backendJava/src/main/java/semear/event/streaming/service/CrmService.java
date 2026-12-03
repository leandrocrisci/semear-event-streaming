package semear.event.streaming.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import semear.event.streaming.model.*;
import semear.event.streaming.repository.*;

import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class CrmService {

    private final CrmInteracaoRepository interacoes;
    private final CrmTarefaRepository tarefas;
    private final CrmOfertaRepository ofertas;
    private final EscolaRepository escolas;
    private final CursoRepository cursos;
    private final ProfessorRepository professores;

    public CrmService(
            CrmInteracaoRepository interacoes,
            CrmTarefaRepository tarefas,
            CrmOfertaRepository ofertas,
            EscolaRepository escolas,
            CursoRepository cursos,
            ProfessorRepository professores) {
        this.interacoes = interacoes;
        this.tarefas = tarefas;
        this.ofertas = ofertas;
        this.escolas = escolas;
        this.cursos = cursos;
        this.professores = professores;
    }

    @Transactional(readOnly = true)
    public List<CrmInteracao> listarInteracoes() {
        return interacoes.findAllByOrderByDataInteracaoDesc();
    }

    public CrmInteracao criarInteracao(CrmInteracao item) {
        vincularInteracao(item);
        return interacoes.save(item);
    }

    public CrmInteracao atualizarInteracao(Long id, CrmInteracao entrada) {
        CrmInteracao atual = interacoes.findById(id).orElseThrow(() -> naoEncontrado("Interação", id));
        atual.setEscola(escola(entrada.getEscola()));
        atual.setCurso(curso(entrada.getCurso()));
        atual.setResponsavel(professor(entrada.getResponsavel()));
        atual.setTipo(entrada.getTipo());
        atual.setAssunto(entrada.getAssunto());
        atual.setDescricao(entrada.getDescricao());
        atual.setDataInteracao(entrada.getDataInteracao());
        atual.setProximoContato(entrada.getProximoContato());
        return interacoes.save(atual);
    }

    public void excluirInteracao(Long id) {
        interacoes.delete(buscarInteracao(id));
    }

    @Transactional(readOnly = true)
    public List<CrmTarefa> listarTarefas() {
        return tarefas.findAllByOrderByDataVencimentoAsc();
    }

    public CrmTarefa criarTarefa(CrmTarefa item) {
        vincularTarefa(item);
        return tarefas.save(item);
    }

    public CrmTarefa atualizarTarefa(Long id, CrmTarefa entrada) {
        CrmTarefa atual = buscarTarefa(id);
        atual.setEscola(escola(entrada.getEscola()));
        atual.setCurso(curso(entrada.getCurso()));
        atual.setResponsavel(professor(entrada.getResponsavel()));
        atual.setTitulo(entrada.getTitulo());
        atual.setDescricao(entrada.getDescricao());
        atual.setPrioridade(entrada.getPrioridade());
        atual.setStatus(entrada.getStatus());
        atual.setDataVencimento(entrada.getDataVencimento());
        atual.setConcluidaEm(entrada.getStatus() == CrmTarefa.Status.concluida
                ? (atual.getConcluidaEm() == null ? LocalDateTime.now() : atual.getConcluidaEm())
                : null);
        return tarefas.save(atual);
    }

    public void excluirTarefa(Long id) {
        tarefas.delete(buscarTarefa(id));
    }

    @Transactional(readOnly = true)
    public List<CrmOferta> listarOfertas() {
        return ofertas.findAllByOrderByCriadaEmDesc();
    }

    public CrmOferta criarOferta(CrmOferta item) {
        vincularOferta(item);
        return ofertas.save(item);
    }

    public CrmOferta atualizarOferta(Long id, CrmOferta entrada) {
        CrmOferta atual = buscarOferta(id);
        atual.setEscola(escola(entrada.getEscola()));
        atual.setCurso(curso(entrada.getCurso()));
        atual.setTitulo(entrada.getTitulo());
        atual.setDescricao(entrada.getDescricao());
        atual.setValorEstimado(entrada.getValorEstimado());
        atual.setStatus(entrada.getStatus());
        atual.setValidade(entrada.getValidade());
        return ofertas.save(atual);
    }

    public void excluirOferta(Long id) {
        ofertas.delete(buscarOferta(id));
    }

    private void vincularInteracao(CrmInteracao item) {
        item.setEscola(escola(item.getEscola()));
        item.setCurso(curso(item.getCurso()));
        item.setResponsavel(professor(item.getResponsavel()));
    }

    private void vincularTarefa(CrmTarefa item) {
        item.setEscola(escola(item.getEscola()));
        item.setCurso(curso(item.getCurso()));
        item.setResponsavel(professor(item.getResponsavel()));
    }

    private void vincularOferta(CrmOferta item) {
        item.setEscola(escola(item.getEscola()));
        item.setCurso(curso(item.getCurso()));
    }

    private Escola escola(Escola entrada) {
        if (entrada == null || entrada.getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escola é obrigatória.");
        }
        return escolas.findById(entrada.getId()).orElseThrow(() -> naoEncontrado("Escola", entrada.getId()));
    }

    private Curso curso(Curso entrada) {
        if (entrada == null) return null;
        if (entrada.getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Curso inválido.");
        }
        return cursos.findById(entrada.getId()).orElseThrow(() -> naoEncontrado("Curso", entrada.getId()));
    }

    private Professor professor(Professor entrada) {
        if (entrada == null) return null;
        if (entrada.getId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Professor responsável inválido.");
        }
        return professores.findById(entrada.getId())
                .orElseThrow(() -> naoEncontrado("Professor", entrada.getId()));
    }

    private CrmInteracao buscarInteracao(Long id) {
        return interacoes.findById(id).orElseThrow(() -> naoEncontrado("Interação", id));
    }

    private CrmTarefa buscarTarefa(Long id) {
        return tarefas.findById(id).orElseThrow(() -> naoEncontrado("Tarefa", id));
    }

    private CrmOferta buscarOferta(Long id) {
        return ofertas.findById(id).orElseThrow(() -> naoEncontrado("Oferta", id));
    }

    private ResponseStatusException naoEncontrado(String recurso, Long id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, recurso + " não encontrado: " + id);
    }
}
