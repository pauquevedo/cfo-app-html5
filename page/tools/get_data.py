"""Copy the two daily data files next to the built page (page/dist/data/).

Usage: python3 page/tools/get_data.py [folder with latest.json and news.json]
Without a folder, the files are downloaded from the live-data branch with the GitHub CLI.
"""
import pathlib, shutil, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/data'; OUT.mkdir(parents=True, exist_ok=True)
for name in ('latest.json', 'news.json', 'reading.json'):
    if len(sys.argv) > 1:
        shutil.copyfile(pathlib.Path(sys.argv[1]) / name, OUT / name)
    else:
        raw = subprocess.run(['gh', 'api', '-H', 'Accept: application/vnd.github.raw', f'repos/pauquevedo/cfo-app-html5/contents/live/out/{name}?ref=live-data'], check=True, capture_output=True).stdout
        (OUT / name).write_bytes(raw)
    print('copied', name, (OUT / name).stat().st_size, 'bytes')
