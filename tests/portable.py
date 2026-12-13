# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
"""Usage: pnpm build:portable && uv run tests/portable.py

Exercise the archive and extracted launchers on an ephemeral loopback port.
"""

import hashlib
import subprocess
import sys
import tempfile
import unittest
import zipfile
from http.client import HTTPConnection
from pathlib import Path
from urllib.parse import urlsplit

ARCHIVE = Path(__file__).resolve().parents[1] / "dist-portable" / "pixels-de-poche.zip"


class PortableTest(unittest.TestCase):
    def test_local_server(self):
        with subprocess.Popen(
            [sys.executable, str(ARCHIVE), "--port", "0", "--no-browser"],
            stdout=subprocess.PIPE,
            text=True,
        ) as server:
            try:
                url = urlsplit(server.stdout.readline().strip().split(" ")[-1])
                self.assertEqual(url.hostname, "127.0.0.1")
                client = HTTPConnection(url.hostname, url.port, timeout=5)
                with zipfile.ZipFile(ARCHIVE) as archive:
                    sums = archive.read("SHA256SUMS").decode().splitlines()
                self.assertGreater(len(sums), 10)
                for line in sums:
                    digest, path = line.split("  ", 1)
                    pathname = path.removeprefix("site").removesuffix("index.html")
                    client.request("GET", pathname)
                    response = client.getresponse()
                    self.assertEqual(response.status, 200, pathname)
                    self.assertEqual(
                        response.getheader("Cross-Origin-Opener-Policy"), "same-origin"
                    )
                    self.assertEqual(
                        response.getheader("Cross-Origin-Embedder-Policy"), "require-corp"
                    )
                    if path.endswith(".wasm"):
                        self.assertEqual(response.getheader("Content-Type"), "application/wasm")
                    self.assertEqual(hashlib.sha256(response.read()).hexdigest(), digest)
                for private in ["/ouvrir.py", "/SHA256SUMS", "/unknown"]:
                    client.request("GET", private)
                    response = client.getresponse()
                    self.assertEqual(response.status, 404)
                    response.read()
                client.close()
            finally:
                server.terminate()

    def test_classroom_routing(self):
        with subprocess.Popen(
            [sys.executable, str(ARCHIVE), "--port", "0", "--no-browser", "--classe"],
            stdout=subprocess.PIPE,
            text=True,
        ) as server:
            try:
                url = urlsplit(server.stdout.readline().strip().split(" ")[-1])
                self.assertEqual(url.query, "mode=classe")
                client = HTTPConnection(url.hostname, url.port, timeout=5)
                for path in ["/", "/index.html", "/?mode=autre"]:
                    client.request("GET", path)
                    response = client.getresponse()
                    self.assertEqual(response.status, 302)
                    self.assertEqual(response.getheader("Location"), "/?mode=classe")
                    self.assertEqual(response.read(), b"")
                for path in ["/?mode=classe", "/index.html?mode=classe", "/poche.svg"]:
                    client.request("GET", path)
                    response = client.getresponse()
                    self.assertEqual(response.status, 200)
                    self.assertTrue(response.read())
                client.close()
            finally:
                server.terminate()

    def test_extracted_launcher_refuses_a_damaged_copy(self):
        with tempfile.TemporaryDirectory() as folder:
            with zipfile.ZipFile(ARCHIVE) as archive:
                archive.extractall(folder)
            check = [sys.executable, "ouvrir.py", "--verify"]
            subprocess.run(check, cwd=folder, check=True, capture_output=True)
            (Path(folder) / "site" / "index.html").write_bytes(b"damaged")
            result = subprocess.run(check, cwd=folder, capture_output=True, check=False)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b"index.html", result.stderr)


if __name__ == "__main__":
    unittest.main()
