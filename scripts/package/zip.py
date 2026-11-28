# Sade: Paket dizinini tek bir zip dosyasına koyar; başlatma betikleri açıldığında çalıştırılabilir kalır.
# Teknik: python3 zip.py <kaynak_dizin> <zip_dosyasi>; os.walk ile sembolik dizinleri de takip edip dosyaları ZipInfo olarak yazar, çalıştırma biti olan dosyalar ve BASLAT.sh/DURDUR.sh 0o755, diğerleri 0o644 izni alır; kaynak dizin dışına çıkan bağlantılar atlanır.
import os
import stat
import sys
import time
import zipfile

EXECUTABLES = {"BASLAT.sh", "DURDUR.sh"}


def main():
    if len(sys.argv) != 3:
        raise SystemExit("Kullanim: python3 zip.py <source_dir> <zip_path>")
    source_dir = sys.argv[1]
    zip_path = sys.argv[2]
    if not os.path.isdir(source_dir):
        raise SystemExit(f"Kaynak dizin bulunamadi: {source_dir}")
    os.makedirs(os.path.dirname(os.path.abspath(zip_path)), exist_ok=True)
    source_root = os.path.realpath(source_dir)

    def inside_source(path):
        return os.path.realpath(path).startswith(source_root + os.sep)

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for root, dirs, files in os.walk(source_dir, followlinks=True):
            dirs.sort()
            dirs[:] = [d for d in dirs if inside_source(os.path.join(root, d))]
            for name in sorted(files):
                full_path = os.path.join(root, name)
                if not inside_source(full_path):
                    continue
                arc_name = os.path.relpath(full_path, source_dir).replace(os.sep, "/")
                file_stat = os.stat(full_path)
                info = zipfile.ZipInfo(
                    arc_name, date_time=time.localtime(file_stat.st_mtime)[:6]
                )
                is_executable = bool(stat.S_IMODE(file_stat.st_mode) & 0o111)
                mode = 0o755 if name in EXECUTABLES or is_executable else 0o644
                info.external_attr = (mode & 0xFFFF) << 16
                info.compress_type = zipfile.ZIP_DEFLATED
                with open(full_path, "rb") as stream:
                    archive.writestr(info, stream.read())
    print(f"[BILGI] Zip yazildi: {zip_path}")


if __name__ == "__main__":
    main()
