#!/usr/bin/env python3
"""يبني areeb-design-system.zip من هذا المجلد: python3 build/zip.py"""
import pathlib, re, zipfile
R = pathlib.Path(__file__).resolve().parent.parent; Z = R / 'areeb-design-system.zip'
with zipfile.ZipFile(Z, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for f in sorted(R.rglob('*')):
        if f.is_dir() or f == Z or '__pycache__' in f.parts or f.name == '.DS_Store': continue
        i = zipfile.ZipInfo(f'areeb-design/{f.relative_to(R).as_posix()}', (2026, 12, 30, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
        d = f.read_bytes()
        if f == R / 'index.html': d = re.sub(rb'<!--dl-->.*?<!--/dl-->', b'', d, flags=re.S)  # لا زر تحميل داخل الحزمة نفسها
        z.writestr(i, d)
print(f'{Z.name}: {Z.stat().st_size / 1e6:.1f}MB')
