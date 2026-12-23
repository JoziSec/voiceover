from lib import *;import parselmouth as pm,lib,soundfile as sf
from parselmouth.praat import call
I8=ort.InferenceSession("./voice/kokoro-v1.0.int8.onnx",so,providers=["CPUExecutionProvider"]);F32=ort.InferenceSession("./voice/kokoro.onnx",so,providers=["CPUExecutionProvider"])
def q(a,sr):
    a=np.asarray(a,float);a=a/np.sqrt(np.mean(a**2))*.06;s=pm.Sound(a,sr);h=call(s,"To Harmonicity (cc)",.01,55,.1,1.0);hn=call(h,"Get mean",0,0);p=call(s,"To PointProcess (periodic, cc)",55,200)
    j=call(p,"Get jitter (local)",0,0,.0001,.03,1.3)*100;sh=call([s,p],"Get shimmer (local)",0,0,.0001,.03,1.3,1.6)*100
    # cepstral peak prominence, higher = cleaner voice
    c=call(s,"To PowerCepstrogram",55,.002,5000,50);cp=call(c,"Get CPPS",False,.01,.001,55,200,.05,"Parabolic",.001,0,"Straight","Robust")
    # ringing: energy between the voice's harmonics' decay, as echo at 5..40 ms in quiet moments after loud ones
    return dict(HNR=round(hn,1),jitter=round(j,2),shimmer=round(sh,1),CPPS=round(cp,1),pitch=round(f0(a,sr)[0]))
if __name__=="__main__":
    P=[ph(t) for t in("Welcome back. Today we're going to look at three simple ways to protect your photos.","Do you ever just stop, and wonder where all that data goes?")]
    def run(n,st):
        for k,e in(("fp32",F32),("int8",I8)):
            lib.S=e;a=np.concatenate([tts(p,st) for p in P]);print(n.ljust(14),k,q(a,24000),flush=True)
    run("onyx",VB["am_onyx"]);run("Mav old",np.load("Maverick.npy"));run("Mav new",np.load("Maverick2.npy"));run("michael",VB["am_michael"])
    for f in("app_Maverick.wav","app_Jeet.wav"):a,sr=sf.read(f);print(f,q(a if a.ndim==1 else a[:,0],sr))
    a=np.concatenate([load(f"ref/Maverick{i}.wav",24000) for i in(2,3)]);print("PC Maverick",q(a,24000))
