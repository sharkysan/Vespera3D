/* Humanoit skin diffusion and corneal optics
 * https://github.com/azakhary/humanoit
 * Adapted from src/skin/diffusion.js and src/portrait/cornea.js.
 * Vespera uses a packed, signed RGBA8 profile and its own rig and lights.
 *
 * MIT License
 *
 * Copyright (c) 2026 Avetis Zakharyan and Humanoit contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const HumanoitOptics=(()=>{
const pack=x=>Math.max(0,Math.min(255,Math.round(x*256)+128))
// d'Eon et al., GPU Gems 3 ch. 14, six radial Gaussians. After projection
// onto a cylinder the marginal for each lobe is a 1D Gaussian with that σ.
// Store the signed change from Lambert. Linear interpolation keeps flat
// patches exact and lets each band have an independent spatial scale.
const profile=[
  [.080,.233,.455,.649],[.220,.100,.336,.344],[.432,.118,.198,0],
  [.753,.113,.007,.007],[1.411,.358,.004,0],[2.722,.078,0,0]
]
const width=129,height=65
function integrateProfile(){
  const data=new Uint8Array(width*height*4)
  for(let j=0;j<height;j++){
    const curvature=1.5*(j/(height-1))**2
    const samples=[]
    for(const [sigma,r,g,b] of profile){
      for(let i=-32;i<=32;i++){
        const t=i/8,angle=curvature*sigma*t
        if(Math.abs(angle)>Math.PI)continue
        samples.push([Math.cos(angle),Math.sin(angle),Math.exp(-.5*t*t),r,g,b])
      }
    }
    for(let i=0;i<width;i++){
      const cosine=i*2/(width-1)-1,sine=Math.sqrt(1-cosine*cosine)
      let r=0,g=0,b=0,rw=0,gw=0,bw=0
      for(const [x,y,w,a,c,d] of samples){
        const irradiance=w*(Math.max(0,x*cosine+y*sine)-Math.max(0,cosine))
        r+=irradiance*a;g+=irradiance*c;b+=irradiance*d
        rw+=w*a;gw+=w*c;bw+=w*d
      }
      const k=(j*width+i)*4
      data[k]=pack(r/rw)
      data[k+1]=pack(g/gw)
      data[k+2]=pack(b/bw)
    }
  }
  return data
}

let cached
function map(){return cached??=integrateProfile()}
return {map,width,height}
})();
if(typeof module!=='undefined')module.exports=HumanoitOptics;
