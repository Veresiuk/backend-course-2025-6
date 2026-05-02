const { program } = require('commander');
const multer = require('multer');
const upload = multer({ dest: 'uploads/' });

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