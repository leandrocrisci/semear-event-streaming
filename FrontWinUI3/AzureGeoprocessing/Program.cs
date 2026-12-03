using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var host = new HostBuilder()
    .ConfigureFunctionsWorkerDefaults()
    .ConfigureServices(services =>
        services.AddHttpClient("JavaApi", client => client.Timeout = TimeSpan.FromSeconds(30)))
    .Build();

host.Run();
