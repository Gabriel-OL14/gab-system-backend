const router = require('express').Router();
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authMiddleware, adminOnly } = require('../middleware/auth');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// GET /api/plates — lista todas (operador e admin)
router.get('/', authMiddleware, (req, res) => {
  const { q, type } = req.query;
  let result = [...db.plates];
  if (q) {
    const clean = q.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    result = result.filter(p => p.plate.replace(/[^A-Z0-9]/g, '').includes(clean));
  }
  if (type) result = result.filter(p => p.type === type);
  res.json({ total: result.length, plates: result });
});

// POST /api/plates — cadastro manual (admin)
router.post('/', authMiddleware, adminOnly, (req, res) => {
  const { plate, type, desc } = req.body;
  if (!plate || !type) return res.status(400).json({ error: 'Placa e tipo são obrigatórios.' });

  const clean = plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (db.plates.find(p => p.plate.replace(/[^A-Z0-9]/g, '') === clean)) {
    return res.status(409).json({ error: 'Placa já cadastrada.' });
  }

  const entry = { id: uuidv4(), plate: clean, type, desc: desc || '', addedBy: req.user.email, createdAt: new Date().toISOString() };
  db.plates.push(entry);
  res.status(201).json(entry);
});

// POST /api/plates/upload — importação CSV (admin)
router.post('/upload', authMiddleware, adminOnly, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum arquivo enviado.' });

  let rows;
  try {
    rows = parse(req.file.buffer.toString(), { columns: true, skip_empty_lines: true, trim: true });
  } catch {
    return res.status(400).json({ error: 'Arquivo CSV inválido.' });
  }

  let added = 0, skipped = 0;
  rows.forEach(row => {
    const plate = (row.placa || row.plate || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (!plate) { skipped++; return; }
    if (db.plates.find(p => p.plate === plate)) { skipped++; return; }
    db.plates.push({
      id: uuidv4(), plate,
      type: (row.tipo || row.type || 'mercosul').toLowerCase(),
      desc: row.descricao || row.desc || '',
      addedBy: req.user.email,
      createdAt: new Date().toISOString()
    });
    added++;
  });

  res.json({ message: `Importação concluída.`, added, skipped });
});

// DELETE /api/plates/:id (admin)
router.delete('/:id', authMiddleware, adminOnly, (req, res) => {
  const idx = db.plates.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Placa não encontrada.' });
  db.plates.splice(idx, 1);
  res.json({ message: 'Removida.' });
});

// POST /api/plates/check — verifica uma placa (operador)
router.post('/check', authMiddleware, (req, res) => {
  const { plate } = req.body;
  if (!plate) return res.status(400).json({ error: 'Placa obrigatória.' });
  const found = db.findPlate(plate);
  res.json({ match: !!found, plate: found || null });
});

module.exports = router;
