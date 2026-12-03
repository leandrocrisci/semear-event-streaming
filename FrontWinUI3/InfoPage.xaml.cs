using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Navigation;

namespace FrontWinUI3;

public sealed partial class InfoPage : Page
{
    private string _route = "docs";

    private static readonly Dictionary<string, (string Title, string Lead, string[] Sections)> Contents = new()
    {
        ["ods4"] = ("ODS 4", "Educação inclusiva, equitativa e de qualidade.",
            ["Acompanhe alfabetização, conclusão escolar e competências digitais.", "Use os dados do dashboard para relacionar localização, qualidade e deslocamento.", "Os indicadores são orientações educativas, não substituem análises oficiais."]),
        ["n8n"] = ("N8N", "Automação para geração de dados fictícios.",
            ["Workflow: webhook gera dados com Gemini e envia registros pela API.", "Os dados gerados devem ser fictícios e identificados como tal.", "Configure a URL do webhook de acordo com o ambiente antes de executar."]),
        ["eventos"] = ("Central de eventos", "Auditoria das chamadas realizadas pelo aplicativo.",
            ["Acompanhe requisições, respostas e erros no DevLogger do frontend.", "Esta versão desktop registra apenas erros visíveis na interface.", "Não mantenha tokens, senhas ou chaves em logs."]),
        ["kafka"] = ("Registros no Kafka", "Estudo do fluxo de memória, Kafka, Schema Registry e PostgreSQL.",
            ["O backend disponibiliza módulos Kafka para exportar e importar registros.", "Origem APP representa consumo da aplicação; origem CONNECT representa Kafka Connect.", "Kafka local: localhost:9092; Schema Registry: http://localhost:8081; Connect: http://localhost:8083"]),
        ["schema-registry"] = ("Schema Registry", "Contratos dos eventos por módulo.",
            ["Os sujeitos seguem o padrão <topico>-value.", "Compatibilidade padrão: BACKWARD.", "Campos novos devem possuir valor default para preservar versões anteriores."]),
        ["manual"] = ("Manual do sistema", "Como navegar e utilizar os módulos.",
            ["Use o menu lateral para acessar cadastros, painel e estudos.", "Selecione uma escola no mapa ou na lista para ver seus indicadores.", "A escrita administrativa exige autenticação no backend."]),
        ["docs"] = ("Documentação", "Arquitetura e operação do projeto.",
            ["Backend: Java 25, Spring Boot e PostgreSQL.", "Frontends: React/Fluent UI e WinUI 3/.NET 10.", "Leia README.md, documentação técnica e appsettings.example.json antes da execução."]),
        ["agradecimentos"] = ("Agradecimentos", "Projeto Semear de gestão educacional e streaming de dados.",
            ["Agradecimentos aos professores, colegas e comunidades que apoiaram o desenvolvimento.", "Os dados educativos de demonstração são fictícios.", "O objetivo é aprender arquitetura, eventos e visualização de dados."])
    };

    public InfoPage()
    {
        InitializeComponent();
    }

    protected override void OnNavigatedTo(NavigationEventArgs e)
    {
        if (e.Parameter is string route)
        {
            _route = route;
        }
        base.OnNavigatedTo(e);
        Render();
    }

    private void Render()
    {
        var content = Contents.TryGetValue(_route, out var value)
            ? value
            : Contents["docs"];
        PageTitle.Text = content.Title;
        PageLead.Text = content.Lead;
        Sections.Children.Clear();
        foreach (var section in content.Sections)
        {
            Sections.Children.Add(new Border
            {
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(10),
                Padding = new Thickness(16),
                Child = new TextBlock
                {
                    Text = section,
                    TextWrapping = TextWrapping.Wrap
                }
            });
        }
    }
}
