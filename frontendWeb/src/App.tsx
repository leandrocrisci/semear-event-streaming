import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import {
  FluentProvider, webLightTheme, webDarkTheme, makeStyles, tokens,
} from '@fluentui/react-components';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { LogProvider, useLogs } from './context/LogContext';
import { registerLogger } from './services/api';
import Navbar    from './components/Navbar';
import Sidebar   from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import EscolaPage from './pages/EscolaPage';
import CursoPage from './pages/CursoPage';
import AlunoPage from './pages/AlunoPage';
import AvaliacaoCursoPage from './pages/AvaliacaoCursoPage';
import AvaliacaoQualidadePage from './pages/AvaliacaoQualidadePage';
import EnderecoPage from './pages/EnderecoPage';
import ProdutoPage from './pages/ProdutoPage';
import Ods4         from './pages/Ods4';
import Documentacao from './pages/Documentacao';
import AgradecimentoPage from './pages/AgradecimentoPage';
import Apresentacao from './pages/Apresentacao';
import Manual       from './pages/Manual';
import ProfessorPage from './pages/ProfessorPage';
import PedidoPage from './pages/PedidoPage';
import RelatorioDashboardPage from './pages/RelatorioDashboard';
import N8N          from './pages/N8N';
import Crm          from './pages/Crm';
import DevLoggerPage from './components/DevLogger';
import RegistroKafkaPage from './pages/RegistroKafkaPage';
import SchemaRegistry from './pages/SchemaRegistry';
// Adicione este import no topo do seu App.tsx:
import LoginDialog from './components/LoginDialog'; 
// Importação direta segura da nova página

const useStyles = makeStyles({
  shell: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    backgroundColor: tokens.colorNeutralBackground1,
  },
  body: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
  },
  main: {
    flex: 1,
    overflowY: 'auto',
  },
});

// Conecta o addLog do contexto ao interceptor Axios (sem criar dependência circular)
function LoggerBridge() {
  const { addLog } = useLogs();
  useEffect(() => {
    registerLogger(addLog);
    return () => {
      registerLogger(() => {});
    };
  }, [addLog]);
  return null;
}

function AppShell() {
  const s = useStyles();
  return (
    <div className={s.shell}>
      <LoginDialog /> 
      <Navbar />
      <div className={s.body}>
        <Sidebar />
        <main className={s.main}>
          <Routes>
            {/* Apresentação é a página principal; o Dashboard vem em seguida */}
            <Route path="/"             element={<Apresentacao />} />
            <Route path="/dashboard"    element={<Dashboard />} />
            <Route path="/escolas"      element={<EscolaPage />} />
            <Route path="/cursos"       element={<CursoPage />} />
            <Route path="/alunos"       element={<AlunoPage />} />
            <Route path="/av-cursos"    element={<AvaliacaoCursoPage />} />
            <Route path="/av-qualidade" element={<AvaliacaoQualidadePage />} />
            <Route path="/enderecos"    element={<EnderecoPage />} />
            <Route path="/produtos"     element={<ProdutoPage />} />
            <Route path="/ods4"         element={<Ods4 />} />
            <Route path="/docs"         element={<Documentacao />} />
            <Route path="/agradecimentos" element={<AgradecimentoPage />} />
            {/* Rota antiga: mantém favoritos e links funcionando */}
            <Route path="/inicio"       element={<Navigate to="/" replace />} />
            <Route path="/apresentacao" element={<Navigate to="/" replace />} />
            <Route path="/manual"       element={<Manual />} />
            <Route path="/professores"  element={<ProfessorPage />} />
            <Route path="/pedidos"      element={<PedidoPage />} />
            <Route path="/progressos"   element={<RelatorioDashboardPage />} />
            <Route path="/n8n"          element={<N8N />} />
            <Route path="/crm"          element={<Crm />} />
            
            {/* Central de Eventos e Auditoria */}
            <Route path="/eventos"      element={<DevLoggerPage />} />
            <Route path="/kafka"        element={<RegistroKafkaPage />} />
            <Route path="/schema-registry" element={<SchemaRegistry />} />
            <Route path="/virtual-threads" element={<Navigate to="/kafka" replace />} />
            {/* Rota antiga: mantém favoritos e links funcionando */}
            <Route path="/DevLogger"    element={<Navigate to="/eventos" replace />} />
            {/* Endereço desconhecido: volta para a Apresentação */}
            <Route path="*"             element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

// FluentProvider precisa ler o contexto, então fica dentro do ThemeProvider
function ThemedApp() {
  const { isDark } = useTheme();
  return (
    <FluentProvider theme={isDark ? webDarkTheme : webLightTheme}>
      <BrowserRouter>
        <AuthProvider>
          <LogProvider>
            <LoggerBridge />
            <AppShell />
          </LogProvider>
        </AuthProvider>
      </BrowserRouter>
    </FluentProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  );
}
