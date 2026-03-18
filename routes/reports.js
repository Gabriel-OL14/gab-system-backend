const router = require('express').Router();
const db = require('../db');
const { authMiddleware, adminOnly } = require('../middleware/auth');

// GET /api/reports — lista ocorrências (admin)
router.get('/', authMiddleware, adminOnly, (req, res) => {
  const { from, to, operatorId } = req.query;
  let reports = [...db.reports];

  if (from) reports = reports.filter(r => new Date(r.createdAt) >= new Date(from));
  if (to)   reports = reports.filter(r => new Date(r.createdAt) <= new Date(to));
  if (operatorId) reports = reports.filter(r => r.operatorId === operatorId);

  res.json({ total: reports.length, reports });
});

// GET /api/reports/my — ocorrências do operador logado
router.get('/my', authMiddleware, (req, res) => {
  const reports = db.reports.filter(r => r.operatorId === req.user.id);
  res.json({ total: reports.length, reports });
});

module.exports = router;
