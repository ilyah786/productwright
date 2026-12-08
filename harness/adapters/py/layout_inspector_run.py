"""Calls layout-inspector's detect_issues and accessibility_spatial on one address.

    python -I layout_inspector_run.py <checker source folder> <url> <width> <height>

Prints one line of JSON starting with {"harness". The Chromium to use comes from the checker's own
LAYOUT_INSPECTOR_CHROMIUM variable.
"""
import asyncio
import json
import sys


def plain(fn):
    # The functions are registered as tools of a server; take the function underneath.
    return getattr(fn, "fn", fn)


async def main(url, width, height):
    from layout_inspector import browser, server

    out = {}
    for name in ("detect_issues", "accessibility_spatial"):
        try:
            text = await plain(getattr(server, name))(url, viewport_width=width, viewport_height=height)
            out[name] = json.loads(text) if isinstance(text, str) else text
        except Exception as exc:  # recorded, never read as "no findings"
            out[name] = {"error": f"{type(exc).__name__}: {exc}"[:600]}
    try:
        await browser.pool.shutdown()
    except Exception:
        pass
    return out


if __name__ == "__main__":
    source, url, width, height = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    sys.path.insert(0, source)
    try:
        results = asyncio.run(main(url, width, height))
        print(json.dumps({"harness": 1, "results": results}))
    except Exception as exc:
        print(json.dumps({"harness": 1, "error": f"{type(exc).__name__}: {exc}"[:600]}))
