import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from gateway import audit_store


class DemoTest(unittest.TestCase):
    def test_showcase(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(
            audit_store, "DB_PATH", Path(folder) / "test.db"
        ):
            from gateway import main
            audit_store.init_db()
            with TestClient(main.app) as client, patch.object(
                main, "transfer_money", wraps=main.transfer_money
            ) as bank:
                for tool, amount, expected, rule in [
                    ("transfer_money", 3500, "ALLOW", "TX_AMOUNT_LIMIT"),
                    ("transfer_money", 45000, "BLOCK", "TX_AMOUNT_LIMIT"),
                    ("export_ledger", 1200, "BLOCK", "TOOL_ALLOWLIST"),
                    ("transfer_money", 8500, "ALLOW", "TX_AMOUNT_LIMIT"),
                ]:
                    payload = {"tool": tool, "args": {"from": "A", "to": "B", "amount": amount}}
                    result = client.post("/demo/call", json=payload).raise_for_status().json()
                    self.assertEqual((result["decision"], result["rule"]), (expected, rule))
                    self.assertEqual(result["executed"], expected == "ALLOW")
                    row = client.get("/requests").json()["requests"][0]
                    self.assertEqual(row["id"], result["id"])
                    self.assertEqual(row["transaction"], result["transaction"])
                self.assertEqual([c.args[2] for c in bank.call_args_list], [3500, 8500])
                metrics = client.get("/metrics").json()
                self.assertEqual((metrics["total"], metrics["blocked"]), (4, 2))
