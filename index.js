const { program } = require('commander');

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