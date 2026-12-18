const APPS = [
  {
    id: 'ai-brief', name: 'AI Brief Studio', category: 'AI & Otomasi', icon: '✦', accent: '#8d9dff', type: 'brief',
    description: 'Ubah catatan rapat menjadi ringkasan dan daftar tindak lanjut.',
    hint: 'Edit catatan rapat, lalu buat brief. Baris dengan penanda seperti "Tindak lanjut:" masuk ke daftar aksi.',
    example: 'Tim operasi meninjau proses persetujuan yang masih tersebar di beberapa kanal.\nPrioritas minggu ini adalah memusatkan permintaan dan menyiapkan dashboard SLA.\nTindak lanjut: Nadia menyusun alur persetujuan pada Selasa.\nTindak lanjut: Raka menyiapkan contoh data untuk dashboard.',
    live: ['Situs Ariondigital1 AI', 'https://ariondigital-ai.ariondigital1.workers.dev/beranda']
  },
  {
    id: 'automation-flow', name: 'Automation Flow', category: 'AI & Otomasi', icon: '⤳', accent: '#74eed1', type: 'flow',
    description: 'Simulasikan alur masuk permintaan, penyaringan, persetujuan, dan routing.',
    hint: 'Pilih sumber, tujuan, dan keputusan persetujuan untuk melihat bagaimana satu permintaan diproses.'
  },
  {
    id: 'superhrga-workforce', name: 'SuperHRGA Workforce', category: 'Operasi & HRGA', icon: '▦', accent: '#70cbff', type: 'records',
    description: 'Pantau penempatan tenaga kerja, lokasi, dan persetujuan jadwal.',
    hint: 'Tambahkan satu penempatan, cari lokasi, atau majukan status persetujuannya.',
    fields: ['Nama penempatan', 'Lokasi dan shift'], unit: 'penempatan', button: 'Tambah penempatan',
    statuses: ['Diajukan', 'Ditinjau', 'Dikonfirmasi'],
    records: [
      ['Operator gudang', 'Jakarta · Shift pagi', 2], ['Tim maintenance', 'Batam · Shift malam', 1],
      ['Pengawas fasilitas', 'Jakarta · Shift siang', 0], ['Koordinator logistik', 'Batam · Shift pagi', 2],
      ['Pemeriksa stok', 'Jakarta · Shift pagi', 1]
    ],
    live: ['Situs SuperHRGA', 'https://super-hrga-v1-2-0-complete-developm.vercel.app/']
  },
  {
    id: 'payroll-studio', name: 'Payroll Studio', category: 'Operasi & HRGA', icon: '◫', accent: '#ffd483', type: 'payroll',
    description: 'Hitung contoh payroll dari gaji pokok, tambahan, dan potongan fleksibel.',
    hint: 'Masukkan angka contoh dalam rupiah. Nilai bersih dihitung dari gaji pokok ditambah tunjangan dan lembur, lalu dikurangi potongan yang Anda isi.'
  },
  {
    id: 'talent-pipeline', name: 'Talent Pipeline', category: 'Operasi & HRGA', icon: '◇', accent: '#d5a2ff', type: 'records',
    description: 'Lacak kandidat dari penyaringan awal hingga tahap penawaran.',
    hint: 'Tambahkan pelamar fiktif, filter per tahap, dan majukan kandidat melalui pipeline.',
    fields: ['Nama kandidat fiktif', 'Posisi dilamar'], unit: 'kandidat', button: 'Tambah kandidat',
    statuses: ['Screening', 'Wawancara', 'Penawaran'],
    records: [
      ['Nadia Pratama', 'Data Analyst', 1], ['Raka Mahendra', 'HRIS Specialist', 2],
      ['Tania Putri', 'IT Support', 0], ['Farhan Akbar', 'People Operations', 0], ['Mira Adisti', 'Payroll Analyst', 1]
    ]
  },
  {
    id: 'it-service-desk', name: 'IT Service Desk', category: 'IT & Tata Kelola', icon: '⌘', accent: '#70e5ff', type: 'records',
    description: 'Kelola tiket dukungan IT dan pantau progres penyelesaiannya.',
    hint: 'Buat tiket contoh, cari berdasarkan kategori, lalu ubah status sampai terselesaikan.',
    fields: ['Judul tiket', 'Kategori atau unit'], unit: 'tiket', button: 'Buat tiket',
    statuses: ['Baru', 'Dikerjakan', 'Selesai'],
    records: [
      ['Akses dashboard operasional', 'Akun · HR', 1], ['Sinkronisasi data absensi', 'Integrasi · Operasional', 0],
      ['Pengaturan laptop staf baru', 'Perangkat · IT', 2], ['Pemulihan akses portal internal', 'Akun · Keuangan', 2],
      ['Instalasi printer ruang rapat', 'Perangkat · GA', 1]
    ]
  },
  {
    id: 'asset-procurement', name: 'Asset & Procurement', category: 'IT & Tata Kelola', icon: '▣', accent: '#ffa786', type: 'records',
    description: 'Lacak permintaan aset dan proses pengadaan lintas tim.',
    hint: 'Tambahkan permintaan barang atau jasa, lalu pantau hingga diterima.',
    fields: ['Barang atau jasa', 'Divisi dan jumlah'], unit: 'permintaan', button: 'Tambah permintaan',
    statuses: ['Diminta', 'Dipesan', 'Diterima'],
    records: [
      ['Laptop operasional', 'IT · 4 unit', 1], ['Printer multifungsi', 'GA · 2 unit', 0],
      ['Lisensi kolaborasi', 'IT · 15 kursi', 2], ['Perangkat jaringan kantor', 'Operasi · 3 unit', 1],
      ['Perawatan ruang kerja', 'GA · 1 paket jasa', 2]
    ]
  },
  {
    id: 'license-tracker', name: 'Corporate License Tracker', category: 'IT & Tata Kelola', icon: '▤', accent: '#b9e98c', type: 'records',
    description: 'Kelompokkan dokumen korporasi dan pantau tahapan peninjauan.',
    hint: 'Tambahkan dokumen contoh dan ubah statusnya. Tahapan ini adalah contoh alur internal.',
    fields: ['Nama dokumen contoh', 'Unit pengelola atau tenggat'], unit: 'dokumen', button: 'Tambah dokumen',
    statuses: ['Dikumpulkan', 'Dalam review', 'Terverifikasi'],
    records: [
      ['Arsip perubahan perusahaan', 'Sekretariat · 20 Jan', 1], ['Dokumen usaha lokasi A', 'Operasional · 24 Jan', 0],
      ['Data pembaruan vendor', 'Procurement · 15 Jan', 2], ['Paket administrasi lokasi B', 'GA · 30 Jan', 0],
      ['Arsip dokumen pendukung', 'Sekretariat · 17 Jan', 2]
    ]
  },
  {
    id: 'maritime-crew', name: 'Maritime Crew Planner', category: 'Operasi & HRGA', icon: '≋', accent: '#73d8f3', type: 'records',
    description: 'Kelola kesiapan kru dan penugasan untuk rute contoh.',
    hint: 'Tambahkan kru fiktif dan gunakan tahapan untuk memantau kesiapan dokumen serta penugasan.',
    fields: ['Kru atau posisi', 'Kapal atau rute contoh'], unit: 'kru', button: 'Tambah kru',
    statuses: ['Cek dokumen', 'Siap ditempatkan', 'Ditempatkan'],
    records: [
      ['Deck officer', 'MV Contoh 01 · Batam', 1], ['Chief engineer', 'MV Contoh 02 · Jakarta', 0],
      ['Radio operator', 'MV Contoh 01 · Batam', 2], ['Kru catering', 'MV Contoh 03 · Surabaya', 0],
      ['Safety officer', 'MV Contoh 02 · Jakarta', 2]
    ]
  },
  {
    id: 'partnership-crm', name: 'Partnership CRM', category: 'Bisnis', icon: '◎', accent: '#f8a5d2', type: 'records',
    description: 'Kelola prospek mitra dari perkenalan hingga pembahasan proposal.',
    hint: 'Masukkan prospek fiktif, cari berdasarkan bidang kolaborasi, dan majukan tahap komunikasi.',
    fields: ['Nama mitra fiktif', 'Bidang kolaborasi'], unit: 'prospek', button: 'Tambah prospek',
    statuses: ['Prospek', 'Diskusi', 'Proposal'],
    records: [
      ['Studio Delta', 'Integrasi aplikasi', 1], ['Nusa Workforce', 'Operasi tenaga kerja', 2],
      ['Orbit Advisory', 'Konsultasi korporasi', 0], ['Samudra Teknologi', 'Otomasi operasional', 1],
      ['Mitra Arunika', 'Pengembangan bisnis', 0]
    ]
  }
];

if (typeof module !== 'undefined') module.exports = APPS;
