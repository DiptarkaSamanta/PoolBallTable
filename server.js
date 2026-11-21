// Lightweight static server for 8 Ball Pool (ESM)
import http from 'http';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_PORT = process.env.PORT || 3000;
const MIME_TYPES = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
    let reqPath = req.url.split('?')[0];
    if (reqPath === '/') reqPath = '/index.html';

    const safePath = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, '');
    const filePath = path.join(__dirname, safePath);

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('404 Not Found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        res.writeHead(200, {
            'Content-Type': contentType,
            'Cache-Control': 'no-cache'
        });
        res.end(data);
    });
});

function startServer(port) {
    server.listen(port, () => {
        const url = `http://localhost:${port}`;
        console.log(`\n===================================================`);
        console.log(`      🎱 8 BALL POOL MASTER SERVER READY!`);
        console.log(`      URL: ${url}`);
        console.log(`===================================================`);
        console.log(`[i] Game running. Keep this window open while playing.`);
        console.log(`[i] Press Ctrl+C to stop server.\n`);

        if (process.argv.includes('--open')) {
            exec(`start "" "${url}"`);
        }
    });

    server.once('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.log(`[!] Port ${port} is in use, trying ${port + 1}...`);
            startServer(port + 1);
        } else {
            console.error('Server error:', err);
        }
    });
}

startServer(Number(DEFAULT_PORT));
