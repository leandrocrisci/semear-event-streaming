package semear.event.streaming.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import semear.event.streaming.model.CrmInteracao;
import semear.event.streaming.model.CrmOferta;
import semear.event.streaming.model.CrmTarefa;
import semear.event.streaming.service.CrmService;

import java.util.List;

@RestController
@RequestMapping("/api/crm")
public class CrmController {

    private final CrmService crmService;

    public CrmController(CrmService crmService) {
        this.crmService = crmService;
    }

    @GetMapping("/interacoes")
    public ResponseEntity<List<CrmInteracao>> listarInteracoes() {
        return ResponseEntity.ok(crmService.listarInteracoes());
    }

    @PostMapping("/interacoes")
    public ResponseEntity<CrmInteracao> criarInteracao(@Valid @RequestBody CrmInteracao item) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.criarInteracao(item));
    }

    @PutMapping("/interacoes/{id}")
    public ResponseEntity<CrmInteracao> atualizarInteracao(
            @PathVariable Long id, @Valid @RequestBody CrmInteracao item) {
        return ResponseEntity.ok(crmService.atualizarInteracao(id, item));
    }

    @DeleteMapping("/interacoes/{id}")
    public ResponseEntity<Void> excluirInteracao(@PathVariable Long id) {
        crmService.excluirInteracao(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/tarefas")
    public ResponseEntity<List<CrmTarefa>> listarTarefas() {
        return ResponseEntity.ok(crmService.listarTarefas());
    }

    @PostMapping("/tarefas")
    public ResponseEntity<CrmTarefa> criarTarefa(@Valid @RequestBody CrmTarefa item) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.criarTarefa(item));
    }

    @PutMapping("/tarefas/{id}")
    public ResponseEntity<CrmTarefa> atualizarTarefa(
            @PathVariable Long id, @Valid @RequestBody CrmTarefa item) {
        return ResponseEntity.ok(crmService.atualizarTarefa(id, item));
    }

    @DeleteMapping("/tarefas/{id}")
    public ResponseEntity<Void> excluirTarefa(@PathVariable Long id) {
        crmService.excluirTarefa(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/ofertas")
    public ResponseEntity<List<CrmOferta>> listarOfertas() {
        return ResponseEntity.ok(crmService.listarOfertas());
    }

    @PostMapping("/ofertas")
    public ResponseEntity<CrmOferta> criarOferta(@Valid @RequestBody CrmOferta item) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.criarOferta(item));
    }

    @PutMapping("/ofertas/{id}")
    public ResponseEntity<CrmOferta> atualizarOferta(
            @PathVariable Long id, @Valid @RequestBody CrmOferta item) {
        return ResponseEntity.ok(crmService.atualizarOferta(id, item));
    }

    @DeleteMapping("/ofertas/{id}")
    public ResponseEntity<Void> excluirOferta(@PathVariable Long id) {
        crmService.excluirOferta(id);
        return ResponseEntity.noContent().build();
    }
}
