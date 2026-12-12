"""Build the isolated film set. No source patches or render files in the website."""
from pathlib import Path
import shutil
import subprocess
import sys
import re

root = Path(__file__).resolve().parents[2]
work = Path(sys.argv[1]).resolve()
work.mkdir(exist_ok=True, parents=True)
app = work / 'app'
for path in [app, app/'legacy', work/'preview', work/'frames',work/'vertical']:
    path.mkdir(exist_ok=True)
for path in [work, app]:
    if not (path/'node_modules').exists():
        (path/'node_modules').symlink_to(root/'node_modules', target_is_directory=True)
for previous, ref in [(False, 'e927a4bb2c9'), (True, '19c6a6ec334')]:
    target = app/'legacy' if previous else app
    files = ['src'] if previous else ['src','public','package.json']
    archive = subprocess.check_output(['git','archive',ref,*files],cwd=root)
    subprocess.run(['tar','-x','-C',target], input=archive,check=True)
    for path in (target/'src/scene').glob('*.ts*'):
        s = path.read_text().replace('performance.now()', 'window.filmTime')
        if path.name in ['BtcSpotBuysSandbox.tsx','TopCoinsSkylineSandbox.tsx']:
            if previous and 'TopCoins' in path.name: continue
            s = re.sub(r'<(?:CityCamera|MinimalOrbitRig)\s+.*?\n      />', '', s, flags=re.S)
            s = s.replace('<Canvas\n', '<Canvas frameloop="never"\n').replace('dpr={[1, RUNTIME_QUALITY_CONFIG.dprCap]}', 'dpr={1}')
            s = s.replace('antialias: RUNTIME_QUALITY_CONFIG.antialias', 'antialias: true, preserveDrawingBuffer: true')
            s = s.replace('onCreated={({ scene, gl }) => {', 'onCreated={(ctx) => { window.onSet(ctx); const {scene,gl} = ctx;')
            s = s.replace('const elapsed = now - tower.emittedAt;', '''const elapsed = now - tower.emittedAt;
    group.visible = elapsed >= 0;''')
            s += '\nexport {SandboxScene, createEmptyAccum, appendTracesForNewTower, appendArteriesForNewTower'
            if 'Btc' in path.name: s += ', mapEventToTower, ensureDistrictForNextTower, appendParkAtTowerSlot'
            s += '};\n'
        path.write_text(s)
for file in Path(__file__).parent.iterdir():
    if file.suffix in ['.tsx','.js','.json','.html','.mjs']:
        shutil.copyfile(file, app/file.name)
print('Prepared',app)
