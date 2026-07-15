const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const port = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('.'));

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: process.env.MYSQL_ROOT_PASSWORD || '',
  database: 'votesphere',
  multipleStatements: true
});

db.connect((err) => {
  if (err) {
    console.error('MySQL connection failed:', err.message);
    return;
  }
  console.log('MySQL connected');

  const createTables = `
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100),
      email VARCHAR(100) UNIQUE,
      password VARCHAR(100),
      constituency VARCHAR(100),
      age INT,
      photo TEXT,
      hasVoted BOOLEAN DEFAULT FALSE
    );

    CREATE TABLE IF NOT EXISTS candidates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100),
      party VARCHAR(100),
      partySymbol VARCHAR(20),
      constituency VARCHAR(100),
      district VARCHAR(100),
      slogan VARCHAR(255),
      photo TEXT,
      color VARCHAR(20)
    );

    CREATE TABLE IF NOT EXISTS votes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userEmail VARCHAR(100),
      candidateId INT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;

  db.query(createTables, (error) => {
    if (error) {
      console.error('Table creation error:', error.message);
      return;
    }

    const seedCandidates = `
      INSERT IGNORE INTO candidates (id, name, party, partySymbol, constituency, district, slogan, photo, color)
      VALUES
      (1, 'M K Stalin', 'DMK', '🌅', 'Chennai Central', 'Chennai', 'Development for every family', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80', '#7c4dff'),
      (2, 'K Palanisamy', 'AIADMK', '🌿', 'Coimbatore South', 'Coimbatore', 'Growth with discipline and dignity', 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80', '#00e5ff'),
      (3, 'Joseph Vijay', 'TVK', '📣', 'Madurai Central', 'Madurai', 'Progress through people power', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80', '#ff4d6d');
    `;

    db.query(seedCandidates, (seedErr) => {
      if (seedErr) console.error('Seed error:', seedErr.message);
    });
  });
});

app.post('/api/register', (req, res) => {
  const { name, email, password, constituency, age, photo } = req.body;
  const query = 'INSERT INTO users (name, email, password, constituency, age, photo, hasVoted) VALUES (?, ?, ?, ?, ?, ?, FALSE)';
  db.query(query, [name, email, password, constituency, age, photo || ''], (err) => {
    if (err) return res.status(400).json({ error: err.message });
    res.json({ success: true });
  });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const query = 'SELECT * FROM users WHERE email = ? AND password = ?';
  db.query(query, [email, password], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!results.length) return res.status(401).json({ error: 'Invalid credentials' });
    res.json(results[0]);
  });
});

app.get('/api/candidates', (req, res) => {
  db.query('SELECT * FROM candidates ORDER BY id', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.post('/api/vote', (req, res) => {
  const { userEmail, candidateId } = req.body;
  db.query('SELECT hasVoted FROM users WHERE email = ?', [userEmail], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows[0]?.hasVoted) return res.status(400).json({ error: 'Already voted' });

    db.query('INSERT INTO votes (userEmail, candidateId) VALUES (?, ?)', [userEmail, candidateId], (voteErr) => {
      if (voteErr) return res.status(500).json({ error: voteErr.message });
      db.query('UPDATE users SET hasVoted = TRUE WHERE email = ?', [userEmail], (updateErr) => {
        if (updateErr) return res.status(500).json({ error: updateErr.message });
        res.json({ success: true });
      });
    });
  });
});

app.get('/api/results', (req, res) => {
  db.query('SELECT candidateId, COUNT(*) as count FROM votes GROUP BY candidateId ORDER BY candidateId', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
