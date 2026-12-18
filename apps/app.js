const root = document.getElementById('app');
const app = APPS.find(item => item.id === root.dataset.app);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderApp() {
  document.documentElement.style.setProperty('--accent', app.accent);
  const hero = element('header', undefined, 'app-hero');
  const icon = element('div', app.icon, 'app-icon');
  icon.setAttribute('aria-hidden', 'true');
  const intro = element('div');
  intro.append(element('p', app.category, 'app-category'), element('h1', app.name), element('p', app.description, 'app-description'));
  hero.append(icon, intro, element('span', 'Demo interaktif', 'demo-tag'));

  const content = element('div');
  const footer = element('footer', undefined, 'demo-footer');
  footer.append(element('span', 'Data contoh. Perubahan berlaku selama halaman ini terbuka.'));
  if (app.live) {
    const link = element('a', app.live[0] + ' ↗');
    link.href = app.live[1];
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    footer.append(link);
  }
  root.replaceChildren(hero, content, footer);
  const renderers = { records: renderRecords, brief: renderBrief, flow: renderFlow, payroll: renderPayroll };
  renderers[app.type](content);
}

function renderRecords(content) {
  const records = app.records.map(record => [...record]);
  content.innerHTML = `
    <div class="metrics" aria-label="Jumlah per tahap"></div>
    <div class="workspace">
      <section class="box">
        <h2>Daftar ${app.unit}</h2>
        <div class="toolbar">
          <label>Cari <input type="search" placeholder="Cari nama atau detail"></label>
          <label>Tahap <select><option value="">Semua tahap</option></select></label>
        </div>
        <ul class="entries"></ul>
        <p class="status" role="status"></p>
      </section>
      <section class="box">
        <h2>${app.button}</h2>
        <form>
          <label>${app.fields[0]} <input name="title" required maxlength="90"></label>
          <label>${app.fields[1]} <input name="detail" required maxlength="100"></label>
          <button class="primary" type="submit">Simpan ${app.unit}</button>
        </form>
        <p class="status">${app.hint}</p>
      </section>
    </div>`;

  const search = content.querySelector('input[type="search"]');
  const filter = content.querySelector('select');
  const entries = content.querySelector('.entries');
  const metrics = content.querySelector('.metrics');
  const feedback = content.querySelector('[role="status"]');
  app.statuses.forEach((stage, index) => filter.add(new Option(stage, index)));

  function draw() {
    metrics.replaceChildren(...app.statuses.map((stage, index) => {
      const count = records.filter(record => record[2] === index).length;
      const metric = element('div', undefined, 'metric');
      const meter = element('div', undefined, 'meter');
      const bar = element('span');
      bar.style.setProperty('--percent', `${count / records.length * 100}%`);
      meter.setAttribute('aria-hidden', 'true');
      meter.append(bar);
      metric.append(element('span', stage), element('strong', count), meter);
      return metric;
    }));

    const query = search.value.trim().toLocaleLowerCase('id');
    const visible = records.filter(([title, detail, stage]) =>
      (filter.value === '' || stage === Number(filter.value)) &&
      `${title} ${detail}`.toLocaleLowerCase('id').includes(query)
    );
    entries.replaceChildren();
    for (const record of visible) {
      const [title, detail, stage] = record;
      const row = element('li');
      const info = element('div');
      info.append(element('strong', title), element('span', detail));
      const actions = element('div', undefined, 'entry-status');
      const next = element('button', stage === app.statuses.length - 1 ? 'Buka lagi' : 'Majukan');
      next.type = 'button';
      next.setAttribute('aria-label', `${next.textContent} ${title}`);
      next.addEventListener('click', () => {
        record[2] = (stage + 1) % app.statuses.length;
        draw();
        feedback.textContent = `${title} → ${app.statuses[record[2]]}`;
        const replacement = [...entries.querySelectorAll('button')].find(button => button.getAttribute('aria-label').endsWith(` ${title}`));
        (replacement || filter).focus();
      });
      actions.append(element('span', app.statuses[stage], 'chip'), next);
      row.append(info, actions);
      entries.append(row);
    }
    if (!visible.length) entries.append(element('li', 'Tidak ada hasil untuk pencarian ini.'));
  }

  search.addEventListener('input', draw);
  filter.addEventListener('change', draw);
  content.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = [...new FormData(form).values()].map(value => value.trim());
    if (values.some(value => !value)) {
      feedback.textContent = 'Isi kedua kolom untuk menambah data.';
      return;
    }
    records.unshift([...values, 0]);
    form.reset();
    search.value = '';
    filter.value = '';
    draw();
    feedback.textContent = `${values[0]} ditambahkan.`;
  });
  draw();
}

