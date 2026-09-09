from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import re, os
os.chdir(Path(__file__).resolve().parent)
class Handler(SimpleHTTPRequestHandler):
    def send_head(self):
        self.segment=None
        path=Path(self.translate_path(self.path))
        if path.is_file():
            size=path.stat().st_size
            match=re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
            if match:
                start=int(match[1]);end=min(int(match[2]) if match[2] else size-1,size-1)
                if start>=size or end<start:
                    self.send_error(416);return None
                f=path.open('rb');f.seek(start);self.segment=end-start+1
                self.send_response(206);self.send_header('Content-Type',self.guess_type(str(path)));self.send_header('Content-Length',str(self.segment));self.send_header('Content-Range',f'bytes {start}-{end}/{size}');self.send_header('Accept-Ranges','bytes');self.end_headers();return f
        return super().send_head()
    def end_headers(self):
        self.send_header('Accept-Ranges','bytes');super().end_headers()
    def copyfile(self,src,out):
        if self.segment is None:return super().copyfile(src,out)
        remaining=self.segment
        while remaining:
            data=src.read(min(65536,remaining))
            if not data:break
            out.write(data);remaining-=len(data)
ThreadingHTTPServer(('127.0.0.1',8767),Handler).serve_forever()
