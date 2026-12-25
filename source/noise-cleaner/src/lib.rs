// DeepFilterNet3 (MIT/Apache-2.0, Hendrik Schroeter) for the browser: plain functions, no imports.
use df::tract::*;use ndarray::prelude::*;
#[cfg(target_arch="wasm32")] fn rnd(b:&mut[u8])->Result<(),getrandom::Error>{for(i,x)in b.iter_mut().enumerate(){*x=(i as u8).wrapping_mul(97).wrapping_add(31)}Ok(())}
#[cfg(target_arch="wasm32")] getrandom::register_custom_getrandom!(rnd);
pub struct S{pub m:DfTract,pub i:Vec<f32>,pub o:Array2<f32>}
pub fn make(model:&[u8],lim:f32,lo:f32,erb:f32,dff:f32)->Option<S>{let p=DfParams::from_bytes(model).ok()?;let r=RuntimeParams::default_with_ch(1).with_atten_lim(lim).with_thresholds(lo,erb,dff);let m=DfTract::new(p,&r).ok()?;let h=m.hop_size;Some(S{m,i:vec![0.;h],o:Array2::zeros((1,h))})}
#[no_mangle] pub extern "C" fn alloc(n:usize)->*mut u8{let mut v=Vec::<u8>::with_capacity(n);let p=v.as_mut_ptr();std::mem::forget(v);p}
#[no_mangle] pub unsafe extern "C" fn create(p:*mut u8,n:usize,lim:f32)->*mut S{let v=Vec::from_raw_parts(p,n,n);match make(&v,lim,-15.,35.,35.){Some(s)=>Box::into_raw(Box::new(s)),None=>std::ptr::null_mut()}}
#[no_mangle] pub unsafe extern "C" fn hop(s:*mut S)->usize{(*s).m.hop_size}
#[no_mangle] pub unsafe extern "C" fn delay(s:*mut S)->usize{(*s).m.fft_size-(*s).m.hop_size+(*s).m.lookahead*(*s).m.hop_size}
#[no_mangle] pub unsafe extern "C" fn input(s:*mut S)->*mut f32{(*s).i.as_mut_ptr()}
#[no_mangle] pub unsafe extern "C" fn output(s:*mut S)->*const f32{(*s).o.as_ptr()}
/// one step; gives the voice-to-noise guess in dB, or -99 if it failed
#[no_mangle] pub unsafe extern "C" fn step(s:*mut S)->f32{let s=&mut*s;let h=s.m.hop_size;let i=ArrayView2::from_shape((1,h),&s.i).unwrap();s.m.process(i,s.o.view_mut()).unwrap_or(-99.)}
#[no_mangle] pub unsafe extern "C" fn drop_it(s:*mut S){drop(Box::from_raw(s))}
