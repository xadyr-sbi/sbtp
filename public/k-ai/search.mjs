// ==========================================================
// FSBI KETENAGAKERJAAN AI
// Hybrid Local + Hugging Face + Browser Cache
// ==========================================================

import * as ort from "/modnet/ort.wasm.min.mjs";
import { Tokenizer } from "./tokenizers.mjs";

// ==========================================================
// KONFIGURASI MESIN AI
// ==========================================================

ort.env.wasm.numThreads = 1;

ort.env.wasm.wasmPaths = new URL(
  "/modnet/",
  self.location.origin
).href;

const AI_CACHE = "fsbi-ai-minilm-v1";

const HF_BASE =
  "https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/main/";

const HF_FILES = {
  "model/model_quantized.onnx": "onnx/model_quantized.onnx",
  "model/tokenizer.json": "tokenizer.json",
  "model/tokenizer_config.json": "tokenizer_config.json"
};

const DIMENSION = 384;
const MAX_TOKENS = 128;

let tok;
let session;
let keys;
let vec;

let pending = null;
let busy = false;
let ready = false;

// ==========================================================
// MEMBACA RESPONS FILE
// ==========================================================

async function readResponse(response, name) {
  if (name.endsWith(".json")) {
    return await response.json();
  }

  return await response.arrayBuffer();
}

// ==========================================================
// PEMERIKSAAN RESPONS
// ==========================================================

function validResponse(response) {
  if (!response || !response.ok) {
    return false;
  }

  const contentType =
    response.headers.get("content-type") || "";

  if (contentType.includes("text/html")) {
    return false;
  }

  return true;
}

// ==========================================================
// PEMUATAN FILE AI
// ==========================================================

async function get(name) {
  const localURL = "/k-ai/" + name;

  const isModel = Object.prototype.hasOwnProperty.call(
    HF_FILES,
    name
  );

  const isLocalhost = [
    "localhost",
    "127.0.0.1",
    "[::1]"
  ].includes(self.location.hostname);

  // --------------------------------------------------------
  // 1. Gunakan file lokal untuk indeks pasal
  //    dan model ketika menjalankan localhost
  // --------------------------------------------------------

  if (!isModel || isLocalhost) {
    try {
      const local = await fetch(localURL);

      if (validResponse(local)) {
        console.log(
          "[FSBI AI] Menggunakan file lokal:",
          name
        );

        return await readResponse(local, name);
      }
    } catch (error) {
      console.warn(
        "[FSBI AI] File lokal belum tersedia:",
        name
      );
    }
  }

  // Indeks hukum wajib berasal dari website sendiri

  if (!isModel) {
    throw new Error(
      "Indeks hukum tidak tersedia: " + name
    );
  }

  const remoteURL = HF_BASE + HF_FILES[name];

  let cache = null;

  // --------------------------------------------------------
  // 2. Periksa cache browser
  // --------------------------------------------------------

  try {
    if ("caches" in self) {
      cache = await caches.open(AI_CACHE);

      const stored = await cache.match(remoteURL);

      if (stored && validResponse(stored)) {
        try {
          const data = await readResponse(stored, name);

          console.log(
            "[FSBI AI] Menggunakan cache:",
            name
          );

          return data;

        } catch (error) {
          await cache.delete(remoteURL);

          console.warn(
            "[FSBI AI] Cache rusak, mengunduh ulang:",
            name
          );
        }
      }
    }
  } catch (error) {
    console.warn(
      "[FSBI AI] Cache browser tidak tersedia."
    );
  }

  // --------------------------------------------------------
  // 3. Download model dari Hugging Face
  // --------------------------------------------------------

  console.log(
    "[FSBI AI] Mengunduh dari Hugging Face:",
    name
  );

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 300000);

  try {
    const response = await fetch(remoteURL, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      redirect: "follow",
      signal: controller.signal
    });

    if (!validResponse(response)) {
      throw new Error(
        "Gagal mengunduh " +
        name +
        " (HTTP " +
        response.status +
        ")"
      );
    }

    const data = await readResponse(response, name);

    // ------------------------------------------------------
    // 4. Simpan model ke cache browser
    // ------------------------------------------------------

    if (cache) {
      try {
        const cacheResponse = new Response(
          name.endsWith(".json")
            ? JSON.stringify(data)
            : data,
          {
            headers: {
              "Content-Type": name.endsWith(".json")
                ? "application/json"
                : "application/octet-stream"
            }
          }
        );

        await cache.put(remoteURL, cacheResponse);

        console.log(
          "[FSBI AI] Berhasil disimpan ke cache:",
          name
        );

      } catch (error) {
        console.warn(
          "[FSBI AI] Gagal menyimpan cache. AI tetap berjalan."
        );
      }
    }

    return data;

  } finally {
    clearTimeout(timeout);
  }
}

