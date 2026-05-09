const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');

require('dotenv').config();

const pool = require('./db');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static('src/uploads'));
app.use('/public', express.static('src/public'));


// ======================
// SWAGGER
// ======================

const swaggerDocument = YAML.load('./src/swagger.yaml');

app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument)
);


// ======================
// MULTER
// ======================

const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, 'src/uploads/');
    },

    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }

});

const upload = multer({ storage });


// ======================
// HOME
// ======================

app.get('/', (req, res) => {
    res.send('Server updated!');
});


// ======================
// CREATE
// ======================

app.post('/register', upload.single('photo'), async (req, res) => {

    try {

        const { inventory_name, description } = req.body;

        if (!inventory_name) {
            return res.status(400).send('Name required');
        }

        const photo = req.file
            ? req.file.filename
            : null;

        const result = await pool.query(
            `
            INSERT INTO inventory(name, description, photo)
            VALUES($1, $2, $3)
            RETURNING *
            `,
            [inventory_name, description, photo]
        );

        res.status(201).json(result.rows[0]);

    } catch (error) {

        console.log(error);
        res.status(500).send('Server error');

    }

});


// ======================
// GET ALL
// ======================

app.get('/inventory', async (req, res) => {

    try {

        const result = await pool.query(
            'SELECT * FROM inventory ORDER BY id'
        );

        res.json(result.rows);

    } catch (error) {

        console.log(error);
        res.status(500).send('Server error');

    }

});


// ======================
// GET ONE
// ======================

app.get('/inventory/:id', async (req, res) => {

    try {

        const result = await pool.query(
            'SELECT * FROM inventory WHERE id=$1',
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).send('Not found');
        }

        res.json(result.rows[0]);

    } catch (error) {

        console.log(error);
        res.status(500).send('Server error');

    }

});


// ======================
// UPDATE
// ======================

app.put('/inventory/:id', async (req, res) => {

    try {

        const { name, description } = req.body;

        const result = await pool.query(
            `
            UPDATE inventory
            SET name=$1, description=$2
            WHERE id=$3
            RETURNING *
            `,
            [name, description, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).send('Not found');
        }

        res.json(result.rows[0]);

    } catch (error) {

        console.log(error);
        res.status(500).send('Server error');

    }

});


// ======================
// DELETE
// ======================

app.delete('/inventory/:id', async (req, res) => {

    try {

        const result = await pool.query(
            'DELETE FROM inventory WHERE id=$1 RETURNING *',
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).send('Not found');
        }

        const item = result.rows[0];

        if (item.photo) {

            const photoPath = path.join(
                'src/uploads',
                item.photo
            );

            if (fs.existsSync(photoPath)) {
                fs.unlinkSync(photoPath);
            }

        }

        res.send('Deleted');

    } catch (error) {

        console.log(error);
        res.status(500).send('Server error');

    }

});


// ======================
// PHOTO
// ======================

app.get('/inventory/:id/photo', async (req, res) => {

    try {

        const result = await pool.query(
            'SELECT * FROM inventory WHERE id=$1',
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).send('Not found');
        }

        const item = result.rows[0];

        if (!item.photo) {
            return res.status(404).send('Photo not found');
        }

        res.sendFile(
            path.resolve('src/uploads', item.photo)
        );

    } catch (error) {

        console.log(error);
        res.status(500).send('Server error');

    }

});


// ======================
// SEARCH
// ======================

app.get('/search', async (req, res) => {

    try {

        const { id, includePhoto } = req.query;

        const result = await pool.query(
            'SELECT * FROM inventory WHERE id=$1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).send('Not found');
        }

        const item = result.rows[0];

        if (includePhoto === 'on') {

            item.photo_url =
                `http://localhost:${process.env.PORT}/inventory/${id}/photo`;

        }

        res.json(item);

    } catch (error) {

        console.log(error);
        res.status(500).send('Server error');

    }

});


// ======================
// START
// ======================

app.listen(process.env.PORT, () => {

    console.log(
        `Server started on port ${process.env.PORT}`
    );

    console.log(
        `Swagger: http://localhost:${process.env.PORT}/api-docs`
    );

});