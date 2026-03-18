const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { createServer } = require('http');
const { Server } = require('socket.io');

const authRoutes = require('./routes/auth');
const platesRoutes = require('./routes/plates');
const usersRoutes = require('./routes/users');
const ocrRoutes = require('./routes/ocr');
const reportsRoutes = require('./routes/reports');

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

// Middlewares
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));

// Rate limit geral
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: 'Muitas requisições. Tente novamente em 15 minutos.' }
}));

// Rate limit específico para OCR (mais restrito)
const ocrLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { error: 'Limite de OCR atingido.' }
});

// Rotas
app.use('/api/auth', authRoutes);
app.use('/api/plates', platesRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/ocr', ocrLimiter, ocrRoutes);
app.use('/api/reports', reportsRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok', ts: new Date() }));

// WebSocket — notificações em tempo real
io.on('connection', (socket) => {
  console.log('Cliente conectado:', socket.id);

  socket.on('join_operator', (operatorId) => {
    socket.join(`operator_${operatorId}`);
    console.log(`Operador ${operatorId} entrou na sala`);
  });

  socket.on('join_admin', () => {
    socket.join('admin_room');
  });

  socket.on('disconnect', () => {
    console.log('Cliente desconectado:', socket.id);
  });
});

// Exporta io para usar nas rotas
app.set('io', io);

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => console.log(`GAB System rodando na porta ${PORT}`));
