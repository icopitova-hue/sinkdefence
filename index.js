const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const helmet = require('helmet');
const escapeHtml = require('escape-html'); 
const app = express();

// 🛡️ FIX 1: HEADER DI SICUREZZA
app.use(helmet());

// 🛡️ FIX 2: FILE UPLOAD SICURO (Compatibile con Vercel)
// Vercel usa un file system di sola lettura. Usiamo /tmp per i file temporanei.
const UPLOAD_DIR = '/tmp';
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '.jpg'); 
    }
});

const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'image/jpeg' || file.mimetype === 'image/png') {
        cb(null, true);
    } else {
        cb(new Error('Solo immagini JPG o PNG sono consentite!'), false);
    }
};
const upload = multer({ storage: storage, fileFilter: fileFilter });

// --- DATABASE SIMULATO ---
const users = [
    { username: 'admin', password: 'SuperSegreta2026!', role: 'admin' },
    { username: 'mario', password: 'password', role: 'user' }
];

app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());
// Nota: Su Vercel /tmp non è servito staticamente, quindi questa riga è solo per StackBlitz
// app.use('/uploads', express.static(UPLOAD_DIR));

// 🛡️ FIX 3: COOKIE SICURI
app.use((req, res, next) => {
    res.cookie('session_id', 'SECURE_TOKEN_456', { 
        maxAge: 900000, 
        httpOnly: true, 
        secure: true, // Su Vercel (HTTPS) deve essere true
        sameSite: 'Lax'
    }); 
    next();
});

// --- HOME PAGE ---
app.get('/', (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>SinkDefence</title>
            <style>
                body { font-family: Arial; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #e8f5e9; margin: 0; padding: 20px; box-sizing: border-box; }
                .container { background: white; padding: 40px; border-radius: 10px; box-shadow: 0 4px 8px rgba(0,0,0,0.1); width: 350px; border-top: 5px solid #4caf50; }
                h1 { color: #2e7d32; text-align: center; }
                h3 { color: #333; margin-top: 30px; font-size: 16px; }
                input, button { width: 100%; padding: 10px; margin: 8px 0; border: 1px solid #ccc; border-radius: 5px; box-sizing: border-box; }
                button { background: #4caf50; color: white; cursor: pointer; font-weight: bold; }
                a { color: #2e7d32; text-decoration: none; display: block; margin-top: 10px; text-align: center; }
                hr { border: 0; border-top: 1px solid #ccc; margin: 20px 0; }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>🛡️ SinkDefence</h1>
                
                <h3>1. Login (Sicuro)</h3>
                <form action="/login" method="POST">
                    <input type="text" name="username" placeholder="Username" required>
                    <input type="password" name="password" placeholder="Password" required>
                    <button type="submit">Accedi</button>
                </form>

                <hr>

                <h3>2. Carica Foto (Sicuro)</h3>
                <form action="/upload" method="POST" enctype="multipart/form-data">
                    <input type="file" name="file" required>
                    <button type="submit">Carica</button>
                </form>

                <hr>

                <h3>3. Profilo Utente (Sicuro)</h3>
                <a href="/profile?user_id=1">Vedi Profilo di Mario</a>
            </div>
        </body>
        </html>
    `);
});

// 🛡️ FIX 4: LOGIN SICURO (Anti-XSS e Anti-SQLi)
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    
    const user = users.find(u => u.username === username && u.password === password);

    if (user) {
        res.send(`<div style="text-align:center; padding:40px; font-family:Arial; background:#e8f5e9;"><h1 style="color:#2e7d32;">Benvenuto, ${escapeHtml(user.username)}!</h1><p>Accesso sicuro.</p><a href="/">Torna indietro</a></div>`);
    } else {
        const safeUsername = escapeHtml(username);
        res.send(`
            <div style="text-align:center; padding:40px; font-family:Arial; background:#e8f5e9;">
                <h1 style="color:#d32f2f;">Errore di login</h1>
                <p>L'utente <strong>${safeUsername}</strong> non esiste.</p>
                <a href="/">Torna indietro</a>
            </div>
        `);
    }
});

// 🛡️ FIX 5: UPLOAD SICURO
app.post('/upload', (req, res) => {
    upload.single('file')(req, res, (err) => {
        if (err) {
            return res.send(`
                <div style="font-family: Arial; padding: 40px; text-align: center; background:#e8f5e9;">
                    <h1 style="color:#d32f2f;">Errore di caricamento</h1>
                    <p>${err.message}</p>
                    <p>Il file HTML malevolo è stato bloccato.</p>
                    <a href="/">Torna indietro</a>
                </div>
            `);
        }
        // Nota: su Vercel, il file è in /tmp e non è accessibile via URL pubblico.
        res.send(`
            <div style="font-family: Arial; padding: 40px; text-align: center; background:#e8f5e9;">
                <h1 style="color:#2e7d32;">File caricato in sicurezza!</h1>
                <p>Il file è stato salvato temporaneamente nella sandbox di Vercel.</p>
                <a href="/">Torna indietro</a>
            </div>
        `);
    });
});

// 🛡️ FIX 6: IDOR BLOCCATO DEFINITIVAMENTE
app.get('/profile', (req, res) => {
    // L'utente loggato è Mario Rossi (ID 1)
    const sessionUserId = '1'; 
    const requestedUserId = req.query.user_id || '1';
    
    // Se l'utente cerca di vedere l'ID 2 (Admin), blocca tutto.
    if (requestedUserId !== sessionUserId) {
        return res.status(403).send(`
            <div style="font-family: Arial; padding: 40px; text-align: center; background:#e8f5e9;">
                <h1 style="color:#d32f2f;">403 - Accesso Negato</h1>
                <p>Non hai i permessi per vedere questo profilo.</p>
                <a href="/">Torna indietro</a>
            </div>
        `);
    }
    
    const userProfiles = {
        '1': { name: 'Mario Rossi', email: 'mario@test.com', role: 'user' }
    };
    const user = userProfiles[requestedUserId] || { name: 'Sconosciuto' };
    res.send(`
        <div style="font-family: Arial; padding: 40px; text-align: center; background:#e8f5e9;">
            <h1 style="color:#2e7d32;">Profilo di ${user.name}</h1>
            <p>Email: ${user.email}</p>
            <a href="/">Torna indietro</a>
        </div>
    `);
});

// --- AVVIO DEL SERVER (Solo per test locale) ---
if (process.env.NODE_ENV !== 'production') {
    app.listen(3000, () => {
        console.log('SinkDefence in esecuzione (locale)!');
    });
}

// 🛠️ ESPORTAZIONE PER VERCEL
module.exports = app;
