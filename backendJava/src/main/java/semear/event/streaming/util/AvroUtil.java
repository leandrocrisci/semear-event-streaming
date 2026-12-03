package semear.event.streaming.util;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.MissingNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.TextNode;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Ferramentas para estudar contratos Avro sem depender da biblioteca Avro:
 * gera um schema a partir de JSON, valida um JSON contra o schema e compara duas versões.
 * Cobre o subconjunto de Avro que o gerador produz (record, array, união com null, primitivos).
 */
public final class AvroUtil {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private AvroUtil() {}

    public record Geracao(ObjectNode schema, List<String> avisos) {}

    public record Campo(String nome, String tipo, boolean aceitaNulo, boolean temDefault, String padrao) {}

    public record Validacao(boolean valido, List<String> erros, List<String> avisos) {}

    public record Veredito(boolean compativel, List<String> motivos) {}

    public record Comparacao(Veredito backward, Veredito forward, Veredito full, List<String> mudancas) {}

    /* ================================================================== */
    /* 1) Gerar schema a partir de JSON                                    */
    /* ================================================================== */

    private record Inferido(JsonNode tipo, boolean nulavel) {}

    private static final class Ctx {
        final Set<String> usados = new HashSet<>();
        final List<String> avisos = new ArrayList<>();

        static String valido(String s) {
            String v = s.replaceAll("[^A-Za-z0-9_]", "_");
            if (v.isEmpty() || Character.isDigit(v.charAt(0))) v = "_" + v;
            return v;
        }

        String nomeUnico(String base) {
            String nome = valido(base);
            String candidato = nome;
            int n = 2;
            while (!usados.add(candidato)) candidato = nome + n++;
            return candidato;
        }

        String campoValido(String original) {
            String v = valido(original);
            if (!v.equals(original)) {
                avisos.add("Campo '" + original + "' renomeado para '" + v + "' (nome inválido em Avro).");
            }
            return v;
        }
    }

