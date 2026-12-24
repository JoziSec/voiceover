# Phonon in PyTorch: text + voice prompt -> latents -> sound, checked against the browser engine
import torch,numpy as np,json,soundfile as sf
from safetensors.torch import load_file
from transformers import GradiumPhononTTSForConditionalGeneration as M,AutoTokenizer
P="./"
torch.set_num_threads(2)
def model():
    m,info=M.from_pretrained(P+"m",dtype=torch.float32,output_loading_info=True);print({k:list(v)[:6] for k,v in info.items() if v});return m
from transformers import AutoModel,AutoConfig
from safetensors import safe_open
def decoder():
    d,info=AutoModel.from_pretrained(P+"mimi",dtype=torch.float32,output_loading_info=True);print({k:list(v)[:6] for k,v in info.items() if v});return d.eval()
tok=AutoTokenizer.from_pretrained(P+"m")
def prompt(name):return safe_open(P+f"v/{name}.safetensors","pt").get_tensor("speaker_wavs").float()[0].T   # 125 x 512
def ids(text,n):   # voice prompt frames, text, then the first audio position
    return torch.tensor([[5]*n+tok(text).input_ids+[4]])
