const http=require('node:http'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{execFile}=require('node:child_process'),run=require('node:util').promisify(execFile)
const bundled=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe')
const python=process.env.FOLD_PYTHON||(require('node:fs').existsSync(bundled)?bundled:'python')
const formats={docx:'pdf',xlsx:'pdf',pptx:'pdf',pdf:'docx',md:'docx',mdout:'md',ocr:'json'}
let busy=0
http.createServer(async(req,res)=>{
 const {origin,host}=req.headers,op=req.url.slice(1)
 function send(status,x){res.writeHead(status,{'Cache-Control':'no-store','Content-Type':'application/octet-stream'});res.end(Buffer.isBuffer(x)?x:JSON.stringify(x))}
 const allowedOrigin=origin&&(/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)||/^(capacitor|tauri|app):\/\/localhost$/.test(origin))
 if(host!=='127.0.0.1:5197'||!allowedOrigin)return send(403,'仅本机使用')
 res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Headers','Content-Type,X-Fold');res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS')
 if(req.method==='OPTIONS')return send(200,{})
 if(req.method!=='POST'||req.headers['x-fold']!=='local')return send(403,{})
 if(op==='status')return send(200,{local:true})
 const cl=Number(req.headers['content-length'])
 if(!Object.hasOwn(formats,op)||(Number.isFinite(cl)&&cl>40000000))return send(400,'不支持该格式或文件过大')
 if(busy>=2)return send(429,'正在处理其他文件，稍后再试')
 busy++
 let dir
 try{
  dir=await fs.mkdtemp(path.join(os.tmpdir(),'fold-work-'))
  const src='source.'+({ocr:'bin',mdout:'docx'}[op]||op),out='result.'+formats[op],chunks=[]
  let total=0
  for await(const chunk of req){
   total+=chunk.length
   if(total>40000000)return send(413,'文件过大（上限 40 MB）')
   chunks.push(chunk)
  }
  await fs.writeFile(path.join(dir,src),Buffer.concat(chunks))
  await run(python,[path.join(__dirname,'service.py'),op,src,out],{cwd:dir,timeout:200000,windowsHide:true,env:{...process.env,PYTHONUTF8:'1'}})
  if((await fs.stat(path.join(dir,out))).size>100000000)return send(413,'输出文件太大')
  send(200,await fs.readFile(path.join(dir,out)))
 }catch(e){
  console.error(op,e.code,e.stderr?.split('\n').slice(-3).join(' ').slice(0,220))
  send(422,dir&&await fs.readFile(path.join(dir,'error'),'utf8').catch(()=>'')||'转换未完成，请检查格式与本机组件')
 }finally{
  busy--
  if(dir)await fs.rm(dir,{recursive:true,force:true,maxRetries:3}).catch(()=>console.warn('临时目录未清理',dir))
 }
}).listen(5197,'127.0.0.1',()=>console.log('FOLD local 5197'))
