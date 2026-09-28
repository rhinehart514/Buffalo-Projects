"""Export Commons SQLite stores to a versioned, lossless private serving snapshot.

Usage: python3 export.py SOURCE_DATA_DIRECTORY OUTPUT_DIRECTORY
OUTPUT_DIRECTORY contains real records: never put it in Git or public/.
"""
import collections
import datetime
import gzip
import hashlib
import json
import pathlib
import shutil
import sqlite3
import sys
import uuid

source, output = map(pathlib.Path, sys.argv[1:])
output.mkdir(parents=True, exist_ok=True)
version = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ-') + uuid.uuid4().hex[:8]
files = {}

def write(name, value):
    raw = gzip.compress(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode(), mtime=0)
    (output / name).write_bytes(raw)
    files[name] = {'sha256': hashlib.sha256(raw).hexdigest(), 'bytes': len(raw)}

# Online backup preserves a consistent view, including WAL pages. Archive each
# store before copying the next large store to bound temporary disk use.
def snapshot(name):
    dst = sqlite3.connect(output / (name + '.sqlite'))
    with sqlite3.connect(f'file:{source / (name + ".sqlite")}?mode=ro', uri=True) as src:
        src.backup(dst)
    return dst

def archive(name, db):
    db.close()
    path = output / (name + '.sqlite')
    dest = name + '.sqlite.gz'
    with path.open('rb') as src, (output / dest).open('wb') as target:
        with gzip.GzipFile(filename='', fileobj=target, mode='wb', compresslevel=6, mtime=0) as compressed:
            shutil.copyfileobj(src, compressed, length=1024 * 1024)
    with (output / dest).open('rb') as compressed:
        sha = hashlib.file_digest(compressed, 'sha256').hexdigest()
    files[dest] = {'sha256': sha, 'bytes': (output / dest).stat().st_size}
    path.unlink()

c = snapshot('commons')
e = snapshot('enrichment')
c.row_factory = e.row_factory = sqlite3.Row
records = {r['id']: {'id': r['id'], 'record': json.loads(r['payload']), 'observations': [], 'relationships': [], 'claims': []} for r in c.execute('select * from profiles')}
for table in ('observations', 'relationships'):
    for r in c.execute('select * from ' + table):
        if r['profile_id'] in records:
            records[r['profile_id']][table].append(json.loads(r['payload']))
for r in e.execute('''select l.profile_id, j.provider, c.predicate, c.value, r.observed, r.url, r.sha256
 from links l join jobs j on j.provider=l.provider and j.subject=l.subject
 join responses r on r.id=(select max(rr.id) from responses rr where rr.job_id=j.id
 and exists(select 1 from claims cc where cc.response_id=rr.id))
 join claims c on c.response_id=r.id'''):
    if r['profile_id'] in records:
        claim = dict(r); del claim['profile_id']; claim['value'] = json.loads(claim['value'])
        records[r['profile_id']]['claims'].append(claim)
index = []
shards = collections.defaultdict(dict)
for id, detail in records.items():
    p = detail['record']
    summary = {k: p.get(k, '') for k in ('name','collector','organization','role','location','regional_tie','evidence_date','observed_at')}
    summary.update(id=id, claimCount=len(detail['claims']))
    # Preserve the field responsible for a search hit; never infer current residence.
    summary['searchFields'] = {k: str(p.get(k, '')) for k in ('name','organization','role','expertise','location','regional_evidence','organization_affiliations','external_ids')}
    summary['searchFields']['enriched_evidence'] = ' '.join(filter(None, [p.get('work_evidence', ''), *(json.dumps(x['value'], ensure_ascii=False) for x in detail['claims'])]))
    index.append(summary)
    shards[hashlib.sha256(id.encode()).hexdigest()[:2]][id] = detail
counts = {t: c.execute('select count(*) from ' + t).fetchone()[0] for t in ('profiles','observations','relationships')}
counts['claims'] = e.execute('select count(*) from claims').fetchone()[0]
counts['responses'] = e.execute('select count(*) from responses').fetchone()[0]
write('index.json.gz', index)
for key, detail in shards.items(): write('people-' + key + '.json.gz', detail)
# Keep complete raw evidence, history and response bytes in the hosted archive.
archive('commons', c)
archive('enrichment', e)
w = snapshot('works')
counts['works'] = w.execute('select count(*) from works').fetchone()[0]
counts['contributions'] = w.execute('select count(*) from contributions').fetchone()[0]
counts['workSourceArtifacts'] = w.execute('select count(*) from artifacts').fetchone()[0]
archive('works', w)
manifest = {'schemaVersion': 1, 'version': version, 'createdAt': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'counts': counts, 'collectors': dict(collections.Counter(p['collector'] for p in index)), 'files': files}
(output / 'manifest.json').write_text(json.dumps(manifest, indent=2))
print(json.dumps({'version':version, 'counts':counts, 'files':len(files), 'compressedBytes':sum(f['bytes'] for f in files.values())}))
