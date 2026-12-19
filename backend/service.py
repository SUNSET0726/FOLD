"""Loopback-only conversion service. Each request runs in an isolated working directory."""
import os,sys,subprocess,shutil,tempfile,json,zipfile,threading
from pathlib import Path

BASE=Path(__file__).resolve().parent
sys.path.insert(0,str(BASE/'packages'))
def office():
    for exe in [os.getenv('FOLD_OFFICE'),BASE/'office/program/soffice.com',BASE/'office/program/soffice.exe',Path('C:/Program Files/LibreOffice/program/soffice.com'),shutil.which('soffice')]:
        if exe and Path(exe).is_file():return str(exe)
def validate(file):
    with zipfile.ZipFile(file) as z:
        if len(z.infolist())>8000 or sum(x.file_size for x in z.infolist())>160_000_000:raise ValueError('文档展开后过大')
        for x in z.namelist():
            if x.lower().endswith('vbaproject.bin'):raise ValueError('请先移除文档宏')
            if x.endswith('.rels'):
                from xml.etree import ElementTree as ET
                for r in ET.fromstring(z.read(x)):
                    if r.get('TargetMode')=='External' and not r.get('Type','').endswith('/hyperlink'):raise ValueError('请先嵌入外部资源')
def markdown(text,out):
    from markdown_it import MarkdownIt
    from docx import Document
    doc=Document()
    style=None
    for t in MarkdownIt().parse(text):
        if t.type=='heading_open':style='Heading '+t.tag[1:]
        if t.type=='bullet_list_open':style='List Bullet'
        if t.type=='ordered_list_open':style='List Number'
        if t.type=='blockquote_open':style='Quote'
        if t.type in ('heading_close','bullet_list_close','ordered_list_close','blockquote_close'):style=None
        if t.type in ('fence','code_block'):doc.add_paragraph(t.content).runs[0].font.name='Consolas'
        if t.type!='inline':continue
        p=doc.add_paragraph(style=style);bold=italic=False
        for c in t.children:
            if c.type.startswith('strong_'):bold=c.type=='strong_open'
            elif c.type.startswith('em_'):italic=c.type=='em_open'
            elif c.type in ('softbreak','hardbreak'):p.add_run('\n')
            elif c.type=='link_open':url=c.attrGet('href')
            elif c.type=='link_close':p.add_run(' ('+url+')')
            elif c.content:
                run=p.add_run(c.content);run.bold=bold;run.italic=italic
                if c.type=='code_inline':run.font.name='Consolas'
    doc.save(out)
