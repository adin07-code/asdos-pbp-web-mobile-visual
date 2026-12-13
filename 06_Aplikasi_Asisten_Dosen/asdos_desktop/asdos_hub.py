"""
AsdosHub PBP Desktop — Aplikasi Operasional Asisten Dosen (Python Tkinter)
Mata Kuliah : Pemrograman Berbasis Platform (Web, Mobile, dan Visual)
Penyusun    : Adin Nugraha (Semester 7 — adin.nugraha31@gmail.com)

Fitur Utama:
1. Manajemen Data Mahasiswa & Presensi 14 Pertemuan
2. Kalkulator Rubrik Penilaian Otomatis (40% Fungsionalitas, 25% Kode, 20% UI/UX, 15% Demo/Git)
3. Pencatatan Berita Acara & Kendala Teknis Praktikum
4. Sinkronisasi Cloud Live (https://pbp.adinnugraha.site/asdos/api.php) + Fallback JSON Lokal
5. 1-Klik Generate Laporan Resmi Word (.docx) Ukuran A4 (210 x 297 mm) & Export CSV (Excel)

Cara menjalankan:
  python asdos_hub.py
"""

import csv
import datetime
import json
import os
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
import urllib.request

CLOUD_API = "https://pbp.adinnugraha.site/asdos/api.php"
LOCAL_DB = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "shared_data", "asdos_db.json")
)


def calc_final(nilai):
    vals = [
        float(nilai.get("web", 0)),
        float(nilai.get("mobile", 0)),
        float(nilai.get("visual", 0)),
        float(nilai.get("proyek", 0)),
    ]
    return round(sum(vals) / 4.0, 1)


def get_grade(score):
    if score >= 85:
        return "A"
    if score >= 80:
        return "A-"
    if score >= 75:
        return "B+"
    if score >= 70:
        return "B"
    if score >= 65:
        return "C+"
    if score >= 60:
        return "C"
    if score >= 50:
        return "D"
    return "E"


def calc_attendance(presensi):
    vals = list((presensi or {}).values())
    if not vals:
        return 0
    hadir = sum(1 for v in vals if v == "H")
    return round((hadir / len(vals)) * 100)


