#!/usr/bin/env python3
"""Step 1: extract every archive found under Cambridge/Cam N into WORK/Cam N (recursively, multi-volume aware)."""
import os, re, shutil, subprocess, sys

SRC, WORK = sys.argv[1], sys.argv[2]
ARCH = re.compile(r"\.(zip|rar|7z)(\.0*1)?$|\.7z\.001$", re.I)
SKIP_PART = re.compile(r"\.7z\.(?!0*1$)\d+$|\.part0*[2-9]\d*\.rar$", re.I)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode not in (0, 1):
        print("   !", " ".join(cmd[:3]), r.stderr[-300:].strip())
    return r.returncode


def extract(path, dest):
    os.makedirs(dest, exist_ok=True)
    low = path.lower()
    if low.endswith(".rar"):
        return run(["unar", "-q", "-f", "-o", dest, path])
    return run(["7z", "x", "-y", "-bso0", "-bsp0", f"-o{dest}", path])


for book in sorted(os.listdir(SRC), key=lambda x: int(re.sub(r"\D", "", x) or 0)):
    if not book.startswith("Cam "):
        continue
    src, dst = os.path.join(SRC, book), os.path.join(WORK, book)
    if os.path.exists(dst):
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("__MACOSX", "._*", ".DS_Store"))
    for _ in range(4):  # nested archives
        found = False
        for root, dirs, files in os.walk(dst):
            dirs[:] = [d for d in dirs if d != "__MACOSX"]
            for f in files:
                p = os.path.join(root, f)
                if SKIP_PART.search(f) or not ARCH.search(f):
                    continue
                found = True
                code = extract(p, root)
                base = re.sub(r"(\.7z)?\.0*1$|\.(zip|rar|7z)$", "", f, flags=re.I)
                # remove the archive (and its volumes) after extraction
                for g in os.listdir(root):
                    if g == f or re.fullmatch(re.escape(base) + r"\.7z\.\d+", g, re.I):
                        try:
                            os.remove(os.path.join(root, g))
                        except FileNotFoundError:
                            pass
                print(f"  {book}: extracted {f} (code {code})")
        if not found:
            break
    for root, dirs, files in os.walk(dst):
        for d in list(dirs):
            if d == "__MACOSX":
                shutil.rmtree(os.path.join(root, d))
        for f in files:
            if f.startswith("._") or f == ".DS_Store":
                os.remove(os.path.join(root, f))
    n = sum(len(f) for _, _, f in os.walk(dst))
    print(f"{book}: {n} files")
