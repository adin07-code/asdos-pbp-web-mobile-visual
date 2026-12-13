"""
Auto-Sync Script: Proyek Asdos PBP -> Hostinger (pbp.adinnugraha.site) & Portofolio (adinnugraha.site)
Menjalankan sinkronisasi otomatis UTF-8, capture ulang thumbnail 960x540 terbaru,
bump cache-buster ?v=..., dan push ke kedua repository GitHub secara otomatis.

Cara pakai:
  python 05_Panduan_Integrasi_Akun/sync_to_portfolio.py
"""

import os
import re
import shutil
import subprocess
import time
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DST_HOSTINGER = os.path.join(ROOT, "deploy_hostinger")
PORTFOLIO_DIR = r"C:\Users\Adin Nugraha\.gemini\antigravity\brain\b63e0686-72ea-4b81-ba7e-2d67c999196c\scratch\adinnugraha-portfolio"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def run(cmd, cwd=None):
    subprocess.run(cmd, cwd=cwd, check=True)


def sync_hostinger_utf8():
    sia_src = os.path.join(ROOT, "01_Program_Demo", "web", "public")
    for fn in ["index.html", "style.css", "app.js"]:
        with open(os.path.join(sia_src, fn), "r", encoding="utf-8") as f:
            text = f.read()
        if fn == "index.html":
            text = text.replace('href="/asdos/"', 'href="asdos/"')
        elif fn == "app.js":
            text = (
                text.replace("const API_LOGIN = '/api/login';", "const API_LOGIN = 'api/login';")
                .replace("const API_REGISTER = '/api/register';", "const API_REGISTER = 'api/register';")
                .replace("const API_USERS = '/api/users';", "const API_USERS = 'api/users';")
                .replace("const API_SIA = '/api/sia';", "const API_SIA = 'api/sia';")
                .replace("const API_KRS = '/api/krs';", "const API_KRS = 'api/krs';")
                .replace("const API_KOMPLAIN = '/api/komplain';", "const API_KOMPLAIN = 'api/komplain';")
                .replace("const ASDOSHUB_URL = '/asdos/';", "const ASDOSHUB_URL = 'asdos/';")
            )
        with open(os.path.join(DST_HOSTINGER, fn), "w", encoding="utf-8", newline="\n") as f:
            f.write(text)

    for bin_fn in ["logo-umc.png"]:
        src_bin = os.path.join(sia_src, bin_fn)
        if os.path.exists(src_bin):
            shutil.copy2(src_bin, os.path.join(DST_HOSTINGER, bin_fn))

    old_mobile = os.path.join(DST_HOSTINGER, "mobile-preview.html")
    if os.path.exists(old_mobile):
        os.remove(old_mobile)

    asdos_src = os.path.join(ROOT, "06_Aplikasi_Asisten_Dosen", "asdos_web", "public")
    asdos_dst = os.path.join(DST_HOSTINGER, "asdos")
    for fn in ["index.html", "style.css", "app.js"]:
        with open(os.path.join(asdos_src, fn), "r", encoding="utf-8") as f:
            text = f.read()
        with open(os.path.join(asdos_dst, fn), "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
    for bin_fn in ["logo-umc.png"]:
        src_bin = os.path.join(asdos_src, bin_fn)
        if os.path.exists(src_bin):
            shutil.copy2(src_bin, os.path.join(asdos_dst, bin_fn))
    mod_src = os.path.join(asdos_src, "modules")
    mod_dst = os.path.join(asdos_dst, "modules")
    os.makedirs(mod_dst, exist_ok=True)
    for fn in os.listdir(mod_src):
        if fn.endswith(".js"):
            with open(os.path.join(mod_src, fn), "r", encoding="utf-8") as f:
                text = f.read()
            with open(os.path.join(mod_dst, fn), "w", encoding="utf-8", newline="\n") as f:
                f.write(text)


def update_portfolio_thumbnails():
    if not os.path.isdir(PORTFOLIO_DIR):
        run(["git", "clone", "https://github.com/adin07-code/adinnugraha-portfolio.git", PORTFOLIO_DIR])
    else:
        run(["git", "pull", "origin", "main"], cwd=PORTFOLIO_DIR)

    proj_img = os.path.join(PORTFOLIO_DIR, "assets", "img", "projects")
    env1 = os.environ.copy(); env1["PORT"] = "3141"
    env2 = os.environ.copy(); env2["PORT"] = "3142"
    p1 = subprocess.Popen(["node", os.path.join(ROOT, "01_Program_Demo", "web", "server.js")], env=env1, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    p2 = subprocess.Popen(["node", os.path.join(ROOT, "06_Aplikasi_Asisten_Dosen", "asdos_web", "server_asdos.js")], env=env2, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1.2)
        for url, dst_name in [
            ("http://localhost:3141/", "campustask-pbp.jpg"),
            ("http://localhost:3142/?preview=dashboard", "asdos-hub.jpg"),
        ]:
            tmp_png = os.path.join(PORTFOLIO_DIR, f"_tmp_{dst_name}.png")
            run([CHROME, "--headless=new", "--disable-gpu", "--window-size=1280,720", "--virtual-time-budget=3000", f"--screenshot={tmp_png}", url])
            im = Image.open(tmp_png).convert("RGB").resize((960, 540), Image.LANCZOS)
            im.save(os.path.join(proj_img, dst_name), "JPEG", quality=90, optimize=True)
            os.remove(tmp_png)
    finally:
        p1.terminate(); p2.terminate()
        p1.wait(timeout=3); p2.wait(timeout=3)

    # Bump cache-buster ?v= in portfolio index.html
    ver = f"v={int(time.time())}"
    idx_path = os.path.join(PORTFOLIO_DIR, "index.html")
    with open(idx_path, "r", encoding="utf-8") as f:
        html = f.read()
    html = re.sub(r"(assets/img/projects/(?:asdos-hub|campustask-pbp)\.jpg)(\?v=[^\"]*)?", rf"\1?{ver}", html)
    with open(idx_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)

    run(["git", "add", "."], cwd=PORTFOLIO_DIR)
    status = subprocess.run(["git", "status", "--short"], cwd=PORTFOLIO_DIR, capture_output=True, text=True).stdout.strip()
    if status:
        run(["git", "commit", "-m", f"Auto-sync thumbnail & cache-buster ({ver}) dari Asdos PBP UMC"], cwd=PORTFOLIO_DIR)
        run(["git", "push", "origin", "main"], cwd=PORTFOLIO_DIR)
        print("Portfolio adinnugraha.site auto-synced & pushed!")
    else:
        print("Portfolio already up to date.")


if __name__ == "__main__":
    sync_hostinger_utf8()
    update_portfolio_thumbnails()
    print("Auto-sync selesai!")
