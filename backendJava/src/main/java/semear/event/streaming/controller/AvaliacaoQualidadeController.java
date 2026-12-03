package semear.event.streaming.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import semear.event.streaming.dto.AvaliacaoQualidadeRequest;
import semear.event.streaming.dto.AvaliacaoDecisaoRequest;
import semear.event.streaming.model.AvaliacaoQualidade;
import semear.event.streaming.service.AvaliacaoQualidadeService;

import java.util.List;
import java.security.Principal;

@RestController
@RequestMapping("/api/avaliacoes-qualidade")
public class AvaliacaoQualidadeController {

    private final AvaliacaoQualidadeService avaliacaoQualidadeService;

    public AvaliacaoQualidadeController(AvaliacaoQualidadeService avaliacaoQualidadeService) {
        this.avaliacaoQualidadeService = avaliacaoQualidadeService;
    }

    @GetMapping
    public ResponseEntity<List<AvaliacaoQualidade>> listarTodas() {
        return ResponseEntity.ok(avaliacaoQualidadeService.listarTodas());
    }

    @GetMapping("/gestao")
    public ResponseEntity<List<AvaliacaoQualidade>> listarParaGestao() {
        return ResponseEntity.ok(avaliacaoQualidadeService.listarParaGestao());
    }

    @GetMapping("/{id}")
    public ResponseEntity<AvaliacaoQualidade> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(avaliacaoQualidadeService.buscarPorId(id));
    }

    @GetMapping("/escola/{escolaId}")
    public ResponseEntity<List<AvaliacaoQualidade>> buscarPorEscola(@PathVariable Long escolaId) {
        return ResponseEntity.ok(avaliacaoQualidadeService.buscarPorEscola(escolaId));
    }

    //@PostMapping("/escola/{escolaId}")
    //public ResponseEntity<AvaliacaoQualidade> criar(@PathVariable Long escolaId,
    //                                                 @Valid @RequestBody AvaliacaoQualidade avaliacao) {
    //    return ResponseEntity.status(HttpStatus.CREATED)
    //            .body(avaliacaoQualidadeService.salvar(escolaId, avaliacao));
    //}
@PostMapping("/escola/{escolaId}")
public ResponseEntity<AvaliacaoQualidade> criar(@PathVariable Long escolaId,
                                                 @Valid @RequestBody AvaliacaoQualidadeRequest dto,
                                                 Principal principal) {
    AvaliacaoQualidade avaliacao = new AvaliacaoQualidade();
    avaliacao.setNota(dto.nota());
    avaliacao.setComentario(dto.comentario());
    avaliacao.setDataAvaliacao(dto.dataAvaliacao());
    aplicarCriterios(dto, avaliacao);

    return ResponseEntity.status(HttpStatus.CREATED)
            .body(avaliacaoQualidadeService.salvar(escolaId, avaliacao, principal.getName()));
}


    @PutMapping("/{id}")
    public ResponseEntity<AvaliacaoQualidade> atualizar(@PathVariable Long id,
                                                         @Valid @RequestBody AvaliacaoQualidadeRequest dto,
                                                         Principal principal) {
        AvaliacaoQualidade avaliacao = new AvaliacaoQualidade();
        avaliacao.setNota(dto.nota());
        avaliacao.setComentario(dto.comentario());
        avaliacao.setDataAvaliacao(dto.dataAvaliacao());
        aplicarCriterios(dto, avaliacao);
        return ResponseEntity.ok(avaliacaoQualidadeService.atualizar(id, avaliacao, principal.getName()));
    }

    @PostMapping("/{id}/decisao")
    public ResponseEntity<AvaliacaoQualidade> decidir(@PathVariable Long id,
            @Valid @RequestBody AvaliacaoDecisaoRequest decisao, Principal principal) {
        return ResponseEntity.ok(avaliacaoQualidadeService.decidir(id, decisao, principal.getName()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletar(@PathVariable Long id) {
        avaliacaoQualidadeService.deletar(id);
        return ResponseEntity.noContent().build();
    }

    private void aplicarCriterios(AvaliacaoQualidadeRequest dto, AvaliacaoQualidade avaliacao) {
        avaliacao.setInclusaoAcessibilidade(dto.inclusaoAcessibilidade());
        avaliacao.setSegurancaBemEstar(dto.segurancaBemEstar());
        avaliacao.setInfraestruturaRecursos(dto.infraestruturaRecursos());
        avaliacao.setEnsinoAprendizagem(dto.ensinoAprendizagem());
        avaliacao.setParticipacaoGestao(dto.participacaoGestao());
    }
}
