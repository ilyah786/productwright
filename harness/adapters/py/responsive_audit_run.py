"""Calls responsive-audit's own audit() and verdicts() on one address at one size.

    python -I responsive_audit_run.py <path to responsive_audit.py> <url> <width> <height> <out folder>

Prints one line of JSON starting with {"harness". The script starts Chromium with no path of its
own, so when HARNESS_PY_CHROMIUM is set the launch call is given that path.
"""
import importlib.util
import json
import os
import sys
from pathlib import Path


def load(path):
    spec = importlib.util.spec_from_file_location("responsive_audit_under_test", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def pin_chromium(path):
    from playwright.sync_api import BrowserType

    original = BrowserType.launch

    def launch(self, **kwargs):
        kwargs.setdefault("executable_path", path)
        return original(self, **kwargs)

    BrowserType.launch = launch


if __name__ == "__main__":
    script, url, width, height, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
    try:
        if os.environ.get("HARNESS_PY_CHROMIUM"):
            pin_chromium(os.environ["HARNESS_PY_CHROMIUM"])
        mod = load(script)
        rows = mod.audit(url, [(width, height)], Path(out), 600, False)
        ok, fails = mod.verdicts(rows[0])
        print(json.dumps({"harness": 1, "row": rows[0], "ok": ok, "fails": fails}))
    except Exception as exc:
        print(json.dumps({"harness": 1, "error": f"{type(exc).__name__}: {exc}"[:600]}))
