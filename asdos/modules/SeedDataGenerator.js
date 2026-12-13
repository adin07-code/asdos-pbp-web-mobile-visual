/**
 * SeedDataGenerator.js
 * Generator deterministik berskala realistis:
 * - 3 Angkatan (2024, 2025, 2026) x 5 Kelas (A, B, C, D, E) = 15 Kelas
 * - 34–44 mahasiswa per kelas (~575 mahasiswa, berada di rentang 450–750)
 * - NIM prefix angkatan (24..., 25..., 26...), NIP 18 digit untuk Dosen, Password = Tanggal Lahir (DDMMYYYY)
 * - SWOT global mencakup 5 cakupan entitas
 */

import { DEFAULT_WEIGHTS } from './GradeCalculationHelper.js';

function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  'Aditya', 'Alya', 'Bagas', 'Bima', 'Citra', 'Daffa', 'Dewi', 'Dimas', 'Eka', 'Fajar',
  'Farhan', 'Fitri', 'Galih', 'Gita', 'Hana', 'Hendra', 'Ilham', 'Indah', 'Intan', 'Irfan',
  'Jihan', 'Kevin', 'Laila', 'Lutfi', 'Mahendra', 'Maya', 'Muhammad', 'Nabila', 'Nadia', 'Naufal',
  'Nisa', 'Putra', 'Putri', 'Rafi', 'Rahma', 'Raka', 'Rani', 'Rayhan', 'Reza', 'Rina',
  'Rizky', 'Salma', 'Salsabila', 'Satria', 'Siti', 'Syifa', 'Taufik', 'Tiara', 'Wahyu', 'Zahra',
];

const LAST_NAMES = [
  'Pratama', 'Rahmawati', 'Wijaya', 'Lestari', 'Saputra', 'Hidayah', 'Ramadhan', 'Nugraha', 'Kusuma', 'Permana',
  'Setiawan', 'Handayani', 'Fauzan', 'Maulana', 'Santoso', 'Puspita', 'Kurniawan', 'Oktaviani', 'Syahputra', 'Anggraini',
  'Mulyadi', 'Febrianti', 'Gunawan', 'Wulandari', 'Hakim', 'Safitri', 'Yusuf', 'Azzahra', 'Firmansyah', 'Utami',
  'Hidayat', 'Nuraini', 'Prasetyo', 'Sari', 'Alfarizi', 'Suryani', 'Hermawan', 'Amalia', 'Cahyadi', 'Maharani',
];

export const ANGKATAN_LIST = ['2024', '2025', '2026'];
export const KELAS_LIST = ['Kelas A', 'Kelas B', 'Kelas C', 'Kelas D', 'Kelas E'];

