import numpy as np,onnxruntime as ort,torch,subprocess,glob,librosa,os
from resemblyzer import VoiceEncoder
from resemblyzer.audio import wav_to_mel_spectrogram
torch.set_num_threads(2)
so=ort.SessionOptions();so.intra_op_num_threads=2
S=None
def sess(p="./voice/kokoro.onnx"):
    global S
    if S is None:S=ort.InferenceSession(p,so,providers=["CPUExecutionProvider"])
    return S
VB=np.load("./voice/voices.bin");NAMES=VB.files
import json,re
src=open("./voiceover/app/speak.js").read()
VOC={a:int(b) for a,b in re.findall(r'"((?:\\"|[^"]))":(\d+)',src[:src.index("RATE=24000")])};VOC['"']=11
from kokoro_onnx.tokenizer import Tokenizer
TK=Tokenizer()
ph=lambda t,l="en-us":TK.phonemize(t,l)
def ids(p):return [VOC[c] for c in p if c in VOC]
def tts(p,style,speed=1.0):   # style: (510,1,256) or (1,256)
    t=ids(p);s=style[min(len(t),509)] if style.ndim==3 else style
    I={i.name:i for i in sess().get_inputs()};f={}
    for n in I:
        if n in("tokens","input_ids"):f[n]=np.array([[0,*t,0]],np.int64)
        elif n=="style":f[n]=s.astype(np.float32).reshape(1,256)
        else:f[n]=np.array([speed],np.int32 if "int" in I[n].type else np.float32)
    return np.asarray(sess().run(None,f)[0]).reshape(-1)
_l=torch.load;torch.load=lambda *a,**k:_l(*a,**{**k,"weights_only":False})
E=VoiceEncoder("cpu",verbose=False);torch.load=_l
def norm(a):
    a=np.asarray(a,np.float32);r=np.sqrt(np.mean(a**2))+1e-9;return a*(0.05/r)
def emb16(a):return E.embed_utterance(norm(a))
def emb(a,sr=24000):return emb16(librosa.resample(np.asarray(a,np.float32),orig_sr=sr,target_sr=16000))
def load(p,sr=16000):
    b=subprocess.run(["ffmpeg","-v","error","-i",p,"-ac","1","-ar",str(sr),"-f","f32le","-"],capture_output=True).stdout;a=np.frombuffer(b,np.float32);y,_=librosa.effects.trim(a,top_db=35);return y
def f0(a,sr):
    f=librosa.yin(np.asarray(a,np.float32),fmin=55,fmax=400,sr=sr,frame_length=2048);r=librosa.feature.rms(y=np.asarray(a,np.float32),frame_length=2048)[0][:len(f)];f=f[r>r.max()*.15];return float(np.median(f)),float(np.std(12*np.log2(f/np.median(f))))
def tilt(a,sr):   # spectrum shape, 8 bands in dB
    s=np.abs(librosa.stft(np.asarray(a,np.float32),n_fft=1024))**2;q=librosa.fft_frequencies(sr=sr,n_fft=1024);p=s.mean(1);b=[80,200,400,800,1500,2500,4000,5500,7500];d=np.array([10*np.log10(p[(q>=x)&(q<y)].mean()+1e-12) for x,y in zip(b,b[1:])]);return d-d.mean()
