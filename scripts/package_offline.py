# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
"""Usage: pnpm build:portable, or uv run scripts/package_offline.py after a relative Vite build.

Create a deterministic zip that can run in place or be extracted for double-click use.
"""

import hashlib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist-portable"
SITE = OUT / "site"
LAUNCHER = ROOT / "scripts" / "portable"


def package() -> None:
    files = {
        file.relative_to(OUT).as_posix(): file.read_bytes()
        for file in sorted(SITE.rglob("*"))
        if file.is_file()
    }
    required = {"site/index.html", "site/licenses.md", "site/runtime-notices.txt"}
    if not required.issubset(files) or not any(name.endswith(".wasm") for name in files):
        raise SystemExit("Build the complete portable site first.")
    if b'src="./assets/' not in files["site/index.html"]:
        raise SystemExit("Use vite build --base ./ for the portable site.")
    checksums = "".join(
        f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name, data in files.items()
    )
    files["SHA256SUMS"] = checksums.encode()
    files["__main__.py"] = b"from ouvrir import main\n\nmain()\n"
    for filename in ["LIRE.txt", "ouvrir.py"]:
        files[filename] = (LAUNCHER / filename).read_bytes()

    target = OUT / "pixels-de-poche.zip"
    staging = target.with_suffix(".tmp")
    with zipfile.ZipFile(staging, "w") as archive:
        for name, data in files.items():
            entry = zipfile.ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED)
    staging.replace(target)
    print(f"{target.name}  {hashlib.sha256(target.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    package()