export function generateSeedDataset() {
  const rand = mulberry32(20261213);

  const dosen = [
    { id: 1, nip: '0404067905', nama: 'Dr. Sugiyanto, M.Kom.', prodi: 'S1 Teknik Informatika', bidang: 'Pemrograman Berbasis Platform (Web, Mobile & Visual)', tgl_lahir: '04061979', email: 'sugiyanto@umc.ac.id' },
    { id: 2, nip: '198709212016032002', nama: 'Siti Rahmawati, M.T.', prodi: 'S1 Teknik Informatika', bidang: 'Mobile Flutter & UI/UX', tgl_lahir: '21091987', email: 'siti.rahmawati@umc.ac.id' },
    { id: 3, nip: '198911032018011003', nama: 'Budi Santoso, M.Kom.', prodi: 'S1 Teknik Informatika', bidang: 'Pemrograman Visual & Desktop', tgl_lahir: '03111989', email: 'budi.santoso@umc.ac.id' },
    { id: 4, nip: '199004172019031004', nama: 'Dedi Kurniawan, M.Cs.', prodi: 'S1 Teknik Informatika', bidang: 'REST API & Database', tgl_lahir: '17041990', email: 'dedi.kurniawan@umc.ac.id' },
    { id: 5, nip: '199108292020022005', nama: 'Nadia Putri Lestari, M.Kom.', prodi: 'S1 Teknik Informatika', bidang: 'Software Engineering & Testing', tgl_lahir: '29081991', email: 'nadia.lestari@umc.ac.id' },
    { id: 6, nip: '199202142021041006', nama: 'Rizki Pratama, M.T.', prodi: 'S1 Teknik Informatika', bidang: 'Cross-Platform & DevOps', tgl_lahir: '14021992', email: 'rizki.pratama@umc.ac.id' },
  ];

  // 15 Kelas (3 Angkatan x 5 Kelas) dengan kapasitas 30–50 dan jumlah realistis 34–44 mahasiswa
  const classCounts = {
    '2024': [42, 38, 40, 36, 35],
    '2025': [44, 41, 39, 37, 36],
    '2026': [40, 38, 36, 35, 34],
  };

  const classes = [];
  const students = [];
  const accounts = [];
  let stuId = 1;
  let accId = 1;

  // 1. Akun Asdos / Operator (termasuk Sistem Demo — SEMUA BISA DIHAPUS di Admin Master!)
  const asdosSeeds = [
    { username: 'asdos.adin', nama: 'Adin Nugraha (Asdos)', prodi: 'S1 Teknik Informatika · NIM 230511143', tgl_lahir: '17082004', dibuat_oleh: 'Sistem (Demo)' },
    { username: 'admin.master', nama: 'Admin Master Lab TI UMC', prodi: 'Laboratorium Informatika', tgl_lahir: '01012000', dibuat_oleh: 'Sistem (Demo)' },
    { username: 'asdos.farah', nama: 'Farah Amalia (Asdos)', prodi: 'Asisten Praktikum Mobile', tgl_lahir: '22032004', dibuat_oleh: 'Admin Master' },
  ];
  for (const a of asdosSeeds) {
    accounts.push({
      id: accId++,
      username: a.username,
      password: a.tgl_lahir,
      tgl_lahir: a.tgl_lahir,
      role: 'asdos',
      nama: a.nama,
      prodi: a.prodi,
      angkatan: '',
      kelas: '',
      semester: 7,
      dibuat_oleh: a.dibuat_oleh,
    });
  }

  // 2. Akun Dosen (NIP sebagai username + Tanggal Lahir DDMMYYYY sebagai password)
  dosen.forEach((d, idx) => {
    accounts.push({
      id: accId++,
      username: d.nip,
      password: d.tgl_lahir,
      tgl_lahir: d.tgl_lahir,
      role: 'dosen',
      nama: d.nama,
      prodi: d.prodi,
      angkatan: '',
      kelas: '',
      semester: 0,
      dibuat_oleh: idx < 2 ? 'Sistem (Demo)' : 'Admin Master',
    });
  });

  // 3. Generate 15 Kelas & ~571 Mahasiswa (prefix NIM 24..., 25..., 26...)
  let clsIdx = 0;
  for (const angkatan of ANGKATAN_LIST) {
    const prefix = angkatan.slice(2); // "24", "25", "26"
    const sem = angkatan === '2024' ? 5 : angkatan === '2025' ? 3 : 1;
    const birthYear = angkatan === '2024' ? 2005 : angkatan === '2025' ? 2006 : 2007;

    KELAS_LIST.forEach((kelas, kIdx) => {
      const assignedDosen = dosen[clsIdx % dosen.length];
      const count = classCounts[angkatan][kIdx];
      const classId = `${angkatan}-${kelas.replace('Kelas ', '')}`;

      classes.push({
        id: classId,
        angkatan,
        kelas,
        kapasitasMin: 30,
        kapasitasMax: 50,
        dosenNip: assignedDosen.nip,
        dosenNama: assignedDosen.nama,
        jadwal: `${['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'][kIdx]}, ${['08:00', '10:00', '13:00', '15:00', '08:00'][clsIdx % 5]} • Lab TI ${(kIdx % 3) + 1}`,
      });

      for (let i = 1; i <= count; i++) {
        const nim = `${prefix}0511${kIdx + 1}${String(i).padStart(3, '0')}`;
        const fn = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)];
        const ln = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];
        const nama = `${fn} ${ln}`;
        const day = String(1 + Math.floor(rand() * 28)).padStart(2, '0');
        const month = String(1 + Math.floor(rand() * 12)).padStart(2, '0');
        const tglLahir = `${day}${month}${birthYear}`;

        // Distribusi nilai realistis lintas A, B, C, D, E
        const tierRoll = rand();
        let base;
        if (tierRoll < 0.28) base = 85 + rand() * 13;       // A
        else if (tierRoll < 0.66) base = 71 + rand() * 13;  // B
        else if (tierRoll < 0.86) base = 56 + rand() * 13;  // C
        else if (tierRoll < 0.95) base = 42 + rand() * 12;  // D
        else base = 24 + rand() * 14;                       // E

        const jitter = () => Math.max(0, Math.min(100, Math.round(base + (rand() - 0.5) * 14)));
        const rubric = {
          func: jitter(),
          code: jitter(),
          ui: jitter(),
          doc: jitter(),
        };

        const hadirPct = Math.max(50, Math.min(100, Math.round(68 + (base / 100) * 30 + (rand() - 0.5) * 10)));

        students.push({
          id: stuId++,
          nim,
          nama,
          angkatan,
          kelas,
          prodi: 'S1 Teknik Informatika',
          semester: sem,
          tgl_lahir: tglLahir,
          github: `${fn.toLowerCase()}${nim.slice(-3)}`,
          hadirPct,
          rubric,
          catatan: base < 55 ? 'Perlu pendampingan klinik kode & tugas perbaikan.' : base >= 85 ? 'Progres proyek lintas platform sangat baik.' : 'Mengikuti modul praktikum sesuai jadwal.',
        });

        accounts.push({
          id: accId++,
          username: nim,
          password: tglLahir,
          tgl_lahir: tglLahir,
          role: 'mahasiswa',
          nama,
          prodi: `S1 Teknik Informatika (${angkatan} · ${kelas})`,
          angkatan,
          kelas,
          semester: sem,
          dibuat_oleh: stuId <= 8 ? 'Sistem (Demo)' : 'Auto-Sync AsdosHub',
        });
      }
      clsIdx++;
    });
  }

  const swot = [
    { id: 1, quadrant: 'S', scope: 'Keseluruhan Sistem', title: 'Integrasi 3 Platform Real-Time', desc: 'Portal Web, Mobile responsif, dan Desktop Python memakai satu basis data SIA yang sinkron otomatis.', weight: 5, tag: 'Arsitektur PBP' },
    { id: 2, quadrant: 'S', scope: 'Data Mahasiswa & Nilai', title: 'Rubrik Penilaian Fleksibel & Transparan', desc: 'Bobot 4 komponen dapat disesuaikan real-time dengan konversi mutu baku A–E tanpa celah desimal.', weight: 5, tag: 'Penilaian 15 Kelas' },
    { id: 3, quadrant: 'S', scope: 'Angkatan & Kelas (2024–2026)', title: 'Kapasitas 15 Kelas Terstruktur', desc: 'Distribusi 30–50 mahasiswa per kelas merata di 3 angkatan dengan kode NIM otomatis (24/25/26).', weight: 4, tag: '3 Angkatan' },
    { id: 4, quadrant: 'W', scope: 'Data Mahasiswa & Nilai', title: 'Kesenjangan Kemampuan Dasar Angkatan Baru', desc: 'Sebagian mahasiswa angkatan 2026 masih kesulitan setup environment Git dan manajemen state.', weight: 4, tag: 'Angkatan 2026' },
    { id: 5, quadrant: 'W', scope: 'Data Dosen', title: 'Ketidakmerataan Beban Kelas di Jam Sibuk', desc: 'Beberapa dosen mengampu 3 kelas sekaligus sehingga validasi rubrik akhir perlu asistensi terjadwal.', weight: 3, tag: 'Beban Dosen' },
    { id: 6, quadrant: 'W', scope: 'Data Akun Admin Master', title: 'Kepatuhan Reset Password Default Tanggal Lahir', desc: 'Mahasiswa baru sering lupa format DDMMYYYY saat pertama kali login ke portal SIA.', weight: 3, tag: 'Autentikasi SIA' },
    { id: 7, quadrant: 'O', scope: 'Keseluruhan Sistem', title: 'Pelaporan A4 & Excel Siap Audit Prodi', desc: 'Ekspor CSV UTF-8 anti-notasi ilmiah dan cetak A4 memudahkan pelaporan langsung ke Kaprodi & Dosen.', weight: 5, tag: 'Pelaporan A4' },
    { id: 8, quadrant: 'O', scope: 'Angkatan & Kelas (2024–2026)', title: 'Program Klinik Kode Lintas Angkatan', desc: 'Mahasiswa berpredikat A dari angkatan 2024 dapat dilibatkan sebagai mentor sebaya kelas 2026.', weight: 4, tag: 'Peer Mentoring' },
    { id: 9, quadrant: 'O', scope: 'Data Dosen', title: 'Analitik Sebaran Nilai Real-Time', desc: 'Visualisasi grafik A–E membantu dosen mendeteksi kelas yang butuh remedial lebih awal.', weight: 4, tag: 'Analitik Visual' },
    { id: 10, quadrant: 'T', scope: 'Data Akun Admin Master', title: 'Risiko Salah Hapus Massal Akun Aktif', desc: 'Hak penuh penghapusan akun membutuhkan modal konfirmasi berlapis dan backup berkala.', weight: 4, tag: 'Keamanan Master' },
    { id: 11, quadrant: 'T', scope: 'Data Mahasiswa & Nilai', title: 'Plagiarisme Kode Proyek Akhir', desc: 'Jumlah >550 mahasiswa meningkatkan risiko kemiripan kode antar kelas jika tanpa audit Git commit.', weight: 5, tag: 'Integritas Akademik' },
    { id: 12, quadrant: 'T', scope: 'Keseluruhan Sistem', title: 'Lonjakan Akses Serentak Saat UTS/UAS', desc: 'Input nilai simultan di 15 kelas memerlukan penyimpanan ringan dan antarmuka responsif.', weight: 3, tag: 'Performa Server' },
  ];

  return {
    db: {
      version: 2,
      seeded: true,
      weights: { ...DEFAULT_WEIGHTS },
      classes,
      dosen,
      students,
      swot,
      logs: [],
      updatedAt: new Date().toISOString(),
    },
    accounts,
  };
}
