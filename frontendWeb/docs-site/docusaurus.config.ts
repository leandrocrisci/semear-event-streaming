import { themes as prismThemes } from 'prism-react-renderer';
import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const config: Config = {
  title: 'Semear | Documentação',
  tagline: 'Arquitetura, desenvolvimento e operação do Semear Event Streaming',
  favicon: 'img/semear-favicon.svg',
  url: process.env.DOCS_SITE_URL ?? 'https://frontendweb-rcs5.onrender.com',
  baseUrl: process.env.DOCS_BASE_URL ?? '/docs/',
  trailingSlash: true,
  onBrokenLinks: 'throw',
  onBrokenMarkdownLinks: 'warn',
  staticDirectories: ['static', '../public/diagramas'],
  i18n: {
    defaultLocale: 'pt-BR',
    locales: ['pt-BR'],
  },
  presets: [
    [
      'classic',
      {
        docs: {
          path: '../../documentacao',
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/leandrocrisci/semear-event-streaming/edit/main/documentacao/',
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],
  themeConfig: {
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: 'Semear',
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'tutorialSidebar',
          position: 'left',
          label: 'Documentação',
        },
        {
          href: 'https://github.com/leandrocrisci/semear-event-streaming',
          label: 'Código-fonte',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Projeto',
          items: [
            { label: 'Visão geral', to: '/' },
            { label: 'Código-fonte', href: 'https://github.com/leandrocrisci/semear-event-streaming' },
          ],
        },
      ],
      copyright: `Semear Event Streaming · ${new Date().getFullYear()}`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
