const router = require('express').Router();
const db = require('../db');
const { authMiddleware, adminOnly } = require('../middleware/auth');

// GET /api/users — lista usuários (admin)
router.get('/', authMiddleware, adminOnly, (req, res) => {
  const { status } = req.query;
  let users = db.users.map(({ password, ...u }) => u);
  if (status) users = users.filter(u => u.status === status);
  res.json(users);
});

// PATCH /api/users/:id/approve (admin)
router.patch('/:id/approve', authMiddleware, adminOnly, (req, res) => {
  const user = db.findUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });

  user.status = 'approved';
  user.approvedAt = new Date().toISOString();

  const io = req.app.get('io');
  io.emit('access_approved', { userId: user.id, name: user.name });

  res.json({ message: `Usuário ${user.name} aprovado.` });
});

// PATCH /api/users/:id/reject (admin)
router.patch('/:id/reject', authMiddleware, adminOnly, (req, res) => {
  const user = db.findUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });

  user.status = 'rejected';

  const io = req.app.get('io');
  io.emit('access_rejected', { userId: user.id, name: user.name });

  res.json({ message: `Usuário ${user.name} recusado.` });
});

// DELETE /api/users/:id (admin)
router.delete('/:id', authMiddleware, adminOnly, (req, res) => {
  const idx = db.users.findIndex(u => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Usuário não encontrado.' });
  if (db.users[idx].role === 'admin') return res.status(403).json({ error: 'Não é possível remover o admin.' });
  db.users.splice(idx, 1);
  res.json({ message: 'Usuário removido.' });
});

module.exports = router;
