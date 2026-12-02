# Design do Strivo

`prototype/` guarda o código-fonte das 37 telas do canvas **"Strivo — Design do App"** (versão de 30/11/2026), baixado de https://claude.ai/artifact/NaUEvq8rJqzzC2puh6Cxvi. É a referência visual do app junto com o documento de handoff.

## Como usar

- Cada tela é um arquivo `*.dc.html`. Cores, medidas, textos e comportamento estão no próprio HTML (estilos inline e o script `renderVals` no fim do arquivo).
- `prototype/canvas.json` lista o nome de cada tela e a organização em linhas no canvas.
- Os tokens já estão traduzidos para o app em `strivo-app/src/theme/strivo.ts`.
- Os arquivos não abrem sozinhos no navegador: eles dependem do runtime do canvas. Para ver as telas renderizadas, use o link acima.

## Telas principais

| Tela | Arquivo |
| --- | --- |
| Início | `Main.dc.html` |
| Pesquisar | `Pesquisa.dc.html` |
| Lives | `Lives.dc.html` |
| Vídeos | `Videos.dc.html` |
| Conversas | `Mensagens.dc.html` |
| Perfil | `Perfil.dc.html` |
| Entrar / Cadastro / Interesses / Recuperar senha | `Login`, `Cadastro`, `Interesses`, `Recuperar` |
| Criar (câmera), Nova publicação, Rascunhos | `Criar`, `NovaPublicacao`, `Rascunhos` |
| Assistir live (vertical, horizontal, moderador) | `LiveAssistir`, `LiveAssistirH`, `LiveHorizontal`, `LiveModerador` |
| Transmitir | `LiveTransmitir`, `LiveTransmitirH` |
| Strivo Studio | `Studio`, `LiveStudio`, `StudioAoVivo` |
| Configurações, Notificações, Denúncias e apelações | `Config`, `Notificacoes`, `Apelacoes` |
| Erros e estados vazios | `SemConexao`, `ConteudoIndisponivel`, `LiveEncerrada` |

Se o canvas for atualizado, baixe os arquivos de novo e substitua esta pasta no mesmo commit em que o app for ajustado.
