# Serviço de WhatsApp do Burguer.IA

Programa que roda **no PC da loja** e envia mensagens de WhatsApp pelo sistema
(saiu para entrega, atraso, chave PIX...), sem abrir o WhatsApp Web.
Usa o número do celular da loja, conectado por QR Code, como o WhatsApp Web.

## Instalar (uma vez por PC)

1. Instale o **Node.js LTS**: https://nodejs.org
2. Copie esta pasta `whatsapp-service` para o PC, por exemplo em `C:\BurguerIA\whatsapp-service`.
   Não precisa copiar `node_modules`.
3. Clique com o botão direito em `instalar.ps1` e escolha **Executar com o PowerShell**.
4. Copie a **chave** que aparece no final.
5. No Burguer.IA, abra **WhatsApp**, cole a chave e clique em **Salvar**.
6. Escaneie o QR Code com o celular da loja: WhatsApp → Aparelhos conectados → Conectar aparelho.

Pronto. O serviço abre sozinho, escondido, sempre que o Windows liga,
e reabre se fechar. A bolinha ao lado de **WhatsApp** no menu mostra o status:
🟢 conectado · 🟡 aguardando QR · 🔴 fechado ou desconectado.

## Atualizar

Copie os arquivos novos por cima da pasta e rode `instalar.ps1` de novo. A chave e a conexão são mantidas.

## Dia a dia

- Para ver a chave ou o QR de novo, abra http://localhost:3210 neste PC.
- `iniciar.cmd` abre o serviço com janela, para ver os avisos. Se ele disser que a porta está em uso, o serviço já está rodando.
- Os registros ficam em `logs/`.
- `desinstalar.ps1` para o serviço e tira ele da inicialização.

## Segurança

- Só responde dentro do próprio PC (localhost).
- Só aceita chamadas do sistema (`allowedOrigins` em `config.json`) e com a chave.
  Outros sites abertos no navegador não conseguem mandar mensagens.
- Limite de 30 mensagens por minuto, para o número não ser bloqueado.
- `config.json` e `.wwebjs_auth/` (a sessão do WhatsApp) são deste PC. Não compartilhe.

## config.json

```json
{
  "port": 3210,
  "token": "gerado na instalação",
  "allowedOrigins": ["https://www.burgerbot.site", "https://burgerbot.site", "http://localhost:8080"],
  "browserPath": "C:/Program Files/Google/Chrome/Application/chrome.exe"
}
```

Se o sistema abrir por outro endereço, adicione-o em `allowedOrigins` e reinicie o PC.

## Para desenvolvedor

`npm install` e depois `npm start`. Testes: `npm test`.
API, sempre com `Authorization: Bearer <token>`:

- `GET /health` (não pede chave)
- `GET /status`
- `POST /send` com `{ "phone": "...", "text": "..." }`
- `POST /logout`
