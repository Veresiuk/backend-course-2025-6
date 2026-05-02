const { program } = require('commander');
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');

// 1. Налаштування параметрів командного рядка
program
  .requiredOption('-h, --host <host>', 'адреса сервера')
  .requiredOption('-p, --port <port>', 'порт сервера')
  .requiredOption('-c, --cache <path>', 'шлях до директорії кешу');

program.parse(process.argv);
const options = program.opts();

// 2. Створення папки кешу, якщо її немає
if (!fs.existsSync(options.cache)) {
  fs.mkdirSync(options.cache, { recursive: true });
}

// 3. Налаштування модуля multer для завантаження фото в папку кешу
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, options.cache);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('.')); // Для доступу до HTML форм

// 4. Підключення Swagger документації (файл swagger.yaml має бути в папці)[cite: 1]
try {
  const swaggerDocument = YAML.load('./swagger.yaml');
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
} catch (e) {
  console.log("Swagger file not found, skip /docs");
}

let inventory = [];
let idCounter = 1;

// --- МАРШРУТИ (WebAPI) ---[cite: 1]

// Реєстрація нового пристрою[cite: 1]
app.post('/register', upload.single('photo'), (req, res) => {
  const { inventory_name, description } = req.body;

  if (!inventory_name) {
    return res.status(400).send('Name required');
  }

  const item = {
    id: idCounter++,
    name: inventory_name,
    description: description || "",
    photo: req.file ? req.file.path : null
  };

  inventory.push(item);
  res.status(201).json(item);
});

// Отримання списку всіх речей[cite: 1]
app.get('/inventory', (req, res) => {
  res.json(inventory);
});

// Отримання конкретної речі[cite: 1]
app.get('/inventory/:id', (req, res) => {
  const item = inventory.find(i => i.id == req.params.id);
  if (!item) return res.status(404).send('Not found');
  res.json(item);
});

// Оновлення імені або опису (приймає JSON)[cite: 1]
app.put('/inventory/:id', (req, res) => {
  const item = inventory.find(i => i.id == req.params.id);
  if (!item) return res.status(404).send('Not found');

  if (req.body.name) item.name = req.body.name;
  if (req.body.description) item.description = req.body.description;

  res.json(item);
});

// Отримання фото (з виправленим заголовком для браузера)[cite: 1]
app.get('/inventory/:id/photo', (req, res) => {
  const item = inventory.find(i => i.id == req.params.id);
  if (!item || !item.photo) return res.status(404).send('Not found');

  res.setHeader('Content-Type', 'image/jpeg'); // Щоб фото відкривалося, а не качалося[cite: 1]
  res.sendFile(path.resolve(item.photo));
});

// Видалення речі[cite: 1]
app.delete('/inventory/:id', (req, res) => {
  const index = inventory.findIndex(i => i.id == req.params.id);
  if (index === -1) return res.status(404).send('Not found');

  const item = inventory[index];
  if (item.photo && fs.existsSync(item.photo)) {
    fs.unlinkSync(item.photo); // Видаляємо файл з кешу[cite: 1]
  }

  inventory.splice(index, 1);
  res.sendStatus(200);
});

// Пошук пристрою (через POST x-www-form-urlencoded)[cite: 1]
app.post('/search', (req, res) => {
  const { id, has_photo } = req.body;
  const item = inventory.find(i => i.id == id);

  if (!item) return res.status(404).send('Not found');

  let result = { ...item };
  if (has_photo === 'on' || has_photo === 'true') {
    result.photo_url = `http://${options.host}:${options.port}/inventory/${id}/photo`;
  }

  res.json(result);
});

// Обробка непідтримуваних методів[cite: 1]
app.all('/inventory', (req, res) => {
  if (req.method !== 'GET') res.status(405).send('Method not allowed');
});

app.listen(options.port, options.host, () => {
  console.log(`Server running at http://${options.host}:${options.port}`);
  console.log(`Swagger docs available at http://${options.host}:${options.port}/docs`);
});