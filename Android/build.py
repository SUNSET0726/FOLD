from pathlib import Path
import os,subprocess,sys,zipfile,tarfile,shutil,secrets,hashlib
os.chdir(Path(__file__).resolve().parent)
def run(*a):subprocess.run(list(map(str,a)),check=True)
for d in ('work/classes','out','signing'):Path(d).mkdir(parents=True,exist_ok=True)
jdk=next(Path('tools').glob('zulu*/bin'))
bt=Path('tools/android-15')
sdk='tools/android-35/android.jar'
java=jdk/'java.exe'
run(bt/'aapt2.exe','compile','--dir','res','-o','work/res.zip')
run(bt/'aapt2.exe','link','-I',sdk,'--manifest','AndroidManifest.xml','-o','work/base.apk','work/res.zip')
run(jdk/'javac.exe','-encoding','UTF-8','--release','8','-cp',sdk,'-d','work/classes','src/MainActivity.java')
run(java,'-cp',bt/'lib/d8.jar','com.android.tools.r8.D8','--min-api','26','--lib',sdk,'--output','work',*Path('work/classes').rglob('*.class'))
if '--compile' in sys.argv:sys.exit()
with zipfile.ZipFile('work/base.apk','a',allowZip64=False) as z,tarfile.open('../发布/fold-release.tar.gz','r|gz') as t:
 z.write('work/classes.dex','classes.dex')
 z.write('src/native.js','assets/public/native.js')
 for m in t:
  if not m.isfile() or not m.name.startswith('public/') or '..' in m.name:continue
  f=t.extractfile(m)
  if m.name=='public/index.html':
   s=f.read()
   assert b'<head>' in s
   z.writestr('assets/'+m.name,s.replace(b'<head>',b'<head><script src="/native.js"></script>'))
  else:
   with z.open('assets/'+m.name,'w') as dst:shutil.copyfileobj(f,dst,1048576)
run(bt/'zipalign.exe','-f','4','work/base.apk','work/aligned.apk')
key=Path('signing/test.p12')
pwd=Path('signing/pass.txt')
if not pwd.exists() and not key.exists():pwd.write_text(secrets.token_hex(20))
os.environ['FOLD_PASS']=pwd.read_text().strip()
if not key.exists():run(jdk/'keytool.exe','-genkeypair','-alias','foldtest','-keystore',key,'-storetype','PKCS12','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=FOLD Local Test','-storepass:env','FOLD_PASS')
apk=Path('out/FOLD-v0.98-test.apk')
sign=[java,'-jar',bt/'lib/apksigner.jar']
run(*sign,'sign','--ks',key,'--ks-pass','env:FOLD_PASS','--ks-key-alias','foldtest','--out',apk,'work/aligned.apk')
run(*sign,'verify','--verbose','--print-certs',apk)
run(bt/'zipalign.exe','-c','4',apk)
with zipfile.ZipFile(apk) as z:
 assert not z.testzip()
 assert b'native.js' in z.read('assets/public/index.html')
 assert z.getinfo('assets/public/vendor/spark/qwen.gguf').file_size==434005856
with apk.open('rb') as f:h=hashlib.file_digest(f,'sha256').hexdigest()
apk.with_suffix('.sha256').write_text(h+'  '+apk.name)
print(apk.stat().st_size,h)