    /** professores -> Professor, avaliacoes -> Avaliacao, enderecos -> Endereco. */
    public static String nomeDoRecord(String modulo) {
        String[] partes = modulo.split("[^A-Za-z0-9]+");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < partes.length; i++) {
            String p = partes[i];
            if (p.isEmpty()) continue;
            if (i == partes.length - 1) p = singular(p);
            sb.append(Character.toUpperCase(p.charAt(0))).append(p.substring(1));
        }
        return sb.isEmpty() ? "Registro" : sb.toString();
    }

    private static String singular(String p) {
        if (p.endsWith("oes") && p.length() > 3) return p.substring(0, p.length() - 3) + "ao";
        if (p.endsWith("ores")) return p.substring(0, p.length() - 2);
        if (p.endsWith("s") && p.length() > 3) return p.substring(0, p.length() - 1);
        return p;
    }

    public static Geracao gerar(String nomeRecord, String namespace, JsonNode raiz) {
        List<JsonNode> itens = new ArrayList<>();
        if (raiz.isArray()) raiz.forEach(itens::add);
        else itens.add(raiz);
        List<JsonNode> objetos = itens.stream().filter(JsonNode::isObject).toList();
        if (objetos.isEmpty()) {
            throw new IllegalArgumentException("O JSON precisa ser um objeto ou uma lista de objetos.");
        }
        Ctx ctx = new Ctx();
        ObjectNode record = criarRecord(nomeRecord, objetos, namespace, ctx);
        return new Geracao(record, ctx.avisos);
    }

    private static ObjectNode criarRecord(String base, List<JsonNode> objetos, String namespace, Ctx ctx) {
        ObjectNode rec = MAPPER.createObjectNode();
        rec.put("type", "record");
        rec.put("name", ctx.nomeUnico(base)); // reserva o nome antes de descer nos filhos
        if (namespace != null) rec.put("namespace", namespace);
        ArrayNode fields = rec.putArray("fields");

        Set<String> nomes = new LinkedHashSet<>();
        objetos.forEach(o -> o.fieldNames().forEachRemaining(nomes::add));

        for (String original : nomes) {
            List<JsonNode> valores = new ArrayList<>();
            for (JsonNode o : objetos) {
                valores.add(o.has(original) ? o.get(original) : MissingNode.getInstance());
            }
            String nome = ctx.campoValido(original);
            Inferido r = inferir(valores, nome, ctx);
            ObjectNode f = fields.addObject();
            f.put("name", nome);
            f.set("type", r.tipo());
            if (r.nulavel()) f.putNull("default");
        }
        return rec;
    }

    private static Inferido inferir(List<JsonNode> valores, String nome, Ctx ctx) {
        boolean nulo = false, inteiro = false, decimal = false, bool = false, texto = false, temLista = false;
        List<JsonNode> objetos = new ArrayList<>();
        List<JsonNode> elementos = new ArrayList<>();

        for (JsonNode v : valores) {
            if (v == null || v.isNull() || v.isMissingNode()) nulo = true;
            else if (v.isObject()) objetos.add(v);
            else if (v.isArray()) { temLista = true; v.forEach(elementos::add); }
            else if (v.isIntegralNumber()) inteiro = true;
            else if (v.isNumber()) decimal = true;
            else if (v.isBoolean()) bool = true;
            else texto = true;
        }

        int categorias = (objetos.isEmpty() ? 0 : 1) + (temLista ? 1 : 0)
                + (inteiro || decimal ? 1 : 0) + (bool ? 1 : 0) + (texto ? 1 : 0);

        JsonNode base;
        if (categorias == 0) {
            ctx.avisos.add("Campo '" + nome + "' só veio nulo ou ausente: assumi string opcional.");
            base = TextNode.valueOf("string");
            nulo = true;
        } else if (categorias > 1) {
            ctx.avisos.add("Campo '" + nome + "' tem tipos diferentes nos dados: assumi string.");
            base = TextNode.valueOf("string");
        } else if (!objetos.isEmpty()) {
            base = criarRecord(pascal(nome), objetos, null, ctx);
        } else if (temLista) {
            JsonNode itens;
            if (elementos.isEmpty()) {
                ctx.avisos.add("Campo '" + nome + "' é uma lista vazia: assumi itens string.");
                itens = TextNode.valueOf("string");
            } else {
                itens = inferir(elementos, pascal(nome) + "Item", ctx).tipo();
            }
            ObjectNode lista = MAPPER.createObjectNode();
            lista.put("type", "array");
            lista.set("items", itens);
            base = lista;
        } else if (inteiro || decimal) {
            base = TextNode.valueOf(decimal ? "double" : "long");
        } else if (bool) {
            base = TextNode.valueOf("boolean");
        } else {
            base = TextNode.valueOf("string");
        }

        if (nulo) {
            ArrayNode uniao = MAPPER.createArrayNode();
            uniao.add("null");
            uniao.add(base);
            return new Inferido(uniao, true);
        }
        return new Inferido(base, false);
    }

    private static String pascal(String s) {
        String v = Ctx.valido(s);
        return Character.toUpperCase(v.charAt(0)) + v.substring(1);
    }

    /* ================================================================== */
    /* 2) Campos do contrato                                               */
    /* ================================================================== */

    public static List<Campo> campos(JsonNode schema) {
        List<Campo> r = new ArrayList<>();
        for (JsonNode f : schema.path("fields")) {
            JsonNode t = f.get("type");
            boolean aceitaNulo = t != null && t.isArray() && contemNull(t);
            r.add(new Campo(
                    f.path("name").asText(),
                    descrever(t),
                    aceitaNulo,
                    f.has("default"),
                    f.has("default") ? f.get("default").toString() : null));
        }
        return r;
    }

    private static boolean contemNull(JsonNode uniao) {
        for (JsonNode ramo : uniao) if (ramo.isTextual() && "null".equals(ramo.asText())) return true;
        return false;
    }

    public static String descrever(JsonNode t) {
        if (t == null) return "?";
        if (t.isTextual()) return t.asText();
        if (t.isArray()) {
            List<String> partes = new ArrayList<>();
            t.forEach(x -> partes.add(descrever(x)));
            return String.join(" | ", partes);
        }
        String k = t.path("type").asText();
        return switch (k) {
            case "record" -> "record " + t.path("name").asText();
            case "enum" -> "enum " + t.path("name").asText();
            case "array" -> "array<" + descrever(t.get("items")) + ">";
            case "map" -> "map<" + descrever(t.get("values")) + ">";
            default -> t.get("type") != null ? descrever(t.get("type")) : "?";
        };
    }

    /* ================================================================== */
    /* 3) Validar um JSON contra o contrato                                */
    /* ================================================================== */

    public static Validacao validar(JsonNode payload, JsonNode schema) {
        List<String> erros = new ArrayList<>();
        List<String> avisos = new ArrayList<>();
        Map<String, JsonNode> nomes = new HashMap<>();
        coletarNomes(schema, nomes);
        if (payload.isArray()) {
            for (int i = 0; i < payload.size(); i++) {
                validarValor(payload.get(i), schema, "[" + i + "]", nomes, erros, avisos);
            }
        } else {
            validarValor(payload, schema, "$", nomes, erros, avisos);
        }
        return new Validacao(erros.isEmpty(), erros, avisos);
    }

    private static void coletarNomes(JsonNode t, Map<String, JsonNode> nomes) {
        if (t == null) return;
        if (t.isArray()) { t.forEach(x -> coletarNomes(x, nomes)); return; }
        if (!t.isObject()) return;
        JsonNode tipo = t.get("type");
        String k = tipo != null && tipo.isTextual() ? tipo.asText() : "";
        switch (k) {
            case "record" -> {
                nomes.put(t.path("name").asText(), t);
                t.path("fields").forEach(f -> coletarNomes(f.get("type"), nomes));
            }
            case "enum", "fixed" -> nomes.put(t.path("name").asText(), t);
            case "array" -> coletarNomes(t.get("items"), nomes);
            case "map" -> coletarNomes(t.get("values"), nomes);
            default -> { if (tipo != null && !tipo.isTextual()) coletarNomes(tipo, nomes); }
        }
    }

    private static String resumo(JsonNode v) {
        String s = v.toString();
        return s.length() > 60 ? s.substring(0, 57) + "..." : s;
    }

    private static void validarValor(JsonNode v, JsonNode tipo, String caminho, Map<String, JsonNode> nomes,
                                     List<String> erros, List<String> avisos) {
        if (erros.size() >= 50) return;

        if (tipo.isTextual()) {
            String t = tipo.asText();
            switch (t) {
                case "null" -> { if (!v.isNull()) erros.add(caminho + ": esperado null, veio " + resumo(v)); }
                case "boolean" -> { if (!v.isBoolean()) erros.add(caminho + ": esperado boolean, veio " + resumo(v)); }
                case "int" -> { if (!(v.isIntegralNumber() && v.canConvertToInt())) erros.add(caminho + ": esperado int, veio " + resumo(v)); }
                case "long" -> { if (!(v.isIntegralNumber() && v.canConvertToLong())) erros.add(caminho + ": esperado long, veio " + resumo(v)); }
                case "float", "double" -> { if (!v.isNumber()) erros.add(caminho + ": esperado número, veio " + resumo(v)); }
                case "string", "bytes" -> { if (!v.isTextual()) erros.add(caminho + ": esperado string, veio " + resumo(v)); }
                default -> {
                    JsonNode ref = nomes.get(t);
                    if (ref == null) erros.add(caminho + ": tipo desconhecido '" + t + "'");
                    else validarValor(v, ref, caminho, nomes, erros, avisos);
                }
            }
            return;
        }

        if (tipo.isArray()) { // união
            if (v.isNull()) {
                if (!contemNull(tipo)) erros.add(caminho + ": null não é aceito (a união não inclui null)");
                return;
            }
            List<JsonNode> naoNulos = new ArrayList<>();
            for (JsonNode ramo : tipo) if (!(ramo.isTextual() && "null".equals(ramo.asText()))) naoNulos.add(ramo);
            if (naoNulos.size() == 1) {
                validarValor(v, naoNulos.get(0), caminho, nomes, erros, avisos);
                return;
            }
            for (JsonNode ramo : naoNulos) {
                List<String> tmp = new ArrayList<>();
                validarValor(v, ramo, caminho, nomes, tmp, new ArrayList<>());
                if (tmp.isEmpty()) {
                    validarValor(v, ramo, caminho, nomes, new ArrayList<>(), avisos);
                    return;
                }
            }
            erros.add(caminho + ": valor " + resumo(v) + " não casa com nenhum tipo da união " + descrever(tipo));
            return;
        }

        String k = tipo.path("type").asText();
        switch (k) {
            case "record" -> {
                if (!v.isObject()) { erros.add(caminho + ": esperado objeto, veio " + resumo(v)); return; }
                Set<String> previstos = new HashSet<>();
                for (JsonNode f : tipo.path("fields")) {
                    String n = f.path("name").asText();
                    previstos.add(n);
                    if (v.has(n)) validarValor(v.get(n), f.get("type"), caminho + "." + n, nomes, erros, avisos);
                    else if (!f.has("default")) erros.add(caminho + "." + n + ": campo obrigatório ausente (não tem default)");
                }
                v.fieldNames().forEachRemaining(n -> {
                    if (!previstos.contains(n)) avisos.add(caminho + "." + n + ": campo fora do contrato (seria ignorado)");
                });
            }
            case "array" -> {
                if (!v.isArray()) { erros.add(caminho + ": esperado lista, veio " + resumo(v)); return; }
                for (int i = 0; i < v.size(); i++) validarValor(v.get(i), tipo.get("items"), caminho + "[" + i + "]", nomes, erros, avisos);
            }
            case "map" -> {
                if (!v.isObject()) { erros.add(caminho + ": esperado mapa, veio " + resumo(v)); return; }
                v.fields().forEachRemaining(e -> validarValor(e.getValue(), tipo.get("values"), caminho + "." + e.getKey(), nomes, erros, avisos));
            }
            case "enum" -> {
                boolean ok = false;
                if (v.isTextual()) for (JsonNode s : tipo.path("symbols")) if (s.asText().equals(v.asText())) ok = true;
                if (!ok) erros.add(caminho + ": valor " + resumo(v) + " não está nos símbolos do enum " + tipo.path("name").asText());
            }
            default -> {
                if (tipo.get("type") == null) erros.add(caminho + ": tipo não reconhecido no schema");
                else validarValor(v, tipo.get("type"), caminho, nomes, erros, avisos);
            }
        }
    }

    /* ================================================================== */
    /* 4) Comparar duas versões (compatibilidade local, só para estudo)    */
    /* ================================================================== */

    /**
     * BACKWARD: o schema novo consegue ler dados escritos com o antigo.
     * FORWARD: o schema antigo consegue ler dados escritos com o novo.
     * Compara só os campos do record de topo; tipo diferente é comparado como um todo.
     * O veredito oficial é o do Schema Registry; isto serve para entender o porquê.
     */
    public static Comparacao comparar(JsonNode antigo, JsonNode novo) {
        Map<String, JsonNode> a = camposPorNome(antigo);
        Map<String, JsonNode> n = camposPorNome(novo);
        List<String> mudancas = new ArrayList<>();
        List<String> back = new ArrayList<>();
        List<String> fwd = new ArrayList<>();

        String nomeAntigo = antigo.path("name").asText();
        String nomeNovo = novo.path("name").asText();
        if (!nomeAntigo.equals(nomeNovo)) {
            mudancas.add("Nome do record alterado: " + nomeAntigo + " → " + nomeNovo);
            String motivo = "O nome do record mudou (" + nomeAntigo + " → " + nomeNovo + ") e não há alias: leitor e escritor precisam ter o mesmo nome.";
            back.add(motivo);
            fwd.add(motivo);
        }

        for (var e : n.entrySet()) {
            if (a.containsKey(e.getKey())) continue;
            boolean padrao = e.getValue().has("default");
            mudancas.add("Campo adicionado: " + e.getKey() + (padrao ? " (com default)" : " (sem default)"));
            if (!padrao) {
                back.add("Campo novo '" + e.getKey() + "' sem default: o schema novo não consegue ler dados gravados com o schema antigo.");
            }
        }

        for (var e : a.entrySet()) {
            if (n.containsKey(e.getKey())) continue;
            boolean padrao = e.getValue().has("default");
            mudancas.add("Campo removido: " + e.getKey() + (padrao ? " (tinha default)" : " (não tinha default)"));
            if (!padrao) {
                fwd.add("Campo '" + e.getKey() + "' removido e sem default no schema antigo: o schema antigo não consegue ler dados gravados com o novo.");
            }
        }

        for (var e : a.entrySet()) {
            JsonNode campoNovo = n.get(e.getKey());
            if (campoNovo == null) continue;
            JsonNode ta = e.getValue().get("type");
            JsonNode tn = campoNovo.get("type");
            if (ta == null || tn == null || ta.equals(tn)) continue;
            mudancas.add("Tipo alterado em '" + e.getKey() + "': " + descrever(ta) + " → " + descrever(tn));
            Set<String> ra = ramos(ta);
            Set<String> rn = ramos(tn);
            if (rn.containsAll(ra)) {
                fwd.add("'" + e.getKey() + "' agora aceita mais tipos (" + descrever(tn) + "): dados novos podem trazer um valor que o schema antigo não lê.");
            } else if (ra.containsAll(rn)) {
                back.add("'" + e.getKey() + "' agora aceita menos tipos (" + descrever(tn) + "): dados antigos podem trazer um valor que o schema novo não lê.");
            } else {
                String motivo = "Tipo de '" + e.getKey() + "' mudou de " + descrever(ta) + " para " + descrever(tn) + " sem promoção possível.";
                back.add(motivo);
                fwd.add(motivo);
            }
        }

        List<String> todos = new ArrayList<>(back);
        todos.addAll(fwd);
        return new Comparacao(
                new Veredito(back.isEmpty(), back),
                new Veredito(fwd.isEmpty(), fwd),
                new Veredito(todos.isEmpty(), todos),
                mudancas);
    }

    private static Map<String, JsonNode> camposPorNome(JsonNode schema) {
        if (!"record".equals(schema.path("type").asText())) {
            throw new IllegalArgumentException("A comparação local só funciona com schemas do tipo record.");
        }
        Map<String, JsonNode> m = new LinkedHashMap<>();
        for (JsonNode f : schema.path("fields")) m.put(f.path("name").asText(), f);
        return m;
    }

    private static Set<String> ramos(JsonNode t) {
        Set<String> r = new LinkedHashSet<>();
        if (t.isArray()) t.forEach(x -> r.add(x.toString()));
        else r.add(t.toString());
        return r;
    }
}
