const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { JWT_SECRET } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Preencha todos os campos.' });

  const user = db.findUserByEmail(email);
  if (!user) return res.status(401).json({ error: 'Usuário ou senha inválidos.' });

  if (user.status === 'pending') {
    return res.status(403).json({ error: 'Sua conta está aguardando aprovação do administrador (prazo: 48h).' });
  }
  if (user.status === 'rejected') {
    return res.status(403).json({ error: 'Sua solicitação de acesso foi recusada.' });
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Usuário ou senha inválidos.' });

  const token = jwt.sign(
    { id: user.id, role: user.role },
    JWT_SECRET,
    { expiresIn: '12h' }
  );

  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

// POST /api/auth/register — operadores solicitam acesso
router.post('/register', async (req, res) => {
  const { name, email, password, reason } = req.body;
  if (!name || !email || !password || !reason) {
    return res.status(400).json({ error: 'Todos os campos são obrigatórios, incluindo o motivo.' });
  }
  if (reason.trim().length < 20) {
    return res.status(400).json({ error: 'Informe um motivo detalhado (mín. 20 caracteres).' });
  }
  if (db.findUserByEmail(email)) {
    return res.status(409).json({ error: 'E-mail já cadastrado.' });
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = {
    id: uuidv4(),
    name,
    email,
    password: hashed,
    role: 'operator',
    status: 'pending',
    reason,
    createdAt: new Date().toISOString(),
    approvedAt: null,
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(), // 48h
  };
  db.users.push(user);

  // Notifica admin em tempo real via WebSocket
  const io = req.app.get('io');
  io.to('admin_room').emit('new_access_request', {
    id: user.id, name, email, reason, createdAt: user.createdAt
  });

  res.status(201).json({ message: 'Solicitação enviada. Aguarde aprovação do administrador (até 48h).' });
});

// GET /api/auth/me
const { authMiddleware } = require('../middleware/auth');
router.get('/me', authMiddleware, (req, res) => {
  const { password, ...user } = req.user;
  res.json(user);
});

module.exports = router;
