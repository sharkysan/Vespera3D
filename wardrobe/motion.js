
'use strict';
// Modelling space is in 1.1 mm units, +Y down and +Z toward the viewer.
// One hierarchy drives both rendering paths, the editable BLEND and GLB export.
class MotionRig {
  constructor(fig) {
    this.bones=[];this.ids={};this.side=[];
    const bone=(name,parent,x,y,z)=>{
      const id=this.bones.length;
      this.bones.push({name,parent,x,y,z,q:[0,0,0,1],shift:[0,0,0]});
      this.ids[name]=id;
      return id;
    };
    this.root=bone('Root',-1,0,1904,0);
    this.hip=bone('Hips',0,0,1015,-10);
    this.spine=bone('Spine',this.hip,0,902,0);
    this.chest=bone('Chest',this.spine,0,759,3);
    this.neck=bone('Neck',this.chest,0,587,1);
    this.head=bone('Head',this.neck,0,477,12);
    this.digits=['Pinky','Ring','Middle','Index','Thumb'];
    for(const s of [-1,1]){
      const suffix=s<0?'.R':'.L';
      const joint=(name,parent,x,y,z)=>bone(name+suffix,parent,s*x,y,z);
      const clav=joint('Clavicle',this.chest,32,603,-8);
      const arm=joint('UpperArm',clav,150,638,-34);
      const elbow=joint('Forearm',arm,172,864,-38);
      const wrist=joint('Hand',elbow,204,1080,20);
      let digits={};
      this.digits.forEach((name,i)=>{
        const jointAt=(height,b,w)=>[211+.858*b-.514*w,height,25+.514*b+.858*w];
        const base=joint(name+'1',wrist,...jointAt(...[[1152,-2,-27],[1156,2,-9],[1155,4,9.5],[1152,1,28],[1122,-9,30]][i]));
        const tip=joint(name+'2',base,...jointAt(...[[1173,-5,-30],[1183,-1,-10],[1186,2,10],[1181,0,30],[1152,-18,53]][i]));
        digits[name]=[base,tip];
      });
      const thigh=joint('Thigh',this.hip,85,1030,-8);
      const calf=joint('Shin',thigh,92,1410,5);
      const ankle=joint('Foot',calf,102,1782,-7);
      const toes=joint('Toes',ankle,105,1867,57);
      const wing=joint('Wing',this.chest,72,664,-109);
      const chain=[0,1].map(i=>joint('Chain'+(i+1),this.hip,126,988,-11));
      this.side.push({s,clav,arm,elbow,wrist,digits,thigh,calf,ankle,toes,wing,chain});
    }
    // Pendulum strips are joined by transverse springs. Store two bending
    // angles and angular velocities per link. Bone length remains fixed.
    this.grids=[];
    const grid=(name,n,m,parent,wrap,at)=>{
      const segments=[];
      for(let c=0;c<n;c++)for(let r=0;r<m;r++){
        let idx=c*m+r;
        let id=bone(name+'.'+String(c+1).padStart(2,'0')+'.'+(r+1),r?segments[idx-1].id:parent,...at(c,r));
        segments.push({id,x:0,z:0,vx:0,vz:0});
      }
      let result={name,n,m,wrap,segments};
      this.grids.push(result);return result;
    };
    this.hair=grid('Lock',8,3,this.head,true,(c,r)=>[94*Math.sin(c*Math.PI/4),407+72*r,100*Math.cos(c*Math.PI/4)-10]);
    this.skirt=grid('Pleat',22,2,this.hip,true,(c,r)=>[(142+26*r)*Math.sin(c*Math.PI/11),977+r*90,(123+24*r)*Math.cos(c*Math.PI/11)-8]);
    this.cape=grid('Mantle',7,6,this.chest,false,(c,r)=>[(c/3-1)*(121+35*r),634+r*168,-88-130*(1-Math.exp(-r))]);
    this.palette=new Float32Array(this.bones.length*16);
    this.settings={...MotionRig.poses.Rest};this.wind=42;
    this.reset();
    if(fig)this.bind(fig);
  }
  static poses={
    Muse:{head:24,lean:-5,left:4,right:19,bend:51,gesture:0},
    Reach:{head:-22,lean:-4,left:47,right:10,bend:41,gesture:0},
    Regal:{head:1,lean:0,left:20,right:20,bend:70,gesture:0},
    Flight:{head:18,lean:4,left:48,right:48,bend:3,gesture:0},
    Rest:{head:0,lean:0,left:0,right:0,bend:0,gesture:0},
    Grace:{head:-19,lean:5,left:6,right:13,bend:24,gesture:0},
    Open:{head:9,lean:-2,left:33,right:33,bend:23,gesture:0},
    Wave:{head:-12,lean:3,left:8,right:36,bend:8,gesture:1}
  };
  static {
    const poses={
      Cover:[1,-3,10,1,6,0, 0,-9,0,11,16,1],
      Stride:[-7,1,6,9,8,0, 11,0,0,17,0],
      Sway:[14,-10,12,23,32,0, 0,21,0,-4,0],
      Lean:[-25,12,56,7,10,0, 0,11,0,0,0],
      Backstage:[9,-2,7,7,18,0, 0,0,0,0,38],
      Glance:[-49,-10,16,5,26,0, 6,13,0,0,0],
      Ballet:[12,4,63,48,1,0, 0,0,0,0,0],
      Kneel:[3,-1,8,8,6,0, 0,0,1,0,0],
      Curtsy:[-16,6,21,12,27,0, 0,0,.86,0,0]
    };
    const fields=['head','lean','left','right','bend','gesture','stride','sway','kneel','swing','behind','cover'];
    for(const [label,vals] of Object.entries(poses))this.poses[label]=Object.fromEntries(fields.map((n,i)=>[n,vals[i]]));
    for(const p of Object.values(this.poses))for(const key of fields)p[key]??=0;
  }
  reset(){
    this.time=0;this.speed=0;this.lastTurn=0;this.accum=0;this.intensity=0;
    this.current={...this.settings};
    for(const grid of this.grids)for(const link of grid.segments)link.x=link.z=link.vx=link.vz=0;
    this.pose(0);this.update();
  }
  bind(fig){
    const ids=this.ids,idx=fig.ranges,v=fig.v;
    this.joints??=new Uint8Array(fig.n*4);
    this.weights??=new Float32Array(fig.n*4);
    let off=0;
    const put=(a,b=a,t=0,c=a,d=a,u=0)=>{
      const j=this.joints,w=this.weights;
      j[off]=a;j[off+1]=b;j[off+2]=c;j[off+3]=d;
      w[off]=(1-t)*(1-u);w[off+1]=t*(1-u);w[off+2]=(1-t)*u;w[off+3]=t*u;
    };
    function smooth(x,a,b){let t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
    const gridWeights=(grid,row,col,root)=>{
      const {segments,n,m}=grid;
      const h=Math.max(0,Math.min(m,row)),r=Math.floor(h),t=h-r;
      const c=Math.floor(col),u=col-c;
      const link=(i,l)=>l<=0?root:segments[((i+n)%n)*m+Math.min(m,l)-1].id;
      put(link(c,r),link(c,r+1),t,link(c+1,r),link(c+1,r+1),u);
    };
    const sections=fig.rig.sections;
    let group=0,section=0;
    for(let i=0;i<fig.n;i++){
      while(i>=idx[group*2])group++;
      while(section<sections.length&&i>=sections[section][1])section++;
      const tag=section<sections.length&&i>=sections[section][0]?sections[section][2]:'';
      const x=v[i*13],y=v[i*13+1],z=v[i*13+2],q=Math.abs(x);
      const side=this.side[+(x>=0)];
      off=i*4;
      if(group<=3||(group>=23&&group<=26)||group===45||group===50){put(this.head);continue}
      if(group===39){put(this.hip);continue}
      if((group===34||group===41)&&Math.hypot(x,z+12)>182){
        gridWeights(this.skirt,(y-976)/228,Math.atan2(x,z+8)*11/Math.PI,this.hip);
      }else if(group===49||group===15||group===35||group===38){
        gridWeights(this.hair,(y-398)/(group===49?62:74),Math.atan2(x,z+8)*4/Math.PI,this.head);
        // The shoulder supports part of the loose cut. Fade the two deepest
        // rows toward the chest, leaving the front free to trail a head turn.
        if(group===49&&y>584){
          const support=smooth(y,584,668)*(.47+.25*smooth(z,-35,22));
          // The last row has identical endpoints. Collapse them before
          // allocating one of the four skin influences to the chest.
          const w=this.weights,j=this.joints;
          const col=w[off+2]+w[off+3];
          put(j[off+1],j[off+3],col,this.chest,this.chest,support);
        }
      }else if(group===16){
        const vv=Math.max(0,Math.min(1,(y-630)/1060));
        const col=Math.min(6,Math.max(0,3+3*x/(121+212*vv**.86)));
        gridWeights(this.cape,(y-627)/171,col,this.chest);
      }else if(group===14)put(side.wing);
      else if(tag==='guard')put(side.clav,side.arm,.82);
      else if(tag==='arm'){
        if(y<730)put(side.clav,side.arm,.26+.74*smooth(y,593,689));
        else if(y<972)put(side.arm,side.elbow,smooth(y,803,914));
        else put(side.elbow,side.wrist,smooth(y,1052,1111));
      }else if(tag&&side.digits[tag]){
        const digit=tag;
        const [a,b]=side.digits[digit],start=this.bones[a].y,end=this.bones[b].y;
        if(y<1111)put(side.elbow,side.wrist,smooth(y,1052,1111));
        else if(y<end-9)put(side.wrist,a,smooth(y,start-10,start+10));
        else put(a,b,smooth(y,end-9,end+9));
      }else if(group<=7||group===17||group===18||group===46||group===21||group===22||(group>=27&&group<=30)){
        if(y<557)put(this.head,this.neck,smooth(y,478,557));
        else if(y<662)put(this.neck,this.chest,smooth(y,557,607));
        else if(y<832)put(this.chest,this.spine,smooth(y,710,832));
        else put(this.spine,this.hip,smooth(y,842,948));
      }else if(tag.startsWith('skirt')){
        gridWeights(this.skirt,(y-980)/86,Number(tag.slice(5)),this.hip);
      }else if(tag.startsWith('chain')){
        put(this.hip,side.chain[Number(tag.slice(5))],smooth(q,93,162));
      }else if(y<980)put(this.spine,this.hip,smooth(y,842,948));
      else if(y<1250)put(this.hip,side.thigh,smooth(y,1008,1134)*smooth(q,0,20));
      else if(y<1570)put(side.thigh,side.calf,smooth(y,1337,1474));
      else if(y<1836)put(side.calf,side.ankle,smooth(y,1720,1835));
      else put(side.ankle,side.toes,smooth(z,44,89)*smooth(y,1836,1857));
    }
  }
  // Compose local XYZ rotations as unit quaternions.
  turn(id,x,y,z){
    const q=this.bones[id].q;
    const a=Math.sin(x*.5),b=Math.sin(y*.5),c=Math.sin(z*.5);
    const d=Math.cos(x*.5),e=Math.cos(y*.5),f=Math.cos(z*.5);
    q[0]=a*e*f+d*b*c;q[1]=d*b*f-a*e*c;
    q[2]=d*e*c+a*b*f;q[3]=d*e*f-a*b*c;
  }
  pose(amount){
    const t=this.time*Math.PI/4,s=Math.sin(t);
    const breath=(Math.sin(2*t-.23*Math.sin(t))+.13*Math.sin(4*t-.4))*amount;
    // Lead the chin with the eyes, then hold briefly before returning.
    const phase=this.time%8;
    const hold=(a,b)=>.5*(Math.tanh(4.1*(phase-a))-Math.tanh(3.4*(phase-b)));
    const attention=hold(1.34,2.54)-.84*hold(4.95,6.13);
    const nod=hold(2.12,2.48)+.72*hold(5.72,6.25);
    const p=this.current,rad=Math.PI/180,gesture=p.gesture;
    let head=rad*p.head+(.052*s+.071*attention+.018*Math.sin(3*t-.53))*amount,lean=p.lean*rad;
    // Shift weight over the feet. Opposing leg rotations preserve the ankle
    // positions while a small amount of flexion absorbs the weight change.
    let dx=amount*11*s+lean*70+p.sway;
    const upper=Math.asin(dx/380),lower=Math.asin(dx/372);
    this.bones[this.hip].shift=[dx,380*(1-Math.cos(upper))+372*(1-Math.cos(lower))+p.kneel*394+Math.abs(p.stride)*.64,0];
    this.turn(this.spine,-.009*breath,lean*.73+.049*s*amount,lean*.44+.013*amount*s);
    this.turn(this.chest,.014*breath,lean*.72+.035*amount*s,lean*.31);
    this.turn(this.neck,.009*breath,head*.32,-lean*.38);
    this.turn(this.head,(.022*Math.sin(2*t+.55)-.044*nod)*amount+.015*amount*Math.sin(3*t+.84)-.054*gesture,head*.68,-lean*.92+.046*amount*Math.cos(t));
    for(const side of this.side){
      const s=side.s,wave=s<0?gesture:0;
      const lift=(s<0?p.right:p.left)*rad+amount*(.046+.035*Math.sin(2*t+s));
      const bend=p.bend*rad*(1-wave)+wave*1.79+amount*(.058+.04*Math.cos(2*t+s));
      // Cover pose. Sweep one forearm behind the waist, turn the palm
      // of the hanging hand inward and relax its fingers independently.
      const cover=p.cover,back=s<0?cover:0;
      this.turn(side.clav,0,-s*.032*breath,-s*.15*lift);
      this.turn(side.arm,.025*breath+wave*.163+(s*p.swing-p.behind)*rad,-s*.07*lift+.178*wave,-s*.85*lift-.122*back);
      this.turn(side.elbow,bend,0,-s*.792*wave+s*.02*bend+s*p.behind*.009-.465*back);
      this.turn(side.wrist,-.10*bend+.03*amount*Math.sin(t+s*.48)+wave*(.69+.13*amount*Math.sin(t*6)),
        s*lift*.32+.61*wave-.37*cover+.29*back,s*.10*lift+.108*cover+wave*(.403+.22*amount*Math.sin(t*6)));
      for(const [i,pair] of Object.values(side.digits).entries()){
        const curl=(1-wave)*(1-cover)*[.012,.052,.091,.129,.117][i]+.191*(cover-.69*back)*(1-i*.14)+(1-wave)*((.068+.031*Math.sin(2*t+i*.35+s*.73))*amount+.068*bend)*(1.1-i*.12);
        const fan=(wave+.11*amount*(1-wave))*[-.175,-.069,.055,.185,.26][i];
        const straighten=wave*[.12,.10,.06,.034,-.12][i];
        const bendTip=wave*[.32,.27,.23,.20,-.04][i];
        this.turn(pair[0],.858*fan+.514*straighten,0,s*(curl+.514*fan-.858*straighten));
        this.turn(pair[1],.514*bendTip,0,s*(curl*.82-.858*bendTip));
      }
      const step=p.stride*rad;
      this.turn(side.thigh,-s*step+.18*p.kneel,0,upper+p.sway*s*.0027-p.kneel*s*.105);
      this.turn(side.calf,-1.773*p.kneel-Math.max(0,s*step)*.54,0,lower-upper);
      this.turn(side.ankle,.26*p.kneel+step*s,0,-lower);
      this.turn(side.wing,0,-s*.089*amount*Math.sin(t*2+.5),-s*.043*breath);
      side.chain.forEach((i,k)=>this.turn(i,.055*amount*Math.sin(t*2+k),0,-s*amount*(.05+.046*Math.cos(t*3+k))));
    }
    return head+lean;
  }
  simulate(h,wind,turnSpeed){
    // Semi-implicit Euler at 120 Hz. Pendulum gravity, elastic rest shape,
    // lateral shear, damping and an aerodynamic load on each free strip.
    const t=this.time*Math.PI/4;
    for(const grid of this.grids){
      const {n,m,segments,wrap}=grid;
      const hair=grid===this.hair,cloth=grid===this.cape;
      const length=hair?.081:cloth?.19:.097;
      const gravity=9.81/length,stiffness=hair?46:cloth?18:164;
      const shear=hair?22:cloth?126:79,drag=hair?9:cloth?6.5:12;
      for(let c=0;c<n;c++)for(let r=0;r<m;r++){
        const i=c*m+r,L=segments[i],a=c*2*Math.PI/n;
        const left=segments[c?i-m:wrap?i+(n-1)*m:i],right=segments[c<n-1?i+m:wrap?i-(n-1)*m:i];
        const prev=r?segments[i-1]:L;
        const gust=wind*(.70+.23*Math.sin(t*3-r*.81+c*.37)+.13*Math.sin(t*5-r*1.23-c*.61));
        const cross=gust*(.77+.7*Math.cos(t-r*.48));
        let fx,fz;
        if(hair){
          fx=gust*(12+6*Math.cos(a))+turnSpeed*11*Math.sin(a);
          fz=-cross*27+turnSpeed*11*Math.cos(a);
        }else if(cloth){
          fx=-gust*(r===0?7:3.7);
          fz=-cross*(r===0?7:4.4)-turnSpeed*1.72;
        }else{
          const load=Math.max(0,-Math.sin(a)*cross-.4*gust*Math.cos(a));
          fx=load*40*Math.cos(a);fz=-load*40*Math.sin(a);
        }
        const damping=drag+.85*Math.abs(gust);
        L.vx+=h*(fx-gravity*Math.sin(L.x)-stiffness*L.x+shear*(left.x+right.x-2*L.x)+.48*shear*(prev.x-L.x)-damping*L.vx);
        L.vz+=h*(fz-gravity*Math.sin(L.z)-stiffness*L.z+shear*(left.z+right.z-2*L.z)+.48*shear*(prev.z-L.z)-damping*L.vz);
      }
      for(const L of segments){
        const limit=hair?.19:cloth?.12:.16;
        L.x=Math.min(cloth?0:limit,Math.max(-limit,L.x+h*L.vx));
        L.z=Math.min(limit,Math.max(-limit,L.z+h*L.vz));
        this.turn(L.id,L.x,0,L.z);
      }
    }
  }
  advance(seconds,playing){
    this.accum+=Math.min(.125,seconds);
    const h=1/120;
    while(this.accum+1e-9>=h){
      this.accum-=h;
      for(const k in this.current)this.current[k]+=(this.settings[k]-this.current[k])*.078;
      if(playing)this.time+=h;
      this.intensity+=((playing?1:0)-this.intensity)*.058;
      const turn=this.pose(this.intensity);
      this.speed+=((turn-this.lastTurn)/h-this.speed)*.18;
      this.lastTurn=turn;
      this.simulate(h,this.wind*.01*this.intensity,this.speed);
    }
    this.update();
  }
  update(){
    // Each palette matrix maps bind coordinates directly into posed space.
    const M=this.palette;
    for(let i=0;i<this.bones.length;i++){
      const B=this.bones[i],k=i*16,p=B.parent*16;
      const [x,y,z,w]=B.q;
      const rot=[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),
        2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),
        2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)];
      for(let d=0;d<3;d++){
        const a=p<0?+(d===0):M[p+d],b=p<0?+(d===1):M[p+d+4],c=p<0?+(d===2):M[p+d+8];
        for(let j=0;j<3;j++)M[k+d+j*4]=a*rot[j*3]+b*rot[j*3+1]+c*rot[j*3+2];
        M[k+12+d]=(p<0?0:M[p+d+12])+a*(B.x+B.shift[0])+b*(B.y+B.shift[1])+c*(B.z+B.shift[2])
                       -M[k+d]*B.x-M[k+d+4]*B.y-M[k+d+8]*B.z;
      }
      M[k+15]=1;
    }
  }
  transform(i,x,y,z,nx,ny,nz,out){
    const M=this.palette;
    out.fill(0);
    for(let j=i*4;j<i*4+4;j++){
      const w=this.weights[j];if(w===0)continue;
      const k=this.joints[j]*16;
      for(let a=0;a<3;a++){
        out[a]+=w*(M[k+a]*x+M[k+a+4]*y+M[k+a+8]*z+M[k+a+12]);
        out[a+3]+=w*(M[k+a]*nx+M[k+a+4]*ny+M[k+a+8]*nz);
      }
    }
  }
}
if(typeof module!=='undefined')module.exports=MotionRig;

