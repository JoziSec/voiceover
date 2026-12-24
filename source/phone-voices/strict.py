import sys;sys.path.insert(0,".")
from ph import *;import os
T=["Welcome back to the channel. Today I'm showing you how to keep your photos private.","The quick brown fox jumps over the lazy dog, and the dog does not even wake up.","If you need help, call us before nine in the morning, or send a short message.","She bought three apples, two oranges and a loaf of bread for the picnic.","Breathe in slowly, hold it for a moment, and let everything go.","Why would anyone want to record what you do on your own computer?","The train leaves at half past six, so please don't be late this time.","Once upon a time, in a village by the river, there lived an old clock maker.","Our new design is lighter, stronger, and it costs less than you think.","Turn left at the bridge, then keep walking until you see the red door.","I never said it would be easy, but I promise it will be worth it.","Thousands of people visited the museum last weekend, despite the heavy rain."]
if __name__=="__main__":
    torch.set_num_threads(2);m=model().eval();d=decoder();B={n:p.detach().clone() for n,p in m.named_parameters()};F=torch.load(P+"ft_a.pt");os.makedirs(P+"st",exist_ok=True)
    ST={"Maverick":"q_Maverick_5.pt","Savannah":"q_Savannah_5.pt","Jeet":"q_4.pt","Ananya":"q_Ananya_5.pt","Lachlan2":"q_Lachlan2_5.pt"}
    for a in(0,.3,.5):
        with torch.no_grad():
            for n,p in m.named_parameters():
                if n in F["w"]:p.copy_(B[n]+(F["w"][n]-B[n])*a)
        for v,f in ST.items():
            s=torch.load(P+f);p=s+(F["p"][v]-s)*a
            for i,t in enumerate(T):
                torch.manual_seed(i)
                with torch.no_grad():z=m.generate(input_ids=ids(t,125),audio_prompt_latents=p[None],return_dict_in_generate=True,frames_after_eos=3).audio_latents;x=d.decode(z);x=x[0] if isinstance(x,tuple) else list(x.values())[0]
                sf.write(P+f"st/{int(a*10)}-{v}_{i:02d}.wav",x.reshape(-1).numpy(),24000)
        print("made",a,flush=True)
