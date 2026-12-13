"""
CampusTask Desktop — Demo Platform Visual (Python Tkinter GUI)
Mata Kuliah : Pemrograman Berbasis Platform (Web, Mobile, dan Visual)
Disusun oleh: Adin Nugraha (Asisten Dosen - Semester 7)

Fitur:
- Antarmuka Desktop GUI modern dengan ttk (Treeview, Form Validasi, Filter, Statistik)
- Sinkronisasi REST API langsung ke backend Web (http://localhost:3000/api/tasks)
- Fallback otomatis ke file lokal (../shared_data/tasks.json) jika server sedang mati
- Export laporan daftar tugas praktikum ke file CSV

Cara menjalankan:
  python app_visual.py
"""

import csv
import datetime
import json
import os
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
import urllib.error
import urllib.request

API_URL = "https://pbp.adinnugraha.site/api/tasks"
LOCAL_API_URL = "http://localhost:3000/api/tasks"
LOCAL_DATA_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "shared_data", "tasks.json")
)


class TaskRepository:
    """Abstraksi sumber data: mencoba Cloud Hostinger Live -> Localhost API -> Fallback JSON lokal."""

    def __init__(self):
        self.mode = "CLOUD"
        self.active_url = API_URL

    def _api_request(self, url, method="GET", payload=None):
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        headers = {
            "Content-Type": "application/json",
            "User-Agent": "CampusTask-Desktop-Tkinter/1.0",
        }
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _request_with_failover(self, suffix="", method="GET", payload=None):
        for label, base in [("ONLINE CLOUD (pbp.adinnugraha.site)", API_URL), ("ONLINE LOKAL (localhost:3000)", LOCAL_API_URL)]:
            try:
                res = self._api_request(f"{base}{suffix}", method, payload)
                self.mode = label
                self.active_url = base
                return res
            except Exception:
                continue
        raise ConnectionError("Cloud & Local API tidak terjangkau")

    def _read_local(self):
        if not os.path.exists(LOCAL_DATA_PATH):
            return []
        with open(LOCAL_DATA_PATH, "r", encoding="utf-8") as f:
            return json.load(f)

    def _write_local(self, tasks):
        os.makedirs(os.path.dirname(LOCAL_DATA_PATH), exist_ok=True)
        with open(LOCAL_DATA_PATH, "w", encoding="utf-8") as f:
            json.dump(tasks, f, indent=2, ensure_ascii=False)

    def get_all(self):
        try:
            res = self._request_with_failover("", "GET")
            return res.get("data", [])
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
            return self._read_local()

    def create(self, task_data):
        try:
            self._request_with_failover("", "POST", task_data)
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
            tasks = self._read_local()
            next_id = max([t.get("id", 0) for t in tasks], default=0) + 1
            task_data["id"] = next_id
            tasks.append(task_data)
            self._write_local(tasks)

    def update(self, task_id, task_data):
        try:
            self._request_with_failover(f"/{task_id}", "PUT", task_data)
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
            tasks = self._read_local()
            for t in tasks:
                if t.get("id") == task_id:
                    t.update(task_data)
                    break
            self._write_local(tasks)

    def delete(self, task_id):
        try:
            self._request_with_failover(f"/{task_id}", "DELETE")
        except Exception:
            self.mode = "OFFLINE (JSON Lokal)"
            tasks = [t for t in self._read_local() if t.get("id") != task_id]
            self._write_local(tasks)


class CampusTaskVisualApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("CampusTask Desktop — Demo Platform Visual (Python Tkinter)")
        self.geometry("1120x680")
        self.minsize(960, 600)
        self.configure(bg="#F1F5F9")

        self.repo = TaskRepository()
        self.tasks = []
        self.selected_id = None

        self._setup_styles()
        self._build_ui()
        self.refresh_data()

    def _setup_styles(self):
        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("Treeview", rowheight=28, font=("Segoe UI", 9), background="#FFFFFF", fieldbackground="#FFFFFF")
        style.configure("Treeview.Heading", font=("Segoe UI", 9, "bold"), background="#1E3A8A", foreground="#FFFFFF")
        style.map("Treeview", background=[("selected", "#DBEAFE")], foreground=[("selected", "#0F172A")])

    def _build_ui(self):
        # Header Banner
        header = tk.Frame(self, bg="#0F172A", height=72, padx=20, pady=12)
        header.pack(fill="x")
        header.pack_propagate(False)

        tk.Label(
            header,
            text="CampusTask — Platform Visual (Python Tkinter)",
            font=("Segoe UI", 15, "bold"),
            fg="#FFFFFF",
            bg="#0F172A",
        ).pack(side="left")

        self.lbl_mode = tk.Label(
            header,
            text="Mode: Memeriksa...",
            font=("Segoe UI", 9, "bold"),
            fg="#0F172A",
            bg="#38BDF8",
            padx=12,
            pady=4,
        )
        self.lbl_mode.pack(side="right")

        # KPI Bar
        kpi_frame = tk.Frame(self, bg="#F1F5F9", padx=20, pady=12)
        kpi_frame.pack(fill="x")
        self.kpi_vars = {
            "total": tk.StringVar(value="0"),
            "web": tk.StringVar(value="0"),
            "mobile": tk.StringVar(value="0"),
            "visual": tk.StringVar(value="0"),
            "done": tk.StringVar(value="0"),
        }
        kpi_defs = [
            ("Total Modul", "total", "#334155"),
            ("Web", "web", "#2563EB"),
            ("Mobile", "mobile", "#7C3AED"),
            ("Visual", "visual", "#0D9488"),
            ("Selesai", "done", "#16A34A"),
        ]
        for label, key, color in kpi_defs:
            card = tk.Frame(kpi_frame, bg="#FFFFFF", highlightbackground="#CBD5E1", highlightthickness=1)
            card.pack(side="left", expand=True, fill="x", padx=5)
            tk.Frame(card, bg=color, height=4).pack(fill="x")
            tk.Label(card, text=label, bg="#FFFFFF", fg="#64748B", font=("Segoe UI", 8, "bold")).pack(anchor="w", padx=12, pady=(8, 0))
            tk.Label(card, textvariable=self.kpi_vars[key], bg="#FFFFFF", fg="#0F172A", font=("Segoe UI", 18, "bold")).pack(anchor="w", padx=12, pady=(0, 8))

        # Main Paned Area
        main_frame = tk.Frame(self, bg="#F1F5F9", padx=20, pady=4)
        main_frame.pack(fill="both", expand=True)

        # Left Form Panel
        form_card = tk.Frame(main_frame, bg="#FFFFFF", width=330, highlightbackground="#CBD5E1", highlightthickness=1, padx=16, pady=14)
        form_card.pack(side="left", fill="y", padx=(0, 14))
        form_card.pack_propagate(False)

        tk.Label(form_card, text="Form Modul / Tugas Praktikum", font=("Segoe UI", 11, "bold"), bg="#FFFFFF", fg="#0F172A").pack(anchor="w", pady=(0, 10))

        self.var_judul = tk.StringVar()
        self.var_platform = tk.StringVar(value="Visual")
        self.var_prioritas = tk.StringVar(value="Sedang")
        self.var_status = tk.StringVar(value="Belum Mulai")
        self.var_deadline = tk.StringVar(value=datetime.date.today().isoformat())

        self._add_field(form_card, "Judul Tugas / Modul:", ttk.Entry(form_card, textvariable=self.var_judul))
        self._add_field(form_card, "Platform:", ttk.Combobox(form_card, textvariable=self.var_platform, values=["Web", "Mobile", "Visual"], state="readonly"))
        self._add_field(form_card, "Prioritas:", ttk.Combobox(form_card, textvariable=self.var_prioritas, values=["Tinggi", "Sedang", "Rendah"], state="readonly"))
        self._add_field(form_card, "Status:", ttk.Combobox(form_card, textvariable=self.var_status, values=["Belum Mulai", "Proses", "Selesai"], state="readonly"))
        self._add_field(form_card, "Tenggat (YYYY-MM-DD):", ttk.Entry(form_card, textvariable=self.var_deadline))

        tk.Label(form_card, text="Catatan Teknis:", bg="#FFFFFF", fg="#334155", font=("Segoe UI", 9, "bold")).pack(anchor="w", pady=(4, 2))
        self.txt_catatan = tk.Text(form_card, height=4, font=("Segoe UI", 9), relief="solid", bd=1)
        self.txt_catatan.pack(fill="x", pady=(0, 12))

        btn_row1 = tk.Frame(form_card, bg="#FFFFFF")
        btn_row1.pack(fill="x", pady=(0, 6))
        tk.Button(btn_row1, text="Simpan / Tambah", bg="#1D4ED8", fg="#FFFFFF", font=("Segoe UI", 9, "bold"), relief="flat", pady=7, command=self.save_task).pack(side="left", expand=True, fill="x", padx=(0, 4))
        tk.Button(btn_row1, text="Reset", bg="#E2E8F0", fg="#0F172A", font=("Segoe UI", 9), relief="flat", pady=7, command=self.clear_form).pack(side="right", padx=(4, 0))

        btn_row2 = tk.Frame(form_card, bg="#FFFFFF")
        btn_row2.pack(fill="x")
        tk.Button(btn_row2, text="Hapus Terpilih", bg="#FEE2E2", fg="#B91C1C", font=("Segoe UI", 9, "bold"), relief="flat", pady=6, command=self.delete_selected).pack(side="left", expand=True, fill="x", padx=(0, 4))
        tk.Button(btn_row2, text="Export CSV", bg="#DCFCE7", fg="#15803D", font=("Segoe UI", 9, "bold"), relief="flat", pady=6, command=self.export_csv).pack(side="right", expand=True, fill="x", padx=(4, 0))

        # Right Table Panel
        table_card = tk.Frame(main_frame, bg="#FFFFFF", highlightbackground="#CBD5E1", highlightthickness=1, padx=14, pady=12)
        table_card.pack(side="right", fill="both", expand=True)

        toolbar = tk.Frame(table_card, bg="#FFFFFF")
        toolbar.pack(fill="x", pady=(0, 10))
        tk.Label(toolbar, text="Daftar Tugas Lintas Platform", font=("Segoe UI", 11, "bold"), bg="#FFFFFF", fg="#0F172A").pack(side="left")

        tk.Button(toolbar, text="Sinkronkan Data", bg="#0F172A", fg="#FFFFFF", font=("Segoe UI", 8, "bold"), relief="flat", padx=12, pady=5, command=self.refresh_data).pack(side="right")

        self.var_filter = tk.StringVar(value="Semua")
        filter_cb = ttk.Combobox(toolbar, textvariable=self.var_filter, values=["Semua", "Web", "Mobile", "Visual"], state="readonly", width=12)
        filter_cb.pack(side="right", padx=10)
        filter_cb.bind("<<ComboboxSelected>>", lambda _e: self.render_table())
        tk.Label(toolbar, text="Filter:", bg="#FFFFFF", fg="#475569", font=("Segoe UI", 9)).pack(side="right")

        cols = ("id", "judul", "platform", "prioritas", "status", "deadline")
        self.tree = ttk.Treeview(table_card, columns=cols, show="headings", selectmode="browse")
        headers = [
            ("id", "ID", 45),
            ("judul", "Judul Modul / Tugas", 270),
            ("platform", "Platform", 80),
            ("prioritas", "Prioritas", 80),
            ("status", "Status", 95),
            ("deadline", "Tenggat", 95),
        ]
        for cid, text, width in headers:
            self.tree.heading(cid, text=text)
            self.tree.column(cid, width=width, anchor="center" if cid in ("id", "platform", "prioritas", "deadline") else "w")

        scrollbar = ttk.Scrollbar(table_card, orient="vertical", command=self.tree.yview)
        self.tree.configure(yscrollcommand=scrollbar.set)
        self.tree.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")
        self.tree.bind("<<TreeviewSelect>>", self.on_select)

        # Status Bar
        self.status_var = tk.StringVar(value="Siap — Disusun oleh Adin Nugraha (Asisten Dosen PBP)")
        tk.Label(self, textvariable=self.status_var, bg="#E2E8F0", fg="#334155", anchor="w", padx=20, pady=5, font=("Segoe UI", 8)).pack(fill="x", side="bottom")

    def _add_field(self, parent, label, widget):
        tk.Label(parent, text=label, bg="#FFFFFF", fg="#334155", font=("Segoe UI", 9, "bold")).pack(anchor="w", pady=(4, 2))
        widget.pack(fill="x", pady=(0, 4))

    def refresh_data(self):
        self.tasks = self.repo.get_all()
        self.lbl_mode.config(
            text=f"Mode: {self.repo.mode}",
            bg="#4ADE80" if "ONLINE" in self.repo.mode else "#FCD34D",
        )
        self._update_kpis()
        self.render_table()
        self.status_var.set(f"Data berhasil dimuat ({len(self.tasks)} item) — {self.repo.mode}")

    def _update_kpis(self):
        self.kpi_vars["total"].set(str(len(self.tasks)))
        self.kpi_vars["web"].set(str(sum(1 for t in self.tasks if t.get("platform") == "Web")))
        self.kpi_vars["mobile"].set(str(sum(1 for t in self.tasks if t.get("platform") == "Mobile")))
        self.kpi_vars["visual"].set(str(sum(1 for t in self.tasks if t.get("platform") == "Visual")))
        self.kpi_vars["done"].set(str(sum(1 for t in self.tasks if t.get("status") == "Selesai")))

    def render_table(self):
        for row in self.tree.get_children():
            self.tree.delete(row)
        flt = self.var_filter.get()
        for t in self.tasks:
            if flt != "Semua" and t.get("platform") != flt:
                continue
            self.tree.insert(
                "",
                "end",
                values=(
                    t.get("id"),
                    t.get("judul"),
                    t.get("platform"),
                    t.get("prioritas"),
                    t.get("status"),
                    t.get("deadline"),
                ),
            )

    def on_select(self, _event):
        sel = self.tree.selection()
        if not sel:
            return
        values = self.tree.item(sel[0], "values")
        task_id = int(values[0])
        task = next((t for t in self.tasks if t.get("id") == task_id), None)
        if not task:
            return
        self.selected_id = task_id
        self.var_judul.set(task.get("judul", ""))
        self.var_platform.set(task.get("platform", "Visual"))
        self.var_prioritas.set(task.get("prioritas", "Sedang"))
        self.var_status.set(task.get("status", "Belum Mulai"))
        self.var_deadline.set(task.get("deadline", ""))
        self.txt_catatan.delete("1.0", "end")
        self.txt_catatan.insert("1.0", task.get("catatan", ""))

    def clear_form(self):
        self.selected_id = None
        self.var_judul.set("")
        self.var_platform.set("Visual")
        self.var_prioritas.set("Sedang")
        self.var_status.set("Belum Mulai")
        self.var_deadline.set(datetime.date.today().isoformat())
        self.txt_catatan.delete("1.0", "end")
        self.tree.selection_remove(self.tree.selection())

    def save_task(self):
        judul = self.var_judul.get().strip()
        if not judul:
            messagebox.showwarning("Validasi", "Judul tugas wajib diisi!")
            return
        payload = {
            "judul": judul,
            "platform": self.var_platform.get(),
            "prioritas": self.var_prioritas.get(),
            "status": self.var_status.get(),
            "deadline": self.var_deadline.get().strip() or datetime.date.today().isoformat(),
            "catatan": self.txt_catatan.get("1.0", "end").strip(),
        }
        if self.selected_id is not None:
            self.repo.update(self.selected_id, payload)
            self.status_var.set(f"Tugas #{self.selected_id} berhasil diperbarui.")
        else:
            self.repo.create(payload)
            self.status_var.set("Tugas baru berhasil ditambahkan.")
        self.clear_form()
        self.refresh_data()

    def delete_selected(self):
        if self.selected_id is None:
            messagebox.showinfo("Info", "Pilih data pada tabel terlebih dahulu.")
            return
        if messagebox.askyesno("Konfirmasi", f"Hapus tugas #{self.selected_id}?"):
            self.repo.delete(self.selected_id)
            self.clear_form()
            self.refresh_data()

    def export_csv(self):
        if not self.tasks:
            messagebox.showinfo("Info", "Tidak ada data untuk diekspor.")
            return
        path = filedialog.asksaveasfilename(
            defaultextension=".csv",
            filetypes=[("CSV files", "*.csv")],
            initialfile="Laporan_Tugas_PBP.csv",
        )
        if not path:
            return
        with open(path, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(
                f, fieldnames=["id", "judul", "platform", "prioritas", "status", "deadline", "catatan"]
            )
            writer.writeheader()
            writer.writerows(self.tasks)
        messagebox.showinfo("Export Berhasil", f"Data berhasil diekspor ke:\n{path}")


if __name__ == "__main__":
    app = CampusTaskVisualApp()
    app.mainloop()
