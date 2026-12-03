package semear.event.streaming.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import semear.event.streaming.model.SchemaImportado;
import semear.event.streaming.service.SchemaImportadoService;
import semear.event.streaming.util.AvroUtil;

import java.util.List;
import java.util.Map;

/**
 * Importação de schemas a partir de endpoints.
 * IMPORTANTE: a importação faz o servidor chamar uma URL. Deixe /api/schemas/** só para administrador
 * (mesma regra de segurança que você já usa para as escritas) e mantenha a lista de hosts permitidos.
 */
@RestController
@RequestMapping("/api/schemas")
public class SchemaImportadoController {

    public record ImportacaoRequest(String nome, String endpoint, String subject, String topico, String nomeRecord) {}

    public record AtualizacaoRequest(String subject, String topico, String schemaAvro) {}

    public record ValidacaoRequest(String payload) {}

    public record SimulacaoRequest(String schemaAvro) {}

    private final SchemaImportadoService service;

    public SchemaImportadoController(SchemaImportadoService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<SchemaImportado>> listar() {
        return ResponseEntity.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ResponseEntity<SchemaImportado> buscar(@PathVariable Long id) {
        return ResponseEntity.ok(service.buscar(id));
    }

    /** Lê o endpoint, gera o schema e salva como IMPORTADO (ainda não vai ao Schema Registry). */
    @PostMapping("/importar")
    public ResponseEntity<SchemaImportado> importar(@RequestBody ImportacaoRequest req) {
        return ResponseEntity.ok(service.importar(req.nome(), req.endpoint(), req.subject(), req.topico(), req.nomeRecord()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SchemaImportado> atualizar(@PathVariable Long id, @RequestBody AtualizacaoRequest req) {
        return ResponseEntity.ok(service.atualizar(id, req.subject(), req.topico(), req.schemaAvro()));
    }

    /** Envia o schema ao Schema Registry do Docker (cria o subject ou uma nova versão). */
    @PostMapping("/{id}/registrar")
    public ResponseEntity<SchemaImportado> registrar(@PathVariable Long id) {
        return ResponseEntity.ok(service.registrar(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable Long id,
                                        @RequestParam(defaultValue = "false") boolean removerDoRegistry) {
        service.excluir(id, removerDoRegistry);
        return ResponseEntity.noContent().build();
    }

    /* ----------------------------- estudo de contratos ----------------------------- */

    @GetMapping("/{id}/contrato")
    public ResponseEntity<SchemaImportadoService.Contrato> contrato(@PathVariable Long id) {
        return ResponseEntity.ok(service.contrato(id));
    }

    @PostMapping("/{id}/validar")
    public ResponseEntity<AvroUtil.Validacao> validar(@PathVariable Long id, @RequestBody ValidacaoRequest req) {
        return ResponseEntity.ok(service.validar(id, req.payload()));
    }

    @PostMapping("/{id}/simular")
    public ResponseEntity<SchemaImportadoService.Simulacao> simular(@PathVariable Long id, @RequestBody SimulacaoRequest req) {
        return ResponseEntity.ok(service.simular(id, req.schemaAvro()));
    }

    /** Devolve {"erro": "..."}: o Spring esconde a mensagem do ResponseStatusException por padrão. */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> tratar(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode())
                .body(Map.of("erro", e.getReason() == null ? "Erro na operação." : e.getReason()));
    }
}
