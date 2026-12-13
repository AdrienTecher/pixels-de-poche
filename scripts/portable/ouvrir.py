# /// script
# requires-python = ">=3.9"
# dependencies = []
# ///
"""Usage: python3 pixels-de-poche.zip [--classe] [--port 8753] [--no-browser] [--verify]

The same launcher runs from an extracted folder as python3 ouvrir.py.
Serve only the packaged site, only on this computer, with no external dependencies.
"""

from __future__ import annotations

import argparse
import hashlib
import threading
import webbrowser
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path, PurePosixPath
from urllib.parse import parse_qs, urlsplit

TYPES = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
    ".md": "text/plain",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".txt": "text/plain",
    ".wasm": "application/wasm",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
}


def read_site(root: Path | zipfile.Path) -> dict[str, bytes]:
    """Only serve listed static resources. Check all bytes before opening the browser."""
    files = {}
    manifest = (root / "SHA256SUMS").read_text(encoding="utf-8")
    for line in manifest.splitlines():
        expected, path = line.split("  ", 1)
        if not path.startswith("site/") or ".." in PurePosixPath(path).parts or "\\" in path:
            raise ValueError(path)
        data = (root / path).read_bytes()
        if hashlib.sha256(data).hexdigest() != expected:
            raise ValueError(path)
        files[path[4:]] = data
    if "/index.html" not in files:
        raise ValueError("index.html")
    return files


def make_handler(files: dict[str, bytes], classroom: bool):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            self.respond(with_body=True)

        def do_HEAD(self) -> None:
            self.respond(with_body=False)

        def respond(self, *, with_body: bool) -> None:
            request = urlsplit(self.path)
            path = request.path
            if path == "/":
                path = "/index.html"
            if (
                classroom
                and path == "/index.html"
                and parse_qs(request.query).get("mode") != ["classe"]
            ):
                # Typing the bare address must still open the classroom copy.
                self.send_response(302)
                self.send_header("Location", "/?mode=classe")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            if path not in files:
                self.send_error(404)
                return
            data = files[path]
            self.send_response(200)
            self.send_header(
                "Content-Type", TYPES.get(Path(path).suffix, "application/octet-stream")
            )
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cross-Origin-Opener-Policy", "same-origin")
            self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            if with_body:
                self.wfile.write(data)

        def log_message(self, *_args: object) -> None:
            pass

    return Handler


def main() -> None:
    parser = argparse.ArgumentParser(description="Pixels de poche hors connexion")
    parser.add_argument("--port", type=int, default=8753)
    parser.add_argument("--classe", action="store_true", help="Un parcours séparé par onglet")
    parser.add_argument("--no-browser", action="store_true", help="Afficher le lien sans l’ouvrir")
    parser.add_argument("--verify", action="store_true", help="Vérifier les fichiers puis quitter")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Choisis un port compris entre 0 et 65535.")
    base = Path(__file__).parent
    try:
        if base.is_file():
            with zipfile.ZipFile(base) as archive:
                files = read_site(zipfile.Path(archive))
        else:
            files = read_site(base)
    except (OSError, KeyError, ValueError, zipfile.BadZipFile) as exc:
        raise SystemExit(f"Copie incomplète. Reprends le fichier ZIP d’origine. {exc}") from exc
    if args.verify:
        print(f"{len(files)} fichiers vérifiés.")
        return

    # A stable port keeps the same browser storage on the next launch.
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(files, args.classe))
    except OSError as exc:
        raise SystemExit(
            "Impossible de démarrer. Ferme l’autre copie de Pixels de poche ou essaie --port 8754."
        ) from exc
    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        if args.classe:
            url += "?mode=classe"
        print(
            f"Pixels de poche · {url}\nGarde cette fenêtre ouverte. Ctrl + C pour quitter.",
            flush=True,
        )
        if not args.no_browser:
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
