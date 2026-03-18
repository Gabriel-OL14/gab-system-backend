# GAB System — Backend

API Node.js + Express para o sistema de identificação veicular GAB System.

## Estrutura

```
gab-system-backend/
├── server.js           # Entrada principal, Express + Socket.io
├── db.js               # Banco em memória (dev) — substituir por PostgreSQL em prod
├── middleware/
│   └── auth.js         # JWT + verificação de role
├── routes/
│   ├── auth.js         # Login, registro com aprovação 48h
│   ├── plates.js       # CRUD de placas + upload CSV
│   ├── users.js        # Aprovação/rejeição de operadores
│   ├── ocr.js          # Integração Plate Recognizer
│   └── reports.js      # Relatório de ocorrências
├── .env.example        # Modelo de variáveis de ambiente
└── package.json
```

## Rodando localmente

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env
# Edite o .env com seu token do Plate Recognizer

# 3. Rodar em modo dev
npm run dev

# Servidor disponível em http://localhost:3000
```

## Deploy no Railway

1. Acesse https://railway.app e crie uma conta
2. Clique em **New Project → Deploy from GitHub Repo**
3. Conecte o repositório deste backend
4. Vá em **Variables** e adicione:
   - `JWT_SECRET` → string aleatória longa
   - `PLATE_RECOGNIZER_TOKEN` → seu token
5. O Railway detecta automaticamente o `npm start` e sobe o servidor
6. Copie a URL gerada (ex: `https://gab-backend.railway.app`) — use no app mobile

## Endpoints principais

### Auth
| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/auth/login` | Login → retorna JWT |
| POST | `/api/auth/register` | Solicita acesso (aguarda 48h) |
| GET  | `/api/auth/me` | Dados do usuário logado |

### Placas
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/plates` | Lista placas (busca e filtro) |
| POST | `/api/plates` | Cadastro manual (admin) |
| POST | `/api/plates/upload` | Upload CSV (admin) |
| POST | `/api/plates/check` | Verifica placa manualmente |
| DELETE | `/api/plates/:id` | Remove placa (admin) |

### OCR
| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/ocr` | Envia imagem, retorna placa + match |

**Body:**
```json
{
  "imageBase64": "data:image/jpeg;base64,...",
  "lat": -15.7801,
  "lng": -47.9292
}
```

**Resposta com match:**
```json
{
  "plate": "ABC1D23",
  "confidence": 94,
  "match": true,
  "matchData": {
    "id": "...",
    "plate": "ABC1D23",
    "type": "mercosul",
    "desc": "Furto registrado BO 2024/1123"
  }
}
```

### Usuários (admin)
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/users` | Lista todos |
| PATCH | `/api/users/:id/approve` | Aprova acesso |
| PATCH | `/api/users/:id/reject` | Recusa acesso |
| DELETE | `/api/users/:id` | Remove usuário |

### Relatórios (admin)
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/reports` | Todas as ocorrências |
| GET | `/api/reports/my` | Ocorrências do operador logado |

## WebSocket (Socket.io)

Conectar: `io('https://sua-url.railway.app')`

**Eventos emitidos pelo servidor:**
- `plate_match` — quando operador escaneia placa da base (enviado para admin_room)
- `new_access_request` — novo usuário solicitou acesso (enviado para admin_room)
- `access_approved` / `access_rejected` — resposta ao operador

**Eventos enviados pelo cliente:**
- `join_admin` — entrar na sala admin (painel PC)
- `join_operator` — entrar como operador (app mobile)

## OCR — Plate Recognizer

Serviço recomendado: https://platerecognizer.com
- Plano gratuito: 2.500 leituras/mês
- Suporte a placas Mercosul e antigas (região `br`)
- Precisão ~94% em condições normais

Crie conta → copie o token → adicione no `.env` como `PLATE_RECOGNIZER_TOKEN`

## Credenciais padrão

```
Email: admin@gabsystem.com
Senha: admin123
```
**Mude a senha imediatamente após o primeiro login em produção!**
