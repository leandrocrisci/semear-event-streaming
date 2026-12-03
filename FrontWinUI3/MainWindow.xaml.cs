using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

// To learn more about WinUI, the WinUI project structure,
// and more about our project templates, see: http://aka.ms/winui-project-info.

namespace FrontWinUI3;

/// <summary>
/// The application window. This hosts a Frame that displays pages. Add your
/// UI and logic to MainPage.xaml / MainPage.xaml.cs instead of here so you
/// can use Page features such as navigation events and the Loaded lifecycle.
/// </summary>
public sealed partial class MainWindow : Window
{
    public MainWindow()
    {
        InitializeComponent();

        ExtendsContentIntoTitleBar = true;
        SetTitleBar(AppTitleBar);

        AppWindow.SetIcon("Assets/AppIcon.ico");

        RootFrame.Navigate(typeof(InicioPage));
        MainNavigation.SelectedItem = MainNavigation.MenuItems
            .OfType<NavigationViewItem>()
            .FirstOrDefault(item => item.Tag as string == "inicio");
    }

    private void MainNavigation_SelectionChanged(NavigationView sender, NavigationViewSelectionChangedEventArgs args)
    {
        if (args.SelectedItem is not NavigationViewItem item || item.Tag is not string route)
        {
            return;
        }

        NavigateTo(route);
    }

    private void NavigateTo(string route)
    {
        switch (route)
        {
            case "dashboard":
                RootFrame.Navigate(typeof(MainPage));
                break;
            case "inicio":
                RootFrame.Navigate(typeof(InicioPage));
                break;
            case "ods4":
            case "n8n":
            case "eventos":
            case "kafka":
            case "schema-registry":
            case "manual":
            case "docs":
            case "agradecimentos":
                RootFrame.Navigate(typeof(InfoPage), route);
                break;
            default:
                RootFrame.Navigate(typeof(CatalogPage), route);
                break;
        }
    }
}
