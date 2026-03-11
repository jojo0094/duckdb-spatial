import * as duckdb from '@duckdb/duckdb-wasm';
import duckdb_wasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url';
import mvp_worker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url';

// We only use the MVP bundle because our extensions are built with wasm_mvp.
// If you also build wasm_eh extensions, you can add the eh bundle here and
// use duckdb.selectBundle() to auto-select.

const statusEl = document.getElementById('status');
const outputEl = document.getElementById('output');
const runBtn = document.getElementById('run');
const queryEl = document.getElementById('query');

function setStatus(msg, cls = '') {
  statusEl.textContent = msg;
  statusEl.className = cls;
}

function renderTable(result) {
  const schema = result.schema;
  const rows = result.toArray();

  if (rows.length === 0) {
    return '<span class="info">Query returned 0 rows.</span>';
  }

  const headers = schema.fields.map(f => f.name);
  let html = '<table><thead><tr>';
  for (const h of headers) {
    html += `<th>${h}</th>`;
  }
  html += '</tr></thead><tbody>';

  for (const row of rows) {
    html += '<tr>';
    for (const h of headers) {
      const val = row[h];
      html += `<td>${val === null ? 'NULL' : val}</td>`;
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  return html;
}

let conn = null;

async function init() {
  try {
    setStatus('Selecting DuckDB WASM bundle...');

    // Force MVP bundle (we only built wasm_mvp extensions)
    const bundle = {
      mainModule: duckdb_wasm,
      mainWorker: mvp_worker,
      pthreadWorker: null,
    };
    setStatus('Using MVP bundle (forced for wasm_mvp extensions)');

    const worker = new Worker(bundle.mainWorker);
    const logger = new duckdb.ConsoleLogger();
    const db = new duckdb.AsyncDuckDB(logger, worker);

    setStatus('Instantiating DuckDB...');
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker);

    conn = await db.connect();

    // Get version info
    const verResult = await conn.query('SELECT version() AS ver, source_id FROM pragma_version()');
    const verRow = verResult.toArray()[0];
    const version = verRow.ver;
    const sourceId = verRow.source_id;
    console.log(`DuckDB version: ${version}, source_id: ${sourceId}`);

    // We forced MVP bundle
    const platform = 'wasm_mvp';
    console.log(`Platform: ${platform}`);

    // Allow unsigned extensions (our custom build is not signed)
    setStatus('Configuring extensions...');
    await conn.query(`SET allow_unsigned_extensions = true`);

    // Point to our local extension repository (served from public/)
    await conn.query(`SET custom_extension_repository = '${window.location.origin}'`);

    // Load spatial extension
    setStatus('Loading spatial extension...');
    await conn.query(`LOAD spatial`);

    setStatus(`DuckDB ${version} ready with spatial extension loaded!`, 'ready');
    runBtn.disabled = false;

  } catch (err) {
    console.error('Init error:', err);
    setStatus(`Error: ${err.message}`, 'error');
    outputEl.textContent = err.stack || err.message;
  }
}

async function runQuery() {
  const sql = queryEl.value.trim();
  if (!sql || !conn) return;

  runBtn.disabled = true;
  outputEl.innerHTML = '<span class="info">Running...</span>';

  try {
    const result = await conn.query(sql);
    outputEl.innerHTML = renderTable(result);
  } catch (err) {
    outputEl.textContent = `Error: ${err.message}`;
  } finally {
    runBtn.disabled = false;
  }
}

runBtn.addEventListener('click', runQuery);
queryEl.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    runQuery();
  }
});

init();
