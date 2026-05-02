const { program } = require('commander');
const multer = require('multer');
const upload = multer({ dest: 'uploads/' });
const path = require('path');

program
  .requiredOption('-h, --host <host>')
  .requiredOption('-p, --port <port>')
  .requiredOption('-c, --cache <path>');

program.parse(process.argv);

const options = program.opts();

const express = require('express');
const app = express();

app.listen(options.port, options.host, () => {
  console.log(`Server running at http://${options.host}:${options.port}`);
});

let inventory = [];
let idCounter = 1;

app.use(express.json());
app.use(express.static('.'));

app.post('/register', upload.single('photo'), (req, res) => {
  const { inventory_name, description } = req.body;

  if (!inventory_name) {
    return res.status(400).send('Name required');
  }

  const item = {
    id: idCounter++,
    name: inventory_name,
    description,
    photo: req.file?.path
  };

  inventory.push(item);

  res.status(201).json(item);
});

app.get('/inventory', (req, res) => {
  res.json(inventory);
});

app.get('/inventory/:id', (req, res) => {
  const item = inventory.find(i => i.id == req.params.id);
  if (!item) return res.status(404).send('Not found');
  res.json(item);
});

app.put('/inventory/:id', (req, res) => {
  const item = inventory.find(i => i.id == req.params.id);
  if (!item) return res.status(404).send('Not found');

  if (req.body.name) item.name = req.body.name;
  if (req.body.description) item.description = req.body.description;

  res.json(item);
});

app.delete('/inventory/:id', (req, res) => {
  const index = inventory.findIndex(i => i.id == req.params.id);
  if (index === -1) return res.status(404).send('Not found');

  inventory.splice(index, 1);
  res.sendStatus(200);
});

app.get('/inventory/:id/photo', (req, res) => {
  const item = inventory.find(i => i.id == req.params.id);
  if (!item || !item.photo) return res.status(404).send('Not found');

  res.sendFile(path.resolve(item.photo));
});

app.get('/search', (req, res) => {
  const { id, includePhoto } = req.query;

  const item = inventory.find(i => i.id == id);
  if (!item) return res.status(404).send('Not found');

  let result = { ...item };

  if (includePhoto) {
    result.description += ` (Photo: /inventory/${id}/photo)`;
  }

  res.json(result);
});