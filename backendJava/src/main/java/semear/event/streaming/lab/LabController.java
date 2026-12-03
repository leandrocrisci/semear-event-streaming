package semear.event.streaming.lab;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/lab")
public class LabController {

    private final ModuloRegistry registry;
    private final LabService lab;
    private final SchemaRegistryLab schemaRegistry;

    public LabController(
            ModuloRegistry registry,
            LabService lab,
            SchemaRegistryLab schemaRegistry) {
        this.registry = registry;
        this.lab = lab;
        this.schemaRegistry = schemaRegistry;
    }

    @GetMapping("/modulos")
    public List<Map<String, Object>> modulos() {
        return registry.todos().stream().map(modulo -> {
            Map<String, Object> resultado = new LinkedHashMap<>();
            resultado.put("nome", modulo.nome());
            resultado.put("titulo", modulo.titulo());
            resultado.put("topico", modulo.topico());
            resultado.put("tabela", modulo.tabela());
            resultado.put("subject", modulo.subject());
            resultado.put("atrasoSegundos", lab.atrasoSegundos());
            resultado.put("schema", modulo.schema().toString(true));
            resultado.put("registry", schemaRegistry.info(modulo));
            return resultado;
        }).toList();
    }

    @PostMapping("/{modulo}/schema/registrar")
    public Map<String, Object> registrarSchema(@PathVariable String modulo) {
        return schemaRegistry.registrar(registry.get(modulo));
    }

    @PostMapping("/{modulo}")
    public ResponseEntity<Map<String, String>> criar(
            @PathVariable String modulo,
            @RequestBody Map<String, Object> dados) {
        return ResponseEntity.accepted().body(Map.of(
                "uuid", lab.criar(registry.get(modulo), dados)));
    }

    @GetMapping("/{modulo}/registros")
    public List<RegistroLab> registros(@PathVariable String modulo) {
        return lab.listar(registry.get(modulo));
    }

    @PostMapping("/{modulo}/gravar-postgres")
    public Map<String, Integer> gravar(@PathVariable String modulo) {
        return lab.gravarNoPostgres(registry.get(modulo));
    }

    @PostMapping("/{modulo}/{uuid}/adiantar")
    public Map<String, Boolean> adiantar(
            @PathVariable String modulo,
            @PathVariable String uuid) {
        return Map.of("adiantado", lab.adiantar(registry.get(modulo), uuid));
    }

    @DeleteMapping("/memoria")
    public Map<String, Integer> limpar() {
        return Map.of("removidos", lab.limparMemoria());
    }
}
