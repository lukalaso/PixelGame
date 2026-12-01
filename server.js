import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use('/assets', express.static(path.join(__dirname, 'public', 'assets')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/fonts', express.static(path.join(__dirname, 'fonts'), { maxAge: '1y', immutable: true }));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.get('/style.css', (_req, res) => res.sendFile(path.join(__dirname, 'style.css')));

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Quiz Battle Lobby listening on http://${HOST}:${PORT}`);
});
