"""
Mini SIA Operator BAAK / Dosen — Demo Platform Visual (Python Tkinter GUI)
Mata Kuliah : Pemrograman Berbasis Platform (Web, Mobile, dan Visual)
Disusun oleh: Adin Nugraha (Asisten Dosen - Semester 7 — UMC)

Wujud Output Platform Visual:
- Aplikasi jendela Desktop PC ala Operator BAAK / Dosen Kampus (UMC)
- Input / Edit Nilai KHS (otomatis hitung Grade A-E, Bobot & IPK Kumulatif!)
- Tambah Mata Kuliah KRS & 1-Klik ACC KRS Mahasiswa
- Sinkronisasi Real-Time ke SIA Web (https://pbp.adinnugraha.site) & SIA Mobile (Flutter)
- Failover otomatis: Cloud Hostinger -> Server Lokal (localhost:3000) -> JSON Lokal
- Export Transkrip Nilai KHS langsung ke file Excel (.csv)

Cara menjalankan:
  python app_visual.py
"""

import csv
import datetime
import json
import os
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
import urllib.request

CLOUD_BASE = "https://pbp.adinnugraha.site/api"
LOCAL_BASE = "http://localhost:3000/api"
LOCAL_DATA_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "shared_data", "sia_data.json")
)


def grade_from_score(score):
    s = max(0, min(100, int(score)))
    if s >= 85:
        return "A", 4.0
    if s >= 80:
        return "A-", 3.7
    if s >= 75:
        return "B+", 3.3
    if s >= 70:
        return "B", 3.0
    if s >= 65:
        return "C+", 2.7
    if s >= 60:
        return "C", 2.3
    if s >= 50:
        return "D", 1.0
    return "E", 0.0


def compute_summary(mk_list):
    total_sks = sum(int(m.get("sks", 0)) for m in mk_list)
    total_mutu = sum(int(m.get("sks", 0)) * float(m.get("bobot", 0)) for m in mk_list)
    ipk = round(total_mutu / total_sks, 2) if total_sks > 0 else 0.0
    acc = sum(1 for m in mk_list if m.get("status_krs") == "Disetujui")
    return {"total_mk": len(mk_list), "total_sks": total_sks, "disetujui": acc, "ipk": ipk}


class SiaRepository:
    def __init__(self):
        self.mode = "MEMERIKSA"

    def _req(self, url, method="GET", payload=None):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
        headers = {
            "Content-Type": "application/json",
            "User-Agent": "SIA-UMC-Desktop-Tkinter/1.0",
        }
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _call(self, endpoint, method="GET", payload=None):
        for label, base in [
            ("ONLINE CLOUD (pbp.adinnugraha.site)", CLOUD_BASE),
            ("ONLINE LOKAL (localhost:3000)", LOCAL_BASE),
        ]:
            try:
                res = self._req(f"{base}{endpoint}", method, payload)
                self.mode = label
                return res
            except Exception:
                continue
        raise ConnectionError("Server SIA tidak terjangkau")

    def _read_local(self):
        if not os.path.exists(LOCAL_DATA_PATH):
            return {"mahasiswa": {}, "mata_kuliah": [], "pengumuman": []}
        with open(LOCAL_DATA_PATH, "r", encoding="utf-8") as f:
            return json.load(f)

    def _write_local(self, data):
        os.makedirs(os.path.dirname(LOCAL_DATA_PATH), exist_ok=True)
        with open(LOCAL_DATA_PATH, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)

    def get_sia(self):
        try:
            return self._call("/sia", "GET")
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
            d = self._read_local()
            d["ringkasan"] = compute_summary(d.get("mata_kuliah", []))
            return d

    def create_mk(self, payload):
        try:
            self._call("/krs", "POST", payload)
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
            d = self._read_local()
            mk_list = d.setdefault("mata_kuliah", [])
            next_id = max([m.get("id", 0) for m in mk_list], default=0) + 1
            huruf, bobot = grade_from_score(payload.get("nilai_angka", 85))
            payload.update({"id": next_id, "nilai_huruf": huruf, "bobot": bobot})
            mk_list.append(payload)
            self._write_local(d)

    def update_mk(self, mk_id, payload):
        try:
            self._call(f"/krs/{mk_id}", "PUT", payload)
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
            d = self._read_local()
            for m in d.get("mata_kuliah", []):
                if m.get("id") == mk_id:
                    m.update(payload)
                    huruf, bobot = grade_from_score(m.get("nilai_angka", 85))
                    m["nilai_huruf"] = huruf
                    m["bobot"] = bobot
                    break
            self._write_local(d)

    def delete_mk(self, mk_id):
        try:
            self._call(f"/krs/{mk_id}", "DELETE")
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
            d = self._read_local()
            d["mata_kuliah"] = [m for m in d.get("mata_kuliah", []) if m.get("id") != mk_id]
            self._write_local(d)


class SiaDesktopApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("Mini SIA Operator BAAK UMC — Demo Platform Visual (Python Tkinter)")
        self.geometry("1160x700")
        self.minsize(980, 620)
        self.configure(bg="#FEF2F2")

        self.repo = SiaRepository()
        self.sia = {}
        self.selected_id = None

        self._setup_styles()
        self._build_ui()
        self.refresh_data()

    def _setup_styles(self):
        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("Treeview", rowheight=28, font=("Segoe UI", 9), background="#FFFFFF", fieldbackground="#FFFFFF")
        style.configure("Treeview.Heading", font=("Segoe UI", 9, "bold"), background="#991B1B", foreground="#FFFFFF")
        style.map("Treeview", background=[("selected", "#FEE2E2")], foreground=[("selected", "#450A0A")])

    def _build_ui(self):
        # Header ala UMC
        header = tk.Frame(self, bg="#7F1D1D", height=74, padx=20)
        header.pack(fill="x")
        header.pack_propagate(False)
        tk.Frame(self, bg="#F59E0B", height=3).pack(fill="x")

        title_wrap = tk.Frame(header, bg="#7F1D1D")
        title_wrap.pack(side="left", pady=12)
        tk.Label(
            title_wrap,
            text="SIA Operator BAAK / Dosen UMC — Platform Visual (Desktop)",
            font=("Segoe UI", 14, "bold"),
            fg="#FFFFFF",
            bg="#7F1D1D",
        ).pack(anchor="w")
        self.lbl_mhs = tk.Label(
            title_wrap,
            text="Mahasiswa: Adin Nugraha (230511007) — S1 Teknik Informatika UMC",
            font=("Segoe UI", 8.5),
            fg="#FECACA",
            bg="#7F1D1D",
        )
        self.lbl_mhs.pack(anchor="w")

        self.lbl_mode = tk.Label(
            header,
            text="Mode: Memeriksa...",
            font=("Segoe UI", 8.5, "bold"),
            fg="#0F172A",
            bg="#38BDF8",
            padx=12,
            pady=4,
        )
        self.lbl_mode.pack(side="right", pady=20)

        # KPI Cards
        kpi_frame = tk.Frame(self, bg="#FEF2F2", padx=20, pady=12)
        kpi_frame.pack(fill="x")
        self.kpi_vars = {
            "ipk": tk.StringVar(value="0.00"),
            "mk": tk.StringVar(value="0"),
            "sks": tk.StringVar(value="0"),
            "acc": tk.StringVar(value="0/0"),
        }
        for label, key, color in [
            ("IPK Kumulatif (Otomatis)", "ipk", "#B91C1C"),
            ("Mata Kuliah Diambil", "mk", "#991B1B"),
            ("Total SKS Semester", "sks", "#DC2626"),
            ("KRS Disetujui (ACC)", "acc", "#16A34A"),
        ]:
            card = tk.Frame(kpi_frame, bg="#FFFFFF", highlightbackground="#CBD5E1", highlightthickness=1)
            card.pack(side="left", expand=True, fill="x", padx=5)
            tk.Frame(card, bg=color, height=4).pack(fill="x")
            tk.Label(card, text=label, bg="#FFFFFF", fg="#64748B", font=("Segoe UI", 8, "bold")).pack(anchor="w", padx=12, pady=(8, 0))
            tk.Label(card, textvariable=self.kpi_vars[key], bg="#FFFFFF", fg="#0F172A", font=("Segoe UI", 18, "bold")).pack(anchor="w", padx=12, pady=(0, 8))

        # Main Paned Area
        main = tk.Frame(self, bg="#FEF2F2", padx=20, pady=4)
        main.pack(fill="both", expand=True)

        # Left Form Operator BAAK/Dosen
        form = tk.Frame(main, bg="#FFFFFF", width=340, highlightbackground="#CBD5E1", highlightthickness=1, padx=16, pady=14)
        form.pack(side="left", fill="y", padx=(0, 14))
        form.pack_propagate(False)

        tk.Label(form, text="Panel Input Nilai & ACC KRS", font=("Segoe UI", 11, "bold"), bg="#FFFFFF", fg="#991B1B").pack(anchor="w", pady=(0, 8))

        self.v_kode = tk.StringVar()
        self.v_nama = tk.StringVar()
        self.v_sks = tk.StringVar(value="3")
        self.v_dosen = tk.StringVar()
        self.v_jadwal = tk.StringVar()
        self.v_status = tk.StringVar(value="Disetujui")
        self.v_nilai = tk.StringVar(value="85")

        self._field(form, "Kode Mata Kuliah:", ttk.Entry(form, textvariable=self.v_kode))
        self._field(form, "Nama Mata Kuliah:", ttk.Entry(form, textvariable=self.v_nama))
        self._field(form, "Jumlah SKS:", ttk.Combobox(form, textvariable=self.v_sks, values=["2", "3", "4"], state="readonly"))
        self._field(form, "Dosen Pengampu:", ttk.Entry(form, textvariable=self.v_dosen))
        self._field(form, "Jadwal & Ruang:", ttk.Entry(form, textvariable=self.v_jadwal))
        self._field(form, "Status Validasi KRS:", ttk.Combobox(form, textvariable=self.v_status, values=["Disetujui", "Menunggu ACC", "Ditolak"], state="readonly"))
        self._field(form, "Input Nilai Angka (0–100):", ttk.Entry(form, textvariable=self.v_nilai))

        r1 = tk.Frame(form, bg="#FFFFFF")
        r1.pack(fill="x", pady=(10, 6))
        tk.Button(r1, text="Simpan / Input Nilai", bg="#B91C1C", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", pady=7, command=self.save_mk).pack(side="left", expand=True, fill="x", padx=(0, 4))
        tk.Button(r1, text="Reset", bg="#E2E8F0", fg="#0F172A", font=("Segoe UI", 9), relief="flat", pady=7, command=self.clear_form).pack(side="right", padx=(4, 0))

        r2 = tk.Frame(form, bg="#FFFFFF")
        r2.pack(fill="x", pady=(0, 6))
        tk.Button(r2, text="1-Klik ACC KRS", bg="#16A34A", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", pady=6, command=self.quick_acc).pack(side="left", expand=True, fill="x", padx=(0, 4))
        tk.Button(r2, text="Hapus MK", bg="#FEE2E2", fg="#B91C1C", font=("Segoe UI", 9, "bold"), relief="flat", pady=6, command=self.delete_selected).pack(side="right", expand=True, fill="x", padx=(4, 0))

        tk.Button(form, text="Export Transkrip KHS (Excel CSV)", bg="#7F1D1D", fg="#FBBF24", font=("Segoe UI", 9, "bold"), relief="flat", pady=7, command=self.export_csv).pack(fill="x", pady=(4, 0))

        # Right Table Panel
        right = tk.Frame(main, bg="#FFFFFF", highlightbackground="#CBD5E1", highlightthickness=1, padx=14, pady=12)
        right.pack(side="right", fill="both", expand=True)

        toolbar = tk.Frame(right, bg="#FFFFFF")
        toolbar.pack(fill="x", pady=(0, 10))
        tk.Label(toolbar, text="Daftar KRS & KHS Mahasiswa (Klik Baris untuk Edit Nilai / ACC)", font=("Segoe UI", 10.5, "bold"), bg="#FFFFFF", fg="#0F172A").pack(side="left")
        tk.Button(toolbar, text="Sinkronkan Server", bg="#F59E0B", fg="#0F172A", font=("Segoe UI", 8.5, "bold"), relief="flat", padx=12, pady=5, command=self.refresh_data).pack(side="right")

        cols = ("id", "kode", "nama", "sks", "status", "nilai", "grade", "bobot")
        self.tree = ttk.Treeview(right, columns=cols, show="headings", selectmode="browse")
        for cid, txt, w in [
            ("id", "ID", 38),
            ("kode", "Kode", 72),
            ("nama", "Mata Kuliah", 265),
            ("sks", "SKS", 45),
            ("status", "Status KRS", 98),
            ("nilai", "Nilai", 52),
            ("grade", "Grade", 55),
            ("bobot", "Bobot", 55),
        ]:
            self.tree.heading(cid, text=txt)
            self.tree.column(cid, width=w, anchor="w" if cid == "nama" else "center")

        sb = ttk.Scrollbar(right, orient="vertical", command=self.tree.yview)
        self.tree.configure(yscrollcommand=sb.set)
        self.tree.pack(side="left", fill="both", expand=True)
        sb.pack(side="right", fill="y")
        self.tree.bind("<<TreeviewSelect>>", self.on_select)

        self.status_var = tk.StringVar(value="Siap — Perubahan nilai di sini langsung sinkron ke Web https://pbp.adinnugraha.site & SIA Mobile!")
        tk.Label(self, textvariable=self.status_var, bg="#E2E8F0", fg="#334155", anchor="w", padx=20, pady=5, font=("Segoe UI", 8.5)).pack(fill="x", side="bottom")

    def _field(self, parent, label, widget):
        tk.Label(parent, text=label, bg="#FFFFFF", fg="#334155", font=("Segoe UI", 8.5, "bold")).pack(anchor="w", pady=(3, 1))
        widget.pack(fill="x", pady=(0, 3))

    def refresh_data(self):
        self.sia = self.repo.get_sia()
        mhs = self.sia.get("mahasiswa", {})
        ring = self.sia.get("ringkasan", {})
        mk_list = self.sia.get("mata_kuliah", [])

        self.lbl_mhs.config(
            text=f"Mahasiswa: {mhs.get('nama', 'Adin Nugraha')} ({mhs.get('nim', '230511007')}) — {mhs.get('prodi', 'S1 Teknik Informatika')} UMC"
        )
        self.lbl_mode.config(
            text=f"Mode: {self.repo.mode}",
            bg="#4ADE80" if "ONLINE" in self.repo.mode else "#FCD34D",
        )
        self.kpi_vars["ipk"].set(f"{float(ring.get('ipk', 0)):.2f}")
        self.kpi_vars["mk"].set(str(ring.get("total_mk", len(mk_list))))
        self.kpi_vars["sks"].set(str(ring.get("total_sks", 0)))
        self.kpi_vars["acc"].set(f"{ring.get('disetujui', 0)} / {ring.get('total_mk', len(mk_list))}")

        for r in self.tree.get_children():
            self.tree.delete(r)
        for mk in mk_list:
            self.tree.insert(
                "",
                "end",
                values=(
                    mk.get("id"),
                    mk.get("kode"),
                    mk.get("nama"),
                    mk.get("sks"),
                    mk.get("status_krs"),
                    mk.get("nilai_angka"),
                    mk.get("nilai_huruf"),
                    f"{float(mk.get('bobot', 0)):.1f}",
                ),
            )
        self.status_var.set(f"Data SIA sinkron ({len(mk_list)} mata kuliah, IPK {float(ring.get('ipk', 0)):.2f}) — {self.repo.mode}")

    def on_select(self, _e):
        sel = self.tree.selection()
        if not sel:
            return
        mk_id = int(self.tree.item(sel[0], "values")[0])
        mk = next((m for m in self.sia.get("mata_kuliah", []) if m.get("id") == mk_id), None)
        if not mk:
            return
        self.selected_id = mk_id
        self.v_kode.set(mk.get("kode", ""))
        self.v_nama.set(mk.get("nama", ""))
        self.v_sks.set(str(mk.get("sks", 3)))
        self.v_dosen.set(mk.get("dosen", ""))
        self.v_jadwal.set(mk.get("jadwal", ""))
        self.v_status.set(mk.get("status_krs", "Disetujui"))
        self.v_nilai.set(str(mk.get("nilai_angka", 85)))

    def clear_form(self):
        self.selected_id = None
        self.v_kode.set("")
        self.v_nama.set("")
        self.v_sks.set("3")
        self.v_dosen.set("")
        self.v_jadwal.set("")
        self.v_status.set("Disetujui")
        self.v_nilai.set("85")
        self.tree.selection_remove(self.tree.selection())

    def save_mk(self):
        kode = self.v_kode.get().strip().upper()
        nama = self.v_nama.get().strip()
        if not kode or not nama:
            messagebox.showwarning("Validasi", "Kode dan Nama Mata Kuliah wajib diisi!")
            return
        try:
            nilai = int(self.v_nilai.get().strip())
        except ValueError:
            messagebox.showwarning("Validasi", "Nilai Angka harus berupa angka 0–100!")
            return
        payload = {
            "kode": kode,
            "nama": nama,
            "sks": int(self.v_sks.get() or 3),
            "dosen": self.v_dosen.get().strip() or "Dosen Pengampu UMC",
            "jadwal": self.v_jadwal.get().strip() or "Senin, 09:00 • Lab TI",
            "status_krs": self.v_status.get(),
            "nilai_angka": max(0, min(100, nilai)),
        }
        if self.selected_id is not None:
            self.repo.update_mk(self.selected_id, payload)
            self.status_var.set(f"Mata kuliah {kode} diperbarui (Nilai {nilai}). Refresh Web/Mobile untuk melihat hasil!")
        else:
            self.repo.create_mk(payload)
            self.status_var.set(f"Mata kuliah {kode} ditambahkan ke SIA.")
        self.clear_form()
        self.refresh_data()

    def quick_acc(self):
        if self.selected_id is None:
            messagebox.showinfo("Info", "Pilih mata kuliah di tabel terlebih dahulu.")
            return
        self.repo.update_mk(self.selected_id, {"status_krs": "Disetujui", "disetujui_oleh": "Operator BAAK (Desktop)"})
        self.refresh_data()
        messagebox.showinfo("KRS Disetujui", "Status KRS berhasil di-ACC! Mahasiswa langsung melihat status 'Disetujui' di Web & Mobile.")

    def delete_selected(self):
        if self.selected_id is None:
            messagebox.showinfo("Info", "Pilih mata kuliah di tabel terlebih dahulu.")
            return
        if messagebox.askyesno("Konfirmasi", f"Hapus mata kuliah ID #{self.selected_id} dari SIA?"):
            self.repo.delete_mk(self.selected_id)
            self.clear_form()
            self.refresh_data()

    def export_csv(self):
        mk_list = self.sia.get("mata_kuliah", [])
        if not mk_list:
            return
        path = filedialog.asksaveasfilename(
            defaultextension=".csv",
            filetypes=[("CSV Excel", "*.csv")],
            initialfile=f"Transkrip_KHS_UMC_{datetime.date.today().isoformat()}.csv",
        )
        if not path:
            return
        with open(path, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["Kode", "Mata Kuliah", "SKS", "Dosen", "Status KRS", "Nilai Angka", "Grade", "Bobot", "Mutu"])
            for m in mk_list:
                w.writerow([
                    m.get("kode"), m.get("nama"), m.get("sks"), m.get("dosen"),
                    m.get("status_krs"), m.get("nilai_angka"), m.get("nilai_huruf"),
                    m.get("bobot"), round(int(m.get("sks", 0)) * float(m.get("bobot", 0)), 1),
                ])
        messagebox.showinfo("Export Berhasil", f"Transkrip KHS berhasil diekspor ke:\n{path}")


if __name__ == "__main__":
    app = SiaDesktopApp()
    app.mainloop()
