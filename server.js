const express = require('express');
const cors = require('cors');
const fs = require('fs/promises');
const path = require('path');

const app = express();
const PORT = 3000;
const LIBROS_PATH = path.join(__dirname, 'libros.json');

app.use(cors());
app.use(express.json());

async function leerLibros() {
  try {
    const data = await fs.readFile(LIBROS_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function escribirLibros(libros) {
  await fs.writeFile(LIBROS_PATH, JSON.stringify(libros, null, 2), 'utf-8');
}

function normalizarTitulo(titulo) {
  return titulo.trim().toLowerCase().replace(/\s+/g, ' ');
}

function validarLibro(libro) {
  const { titulo, autor, anio } = libro;
  if (!titulo || typeof titulo !== 'string' || titulo.trim() === '') {
    return 'El título es obligatorio y debe ser texto';
  }
  if (!autor || typeof autor !== 'string' || autor.trim() === '') {
    return 'El autor es obligatorio y debe ser texto';
  }
  if (anio === undefined || anio === null || anio === '' || Number.isNaN(Number(anio))) {
    return 'El año es obligatorio y debe ser un número';
  }
  return null;
}

function tituloDuplicado(libros, titulo, idExcluir = null) {
  const normalizado = normalizarTitulo(titulo);
  return libros.some(
    (l) => normalizarTitulo(l.titulo) === normalizado && l.id !== idExcluir
  );
}

function generarIdSecuencial(libros) {
  if (libros.length === 0) return 1;
  const maxId = Math.max(...libros.map((l) => l.id));
  return maxId + 1;
}

app.get('/api/libros', async (req, res) => {
  try {
    const libros = await leerLibros();
    res.json(libros);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.post('/api/libros', async (req, res) => {
  try {
    const error = validarLibro(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const libros = await leerLibros();
    if (tituloDuplicado(libros, req.body.titulo)) {
      return res.status(400).json({ error: 'Ya existe un libro con ese título' });
    }

    const nuevoLibro = {
      id: generarIdSecuencial(libros),
      titulo: req.body.titulo.trim(),
      autor: req.body.autor.trim(),
      anio: Number(req.body.anio),
    };

    libros.push(nuevoLibro);
    await escribirLibros(libros);
    res.status(201).json(nuevoLibro);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.put('/api/libros/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const error = validarLibro(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const libros = await leerLibros();
    if (tituloDuplicado(libros, req.body.titulo, Number(id))) {
      return res.status(400).json({ error: 'Ya existe otro libro con ese título' });
    }

    const index = libros.findIndex((l) => l.id === Number(id));
    if (index === -1) {
      return res.status(404).json({ error: 'Libro no encontrado' });
    }

    libros[index] = {
      id: Number(id),
      titulo: req.body.titulo.trim(),
      autor: req.body.autor.trim(),
      anio: Number(req.body.anio),
    };

    await escribirLibros(libros);
    res.json(libros[index]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.delete('/api/libros/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const libros = await leerLibros();
    const index = libros.findIndex((l) => l.id === Number(id));
    if (index === -1) {
      return res.status(404).json({ error: 'Libro no encontrado' });
    }

    const eliminado = libros.splice(index, 1)[0];
    await escribirLibros(libros);
    res.json(eliminado);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.listen(PORT, () => {
  console.log(`🟢 Servidor de la Biblioteca Escolar corriendo en http://localhost:${PORT}`);
});