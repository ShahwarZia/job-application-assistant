"""Writes the description of the API into a file, without starting a server.

`pnpm types` makes the TypeScript types from it. It uses the demo, so it never reads
your files.
"""

import json
import sys
from pathlib import Path

from cover_letter_agent.api.app import create_app
from cover_letter_agent.api.sources import demo_sources

Path(sys.argv[1]).write_text(json.dumps(create_app(demo_sources()).openapi()))
