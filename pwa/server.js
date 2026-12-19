const port=process.argv.includes('--candidate')?5272:process.argv.includes('--asr')?5271:process.argv.includes('--studio')?5196:process.argv.includes('--local')?5195:process.argv.includes('--first')?5194:5193
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const types={gguf:'application/octet-stream',wasm:'application/wasm',onnx:'application/octet-stream',json:'application/json',gz:'application/gzip',ttf:'font/ttf',mjs:'text/javascript',txt:'text/plain',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',svg:'image/svg+xml',webmanifest:'application/manifest+json',png:'image/png'}
const files=[...['asr','spark'].flatMap(folder=>fs.readdirSync(path.join(__dirname,'vendor',folder),{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).map(x=>path.relative(__dirname,path.join(x.parentPath,x.name)).split(path.sep).join('/'))),'studio.js','shell.js','desk.js','experience.css','features.js','files.js',...fs.readdirSync(path.join(__dirname,'vendor')).filter(n=>!['asr','spark'].includes(n)).map(n=>'vendor/'+n),'index.html','app.js','styles.css','manifest.webmanifest','sw.js','icons.js',...fs.readdirSync(path.join(__dirname,'assets')).filter(f=>/\.(svg|png)$/.test(f)).map(f=>'assets/'+f)]
http.createServer((req,res)=>{
 let key=req.url.split('?')[0].slice(1)||'index.html'
 if(/^office\/(NotoSansSC-Regular\.otf|OFL\.txt|engine\.html|run\.js|coop\.js|libreoffice\.js|LICENSE\.txt|bin\/soffice\.(js|wasm|data|data\.js\.metadata))$/.test(key)){
  const gz=key.startsWith('office/bin/')
  res.setHeader('Content-Type',types[key.split('.').pop()]||(key.endsWith('.wasm')?'application/wasm':'application/octet-stream'))
  if(gz)res.setHeader('Content-Encoding','gzip')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; frame-ancestors 'self'; connect-src 'self' blob:")
  return fs.createReadStream(path.join(__dirname,key+(gz?'.gz':''))).on('error',()=>res.writeHead(404).end()).pipe(res)
 }
 if(!files.includes(key)&&req.headers.accept?.includes('text/html'))key='index.html'
 if(!files.includes(key)){res.writeHead(404).end();return}
 res.setHeader('Content-Type',types[key.split('.').pop()])
 res.setHeader('Cache-Control','no-cache')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; font-src 'self' data: blob:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; img-src 'self' data: blob:; media-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
 if(key.startsWith('vendor/')){const file=path.join(__dirname,key);res.setHeader('Content-Length',fs.statSync(file).size);return fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)}
 fs.readFile(path.join(__dirname,key),(err,data)=>err?res.writeHead(404).end():res.end(data))
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
