// Full triangle path for machines with no WebGL 2, plus deterministic offline previews.
function software(o,cam,tex,out){
 const {width,height,light=0,horns=true}=cam;
 const {c,s,a,b,scale,cx,cy,center,pivot}=view(cam);
 const {xyz:p,normal:n,rgb,uv,finish,N,index:f}=o;
 const count=horns?f.length:f.length-(o.groups.find(g=>g[0]==='Horns')?.[3]||0);
 const depth=o.depth?.length===width*height?o.depth:(o.depth=new Float32Array(width*height));depth.fill(-2e4);
 const m=o.frame||(o.frame=new Float32Array(N*5)),warm=light===1,ice=light===2;
 const sign=warm?-1:1, tintR=ice?.90:warm?1.085:1.014,tintB=ice?1.09:warm?.86:.987;
 for(let i=0,j=0,h=0;i<N;i++,j+=3,h+=5){
   const X=p[j],Y=p[j+1]-center,Z=p[j+2]-pivot,D=c*Z-s*X;
   m[h]=cx+scale*(c*X+s*Z);
   m[h+1]=cy-scale*(a*Y-b*D);
   m[h+2]=a*D+b*Y;
   const k=finish[2*i],ao=finish[2*i+1],nx=n[j],ny=n[j+1],nz=n[j+2],zn=c*nz-s*nx;
   let x=sign*(c*nx+s*nz),y=a*ny-b*zn,z=Math.abs(a*zn+b*ny);
   const l=Math.max(0,-.56*x+.54*y+.63*z),dl=Math.max(0,.69*x+.13*y+.35*z);
   const half=Math.max(0,-.325*x+.287*y+.901*z),half2=Math.max(0,.569*x+.19*y+.8*z);
   const edge=1-z,rim=Math.pow(Math.max(0,.956*x+.23*y+.145*z),4);
   let L=.48+.48*l+.24*dl, spec=0;
   if(k===0){
     let t=uv[j+2];
     L=(.58+.47*l+.22*dl)*(1-t)+(.846+.192*l+.038*dl)*t;
     spec=10*half**21+rim*35+6*edge**2;
   }else if(k===1){
     L=.84+.24*l+.17*dl;spec=128*half**245+66*half2**190+9*edge*edge;
     const gx=sign*(X-Math.sign(X)*32.7)+3.3-8*s,gy=p[j+1]-1538.65+5*b;
     spec+=196*step(gx*gx+gy*gy,1.41,.38)+97*step((gx-5)**2+(gy+.7)**2,.63,.03);
   }else if(k===2){
     let g=Math.abs(y-.27+.12*x);
     L=.81+.23*z;
     spec=(35*Math.max(0,1-g*g)**17*(.72-.4*x)+7*edge**3+rim*36)*(.3+.7*rgb[j]/23);
   }else if(k===6||k===8){
     L=.41+.57*l+.25*dl+.19*Math.cos(10*y);
     spec=138*half**42+86*half2**64+rim*74+23*edge**3;
   }else if(k===7)spec=18*half**16+rim*29;
   else if(k===4||k===5){
     spec=(k===4?48:21)*half**19+13*half2**14+rim*35+9*edge*edge;
   }
   const occ=1-Math.min(.87,ao*(k===0?.57:k===1?.45:k===2?.76:.85));
   m[h+3]=L*occ;m[h+4]=spec*occ*occ;
 }
 for(let i=0;i<count;i+=3){
   const ia=f[i],ib=f[i+1],ic=f[i+2],A=ia*5,B=ib*5,C=ic*5;
   const x=m[A],y=m[A+1],x1=m[B],y1=m[B+1],x2=m[C],y2=m[C+1];
   const lo=Math.max(0,Math.ceil(Math.min(x,x1,x2))),hi=Math.min(width-1,Math.floor(Math.max(x,x1,x2)));
   if(lo>hi)continue;
   const top=Math.max(0,Math.ceil(Math.min(y,y1,y2))),btm=Math.min(height-1,Math.floor(Math.max(y,y1,y2)));
   if(top>btm)continue;
   const dx=x1-x,dy=y1-y,ex=x2-x,ey=y2-y,det=dx*ey-ex*dy;
   if(Math.abs(det)<.00001)continue;
   const du=ey/det,dv=-dy/det,su=-ex/det,sv=dx/det;
   let a=ia*3,b=ib*3,d=ic*3;
   for(let row=top;row<=btm;row++){
    let u=(lo-x)*du+(row-y)*su,v=(lo-x)*dv+(row-y)*sv;
    for(let h=lo,t=row*width+h;h<=hi;h++,t++,u+=du,v+=dv){
     let w=1-u-v;
     if(u<-.00003||v<-.00003||w<-.00003)continue;
     let z=m[A+2]*w+m[B+2]*u+m[C+2]*v;
     if(z<=depth[t])continue;
     depth[t]=z;
     const L=m[A+3]*w+m[B+3]*u+m[C+3]*v,spec=m[A+4]*w+m[B+4]*u+m[C+4]*v;
     const blend=w*uv[a+2]+u*uv[b+2]+v*uv[d+2];
     const U=Math.max(0,Math.min(W-2,w*uv[a]+u*uv[b]+v*uv[d])),V=Math.max(0,Math.min(H-2,w*uv[a+1]+u*uv[b+1]+v*uv[d+1]));
     const P=4*((U|0)+(V|0)*W),tx=U%1,ty=V%1;
     for(let k=0;k<3;k++){
       let C0=rgb[a+k]*w+rgb[b+k]*u+rgb[d+k]*v;
       if(blend>.001){
         let s=P+k,R=(1-ty)*((1-tx)*tex[s]+tx*tex[s+4])+ty*((1-tx)*tex[s+4*W]+tx*tex[s+4*W+4]);
         C0+=blend*(R-C0);
       }else if(blend<-.001){
         C0*=1+(tex[P]/204-1)*(-blend*2.85);
       }
       out[4*t+k]=(L*C0+spec*(1-.044*k))*(k===0?tintR:k===2?tintB:1);
     }
     out[4*t+3]=255;
    }
   }
 }
}
if(typeof module!=='undefined')module.exports=software;
