// db.js — banco em memória para desenvolvimento
// Em produção, substituir por PostgreSQL ou MongoDB

const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

const db = {
  users: [
    {
      id: uuidv4(),
      name: 'Administrador',
      email: 'admin@gabsystem.com',
      password: bcrypt.hashSync('admin123', 10),
      role: 'admin',
      status: 'approved',
      reason: null,
      createdAt: new Date().toISOString(),
      approvedAt: new Date().toISOString(),
    }
  ],

  // Placas alvo (busca e apreensão)
  plates: [
    { id: uuidv4(), plate: 'ABC1D23', type: 'mercosul', desc: 'Furto registrado BO 2024/1123', addedBy: 'admin', createdAt: new Date().toISOString() },
    { id: uuidv4(), plate: 'XYZ4521', type: 'cinza',    desc: 'Busca e apreensão judicial',    addedBy: 'admin', createdAt: new Date().toISOString() },
    { id: uuidv4(), plate: 'DEF2G34', type: 'mercosul', desc: 'Veículo clonado suspeito',       addedBy: 'admin', createdAt: new Date().toISOString() },
  ],

  // Ocorrências de match
  reports: [],

  // Solicitações de acesso pendentes
  accessRequests: [],
};

// Helpers
db.findUserByEmail = (email) => db.users.find(u => u.email === email);
db.findUserById   = (id)    => db.users.find(u => u.id === id);

db.findPlate = (plate) => {
  const clean = plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  return db.plates.find(p => p.plate.replace(/[^A-Z0-9]/gi, '').toUpperCase() === clean);
};

db.addReport = (data) => {
  const report = { id: uuidv4(), ...data, createdAt: new Date().toISOString() };
  db.reports.unshift(report);
  return report;
};

module.exports = db;
