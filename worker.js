// Proxy Gemini (Cloudflare Worker)
// La clé API reste ici, dans un "secret" nommé GEMINI_KEY. Elle n'apparaît jamais dans la page.

const MODELE = 'gemini-3.1-flash-lite';

// Adresse(s) exacte(s) du site de la version 2 (sans "/" à la fin).
// Pour tester en local, ajoutez 'http://localhost:8080'.
const ORIGINES_AUTORISEES = [
  'https://bawanana555-hue.github.io'
];

const TAILLE_MAX_QUESTION = 30000; // caractères

function reponseJson(objet, statut, entetes) {
  return new Response(JSON.stringify(objet), {
    status: statut,
    headers: { ...entetes, 'Content-Type': 'application/json' }
  });
}

export default {
  async fetch(request, env) {
    const origine = request.headers.get('Origin') || '';
    const autorise = ORIGINES_AUTORISEES.includes(origine);

    const cors = {
      'Access-Control-Allow-Origin': autorise ? origine : ORIGINES_AUTORISEES[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== 'POST') {
      return reponseJson({ error: { message: 'Méthode non autorisée' } }, 405, cors);
    }
    if (!autorise) {
      return reponseJson({ error: { message: 'Origine non autorisée (403)' } }, 403, cors);
    }
    if (!env.GEMINI_KEY) {
      return reponseJson({ error: { message: 'Proxy mal configuré : secret GEMINI_KEY absent' } }, 500, cors);
    }

    let corps;
    try {
      corps = await request.json();
    } catch (e) {
      return reponseJson({ error: { message: 'JSON invalide' } }, 400, cors);
    }

    // On ne retransmet que le texte : le modèle et les réglages sont imposés ici.
    const texte = corps && corps.contents && corps.contents[0] &&
                  corps.contents[0].parts && corps.contents[0].parts[0] &&
                  corps.contents[0].parts[0].text;
    if (typeof texte !== 'string' || texte.length === 0 || texte.length > TAILLE_MAX_QUESTION) {
      return reponseJson({ error: { message: 'Requête invalide ou trop longue' } }, 400, cors);
    }

    const requeteGemini = {
      contents: [{ parts: [{ text: texte }] }],
      generationConfig: { temperature: 0.6, maxOutputTokens: 2048 }
    };

    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODELE + ':generateContent';
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
      body: JSON.stringify(requeteGemini)
    });

    return new Response(await r.text(), {
      status: r.status,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
};
