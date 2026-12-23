#!/usr/bin/env python3
"""Builds the website: Studio voices on computers, Light voices on phones, works offline. Output: site/"""
import shutil,os,re,json,glob,hashlib
BUILD="4"   # raise this for a change that keeps the version number, so installed apps still update
R="./voiceover/";S=R+"site/";shutil.rmtree(S,ignore_errors=True);shutil.copytree(R+"app",S)
h=open(S+"index.html").read();V=re.search(r"Voiceover v(\d+\.\d+\.\d+)\.",h)[1]
os.makedirs(S+"icons");ICONS="./icons/out/voiceover/"
for a in("icon-192","icon-512","maskable-512","apple-180","favicon"):shutil.copy(ICONS+{"maskable-512":"icon-maskable-512","apple-180":"icon-apple-180"}.get(a,a)+".png",S+f"icons/{a}.png")
head='<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/favicon.png"><link rel="apple-touch-icon" href="icons/apple-180.png"><meta name="theme-color" content="#0d0418"><link rel="canonical" href="https://jozisec.github.io/voiceover/"><meta property="og:title" content="JoziSec Voiceover"><meta property="og:description" content="Natural AI voices for your videos and words. Free, private, runs on your own device."><meta property="og:image" content="https://jozisec.github.io/voiceover/icons/icon-512.png">'
h=re.sub(r"<title>.*?</title>","<title>JoziSec Voiceover: free AI voiceover and text to speech, private and offline</title>",h,count=1,flags=re.S);h=re.sub(r"<meta name=\"?description\"?[^>]*>","",h,count=1)
head+='<meta name="description" content="Free AI voiceover and text to speech in your browser. Add narration and captions to videos, save MP3 or WAV. 15 natural voices, no account, nothing uploaded, works offline.">'
assert "Content-Security-Policy" in h   # the browser only lets the page contact this site and the official voice pages
i=h.index("<style>");h=h[:i]+head+h[i:]
h=h.replace('<script src="app.js"></script>','<script src="app.js"></script><script src="offline.js"></script>')
assert not re.search(r"<script>(?!<)",h),"inline script";open(S+"index.html","w").write(h)
shutil.copy(R+"site-src/offline.js",S)
shutil.copy(R+"site-src/manifest.webmanifest",S)
open(S+"sitemap.xml","w").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://jozisec.github.io/voiceover/</loc></url></urlset>\n')
files=sorted(os.path.relpath(f,S) for f in glob.glob(S+"**/*",recursive=True) if os.path.isfile(f))
total=lambda L:sum(os.path.getsize(S+f) for f in L)//1000000
skip=re.compile(r"manifest\.webmanifest$|sitemap\.xml$|model/(?!voice\.json)")   # the Light voice files are kept by the app itself
lazy=re.compile(r"^eng/ort|^eng/phonemizer|^eng/ear/|^sample\.mp4|^ui/(heart|bella|grace|ruby|nicole|michael|james|puck)\.mp3")
mark=lambda L:json.dumps({f:hashlib.sha256(open(S+f,"rb").read()).hexdigest()[:32] for f in L},separators=(",",":"))
core=[f for f in files if not skip.search(f) and not lazy.search(f)];rest=[f for f in files if lazy.search(f)]
open(S+"sw.js","w").write(open(R+"site-src/sw.js").read().replace("__V__",V+"-"+BUILD).replace("__CORE__",mark(core)).replace("__REST__",mark(rest)))
print("v"+V,"build",BUILD,len(core),"core files",total(core),"MB,",len(rest),"stored when used; site",total(files),"MB")
