# يدمج الخطوط والشعارات داخل ملف واحد يعمل بلا إنترنت
import base64,re,os
d=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(d,'index.html'),encoding='utf-8').read()
def emb(m):
    f=m.group(2); ext=f.rsplit('.',1)[1]
    mime={'woff2':'font/woff2','png':'image/png','svg':'image/svg+xml','webp':'image/webp'}[ext]
    b=base64.b64encode(open(os.path.join(d,f),'rb').read()).decode()
    return m.group(1)+'data:'+mime+';base64,'+b
s=re.sub(r'(url\(|src=")(assets/[^)"]+)',emb,s)
s=s.replace('@media print{\n  html,body{overflow:visible','@media print{\n  #viewport{overflow:visible}html,body{overflow:visible')
open(os.path.join(d,'حروف-ودروس-NJD.html'),'w',encoding='utf-8').write(s)
print('ok',len(s)//1024,'KB')
