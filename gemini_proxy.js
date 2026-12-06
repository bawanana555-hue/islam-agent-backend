// ============================================================
// gemini_proxy.js — Proxy serveur pour l'API Gemini
// ============================================================
// La clé GEMINI_API_KEY reste UNIQUEMENT côté serveur (fichier .env).
// Le client (navigateur) appelle /api/gemini, jamais Google directement.
// ============================================================

require('dotenv').config();               // lit le fichier .env

const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
const GEMINI_URL =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    GEMINI_MODEL +
    ':generateContent?key=' +
    process.env.GEMINI_API_KEY;

// ------------------------------------------------------------
// Route proxy : POST /api/gemini
// Corps attendu : { prompt: "..." }
// Réponse : la réponse brute de Gemini (JSON)
// ------------------------------------------------------------
app.post('/api/gemini', async (req, res) => {
    try {
        const { prompt } = req.body || {};

        if (!prompt || typeof prompt !== 'string') {
            return res.status(400).json({ error: 'Paramètre "prompt" (string) requis' });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.status(500).json({ error: 'GEMINI_API_KEY absente du fichier .env' });
        }

        const googleRes = await fetch(GEMINI_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        });

        const data = await googleRes.json();

        // On relaie le statut HTTP de Google (200, 400, 401, 429…)
        return res.status(googleRes.status).json(data);
    } catch (err) {
        console.error('❌ Erreur proxy Gemini :', err);
        return res.status(500).json({
            error: 'Erreur interne du proxy Gemini',
            details: err.message
        });
    }
});

// ------------------------------------------------------------
// Health check (pratique pour tester que le proxy tourne)
// ------------------------------------------------------------
app.get('/api/gemini/health', (req, res) => {
    res.json({
        status: 'ok',
        model: GEMINI_MODEL,
        key_loaded: Boolean(process.env.GEMINI_API_KEY)
    });
});

// ------------------------------------------------------------
// Lancement
// ------------------------------------------------------------
const PORT = process.env.PROXY_PORT || 3001;
app.listen(PORT, '0.0.0.0', () => {
    console.log('='.repeat(60));
    console.log('🤖 Proxy Gemini démarré');
    console.log('='.repeat(60));
    console.log('🌐 URL       : http://localhost:' + PORT);
    console.log('🔑 Clé .env  : ' + (process.env.GEMINI_API_KEY ? 'chargée ✅' : 'MANQUANTE ❌'));
    console.log('🧠 Modèle    : ' + GEMINI_MODEL);
    console.log('📖 Endpoints : POST /api/gemini  |  GET /api/gemini/health');
    console.log('='.repeat(60));
});
