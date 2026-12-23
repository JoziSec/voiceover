import json,urllib.request,time
urllib.request.install_opener(urllib.request.build_opener(urllib.request.ProxyHandler({})))
V=json.load(open("./voiceover/app/eng/studio/voices.json"))
S=["The morning was cold and clear, and the streets were still quiet.","I made some coffee, opened the window, and listened to the birds.","Welcome back. Today we're going to look at three simple ways to protect your photos.","Do you ever just stop, and wonder where all that data goes?","That's it. Three seconds, and nothing ever leaves your device.","Everything runs on your own computer, so your words stay private."]
if __name__=="__main__":
    for n in("Maverick","Jeet"):
        v=V[n]
        for i,t in enumerate(S):
            b=dict(text=t,format="wav",stream=False,seed=11,laci=True,language="en_us")
            if isinstance(v,dict):b.update(speaker_mode="embedding",speaker_embedding_base64=v["emb"],steer_hold=1,controls=v["controls"])
            else:b.update(speaker_mode="reference",speaker_reference_codes=v)
            t0=time.time()
            for k in range(2):
                try:
                    a=urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:8899/v2/generate",json.dumps(b).encode(),{"content-type":"application/json"}),timeout=280).read();open(f"ref/{n}{i}.wav","wb").write(a);print(n,i,len(a),"%.0fs"%(time.time()-t0),flush=True);break
                except urllib.error.HTTPError as e:
                    print(e.code,e.read()[:200]);b.pop("laci",None)
