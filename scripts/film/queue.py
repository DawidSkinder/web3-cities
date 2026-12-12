"""Submit the frame list from film.json to the isolated, running renderer."""
import json
from pathlib import Path
import sys
work=Path(sys.argv[1])
jobs=json.loads(Path(__file__).with_name('film.json').read_text())
assert sum(j['count'] for j in jobs if j['shot']!='old')==100*14
vertical='--vertical' in sys.argv
names=[n for n in sys.argv[2:] if n!='--vertical']
todo=[dict(folder='vertical' if vertical else 'frames',vertical=vertical,width=1080 if vertical else 1920,scale=1.5,**j) for j in jobs
      if not names or j.get('tag',j['shot']) in names]
assert todo and not (work/'job.json').exists()
(work/'queue.tmp').write_text(json.dumps(todo))
(work/'queue.tmp').rename(work/'job.json')