// ==========================================================
// INISIALISASI AI
// ==========================================================

async function init() {
  console.log("[FSBI AI] Memulai mesin AI...");

  // Memuat konfigurasi tokenizer

  const cfg = await get(
    "model/tokenizer_config.json"
  );

  // Memuat tokenizer

  const tokenizerData = await get(
    "model/tokenizer.json"
  );

  tok = new Tokenizer(tokenizerData, cfg);

  // Memuat daftar identitas pasal

  keys = await get("keys.json");

  // Memuat embedding hukum

  vec = new Float32Array(
    await get("passages.bin")
  );

  // Validasi indeks

  if (!Array.isArray(keys)) {
    throw new Error("Format daftar pasal tidak valid.");
  }

  if (keys.length * DIMENSION !== vec.length) {
    throw new Error(
      "Indeks hukum dan embedding tidak cocok."
    );
  }

  console.log(
    "[FSBI AI] Jumlah indeks:",
    keys.length
  );

  // Memuat model MiniLM

  const model = await get(
    "model/model_quantized.onnx"
  );

  // Menjalankan ONNX Runtime

  session = await ort.InferenceSession.create(
    model,
    {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all"
    }
  );

  ready = true;

  console.log(
    "[FSBI AI] Mesin AI berhasil diaktifkan."
  );

  postMessage({
    ready: true
  });

  // Jalankan pertanyaan yang masih menunggu

  if (pending !== null) {
    await processQueue();
  }
}

// ==========================================================
// MEMBUAT TENSOR
// ==========================================================

function createTensor(values) {
  return new ort.Tensor(
    "int64",
    BigInt64Array.from(values, BigInt),
    [1, values.length]
  );
}

// ==========================================================
// SEMANTIC SEARCH
// ==========================================================

async function run(text) {
  if (!ready || !session || !tok) {
    throw new Error("Mesin AI belum siap.");
  }

  // Mengubah kalimat menjadi token

  const ids = tok.encode(text).ids;

  // Membatasi jumlah token

  if (ids.length > MAX_TOKENS) {
    ids.splice(
      MAX_TOKENS - 1,
      ids.length - MAX_TOKENS
    );
  }

  if (!ids.length) {
    return {};
  }

  // Menjalankan model AI

  const output = await session.run({
    input_ids: createTensor(ids),

    attention_mask: createTensor(
      ids.map(() => 1)
    ),

    token_type_ids: createTensor(
      ids.map(() => 0)
    )
  });

  // Membuat embedding pertanyaan

  const vector = new Float32Array(DIMENSION);

  const hidden = output.last_hidden_state.data;

  for (let i = 0; i < hidden.length; i++) {
    vector[i % DIMENSION] += hidden[i];
  }

  // Normalisasi vektor

  const norm = Math.hypot(...vector) || 1;

  const scores = {};

  // ========================================================
  // COSINE SIMILARITY
  // Mencari kemiripan makna dengan seluruh indeks pasal
  // ========================================================

  for (let i = 0; i < keys.length; i++) {
    let dot = 0;

    const offset = i * DIMENSION;

    for (let j = 0; j < DIMENSION; j++) {
      dot += vec[offset + j] * vector[j];
    }

    const similarity = dot / norm;

    const key = keys[i];

    scores[key] = Math.max(
      scores[key] || 0,
      similarity
    );
  }

  return scores;
}

// ==========================================================
// ANTREAN PERTANYAAN
// ==========================================================

async function processQueue() {
  if (busy || !ready) {
    return;
  }

  busy = true;

  try {
    while (pending !== null) {
      const q = pending;

      pending = null;

      if (
        typeof q !== "string" ||
        !q.trim()
      ) {
        continue;
      }

      const scores = await run(q);

      postMessage({
        q,
        scores
      });
    }

  } catch (error) {
    console.error(
      "[FSBI AI] Kesalahan pencarian:",
      error
    );

    postMessage({
      failed: true
    });

  } finally {
    busy = false;
  }
}

// ==========================================================
// MENERIMA PERTANYAAN DARI HALAMAN WEBSITE
// ==========================================================

self.onmessage = async (event) => {
  if (typeof event.data !== "string") {
    return;
  }

  pending = event.data;

  await processQueue();
};

// ==========================================================
// MENJALANKAN MESIN AI
// ==========================================================

init().catch(async (error) => {
  ready = false;

  console.error(
    "[FSBI AI] Gagal mengaktifkan AI:",
    error
  );

  postMessage({
    failed: true
  });
});