package cn.sunset0726.fold;

import android.app.Activity;
import android.os.*;
import android.webkit.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.view.*;
import android.print.*;
import android.database.Cursor;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.GZIPInputStream;
import org.json.*;

public final class MainActivity extends Activity {
    static final String ORIGIN="https://appassets.androidplatform.net";
    FrameLayout root;
    WebView web;
    WebMessagePort channel;
    PermissionRequest mic;
    ValueCallback<Uri[]> chooser;
    Uri cameraUri;
    final ExecutorService io=Executors.newSingleThreadExecutor();
    OutputStream output;
    volatile boolean saving;
    String saveName;
    long expectedBytes,writtenBytes;
    long lastBackAt;
    boolean barDark;
    boolean portReady;
    Intent pendingImport;
    boolean trusted(Uri u){return "https".equals(u.getScheme()) && "appassets.androidplatform.net".equals(u.getHost()) && u.getPort()==-1;}
    WebResourceResponse asset(WebResourceRequest req){
        Uri uri=req.getUrl();
        if(!trusted(uri))return null;
        String key=uri.getPath().substring(1);
        if(key.isEmpty()||(!key.contains(".")&&!key.startsWith("vendor/")&&!key.startsWith("office/")&&!key.startsWith("assets/")))key="index.html";
        try{
            if(key.contains("..")||key.contains("\\")||key.startsWith("/"))throw new IOException();
            String ext=key.substring(key.lastIndexOf('.')+1);
            String type;
            switch(ext){
                case "html": type="text/html";break;
                case "mjs":case "js": type="text/javascript";break;
                case "css": type="text/css";break;
                case "svg": type="image/svg+xml";break;
                case "png": type="image/png";break;
                case "wasm": type="application/wasm";break;
                case "json":case "metadata":case "webmanifest": type="application/json";break;
                case "txt": type="text/plain";break;
                case "gz": type="application/gzip";break;
                case "ttf": type="font/ttf";break;
                default:type="application/octet-stream";
            }
            boolean gz=key.startsWith("office/bin/");
            InputStream in=getAssets().open("public/"+key+(gz?".gz":""),android.content.res.AssetManager.ACCESS_STREAMING);
            Map<String,String> h=new HashMap<>();
            if(gz)in=new GZIPInputStream(in,65536);
            else h.put("Content-Length",String.valueOf(in.available()));
            h.put("Cache-Control","no-store");
            String policy="default-src 'self'; script-src 'self' "+(key.startsWith("office/")?"'unsafe-eval'":"'wasm-unsafe-eval'")+"; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' blob: data:; worker-src 'self' blob:; connect-src 'self' https: blob: data:; object-src 'none'; base-uri 'none'";
            h.put("Content-Security-Policy",policy);
            return new WebResourceResponse(type,type.startsWith("text/")?"UTF-8":null,200,"OK",h,in);
        }catch(Exception e){
            return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
        }
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        root=new FrameLayout(this);
        web=new WebView(this);
        root.addView(web,new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
        applyBarTheme(false);
        root.setOnApplyWindowInsetsListener((v,i)->{
            if(Build.VERSION.SDK_INT>=30){
                android.graphics.Insets b=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(b.left,b.top,b.right,b.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        root.requestApplyInsets();
        root.post(()->{root.requestApplyInsets();applyBarTheme(barDark);});
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return asset(r);}
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if(trusted(u))return false;
                if(r.isForMainFrame()&&r.hasGesture()&&("https".equals(u.getScheme())||"http".equals(u.getScheme()))){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}
                }
                return true;
            }
            @Override public void onPageFinished(WebView v,String url){
                if(!trusted(Uri.parse(url)))return;
                portReady=false;
                if(channel!=null)channel.close();
                if(saving){saving=false;io.execute(MainActivity.this::closeOutput);}
                WebMessagePort[] ports=v.createWebMessageChannel();
                channel=ports[0];
                channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    @Override public void onMessage(WebMessagePort port,WebMessage msg){
                        if(channel==port)receive(msg.getData());
                    }
                });
                v.postWebMessage(new WebMessage("fold-native",new WebMessagePort[]{ports[1]}),Uri.parse(ORIGIN));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);
                clearPendingCamera();
                chooser=cb;
                ArrayList<String> mimes=new ArrayList<>();
                boolean wantsImage=false;
                for(String raw:params.getAcceptTypes()){
                    if(raw==null)continue;
                    for(String part:raw.split(",")){
                        String t=part.trim();
                        if(t.contains("/")){
                            mimes.add(t);
                            if(t.startsWith("image/"))wantsImage=true;
                        }
                    }
                }
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mimes.size()==1?mimes.get(0):"*/*");
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                if(mimes.size()>1)pick.putExtra(Intent.EXTRA_MIME_TYPES,mimes.toArray(new String[0]));
                pendingCameraPick=null;
                if(params.isCaptureEnabled()&&wantsImage){
                    if(Build.VERSION.SDK_INT<29 && checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE)!=PackageManager.PERMISSION_GRANTED){
                        pendingCameraPick=pick;
                        try{requestPermissions(new String[]{android.Manifest.permission.WRITE_EXTERNAL_STORAGE},14);return true;}
                        catch(Exception ignored){pendingCameraPick=null;}
                    }else if(launchCamera())return true;
                }
                openPicker(pick);
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest req){
                if(!trusted(req.getOrigin())||mic!=null||!Arrays.asList(req.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){req.deny();return;}
                mic=req;
                if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)allowMic(true);
                else requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},12);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r){if(mic==r)mic=null;}
        });
        web.loadUrl(ORIGIN+"/");
        handleExternalIntent(getIntent());
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        setIntent(intent);
        handleExternalIntent(intent);
    }
    void handleExternalIntent(Intent intent){
        if(intent==null)return;
        String act=intent.getAction();
        if(!Intent.ACTION_VIEW.equals(act)&&!Intent.ACTION_SEND.equals(act))return;
        if(portReady&&channel!=null)dispatchExternalIntent(intent);
        else pendingImport=new Intent(intent);
    }
    String queryDisplayName(Uri uri,String mime){
        String name=null;
        try(Cursor c=getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
            if(c!=null&&c.moveToFirst())name=c.getString(0);
        }catch(Exception ignored){}
        if(name==null||name.trim().isEmpty()){
            String seg=uri.getLastPathSegment();
            if(seg!=null){int slash=seg.lastIndexOf('/');name=slash>=0?seg.substring(slash+1):seg;}
        }
        if(name==null||name.trim().isEmpty())name="导入文件";
        name=name.replace('/','_').replace('\\','_').trim();
        if(!name.contains(".")&&mime!=null){
            String ext=MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
            if(ext!=null&&!ext.isEmpty())name=name+"."+ext;
        }
        return name;
    }
    void dispatchExternalIntent(Intent intent){
        String act=intent.getAction();
        Uri uri=Intent.ACTION_VIEW.equals(act)?intent.getData():intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if(uri==null){
            if(Intent.ACTION_SEND.equals(act)){
                String text=intent.getStringExtra(Intent.EXTRA_TEXT);
                if(text!=null&&!text.trim().isEmpty())reply("import:text:"+text);
            }
            return;
        }
        final Uri target=uri;
        io.execute(()->{
            try{
                String mime=getContentResolver().getType(target);
                if(mime==null)mime=intent.getType();
                String name=queryDisplayName(target,mime);
                try(InputStream in=getContentResolver().openInputStream(target)){
                    if(in==null)throw new IOException("unreadable");
                    JSONObject meta=new JSONObject();
                    meta.put("name",name);
                    meta.put("type",mime==null?"application/octet-stream":mime);
                    reply("import:start:"+meta.toString());
                    byte[] buf=new byte[73728];
                    long total=0;
                    int n;
                    while((n=in.read(buf))>0){
                        total+=n;
                        if(total>32L*1024*1024){reply("import:error:文件超过 32 MB，请拆分后导入");return;}
                        reply("import:chunk:"+android.util.Base64.encodeToString(buf,0,n,android.util.Base64.NO_WRAP));
                    }
                    reply("import:end");
                }
            }catch(Exception ex){
                reply("import:error:无法读取该文件，请重试");
            }
        });
    }
    void applyBarTheme(boolean dark){
        barDark=dark;
        int bg=dark?0xFF15171D:0xFFFFFFFF;
        if(root!=null)root.setBackgroundColor(bg);
        if(web!=null)web.setBackgroundColor(bg);
        Window w=getWindow();
        if(w==null)return;
        if(Build.VERSION.SDK_INT<35){
            w.setStatusBarColor(bg);
            w.setNavigationBarColor(bg);
        }
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=w.getInsetsController();
            int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(c!=null)c.setSystemBarsAppearance(dark?0:mask,mask);
        }else{
            View dec=w.getDecorView();
            int flags=dec.getSystemUiVisibility();
            int light=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            dec.setSystemUiVisibility(dark?(flags&~light):(flags|light));
        }
    }
    Intent pendingCameraPick;
    void openPicker(Intent pick){
        try{startActivityForResult(pick,10);}
        catch(Exception ex){
            ValueCallback<Uri[]> cb=chooser;
            chooser=null;
            if(cb!=null)cb.onReceiveValue(null);
        }
    }
    boolean launchCamera(){
        Intent cam=createCameraIntent();
        if(cam==null)return false;
        try{startActivityForResult(cam,13);return true;}
        catch(Exception ignored){clearPendingCamera();return false;}
    }
    Intent createCameraIntent(){
        try{
            ContentValues cv=new ContentValues();
            cv.put(MediaStore.Images.Media.DISPLAY_NAME,"FOLD_"+System.currentTimeMillis()+".jpg");
            cv.put(MediaStore.Images.Media.MIME_TYPE,"image/jpeg");
            if(Build.VERSION.SDK_INT>=29)cv.put(MediaStore.Images.Media.RELATIVE_PATH,Environment.DIRECTORY_PICTURES+"/FOLD");
            Uri u=getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,cv);
            if(u==null)return null;
            cameraUri=u;
            return new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                .putExtra(MediaStore.EXTRA_OUTPUT,u)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
        }catch(Exception ex){
            cameraUri=null;
            return null;
        }
    }
    void clearPendingCamera(){
        if(cameraUri!=null){
            try{getContentResolver().delete(cameraUri,null,null);}catch(Exception ignored){}
            cameraUri=null;
        }
    }
    void allowMic(boolean ok){
        if(mic==null)return;
        if(ok)mic.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});else mic.deny();
        mic=null;
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
        super.onRequestPermissionsResult(code,names,grants);
        if(code==14 && pendingCameraPick!=null){
            Intent pick=pendingCameraPick;
            pendingCameraPick=null;
            if(chooser!=null && (grants.length==0 || grants[0]!=PackageManager.PERMISSION_GRANTED || !launchCamera()))openPicker(pick);
        }
        if(code==12)allowMic(grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED);
    }
    void reply(String text){runOnUiThread(()->{if(channel!=null)channel.postMessage(new WebMessage(text));});}
    void closeOutput(){
        try{if(output!=null)output.close();}catch(IOException ignored){}
        output=null;
    }
    void receive(String data){
        if(data==null)return;
        if("ready".equals(data)){
            portReady=true;
            if(pendingImport!=null){Intent p=pendingImport;pendingImport=null;dispatchExternalIntent(p);}
        }else if("print".equals(data)){
            PrintManager printer=(PrintManager)getSystemService(PRINT_SERVICE);
            if(printer!=null)printer.print("折页",web.createPrintDocumentAdapter("折页"),null);
        }else if("theme:dark".equals(data)||"theme:light".equals(data)){
            final boolean dark="theme:dark".equals(data);
            runOnUiThread(()->applyBarTheme(dark));
        }else if(data.startsWith("save:")&&!saving){
            try{
                JSONObject args=new JSONObject(data.substring(5));
                saveName=args.getString("name").replace('/','_').replace('\\','_');
                int dot=saveName.lastIndexOf('.');
                String type=dot>0?MimeTypeMap.getSingleton().getMimeTypeFromExtension(saveName.substring(dot+1).toLowerCase(Locale.ROOT)):null;
                expectedBytes=args.getLong("size");writtenBytes=0;
                String rawType=args.optString("type").split(";")[0].trim();
                if(type==null&&rawType.matches("[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+"))type=rawType;
                saving=true;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(type==null?"application/octet-stream":type).putExtra(Intent.EXTRA_TITLE,saveName),11);
            }catch(Exception ex){saving=false;reply("error");}
        }else if(saving&&data.startsWith("chunk:")){
            io.execute(()->{
                try{byte[] chunk=android.util.Base64.decode(data.substring(6),android.util.Base64.DEFAULT);if(writtenBytes+chunk.length>expectedBytes)throw new IOException();output.write(chunk);writtenBytes+=chunk.length;reply("next");}
                catch(Exception e){closeOutput();saving=false;reply("error");}
            });
        }else if(saving&&("end".equals(data)||"abort".equals(data))){
            io.execute(()->{
                try{output.close();output=null;reply("end".equals(data)&&writtenBytes==expectedBytes?"done":"error");}
                catch(Exception e){reply("error");}finally{saving=false;}
            });
        }
    }
    @Override public void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==10&&chooser!=null){
            ArrayList<Uri> files=new ArrayList<>();
            if(result==RESULT_OK&&data!=null){
                ClipData list=data.getClipData();
                if(list!=null){for(int i=0;i<list.getItemCount();i++)files.add(list.getItemAt(i).getUri());}
                else if(data.getData()!=null)files.add(data.getData());
            }
            files.removeIf(u->u==null||!"content".equals(u.getScheme()));
            chooser.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));chooser=null;
        }else if(code==13&&chooser!=null){
            if(result==RESULT_OK&&cameraUri!=null){
                Uri u=cameraUri;cameraUri=null;
                chooser.onReceiveValue(new Uri[]{u});
            }else{
                clearPendingCamera();
                chooser.onReceiveValue(null);
            }
            chooser=null;
        }else if(code==11){
            if(result!=RESULT_OK||data==null||data.getData()==null){saving=false;reply("cancel");return;}
            io.execute(()->{
                try{output=getContentResolver().openOutputStream(data.getData(),"wt");if(output==null)throw new IOException();reply("next");}
                catch(Exception e){saving=false;reply("error");}
            });
        }
    }
    @Override public void onBackPressed(){
        if(web.canGoBack()){web.goBack();return;}
        long now=SystemClock.uptimeMillis();
        if(now-lastBackAt<2000){super.onBackPressed();return;}
        lastBackAt=now;
        Toast.makeText(this,"再按一次返回退出折页",Toast.LENGTH_SHORT).show();
    }
    @Override public void onDestroy(){
        if(chooser!=null)chooser.onReceiveValue(null);
        clearPendingCamera();
        allowMic(false);if(channel!=null)channel.close();channel=null;
        io.execute(this::closeOutput);io.shutdown();web.destroy();super.onDestroy();
    }
}
