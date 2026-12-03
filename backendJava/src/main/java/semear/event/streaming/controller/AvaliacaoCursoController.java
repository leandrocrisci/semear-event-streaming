package semear.event.streaming.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import semear.event.streaming.dto.AvaliacaoCursoRequest;
import semear.event.streaming.dto.AvaliacaoDecisaoRequest;
import semear.event.streaming.model.AvaliacaoCurso;
import semear.event.streaming.service.AvaliacaoCursoService;
import java.util.List;
import java.security.Principal;

@RestController
@RequestMapping("/api/avaliacoes-cursos")
public class AvaliacaoCursoController {

    private final AvaliacaoCursoService avaliacaoCursoService;

    public AvaliacaoCursoController(AvaliacaoCursoService avaliacaoCursoService) {
        this.avaliacaoCursoService = avaliacaoCursoService;
    }

    @GetMapping
    public ResponseEntity<List<AvaliacaoCurso>> listarTodas() {
        return ResponseEntity.ok(avaliacaoCursoService.listarTodas());
    }

    @GetMapping("/gestao")
    public ResponseEntity<List<AvaliacaoCurso>> listarParaGestao() {
        return ResponseEntity.ok(avaliacaoCursoService.listarParaGestao());
    }

    @GetMapping("/{id}")
    public ResponseEntity<AvaliacaoCurso> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(avaliacaoCursoService.buscarPorId(id));
    }

    @GetMapping("/curso/{cursoId}")
    public ResponseEntity<List<AvaliacaoCurso>> buscarPorCurso(@PathVariable Long cursoId) {
        return ResponseEntity.ok(avaliacaoCursoService.buscarPorCurso(cursoId));
    }

    @PostMapping("/curso/{cursoId}")
    public ResponseEntity<AvaliacaoCurso> criar(@PathVariable Long cursoId,
                                                @Valid @RequestBody AvaliacaoCursoRequest dto,
                                                Principal principal) {
        AvaliacaoCurso avaliacao = new AvaliacaoCurso();
        avaliacao.setNota(dto.nota());
        avaliacao.setObservacao(dto.observacao());
        avaliacao.setDataAvaliacao(dto.dataAvaliacao());
        aplicarCriterios(dto, avaliacao);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(avaliacaoCursoService.salvar(cursoId, avaliacao, principal.getName()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AvaliacaoCurso> atualizar(@PathVariable Long id,
                                                    @Valid @RequestBody AvaliacaoCursoRequest dto,
                                                    Principal principal) {
        AvaliacaoCurso dados = new AvaliacaoCurso();
        dados.setNota(dto.nota());
        dados.setObservacao(dto.observacao());
        dados.setDataAvaliacao(dto.dataAvaliacao());
        aplicarCriterios(dto, dados);
        return ResponseEntity.ok(avaliacaoCursoService.atualizar(id, dados, principal.getName()));
    }

    @PostMapping("/{id}/decisao")
    public ResponseEntity<AvaliacaoCurso> decidir(@PathVariable Long id,
            @Valid @RequestBody AvaliacaoDecisaoRequest decisao, Principal principal) {
        return ResponseEntity.ok(avaliacaoCursoService.decidir(id, decisao, principal.getName()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletar(@PathVariable Long id) {
        avaliacaoCursoService.deletar(id);
        return ResponseEntity.noContent().build();
    }

    private void aplicarCriterios(AvaliacaoCursoRequest dto, AvaliacaoCurso avaliacao) {
        avaliacao.setRelevanciaConteudo(dto.relevanciaConteudo());
        avaliacao.setDidaticaApoioDocente(dto.didaticaApoioDocente());
        avaliacao.setMateriaisAcessibilidade(dto.materiaisAcessibilidade());
        avaliacao.setAvaliacaoFeedback(dto.avaliacaoFeedback());
        avaliacao.setAplicacaoPratica(dto.aplicacaoPratica());
    }
}
