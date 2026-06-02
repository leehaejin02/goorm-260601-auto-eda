import json
import os
import sys
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "data-explorer-ai", "python"))

from eda_engine import run_eda  # noqa: E402

TMP_DIR = "/tmp" if os.environ.get("VERCEL") else os.path.join(
    os.path.dirname(__file__), "..", "data-explorer-ai", ".tmp"
)


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send_json(200, {"ok": True})

    def do_POST(self) -> None:
        try:
            content_length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(content_length)
            body = json.loads(raw.decode("utf-8"))
            session_id = body.get("sessionId")
            csv_content = body.get("csvContent")

            if not session_id:
                self._send_json(400, {"error": "sessionId is required"})
                return

            os.makedirs(TMP_DIR, exist_ok=True)
            csv_path = os.path.join(TMP_DIR, f"{session_id}.csv")

            if not os.path.exists(csv_path):
                if not csv_content or not str(csv_content).strip():
                    self._send_json(
                        404,
                        {"error": "Session not found. Please upload the file again."},
                    )
                    return
                with open(csv_path, "w", encoding="utf-8") as csv_file:
                    csv_file.write(str(csv_content))

            result = run_eda(csv_path)
            self._send_json(200, result)
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON body"})
        except Exception as exc:
            self._send_json(500, {"error": str(exc)})
