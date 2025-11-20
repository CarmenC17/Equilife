// server.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fetch from "node-fetch";
dotenv.config();

const app = express();
app.use(express.json());
app.use(cors({
  origin: ["http://127.0.0.1:5500", "http://localhost:5500"], // origen del frontend
  methods: ["POST"],
}));


/* === ENDPOINT GEMINI === */
app.post("/api/mensaje", async (req, res) => {
  try {
    const { estado, descripcion, causa, notas } = req.body;

    const prompt = `
    Eres un asistente empático llamado Equilife, especializado en bienestar emocional y autocuidado.
    Genera un mensaje breve (1 o 2 líneas) de apoyo o reflexión emocional personalizado según los datos del usuario.
    Debe sentirse humano, reconfortante y específico para su situación.
    Evita frases genéricas como "mereces calma y cuidado". Usa un tono cálido y positivo.

    Estado: ${estado}
    Descripción: ${descripcion}
    Causa: ${causa}
    Razón: ${notas}
    `;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) throw new Error(`Error ${response.status}: ${data.error?.message}`);

    const mensaje =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "💬 Hoy mereces calma y cuidado.";

    res.json({ mensaje });
  } catch (err) {
    console.error("Error en /api/mensaje:", err);
    res.status(500).json({ error: "No se pudo generar el mensaje. Intenta de nuevo." });
  }
});

/* ============================================================
   2. NUEVO ENDPOINT: GENERAR RUTINA PERSONALIZADA CON IA
============================================================ */
app.post("/ia/rutina", async (req, res) => {
  try {
    const { estado } = req.body;

    const prompt = `
Eres una IA de bienestar emocional para Equilife.
Genera una rutina para el estado emocional: "${estado}".

Instrucciones importantes:
- Las actividades deben recomendar herramientas reales y prácticas.
- Usa SOLO enlaces reales de esta lista (NO inventes enlaces nuevos):

  * Meditación guiada: https://www.youtube.com/watch?v=z6X5oEIg6Ak
  * Música relajante 1: https://www.youtube.com/watch?v=1ZYbU82GVz4
  * Música relajante 2: https://www.youtube.com/watch?v=2OEL4P1Rz04
  * Respiración 4-7-8: https://www.youtube.com/watch?v=YRPh_GaiL8s
  * Motivación: https://www.youtube.com/watch?v=mgmVOuLgFB0

- Incluye SIEMPRE un campo "link" dentro de cada actividad.
- Elige el mejor link según el tipo de actividad generada.

Formato JSON EXACTO:
{
  "mostrar_modal": true/false,
  "mensaje_modal": "",
  "rutina": [
    {
      "actividad": "",
      "duracion": "",
      "tipo": "",
      "descripcion": "",
      "link": ""
    }
  ]
}
`;


    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message);

    // Gemini regresa texto → convertir JSON
    let texto = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

    // limpiar formatos de bloque
    texto = texto
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .replace(/^\s*Aquí.*?:/gi, "")  // elimina frases como “Aquí está tu rutina:”
      .trim();

    // a veces Gemini envuelve con texto antes o después → intentar extraer JSON real
    const inicio = texto.indexOf("{");
    const fin = texto.lastIndexOf("}");

    if (inicio !== -1 && fin !== -1) {
      texto = texto.substring(inicio, fin + 1);
    }

    let json;
    try {
      json = JSON.parse(texto);
    } catch (error) {
      console.error("Error al parsear JSON IA:", error, "Texto recibido:", texto);
      json = { mostrar_modal: false, mensaje_modal: "Error de formato IA", rutina: [] };
}


    res.json(json);

  } catch (error) {
    console.error("Error IA rutina:", error);
    res.status(500).json({
      mostrar_modal: false,
      mensaje_modal: "No se pudo generar la rutina.",
      rutina: []
    });
  }
});


/* === ENDPOINT IA: CONSEJO DEL DÍA === */
app.post("/ia/consejo", async (req, res) => {
  try {
    const { moodHoy, cantidad } = req.body;

    const prompt = `
Genera un consejo empático, cálido y útil (50 a 70 palabras) basado en:

Estado predominante del día: ${moodHoy}
Cantidad de registros en el día: ${cantidad}

Si cantidad >= 3, el estado se ha repetido varias veces: haz un consejo más profundo y orientado a mejorar.

No digas que eres IA ni menciones la cantidad. Solo da el consejo.
    `;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ]
        })
      }
    );

    const data = await response.json();
    
    const texto =
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Hoy date un momento de calma para reconectar contigo.";

    res.json({ mensaje: texto });

  } catch (error) {
    console.error("Error en /ia/consejo:", error);
    res.status(500).json({
      mensaje: "No se pudo generar el consejo hoy."
    });
  }
});


/* === INICIAR SERVIDOR === */
const PORT = process.env.PORT || 4000;
app.listen(PORT, () =>
  console.log(`Servidor IA activo en http://localhost:${PORT}`)
);
