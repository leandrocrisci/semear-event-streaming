## 11. GitHub, Copilot e Render: guia executivo e acesso ao projeto

### GitHub privado
O repositório oficial é `leandrocrisci/semear-event-streaming`. O acesso deve ser realizado por uma conta autorizada e com autenticação segura.

- Não compartilhe tokens no código ou na documentação.
- Use HTTPS com credencial do Git Credential Manager.
- Antes de publicar, revise arquivos, variáveis de ambiente e artefatos gerados.

### GitHub Copilot
As instruções do projeto ficam em `.github/instructions/` e as habilidades reutilizáveis em `.github/skills/`.

- Mantenha alterações pequenas e revisáveis.
- Preserve os contratos existentes de API e Kafka.
- Valide backend e frontend antes de publicar.

### Render
O frontend e o backend podem ser publicados em serviços separados no Render.

- Configure as variáveis de ambiente no painel do serviço.
- Use HTTPS no domínio público.
- Não registre senha, segredo JWT ou chave de API no repositório.