class AsdosRepository:
    def __init__(self):
        self.mode = "LOKAL"

    def load(self):
        try:
            req = urllib.request.Request(
                CLOUD_API, headers={"User-Agent": "AsdosHub-Desktop/1.0"}, method="GET"
            )
            with urllib.request.urlopen(req, timeout=4.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                if isinstance(data, dict) and "students" in data:
                    self.mode = "ONLINE CLOUD (pbp.adinnugraha.site/asdos)"
                    self._write_local(data)
                    return data
        except Exception:
            pass
        self.mode = "OFFLINE (JSON Lokal)"
        return self._read_local()

    def save(self, data):
        self._write_local(data)
        try:
            payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
            req = urllib.request.Request(
                CLOUD_API,
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "User-Agent": "AsdosHub-Desktop/1.0",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=4.0) as resp:
                if resp.status == 200:
                    self.mode = "ONLINE CLOUD (pbp.adinnugraha.site/asdos)"
                    return True
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
        return False

    def _read_local(self):
        if not os.path.exists(LOCAL_DB):
            return {"meta": {}, "students": [], "logs": []}
        with open(LOCAL_DB, "r", encoding="utf-8") as f:
            return json.load(f)

    def _write_local(self, data):
        os.makedirs(os.path.dirname(LOCAL_DB), exist_ok=True)
        with open(LOCAL_DB, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)


def generate_a4_docx_report(data, output_path):
    """Menghasilkan file laporan Word (.docx) ukuran resmi A4 (210 x 297 mm) siap kirim ke dosen."""
    from docx import Document
    from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml import OxmlElement, parse_xml
    from docx.oxml.ns import nsdecls, qn
    from docx.shared import Cm, Mm, Pt, RGBColor

    doc = Document()
    for s in doc.sections:
        s.page_width = Mm(210)
        s.page_height = Mm(297)
        s.top_margin = Cm(2.5)
        s.bottom_margin = Cm(2.5)
        s.left_margin = Cm(2.8)
        s.right_margin = Cm(2.5)

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10.5)

    def style_cell(cell, text, bold=False, bg=None, fg=RGBColor(15, 23, 42), center=False, width_cm=None):
        if width_cm:
            cell.width = Cm(width_cm)
        if bg:
            cell._tc.get_or_add_tcPr().append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="{bg}"/>'))
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if center else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(str(text))
        r.bold = bold
        r.font.name = "Calibri"
        r.font.size = Pt(9.2)
        r.font.color.rgb = fg

    def border_table(tbl):
        tbl._tbl.tblPr.append(
            parse_xml(
                f'<w:tblBorders {nsdecls("w")}>'
                '<w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
                '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
                '<w:left w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
                '<w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
                '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
                '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
                "</w:tblBorders>"
            )
        )

    # Title Banner
    banner = doc.add_table(rows=1, cols=1)
    banner.alignment = WD_TABLE_ALIGNMENT.CENTER
    banner.autofit = False
    style_cell(
        banner.rows[0].cells[0],
        "LAPORAN PELAKSANAAN ASISTENSI PRAKTIKUM (AUTO-GENERATED)\nPEMROGRAMAN BERBASIS PLATFORM (WEB, MOBILE & VISUAL)",
        bold=True,
        bg="991B1B",
        fg=RGBColor(255, 255, 255),
        center=True,
        width_cm=15.7,
    )
    doc.add_paragraph()

    students = data.get("students", [])
    logs = data.get("logs", [])
    total = len(students)
    avg_att = round(sum(calc_attendance(s.get("presensi")) for s in students) / total) if total else 0
    avg_score = round(sum(calc_final(s.get("nilai", {})) for s in students) / total, 1) if total else 0.0
    at_risk = sum(1 for s in students if calc_final(s.get("nilai", {})) < 70)

    # Summary Table
    p_info = doc.add_paragraph()
    p_info.add_run(
        f"Asisten Dosen: Adin Nugraha (Semester 7 — adin.nugraha31@gmail.com)\n"
        f"Tanggal Laporan: {datetime.date.today().strftime('%d %B %Y')}   |   "
        f"Total Mahasiswa: {total}   |   Rata-rata Hadir: {avg_att}%   |   "
        f"Rata-rata Nilai: {avg_score}   |   Perlu Bimbingan (<70): {at_risk} Mhs"
    ).font.size = Pt(9.8)

    # Section 1: Grades Table
    h1 = doc.add_paragraph()
    r1 = h1.add_run("1. Rekapitulasi Presensi & Nilai Praktikum Mahasiswa")
    r1.bold = True
    r1.font.size = Pt(11.5)
    r1.font.color.rgb = RGBColor(153, 27, 27)

    headers = ["No", "NIM", "Nama Mahasiswa", "Kelas", "Hadir", "Web", "Mob.", "Vis.", "Proy.", "Akhir", "Grade"]
    widths = [0.8, 2.0, 3.8, 1.4, 1.2, 1.0, 1.0, 1.0, 1.1, 1.2, 1.2]
    tbl = doc.add_table(rows=1 + len(students), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    border_table(tbl)
    tbl.rows[0]._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))

    for i, h in enumerate(headers):
        style_cell(tbl.rows[0].cells[i], h, bold=True, bg="0F172A", fg=RGBColor(255, 255, 255), center=(i != 2), width_cm=widths[i])

    for idx, s in enumerate(students, start=1):
        row = tbl.rows[idx]
        row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        bg = "F8FAFC" if idx % 2 == 0 else "FFFFFF"
        n = s.get("nilai", {})
        fin = calc_final(n)
        vals = [
            idx,
            s.get("nim", ""),
            s.get("nama", ""),
            s.get("kelas", ""),
            f"{calc_attendance(s.get('presensi'))}%",
            n.get("web", 0),
            n.get("mobile", 0),
            n.get("visual", 0),
            n.get("proyek", 0),
            fin,
            get_grade(fin),
        ]
        for ci, v in enumerate(vals):
            style_cell(row.cells[ci], v, bold=(ci in (9, 10)), bg=bg, center=(ci != 2), width_cm=widths[ci])

    doc.add_paragraph()

    # Section 2: Logs Table
    h2 = doc.add_paragraph()
    r2 = h2.add_run("2. Berita Acara & Kendala Teknis Praktikum")
    r2.bold = True
    r2.font.size = Pt(11.5)
    r2.font.color.rgb = RGBColor(153, 27, 27)

    lheaders = ["Pert.", "Tanggal", "Platform", "Materi & Kehadiran", "Kendala & Tindak Lanjut"]
    lwidths = [1.1, 2.0, 1.8, 4.8, 6.0]
    ltbl = doc.add_table(rows=1 + len(logs), cols=len(lheaders))
    ltbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    ltbl.autofit = False
    border_table(ltbl)
    ltbl.rows[0]._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))

    for i, h in enumerate(lheaders):
        style_cell(ltbl.rows[0].cells[i], h, bold=True, bg="0F172A", fg=RGBColor(255, 255, 255), center=(i < 3), width_cm=lwidths[i])

    for idx, l in enumerate(sorted(logs, key=lambda x: x.get("pertemuan", 0)), start=1):
        row = ltbl.rows[idx]
        row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        bg = "F8FAFC" if idx % 2 == 0 else "FFFFFF"
        vals = [
            f"P-{l.get('pertemuan', '')}",
            l.get("tanggal", ""),
            l.get("platform", ""),
            f"{l.get('materi', '')} (Hadir: {l.get('hadir', '-')})",
            f"Kendala: {l.get('kendala', '-')}\nSolusi: {l.get('tindak_lanjut', '-')}",
        ]
        for ci, v in enumerate(vals):
            style_cell(row.cells[ci], v, bg=bg, center=(ci < 3), width_cm=lwidths[ci])

    doc.add_paragraph()

    # Signatures
    sig = doc.add_table(rows=1, cols=2)
    sig.alignment = WD_TABLE_ALIGNMENT.CENTER
    sig.autofit = False
    sig.rows[0]._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
    style_cell(
        sig.rows[0].cells[0],
        "Mengetahui,\nDosen Pengampu Mata Kuliah\n\n\n\n_____________________________\n[Nama Lengkap & Gelar Dosen]",
        center=True,
        width_cm=7.85,
    )
    style_cell(
        sig.rows[0].cells[1],
        "Dilaporkan oleh,\nAsisten Dosen Mata Kuliah\n\n\n\n_____________________________\nAdin Nugraha (Sem. 7)",
        center=True,
        width_cm=7.85,
    )

    doc.save(output_path)


class AsdosHubApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("AsdosHub PBP Desktop — Portal Operasional Asisten Dosen")
        self.geometry("1160x720")
        self.minsize(1000, 640)
        self.configure(bg="#FEF2F2")

        self.repo = AsdosRepository()
        self.data = self.repo.load()

        self._setup_style()
        self._build_ui()
        self.refresh_all()

    def _setup_style(self):
        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("Treeview", rowheight=26, font=("Segoe UI", 9))
        style.configure("Treeview.Heading", font=("Segoe UI", 9, "bold"), background="#991B1B", foreground="#FFFFFF")
        style.configure("TNotebook.Tab", padding=[14, 8], font=("Segoe UI", 9, "bold"))

    def _build_ui(self):
        header = tk.Frame(self, bg="#7F1D1D", height=68, padx=20)
        header.pack(fill="x")
        header.pack_propagate(False)
        tk.Frame(self, bg="#F59E0B", height=3).pack(fill="x")

        tk.Label(
            header,
            text="AsdosHub PBP UMC — Aplikasi Operasional Asisten Dosen (Adin Nugraha)",
            font=("Segoe UI", 14, "bold"),
            fg="#FFFFFF",
            bg="#7F1D1D",
        ).pack(side="left", pady=16)

        self.lbl_mode = tk.Label(
            header,
            text=f"Mode: {self.repo.mode}",
            font=("Segoe UI", 8.5, "bold"),
            bg="#4ADE80" if "ONLINE" in self.repo.mode else "#FCD34D",
            fg="#0F172A",
            padx=10,
            pady=4,
        )
        self.lbl_mode.pack(side="right", pady=18)

        # Quick action strip
        bar = tk.Frame(self, bg="#E2E8F0", padx=20, pady=8)
        bar.pack(fill="x")
        self.summary_var = tk.StringVar(value="Memuat statistik...")
        tk.Label(bar, textvariable=self.summary_var, bg="#E2E8F0", fg="#0F172A", font=("Segoe UI", 9, "bold")).pack(side="left")

        tk.Button(bar, text="Generate Laporan Word A4 (.docx)", bg="#B91C1C", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", padx=12, pady=5, command=self.export_docx).pack(side="right", padx=(6, 0))
        tk.Button(bar, text="Export Excel (.csv)", bg="#15803D", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", padx=12, pady=5, command=self.export_csv).pack(side="right", padx=(6, 0))
        tk.Button(bar, text="Sinkronkan Cloud", bg="#7F1D1D", fg="#FBBF24", font=("Segoe UI", 9, "bold"), relief="flat", padx=12, pady=5, command=self.sync_from_cloud).pack(side="right")

        nb = ttk.Notebook(self)
        nb.pack(fill="both", expand=True, padx=16, pady=12)

        self.tab_stu = tk.Frame(nb, bg="#F8FAFC")
        self.tab_rub = tk.Frame(nb, bg="#F8FAFC")
        self.tab_log = tk.Frame(nb, bg="#F8FAFC")

        nb.add(self.tab_stu, text="Mahasiswa & Presensi")
        nb.add(self.tab_rub, text="Kalkulator Rubrik (40/25/20/15)")
        nb.add(self.tab_log, text="Berita Acara & Kendala")

        self._build_students_tab()
        self._build_rubric_tab()
        self._build_logs_tab()

    def _build_students_tab(self):
        left = tk.Frame(self.tab_stu, bg="#FFFFFF", width=310, padx=14, pady=14, highlightbackground="#CBD5E1", highlightthickness=1)
        left.pack(side="left", fill="y", padx=(0, 12), pady=8)
        left.pack_propagate(False)

        tk.Label(left, text="Tambah Mahasiswa Baru", font=("Segoe UI", 10.5, "bold"), bg="#FFFFFF").pack(anchor="w", pady=(0, 8))
        self.v_nim = tk.StringVar()
        self.v_nama = tk.StringVar()
        self.v_kelas = tk.StringVar(value="Kelas A")
        self.v_gh = tk.StringVar()
        self.v_cat = tk.StringVar()

        for lbl, var in [("NIM:", self.v_nim), ("Nama Lengkap:", self.v_nama), ("GitHub Username:", self.v_gh), ("Catatan Bimbingan:", self.v_cat)]:
            tk.Label(left, text=lbl, bg="#FFFFFF", font=("Segoe UI", 8.5, "bold")).pack(anchor="w", pady=(4, 1))
            ttk.Entry(left, textvariable=var).pack(fill="x", pady=(0, 4))

        tk.Label(left, text="Kelas:", bg="#FFFFFF", font=("Segoe UI", 8.5, "bold")).pack(anchor="w", pady=(4, 1))
        ttk.Combobox(left, textvariable=self.v_kelas, values=["Kelas A", "Kelas B", "Kelas C"], state="readonly").pack(fill="x", pady=(0, 10))

        tk.Button(left, text="Tambah Mahasiswa", bg="#B91C1C", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", pady=7, command=self.add_student).pack(fill="x", pady=(0, 6))
        tk.Button(left, text="Hapus Terpilih", bg="#FEE2E2", fg="#B91C1C", font=("Segoe UI", 9, "bold"), relief="flat", pady=6, command=self.delete_student).pack(fill="x")

        # Quick attendance updater
        tk.Frame(left, height=1, bg="#E2E8F0").pack(fill="x", pady=14)
        tk.Label(left, text="Update Presensi Cepat", font=("Segoe UI", 10, "bold"), bg="#FFFFFF").pack(anchor="w", pady=(0, 6))
        self.v_pert = tk.StringVar(value="6")
        self.v_att = tk.StringVar(value="H")
        ttk.Combobox(left, textvariable=self.v_pert, values=[str(i) for i in range(1, 15)], state="readonly").pack(fill="x", pady=(0, 4))
        ttk.Combobox(left, textvariable=self.v_att, values=["H", "I", "S", "A"], state="readonly").pack(fill="x", pady=(0, 8))
        tk.Button(left, text="Set Status Mahasiswa Terpilih", bg="#0D9488", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", pady=6, command=self.update_attendance).pack(fill="x")

        right = tk.Frame(self.tab_stu, bg="#FFFFFF", padx=12, pady=12, highlightbackground="#CBD5E1", highlightthickness=1)
        right.pack(side="right", fill="both", expand=True, pady=8)

        cols = ("nim", "nama", "kelas", "hadir", "web", "mobile", "visual", "proyek", "akhir", "grade")
        self.stu_tree = ttk.Treeview(right, columns=cols, show="headings")
        for cid, txt, w in [
            ("nim", "NIM", 90), ("nama", "Nama Mahasiswa", 180), ("kelas", "Kelas", 68),
            ("hadir", "Hadir", 60), ("web", "Web", 50), ("mobile", "Mob", 50),
            ("visual", "Vis", 50), ("proyek", "Proy", 50), ("akhir", "Akhir", 58), ("grade", "Grade", 55),
        ]:
            self.stu_tree.heading(cid, text=txt)
            self.stu_tree.column(cid, width=w, anchor="w" if cid == "nama" else "center")
        self.stu_tree.pack(fill="both", expand=True)

    def _build_rubric_tab(self):
        box = tk.Frame(self.tab_rub, bg="#FFFFFF", padx=22, pady=18, highlightbackground="#CBD5E1", highlightthickness=1)
        box.pack(fill="both", expand=True, pady=8)

        tk.Label(box, text="Kalkulator Rubrik Penilaian Praktikum (40% / 25% / 20% / 15%)", font=("Segoe UI", 12, "bold"), bg="#FFFFFF", fg="#991B1B").pack(anchor="w", pady=(0, 12))

        top_sel = tk.Frame(box, bg="#FFFFFF")
        top_sel.pack(fill="x", pady=(0, 14))
        tk.Label(top_sel, text="Mahasiswa:", bg="#FFFFFF", font=("Segoe UI", 9, "bold")).pack(side="left")
        self.v_rub_stu = tk.StringVar()
        self.cb_rub_stu = ttk.Combobox(top_sel, textvariable=self.v_rub_stu, state="readonly", width=36)
        self.cb_rub_stu.pack(side="left", padx=(6, 18))

        tk.Label(top_sel, text="Komponen Target:", bg="#FFFFFF", font=("Segoe UI", 9, "bold")).pack(side="left")
        self.v_rub_target = tk.StringVar(value="web")
        ttk.Combobox(top_sel, textvariable=self.v_rub_target, values=["web", "mobile", "visual", "proyek"], state="readonly", width=14).pack(side="left", padx=6)

        self.v_func = tk.StringVar(value="85")
        self.v_code = tk.StringVar(value="82")
        self.v_ui = tk.StringVar(value="80")
        self.v_doc = tk.StringVar(value="85")

        for lbl, var in [
            ("Fungsionalitas & Kesesuaian Fitur (40%)", self.v_func),
            ("Struktur Kode & Arsitektur Platform (25%)", self.v_code),
            ("Antarmuka UI/UX & Penanganan Error (20%)", self.v_ui),
            ("Dokumentasi, Git & Pemahaman Demo (15%)", self.v_doc),
        ]:
            row = tk.Frame(box, bg="#FFFFFF")
            row.pack(fill="x", pady=6)
            tk.Label(row, text=lbl, bg="#FFFFFF", font=("Segoe UI", 9.5, "bold"), width=42, anchor="w").pack(side="left")
            ent = ttk.Entry(row, textvariable=var, width=12, font=("Segoe UI", 10, "bold"))
            ent.pack(side="left", padx=10)
            tk.Label(row, text="(0 – 100)", bg="#FFFFFF", fg="#64748B", font=("Segoe UI", 8.5)).pack(side="left")
            var.trace_add("write", lambda *_a: self.update_rubric_score())

        self.v_rub_result = tk.StringVar(value="Skor Rubrik: 83.0")
        tk.Label(box, textvariable=self.v_rub_result, font=("Segoe UI", 16, "bold"), fg="#991B1B", bg="#FEF2F2", padx=16, pady=10).pack(anchor="w", pady=16)

        tk.Button(box, text="Terapkan & Simpan Nilai ke Mahasiswa", bg="#B91C1C", fg="#FFFFFF", font=("Segoe UI", 10, "bold"), relief="flat", padx=18, pady=9, command=self.apply_rubric).pack(anchor="w")

    def _build_logs_tab(self):
        left = tk.Frame(self.tab_log, bg="#FFFFFF", width=330, padx=14, pady=14, highlightbackground="#CBD5E1", highlightthickness=1)
        left.pack(side="left", fill="y", padx=(0, 12), pady=8)
        left.pack_propagate(False)

        tk.Label(left, text="Tambah Berita Acara Praktikum", font=("Segoe UI", 10.5, "bold"), bg="#FFFFFF").pack(anchor="w", pady=(0, 8))
        self.vl_pert = tk.StringVar(value="7")
        self.vl_tgl = tk.StringVar(value=datetime.date.today().isoformat())
        self.vl_plat = tk.StringVar(value="Mobile")
        self.vl_hadir = tk.StringVar(value="6/6")
        self.vl_mat = tk.StringVar()
        self.vl_ken = tk.StringVar()
        self.vl_sol = tk.StringVar()

        for lbl, var in [
            ("Pertemuan Ke-:", self.vl_pert),
            ("Tanggal (YYYY-MM-DD):", self.vl_tgl),
            ("Kehadiran (mis. 6/6):", self.vl_hadir),
            ("Materi Praktikum:", self.vl_mat),
            ("Kendala Dominan:", self.vl_ken),
            ("Tindak Lanjut Asdos:", self.vl_sol),
        ]:
            tk.Label(left, text=lbl, bg="#FFFFFF", font=("Segoe UI", 8.5, "bold")).pack(anchor="w", pady=(3, 1))
            ttk.Entry(left, textvariable=var).pack(fill="x", pady=(0, 3))

        tk.Label(left, text="Platform:", bg="#FFFFFF", font=("Segoe UI", 8.5, "bold")).pack(anchor="w", pady=(3, 1))
        ttk.Combobox(left, textvariable=self.vl_plat, values=["Web", "Mobile", "Visual", "Integrasi"], state="readonly").pack(fill="x", pady=(0, 10))
        tk.Button(left, text="Simpan Berita Acara", bg="#B91C1C", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", pady=7, command=self.add_log).pack(fill="x")

        right = tk.Frame(self.tab_log, bg="#FFFFFF", padx=12, pady=12, highlightbackground="#CBD5E1", highlightthickness=1)
        right.pack(side="right", fill="both", expand=True, pady=8)

        cols = ("pert", "tgl", "plat", "hadir", "materi", "kendala")
        self.log_tree = ttk.Treeview(right, columns=cols, show="headings")
        for cid, txt, w in [
            ("pert", "Pert.", 55), ("tgl", "Tanggal", 88), ("plat", "Platform", 72),
            ("hadir", "Hadir", 60), ("materi", "Materi Praktikum", 210), ("kendala", "Kendala & Tindak Lanjut", 240),
        ]:
            self.log_tree.heading(cid, text=txt)
            self.log_tree.column(cid, width=w, anchor="center" if cid in ("pert", "tgl", "plat", "hadir") else "w")
        self.log_tree.pack(fill="both", expand=True)

    def update_rubric_score(self):
        def num(var):
            try:
                return max(0.0, min(100.0, float(var.get().strip() or 0)))
            except ValueError:
                return 0.0
        score = round(
            num(self.v_func) * 0.40
            + num(self.v_code) * 0.25
            + num(self.v_ui) * 0.20
            + num(self.v_doc) * 0.15,
            1,
        )
        self.v_rub_result.set(f"Skor Rubrik Terhitung: {score}  (Grade: {get_grade(score)})")
        return score

    def refresh_all(self):
        students = self.data.get("students", [])
        logs = self.data.get("logs", [])
        total = len(students)
        avg_att = round(sum(calc_attendance(s.get("presensi")) for s in students) / total) if total else 0
        avg_score = round(sum(calc_final(s.get("nilai", {})) for s in students) / total, 1) if total else 0.0
        at_risk = sum(1 for s in students if calc_final(s.get("nilai", {})) < 70)

        self.summary_var.set(
            f"Mahasiswa: {total}   |   Rata-rata Hadir: {avg_att}%   |   Rata-rata Nilai: {avg_score}   |   Perlu Bimbingan (<70): {at_risk}   |   Log Pertemuan: {len(logs)}/14"
        )
        self.lbl_mode.config(
            text=f"Mode: {self.repo.mode}",
            bg="#4ADE80" if "ONLINE" in self.repo.mode else "#FCD34D",
        )

        for r in self.stu_tree.get_children():
            self.stu_tree.delete(r)
        for s in students:
            n = s.get("nilai", {})
            fin = calc_final(n)
            self.stu_tree.insert(
                "",
                "end",
                iid=str(s["id"]),
                values=(
                    s.get("nim"), s.get("nama"), s.get("kelas"),
                    f"{calc_attendance(s.get('presensi'))}%",
                    n.get("web", 0), n.get("mobile", 0), n.get("visual", 0), n.get("proyek", 0),
                    fin, get_grade(fin),
                ),
            )

        stu_labels = [f"{s['id']} | {s['nim']} - {s['nama']}" for s in students]
        self.cb_rub_stu["values"] = stu_labels
        if stu_labels and not self.v_rub_stu.get():
            self.v_rub_stu.set(stu_labels[0])

        for r in self.log_tree.get_children():
            self.log_tree.delete(r)
        for l in sorted(logs, key=lambda x: x.get("pertemuan", 0)):
            self.log_tree.insert(
                "",
                "end",
                values=(
                    f"P-{l.get('pertemuan')}", l.get("tanggal"), l.get("platform"),
                    l.get("hadir"), l.get("materi"), f"{l.get('kendala')} -> {l.get('tindak_lanjut')}",
                ),
            )

    def sync_from_cloud(self):
        self.data = self.repo.load()
        self.refresh_all()
        messagebox.showinfo("Sinkronisasi", f"Data berhasil dimuat ({self.repo.mode}).")

    def add_student(self):
        nim = self.v_nim.get().strip()
        nama = self.v_nama.get().strip()
        if not nim or not nama:
            messagebox.showwarning("Validasi", "NIM dan Nama wajib diisi!")
            return
        students = self.data.setdefault("students", [])
        next_id = max([s.get("id", 0) for s in students], default=0) + 1
        students.append({
            "id": next_id,
            "nim": nim,
            "nama": nama,
            "kelas": self.v_kelas.get(),
            "github": self.v_gh.get().strip(),
            "presensi": {"1": "H"},
            "nilai": {"web": 80, "mobile": 80, "visual": 80, "proyek": 80},
            "catatan": self.v_cat.get().strip(),
        })
        self.repo.save(self.data)
        self.v_nim.set("")
        self.v_nama.set("")
        self.v_gh.set("")
        self.v_cat.set("")
        self.refresh_all()

    def delete_student(self):
        sel = self.stu_tree.selection()
        if not sel:
            return
        sid = int(sel[0])
        if messagebox.askyesno("Konfirmasi", "Hapus mahasiswa terpilih?"):
            self.data["students"] = [s for s in self.data["students"] if s["id"] != sid]
            self.repo.save(self.data)
            self.refresh_all()

    def update_attendance(self):
        sel = self.stu_tree.selection()
        if not sel:
            messagebox.showinfo("Info", "Pilih mahasiswa di tabel terlebih dahulu.")
            return
        sid = int(sel[0])
        for s in self.data["students"]:
            if s["id"] == sid:
                s.setdefault("presensi", {})[self.v_pert.get()] = self.v_att.get()
                break
        self.repo.save(self.data)
        self.refresh_all()

    def apply_rubric(self):
        choice = self.v_rub_stu.get()
        if not choice:
            return
        sid = int(choice.split("|")[0].strip())
        score = round(self.update_rubric_score())
        target = self.v_rub_target.get()
        for s in self.data["students"]:
            if s["id"] == sid:
                s.setdefault("nilai", {})[target] = score
                self.repo.save(self.data)
                self.refresh_all()
                messagebox.showinfo("Berhasil", f"Nilai {target.upper()} untuk {s['nama']} disimpan: {score}")
                return

    def add_log(self):
        materi = self.vl_mat.get().strip()
        if not materi:
            messagebox.showwarning("Validasi", "Materi praktikum wajib diisi!")
            return
        logs = self.data.setdefault("logs", [])
        next_id = max([l.get("id", 0) for l in logs], default=0) + 1
        logs.append({
            "id": next_id,
            "pertemuan": int(self.vl_pert.get() or 1),
            "tanggal": self.vl_tgl.get().strip(),
            "platform": self.vl_plat.get(),
            "hadir": self.vl_hadir.get().strip(),
            "materi": materi,
            "kendala": self.vl_ken.get().strip(),
            "tindak_lanjut": self.vl_sol.get().strip(),
        })
        self.repo.save(self.data)
        self.vl_mat.set("")
        self.vl_ken.set("")
        self.vl_sol.set("")
        self.refresh_all()

    def export_csv(self):
        path = filedialog.asksaveasfilename(
            defaultextension=".csv",
            filetypes=[("CSV Excel", "*.csv")],
            initialfile=f"Rekap_Asdos_PBP_{datetime.date.today().isoformat()}.csv",
        )
        if not path:
            return
        with open(path, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["NIM", "Nama", "Kelas", "Kehadiran(%)", "Web", "Mobile", "Visual", "Proyek", "Akhir", "Grade", "Catatan"])
            for s in self.data.get("students", []):
                n = s.get("nilai", {})
                fin = calc_final(n)
                w.writerow([s.get("nim"), s.get("nama"), s.get("kelas"), calc_attendance(s.get("presensi")), n.get("web"), n.get("mobile"), n.get("visual"), n.get("proyek"), fin, get_grade(fin), s.get("catatan")])
        messagebox.showinfo("Export CSV", f"Rekap berhasil disimpan ke:\n{path}")

    def export_docx(self):
        path = filedialog.asksaveasfilename(
            defaultextension=".docx",
            filetypes=[("Word Document (A4)", "*.docx")],
            initialfile=f"Laporan_Otomatis_Asdos_PBP_{datetime.date.today().isoformat()}.docx",
        )
        if not path:
            return
        generate_a4_docx_report(self.data, path)
        messagebox.showinfo("Laporan A4 Siap!", f"Laporan Word A4 resmi berhasil dibuat di:\n{path}")


if __name__ == "__main__":
    app = AsdosHubApp()
    app.mainloop()
