#!/usr/bin/env python3
"""Build standalone Windows x64 PE launcher with GNU as, objcopy, and nm.

The launcher writes the embedded static HTML to a unique temporary .html file
and opens it through ShellExecuteW. It never makes a network connection.
"""
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
def align(x,n): return (x+n-1)//n*n
def pack(fmt,*values): return struct.pack('<'+fmt,*values)

def build():
    source=(ROOT/'index.html').read_text(encoding='utf-8')
    engine=(ROOT/'engine.js').read_text(encoding='utf-8')
    html=source.replace('<script src="engine.js"></script>', '<script>\n'+engine+'\n</script>')
    (ROOT/'slicer-no-supports.html').write_text(html,encoding='utf-8')
    with tempfile.TemporaryDirectory() as tmp:
        obj=Path(tmp)/'launcher.o'; raw=Path(tmp)/'launcher.bin'
        subprocess.run(['as','--64','-o',str(obj),'windows-launcher.s'],cwd=ROOT,check=True)
        subprocess.run(['objcopy','-O','binary','-j','.text',str(obj),str(raw)],check=True)
        syms={}
        for line in subprocess.check_output(['nm','-n',str(obj)],text=True).splitlines():
            fields=line.split()
            if len(fields)==3: syms[fields[2]]=int(fields[0],16)
        data=raw.read_bytes()
    code=data[:4096]; payload=data[4096:]
    rva=lambda name:syms[name]+0x1000
    headers=0x200; code_raw=align(len(code),0x200); data_raw=align(len(payload),0x200)
    image_size=align(0x2000+len(payload),0x1000)
    # DOS stub + PE signature and fixed-size COFF/PE32+ headers.
    dos=bytearray(0x80); dos[:2]=b'MZ';struct.pack_into('<I',dos,0x3c,0x80)
    coff=pack('HHIIIHH',0x8664,2,0,0,0,0xf0,0x23)
    opt=bytearray(0xf0)
    def write(off,fmt,*v): struct.pack_into('<'+fmt,opt,off,*v)
    write(0,'H',0x20b);write(2,'BB',1,0);write(4,'III',code_raw,data_raw,0)
    write(16,'II',rva('entry'),0x1000);write(24,'Q',0x140000000)
    write(32,'II',0x1000,0x200);write(40,'HHHHHH',6,0,0,0,6,0)
    write(56,'II',image_size,headers);write(68,'HH',2,0x100)
    write(72,'QQQQ',0x100000,0x1000,0x100000,0x1000);write(108,'I',16)
    write(112+8,'II',rva('imports'),syms['imports_end']-syms['imports'])
    write(112+12*8,'II',rva('iat_start'),syms['iat_end']-syms['iat_start'])
    def section(name,virtual_size,va,raw_size,raw_pos,flags):
        return name.ljust(8,b'\0')+pack('IIIIIIHHI',virtual_size,va,raw_size,raw_pos,0,0,0,0,flags)
    sections=section(b'.text',len(code),0x1000,code_raw,headers,0x60000020)+section(b'.data',len(payload),0x2000,data_raw,headers+code_raw,0xc0000040)
    exe=bytes(dos)+b'PE\0\0'+coff+opt+sections
    exe=exe.ljust(headers,b'\0')+code.ljust(code_raw,b'\0')+payload.ljust(data_raw,b'\0')
    (ROOT/'slicer-no-supports.exe').write_bytes(exe)
    print(f'Built slicer-no-supports.exe ({len(exe)} bytes), standalone HTML ({len(html.encode())} bytes)')
if __name__=='__main__': build()