function renderBrief(content) {
  content.innerHTML = `
    <div class="workspace equal">
      <section class="box">
        <h2>Catatan rapat</h2>
        <form>
          <label>Isi catatan <textarea required maxlength="2400" rows="6"></textarea></label>
          <button class="primary" type="submit">Buat brief</button>
        </form>
        <p class="status">${app.hint}</p>
      </section>
      <section class="box">
        <h2>Hasil brief</h2>
        <div class="result" role="status"></div>
        <p class="status">Ringkasan disusun dari teks yang Anda masukkan dengan aturan lokal.</p>
      </section>
    </div>`;
  const field = content.querySelector('textarea');
  const output = content.querySelector('.result');
  field.value = app.example;
  const actionPattern = /^(?:tindak lanjut|aksi|action|todo)\s*:\s*/i;

  function summarize() {
    const lines = field.value.split(/\n|(?<=[.!?])\s+/).map(line => line.trim()).filter(Boolean);
    const summary = lines.filter(line => !actionPattern.test(line)).slice(0, 3).join(' ');
    const actions = lines.filter(line => actionPattern.test(line)).map(line => line.replace(actionPattern, '')).filter(Boolean);
    output.replaceChildren(
      element('h3', 'Ringkasan'),
      element('p', summary || 'Masukkan satu atau dua kalimat yang merangkum pembahasan.'),
      element('h3', `Tindak lanjut · ${actions.length}`)
    );
    if (actions.length) {
      const list = element('ul');
      list.append(...actions.map(action => element('li', action)));
      output.append(list);
    } else {
      output.append(element('p', 'Tambahkan baris dengan awalan “Tindak lanjut:” untuk memasukkan aksi.'));
    }
  }

  content.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    summarize();
  });
  summarize();
}

function renderFlow(content) {
  content.innerHTML = `
    <div class="workspace equal">
      <section class="box">
        <h2>Konfigurasi simulasi</h2>
        <form>
          <label>Pemicu <select name="trigger"><option>Form masuk</option><option>Email masuk</option><option>Jadwal harian</option></select></label>
          <label>Tim tujuan <select name="team"><option>Operasional</option><option>HRGA</option><option>IT Support</option></select></label>
          <label>Keputusan review <select name="review"><option value="approve">Disetujui</option><option value="hold">Tahan untuk review</option><option value="reject">Ditolak</option></select></label>
          <button class="primary" type="submit">Jalankan simulasi</button>
        </form>
        <p class="status">${app.hint}</p>
      </section>
      <section class="box">
        <h2>Jejak eksekusi</h2>
        <ol class="steps" aria-label="Tahapan"><li>Pemicu</li><li>Validasi</li><li>Review</li><li>Routing</li></ol>
        <div class="result" role="status"></div>
        <p class="status">Simulasi berjalan di browser tanpa mengirim pesan atau memanggil layanan eksternal.</p>
      </section>
    </div>`;
  const form = content.querySelector('form');
  const output = content.querySelector('.result');
  let runs = 0;

  function run() {
    const values = new FormData(form);
    const states = {
      approve: ['Disetujui', `Permintaan diteruskan ke antrean ${values.get('team')} (simulasi).`],
      hold: ['Ditahan', 'Permintaan masuk ke antrean review manual (simulasi).'],
      reject: ['Ditolak', 'Alur berhenti setelah tahap review.']
    };
    const [status, result] = states[values.get('review')];
    const log = element('ol');
    log.append(...[`Pemicu “${values.get('trigger')}” diterima.`, 'Data contoh lolos validasi.', result].map(line => element('li', line)));
    output.replaceChildren(element('h3', `Eksekusi ${++runs} · ${status}`), log);
  }
  form.addEventListener('submit', event => { event.preventDefault(); run(); });
  run();
}

function renderPayroll(content) {
  content.innerHTML = `
    <div class="workspace equal">
      <section class="box">
        <h2>Komponen payroll</h2>
        <form>
          <label>Gaji pokok (Rp) <input name="base" type="number" min="0" max="999999999999" step="1" required value="8500000"></label>
          <label>Tunjangan (Rp) <input name="allowance" type="number" min="0" max="999999999999" step="1" required value="1200000"></label>
          <label>Lembur (Rp) <input name="overtime" type="number" min="0" max="999999999999" step="1" required value="640000"></label>
          <label>Potongan total (Rp) <input name="deductions" type="number" min="0" max="999999999999" step="1" required value="390000"></label>
          <button class="primary" type="submit">Hitung payroll contoh</button>
        </form>
      </section>
      <section class="box">
        <h2>Hasil simulasi</h2>
        <div class="result" role="status"></div>
        <p class="status">${app.hint}</p>
      </section>
    </div>`;
  const form = content.querySelector('form');
  const output = content.querySelector('.result');
  const currency = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

  function recalculate() {
    const values = new FormData(form);
    const gross = Number(values.get('base')) + Number(values.get('allowance')) + Number(values.get('overtime'));
    const deductions = Number(values.get('deductions'));
    const breakdown = element('dl', undefined, 'pay-breakdown');
    for (const [label, value] of [['Pendapatan bruto', gross], ['Potongan yang dimasukkan', deductions]]) {
      const row = element('div');
      row.append(element('dt', label), element('dd', currency.format(value)));
      breakdown.append(row);
    }
    output.replaceChildren(element('h3', 'Pendapatan bersih'), element('div', currency.format(gross - deductions), 'pay-net'), breakdown);
  }
  form.addEventListener('submit', event => { event.preventDefault(); recalculate(); });
  recalculate();
}

if (app) renderApp();
