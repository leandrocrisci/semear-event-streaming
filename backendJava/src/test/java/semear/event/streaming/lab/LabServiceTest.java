package semear.event.streaming.lab;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class LabServiceTest {

    private ModuloRegistry modulos;
    private LabService service;

    @BeforeEach
    void setUp() throws IOException {
        modulos = new ModuloRegistry();
        KafkaAvroLab kafka = mock(KafkaAvroLab.class);
        PostgresLab postgres = mock(PostgresLab.class);
        when(kafka.lerUltimoDeCadaChave(org.mockito.ArgumentMatchers.any()))
                .thenReturn(Map.of());
        when(postgres.listar(org.mockito.ArgumentMatchers.any()))
                .thenReturn(Map.of());
        service = new LabService(kafka, postgres, 60);
    }

    @AfterEach
    void clearMemory() {
        service.limparMemoria();
    }

    @Test
    void enderecoExigeReferenciaParaEscola() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.criar(modulos.get("enderecos"), Map.of(
                        "logradouro", "Rua das Flores",
                        "cidade", "São Paulo",
                        "estado", "SP",
                        "tipo_localizacao", "urbana")));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        assertTrue(exception.getReason().contains("escola_uuid"));
    }

    @Test
    void enderecoValidoApareceNaCamadaDeMemoriaComTituloDoModulo() {
        String uuid = service.criar(modulos.get("enderecos"), Map.of(
                "escola_uuid", "escola-123",
                "logradouro", "Rua das Flores",
                "cidade", "São Paulo",
                "estado", "SP",
                "tipo_localizacao", "urbana",
                "latitude", -23.55,
                "longitude", -46.63));

        RegistroLab registro = service.listar(modulos.get("enderecos")).getFirst();

        assertNotNull(uuid);
        assertEquals(uuid, registro.uuid());
        assertEquals("Rua das Flores", registro.titulo());
        assertTrue(registro.naMemoria());
        assertEquals("NA_MEMORIA", registro.estado());
    }

    @Test
    void professorModuleUsesDedicatedSubjectAndResolvesSchoolReference() {
        Modulo professores = modulos.get("professores");

        assertEquals("lab-professores-value", professores.subject());
        assertEquals("escola_uuid", professores.referencias().getFirst().campo());
        assertEquals("escolaid", professores.referencias().getFirst().coluna());
    }

    @Test
    void professorValidoApareceNaCamadaDeMemoria() {
        String uuid = service.criar(modulos.get("professores"), Map.of(
                "nome", "Professora Lab",
                "escola_uuid", "escola-123"));

        RegistroLab registro = service.listar(modulos.get("professores")).getFirst();

        assertNotNull(uuid);
        assertEquals(uuid, registro.uuid());
        assertEquals("Professora Lab", registro.titulo());
        assertTrue(registro.naMemoria());
        assertEquals("NA_MEMORIA", registro.estado());
    }
}
