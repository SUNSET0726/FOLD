import io,sys,json,urllib.request,urllib.error
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent/'packages'))
from docx import Document
from PIL import Image,ImageDraw,ImageFont
def post(op,data):
    request=urllib.request.Request('http://127.0.0.1:5197/'+op,data,{'Origin':'http://127.0.0.1:5196','X-Fold':'local','Content-Type':'application/octet-stream'})
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request,timeout=215) as f:return f.read()
    except urllib.error.HTTPError as e:raise Exception(e.read().decode())
def wrap(obj):
    f=io.BytesIO();obj.save(f);return f.getvalue()
def docx():
    d=Document();d.add_heading('折页 FOLD',1);d.add_paragraph('Hello FOLD');d.add_table(2,2).cell(0,0).text='表格'
    return wrap(d)
def office(k):
    if k=='docx':data=docx()
    if k=='xlsx':
        import openpyxl
        w=openpyxl.Workbook();w.active['A1']='Hello FOLD';data=wrap(w)
    if k=='pptx':
        import pptx
        pr=pptx.Presentation();slide=pr.slides.add_slide(pr.slide_layouts[0]);slide.shapes.title.text='Hello FOLD';data=wrap(pr)
    pdf=post(k,data)
    assert pdf.startswith(b'%PDF')
    import pypdfium2 as pdfium
    with pdfium.PdfDocument(pdf) as d:
        value=d[0].get_textpage().get_text_range()
        assert 'FOLD' in value,value
    return pdf
for op in sys.argv[1:]:
    try:
        if op in ('docx','xlsx','pptx'):office(op)
        if op=='pdf':
            pdf=office('docx');d=Document(io.BytesIO(post('pdf',pdf)));assert 'FOLD' in ''.join(p.text for p in d.paragraphs)
        if op=='md':
            data=post('md','# FOLD\n\n**标题**'.encode());assert Document(io.BytesIO(data)).paragraphs[0].style.name=='Heading 1'
            assert 'FOLD' in post('mdout',data).decode()
        if op=='ocr':
            img=Image.new('RGB',(750,240),'white');ImageDraw.Draw(img).text((35,70),'折页 FOLD 2026',font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',64),fill='black')
            buf=io.BytesIO();img.save(buf,'PDF',save_all=True,append_images=[img])
            pages=json.loads(post('ocr',buf.getvalue()));print(pages)
            assert len(pages)==2 and all('2026' in p for p in pages)
        print(op,'PASS',flush=True)
    except Exception as e:print(op,'FAIL',repr(e)[:250],flush=True)
