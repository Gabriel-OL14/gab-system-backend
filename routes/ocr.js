const router = require('express').Router();
const axios = require('axios');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

// POST /api/ocr — recebe frame base64 ou URL e retorna placa + resultado de match
router.post('/', authMiddleware, async (req, res) => {
  const { imageBase64, imageUrl, lat, lng } = req.body;

  if (!imageBase64 && !imageUrl) {
    return res.status(400).json({ error: 'Envie imageBase64 ou imageUrl.' });
  }

  let plateText = null;
  let confidence = 0;

  try {
    // --- Opção A: plate-recognizer.com (recomendado para Brasil) ---
    // Documentação: https://platerecognizer.com
    // Crie conta grátis em platerecognizer.com e adicione PLATE_RECOGNIZER_TOKEN no .env
    if (process.env.PLATE_RECOGNIZER_TOKEN) {
      const formData = new (require('form-data'))();

      if (imageBase64) {
        const buffer = Buffer.from(imageBase64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
        formData.append('upload', buffer, { filename: 'plate.jpg', contentType: 'image/jpeg' });
      } else {
        formData.append('upload_url', imageUrl);
      }

      formData.append('regions', 'br'); // Foco em placas brasileiras

      const response = await axios.post(
        'https://api.platerecognizer.com/v1/plate-reader/',
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            Authorization: `Token ${process.env.PLATE_RECOGNIZER_TOKEN}`
          },
          timeout: 8000
        }
      );

      const result = response.data?.results?.[0];
      if (result) {
        plateText = result.plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
        confidence = Math.round((result.score || 0) * 100);
      }
    }

    // --- Opção B: OpenALPR (alternativa) ---
    // else if (process.env.OPENALPR_TOKEN) { ... }

    if (!plateText) {
      return res.status(422).json({ error: 'Placa não reconhecida na imagem.', confidence: 0 });
    }

    // Verifica match na base
    const match = db.findPlate(plateText);

    // Registra ocorrência se houve match
    if (match) {
      const report = db.addReport({
        plate: plateText,
        matchId: match.id,
        desc: match.desc,
        operatorId: req.user.id,
        operatorName: req.user.name,
        lat: lat || null,
        lng: lng || null,
        confidence,
      });

      // Notifica admin em tempo real
      const io = req.app.get('io');
      io.to('admin_room').emit('plate_match', report);
    }

    res.json({
      plate: plateText,
      confidence,
      match: !!match,
      matchData: match || null,
    });

  } catch (err) {
    console.error('OCR error:', err.message);
    if (err.response?.status === 429) {
      return res.status(429).json({ error: 'Limite de OCR atingido. Tente em instantes.' });
    }
    res.status(500).json({ error: 'Erro ao processar imagem.' });
  }
});

module.exports = router;