def convert(op,src,out):
    if op in ('docx','xlsx','pptx','mdout'):validate(src)
    if op in ('docx','xlsx','pptx'):
        if not office():
            if os.name!='nt':raise ValueError('本机未安装 LibreOffice')
            export_windows(src,out,op)
            return
        filt={'docx':'writer','xlsx':'calc','pptx':'impress'}[op]
        subprocess.run([office(),'-env:UserInstallation='+(Path.cwd()/'profile').as_uri(),'--headless','--nologo','--norestore','--convert-to','pdf:'+filt+'_pdf_Export','--outdir',str(Path.cwd()),str(src)],check=True,timeout=80,stdout=subprocess.DEVNULL)
        src.with_suffix('.pdf').replace(out)
    elif op=='pdf':
        scanned=False
        try:
            import fitz
            with fitz.open(str(src)) as d:
                if d.needs_pass:raise ValueError('文档已加密，请先解除密码')
                sample=''.join(d[i].get_text('text') or '' for i in range(min(len(d),3))).strip()
                if len(sample)<15:scanned=True
        except ValueError:raise
        except Exception:pass
        if scanned:
            from rapidocr_onnxruntime import RapidOCR
            from docx import Document
            from docx.oxml.ns import qn
            import pypdfium2,numpy as np
            engine=RapidOCR(intra_op_num_threads=2,inter_op_num_threads=1)
            doc=Document()
            normal=doc.styles['Normal']
            normal.font.name='微软雅黑'
            normal._element.rPr.rFonts.set(qn('w:eastAsia'),'微软雅黑')
            with pypdfium2.PdfDocument(src) as pdf:
                if len(pdf)>25:raise ValueError('每次最多识别 25 页')
                for idx,pg in enumerate(pdf):
                    if idx:doc.add_page_break()
                    im=pg.render(scale=min(2,2200/max(pg.get_size()))).to_pil()
                    rows,_=engine(np.asarray(im.convert('RGB'))[:,:,::-1].copy())
                    for r in rows or []:
                        if r[1].strip():doc.add_paragraph(r[1].strip())
            doc.save(out)
        else:
            from pdf2docx import Converter
            cv=Converter(str(src))
            try:cv.convert(str(out),multi_processing=False)
            finally:cv.close()
    elif op=='md':markdown(src.read_text('utf-8-sig'),out)
    elif op=='mdout':
        import mammoth,markdownify
        with src.open('rb') as f:
            html=mammoth.convert_to_html(f,external_file_access=False).value
        out.write_text(markdownify.markdownify(html,heading_style='ATX'),'utf8')
    elif op=='ocr':
        from rapidocr_onnxruntime import RapidOCR
        from PIL import Image
        import numpy as np
        engine=RapidOCR(intra_op_num_threads=2,inter_op_num_threads=1)
        def read(im):
            if im.width*im.height>25000000:raise ValueError('图片尺寸过大')
            rows,_=engine(np.asarray(im.convert('RGB'))[:,:,::-1].copy())
            return '\n'.join(r[1] for r in rows or [])
        pages=[]
        if src.read_bytes()[:5]==b'%PDF-':
            import pypdfium2
            with pypdfium2.PdfDocument(src) as doc:
                if len(doc)>25:raise ValueError('每次最多识别 25 页')
                for pg in doc:
                    pages.append(read(pg.render(scale=min(2,2200/max(pg.get_size()))).to_pil()))
        else:
            with Image.open(src) as img:pages.append(read(img))
        out.write_text(json.dumps(pages),'utf8')
    if not out.exists() or not out.stat().st_size:raise ValueError('没有生成结果')
def export_windows(src,out,op):
    import psutil
    name,exe,windows={'docx':('Word','winword.exe','Documents'),'xlsx':('Excel','excel.exe','Workbooks'),'pptx':('PowerPoint','powerpnt.exe','Presentations')}[op]
    if any((p.info['name'] or '').lower()==exe for p in psutil.process_iter(['name'])):raise ValueError('本机 Office 正忙，请先关闭对应程序')
    pk=BASE/'packages'
    sys.path[:0]=[str(pk/x) for x in ['win32','win32/lib','Pythonwin','pywin32_system32']]
    import pywin32_bootstrap
    from win32com.client import DispatchEx
    app=DispatchEx(name+'.Application')
    item=None
    try:
        app.AutomationSecurity=3
        if op=='docx':
            app.DisplayAlerts=0
            item=app.Documents.Open(str(src),False,True,False)
            item.ExportAsFixedFormat(str(out),17)
        elif op=='xlsx':
            app.DisplayAlerts=False
            app.EnableEvents=False
            item=app.Workbooks.Open(str(src),0,True)
            item.ExportAsFixedFormat(0,str(out))
        else:
            app.DisplayAlerts=1
            item=app.Presentations.Open(str(src),-1,0,0)
            item.SaveAs(str(out),32)
    finally:
        if item is not None:
            if op=='pptx':item.Close()
            else:item.Close(False)
        if getattr(app,windows).Count==0:app.Quit()
if __name__=='__main__':
    if len(sys.argv)==4:
        try:convert(sys.argv[1],Path(sys.argv[2]).resolve(),Path(sys.argv[3]).resolve())
        except Exception as e:
            if type(e)==ValueError and str(e).startswith(('请先','图片','每次','本机','文档','没有生成')):Path('error').write_text(str(e),'utf8')
            raise
